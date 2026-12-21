//go:build !windows

package sshx

import (
	"path/filepath"
	"testing"

	"golang.org/x/crypto/ssh"

	"spean/internal/config"
	"spean/internal/vault"
)

// The server's password changed: the stored one is refused and the user must be asked.
func TestStaleStoredPasswordPrompts(t *testing.T) {
	v := vault.New(filepath.Join(t.TempDir(), "vault.json"))
	if err := v.Create("master-password"); err != nil {
		t.Fatal(err)
	}
	if err := v.SetHost("srv", vault.Secret{Password: "old"}); err != nil {
		t.Fatal(err)
	}
	was := Secrets
	Secrets = v
	t.Cleanup(func() { Secrets = was })

	addr := passwordServer(t, "new", nil)
	p := &stubPrompter{password: "new"}
	c, err := ssh.Dial("tcp", addr, &ssh.ClientConfig{
		User:            "u",
		Auth:            passwordMethods(config.Hop{Alias: "srv", User: "u", Addr: addr}, p),
		HostKeyCallback: ssh.InsecureIgnoreHostKey(), // throwaway in-process test server
	})
	if err != nil {
		t.Fatal(err)
	}
	c.Close()
	if p.asked != 1 {
		t.Fatalf("asked %d times, want 1", p.asked)
	}
}
