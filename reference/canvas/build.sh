#!/bin/bash
# LinuxでMac用アプリを作る。要るもの: Go、Bun、Blood 0.0.19、clang/lld、rcodesign（証明書なしの署名用）
# MYGO_SRC には、MyGo v1.0.0-beta.15 に mygo.patch を当てたものを置く（app/go.mod の replace が指す場所）
set -e
cd "$(dirname "$0")"
(cd screens && bun install --frozen-lockfile && bun build.ts ../app/web)
# Bloodの部品。MacのSDKがないので、使うlibSystemの名前だけを書いた目録（blood/libsystem-symbols.txt）でつなぐ
(cd blood && BLOOD_CC=${BLOOD_CC:?blood/README参照} blood build factory --emit cdylib --target macos-arm64 -o libfactory.dylib)
rm -rf build ChangeCheck6.zip
(cd app && ${MYGO_CLI:-mygo} build -platform darwin/arm64 -skip-dmg)
A=build/darwin-arm64/ChangeCheck6.app
mkdir -p $A/Contents/Frameworks && cp blood/libfactory.dylib $A/Contents/Frameworks/
${RCODESIGN:-rcodesign} sign $A
(cd build/darwin-arm64 && zip -qry ../../ChangeCheck6.zip ChangeCheck6.app)
