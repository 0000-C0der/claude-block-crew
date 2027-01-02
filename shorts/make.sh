#!/bin/bash
# make.sh <ep> voice | stills | full
set -e; cd "$(dirname "$0")"; e=$1
case $2 in
voice) node say.mjs $e; python3 mix.py $e;;
stills) rm -f s/${e}_*.jpg; node r.js $e s; ffmpeg -v error -y -pattern_type glob -i "s/${e}_*.jpg" -vf scale=270:-1,tile=9x4 -frames:v 1 sheet_$e.jpg;;
full) rm -rf f_$e; node r.js $e f
ffmpeg -v error -y -framerate 24 -i f_$e/%04d.jpg -i $e.wav -vf scale=1080:1920:flags=lanczos -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p -af loudnorm=I=-14:TP=-1.5 -ar 48000 -c:a aac -b:a 192k -shortest -movflags +faststart too-high-$e.mp4
ffprobe -v error -show_entries stream=codec_name,width,height:format=duration,size -of csv too-high-$e.mp4
ffmpeg -hide_banner -i too-high-$e.mp4 -af volumedetect -vn -f null - 2>&1 | grep -E "(mean|max)_volume"
ffmpeg -v error -y -i too-high-$e.mp4 -vf "fps=1.3,scale=180:-1,tile=14x4" -frames:v 1 check_$e.jpg;;
esac
