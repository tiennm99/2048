#!/usr/bin/env bash
# Render the feature graphic and the framed phone screenshots from art.html.
# Needs ffmpeg, npx and AGENT_BROWSER_EXECUTABLE_PATH pointing at Chrome.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
store=$(cd "$here/.." && pwd)
export AGENT_BROWSER_SESSION=${AGENT_BROWSER_SESSION:-game2048-store-art}
tmp=$(mktemp -d)
ab() { npx -y agent-browser "$@" >/dev/null; }
trap 'ab close || true; rm -rf "$tmp"' EXIT
shoot() { # fragment, output
	ab open "about:blank"
	ab open "file://$here/art.html#$1"
	ab eval 'document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode()))).then(() => 1)'
	ab screenshot "$tmp/shot.png"
	ffmpeg -v error -y -i "$tmp/shot.png" -frames:v 1 -q:v 2 -pix_fmt yuvj444p "$2"
}
ab open "about:blank"
ab set viewport 1024 500
shoot feature "$store/graphics/feature-graphic.jpg"
ab set viewport 1080 1920
i=0
for name in 01-home 02-classic 03-shooter 04-hex 05-cube 06-rush 07-large 08-hex-large; do
	i=$((i + 1))
	shoot "$i" "$store/screenshots/phone/$name.jpg"
done
