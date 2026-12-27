package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io/fs"
	"path"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
)

// 画面と部品のつながり。各ファイルのimportを読んで作る。
// ファイルの版は「自分の中身＋使っているもの全部の版」から決まるので、部品を直すと、それを使う画面の版だけが変わる。

var importLine = regexp.MustCompile(`(?m)^(import|export)\s*(?:(\{[^}]*\}|\* as \w+|\w+)\s+from\s+)?"([^"]+)";?$`)

type file struct {
	path string
	text string
	deps []string // つながっている先のファイル
	raw  []string // まとめファイルを1つの塊として数えたときの、つながり
}

type graph struct {
	mu    sync.RWMutex
	files map[string]*file
	names map[string]string // まとめファイルが出している名前 → 実際のファイル
	hash  map[string]string // ファイル → 版
	blobs map[string]string // 版つきのアドレス → 配る中身
	entry map[string]string // 画面の名前 → 入口のアドレス
	hub   string
}

const barrel = "src/ui/index.js"

func loadGraph(root fs.FS) (*graph, error) {
	g := &graph{files: map[string]*file{}, blobs: map[string]string{}, hub: barrel}
	err := fs.WalkDir(root, "src", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, err := fs.ReadFile(root, p)
		g.files[p] = &file{path: p, text: string(b)}
		return err
	})
	if err != nil {
		return nil, err
	}
	return g, g.build()
}

func (g *graph) resolve(from, spec string) string {
	if spec == "@ui" {
		return g.hub
	}
	if !strings.HasPrefix(spec, ".") {
		return ""
	}
	p := path.Join(path.Dir(from), spec)
	for _, c := range []string{p, p + ".js", p + "/index.js"} {
		if g.files[c] != nil {
			return c
		}
	}
	return ""
}

// build は、つながりと版を計算し直す。
func (g *graph) build() error {
	g.names = map[string]string{}
	for _, m := range importLine.FindAllStringSubmatch(g.files[g.hub].text, -1) {
		for n := range strings.SplitSeq(strings.Trim(m[2], "{} "), ",") {
			g.names[strings.TrimSpace(n)] = g.resolve(g.hub, m[3])
		}
	}
	for _, f := range g.files {
		f.deps, f.raw = nil, nil
		for _, m := range importLine.FindAllStringSubmatch(f.text, -1) {
			to := g.resolve(f.path, m[3])
			if to == "" {
				continue
			}
			f.raw = append(f.raw, to)
			if to != g.hub {
				f.deps = append(f.deps, to)
				continue
			}
			for n := range strings.SplitSeq(strings.Trim(m[2], "{} "), ",") {
				name, _, _ := strings.Cut(strings.TrimSpace(n), " as ")
				p := g.names[name]
				if p == "" {
					return fmt.Errorf("%s が使う %s が見つからない", f.path, name)
				}
				if !slices.Contains(f.deps, p) {
					f.deps = append(f.deps, p)
				}
			}
		}
	}
	g.hash, g.entry = map[string]string{}, map[string]string{}
	for p := range g.files {
		if p != g.hub {
			g.version(p)
		}
	}
	for p := range g.files {
		if name, ok := strings.CutPrefix(p, "src/screens/"); ok {
			name = strings.TrimSuffix(name, ".js")
			var css strings.Builder
			for _, c := range g.reach(p) {
				if strings.HasSuffix(c, ".css") {
					css.WriteString(g.files[c].text)
				}
			}
			a := "e/" + g.hash[p] + "/" + name + ".js"
			text, _ := json.Marshal(css.String())
			g.blobs[a] = fmt.Sprintf("export { default, cases } from \"../../m/%s/%s\";\nexport const css = %s;\n", g.hash[p], p, text)
			g.entry[name] = a
		}
	}
	return nil
}

// reach は、p から使っているファイルを全部、使われる側を先にして返す。
func (g *graph) reach(p string) (out []string) {
	seen := map[string]bool{}
	var walk func(string)
	walk = func(p string) {
		if seen[p] {
			return
		}
		seen[p] = true
		for _, d := range g.files[p].deps {
			walk(d)
		}
		out = append(out, p)
	}
	walk(p)
	return
}

// version は版を決め、importの行き先を版つきのアドレスに書き換えたものを、配れるようにする。
func (g *graph) version(p string) string {
	if h := g.hash[p]; h != "" {
		return h
	}
	f := g.files[p]
	h := sha256.New()
	h.Write([]byte(f.text))
	for _, d := range f.deps {
		h.Write([]byte(g.version(d)))
	}
	v := hex.EncodeToString(h.Sum(nil))[:12]
	g.hash[p] = v
	if strings.HasSuffix(p, ".css") {
		return v
	}
	up := strings.Repeat("../", strings.Count(p, "/")+2) // m/版/src/… から見た一番上
	a := "m/" + v + "/" + p
	if g.blobs[a] != "" {
		return v
	}
	g.blobs[a] = importLine.ReplaceAllStringFunc(f.text, func(l string) string {
		m := importLine.FindStringSubmatch(l)
		link := func(to string) string { return up + "m/" + g.hash[to] + "/" + to }
		switch to := g.resolve(p, m[3]); {
		case to == "":
			return strings.Replace(l, `"`+m[3]+`"`, `"`+up+`vendor.js"`, 1)
		case strings.HasSuffix(to, ".css"):
			return "" // CSSは画面ごとにまとめて渡す
		case to == g.hub:
			var b strings.Builder
			for n := range strings.SplitSeq(strings.Trim(m[2], "{} "), ",") {
				n = strings.TrimSpace(n)
				name, _, _ := strings.Cut(n, " as ")
				fmt.Fprintf(&b, "import { %s } from %q;", n, link(g.names[name]))
			}
			return b.String()
		default:
			return strings.Replace(l, `"`+m[3]+`"`, `"`+link(to)+`"`, 1)
		}
	})
	return v
}

// edit は1つのファイルを書き換え、版が変わった画面の名前を返す。whole は、まとめファイルを塊として数えた場合の画面の数。
func (g *graph) edit(p, from, to string) (changed []string, whole int, took time.Duration, err error) {
	t0 := time.Now()
	g.mu.Lock()
	defer g.mu.Unlock()
	f := g.files[p]
	if f == nil || !strings.Contains(f.text, from) {
		return nil, 0, 0, fmt.Errorf("%s に書き換える場所がない", p)
	}
	old := g.entry
	f.text = strings.Replace(f.text, from, to, 1)
	if err = g.build(); err != nil {
		return
	}
	for n, a := range g.entry {
		if old[n] != a {
			changed = append(changed, n)
		}
	}
	slices.Sort(changed)
	took = time.Since(t0)
	for q := range g.files {
		if strings.HasPrefix(q, "src/screens/") && g.rawUses(q, p, map[string]bool{}) {
			whole++
		}
	}
	return
}

func (g *graph) rawUses(p, want string, seen map[string]bool) bool {
	if p == want {
		return true
	}
	if seen[p] {
		return false
	}
	seen[p] = true
	for _, d := range g.files[p].raw {
		if g.rawUses(d, want, seen) {
			return true
		}
	}
	return false
}
