#!/bin/bash
# Runs on a cloud runner after the frames: completeness, black frames, contact sheets, graded clip (with sound if scripts/pov_mix_<shot>.sh exists).
# usage: pov_check.sh <frames root> <out dir>
set -euo pipefail
IN=$1; O=$2; W=$(mktemp -d); mkdir -p "$O"
G="rgbashift=rh=-1:bh=1,vignette=PI/6,noise=c0s=7:c0f=t"
for d in "$IN"/*/; do
  compgen -G "$d*.png" >/dev/null || continue   # sound folders and the like
  s=$(basename "$d"); n=$(ls "$d" | wc -l); a=$(ls "$d" | head -1 | sed 's/\..*//'); z=$(ls "$d" | tail -1 | sed 's/\..*//'); want=$((10#$z - 10#$a + 1))
  echo "== $s: $n frames ($a-$z)" | tee -a "$O/report.txt"
  if [ "$n" -eq "$want" ] && [ "$n" -gt 20 ]; then
    ffmpeg -v error -y -framerate "${FPS:-24}" -start_number $((10#$a)) -i "$d/%04d.png" -vf "scale=1080:1920:flags=lanczos,$G,format=yuv420p" -c:v libx264 -crf 16 -preset medium "$W/$s.mp4"
    if [ -f "scripts/pov_mix_$s.sh" ]; then
      bash "scripts/pov_mix_$s.sh" "$W/$s.mp4" "$O/$s.mp4"; ffmpeg -hide_banner -i "$O/$s.mp4" -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|Peak:" | tail -2 | tee -a "$O/report.txt"
    else cp "$W/$s.mp4" "$O/$s.mp4"; fi
    ffprobe -v error -f lavfi -i "movie=$W/$s.mp4,signalstats" -show_entries frame_tags=lavfi.signalstats.YAVG,lavfi.signalstats.YDIF -of csv=p=0 > "$W/y.csv"
    awk -F, '{if($1<18)b++; if($2>12)j=j" "NR-1; s+=$1} END{printf "mean brightness %.0f, black frames %d, jumps at:%s\n",s/NR,b,j}' "$W/y.csv" | tee -a "$O/report.txt"
    ffmpeg -v error -y -i "$W/$s.mp4" -vf "select='not(mod(n,$(( (n + 13) / 14 ))))',scale=270:-1,tile=7x2:padding=3" -frames:v 1 -q:v 3 "$O/$s.sheet.jpg"
  else
    [ "$n" -le 20 ] || echo "INCOMPLETE $s: want $want" | tee -a "$O/report.txt"
    c=$(( n < 4 ? n : 4 )); ffmpeg -v error -y -pattern_type glob -i "$d/*.png" -vf "scale=540:-1:flags=lanczos,$G,tile=${c}x$(( (n + c - 1) / c )):padding=4" -frames:v 1 -q:v 2 "$O/$s.stills.jpg"
  fi
done
