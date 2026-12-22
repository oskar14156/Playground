#!/bin/bash
# Lists the sound files that scripts/pov_film.py uses, one per line.
cd "$(dirname "$0")/.."; python3 - <<'P'
import os, re
s = open("scripts/pov_film.py").read(); S = "public/sfx/real/src/"; o = {"public/under-the-bed/vo.wav", "public/under-the-bed/words.json"}
for f in re.findall(r'"([^"\n]+\.(?:ogg|wav|mp3))"', s): o.add(f if f.startswith("public") else S + f)
for i in (1, 2, 3): o.add(f"{S}kdd_DifferentSteps_0/wood0{i}.ogg")
for i in (1, 2): o.add(f"{S}kdd_DifferentSteps_0/leaves0{i}.ogg")
[print(f) for f in sorted(o) if "{" not in f and "/tmp" not in f and "raw.wav" not in f and "mix.wav" not in f and "sfx.wav" not in f]
P
