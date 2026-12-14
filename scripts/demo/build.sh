#!/usr/bin/env bash
# Rebuilds docs/demo.gif: draws each band state as an HTML terminal mockup,
# screenshots it with Playwright, and stitches the frames with ffmpeg.
# Needs python3, node with playwright, and ffmpeg.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
cp "$here/gen.py" "$here/shot.cjs" "$here/list.txt" "$work/"
cd "$work"
python3 gen.py
node shot.cjs normal collapsed headsup due
ffmpeg -loglevel error -y -f concat -safe 0 -i list.txt -fps_mode vfr \
  -vf "scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=none" \
  -loop 0 "$here/../../docs/demo.gif"
rm -rf "$work"
echo "wrote docs/demo.gif"
