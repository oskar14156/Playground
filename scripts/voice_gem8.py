"""floor-8: the film's voice, Gemini TTS "Sulafat" with acting directions (owner's pick 2026-12-24, "A mit Mikrofon"). Free tier: a few requests a day.
voice_gem8.py speak <dir> [part…]        → <dir>/part<k>.wav (needs GEMINI_API_KEY)
voice_gem8.py cut <dir> <out dir>        → hears the words (Whisper, cloud only) and cuts the parts into pieces NN.wav + NN.json like scripts/voice_floor8.py"""
import difflib, json, os, pathlib, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from voice_floor8 import C, norm, shown, units
VOICE, MODEL = "Sulafat", "gemini-3.8-flash-tts"
PARTS = [  # (pieces, what she says)   longer directions in the middle of the text get read aloud: only one word there
([0, 1, 2, 3, 4, 5, 6, 7], "[nervous, trembling, slowly] My building has seven floors. The elevator just stopped on eight. The doors stay shut. The buttons are dead. No signal. Only the little screen still works. One hundred thirty pounds. That's me. And there's a note on the wall. It wasn't there this morning. [whispering] If it goes past seven, follow the rules. One. Stay inside. Two. If it's dark, don't make a sound. Three. If somebody you know tells you to get out... that's not them. [scared] And at the bottom, in different handwriting: Four. It will show you your home. That's not your home."),
([8, 9, 10, 11, 12, 13, 14, 15, 16], "[scared, breathless] Then the doors open. And the whole hallway is underwater. Right up to the ceiling. [whispering] It's not coming in. It's just staying there. I touch it. It's real. [scared] An umbrella floats by. A shoe. And at the far end, something swims out of a door... [gasp] It sees me. [panicked] Come on. Close. Close! [scared] Next stop, twelve. It's snowing. Twenty-six. Everything's upside down. And somebody's standing on the ceiling. Fifty-one. There is no floor. Just elevators. Hundreds of them, hanging in the dark. And there's somebody in every one. Across from me, a man waves. Like he sees someone he knows. Then he steps out... [gasp] And his light goes off. [whispering] Okay. Rule number one. I'm staying inside."),
([17, 18, 19, 20, 21, 22, 23, 24, 25, 26], "[scared, trembling, slowly] Eighty-eight. The doors open, and it's dark. Rule number two. [whispering] I don't make a sound. [scared, trembling, slowly] And then I see the carpet. Footprints... There's nobody there. Just footprints. And they're coming closer... They stop. Right in front of me. And the elevator dips. Like somebody just stepped on. The doors close. [holding her breath] I look at the little screen. Two hundred sixty pounds. [terrified, barely moving] I don't turn around. The doors open again. And there's another elevator... There's a woman in it. I only see her back. [gasp] That's... my coat. I raise my hand. She raises hers. And right behind her, something is standing. Something really tall... It bends down to her ear. [whispering] And I feel it... breathe."),
([27, 29, 30, 31, 32], "[scared, trembling] Then, a normal hallway. And Frank. Frank's our super. He says... I got in ten minutes ago. Rule number three. That's not him. My phone is buzzing. I don't look. He grabs my sleeve. And I pull away. The doors close on him, screaming my name. And the elevator lifts. [whispering] One hundred thirty pounds. [crying] It got off. I followed the rules, and it got off!"),
([33, 34, 35, 36, 37], "[scared, trembling, slowly] Then I look at my phone. Sixty-one missed calls. Mom. Mom. Mom. But there's no signal in here. So where did I get them? Frank's floor... It was real. Frank was real. And I stayed in here, because a note told me to. [whispering] That thing wrote the rules. So it could get out... Instead of me. [panicked] And then the elevator drops. Fifty-one. Twenty-six. Twelve. My keys float up in front of my face. Seven."),
([38, 39, 40, 41, 43, 44, 45, 46], "[scared, trembling, slowly] The doors open. My hallway. My doormat. My door. I almost stay inside. But that's what it wanted. So I run. I lock the door. My couch. My plants. My coffee's still warm. [crying] I'm home. I'm home! [sighs] Mom left a voicemail. I hit play. [whispering] I look at the couch. [scared] Rule number four. It was in different handwriting. Somebody was trying to warn me. Outside my window, the whole city is sinking... It's not sinking. I'm going up. [whispering] And over my front door, a little number lights up... Eight."),
]
def plain(t): return norm(re.sub(r"\[[^\]]*\]", " ", t).replace("...", " ").replace("-", " ")).split()
want = lambda i: [q for _, u in units(C[i][1]) for w in u for q in w.replace("-", " ").split()]
for p, t in PARTS: a, b = [x for i in p for x in want(i)], plain(t); assert a == b, [(x, y) for x, y in zip(a, b) if x != y][:4]
if __name__ == "__main__":
    a = sys.argv[1:]; mode, d = a[0], pathlib.Path(a[1]); d.mkdir(parents=True, exist_ok=True)
    if mode == "speak":
        import gemini_tts as G; from concurrent.futures import ThreadPoolExecutor
        def one(k):
            for n in range(3):
                try: G.speak(PARTS[k][1], VOICE, MODEL, "", d / f"part{k}.wav"); return k, "ok"
                except KeyError: continue   # an answer without sound happens now and then
                except SystemExit as e: return k, str(e)[:300]
            return k, "no sound"
        with ThreadPoolExecutor(2) as x: print(*x.map(one, [int(q) for q in a[2:]] or range(len(PARTS))), sep="\n")
    if mode == "cut":
        import numpy as np, soundfile as sf; from faster_whisper import WhisperModel; wm = WhisperModel("medium.en", compute_type="int8"); O = pathlib.Path(a[2]); O.mkdir(parents=True, exist_ok=True)
        NUM = {"7": "seven", "8": "eight", "130": "one hundred thirty", "1": "one", "2": "two", "3": "three", "4": "four", "12": "twelve", "26": "twenty six", "51": "fifty one", "88": "eighty eight", "260": "two hundred sixty", "10": "ten", "61": "sixty one"}
        for k, (p, t) in enumerate(PARTS):
            f = d / f"part{k}.wav"
            if not f.exists(): continue
            x, sr = sf.read(f, dtype="float32"); H = []
            for s in wm.transcribe(str(f), beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0]:
                for w in s.words:
                    q = norm(w.word).replace("-", " ").strip(); q = NUM.get(q, q).split()
                    for j, y in enumerate(q): e = (w.end - w.start) / len(q); H.append((y, w.start + j * e, w.start + (j + 1) * e))
            full = [(i, u, q) for i in p for u, (_, ws) in enumerate(units(C[i][1])) for w in ws for q in w.replace("-", " ").split()]; W = [q for *_, q in full]; mt = difflib.SequenceMatcher(None, W, [h[0] for h in H], autojunk=False); T = [None] * len(W)
            for m in mt.get_matching_blocks():
                for j in range(m.size): T[m.a + j] = H[m.b + j][1:]
            print(f"part{k} {len(x) / sr:.1f}s ratio {mt.ratio():.3f} missing {[W[i] for i, q in enumerate(T) if q is None]} | {' '.join(h[0] for h in H)}", flush=True)
            hit = {m.b + j for m in mt.get_matching_blocks() for j in range(m.size)}; j = 0
            while j < len(H):   # two or more words that are not in the script = a direction read aloud: silence it
                e = j
                while e < len(H) and e not in hit: e += 1
                if e - j >= 3: l, r = int((H[j][1] - .10) * sr), int((H[e][1] - .06 if e < len(H) else H[e - 1][2] + .2) * sr); x = np.concatenate([x[:l] * 1., np.zeros(r - l, np.float32), x[r:]]); print("   silenced:", " ".join(h[0] for h in H[j:e]), f"{l / sr:.2f}-{r / sr:.2f}", flush=True)
                j = max(e, j + 1)
            for j, q in enumerate(T):
                if q is None: b = next((T[z][1] for z in range(j - 1, -1, -1) if T[z]), 0.); e = next((T[z][0] for z in range(j + 1, len(T)) if T[z]), len(x) / sr); T[j] = (b, max(b + .05, min(e, b + .4)))
            lev = np.convolve(np.abs(x), np.ones(sr // 40) / (sr // 40), "same"); cut = [0]
            for a_, b_ in zip(p, p[1:]): e = max(T[j][1] for j, q in enumerate(full) if q[0] == a_); s = min(T[j][0] for j, q in enumerate(full) if q[0] == b_); l, r = int((e - .05) * sr), max(int((e - .05) * sr) + 2, int((s + .03) * sr)); z = lev[l:r]; cut.append(l + int(np.flatnonzero(z <= z.min() * 1.3 + 1e-4)[0]))
            cut.append(len(x))
            for n, i in enumerate(p):
                o = cut[n] / sr; U = units(C[i][1]); ws = []
                for u, (sh, _) in enumerate(U): tt = [T[j] for j, q in enumerate(full) if q[0] == i and q[1] == u]; ws.append(dict(word=sh, start=round(max(0, tt[0][0] - o), 3), end=round(tt[-1][1] - o, 3)))
                sf.write(O / f"{i:02d}.wav", x[cut[n]:cut[n + 1]], sr); json.dump(dict(who="M", ratio=mt.ratio(), words=ws), open(O / f"{i:02d}.json", "w"))
