//go:build selftest

package main

import "testing"

func TestTrialVerdict(t *testing.T) {
	good := `{"order":"sub","set":"on","frames":true,"hostLive":true,"peerLive":true,"hung":true}`
	off := `{"order":"off","set":"-","frames":true,"hostLive":false,"peerLive":false,"hung":true}`
	cases := []struct {
		name  string
		goos  string
		lines []string
		bad   bool
	}{
		{"効いている", "darwin", []string{off, good}, false},
		{"Mac以外では見ない", "linux", []string{off}, false},
		{"結果が無い", "darwin", []string{off}, true},
		{"入らない", "darwin", []string{`{"order":"sub","set":"refused","frames":true,"hostLive":true,"peerLive":true,"hung":true}`}, true},
		{"枠が映らない", "darwin", []string{`{"order":"sub","set":"on","frames":false}`}, true},
		{"もう1枚も固まった", "darwin", []string{`{"order":"sub","set":"on","frames":true,"hostLive":true,"peerLive":false,"hung":true}`}, true},
		{"窓も固まった", "darwin", []string{`{"order":"sub","set":"on","frames":true,"hostLive":false,"peerLive":false,"hung":true}`}, true},
		{"途中で落ちた", "darwin", []string{`{"order":"sub","note":"途中で落ちた"}`}, true},
	}
	for _, c := range cases {
		if got := trialVerdict(c.goos, c.lines); (got != "") != c.bad {
			t.Errorf("%s: %q", c.name, got)
		}
	}
}
