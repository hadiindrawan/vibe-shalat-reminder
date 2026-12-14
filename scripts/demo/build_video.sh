#!/usr/bin/env bash
# Records docs/demo-video.mp4: a 15 s, 1920x1080 product demo of the band in the
# desktop app (heads-up, adzan, paused prompt, Done praying, prompt restored).
# Needs node with playwright, and ffmpeg.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
cp "$here"/video.html "$here"/video.js "$here"/record.cjs "$work/"
cd "$work"
node record.cjs "$here/../../docs/demo-video.mp4" 15 30
rm -rf "$work"
