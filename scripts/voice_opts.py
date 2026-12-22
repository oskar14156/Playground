"""Voice options: a designed voice (Qwen3-TTS, no real person, Apache 2.0) speaks a whole script, split over cloud runners.
voice_opts.py ref <voice>                      → ref/<voice>.wav
voice_opts.py part <slug> <voice> <part> <n>   → parts/<voice>_<beat>.wav + .json (words)   beats: part::n
"""
import difflib, json, os, re, sys, numpy as np, soundfile as sf, torch
REF = "I never told anyone about this. It was a Tuesday, a little after two in the morning. I heard the door, and then nothing. Just the fridge. I remember thinking, it's fine. It's an old building. And then I saw the light under the door."
SAY = "She is telling something that really happened to her, late at night, close to the microphone. Natural breaths and small pauses, uneven human rhythm. Not theatrical, no announcer, no audiobook gloss."
V = {
 "ruhig": "A woman around thirty with an American accent. Low, warm, slightly husky voice, calm and conversational, like talking to a close friend. " + SAY,
 "muede": "A woman in her late twenties with an American accent. Dry, tired, matter-of-fact voice, has not slept for days, understated, almost no emotion, a little vocal fry. " + SAY,
 "jung": "A woman in her early twenties with an American accent. Clear, light, natural voice, slightly nervous, like a long voice message to her sister. " + SAY,
 "britisch": "A woman in her mid thirties with a soft southern English accent. Quiet, restrained, precise voice, calm on the surface and uneasy underneath. " + SAY,
 "tief": "A woman in her mid forties with an American accent. Deep, smoky, slow voice with weight, very controlled. " + SAY,
 "mann": "A man in his early thirties with an American accent. Low, calm, close voice, understated, slightly rough. " + SAY.replace("She is", "He is").replace("to her", "to him"),
}
norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))
def ratio(a, b): return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
def beats(slug):
    b = []
    for l in open(f"videos/{slug}/script.txt"):
        l = l.strip()
        if l.startswith("#"): b.append((l[1:].strip(), []))
        elif l: b[-1][1].append(l)
    return b
from faster_whisper import WhisperModel
wm = WhisperModel("small.en", compute_type="int8")
def hear(p): return [w for s in wm.transcribe(p, beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0] for w in s.words]
from qwen_tts import Qwen3TTSModel
load = lambda k: Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-" + k, device_map="cpu", dtype=torch.float32)
if sys.argv[1] == "ref":
    v = sys.argv[2]; m = load("VoiceDesign"); os.makedirs("ref", exist_ok=True); want = [norm(w) for w in REF.split()]; best = None
    for s in range(3):
        torch.manual_seed(11 + s); w, sr = m.generate_voice_design(text=REF, language="English", instruct=V[v]); w = np.asarray(w[0], np.float32); sf.write("/tmp/r.wav", w, sr)
        r = ratio(want, [norm(x.word) for x in hear("/tmp/r.wav")]); print("REF", v, s, f"{len(w) / sr:.1f}s {r:.3f}", flush=True)
        if best is None or r > best[0]: best = (r, w)
        if r > .97: break
    sf.write(f"ref/{v}.wav", best[1], sr)
else:
    slug, v, part, n = sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); os.makedirs("parts", exist_ok=True)
    m = load("Base"); p = m.create_voice_clone_prompt(ref_audio=f"ref/{v}.wav", ref_text=REF, x_vector_only_mode=False)
    for i, (name, lines) in list(enumerate(beats(slug)))[part::n]:
        toks = " ".join(lines).split(); text = " ".join(lines); want = [norm(w) for w in toks]; best = None
        for a in range(3):   # speak again if a word is wrong
            torch.manual_seed(1000 + i * 10 + a); w, sr = m.generate_voice_clone(text=text, language="English", voice_clone_prompt=p, max_new_tokens=1024); w = np.asarray(w[0], np.float32)
            e = np.convolve(np.abs(w), np.ones(240) / 240, "same"); on = np.where(e > .012 * np.abs(w).max() / .3)[0]; w = w[max(0, on[0] - 700):on[-1] + 2600]
            sf.write("/tmp/b.wav", w, sr); h = hear("/tmp/b.wav"); r = ratio(want, [norm(x.word) for x in h])
            if best is None or r > best[0]: best = (r, w, h)
            if r > .975: break
        r, w, h = best; st = [None] * len(toks)
        for x, y, k in difflib.SequenceMatcher(None, want, [norm(q.word) for q in h], autojunk=False).get_matching_blocks():
            for j in range(k): st[x + j] = (float(h[y + j].start), float(h[y + j].end))
        sf.write(f"parts/{v}_{i:02d}.wav", w, sr); json.dump(dict(beat=name, ratio=r, heard=" ".join(q.word.strip() for q in h), words=toks, t=st), open(f"parts/{v}_{i:02d}.json", "w"))
        print(f"{v} {i:2} {name:14} {len(w) / sr:5.1f}s {r:.3f}", "" if r > .975 else "HEARD: " + " ".join(q.word.strip() for q in h), flush=True)
