#!/bin/bash
# Smoke test on a throwaway database
export DB=/tmp/t.db PORT=3999; rm -f $DB
node server.js >/tmp/s.log 2>&1 & S=$!; sleep 1; B=http://localhost:$PORT
tok(){ curl -s -b $1 -c $1 $B/login | grep -o 'name="_csrf" value="[^"]*' | head -1 | sed 's/.*value="//'; }
post(){ j=$1; p=$2; shift 2; curl -s -o /dev/null -w "%{http_code}" -b $j -c $j --data-urlencode "_csrf=$(tok $j)" "$@" $B$p; }
rm -f /tmp/a /tmp/b /tmp/c /tmp/d /tmp/e
echo "register $(post /tmp/a /register -d username=boss -d password=password123 -d email=boss@example.com)"
echo "register2 $(post /tmp/b /register -d username=joe -d password=password123 -d email=joe@example.com)"
echo "thread $(post /tmp/b /c/2 -d title=Hello -d body=World)"
echo "reply $(post /tmp/a /t/1/reply -d body=Hi)"
echo "member admin (want 403) $(curl -s -o /dev/null -w '%{http_code}' -b /tmp/b $B/admin)"
echo "no csrf (want 403) $(curl -s -o /dev/null -w '%{http_code}' -b /tmp/b -d body=x $B/t/1/reply)"
node server.js make-founder boss
echo "admin before step-up (want 302) $(code0=1; curl -s -o /dev/null -w '%{http_code}' -b /tmp/a $B/admin)"
echo "admin login $(post /tmp/a /admin/login -d password=password123)"
echo "founder admin $(curl -s -o /dev/null -w '%{http_code}' -b /tmp/a $B/admin)"
echo "self role (want 403) $(post /tmp/a /admin/role -d username=boss -d role=2)"
code(){ curl -s -o /dev/null -w "%{http_code}" -b $1 "$B$2"; }
echo "edit own $(post /tmp/b /p/1/edit -d body=Edited)"
echo "edit other (want 403) $(post /tmp/b /p/2/edit -d body=Nope)"
echo "like $(post /tmp/a /p/1/like)"
echo "profile save $(post /tmp/b /settings -d bio=Hi -d signature=Joe)"
echo "password $(post /tmp/b /password -d old=password123 -d pw=password456)"
for p in /t/1 /members?q=jo /staff /u/1 /new /search?q=Hello /rules /settings /p/1/edit; do echo "$p $(code /tmp/b $p)"; done
for p in /style.css /app.js /admin /admin/users /admin/roles /admin/forums; do echo "$p $(code /tmp/a $p)"; done
echo "new role $(post /tmp/a /admin/roles/new -d name=VIP -d color=#ff00ff -d priority=20 -d p_post=on)"
echo "role too high (want 403) $(post /tmp/a /admin/roles/new -d name=Boss2 -d color=#ff00ff -d priority=100)"
echo "edit forum $(post /tmp/a /admin/forums/2 -d name=Lounge -d position=1)"
echo "delete forum $(post /tmp/a /admin/forums/3 -d remove=1)"
echo "report $(post /tmp/a /p/1/report --data-urlencode 'reason=Bad post')"
echo "reports as member (want 403) $(code /tmp/b /reports)"
echo "reports $(code /tmp/a /reports)"
echo "resolve $(post /tmp/a /reports/1 -d status=resolved)"
echo "notifications $(code /tmp/b /notifications), reply+like (want 2) $(curl -s -b /tmp/b $B/notifications | grep -oE 'replied to your thread|liked your post' | wc -l)"
echo "bookmark $(post /tmp/b /t/1/mark/bookmark)"; echo "follow $(post /tmp/b /t/1/mark/watch)"
echo "bookmarks $(code /tmp/b /bookmarks), quote shown $(curl -s -b /tmp/b "$B/t/1?quote=1" | grep -c 'wrote:')"
echo "move $(post /tmp/a /t/1/move -d to=4)"
echo "member posts announcement (want 403) $(post /tmp/b /c/1 -d title=Nope -d body=Nope)"
echo "hide forum $(post /tmp/a /admin/forums/4 -d name=Secret -d position=3 -d view_min=50 -d post_min=0 -d reply_min=0)"
echo "guest forum (want 404) $(curl -s -o /dev/null -w '%{http_code}' $B/c/4) thread $(curl -s -o /dev/null -w '%{http_code}' $B/t/1.0)"
echo "guest search (want 0) $(curl -s "$B/search?q=Hello" | grep -c '>Hello<')"
echo "member reply hidden (want 404) $(post /tmp/b /t/1/reply -d body=sneak)"
echo "unhide $(post /tmp/a /admin/forums/4 -d name=Secret -d position=3 -d view_min=0 -d post_min=0 -d reply_min=0)"
echo "save settings $(post /tmp/a /admin/settings -d name=TestRP -d accent=#00ff00 -d maintenance=on)"
echo "maintenance guest (want 503) $(curl -s -o /dev/null -w '%{http_code}' $B/)  admin $(code /tmp/a /admin/settings)"
echo "maintenance off $(post /tmp/a /admin/settings -d name=TestRP -d accent=#00ff00 -d registration=on)"
printf '\x89PNG\r\n\x1a\n0000' >/tmp/ok.png; echo '<script>' >/tmp/bad.png
up(){ curl -s -o /dev/null -w "%{http_code}" -b $1 -c $1 -F "_csrf=$(tok $1)" -F "image=@$3" $4 $B$2; }
echo "avatar $(up /tmp/b /settings/image /tmp/ok.png '-F kind=avatar')"
echo "fake image (want 400) $(up /tmp/b /settings/image /tmp/bad.png '-F kind=avatar')"
echo "attach $(up /tmp/b /p/1/image /tmp/ok.png)"
echo "tagged thread $(post /tmp/b /c/2 -d title=Tagged --data-urlencode 'body=**bold** <script>x</script>' -d tags=heist)"
echo "tag search (want 1) $(curl -s -b /tmp/b "$B/search?q=heist" | grep -c '>Tagged<')"
html=$(curl -s -b /tmp/b $B/t/2); echo "bold (want 1) $(grep -c '<strong>bold' <<<"$html"), raw script (want 0) $(grep -c '<script>x' <<<"$html")"
echo "ban $(post /tmp/a /admin/role -d username=joe -d role=5)"
echo "banned reply (want 403) $(post /tmp/b /t/1/reply -d body=again)"
echo "new page $(post /tmp/a /admin/pages/new -d title=Guide -d slug=guide -d body=Welcome -d published=on)"
echo "page guest $(curl -s -o /dev/null -w '%{http_code}' $B/page/guide)"
echo "nav dropdown $(post /tmp/a /admin/nav/new -d label=HowTo -d url=/page/guide -d position=9 -d parent=1 -d visible=)"
echo "bad link (want 400) $(post /tmp/a /admin/nav/new -d label=Bad -d url=javascript:alert -d position=9 -d visible=)"
echo "menu shows item (want 1) $(curl -s $B/ | grep -c '>HowTo<')"
echo "pages admin $(code /tmp/a /admin/pages) menu admin $(code /tmp/a /admin/nav)"
echo "light theme $(post /tmp/a /admin/theme -d preset=light)"
echo "css served $(curl -s $B/theme.css | grep -c -- '--bg:#eef1f5')"
echo "restore theme $(post /tmp/a /admin/theme -d restore=0) back to dark (want 1) $(curl -s $B/theme.css | grep -c -- '--bg:#161b24')"
echo "bad color (want 400) $(post /tmp/a /admin/theme -d bg=red)"
echo "logo $(up /tmp/a /admin/theme/image /tmp/ok.png '-F kind=logo') shown $(curl -s $B/ | grep -c 'alt="TestRP"')"
echo "theme page $(code /tmp/a /admin/theme) member (want 403) $(code /tmp/b /admin/theme)"
echo "warn $(post /tmp/a /admin/users/2/warn -d reason=Spamming)"
echo "suspend $(post /tmp/a /admin/users/2/suspend -d days=3)"
echo "suspended reply (want 403) $(post /tmp/b /t/1/reply -d body=nope)"
echo "lift $(post /tmp/a /admin/users/2/suspend -d days=0)"
echo "totp RFC vector (want 287082) $(node -e "console.log(require('./totp').code('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',1))")"
curl -s -o /dev/null -b /tmp/a -c /tmp/a $B/2fa
key=$(curl -s -b /tmp/a $B/2fa | grep -oE '[A-Z2-7]{32}' | head -1)
otp(){ node -e "console.log(require('./totp').code('$key',Math.floor(Date.now()/30000)+($1)))"; }
echo "2fa on $(post /tmp/a /2fa/on -d code=$(otp -1))"
echo "login without code (want 401) $(post /tmp/c /login -d username=boss -d password=password123)"
echo "login with code $(post /tmp/c /login -d username=boss -d password=password123 -d code=$(otp 0))"
echo "delete account $(post /tmp/a /admin/users/2/delete)"
echo "deleted login (want 401) $(post /tmp/d /login -d username=joe -d password=password456)"
tk(){ grep -o "$1?token=[a-f0-9]*" /tmp/s.log | tail -1 | sed 's/.*=//'; }
echo "verify $(post /tmp/e /verify -d token=$(grep -o "verify?token=[a-f0-9]*" /tmp/s.log | head -1 | sed "s/.*=//"))"
echo "forgot $(post /tmp/e /forgot -d email=boss@example.com)"
r=$(tk reset); echo "reset $(post /tmp/e /reset -d token=$r -d pw=newpassword1)"
echo "reuse link (want 400) $(post /tmp/e /reset -d token=$r -d pw=newpassword2)"
echo "home (want 200) $(curl -s -o /dev/null -w "%{http_code}" -b /tmp/a $B/)"
kill $S
