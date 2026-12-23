package session

import (
	"strings"
	"sync"
	"testing"
	"time"
)

func startTestShell(t *testing.T) (*Local, func() string, chan struct{}) {
	t.Helper()
	var mu sync.Mutex
	var out strings.Builder
	exited := make(chan struct{})
	l, err := StartLocal(100, 30,
		func(b []byte) { mu.Lock(); out.Write(b); mu.Unlock() },
		func(error) { close(exited) })
	if err != nil {
		t.Fatal(err)
	}
	return l, func() string { mu.Lock(); defer mu.Unlock(); return out.String() }, exited
}

func waitExit(t *testing.T, exited chan struct{}) {
	t.Helper()
	select {
	case <-exited:
	case <-time.After(30 * time.Second):
		t.Fatal("onExit never called")
	}
}

func TestLocalRunsCommandAndExits(t *testing.T) {
	l, output, exited := startTestShell(t)
	l.Resize(120, 40)
	l.Write([]byte("cmd /c set /a 1234+4321\r")) // the sum only appears if the command ran
	for deadline := time.Now().Add(60 * time.Second); !strings.Contains(output(), "5555"); {
		if time.Now().After(deadline) {
			t.Fatalf("no result; output: %q", output())
		}
		time.Sleep(100 * time.Millisecond)
	}
	l.Write([]byte("exit\r"))
	waitExit(t, exited)
	l.Write([]byte("x")) // after exit: ignored, no crash
	l.Resize(80, 24)
	l.Close()
}

func TestWindowsBuild(t *testing.T) {
	if n := WindowsBuild(); n < 17763 { // 1809, the first with ConPTY
		t.Fatalf("build %d", n)
	}
}

func TestLocalCloseEndsShell(t *testing.T) {
	l, _, exited := startTestShell(t)
	l.Close()
	l.Close()
	waitExit(t, exited)
}
