"""Voice casting on a cloud runner: one engine/voice per job. usage: voice_cast.py <name>  (see gh-cast-workflow.yml)"""
import sys, numpy as np, soundfile as sf
LINES = ["There's a man under my bed. And he doesn't know that I know.",
         "Not moving. Just breathing.",
         "Sorry, dropped you. I'm gonna take a shower. Call you back.",
         "He was standing outside the bathroom door. With one of your kitchen knives. Waiting for the water to stop."]
KOKORO = {"k-heart": ("af_heart", .92), "k-nicole": ("af_nicole", 1.0), "k-bella": ("af_bella", .92), "k-emma": ("bf_emma", .92)}
DESIGN = {
 "q-close": "A woman in her early twenties, American accent, speaking very quietly and close to the microphone, tense and frightened but controlled, natural breaths, like a private voice message at night. Not theatrical.",
 "q-calm": "A young American woman telling a true story that still scares her. Low, soft, dry voice, slow natural pacing, slightly shaky, intimate, realistic, no announcer tone.",
 "q-whisper": "A young American woman whispering so that nobody in the next room can hear her. Breathy real whisper, scared, short breaths, urgent.",
}
name = sys.argv[1]; out = []
if name in KOKORO:
    from kokoro import KPipeline
    v, sp = KOKORO[name]; p = KPipeline(lang_code=v[0]); sr = 24000
    for l in LINES:
        out += [np.concatenate([np.asarray(a) for _, _, a in p(l, voice=v, speed=sp)]), np.zeros(int(sr * .6))]
else:
    import torch
    from qwen_tts import Qwen3TTSModel
    torch.manual_seed(7)
    m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", device_map="cpu", dtype=torch.float32)
    w, sr = m.generate_voice_design(text=" ".join(LINES), language="English", instruct=DESIGN[name])   # one take: one voice
    out = [w[0]]
sf.write(f"{name}.wav", np.concatenate(out), sr); print(name, sr, sum(map(len, out)) / sr, "s")
