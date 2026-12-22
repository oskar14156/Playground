import difflib, json, re, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
slug = sys.argv[1]
norm = lambda s: re.findall(r"[a-z0-9']+", s.lower())
want = [w for l in open(f"videos/{slug}/script.txt") if not l.startswith("#") for w in norm(l)]
pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'public/{slug}/vo.mp3', '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout, np.float32)
timing = json.load(open(f"public/{slug}/words.json"))
for name in ("small.en", "medium.en"):
    segs, _ = WhisperModel(name, device="cpu", compute_type="int8").transcribe(pcm, word_timestamps=True, condition_on_previous_text=False)
    ws = [w for s in segs for w in s.words]
    heard = [(n, w.start, w.probability) for w in ws for n in norm(w.word)]
    got = [h[0] for h in heard]
    sm = difflib.SequenceMatcher(None, want, got, autojunk=False)
    print(f"RESULT {name}: {len(want)} script words, {sum(b.size for b in sm.get_matching_blocks())} heard identically")
    for op, a, b, c, d in sm.get_opcodes():
        if op != "equal":
            print(f"RESULT   {heard[min(c, len(heard)-1)][1]:.1f}s script={' '.join(want[a:b])!r} heard={' '.join(got[c:d])!r}")
    print("RESULT   unsure: " + ", ".join(f"{h[0]}@{h[1]:.1f}({h[2]:.2f})" for h in heard if h[2] < 0.45))
    if name == "medium.en":
        tw = [(norm(t['word']), t['start']) for t in timing]; flat = [(n, s) for ns, s in tw for n in ns]
        sm2 = difflib.SequenceMatcher(None, [x[0] for x in flat], got, autojunk=False)
        off = sorted((abs(flat[b.a+i][1] - heard[b.b+i][1]), flat[b.a+i][0], flat[b.a+i][1], heard[b.b+i][1]) for b in sm2.get_matching_blocks() for i in range(b.size))
        print(f"RESULT caption timing: median error {off[len(off)//2][0]*1000:.0f} ms, 95% {off[int(len(off)*.95)][0]*1000:.0f} ms; worst " + "; ".join(f"{o[1]} {o[2]:.2f}/{o[3]:.2f}" for o in off[-6:]))
