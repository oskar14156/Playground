"""Free, expressive voices for floor-8 on the same four passages. Cloud only (scripts/pg_try8.sh). voice_try8.py <engine> → try/<engine>_<voice>_<passage>.wav
orpheus = Orpheus 3B (Apache 2.0), turbo / classic = Chatterbox (MIT) in our own designed voice voices/refs/night-young.wav."""
import difflib, os, re, sys, numpy as np, soundfile as sf
from faster_whisper import WhisperModel
E, V = (sys.argv[1].split(":") + [""])[:2]; os.makedirs("try", exist_ok=True); wm = WhisperModel("small.en", compute_type="int8")
T = dict(
 hook="My building has seven floors. The elevator just stopped on eight.",
 dark="And then I see the carpet. Footprints. {gasp} There's nobody there. Just footprints. And they're coming closer. They stop, right in front of me.",
 relief="{sigh} One hundred thirty pounds. It got off! I followed the rules, and it got off! {laugh}",
 turn="Frank's floor. It was real. Frank was real. {gasp} That thing wrote the rules. So it could get out. Instead of me.")
TAG = dict(orpheus=dict(gasp="<gasp>", sigh="<sigh>", laugh="<laugh>"), turbo=dict(gasp="[gasp]", sigh="[sigh]", laugh="[laugh]"), classic=dict(gasp="", sigh="", laugh="Haha!"), qwen=dict(gasp="", sigh="", laugh=""), kokoro=dict(gasp="", sigh="", laugh=""))[E]
norm = lambda s: re.sub(r"[^a-z ]", "", s.lower().replace("’", "'")).split()
def score(f, t): h = " ".join(s.text for s in wm.transcribe(f, beam_size=3)[0]); h = re.sub(r"\b7\b", "seven", h); h = re.sub(r"\b8\b", "eight", h); h = re.sub(r"\b130\b", "one hundred thirty", h); return difflib.SequenceMatcher(None, norm(re.sub(r"\{.*?\}", "", t)), norm(h), autojunk=False).ratio(), h
if E == "orpheus":
    import torch; from huggingface_hub import hf_hub_download; from llama_cpp import Llama; from snac import SNAC
    L = Llama(hf_hub_download("unsloth/orpheus-3b-0.1-ft-GGUF", "orpheus-3b-0.1-ft-Q4_K_M.gguf"), n_ctx=4096, n_threads=4, verbose=False); S = SNAC.from_pretrained("hubertsiuzdak/snac_24khz").eval()
    def say(t, seed):
        p = L.tokenize(f"{V}: {t}".encode(), add_bos=True, special=False); ids = [128259] + p + [128009, 128260, 128261, 128257]; out = []
        L.set_seed(seed); L.reset()
        for k in L.generate(ids, temp=.65, top_p=.9, repeat_penalty=1.12):
            if k == 128258 or len(out) > 2400: break
            if k >= 128266: out.append(k - 128266)
        out = out[:len(out) // 7 * 7]; c = [[], [], []]
        for i in range(0, len(out), 7):
            q = [out[i + j] - j * 4096 for j in range(7)]
            if any(x < 0 or x > 4095 for x in q): continue
            c[0].append(q[0]); c[1] += [q[1], q[4]]; c[2] += [q[2], q[3], q[5], q[6]]
        with torch.inference_mode(): return S.decode([torch.tensor(x)[None] for x in c])[0, 0].numpy(), 24000
elif E == "kokoro":   # Kokoro 82M (Apache 2.0)
    from kokoro import KPipeline
    pl = KPipeline(lang_code=V[0]); say = lambda t, seed: (np.concatenate([np.asarray(a) for _, _, a in pl(t, voice=V, speed=(.92, .86, .98)[seed - 11])]), 24000)
elif E == "qwen":     # Qwen3-TTS VoiceDesign (Apache 2.0): a voice made from a description, all four passages in one breath so it stays one person
    import torch; from qwen_tts import Qwen3TTSModel
    ACT = " She or he tells a true and terrifying memory to one friend, natural and unpolished, never like an announcer. It starts flat with disbelief; at the footprints it gets quiet, slow and scared, with small breaths; at the pounds comes a shaky, almost laughing relief; at Frank it turns cold with horror, and the last words are slow and heavy."
    WHO = dict(rau="A woman of about 35 with a low, husky, slightly raspy voice, tired and dry, American English.", nah="A woman in her mid twenties, soft warm voice very close to the microphone, speaking low so nobody hears her, still fully voiced, voice trembling, American English.", brit="A woman of about 30 with a clear, dark British accent, controlled, the fear only leaks through at the edges.", mann="A man of about 30 with a deep, warm, slightly rough voice, quiet and shaken, American English.")[V]
    m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", device_map="cpu", dtype=torch.float32); T = dict(all=" ".join(re.sub(r"\{\w+\} ?", "", x).strip() for x in T.values()))
    def say(t, seed): torch.manual_seed(seed); w, sr = m.generate_voice_design(text=t, language="English", instruct=WHO + ACT, max_new_tokens=800); return np.asarray(w[0], np.float32), sr
else:
    import torch
    if E == "turbo": from chatterbox.tts_turbo import ChatterboxTurboTTS as C
    else: from chatterbox.tts import ChatterboxTTS as C
    m = C.from_pretrained(device="cpu"); kw = dict(temperature=.85) if E == "turbo" else dict(exaggeration=.85, cfg_weight=.3, temperature=.85)
    def say(t, seed): torch.manual_seed(seed); return m.generate(t, audio_prompt_path="voices/refs/night-young.wav", **kw)[0].numpy(), m.sr
for k, t in T.items():
    best = None; x = re.sub(r"\{(\w+)\}", lambda q: TAG[q[1]], t).strip()
    for s in range(3):
        try: w, sr = say(x, 11 + s)
        except Exception as e: print("FAIL", E, V, k, s, repr(e)[:200], flush=True); continue
        f = "/tmp/a.wav"; sf.write(f, w, sr); r, h = score(f, t); print(E, V, k, s, f"{len(w) / sr:.1f}s {r:.2f} | {h}", flush=True)
        if best is None or r > best[0] + .02: best = (r, w, sr)
        if r > .97 and s: break
    if best: sf.write(f"try/{E}_{V or 'jung'}_{k}.wav", best[1], best[2])
