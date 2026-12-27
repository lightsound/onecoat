package main

import (
	"bytes"
	"runtime"
	"testing"
)

// Blood版の部品は FACTORY_LIB で渡す
func needBlood(t testing.TB) {
	loadBlood()
	if bloodErr != nil {
		t.Skip(bloodErr)
	}
	runtime.LockOSThread()
	bloodEnter()
}

func TestSameCompare(t *testing.T) {
	needBlood(t)
	for seed := range uint64(60) {
		a, b, ask := sampleShots(seed)
		if seed%5 == 0 {
			ask = append(ask[:3:3], 0)
		}
		p, q := newSheet(len(ask)/8), newSheet(len(ask)/8)
		n, m := compareGo(a, b, shotW, shotH, ask, p.out, p.stats), compareBlood(a, b, shotW, shotH, ask, q.out, q.stats)
		if n != m || !p.same(q) || n == 0 {
			t.Fatal(seed, n, m)
		}
		if seed == 1 {
			t.Log(n, p.stats[:20])
		}
	}
}

func TestSameMake(t *testing.T) {
	needBlood(t)
	a, _, _ := sampleShots(9)
	x, y := make([]byte, madeLen), make([]byte, madeLen)
	if makeGo(a, shotW, shotH, x) != makeBlood(a, shotW, shotH, y) || !bytes.Equal(x, y) {
		t.Fatal("違う")
	}
}

func BenchmarkCompareGo(b *testing.B)    { benchCompare(b, compareGo) }
func BenchmarkCompareBlood(b *testing.B) { needBlood(b); benchCompare(b, compareBlood) }
func benchCompare(b *testing.B, f func(a, b []byte, w, h int, ask []int32, out []byte, stats []uint32) int) {
	p, q, ask := sampleShots(4)
	s := newSheet(len(ask) / 8)
	for b.Loop() {
		f(p, q, shotW, shotH, ask, s.out, s.stats)
	}
}
