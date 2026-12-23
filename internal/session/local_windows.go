package session

import (
	"context"
	"os"
	"os/exec"
	"sync"

	"github.com/UserExistsError/conpty"
)

// Local runs PowerShell (or cmd) in a Windows pseudo console; same surface as Session.
// ConPTY needs Windows 10 1809 or later; older versions get an error from StartLocal.
// ponytail: xterm is not told the Windows build (its windowsPty option), so resizing on Windows 10
// may repeat a few lines. Pass the build number through if users notice.
type Local struct {
	mu     sync.Mutex // guards closed: the console must not be used after it is freed
	closed bool
	pty    *conpty.ConPty
	cancel context.CancelFunc
}

func localShell() string {
	for _, name := range []string{"pwsh.exe", "powershell.exe"} {
		if p, err := exec.LookPath(name); err == nil {
			return `"` + p + `" -NoLogo`
		}
	}
	if c := os.Getenv("COMSPEC"); c != "" {
		return `"` + c + `"`
	}
	return "cmd.exe"
}

func StartLocal(cols, rows int, onData func([]byte), onExit func(error)) (*Local, error) {
	home, _ := os.UserHomeDir()
	p, err := conpty.Start(localShell(), conpty.ConPtyDimensions(cols, rows), conpty.ConPtyWorkDir(home))
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithCancel(context.Background())
	l := &Local{pty: p, cancel: cancel}

	drained := make(chan struct{})
	go func() {
		defer close(drained)
		buf := make([]byte, 32*1024)
		for {
			n, err := p.Read(buf)
			if n > 0 {
				out := make([]byte, n)
				copy(out, buf[:n])
				onData(out)
			}
			if err != nil {
				return
			}
		}
	}()
	// The console's output never ends by itself: wait for the shell, then free the console, which
	// flushes the last output and unblocks the reader. Only this goroutine frees it.
	go func() {
		_, err := p.Wait(ctx)
		cancel()
		l.mu.Lock()
		l.closed = true
		p.Close()
		l.mu.Unlock()
		<-drained
		onExit(err)
	}()
	return l, nil
}

func (l *Local) Write(b []byte) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if !l.closed {
		l.pty.Write(b)
	}
}

func (l *Local) Resize(cols, rows int) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if !l.closed {
		l.pty.Resize(cols, rows)
	}
}

// Close ends the shell; the goroutine in StartLocal then frees the console.
func (l *Local) Close() {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.closed {
		return
	}
	l.cancel()
	if p, err := os.FindProcess(l.pty.Pid()); err == nil {
		p.Kill()
	}
}
