#!/usr/bin/env bash
# Rebuilds the README demos: docs/demo.gif (terminal) and docs/demo-desktop.gif
# (desktop app). Each band state is drawn as an HTML mockup, screenshotted with
# Playwright, and the frames are stitched with ffmpeg.
# Needs python3, node with playwright, and ffmpeg.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
docs="$here/../../docs"
work="$(mktemp -d)"
cp "$here"/gen.py "$here"/gen_desktop.py "$here"/shot.cjs "$here"/list.txt "$here"/list-desktop.txt "$work/"
cd "$work"
python3 gen.py
python3 gen_desktop.py
node shot.cjs normal collapsed headsup due
W=1200 H=700 node shot.cjs desktop-normal desktop-collapsed desktop-headsup desktop-due
gif() {
  ffmpeg -loglevel error -y -f concat -safe 0 -i "$1" -fps_mode vfr \
    -vf "scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none" \
    -loop 0 "$2"
}
gif list.txt "$docs/demo.gif"
gif list-desktop.txt "$docs/demo-desktop.gif"
rm -rf "$work"
echo "wrote docs/demo.gif and docs/demo-desktop.gif"
