#!/bin/bash
set -euo pipefail
repo="$(cd "$(dirname "$0")/.." && pwd)"
output="${1:-$(dirname "$repo")/Green79-iPhone-Xcode.zip}"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/green79-iphone.XXXXXXXX")"
trap 'rm -rf "$tmp"' EXIT
target="$tmp/Green79"
mkdir -p "$target/Assets.xcassets/AppIcon.appiconset"
cp -R "$repo/mobile/ios/"* "$target/"
python3 "$repo/mobile/stage-app.py" "$target/Web"
/usr/bin/sips -s format jpeg -s formatOptions best -z 1024 1024 "$repo/dist/assets/icon.png" --out "$tmp/opaque.jpg" >/dev/null
/usr/bin/sips -s format png "$tmp/opaque.jpg" --out "$target/Assets.xcassets/AppIcon.appiconset/Green79.png" >/dev/null
cat > "$target/Assets.xcassets/Contents.json" <<'JSON'
{"info":{"author":"xcode","version":1}}
JSON
cat > "$target/Assets.xcassets/AppIcon.appiconset/Contents.json" <<'JSON'
{"images":[{"filename":"Green79.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}
JSON
/usr/bin/plutil -lint "$target/Info.plist" "$target/Green79.xcodeproj/project.pbxproj"
(cd "$tmp" && zip -q -r "Green79-iPhone-Xcode.zip" "Green79")
mv "$tmp/Green79-iPhone-Xcode.zip" "$output"
printf '%s\n' "$output"
