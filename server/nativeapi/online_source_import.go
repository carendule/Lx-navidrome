package nativeapi

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"net/url"
	"path"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/navidrome/navidrome/log"
)

const (
	onlineSourceImportTimeout      = 20 * time.Second
	onlineSourceImportMaxBytes     = 9 << 20
	onlineSourceImportMaxRedirects = 5
	onlineSourceImportFallbackName = "source.js"
)

// URL import failure stages returned to the client so the UI can explain
// which phase failed without echoing the credential-bearing URL.
const (
	onlineSourceImportStageInvalidURL   = "invalid_url"
	onlineSourceImportStageRedirect     = "redirect"
	onlineSourceImportStageTimeout      = "timeout"
	onlineSourceImportStageNetwork      = "network"
	onlineSourceImportStageUnauthorized = "unauthorized"
	onlineSourceImportStageHTTPStatus   = "http_status"
	onlineSourceImportStageTooLarge     = "too_large"
	onlineSourceImportStageNotScript    = "not_script"
	onlineSourceImportStageValidation   = "validation"
	onlineSourceImportStageUnsafeVM     = "unsafe_vm"
	onlineSourceImportStageSave         = "save"
)

type onlineSourceImportError struct {
	stage   string
	message string
	status  int
	cause   error
}

func (e *onlineSourceImportError) Error() string {
	return e.message
}

func (e *onlineSourceImportError) Unwrap() error {
	return e.cause
}

var errOnlineSourceRedirect = errors.New("redirect rejected")

func (api *Router) importOnlineSource(w http.ResponseWriter, r *http.Request) {
	var req onlineSourceImportRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	ctx := r.Context()
	rawURL := strings.TrimSpace(req.URL)
	redacted := redactOnlineSourceURL(rawURL)

	content, filename, importErr := downloadOnlineSourceScript(ctx, rawURL, req.Filename)
	if importErr != nil {
		writeOnlineSourceImportError(ctx, w, redacted, importErr)
		return
	}

	source, err := createOnlineSource(ctx, filename, content, rawURL, req.AllowUnsafeVM)
	if err != nil {
		var validationErr *onlineSourceValidationError
		if errors.As(err, &validationErr) {
			log.Warn(ctx, "Online source URL import needs confirmation", "stage", onlineSourceImportStageUnsafeVM,
				"url", redacted, "disabledVM", validationErr.disabledVM)
			writeJSON(w, map[string]any{
				"success":       false,
				"stage":         onlineSourceImportStageUnsafeVM,
				"requireUnsafe": validationErr.requireUnsafe,
				"disabledVM":    validationErr.disabledVM,
				"message":       validationErr.message,
			})
			return
		}
		writeOnlineSourceImportError(ctx, w, redacted, classifyOnlineSourceCreateError(err))
		return
	}

	writeJSON(w, publicOnlineSource(source))
}

func classifyOnlineSourceCreateError(err error) *onlineSourceImportError {
	msg := err.Error()
	if strings.HasPrefix(msg, "script validation failed") || strings.HasPrefix(msg, "script parse failed") {
		return &onlineSourceImportError{stage: onlineSourceImportStageValidation, message: msg, cause: err}
	}
	if errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled) {
		return &onlineSourceImportError{stage: onlineSourceImportStageTimeout, message: "Script validation timed out", cause: err}
	}
	return &onlineSourceImportError{stage: onlineSourceImportStageSave, message: "Could not save the imported source", cause: err}
}

func writeOnlineSourceImportError(ctx context.Context, w http.ResponseWriter, redactedURL string, e *onlineSourceImportError) {
	log.Warn(ctx, "Online source URL import failed", "stage", e.stage, "url", redactedURL, "status", e.status, e.cause)
	payload := map[string]any{
		"success": false,
		"stage":   e.stage,
		"message": e.message,
	}
	if e.status != 0 {
		payload["status"] = e.status
	}
	writeJSON(w, payload)
}

// downloadOnlineSourceScript fetches the script exactly as addressed by
// rawURL. Query parameters (keys/tokens) are sent unchanged and never
// included in returned errors.
func downloadOnlineSourceScript(ctx context.Context, rawURL, requestedName string) (string, string, *onlineSourceImportError) {
	parsed, err := url.Parse(rawURL)
	if err != nil || rawURL == "" || parsed.Host == "" || (parsed.Scheme != "http" && parsed.Scheme != "https") {
		return "", "", &onlineSourceImportError{
			stage:   onlineSourceImportStageInvalidURL,
			message: "Only complete http:// or https:// URLs are supported",
		}
	}

	ctx, cancel := context.WithTimeout(ctx, onlineSourceImportTimeout)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return "", "", &onlineSourceImportError{
			stage:   onlineSourceImportStageInvalidURL,
			message: "Only complete http:// or https:// URLs are supported",
		}
	}
	req.Header.Set("Accept", "application/javascript, text/javascript, text/plain, */*")
	req.Header.Set("User-Agent", "Navidrome")

	client := &http.Client{
		CheckRedirect: func(next *http.Request, via []*http.Request) error {
			if len(via) > onlineSourceImportMaxRedirects {
				return fmt.Errorf("%w: too many redirects", errOnlineSourceRedirect)
			}
			if next.URL.Scheme != "http" && next.URL.Scheme != "https" {
				return fmt.Errorf("%w: unsupported redirect scheme", errOnlineSourceRedirect)
			}
			return nil
		},
	}

	resp, err := client.Do(req)
	if err != nil {
		return "", "", classifyOnlineSourceDownloadError(ctx, err)
	}
	defer resp.Body.Close()

	switch {
	case resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden:
		return "", "", &onlineSourceImportError{
			stage:   onlineSourceImportStageUnauthorized,
			status:  resp.StatusCode,
			message: fmt.Sprintf("The server rejected the request (HTTP %d); the key or token may be invalid or expired", resp.StatusCode),
		}
	case resp.StatusCode < 200 || resp.StatusCode > 299:
		return "", "", &onlineSourceImportError{
			stage:   onlineSourceImportStageHTTPStatus,
			status:  resp.StatusCode,
			message: fmt.Sprintf("Download failed with HTTP %d", resp.StatusCode),
		}
	}

	tooLarge := &onlineSourceImportError{
		stage:   onlineSourceImportStageTooLarge,
		message: fmt.Sprintf("Script exceeds the %d MiB limit", onlineSourceImportMaxBytes>>20),
	}
	if resp.ContentLength > onlineSourceImportMaxBytes {
		return "", "", tooLarge
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, onlineSourceImportMaxBytes+1))
	if err != nil {
		return "", "", classifyOnlineSourceDownloadError(ctx, err)
	}
	if len(body) > onlineSourceImportMaxBytes {
		return "", "", tooLarge
	}

	content := strings.TrimPrefix(string(body), "\uFEFF")
	if reason := onlineSourceNonScriptReason(content, resp.Header.Get("Content-Type")); reason != "" {
		return "", "", &onlineSourceImportError{stage: onlineSourceImportStageNotScript, message: reason}
	}

	finalURL := parsed
	if resp.Request != nil && resp.Request.URL != nil {
		finalURL = resp.Request.URL
	}
	return content, onlineSourceImportFilename(requestedName, resp.Header.Get("Content-Disposition"), finalURL, parsed), nil
}

func classifyOnlineSourceDownloadError(ctx context.Context, err error) *onlineSourceImportError {
	if errors.Is(err, errOnlineSourceRedirect) {
		return &onlineSourceImportError{
			stage:   onlineSourceImportStageRedirect,
			message: "Redirect rejected: too many redirects or unsupported target",
			cause:   errors.Unwrap(err),
		}
	}
	if errors.Is(ctx.Err(), context.DeadlineExceeded) || errors.Is(err, context.DeadlineExceeded) {
		return &onlineSourceImportError{
			stage:   onlineSourceImportStageTimeout,
			message: fmt.Sprintf("Download timed out after %d seconds", int(onlineSourceImportTimeout/time.Second)),
		}
	}
	// url.Error embeds the full request URL; keep only the underlying cause.
	var urlErr *url.Error
	if errors.As(err, &urlErr) {
		err = urlErr.Err
	}
	return &onlineSourceImportError{
		stage:   onlineSourceImportStageNetwork,
		message: "Network error while downloading the script: " + err.Error(),
		cause:   err,
	}
}

func onlineSourceNonScriptReason(content, contentType string) string {
	trimmed := strings.TrimSpace(content)
	if trimmed == "" {
		return "The URL returned empty content"
	}
	if !utf8.ValidString(trimmed) {
		return "The URL returned binary content instead of a JavaScript file"
	}
	mediaType, _, _ := mime.ParseMediaType(contentType)
	lower := strings.ToLower(trimmed)
	if mediaType == "text/html" || strings.HasPrefix(lower, "<!doctype") || strings.HasPrefix(lower, "<html") {
		return "The URL returned an HTML page instead of a JavaScript file; check the link or login requirements"
	}
	if (strings.HasPrefix(trimmed, "{") || strings.HasPrefix(trimmed, "[")) && json.Valid([]byte(trimmed)) {
		return "The URL returned JSON instead of a JavaScript file; the key or token may be invalid"
	}
	return ""
}

func onlineSourceImportFilename(requested, contentDisposition string, urls ...*url.URL) string {
	if name := normalizeOnlineSourceImportName(requested); name != "" {
		return name
	}
	if _, params, err := mime.ParseMediaType(contentDisposition); err == nil {
		if name := normalizeOnlineSourceImportName(params["filename"]); name != "" {
			return name
		}
	}
	for _, u := range urls {
		if u == nil {
			continue
		}
		if name := normalizeOnlineSourceImportName(path.Base(u.Path)); name != "" {
			return name
		}
	}
	return onlineSourceImportFallbackName
}

func normalizeOnlineSourceImportName(name string) string {
	name = strings.TrimSpace(name)
	if i := strings.LastIndexAny(name, `/\`); i >= 0 {
		name = name[i+1:]
	}
	name = strings.TrimSpace(name)
	if name == "" || name == "." || name == ".." {
		return ""
	}
	if !strings.HasSuffix(strings.ToLower(name), ".js") {
		name += ".js"
	}
	return name
}

// redactOnlineSourceURL removes credentials, query values and fragments so
// a source URL can be logged or shown without leaking keys or tokens.
func redactOnlineSourceURL(raw string) string {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || u.Host == "" {
		return ""
	}
	u.User = nil
	u.Fragment = ""
	u.RawFragment = ""
	if u.RawQuery != "" {
		parts := strings.Split(u.RawQuery, "&")
		for i, part := range parts {
			if key, _, hasValue := strings.Cut(part, "="); hasValue {
				parts[i] = key + "=***"
			} else if part != "" {
				parts[i] = "***"
			}
		}
		u.RawQuery = strings.Join(parts, "&")
	}
	return u.String()
}

func publicOnlineSource(source onlineSource) onlineSource {
	source.SourceURL = redactOnlineSourceURL(source.SourceURL)
	return source
}

func publicOnlineSources(sources []onlineSource) []onlineSource {
	out := make([]onlineSource, len(sources))
	for i, source := range sources {
		out[i] = publicOnlineSource(source)
	}
	return out
}
