rm -rf /tmp/w/inst /tmp/w/feed /tmp/w/home /tmp/w/log; mkdir -p /tmp/w/{inst,feed,home,log}
export HOME=/tmp/w/home DT_DATA=/tmp/w/home/data DT_FEED=/tmp/w/feed DT_CRASH=3.0.0 WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 GSK_RENDERER=cairo LIBGL_ALWAYS_SOFTWARE=1
tar xzf /tmp/w/app/build-1.0.0/linux-amd64/dist-test-1.0.0-linux-amd64.tar.gz -C /tmp/w/inst; cd /tmp/w/inst
cp /tmp/w/app2/build-2.0.0/linux-amd64/{update-linux-amd64.json,*.tar.gz} /tmp/w/feed/
st() { echo "== $1"; ./dist-test > /tmp/w/log/$1 2>&1 & }
show() { echo "-- log $1"; grep -aE "^(version|crash|core|rolled|found|installed|check|install|updates)" /tmp/w/log/$1; echo "files: $(ls -A | tr '\n' ' ')"; echo "running: $(pgrep -x dist-test | wc -l) core: $(pgrep -x core | wc -l)"; }
st open-1; sleep 13; show open-1; pkill -x dist-test; sleep 1; echo "after quit core: $(pgrep -x core | wc -l)"
cp /tmp/w/app3/build-3.0.0/linux-amd64/{update-linux-amd64.json,*.tar.gz} /tmp/w/feed/
st open-2; sleep 12; show open-2
st open-3; sleep 9; show open-3; 
curl -s "$(grep -ahoE 'http://127[^ ]*' /tmp/w/log/open-3 | tail -1)check"; echo
pkill -9 -x dist-test; sleep 1; echo "after kill -9 core: $(pgrep -x core | wc -l)"
