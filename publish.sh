#!/bin/zsh
# Publish a new LK Ranch build: bump the version, build the signed APK, push the
# code, and attach the APK to a new GitHub release. The download page always
# links to releases/latest, so the same button gets the newest build.
set -e
cd "${0:a:h}"
REPO=wrmerritt84/lk-ranch

V=$(( $(grep versionCode version.properties | cut -d= -f2) + 1 ))
echo "versionCode=$V" > version.properties
./build-apk.sh
cp icon.png docs/icon.png
cp "LK Ranch.apk" /tmp/lk-ranch.apk

git add -A
git commit -q -m "LK Ranch build $V" || true
git push -q origin main
gh release create "v$V" /tmp/lk-ranch.apk --repo "$REPO" --title "LK Ranch build $V" \
  --notes "Install page: https://wrmerritt84.github.io/lk-ranch/"
echo "Published build $V: https://wrmerritt84.github.io/lk-ranch/"
