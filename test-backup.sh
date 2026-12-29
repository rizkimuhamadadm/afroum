#!/bin/bash
export DB=/tmp/bk.db BACKUP_DIR=/tmp/bks PORT=3998 NODE_NO_WARNINGS=1; rm -rf $DB $BACKUP_DIR /tmp/k
node server.js >/tmp/bk.log 2>&1 & S=$!; sleep 1; B=http://localhost:$PORT
tok(){ curl -s -b /tmp/k -c /tmp/k $B/login | grep -o 'name="_csrf" value="[^"]*' | head -1 | sed 's/.*value="//'; }
post(){ p=$1; shift; curl -s -o /dev/null -w "%{http_code}" -b /tmp/k -c /tmp/k --data-urlencode "_csrf=$(tok)" "$@" $B$p; }
echo "register $(post /register -d username=boss -d password=password123 -d email=b@example.com)"
node server.js make-founder boss
echo "admin $(post /admin/login -d password=password123)"
echo "close registration $(post /admin/settings -d name=RP -d accent=#ffb02e)"
echo "closed, odd spelling (want 403) $(curl -s -o /dev/null -w '%{http_code}' $B/Register/)"
codes=; for i in $(seq 12); do p=/login; [ $((i%2)) = 0 ] && p=/LOGIN/; codes="$(post $p -d username=x -d password=y)"; done; echo "rate limit across spellings (want 429) $codes"
echo "backup $(post /admin/backups)"; f=$(ls $BACKUP_DIR | head -1)
post /c/1 -d title=AfterBackup -d body=hello >/dev/null
echo "no confirm (want 400) $(post /admin/backups/$f -d do=restore)"
echo "restore $(post /admin/backups/$f -d do=restore -d confirm=RESTORE)"
echo "new thread after restore (want 0) $(curl -s $B/ | grep -c AfterBackup)"
echo "safety copy (want 1) $(ls $BACKUP_DIR | grep -c before-restore)"
kill $S
