#!/bin/bash
set -euo pipefail

project="$(cd "$(dirname "$0")" && pwd)"
team="${1:-}"
output="${2:-$project/Green79.ipa}"

if [[ ! "${DEVELOPER_DIR:-}" && -d /Applications/Xcode.app/Contents/Developer ]]; then
    export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
if ! /usr/bin/xcrun --sdk iphoneos --show-sdk-path >/dev/null 2>&1; then
    printf '%s\n' 'Se requiere Xcode completo con el SDK de iPhone.' >&2
    exit 1
fi
if [[ ! "$team" =~ ^[A-Z0-9]{10}$ ]]; then
    printf '%s\n' 'Usa: bash export-ipa.sh ID_DEL_EQUIPO [Green79.ipa]' >&2
    exit 1
fi
if [[ ! -f "$project/Web/index.html" || ! -d "$project/Assets.xcassets" ]]; then
    printf '%s\n' 'Ejecuta este archivo desde la carpeta descomprimida del proyecto Green79.' >&2
    exit 1
fi
if [[ -e "$output" ]]; then
    printf 'Ya existe %s. Elige otra ruta para la exportación.\n' "$output" >&2
    exit 1
fi

build="$(mktemp -d "${TMPDIR:-/tmp}/green79-ipa.XXXXXXXX")"
trap 'rm -rf "$build"' EXIT
cat > "$build/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>method</key><string>release-testing</string>
    <key>destination</key><string>export</string>
    <key>signingStyle</key><string>automatic</string>
    <key>teamID</key><string>$team</string>
</dict>
</plist>
PLIST

/usr/bin/xcodebuild archive -project "$project/Green79.xcodeproj" -scheme Green79 \
    -destination 'generic/platform=iOS' -archivePath "$build/Green79.xcarchive" \
    -allowProvisioningUpdates "DEVELOPMENT_TEAM=$team"
/usr/bin/xcodebuild -exportArchive -archivePath "$build/Green79.xcarchive" \
    -exportOptionsPlist "$build/export.plist" -exportPath "$build/export" -allowProvisioningUpdates

ipa="$build/export/Green79.ipa"
/usr/bin/unzip -q "$ipa" -d "$build/verify"
app="$build/verify/Payload/Green79.app"
/usr/bin/codesign --verify --deep --strict "$app"
/usr/bin/security cms -D -i "$app/embedded.mobileprovision" -o "$build/profile.plist"
profile_team="$(/usr/libexec/PlistBuddy -c 'Print :TeamIdentifier:0' "$build/profile.plist")"
if [[ "$profile_team" != "$team" ]] || ! /usr/libexec/PlistBuddy -c 'Print :ProvisionedDevices:0' "$build/profile.plist" >/dev/null 2>&1; then
    printf '%s\n' 'El perfil de firma debe pertenecer al equipo indicado e incluir iPhones registrados.' >&2
    exit 1
fi
cp -n "$ipa" "$output"
printf 'IPA firmado: %s\n' "$output"
