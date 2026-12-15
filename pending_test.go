package main

import "testing"

// A tab closed (or reconnected) while dialing must not be registered afterwards.
func TestClaimAfterDisconnect(t *testing.T) {
	a := &App{tabs: map[string]*tab{}, pending: map[string]*tab{}}
	first, second := &tab{}, &tab{}
	a.begin("1", first)
	a.Disconnect("1")
	if a.claim("1", first) {
		t.Fatal("claimed a closed tab")
	}
	a.begin("1", first)
	a.begin("1", second)
	if a.claim("1", first) || !a.claim("1", second) {
		t.Fatal("only the newest connect may claim")
	}
}
