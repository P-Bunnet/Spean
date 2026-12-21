package main

import (
	"io"
	"os"
	"path/filepath"
	"testing"

	"github.com/pkg/sftp"

	"spean/internal/transfer"
)

// Saving over an existing file, through a symlink too, keeps the link and the new content.
func TestWriteFileReplacesExisting(t *testing.T) {
	inR, inW := io.Pipe()
	outR, outW := io.Pipe()
	srv, err := sftp.NewServer(struct {
		io.Reader
		io.WriteCloser
	}{inR, outW})
	if err != nil {
		t.Fatal(err)
	}
	go srv.Serve()
	c, err := sftp.NewClientPipe(outR, inW)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { srv.Close(); c.Close() })
	a := &App{}
	dir := t.TempDir()
	file, link := filepath.Join(dir, "logs.txt"), filepath.Join(dir, "link.txt")
	os.WriteFile(file, []byte("old"), 0640)
	if err := os.Symlink("logs.txt", link); err != nil {
		t.Skip(err)
	}
	remote := transfer.Remote{C: c}
	for _, p := range []string{file, link} {
		// local, through the real WriteFile
		if err := a.WriteFile("local", p, "local"+p); err != nil {
			t.Fatal(p, err)
		}
		if got, _ := os.ReadFile(file); string(got) != "local"+p {
			t.Fatalf("local %s: got %q", p, got)
		}
		// remote, the two steps WriteFile takes over SFTP
		to := followLinks(remote, p)
		os.WriteFile(to+".spean-tmp", []byte("remote"+p), 0600)
		if err := replaceFile(remote, to+".spean-tmp", to); err != nil {
			t.Fatal(p, err)
		}
		if got, _ := os.ReadFile(file); string(got) != "remote"+p {
			t.Fatalf("remote %s: got %q", p, got)
		}
	}
	if fi, _ := os.Lstat(link); fi.Mode()&os.ModeSymlink == 0 {
		t.Fatal("link replaced by a file")
	}
}
