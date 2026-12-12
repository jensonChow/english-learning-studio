#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Downloads the audio and video of the sample material (about 90 MB) from this repository's latest release
# and puts each file into its content pack. Media files stay out of git; see CONTENT-LICENSES.md for their sources.
remote=$(git remote get-url origin)
repo=$(printf '%s' "$remote" | sed -E 's#^(git@github\.com:|https://github\.com/)##; s#\.git$##')
case "$repo" in */*) ;; *) echo "Cannot tell the GitHub repository from the origin remote: $remote" >&2; exit 1;; esac
archive=$(mktemp -t sample-media)
trap 'rm -f -- "$archive"' EXIT
curl -fL --progress-bar -o "$archive" "https://github.com/$repo/releases/latest/download/sample-media.zip"
unzip -o -q "$archive" 'library/*/media.*' 'extensive/*/media.*'
echo "Sample media is in place. Build with: bash mac/build.sh --open"
