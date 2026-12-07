#!/bin/zsh
# Build LK Ranch for Android. Same toolchain as Heroes of Emberyn:
#   JDK 21 (the Android Gradle Plugin rejects newer Java), Homebrew's Android SDK,
#   and the permanent key in signing/ so each new build installs over the old one
#   without wiping Lucy's ranch.
set -e
cd "${0:a:h}"

export JAVA_HOME=/opt/homebrew/opt/openjdk@21
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

# SHELL: bump this by 1 whenever anything under android/ changes (Java, manifest,
# Capacitor version). Phones on the same shell update quietly with just the new game
# files; a new shell means Android's installer has to put in the whole app.
SHELL_ID=1
BUILD=$(grep versionCode version.properties | cut -d= -f2)
echo "{\"build\": $BUILD, \"shell\": $SHELL_ID}" > www/version.json

npx cap sync android
node tools/icons.mjs

cd android
echo "sdk.dir=$ANDROID_HOME" > local.properties
./gradlew assembleRelease --no-daemon -q
cd ..

cp android/app/build/outputs/apk/release/app-release.apk "LK Ranch.apk"
echo "Built LK Ranch.apk ($(du -h 'LK Ranch.apk' | cut -f1))"
