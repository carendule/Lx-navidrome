package nativeapi

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"sync"
	"time"

	"github.com/navidrome/navidrome/log"
)

const onlineScriptWorkerIdleTimeout = 2 * time.Minute
const onlineScriptMaxIdleWorkers = 16

type onlineScriptWorkerKey struct {
	id          string
	scriptHash  [sha256.Size]byte
	allowUnsafe bool
	info        onlineScriptInfo
}

type onlineScriptWorker struct {
	key    onlineScriptWorkerKey
	cmd    *exec.Cmd
	stdin  io.WriteCloser
	stdout io.ReadCloser
	encode *json.Encoder
	decode *json.Decoder
	idle   *time.Timer
}

var onlineScriptWorkers = struct {
	sync.Mutex
	idle map[string]*onlineScriptWorker
}{idle: make(map[string]*onlineScriptWorker)}

func startOnlineScriptWorker(key onlineScriptWorkerKey) (*onlineScriptWorker, error) {
	cmd := exec.Command("node", "-e", nodeOnlineDownloadScript)
	cmd.Env = append(os.Environ(), fmt.Sprintf("ND_TIMEOUT_MS=%d", onlineDownloadScriptTimeout.Milliseconds()))
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		_ = stdin.Close()
		return nil, err
	}
	if err := cmd.Start(); err != nil {
		_ = stdin.Close()
		_ = stdout.Close()
		return nil, err
	}
	return &onlineScriptWorker{
		key: key, cmd: cmd, stdin: stdin, stdout: stdout,
		encode: json.NewEncoder(stdin), decode: json.NewDecoder(stdout),
	}, nil
}

func (w *onlineScriptWorker) interrupt() {
	_ = w.cmd.Process.Kill()
	_ = w.stdin.Close()
	_ = w.stdout.Close()
}

func (w *onlineScriptWorker) close() {
	w.interrupt()
	_ = w.cmd.Wait()
}

func takeOnlineScriptWorker(id string) *onlineScriptWorker {
	onlineScriptWorkers.Lock()
	defer onlineScriptWorkers.Unlock()
	worker := onlineScriptWorkers.idle[id]
	if worker != nil {
		delete(onlineScriptWorkers.idle, id)
		worker.idle.Stop()
		worker.idle = nil
	}
	return worker
}

func discardOnlineScriptWorker(id string) {
	if worker := takeOnlineScriptWorker(id); worker != nil {
		worker.close()
	}
}

func keepOnlineScriptWorker(ctx context.Context, worker *onlineScriptWorker) bool {
	// Serialize with enable/delete so an active request cannot restore a disabled worker.
	onlineSourceMu.Lock()
	defer onlineSourceMu.Unlock()
	sources, err := loadOnlineSources()
	if err != nil {
		log.Warn(ctx, "Could not check online source before retaining script worker", err)
		return false
	}
	enabled := false
	for _, source := range sources {
		if source.ID == worker.key.id && source.Enabled && source.AllowUnsafeVM == worker.key.allowUnsafe && source.scriptInfo() == worker.key.info {
			enabled = true
			break
		}
	}
	if !enabled {
		return false
	}

	onlineScriptWorkers.Lock()
	defer onlineScriptWorkers.Unlock()
	id := worker.key.id
	if onlineScriptWorkers.idle[id] != nil || len(onlineScriptWorkers.idle) >= onlineScriptMaxIdleWorkers {
		return false
	}
	var timer *time.Timer
	timer = time.AfterFunc(onlineScriptWorkerIdleTimeout, func() {
		onlineScriptWorkers.Lock()
		if onlineScriptWorkers.idle[id] != worker || worker.idle != timer {
			onlineScriptWorkers.Unlock()
			return
		}
		delete(onlineScriptWorkers.idle, id)
		onlineScriptWorkers.Unlock()
		worker.close()
	})
	worker.idle = timer
	onlineScriptWorkers.idle[id] = worker
	return true
}

func runOnlineScript(ctx context.Context, source onlineSource, input onlineDownloadResolveInput, output any) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	key := onlineScriptWorkerKey{source.ID, sha256.Sum256([]byte(input.Script)), source.AllowUnsafeVM, source.scriptInfo()}
	worker := takeOnlineScriptWorker(source.ID)
	if worker != nil && worker.key != key {
		worker.close()
		worker = nil
	}
	reused := worker != nil
	if !reused {
		var err error
		worker, err = startOnlineScriptWorker(key)
		if err != nil {
			return err
		}
		input.AllowUnsafe = key.allowUnsafe
		input.ScriptInfo = &key.info
	} else {
		input.Script = ""
	}
	retained := false
	defer func() {
		if !retained {
			worker.close()
		}
	}()

	interrupted := make(chan struct{})
	stop := context.AfterFunc(ctx, func() {
		worker.interrupt()
		close(interrupted)
	})
	var reply struct {
		Ready  bool            `json:"ready"`
		Update bool            `json:"update"`
		Result json.RawMessage `json:"result"`
	}
	err := worker.encode.Encode(input)
	if err == nil {
		err = worker.decode.Decode(&reply)
	}
	if !stop() {
		<-interrupted
	}
	if ctx.Err() != nil {
		return ctx.Err()
	}
	if err != nil {
		return fmt.Errorf("online script worker communication failed: %w", err)
	}
	if err := json.Unmarshal(reply.Result, output); err != nil {
		return fmt.Errorf("invalid online script response: %w", err)
	}
	if reply.Update {
		log.Info(ctx, "Online source script reported an update", "source", source.Name)
	}
	if reply.Ready {
		retained = keepOnlineScriptWorker(ctx, worker)
	}
	return nil
}
