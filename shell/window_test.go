package main

import "testing"

func TestMayOpen(t *testing.T) {
	for url, want := range map[string]bool{"https://example.com": true, "http://example.com": false, "file:///etc/passwd": false, "javascript:alert(1)": false, "/bin/sh": false, "": false} {
		if mayOpen(url) != want {
			t.Errorf("%q: %v のはず", url, want)
		}
	}
}
