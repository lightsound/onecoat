package main

import (
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

var pssRe = regexp.MustCompile(`Pss:\s+(\d+)`)

func processName(pid int) string {
	b, _ := os.ReadFile("/proc/" + strconv.Itoa(pid) + "/comm")
	return string(b)
}

// memoryMB はWebKitの子プロセスの合計（Linuxでの試験用）。
func memoryMB(_, _ int) int {
	t := 0
	d, _ := filepath.Glob("/proc/[0-9]*/comm")
	for _, f := range d {
		if b, _ := os.ReadFile(f); regexp.MustCompile("^WebKit").Match(b) {
			s, _ := os.ReadFile(filepath.Dir(f) + "/smaps_rollup")
			if m := pssRe.FindSubmatch(s); m != nil {
				n, _ := strconv.Atoi(string(m[1]))
				t += n
			}
		}
	}
	return t / 1024
}

func machine() string { return "Linux" }

func cpuMS(pid int) float64 {
	b, err := os.ReadFile("/proc/" + strconv.Itoa(pid) + "/stat")
	if err != nil {
		return -1
	}
	f := strings.Fields(string(b[strings.LastIndexByte(string(b), ')')+1:]))
	u, _ := strconv.Atoi(f[11])
	s, _ := strconv.Atoi(f[12])
	return float64(u+s) * 10
}
