package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"time"
	"unsafe"

	"github.com/ebitengine/purego"
)

// Blood版の画像工場。Bloodで作った部品（libfactory）を、GoからC言語の約束で呼ぶ。
var (
	bloodMakeC    func(src *byte, srcLen uintptr, sw, sh uint32, out *byte, outLen uintptr) int32
	bloodCompareC func(a *byte, aLen uintptr, b *byte, bLen uintptr, w, h uint32, ask *int32, askLen uintptr, out *byte, outLen uintptr, stats *uint32, statsLen uintptr) int32
	bloodEnter    func() int32
	bloodLeave    func()
	bloodErr      = errors.New("読み込んでいない")
)

// tryBlood は、別のプロセスで一度だけ動かしてみる。部品がこのMacで落ちても、アプリごと落ちないようにするため。
func tryBlood() {
	exe, _ := os.Executable()
	ctx, stop := context.WithTimeout(context.Background(), 15*time.Second)
	defer stop()
	cmd := exec.CommandContext(ctx, exe, probeArg)
	if out, err := cmd.CombinedOutput(); err != nil {
		text := []rune(strings.TrimSpace(string(out)))
		bloodErr = fmt.Errorf("試しに動かしたら失敗（%v）%s", err, string(text[:min(len(text), 300)]))
		return
	}
	loadBlood()
}

const probeArg = "--try-blood"

// probe は、tryBlood から呼ばれる側。1枚分を作って、Go版と同じになるかを見る。
func probe() {
	loadBlood()
	if bloodErr != nil {
		fmt.Println(bloodErr)
		os.Exit(1)
	}
	src := make([]byte, 1200*800*4)
	for i := range src {
		src[i] = byte(i*7 ^ i>>9)
	}
	x, y := make([]byte, madeLen), make([]byte, madeLen)
	bloodEnter()
	makeGo(src, 1200, 800, x)
	if n := makeBlood(src, 1200, 800, y); n != madeLen || !bytes.Equal(x, y) {
		fmt.Println("Goと違う結果になった", n)
		os.Exit(1)
	}
	a, b, ask := sampleShots(4)
	p, q := newSheet(len(ask)/8), newSheet(len(ask)/8)
	if n := compareGo(a, b, shotW, shotH, ask, p.out, p.stats); n == 0 || n != compareBlood(a, b, shotW, shotH, ask, q.out, q.stats) || !p.same(q) {
		fmt.Println("くらべた結果がGoと違う")
		os.Exit(1)
	}
}

func loadBlood() {
	name := "libfactory.so"
	if runtime.GOOS == "darwin" {
		name = "libfactory.dylib"
	}
	exe, _ := os.Executable()
	dir := filepath.Dir(exe)
	var h uintptr
	for _, p := range []string{filepath.Join(dir, "../Frameworks", name), filepath.Join(dir, name), os.Getenv("FACTORY_LIB")} {
		if p == "" {
			continue
		}
		if h, bloodErr = purego.Dlopen(p, purego.RTLD_NOW|purego.RTLD_LOCAL); bloodErr == nil {
			break
		}
	}
	if bloodErr != nil {
		return
	}
	purego.RegisterLibFunc(&bloodMakeC, h, "factory_make")
	purego.RegisterLibFunc(&bloodCompareC, h, "factory_compare")
	purego.RegisterLibFunc(&bloodEnter, h, "blood_thread_enter")
	purego.RegisterLibFunc(&bloodLeave, h, "blood_thread_leave")
}

func makeBlood(src []byte, sw, sh int, out []byte) int {
	return int(bloodMakeC(unsafe.SliceData(src), uintptr(len(src)), uint32(sw), uint32(sh), unsafe.SliceData(out), uintptr(len(out))))
}

func compareBlood(a, b []byte, w, h int, ask []int32, out []byte, stats []uint32) int {
	return int(bloodCompareC(unsafe.SliceData(a), uintptr(len(a)), unsafe.SliceData(b), uintptr(len(b)), uint32(w), uint32(h), unsafe.SliceData(ask), uintptr(len(ask)),
		unsafe.SliceData(out), uintptr(len(out)), unsafe.SliceData(stats), uintptr(len(stats))))
}

// sheet は、1枚をくらべた結果を書く紙。
type sheet struct {
	out   []byte // 画素ごとの差の種類、続けて8×8画素ごとの数（3枚分）
	stats []uint32
}

func newSheet(parts int) *sheet {
	return &sheet{make([]byte, shotW*shotH+cellsX*cellsY*3), make([]uint32, statHead+parts*statRect)}
}

func (s *sheet) same(o *sheet) bool {
	return bytes.Equal(s.out, o.out) && slices.Equal(s.stats, o.stats)
}

// sampleShots は、2つの計算が同じになるかを見るための、作り物の前と後。
func sampleShots(seed uint64) (a, b []byte, ask []int32) {
	r := rand.New(rand.NewPCG(seed, 1))
	a = make([]byte, shotW*shotH*4)
	box := func(p []byte, x, y, w, h int, c [3]byte) {
		for yy := max(y, 0); yy < min(y+h, shotH); yy++ {
			for xx := max(x, 0); xx < min(x+w, shotW); xx++ {
				copy(p[(yy*shotW+xx)*4:], []byte{c[0], c[1], c[2], 255})
			}
		}
	}
	tint := func() [3]byte { return [3]byte{byte(r.IntN(256)), byte(r.IntN(256)), byte(r.IntN(256))} }
	box(a, 0, 0, shotW, shotH, tint())
	for range 200 {
		box(a, r.IntN(shotW), r.IntN(shotH), 1+r.IntN(90), 1+r.IntN(30), tint())
	}
	b = bytes.Clone(a)
	ask = []int32{0, 0, 0, 15}
	if seed%3 > 0 {
		ask = []int32{int32(r.IntN(200) - 100), int32(r.IntN(200) - 100), int32(r.IntN(200) - 100), 15}
	}
	for range 25 {
		x, y, w, h := r.IntN(shotW-1)-20, r.IntN(shotH-1)-20, r.IntN(160), r.IntN(60)
		ask = append(ask, int32(x), int32(y), int32(w), int32(h), int32(x+r.IntN(3)), int32(y), int32(w), int32(h+r.IntN(9)))
		box(b, x+r.IntN(60)-20, y, w/2, h/2, tint())
	}
	for y := 300; y < 330; y++ { // 1画素ずれた所
		copy(b[(y*shotW+101)*4:(y*shotW+500)*4], a[(y*shotW+100)*4:(y*shotW+499)*4])
	}
	for i := 200 * shotW * 4; i < 230*shotW*4; i += 4 { // 頼んだ向きに変わった所
		for c := range 3 {
			b[i+c] = byte(max(0, min(255, int32(a[i+c])+ask[c]*int32(i/4%100)/100)))
		}
	}
	return
}
