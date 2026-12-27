set -u; exec 2>&1; D=/tmp/ag2/me/g; [ -e $D ] && D=/tmp/ag2/me/g-$$; mkdir -p $D; cd $D
export GIT_CONFIG_GLOBAL=$D/gc GIT_CONFIG_NOSYSTEM=1
git config --file $D/gc user.name u; git config --file $D/gc user.email u@e; git config --file $D/gc init.defaultBranch main; git config --file $D/gc commit.gpgsign false
git init -q --bare o.git; git clone -q o.git a; cd a; mkdir src; printf 'c1\nc2\nc3\nc4\nc5\nc6\n' >src/B.tsx; echo '--brand:#25c' >src/theme.css; git add -A; git commit -qm base; git push -q origin main; BASE=$(git rev-parse HEAD)
git clone -q --bare ../o.git ../tool.git; cd ../tool.git
mk(){ # base-commit, file, content -> commit
 export GIT_INDEX_FILE=$D/ix; rm -f $D/ix; git read-tree $1; b=$(git hash-object -w "$3"); git update-index --add --cacheinfo 100644,$b,$2; t=$(git write-tree); unset GIT_INDEX_FILE; git commit-tree $t -p $1 -m design; }
sed 's/c2/案2/' ../a/src/B.tsx > ../b1; DES=$(mk $BASE src/B.tsx ../b1)
echo "[1] 承認: 最新のmainの上の1コミットを作り、その姿を承認"; echo "承認した中身 $(git rev-parse $DES^{tree})"
echo "[2] 承認と本番入れの間に、別の人が色だけ変えてpush"; cd ../a; echo '--brand:#c00' >src/theme.css; git commit -qam color; git push -q origin main; cd ../tool.git
echo " 条件つきpush:"; git push --force-with-lease=refs/heads/main:$BASE ../o.git $DES:refs/heads/main | tail -2
echo " 色の変更は残っているか: $(git --git-dir=../o.git show main:src/theme.css)"
echo "[3] 乗せ直して映し直し、もう一度承認"; git fetch -q ../o.git +main:refs/heads/main; M=$(git rev-parse main); T=$(git merge-tree --write-tree --merge-base=$BASE $M $DES); N=$(git commit-tree $T -p $M -m design)
git push -q --force-with-lease=refs/heads/main:$M ../o.git $N:refs/heads/main && echo " 入った。本番の中身=承認した中身: $([ "$(git --git-dir=../o.git rev-parse main^{tree})" = "$T" ] && echo 同じ || echo 違う)"
echo " 普通のpushとの違い(強制なし、早送りだけ): "; git push ../o.git $DES:refs/heads/main | tail -1
echo "[4] 2つ目のデザイン(1つ目がsquashで入ったあと、同じ行)"; cd ../tool.git; sed 's/案2/案2の続き/' ../b1 > ../b2; D2=$(mk $DES src/B.tsx ../b2)
echo " 普通に合わせる: $(git merge-tree --write-tree $N $D2 >/dev/null 2>&1 && echo 通る || echo ぶつかる)"; echo " 1つ目の版を土台にする: $(T2=$(git merge-tree --write-tree --merge-base=$DES $N $D2) && git show $T2:src/B.tsx | tr '\n' ' ')"
echo "[5] 鍵の保存"; mkdir -p $D/h; cat > $D/srv.py <<'P'
import http.server,base64,subprocess,os,sys
class H(http.server.BaseHTTPRequestHandler):
  def log_message(s,*a):pass
  def do_GET(s):
    if not s.headers.get('authorization'):
      s.send_response(401);s.send_header('WWW-Authenticate','Basic realm="x"');s.send_header('Content-Length','0');s.end_headers();return
    e=dict(os.environ,GIT_PROJECT_ROOT=sys.argv[1],GIT_HTTP_EXPORT_ALL='1',PATH_INFO=s.path.split('?')[0],QUERY_STRING=(s.path.split('?')+[''])[1],REQUEST_METHOD='GET',REMOTE_USER='u')
    o=subprocess.run(['git','http-backend'],env=e,capture_output=True).stdout;h,b=o.split(b'\r\n\r\n',1);s.send_response(200)
    for l in h.decode().split('\r\n'):k,v=l.split(': ',1);s.send_header(k,v)
    s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
http.server.ThreadingHTTPServer(('127.0.0.1',7699),H).serve_forever()
P
python3 -I $D/srv.py $D & S=$!; sleep 1
git config --file $D/gc credential.helper "store --file=$D/saved"
cat > $D/ask.sh <<'A'
#!/bin/sh
case "$1" in *sername*) echo x-access-token;; *) cat <&3;; esac
A
chmod +x $D/ask.sh
run(){ GIT_TERMINAL_PROMPT=0 GIT_ASKPASS=$D/ask.sh timeout 10 git "$@" ls-remote http://127.0.0.1:7699/o.git 3<<<"nise-no-kagi" | wc -l; [ -s $D/saved ] && echo "   利用者の保存係に残った: はい" || echo "   残った: いいえ"; : > $D/saved; }
echo " そのまま:"; run; echo " 保存係を空にする:"; run -c credential.helper=; kill $S
