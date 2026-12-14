package nativeapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	"io"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/deluan/rest"
	"github.com/go-chi/chi/v5"
	"github.com/navidrome/navidrome/core/artwork"
	"github.com/navidrome/navidrome/core/playlists"
	"github.com/navidrome/navidrome/log"
	"github.com/navidrome/navidrome/model"
	"github.com/navidrome/navidrome/server"
	"github.com/navidrome/navidrome/utils/req"
	"github.com/navidrome/navidrome/utils/str"
	_ "golang.org/x/image/webp"
)

type fetchPlaylistImageRequest struct {
	ImageURL string `json:"imageUrl"`
}

// writePlaylistError maps a playlist service error to an HTTP status, or defaultStatus if unknown.
func writePlaylistError(w http.ResponseWriter, err error, defaultStatus int) {
	switch {
	case errors.Is(err, model.ErrNotFound):
		http.Error(w, err.Error(), http.StatusNotFound)
	case errors.Is(err, model.ErrNotAuthorized):
		http.Error(w, err.Error(), http.StatusForbidden)
	case errors.Is(err, model.ErrPlaylistNotEditable):
		http.Error(w, err.Error(), http.StatusConflict)
	case errors.Is(err, playlists.ErrTooManyEntries), errors.As(err, new(*http.MaxBytesError)):
		http.Error(w, err.Error(), http.StatusRequestEntityTooLarge)
	default:
		http.Error(w, err.Error(), defaultStatus)
	}
}

// maxPlaylistJSONBody leaves about 64 bytes per track id, with a 4 MiB floor.
func maxPlaylistJSONBody() int64 { return playlists.MaxRequestBytes(4<<20, 64) }

// maxContainerIDs keeps album, artist and disc lists under SQLite's variable and expression-depth limits.
const maxContainerIDs = 500

// limitPlaylistJSON buffers the body so an oversized one is a 413: deluan/rest answers any read error with 422.
func limitPlaylistJSON(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxPlaylistJSONBody()))
		if err != nil {
			writePlaylistError(w, err, http.StatusBadRequest)
			return
		}
		r.Body = io.NopCloser(bytes.NewReader(body))
		next.ServeHTTP(w, r)
	})
}

func playlistTracksHandler(pls playlists.Playlists, handler func(rest.Repository[model.PlaylistTrack]) http.HandlerFunc, refreshSmartPlaylist func(*http.Request) bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		plsId := chi.URLParam(r, "playlistId")
		tracks := pls.TracksRepository(r.Context(), plsId, refreshSmartPlaylist(r))
		if tracks == nil {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		handler(tracks).ServeHTTP(w, r)
	}
}

func getPlaylist(pls playlists.Playlists) http.HandlerFunc {
	handler := playlistTracksHandler(pls, rest.GetAll[model.PlaylistTrack], func(r *http.Request) bool {
		return req.Params(r).Int64Or("_start", 0) == 0
	})
	return func(w http.ResponseWriter, r *http.Request) {
		if strings.ToLower(r.Header.Get("accept")) == "audio/x-mpegurl" {
			handleExportPlaylist(pls)(w, r)
			return
		}
		handler(w, r)
	}
}

func getPlaylistTrack(pls playlists.Playlists) http.HandlerFunc {
	return playlistTracksHandler(pls, rest.Get[model.PlaylistTrack], func(*http.Request) bool { return true })
}

// maxM3UUploadSize leaves about 512 bytes per entry for long paths and #EXTINF lines, with a 32 MiB floor.
func maxM3UUploadSize() int64 { return playlists.MaxRequestBytes(32<<20, 512) }

func createPlaylistFromM3U(pls playlists.Playlists) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		pl, err := pls.ImportM3U(ctx, http.MaxBytesReader(w, r.Body, maxM3UUploadSize()))
		if err != nil {
			log.Error(r.Context(), "Error parsing playlist", err)
			// TODO: consider returning StatusBadRequest for playlists that are malformed
			writePlaylistError(w, err, http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusCreated)
		_, err = w.Write([]byte(pl.ToM3U8()))
		if err != nil {
			log.Error(ctx, "Error sending m3u contents", err)
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
	}
}

func handleExportPlaylist(pls playlists.Playlists) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		plsId := chi.URLParam(r, "playlistId")
		playlist, err := pls.GetWithTracks(ctx, plsId)
		if errors.Is(err, model.ErrNotFound) {
			log.Warn(ctx, "Playlist not found", "playlistId", plsId)
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		if err != nil {
			log.Error(ctx, "Error retrieving the playlist", "playlistId", plsId, err)
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		log.Debug(ctx, "Exporting playlist as M3U", "playlistId", plsId, "name", playlist.Name)
		w.Header().Set("Content-Type", "audio/x-mpegurl")
		w.Header().Set("Content-Disposition", str.ContentDispositionAttachment(playlist.Name+".m3u"))

		_, err = w.Write([]byte(playlist.ToM3U8()))
		if err != nil {
			log.Error(ctx, "Error sending playlist", "name", playlist.Name)
			return
		}
	}
}

func deleteFromPlaylist(pls playlists.Playlists) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		p := req.Params(r)
		playlistId, _ := p.String(":playlistId")
		ids := p.Strings("id")
		err := pls.RemoveTracks(r.Context(), playlistId, ids)
		if len(ids) == 1 && errors.Is(err, model.ErrNotFound) {
			log.Warn(r.Context(), "Track not found in playlist", "playlistId", playlistId, "id", ids[0])
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		if err != nil {
			log.Error(r.Context(), "Error deleting tracks from playlist", "playlistId", playlistId, "ids", ids, err)
			writePlaylistError(w, err, http.StatusInternalServerError)
			return
		}
		writeDeleteManyResponse(w, r, ids)
	}
}

func addToPlaylist(pls playlists.Playlists) http.HandlerFunc {
	type addTracksPayload struct {
		Ids       []string       `json:"ids"`
		AlbumIds  []string       `json:"albumIds"`
		ArtistIds []string       `json:"artistIds"`
		Discs     []model.DiscID `json:"discs"`
	}

	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		p := req.Params(r)
		playlistId, _ := p.String(":playlistId")
		var payload addTracksPayload
		err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxPlaylistJSONBody())).Decode(&payload)
		if err != nil {
			writePlaylistError(w, err, http.StatusBadRequest)
			return
		}
		if playlists.TooManyTracks(len(payload.Ids)) ||
			len(payload.AlbumIds)+len(payload.ArtistIds)+len(payload.Discs) > maxContainerIDs {
			writePlaylistError(w, playlists.ErrTooManyEntries, http.StatusBadRequest)
			return
		}
		count, c := 0, 0
		if c, err = pls.AddTracks(ctx, playlistId, payload.Ids); err != nil {
			writePlaylistError(w, err, http.StatusBadRequest)
			return
		}
		count += c
		if c, err = pls.AddAlbums(ctx, playlistId, payload.AlbumIds); err != nil {
			writePlaylistError(w, err, http.StatusBadRequest)
			return
		}
		count += c
		if c, err = pls.AddArtists(ctx, playlistId, payload.ArtistIds); err != nil {
			writePlaylistError(w, err, http.StatusBadRequest)
			return
		}
		count += c
		if c, err = pls.AddDiscs(ctx, playlistId, payload.Discs); err != nil {
			writePlaylistError(w, err, http.StatusBadRequest)
			return
		}
		count += c

		// Must be a JSON object: the React-Admin `create` call reads `id` from the parsed body, even if it is missing
		_, err = fmt.Fprintf(w, `{"added":%d}`, count)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
		}
	}
}

func reorderItem(pls playlists.Playlists) http.HandlerFunc {
	type reorderPayload struct {
		InsertBefore string `json:"insert_before"`
	}

	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		p := req.Params(r)
		playlistId, _ := p.String(":playlistId")
		id := p.IntOr(":id", 0)
		if id == 0 {
			http.Error(w, "invalid id", http.StatusBadRequest)
			return
		}
		var payload reorderPayload
		if !server.DecodeJSONBody(w, r, maxSmallJSONBody, &payload) {
			return
		}
		newPos, err := strconv.Atoi(payload.InsertBefore)
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		err = pls.ReorderTrack(ctx, playlistId, id, newPos)
		if err != nil {
			writePlaylistError(w, err, http.StatusBadRequest)
			return
		}

		_, err = w.Write(fmt.Appendf(nil, `{"id":"%d"}`, id))
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
		}
	}
}

func getSongPlaylists(svc playlists.Playlists) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		p := req.Params(r)
		trackId, _ := p.String(":id")
		playlists, err := svc.GetPlaylists(r.Context(), trackId)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		data, err := json.Marshal(playlists)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		_, _ = w.Write(data)
	}
}

func uploadPlaylistImage(pls playlists.Playlists) http.HandlerFunc {
	return handleImageUpload(func(ctx context.Context, reader io.Reader, ext string) error {
		playlistId := chi.URLParamFromCtx(ctx, "id")
		return pls.SetImage(ctx, playlistId, reader, ext)
	})
}

func fetchPlaylistImage(pls playlists.Playlists) http.HandlerFunc {
	maxImageSize := artwork.MaxImageUploadSize()
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		if !checkImageUploadPermission(w, r) {
			return
		}

		playlistId := chi.URLParam(r, "id")
		if playlistId == "" {
			http.Error(w, "missing playlist id", http.StatusBadRequest)
			return
		}

		var reqBody fetchPlaylistImageRequest
		if err := json.NewDecoder(r.Body).Decode(&reqBody); err != nil {
			http.Error(w, "invalid request body", http.StatusBadRequest)
			return
		}

		imageURL := strings.TrimSpace(reqBody.ImageURL)
		if imageURL == "" {
			http.Error(w, "imageUrl is required", http.StatusBadRequest)
			return
		}

		fetchCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
		defer cancel()

		fetchReq, err := http.NewRequestWithContext(fetchCtx, http.MethodGet, imageURL, nil)
		if err != nil {
			http.Error(w, "invalid imageUrl", http.StatusBadRequest)
			return
		}
		fetchReq.Header.Set("User-Agent", "Navidrome/online-playlist-sync")

		resp, err := http.DefaultClient.Do(fetchReq)
		if err != nil {
			log.Error(ctx, "Error fetching remote playlist image", "playlistId", playlistId, "imageUrl", imageURL, err)
			http.Error(w, "failed to fetch remote image", http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()

		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			http.Error(w, "failed to fetch remote image", http.StatusBadGateway)
			return
		}

		limited := io.LimitReader(resp.Body, maxImageSize+1)
		payload, err := io.ReadAll(limited)
		if err != nil {
			log.Error(ctx, "Error reading remote playlist image", "playlistId", playlistId, "imageUrl", imageURL, err)
			http.Error(w, "failed to read remote image", http.StatusBadGateway)
			return
		}
		if int64(len(payload)) > maxImageSize {
			http.Error(w, "remote image too large", http.StatusBadRequest)
			return
		}

		_, format, err := image.DecodeConfig(bytes.NewReader(payload))
		if err != nil {
			log.Error(ctx, "Remote playlist image is not a valid image", "playlistId", playlistId, "imageUrl", imageURL, err)
			http.Error(w, "remote file is not a valid image", http.StatusBadRequest)
			return
		}

		ext := "." + format
		if ext == "." || ext == "" {
			ext = strings.ToLower(filepath.Ext(imageURL))
		}
		if ext == "" || ext == "." {
			http.Error(w, "could not determine image type", http.StatusBadRequest)
			return
		}

		if err := pls.SetImage(ctx, playlistId, bytes.NewReader(payload), ext); err != nil {
			if errors.Is(err, model.ErrNotAuthorized) {
				http.Error(w, "not authorized", http.StatusForbidden)
				return
			}
			if errors.Is(err, model.ErrNotFound) {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			log.Error(ctx, "Error saving fetched playlist image", "playlistId", playlistId, err)
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		_, _ = fmt.Fprintf(w, `{"status":"ok"}`)
	}
}

func deletePlaylistImage(pls playlists.Playlists) http.HandlerFunc {
	return handleImageDelete(func(ctx context.Context) error {
		playlistId := chi.URLParamFromCtx(ctx, "id")
		return pls.RemoveImage(ctx, playlistId)
	})
}
