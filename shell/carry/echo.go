package carry

import (
	"bufio"
	json "encoding/json/v2"
	"fmt"
	"os"
)

// Echo は contract/shell.test.ts から呼ばれる。読んだ言葉をそのまま書き戻すか、外枠が作る言葉を1つずつ出す。
func Echo(kind string) error {
	if kind == "made" {
		for _, m := range madeToCore() {
			b, err := json.Marshal(m)
			if err != nil {
				return err
			}
			fmt.Println(string(b))
		}
		return nil
	}
	in := bufio.NewReader(os.Stdin)
	for {
		line, err := in.ReadBytes('\n')
		if err != nil {
			return nil
		}
		m, err := readToShell(line)
		if err != nil {
			return err
		}
		b, err := json.Marshal(m)
		if err != nil {
			return err
		}
		fmt.Println(string(b))
	}
}
