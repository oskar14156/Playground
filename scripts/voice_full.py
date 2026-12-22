"""Whole script in one designed voice (Qwen3-TTS clone of our own designed sample) on a cloud runner.
usage: voice_full.py <slug> <seed>  → take-<seed>/{vo.wav,words.json,report.txt}. Ref: voices/refs/night-close.wav (designed, no real person)."""
import difflib, json, os, re, sys, numpy as np, soundfile as sf, torch
from qwen_tts import Qwen3TTSModel
slug, seed = sys.argv[1], int(sys.argv[2]); out = f"take-{seed}"; os.makedirs(out, exist_ok=True)
REF = "There's a man under my bed. And he doesn't know that I know. Not moving. Just breathing. Sorry, dropped you. I'm gonna take a shower. Call you back. He was standing outside the bathroom door. With one of your kitchen knives. Waiting for the water to stop."
beats, name = [], ""
for l in open(f"videos/{slug}/script.txt"):
    l = l.strip()
    if l.startswith("#"): name = l[1:].strip()
    elif l:
        if not beats or beats[-1][0] != name: beats.append((name, []))
        beats[-1][1].append(l)
GAP = {"REHOOK": .5, "TURN": .7, "PAYOFF": 1.0}   # silence before a beat
m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-Base", device_map="cpu", dtype=torch.float32)
p = m.create_voice_clone_prompt(ref_audio="voices/refs/night-close.wav", ref_text=REF, x_vector_only_mode=False)
norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))
from faster_whisper import WhisperModel
wm = WhisperModel("small.en", compute_type="int8")
def hear(path): return [w for s in wm.transcribe(path, beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0] for w in s.words]
def ratio(a, b): return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
audio, words, rep, t, sr = [], [], [], 0., 24000
for bi, (name, lines) in enumerate(beats):
    text = " ".join(lines).replace(": ", ". "); want = [norm(w) for w in text.split()]; best = None
    for attempt in range(3):   # speak again if a word is wrong
        torch.manual_seed(seed * 100 + bi * 10 + attempt)
        w, sr = m.generate_voice_clone(text=text, language="English", voice_clone_prompt=p, max_new_tokens=1024); w = np.asarray(w[0], dtype=np.float32)
        e = np.convolve(np.abs(w), np.ones(240) / 240, "same"); on = np.where(e > .012 * np.abs(w).max() / .3)[0]
        w = w[max(0, on[0] - 700):on[-1] + 2600]; sf.write("/tmp/b.wav", w, sr); h = hear("/tmp/b.wav"); r = ratio(want, [norm(x.word) for x in h])
        if best is None or r > best[0]: best = (r, w, h)
        if r > .985: break
    r, w, h = best; f = min(len(w) // 8, 480); w[:f] *= np.linspace(0, 1, f); w[-1200:] *= np.linspace(1, 0, 1200)
    w = w * (.09 / np.sqrt(np.mean(w[np.abs(w) > .02] ** 2)))
    g = GAP.get(name, .4) if bi else 0; audio += [np.zeros(int(g * sr), np.float32), w]; t += int(g * sr) / sr
    hn = [norm(x.word) for x in h]; toks = text.split(); st = [None] * len(toks)
    for a, b, n in difflib.SequenceMatcher(None, want, hn, autojunk=False).get_matching_blocks():
        for k in range(n): st[a + k] = (h[b + k].start, h[b + k].end)
    for i in range(len(toks)):
        if st[i] is None:
            a = next((st[j][1] for j in range(i - 1, -1, -1) if st[j]), 0); b = next((st[j][0] for j in range(i + 1, len(toks)) if st[j]), len(w) / sr); st[i] = (a, max(a + .08, b))
    orig = " ".join(lines).split(); words += [dict(word=orig[i], start=round(t + st[i][0], 3), end=round(t + st[i][1], 3)) for i in range(len(orig))]
    rep.append(f"{name:9} {len(w) / sr:5.1f}s  {r:.3f}  " + ("" if r > .985 else "HEARD: " + " ".join(x.word.strip() for x in h))); print(rep[-1], flush=True); t += len(w) / sr
a = np.concatenate(audio); sf.write(f"{out}/vo.wav", a * min(1, .89 / np.abs(a).max()), sr); json.dump(words, open(f"{out}/words.json", "w"), indent=1)
rep.append(f"TOTAL {len(a) / sr:.1f}s, {len(words)} words, {len(words) / (len(a) / sr):.2f} words/s"); open(f"{out}/report.txt", "w").write("\n".join(rep)); print(rep[-1])
