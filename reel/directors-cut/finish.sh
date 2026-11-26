#!/bin/sh
set -eu
cd "$(dirname "$0")"
ffmpeg -loglevel error -y -i silent.mp4 -i score.wav -map 0:v:0 -map 1:a:0 \
  -vf scale=in_range=auto:out_range=tv -c:v libx264 -preset fast -crf 19 -maxrate 12M -bufsize 18M -pix_fmt yuv420p -color_range tv -c:a aac -b:a 256k -movflags +faststart -shortest raben-reel.mp4
