#!/bin/bash
set -euo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
project="$(dirname "$repo")"
: "${GREEN79_JDK_DIR:?Ruta del JDK 17}"
: "${GREEN79_ANDROID_SDK:?Ruta del SDK de Android con la plataforma 35}"
: "${GREEN79_GRADLE:?Ruta al ejecutable de Gradle 8.11.1}"
signing="${GREEN79_ANDROID_SIGNING_DIR:-$project/.green79-android-signing}"
output="${1:-$project/Green79-Android-App.apk}"
tools="$GREEN79_ANDROID_SDK/build-tools/36.0.0"
java="$GREEN79_JDK_DIR/bin/java"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/green79-apk.XXXXXXXX")"
trap 'rm -rf "$tmp"' EXIT

mkdir -p "$tmp/src/main/res/drawable" "$tmp/src/main/assets" "$tmp/src/main/java/app/green79/golf"
cp "$repo"/mobile/android/{settings.gradle,build.gradle,gradle.properties} "$tmp/"
cp "$repo/mobile/android/AndroidManifest.xml" "$tmp/src/main/"
cp "$repo"/mobile/android/*.java "$tmp/src/main/java/app/green79/golf/"
printf 'sdk.dir=%s\n' "$GREEN79_ANDROID_SDK" > "$tmp/local.properties"
cp "$repo/dist/assets/icon-192.png" "$tmp/src/main/res/drawable/green79.png"
python3 "$repo/mobile/stage-app.py" "$tmp/src/main/assets/web"
JAVA_HOME="$GREEN79_JDK_DIR" "$GREEN79_GRADLE" --no-daemon --console=plain \
    -g "${GREEN79_GRADLE_CACHE:-$tmp/gradle-cache}" -p "$tmp" assembleRelease
unsigned="$tmp/build/outputs/apk/release/Green79-release-unsigned.apk"
"$tools/zipalign" -f 4 "$unsigned" "$tmp/aligned.apk"

umask 077
mkdir -p "$signing"
chmod 700 "$signing"
if [[ ! -f "$signing/password" && ! -f "$signing/release.p12" ]]; then
    openssl rand -hex 24 > "$signing/password"
    export GREEN79_APK_PASS="$(cat "$signing/password")"
    if ! "$GREEN79_JDK_DIR/bin/keytool" -genkeypair -storetype PKCS12 \
        -keystore "$signing/release.p12" -storepass:env GREEN79_APK_PASS \
        -alias green79 -keyalg RSA -keysize 3072 -validity 10000 \
        -dname 'CN=Green79, O=Green79, C=CO'; then
        rm -f "$signing/password"
        exit 1
    fi
fi
export GREEN79_APK_PASS="$(cat "$signing/password")"
"$java" -jar "$tools/lib/apksigner.jar" sign \
    --ks "$signing/release.p12" --ks-key-alias green79 \
    --ks-pass env:GREEN79_APK_PASS --key-pass env:GREEN79_APK_PASS \
    --v4-signing-enabled false --out "$tmp/Green79.apk" "$tmp/aligned.apk"
unset GREEN79_APK_PASS
"$java" -jar "$tools/lib/apksigner.jar" verify --verbose "$tmp/Green79.apk"
"$tools/zipalign" -c 4 "$tmp/Green79.apk"
mv "$tmp/Green79.apk" "$output"
printf '%s\n' "$output"
