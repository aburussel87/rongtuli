#!/usr/bin/env bash
# Builds the app with the settings in .env.prod.
#
#   ./build.sh --apk            Android
#   ./build.sh --ios            iPhone (needs a Mac with Xcode and an Apple developer account)
#   ./build.sh --web            browsers
#   ./build.sh --apk --web      several at once
#
# Other settings: ENV_FILE=.env.staging ./build.sh --apk
set -euo pipefail
cd "$(dirname "$0")"

env_file=${ENV_FILE:-.env.prod}
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
note() { printf '\033[33m! %s\033[0m\n' "$*"; }
fail() { printf '\033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
usage() { sed -n '4,9s/^# \{0,1\}//p' "$0"; }

targets=()
for arg in "$@"; do
  case $arg in
    --apk | --ios | --web) targets+=("${arg#--}") ;;
    -h | --help) usage; exit 0 ;;
    *) usage; fail "Unknown option: $arg" ;;
  esac
done
[ ${#targets[@]} -gt 0 ] || { usage; exit 1; }

# ── Tools ──
command -v flutter >/dev/null || PATH="$HOME/development/flutter/bin:$PATH"
command -v flutter >/dev/null || fail 'Flutter was not found. Install it, or add it to your PATH.'

# ── Settings ──
[ -f "$env_file" ] || fail "$env_file is missing. Copy .env.example to $env_file and fill it in."
set -a
# shellcheck disable=SC1090
. "./$env_file"
set +a
for name in API_URL SITE_URL; do
  [[ ${!name:-} =~ ^https?:// ]] || fail "$name in $env_file must be a full address, such as https://api.tulio.bd"
done
defines=(--release "--dart-define-from-file=$env_file")

# The background script that receives notifications while no Tulio tab is open.
write_web_push() {
  local out=web/firebase-messaging-sw.js name
  for name in API_KEY AUTH_DOMAIN PROJECT_ID STORAGE_BUCKET MESSAGING_SENDER_ID APP_ID VAPID_KEY; do
    name=FIREBASE_$name
    if [ -z "${!name:-}" ]; then
      note "$name is empty in $env_file: this web build has no notifications."
      echo '// Notifications are not set up.' >"$out"
      return
    fi
  done
  # The version has to match the one firebase_core_web loads for the page.
  local root sdk
  root=$(sed -n '/"name": "firebase_core_web"/,/}/s/.*"rootUri": "file:\/\/\(.*\)".*/\1/p' .dart_tool/package_config.json)
  sdk=$(sed -n "s/.*supportedFirebaseJsSdkVersion = '\(.*\)';/\1/p" "$root/lib/src/firebase_sdk_version.dart")
  [ -n "$sdk" ] || fail 'Could not find the Firebase version of firebase_core_web.'
  cat >"$out" <<JS
// Written by build.sh.
importScripts('https://www.gstatic.com/firebasejs/$sdk/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/$sdk/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: '$FIREBASE_API_KEY',
  authDomain: '$FIREBASE_AUTH_DOMAIN',
  projectId: '$FIREBASE_PROJECT_ID',
  storageBucket: '$FIREBASE_STORAGE_BUCKET',
  messagingSenderId: '$FIREBASE_MESSAGING_SENDER_ID',
  appId: '$FIREBASE_APP_ID',
});
// Firebase shows the notification and opens its link. It stays quiet while a Tulio tab is visible.
firebase.messaging();
JS
}

build_apk() {
  [ -f android/app/google-services.json ] || note 'android/app/google-services.json is missing: this APK has no notifications.'
  [ -f android/key.properties ] || note 'android/key.properties is missing: signed with a test key. Fine for trying out, not for the Play Store.'
  flutter build apk "${defines[@]}"
  # One file under one name: each build replaces the one before. A failed build leaves it alone.
  local out=build/app/outputs/flutter-apk
  mv -f "$out/app-release.apk" "$out/tulio.apk"
  rm -f "$out/app-release.apk.sha1"
  results+=("Android  $out/tulio.apk")
}

build_ios() {
  [ "$(uname)" = Darwin ] || fail 'iPhone apps can only be built on a Mac.'
  xcodebuild -version >/dev/null 2>&1 || fail 'Xcode is not ready. Install it from the App Store, then run: sudo xcode-select --switch /Applications/Xcode.app/Contents/Developer'
  command -v pod >/dev/null || fail 'CocoaPods is missing. Run: brew install cocoapods'
  [ -f ios/Runner/GoogleService-Info.plist ] || note 'ios/Runner/GoogleService-Info.plist is missing: this app has no notifications.'
  flutter build ipa "${defines[@]}"
  results+=("iPhone   build/ios/ipa/")
}

build_web() {
  write_web_push
  # Everything the page needs comes from its own address.
  flutter build web "${defines[@]}" --no-web-resources-cdn
  results+=("Web      build/web/")
}

results=()
flutter pub get >/dev/null
for target in "${targets[@]}"; do
  say "Building $target with $env_file ($API_URL)"
  "build_$target"
done
say 'Done'
printf '  %s\n' "${results[@]}"
