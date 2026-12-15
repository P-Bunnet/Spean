package main

import "testing"

func TestParseOS(t *testing.T) {
	for out, want := range map[string]string{
		"NAME=\"Ubuntu\"\nVERSION_ID=\"22.04\"\nID=ubuntu\nID_LIKE=debian\n": "ubuntu",
		"ID=\"rocky\"\r\n":   "rocky",
		"Darwin\n":           "macos",
		"Welcome to router>": "unknown",
		"ID=<script>":        "unknown",
		"":                   "unknown",
	} {
		if got := parseOS(out); got != want {
			t.Errorf("parseOS(%q) = %q, want %q", out, got, want)
		}
	}
}
