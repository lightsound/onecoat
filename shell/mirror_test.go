package main

import (
	"strings"
	"testing"
)

func TestReadUp(t *testing.T) {
	got, err := readUp(strings.NewReader("fixture config loaded\n{\"other\":1}\n{\"t\":\"up\",\"port\":5173,\"secret\":\"abc\"}\nlater\n"))
	if err != nil || got.Port != 5173 || got.Secret != "abc" {
		t.Fatalf("起きた知らせを読めない: %+v %v", got, err)
	}
	if _, err := readUp(strings.NewReader("{\"t\":\"failed\",\"why\":\"Vite+ が無い\"}\n")); err == nil || err.Error() != "Vite+ が無い" {
		t.Fatalf("失敗の理由を運べない: %v", err)
	}
	if _, err := readUp(strings.NewReader("only noise\n")); err == nil {
		t.Fatal("何も言わずに終わったのに、失敗にならない")
	}
}

func TestMirrorPaths(t *testing.T) {
	if got := mirrorPaths(" /s/winter, /s/broken ,x,,/nothing"); strings.Join(got, "|") != "/s/winter|/s/broken|/nothing" {
		t.Fatalf("道の一覧が違う: %v", got)
	}
	if got := mirrorPaths(""); len(got) != 1 || got[0] != "/" {
		t.Fatalf("無いときは最初の画面だけ: %v", got)
	}
}

func TestMirrorNone(t *testing.T) {
	m := newMirrorHost()
	m.start("")
	got, err := m.wait(make(chan struct{}))
	if err != nil || got.Port != 0 || got.Why == "" {
		t.Fatalf("映すアプリが無いときの答えが違う: %+v %v", got, err)
	}
}
