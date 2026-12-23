"""Word times of recorded takes (faster-whisper). Cloud only (scripts/pg_align.sh). voice_align.py <dir with x.mp3 + x.txt>  → x.json beside each take"""
import difflib, glob, json, re, sys
from faster_whisper import WhisperModel
norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'")); wm = WhisperModel("medium.en", compute_type="int8")
for f in sorted(glob.glob(sys.argv[1] + "/*.mp3")):
    toks = open(f[:-3] + "txt").read().split(); want = [norm(x) for x in toks]
    h = [w for s in wm.transcribe(f, beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0] for w in s.words]
    # "o'clock" may be heard as two pieces
    H = []
    for w in h:
        n = norm(w.word)
        if H and (n.startswith("'") or w.word[:1] != " ") and n: H[-1][0] += n; H[-1][2] = w.end
        elif n: H.append([n, w.start, w.end, w.probability])
    st = [None] * len(toks)
    for x, y, n in difflib.SequenceMatcher(None, want, [q[0] for q in H], autojunk=False).get_matching_blocks():
        for j in range(n): st[x + j] = (float(H[y + j][1]), float(H[y + j][2]))
    miss = [toks[i] for i, x in enumerate(st) if x is None]; json.dump(dict(words=toks, t=st, heard=" ".join(q[0] for q in H)), open(f[:-3] + "json", "w"))
    print("RESULT", f.split("/")[-1], len(toks), "words, not matched:", miss, "| heard:", " ".join(q[0] for q in H) if miss else "ok", flush=True)
