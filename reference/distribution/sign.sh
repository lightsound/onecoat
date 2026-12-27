#!/bin/sh
# 確認用: 証明書なし(ad hoc)＋hardened runtime。coreにはJITの許可を付ける
set -e
/tmp/w/rcs/bin/rcodesign sign --code-signature-flags runtime --code-signature-flags "Contents/Resources/bin/core:runtime" --entitlements-xml-file "Contents/Resources/bin/core:/tmp/w/jit.plist" "$1"
