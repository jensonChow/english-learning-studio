#!/bin/bash
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."

# Builds the app and installs it, replacing any earlier build in place.
# Usage: bash mac/build.sh [--open]        STUDIO_INSTALL_DIR overrides the destination (default /Applications).
# Needs Xcode command line tools. The offline speech helpers (speaking/bin) and models (speaking/models)
# are not in git; see docs/setup.md for how to build or download them.
app="English Learning Studio.app"
bundle_id="app.englishlearningstudio"
exe="EnglishLearningStudio"
dest="${STUDIO_INSTALL_DIR:-/Applications}"

for helper in transcribe coach; do
    [ -x "speaking/bin/$helper" ] || { echo "Missing speaking/bin/$helper. See docs/setup.md." >&2; exit 1; }
done
[ -d "$dest" ] || { echo "Install folder not found: $dest" >&2; exit 1; }
find . -maxdepth 1 -name ".studio-build.*" -mmin +30 -exec rm -rf {} + 2>/dev/null || true
installed="$dest/$app"
# Stage on the destination's volume so a failed compile or signature check leaves the installed build usable.
if [ "$(stat -f %d .)" = "$(stat -f %d "$dest")" ]; then stage=$(mktemp -d "$PWD/.studio-build.XXXXXXXX")
else stage=$(mktemp -d "$dest/.studio-build.XXXXXXXX"); fi
trap 'rm -rf -- "$stage"' EXIT
trap 'exit 1' HUP INT TERM
contents="$stage/$app/Contents"
mkdir -p "$contents/MacOS" "$contents/Resources/Lesson"
xcrun clang -fobjc-arc -arch arm64 -arch x86_64 -mmacosx-version-min=12.0 \
    -framework Cocoa -framework UniformTypeIdentifiers -framework WebKit -framework AVFoundation mac/Main.m mac/Speaking.m -o "$contents/MacOS/$exe"
cp mac/Info.plist "$contents/"
# Current macOS puts plain .icns icons on a grey plate; compiling the layered .icon gives a native full-size icon (plus an .icns for older systems).
xcrun actool "$PWD/mac/AppIcon.icon" --compile "$contents/Resources" --app-icon AppIcon --platform macosx --minimum-deployment-target 12.0 --output-partial-info-plist "$stage/icon.plist" >/dev/null
if command -v node >/dev/null; then for script in *.js speaking/*.js library/index.js library/*/material.js library/*/lexicon.js extensive/index.js extensive/*/*.js scenarios/index.js scenarios/*/*.js; do node --check "$script"; done; fi
# Every top-level script ships, so a new engine file cannot be left out of the bundle.
cp index.html style.css ./*.js "$contents/Resources/Lesson/"
cp -cR speaking icons library extensive scenarios "$contents/Resources/Lesson/"
cp -R "$contents/Resources/Lesson/speaking/bin/." "$contents/MacOS/"
rm -r "$contents/Resources/Lesson/speaking/bin"
for helper in transcribe coach; do codesign --force --sign - "$contents/MacOS/$helper"; done
codesign --force --sign - --identifier "$bundle_id" "$stage/$app"
codesign --verify --strict --all-architectures "$stage/$app"

# A running copy keeps showing the old pages, so close it first (it saves on quit) and reopen it afterwards.
reopen=0
[ "${1:-}" = "--open" ] && reopen=1
if pgrep -xq "$exe"; then
    reopen=1
    osascript -e "tell application id \"$bundle_id\" to quit" >/dev/null 2>&1 || true
    for _ in $(seq 1 50); do pgrep -xq "$exe" || break; sleep 0.1; done
    if pgrep -xq "$exe"; then echo "The app did not quit (a recording may be in progress). Quit it and run again." >&2; exit 1; fi
fi

# Atomically exchange bundles; the outgoing version ends up inside the staging folder and is removed with it.
python3 - "$stage/$app" "$installed" <<'PY'
import ctypes
import os
import sys

incoming, installed = map(os.fsencode, sys.argv[1:])
if not os.path.exists(installed):
    try:
        os.rename(incoming, installed)
        sys.exit(0)
    except FileExistsError:
        pass

libc = ctypes.CDLL(None, use_errno=True)
rename_swap = 0x00000002  # RENAME_SWAP in Darwin stdio.h
if libc.renamex_np(incoming, installed, rename_swap):
    error = ctypes.get_errno()
    raise OSError(error, os.strerror(error))
PY

version=$(/usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "$installed/Contents/Info.plist")
echo "Installed $version -> $installed"
if [ "$reopen" = 1 ]; then open "$installed"; fi
