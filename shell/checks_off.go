//go:build !selftest

package main

// 配るアプリの形。確かめ用のコード（selftest.go、trial.go）と、その入口（--try、SELFTEST）は入らない。
// 確かめのときは go build -tags selftest で組み立て、checks_on.go が代わりに入る。

import "github.com/egoist/mygo"

func tryArgs([]string) bool { return false }

func startSelftest(_, _, _ *mygo.Window, _ string) {}
