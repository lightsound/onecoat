package main

import (
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"unsafe"

	"github.com/ebitengine/purego"
)

func out(name string, args ...string) string {
	b, _ := exec.Command(name, args...).Output()
	return strings.TrimSpace(string(b))
}

func processName(pid int) string { return out("/bin/ps", "-p", strconv.Itoa(pid), "-o", "comm=") }

var usage struct {
	once sync.Once
	fn   func(pid, flavor int32, buf unsafe.Pointer) int32
}

// rusage は、macOSが数えているプロセスごとの使用量。ほかのアプリの中身は読まない。
func rusage(pid int) (buf [32]uint64, ok bool) { // rusage_info_v0 は96バイト。余裕を持たせる
	usage.once.Do(func() {
		if lib, err := purego.Dlopen("/usr/lib/libSystem.B.dylib", purego.RTLD_NOW|purego.RTLD_GLOBAL); err == nil {
			purego.RegisterLibFunc(&usage.fn, lib, "proc_pid_rusage")
		}
	})
	if usage.fn == nil || pid <= 1 {
		return buf, false
	}
	return buf, usage.fn(int32(pid), 0, unsafe.Pointer(&buf[0])) == 0
}

// footprint は、アクティビティモニタの「メモリ」と同じ数字（ri_phys_footprint）を読む。
func footprint(pid int) int {
	b, _ := rusage(pid)
	return int(b[9] >> 20) // uuid(2) + 7項目のあと
}

// cpuMS は、そのプロセスがこれまでに使ったCPUの時間。読めなければ負。
func cpuMS(pid int) float64 {
	b, ok := rusage(pid)
	if !ok {
		return -1
	}
	return float64(b[2]+b[3]) * 125 / 3 / 1e6 // Apple Siliconの1目盛りは125/3ナノ秒
}

// memoryMB は、キャンバスのページとWebKitの描画プロセスの合計。
func memoryMB(pids ...int) int {
	t := 0
	for _, pid := range pids {
		if pid <= 1 {
			continue
		}
		m := footprint(pid)
		if m == 0 {
			kb, _ := strconv.Atoi(out("/bin/ps", "-p", strconv.Itoa(pid), "-o", "rss="))
			m = kb >> 10
		}
		t += m
	}
	return t
}

var lowPower = regexp.MustCompile(`lowpowermode\s+1`)

func machine() string {
	mem, _ := strconv.Atoi(out("/usr/sbin/sysctl", "-n", "hw.memsize"))
	s := "macOS " + out("/usr/bin/sw_vers", "-productVersion") + "、" + out("/usr/sbin/sysctl", "-n", "machdep.cpu.brand_string") + "、メモリ " + strconv.Itoa(mem>>30) + "GB"
	if lowPower.MatchString(out("/usr/bin/pmset", "-g")) {
		s += "、低電力モード（コマ数が半分に抑えられることがあります）"
	}
	return s
}
