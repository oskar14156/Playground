"""Speaks a script with a different feeling in every beat (Qwen3-TTS, our own designed voice, Apache 2.0). Cloud only (scripts/pg_feel.sh).
voice_feel.py <slug> <script file> <beat number>   → feel/<NN>_direct.wav (acted takes) and feel/<NN>_mix.wav (same acting, voice of voices/refs/night-young.wav) + .json
"""
import difflib, gc, json, os, re, sys, numpy as np, soundfile as sf, torch
REF, REF_TEXT = "voices/refs/night-young.wav", "I never told anyone about this. It was a Tuesday, a little after two in the morning. I heard the door, and then nothing. Just the fridge. I remember thinking, it's fine. It's an old building. And then I saw the light under the door."
WHO = "A woman in her early twenties with an American accent, clear, light, natural voice, close to the microphone. She is living through this right now, she is a real frightened person, not a narrator. "
FEEL = {
 "HOOK": "Low, tense and secretive, she can hardly believe it herself. A small tremble on 'unlocked'. The last sentence is quiet and scared.",
 "FIRST NIGHT": "Relaxed, tired after work, light and everyday at first. The last sentence becomes a little slower and more thoughtful.",
 "FIRST MORNING": "Sleepy and puzzled, then uneasy. She talks herself out of it with a nervous half laugh on 'Okay. Maybe I forgot.'",
 "SECOND NIGHT": "Worried, a bit faster, trying to be brave and practical. The last sentence is sleepy and soft.",
 "SECOND MORNING": "Growing fear, shaky breath. Shocked on 'I didn't put it there'. Voice almost breaks on 'Now, it isn't'.",
 "THIRD NIGHT": "Determined first, then a tense whisper in the dark, holding her breath between the sentences.",
 "FOUR O'CLOCK": "Terrified whisper, trembling, short of breath, trying not to make a sound. Very slow and frozen on 'Two feet'. Breathes out shakily at the end.",
 "THE CHAIR": "Exhausted, hollow, shaken, close to tears, disbelief.",
 "POLICE": "Upset and frustrated because nobody believes her. The locksmith's words come slower. Then stunned, very quiet, ashamed: 'So it's me.'",
 "THE KEY": "Quiet, tired, resolved, afraid of herself.",
 "FOURTH MORNING": "Anxious and breathless, begging on 'Please'. Then sudden huge relief, she bursts out half laughing and half crying on 'It's locked!', laughing with relief until the end.",
 "TURN": "The laugh is gone. Slow, frozen, horrified realization, almost whispering, each sentence more frightened than the one before. Voice cracks on the last sentence.",
 "LAST BEAT": "Barely breathing whisper, pure terror, trembling, very slow.",
 "END": "One tiny terrified whisper.",
}
norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))
def ratio(a, b): return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
slug, script, no = sys.argv[1], sys.argv[2], int(sys.argv[3]); beats = []; os.makedirs("feel", exist_ok=True)
for l in open(f"videos/{slug}/{script}"):
    l = l.strip()
    if l.startswith("#"): beats.append((l[1:].strip(), []))
    elif l: beats[-1][1].append(l)
if no >= len(beats): sys.exit(0)
name, lines = beats[no]; text = " ".join(lines); toks = text.split(); want = [norm(x) for x in toks]
from faster_whisper import WhisperModel
from qwen_tts import Qwen3TTSModel
wm = WhisperModel("small.en", compute_type="int8")
def hear(p): return [w for s in wm.transcribe(p, beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0] for w in s.words]
def trim(w):
    e = np.convolve(np.abs(w), np.ones(480) / 480, "same"); on = np.where(e > .02 * e.max())[0]; return w[max(0, on[0] - 1200):on[-1] + 4800]
def save(tag, w, sr, h, **k):
    st = [None] * len(toks)
    for x, y, n in difflib.SequenceMatcher(None, want, [norm(q.word) for q in h], autojunk=False).get_matching_blocks():
        for j in range(n): st[x + j] = (float(h[y + j].start), float(h[y + j].end))
    sf.write(f"feel/{no:02d}_{tag}.wav", w, sr); json.dump(dict(beat=name, words=toks, t=st, heard=" ".join(q.word.strip() for q in h), **k), open(f"feel/{no:02d}_{tag}.json", "w"))
load = lambda k: Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-" + k, device_map="cpu", dtype=torch.float32)
m = load("VoiceDesign"); takes = []
for s in range(4):
    torch.manual_seed(500 + no * 10 + s); w, sr = m.generate_voice_design(text=text, language="English", instruct=WHO + FEEL[name], max_new_tokens=700); w = trim(np.asarray(w[0], np.float32)); f = f"/tmp/t{s}.wav"; sf.write(f, w, sr); h = hear(f)
    takes.append((ratio(want, [norm(q.word) for q in h]), f, w, sr, h)); print("DIRECT", no, name, s, f"{len(w) / sr:.1f}s words {takes[-1][0]:.3f}", flush=True)
del m; gc.collect(); m = load("Base")
def prompt(f, t): return m.create_voice_clone_prompt(ref_audio=f, ref_text=t, x_vector_only_mode=False)[0]
base = prompt(REF, REF_TEXT); emb = lambda q: q.ref_spk_embedding.flatten().float(); sims = []
for r, f, w, sr, h in takes: sims.append(float(torch.cosine_similarity(emb(prompt(f, text)), emb(base), dim=0)))
print("SIM", [round(x, 3) for x in sims], flush=True)
i = max(range(len(takes)), key=lambda i: min(takes[i][0], .97) * 2 + sims[i]); r, f, w, sr, h = takes[i]; save("direct", w, sr, h, ratio=r, sim=sims[i], take=i)
q = prompt(f, text); q.ref_spk_embedding = base.ref_spk_embedding; best = None   # acting of the take, voice of the reference
for s in range(3):
    torch.manual_seed(900 + no * 10 + s); w, sr = m.generate_voice_clone(text=text, language="English", voice_clone_prompt=[q], max_new_tokens=700); w = trim(np.asarray(w[0], np.float32)); sf.write("/tmp/b.wav", w, sr); h = hear("/tmp/b.wav"); r = ratio(want, [norm(x.word) for x in h])
    print("MIX", no, name, s, f"{len(w) / sr:.1f}s words {r:.3f}", flush=True)
    if best is None or r > best[0]: best = (r, w, h)
    if r > .975: break
save("mix", best[1], sr, best[2], ratio=best[0])
