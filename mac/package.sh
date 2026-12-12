#!/bin/bash
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."

# Builds the release archives into dist/:
#   English-Learning-Studio-<version>.zip   the app, with the offline helpers, the Whisper model and the sample material inside
#   sample-media.zip                        the sample audio and video alone, for people who build from source (tools/fetch_media.sh)
# The follow-up model (speaking/models/coach.gguf, about 1.1 GB) is left out; the app finds a copy the user downloads (docs/setup.md).
app="English Learning Studio.app"
[ -f speaking/models/base-q5.bin ] || { echo "Missing speaking/models/base-q5.bin. See docs/setup.md." >&2; exit 1; }
[ ! -e speaking/models/coach.gguf ] || { echo "Move speaking/models/coach.gguf out of the source folder first: the archive ships without it." >&2; exit 1; }
media=()
for pack in library/*/ extensive/*/; do
    files=("$pack"media.*)
    [ ${#files[@]} = 1 ] || { echo "Expected one media file in $pack (run tools/fetch_media.sh)." >&2; exit 1; }
    media+=("${files[0]}")
done
find speaking -name __pycache__ -exec rm -rf {} +
rm -rf dist && mkdir dist
STUDIO_INSTALL_DIR="$PWD/dist" bash mac/build.sh
version=$(/usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "dist/$app/Contents/Info.plist")
archive="dist/English-Learning-Studio-$version.zip"
ditto -c -k --keepParent "dist/$app" "$archive"
zip -q -0 dist/sample-media.zip "${media[@]}"
rm -rf "dist/$app"
shasum -a 256 dist/*.zip
