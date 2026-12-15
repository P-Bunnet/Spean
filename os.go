package main

import (
	"errors"
	"strings"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
	"golang.org/x/crypto/ssh"

	"spean/internal/config"
)

// detectOS looks the server's OS up once per host, for its icon. It runs on a separate exec
// channel, so nothing reaches the shell or its history.
func (a *App) detectOS(alias string, client *ssh.Client) {
	if config.OS(alias) != "" {
		return
	}
	s, err := client.NewSession()
	if err != nil {
		return
	}
	defer s.Close()
	timer := time.AfterFunc(10*time.Second, func() { s.Close() })
	defer timer.Stop()
	out, err := s.Output("cat /etc/os-release 2>/dev/null || uname -s")
	var exit *ssh.ExitError
	if err != nil && !errors.As(err, &exit) {
		return // connection trouble: try again next time
	}
	if config.SetOS(alias, parseOS(string(out))) {
		runtime.EventsEmit(a.ctx, "hosts:changed")
	}
}

// parseOS reads os-release's ID, or uname's answer. Anything odd is "unknown".
func parseOS(out string) string {
	name := ""
	for _, line := range strings.Split(out, "\n") {
		if v, ok := strings.CutPrefix(strings.TrimSpace(line), "ID="); ok {
			name = strings.ToLower(strings.Trim(v, `"'`))
		}
	}
	if name == "" {
		switch strings.TrimSpace(out) {
		case "Darwin":
			name = "macos"
		case "Linux":
			name = "linux"
		case "FreeBSD":
			name = "freebsd"
		}
	}
	if name == "" || len(name) > 32 || strings.Trim(name, "abcdefghijklmnopqrstuvwxyz0123456789._-") != "" {
		return "unknown"
	}
	return name
}
