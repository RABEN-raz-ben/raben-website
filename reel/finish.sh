#!/bin/sh
set -eu
cd "$(dirname "$0")"
visual=${1:?Pass the path to the silent reel, relative to the reel folder or absolute}
ffmpeg -hide_banner -loglevel error -y -i "$visual" -i audio/mix.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 \
  -movflags +faststart -metadata title="רגע, מי זה רַאבֶּן?" raben-intro.mp4
