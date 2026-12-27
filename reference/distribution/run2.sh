export HOME=/tmp/w/home DT_DATA=/tmp/w/home/data WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 GSK_RENDERER=cairo LIBGL_ALWAYS_SOFTWARE=1
cd /tmp/w/inst; find /tmp/w/home -name 'mygo-rolled-back' -exec sh -c 'echo {}; cat {}' \; ; echo
DT_FEED=/tmp/w/feed ./dist-test > /tmp/w/log/a 2>&1 & sleep 8; grep -aE "^(version|core|rolled|found|check)" /tmp/w/log/a
U=$(grep -ahoE 'http://127[^ ]*' /tmp/w/log/a | tail -1); time curl -s --max-time 20 ${U}check; echo
pkill -9 -x dist-test; for i in $(seq 1 40); do pgrep -x core >/dev/null || { echo "core gone after $((i*100))ms"; break; }; sleep .1; done
import -version >/dev/null 2>&1 && echo has-import
