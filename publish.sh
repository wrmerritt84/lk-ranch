#!/bin/zsh
# Publish a new LK Ranch build. Phones pick it up by themselves the next time the
# game opens (www/update.js): they read docs/version.json from the site, and
#   same shell -> download game-<build>.zip and swap it in quietly
#   new shell  -> download the APK and hand it to Android's installer
# The download page button still links to releases/latest for new phones.
set -e
cd "${0:a:h}"
REPO=wrmerritt84/lk-ranch
SITE=https://wrmerritt84.github.io/lk-ranch

V=$(( $(grep versionCode version.properties | cut -d= -f2) + 1 ))
echo "versionCode=$V" > version.properties
./build-apk.sh   # also writes www/version.json
cp icon.png docs/icon.png
cp "LK Ranch.apk" /tmp/lk-ranch.apk

# the game files alone: what a phone downloads for a quiet update
rm -f "/tmp/game-$V.zip"
(cd www && zip -qr -X "/tmp/game-$V.zip" . -x '.*')

# Release first, so the files exist before the site tells phones about them.
gh release create "v$V" /tmp/lk-ranch.apk "/tmp/game-$V.zip" --repo "$REPO" --title "LK Ranch build $V" \
  --notes "Phones update by themselves when the game opens. New phones: $SITE/" >/dev/null

node -e "
  const fs=require('fs'); const v=JSON.parse(fs.readFileSync('www/version.json','utf8'));
  v.game='https://github.com/$REPO/releases/download/v$V/game-$V.zip';
  v.apk='https://github.com/$REPO/releases/download/v$V/lk-ranch.apk';
  fs.writeFileSync('docs/version.json', JSON.stringify(v,null,1));
"

git add -A
git commit -q -m "LK Ranch build $V" || true
git push -q origin main

# Pushed is not live: wait until the site itself serves this build.
echo "Pushed. Waiting for the site to serve build $V..."
for i in $(seq 1 60); do
  LIVE=$(curl -s "$SITE/version.json?t=$(date +%s)$i" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).build)}catch{console.log(0)}})")
  if [ "$LIVE" = "$V" ]; then echo "Live: build $V. Phones get it the next time the game opens."; exit 0; fi
  sleep 5
done
echo "⚠️ Pushed, but after 5 minutes the site still serves build $LIVE, not $V. Not live yet."
exit 1
