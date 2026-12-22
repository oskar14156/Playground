#!/usr/bin/env python3
"""Find single broken (black / nearly empty) frames: a frame much darker than both neighbours, or almost black.
usage: scripts/blackframes.py video.mp4 [first frame number]"""
import re, subprocess, sys
f, off = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 0
# upper half only, so captions do not hide an empty picture
out = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-vf", "crop=iw:ih*0.6:0:ih*0.02,scale=108:-2,signalstats,metadata=print:file=-:key=lavfi.signalstats.YAVG", "-f", "null", "-"], capture_output=True, text=True).stdout
y = [float(v) for v in re.findall(r"YAVG=([\d.]+)", out)]
bad = []
for i, v in enumerate(y):
    n = [y[j] for j in (i - 2, i - 1, i + 1, i + 2) if 0 <= j < len(y)]
    if v < 17.2 or (min(n) - v > 8 and v < 24):
        bad.append((i + off, round(v, 1), round(max(n), 1)))
print(f"{f}: {len(y)} frames, {len(bad)} suspicious", bad)
sys.exit(1 if bad or not y else 0)
