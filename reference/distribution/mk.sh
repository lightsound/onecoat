set -e; V=$1; P=$2; cd ${3:-/tmp/w/app}
cat > mygo.json <<J
{"name":"DistTest","slug":"dist-test","identifier":"dev.disttest.throwaway","version":"$V","out":"build-$V",
 "linux":{"formats":[]},
 "macos":{"signCommand":"/tmp/w/sign.sh %1"},
 "updates":{"publicKey":"$(cat /tmp/w/keys/mygo-update.pub)","url":"https://updates.invalid/dist-test"}}
J
MYGO_UPDATER_PRIVATE_KEY="$(cat /tmp/w/keys/mygo-update.key)" /tmp/w/mygo build -platform $P
