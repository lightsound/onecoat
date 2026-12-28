package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestPathFromReadsOnlyBetweenMarks(t *testing.T) {
	got, ok := pathFrom("ようこそ\n" + pathMark + "/a:/b" + pathMark + "\nさようなら")
	if !ok || got != "/a:/b" {
		t.Fatal(got, ok)
	}
	for _, out := range []string{"", "/a:/b", pathMark + pathMark, pathMark + "/a"} {
		if got, ok := pathFrom(out); ok {
			t.Fatal("印が無いのに読んだ", out, got)
		}
	}
}

func TestMergePathsKeepsFirstAndDropsRepeats(t *testing.T) {
	if got := mergePaths("/a:/b", "", "/b:/c::/a"); got != "/a:/b:/c" {
		t.Fatal(got)
	}
}

func TestAskShellHearsPath(t *testing.T) {
	t.Setenv("PATH", "/usr/bin:/bin")
	got, ok := askShell("/bin/sh", "-lc")
	if !ok || got == "" {
		t.Fatal(got, ok)
	}
	if _, ok := askShell(filepath.Join(t.TempDir(), "no-shell"), "-lc"); ok {
		t.Fatal("無いシェルから答えが来た")
	}
}

func TestCoreCommand(t *testing.T) {
	t.Setenv("CORE", "/x/core.js")
	name, args, err := coreCommand("/s/store.db")
	if err != nil || name != "bun" || len(args) != 2 || args[0] != "/x/core.js" || args[1] != "/s/store.db" {
		t.Fatal(name, args, err)
	}
	t.Setenv("CORE", "")
	name, args, err = coreCommand("/s/store.db")
	if err != nil || filepath.Base(name) != "core" || len(args) != 1 {
		t.Fatal(name, args, err)
	}
}

// sampleIn は、見本アプリ入りの「アプリの中」を作る。
func sampleIn(t *testing.T) (res, own string) {
	t.Helper()
	res, own = t.TempDir(), t.TempDir()
	for file, body := range map[string]string{
		"sample/tournament/src/main.tsx": "export {}",
		"sample/paths":                   "/s/winter,/nowhere\n",
		"node_modules/x/index.js":        "",
		"node_modules/_bin/vp":           "",
	} {
		at := filepath.Join(res, file)
		if err := os.MkdirAll(filepath.Dir(at), 0o700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(at, []byte(body), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	return res, own
}

func TestUseSampleMakesAnEditableCopyAndKeepsEdits(t *testing.T) {
	res, own := sampleIn(t)
	t.Setenv("MIRROR", "")
	t.Setenv("MIRROR_PATHS", "")
	if err := useSample(res, own); err != nil {
		t.Fatal(err)
	}
	root := filepath.Join(own, "sample", "tournament")
	if os.Getenv("MIRROR") != root || os.Getenv("MIRROR_PATHS") != "/s/winter,/nowhere" {
		t.Fatal(os.Getenv("MIRROR"), os.Getenv("MIRROR_PATHS"))
	}
	for _, part := range []string{"x/index.js", ".bin/vp"} {
		if _, err := os.Stat(filepath.Join(root, "node_modules", part)); err != nil {
			t.Fatal("部品への道がつながっていない", err)
		}
	}
	// 試した直しは、開き直しても残る。アプリの場所が変わったら、部品への道はつなぎ直す
	main := filepath.Join(root, "src", "main.tsx")
	if err := os.WriteFile(main, []byte("直した"), 0o600); err != nil {
		t.Fatal(err)
	}
	moved := filepath.Join(t.TempDir(), "moved")
	if err := os.Rename(res, moved); err != nil {
		t.Fatal(err)
	}
	t.Setenv("MIRROR", "")
	if err := useSample(moved, own); err != nil {
		t.Fatal(err)
	}
	if body, err := os.ReadFile(main); err != nil || string(body) != "直した" {
		t.Fatal(string(body), err)
	}
	if _, err := os.Stat(filepath.Join(root, "node_modules", "x", "index.js")); err != nil {
		t.Fatal("動かしたあと、部品への道が切れた", err)
	}
}

func TestUseSampleLeavesAChosenAppAlone(t *testing.T) {
	res, own := sampleIn(t)
	t.Setenv("MIRROR", "/chosen")
	if err := useSample(res, own); err != nil || os.Getenv("MIRROR") != "/chosen" {
		t.Fatal(os.Getenv("MIRROR"), err)
	}
	if _, err := os.Stat(filepath.Join(own, "sample")); err == nil {
		t.Fatal("選んだ相手がいるのに、見本アプリを写した")
	}
	// 見本アプリが入っていないアプリでは、映す相手なしで開く
	t.Setenv("MIRROR", "")
	if err := useSample(t.TempDir(), own); err != nil || os.Getenv("MIRROR") != "" {
		t.Fatal(os.Getenv("MIRROR"), err)
	}
}
