package main

// 後始末の番人。外枠と管でつながる小さな別プロセス。管が切れたら（外枠がどう死んでも）、預かった組をまとめて終わらせる
import ("bufio"; "os"; "os/exec"; "strconv"; "sync"; "syscall")

var guardPid int
func startGuard() {
	exe, _ := os.Executable()
	cmd := exec.Command(exe, "--guard"); cmd.SysProcAttr = &syscall.SysProcAttr{Setsid: true}; cmd.Stderr = os.Stderr
	in, _ := cmd.StdinPipe(); if err := cmd.Start(); err != nil { panic(err) }
	guardPid = cmd.Process.Pid; var mu sync.Mutex
	tell = func(s string) { mu.Lock(); in.Write([]byte(s + "\n")); mu.Unlock() }
}
func guard() {
	live := map[int]bool{}
	for r := bufio.NewScanner(os.Stdin); r.Scan(); { s := r.Text(); n, _ := strconv.Atoi(s[1:]); if n > 1 { live[n] = s[0] == '+' } }
	for p, on := range live { if on { syscall.Kill(-p, syscall.SIGKILL) } }
}
