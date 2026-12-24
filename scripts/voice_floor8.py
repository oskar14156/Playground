"""floor-8: speaks the script in small pieces. Cloud only (scripts/pg_voice8.sh). voice_floor8.py <part>/<parts> [ids…] → take/NN.wav + NN.json (words of the script with times)
Mia = Orpheus 3B (free), Frank and Mom = Qwen3-TTS VoiceDesign (Apache 2.0). {130|one hundred thirty} = shown | spoken; <gasp> etc. = acting, not a word."""
import difflib, json, os, re, sys, numpy as np
C = [  # (who, text)
("M", "My building has {7|seven} floors. The elevator just stopped on {8.|eight.}"),
("M", "The doors stay shut. The buttons are dead. No signal."),
("M", "Only the little screen still works. {130|One hundred thirty} pounds. That's me."),
("M", "And there's a note on the wall. It wasn't there this morning."),
("M", "If it goes past {7,|seven,} follow the rules."),
("M", "{1.|One.} Stay inside. {2.|Two.} If it's dark, don't make a sound."),
("M", "{3.|Three.} If somebody you know tells you to get out, that's not them."),
("M", "And at the bottom, in different handwriting: {4.|Four.} It will show you your home. That's not your home."),
("M", "<gasp> Then the doors open. And the whole hallway is underwater. Right up to the ceiling."),
("M", "It's not coming in. It's just staying there. I touch it. It's real."),
("M", "An umbrella floats by. A shoe. And at the far end, something swims out of a door."),
("M", "<gasp> It sees me. Come on. Close. Close!"),
("M", "Next stop, {12.|twelve.} It's snowing."),
("M", "{26.|Twenty-six.} Everything's upside down. And somebody's standing on the ceiling."),
("M", "{51.|Fifty-one.} There is no floor. Just elevators. Hundreds of them, hanging in the dark. And there's somebody in every one."),
("M", "Across from me, a man waves. Like he sees someone he knows. Then he steps out. <gasp> And his light goes off."),
("M", "Okay. Rule number {1.|one.} I'm staying inside."),
("M", "{88.|Eighty-eight.} The doors open, and it's dark. Rule number {2.|two.} I don't make a sound."),
("M", "And then I see the carpet. Footprints. There's nobody there. Just footprints."),
("M", "And they're coming closer. They stop right in front of me."),
("M", "And the elevator dips. Like somebody just stepped on. The doors close."),
("M", "I look at the little screen. {260|Two hundred sixty} pounds."),
("M", "I don't turn around. The doors open again. And there's another elevator."),
("M", "There's a woman in it. I only see her back. <gasp> That's my coat."),
("M", "I raise my hand. She raises hers."),
("M", "And right behind her, something is standing. Something really tall. It bends down to her ear."),
("M", "And I feel it breathe."),
("M", "Then, a normal hallway. And Frank. Frank's our super. He says,"),
("F", "there you are! Get out, come on, come on! It's been {2|two} days!"),
("M", "I got in {10|ten} minutes ago. Rule number {3.|three.} That's not him."),
("M", "My phone is buzzing. I don't look. He grabs my sleeve. And I pull away."),
("M", "The doors close on him, screaming my name. And the elevator lifts."),
("M", "{130|One hundred thirty} pounds. <sigh> It got off. I followed the rules, and it got off! <laugh>"),
("M", "Then I look at my phone. {61|Sixty-one} missed calls. Mom. Mom. Mom."),
("M", "But there's no signal in here. So where did I get them?"),
("M", "Frank's floor. <gasp> It was real. Frank was real. And I stayed in here, because a note told me to."),
("M", "That thing wrote the rules. So it could get out. Instead of me."),
("M", "And then the elevator drops. {51.|Fifty-one.} {26.|Twenty-six.} {12.|Twelve.} My keys float up in front of my face. {7.|Seven.}"),
("M", "The doors open. My hallway. My doormat. My door."),
("M", "I almost stay inside. But that's what it wanted. So I run."),
("M", "I lock the door. My couch. My plants. My coffee's still warm. <sigh> I'm home. I'm home! <laugh>"),
("M", "Mom left a voicemail. I hit play."),
("O", "Honey, I'm at your place. I'm on your couch, and I'm not leaving till you walk in that door."),
("M", "I look at the couch."),
("M", "Rule number {4.|four.} It was in different handwriting. Somebody was trying to warn me."),
("M", "Outside my window, the whole city is sinking. It's not sinking. I'm going up."),
("M", "And over my front door, a little number lights up. {8.|Eight.}"),
]
WHO = dict(F="A man of about 60, gruff building superintendent with a rough smoky American voice, out of breath, frightened and hugely relieved at once, calling out loudly to somebody he has been searching for.",
           O="A woman of about 60, a warm American mother leaving a voicemail late at night, exhausted from crying, voice breaking, trying to sound brave, tender and stubborn.")
shown = lambda t: re.sub(r"\{([^|]*)\|[^}]*\}", r"\1", re.sub(r"<\w+> ?", "", t)).split()
def units(t):
    """→ [(shown word, [spoken words])]"""
    o = []
    for m in re.finditer(r"\{([^|]*)\|([^}]*)\}|<\w+>|\S+", t):
        if m[1]: o.append((m[1], [w for w in re.split(r"[ -]", norm(m[2])) if w]))
        elif m[0][0] != "<": o.append((m[0], [norm(m[0])]))
    return o
norm = lambda s: re.sub(r"[^a-z0-9 -]", "", s.lower().replace("’", "'"))
if __name__ == "__main__":
    s = " ".join(l.strip() for l in open("videos/floor-8/script.txt") if l.strip() and l[0] != "#").split(); g = [w for _, t in C for w in shown(t)]; assert s == g, [(a, b) for a, b in zip(s, g) if a != b][:5]
    if len(sys.argv) < 2: print(len(C), "pieces,", len(g), "words"); sys.exit()
    import soundfile as sf, torch; from faster_whisper import WhisperModel
    k, n = map(int, sys.argv[1].split("/")); ids = [int(x) for x in sys.argv[2:]] or list(range(len(C))); todo = [i for i in ids if C[i][0] == "M"][k::n] if k < n else [i for i in ids if C[i][0] != "M"]; os.makedirs("take", exist_ok=True); wm = WhisperModel("small.en", compute_type="int8"); SEED = int(os.environ.get("SEED", 100)); TAKES = int(os.environ.get("TAKES", 5))
    NUM = {"7": "seven", "8": "eight", "130": "one hundred thirty", "1": "one", "2": "two", "3": "three", "4": "four", "12": "twelve", "26": "twenty six", "51": "fifty one", "88": "eighty eight", "260": "two hundred sixty", "10": "ten", "61": "sixty one"}
    def hear(f):
        o = []
        for s_ in wm.transcribe(f, beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0]:
            for w in s_.words:
                q = norm(w.word).replace("-", " ").strip(); q = NUM.get(q, q).split()
                for j, x in enumerate(q): d = (w.end - w.start) / len(q); o.append((x, w.start + j * d, w.start + (j + 1) * d))
        return o
    if k < n:
        from huggingface_hub import hf_hub_download; from llama_cpp import Llama; from snac import SNAC
        L = Llama(hf_hub_download("unsloth/orpheus-3b-0.1-ft-GGUF", "orpheus-3b-0.1-ft-Q4_K_M.gguf"), n_ctx=4096, n_threads=4, verbose=False); S = SNAC.from_pretrained("hubertsiuzdak/snac_24khz").eval()
        def say(t, seed, who):
            ids_ = [128259] + L.tokenize(f"mia: {t}".encode(), add_bos=True, special=False) + [128009, 128260, 128261, 128257]; out = []; L.set_seed(seed); L.reset()
            for q in L.generate(ids_, temp=.7, top_p=.9, repeat_penalty=1.12):
                if q == 128258 or len(out) > 2000: break
                if q >= 128266: out.append(q - 128266)
            c = [[], [], []]
            for i in range(0, len(out) // 7 * 7, 7):
                q = [out[i + j] - j * 4096 for j in range(7)]
                if any(x < 0 or x > 4095 for x in q): continue
                c[0].append(q[0]); c[1] += [q[1], q[4]]; c[2] += [q[2], q[3], q[5], q[6]]
            with torch.inference_mode(): return S.decode([torch.tensor(x)[None] for x in c])[0, 0].numpy(), 24000
    else:
        from qwen_tts import Qwen3TTSModel; m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", device_map="cpu", dtype=torch.float32)
        def say(t, seed, who): torch.manual_seed(seed); w, sr = m.generate_voice_design(text=t, language="English", instruct=WHO[who], max_new_tokens=300); return np.asarray(w[0], np.float32), sr
    def spread(a, sr):
        p = []
        for i in range(0, len(a) - sr // 25, sr // 50):
            x = a[i:i + sr // 25]
            if np.sqrt((x * x).mean()) < .012: continue
            x = x - x.mean(); c = np.fft.irfft(np.abs(np.fft.rfft(x * np.hanning(len(x)), 2 * len(x))) ** 2)[:len(x)]; lo, hi = sr // 430, sr // 80; q = lo + int(np.argmax(c[lo:hi]))
            if c[q] > .45 * c[0]: p.append(12 * np.log2(sr / q / 200))
        return float(np.percentile(p, 90) - np.percentile(p, 10)) if len(p) > 9 else 0.
    for i in todo:
        who, t = C[i]; U = units(t); want = [w for _, q in U for w in q]; x = re.sub(r"\{[^|]*\|([^}]*)\}", r"\1", t); best = None
        for s_ in range(TAKES):
            try: w, sr = say(x, SEED + 37 * i + s_, who)
            except Exception as e: print("FAIL", i, repr(e)[:160], flush=True); continue
            f = f"/tmp/t{i}.wav"; sf.write(f, w, sr); h = hear(f); hw = [q[0] for q in h]; mt = difflib.SequenceMatcher(None, want, hw, autojunk=False); r = mt.ratio(); sp = spread(w, sr); sc = 10 * min(r, 1) + .10 * min(sp, 13) - .02 * max(0, len(w) / sr - .55 * len(want))
            print(f"{i:02d}{who} s{s_} {len(w) / sr:4.1f}s words {r:.2f} pitch {sp:4.1f} | {' '.join(hw)}", flush=True)
            if best is None or sc > best[0]:
                tm = [None] * len(want)
                for a, b, l in mt.get_matching_blocks():
                    for j in range(l): tm[a + j] = h[b + j][1:]
                best = (sc, w, sr, tm, r)
        _, w, sr, tm, r = best; D = len(w) / sr
        for j, q in enumerate(tm):   # words that were heard differently get a place between their neighbours
            if q is None:
                a = next((tm[z][1] for z in range(j - 1, -1, -1) if tm[z]), 0.); b = next((tm[z][0] for z in range(j + 1, len(tm)) if tm[z]), D); tm[j] = (a, max(a + .05, min(b, a + .4)))
        W, j = [], 0
        for sh, q in U: W.append(dict(word=sh, start=round(tm[j][0], 3), end=round(tm[j + len(q) - 1][1], 3))); j += len(q)
        sf.write(f"take/{i:02d}.wav", w, sr); json.dump(dict(who=who, ratio=r, words=W), open(f"take/{i:02d}.json", "w"))
