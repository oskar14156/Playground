"""under-the-bed: cuts all shots to the voice, burns the captions, mixes the sound and checks the film. Runs on a cloud runner.
usage: pov_film.py <frames root> <out dir> <fps>      sound only (quick, for listening): pov_film.py - <out dir> <fps>"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
IN, OUT, FPS = sys.argv[1], sys.argv[2], int(sys.argv[3]); os.makedirs(OUT, exist_ok=True); W = "/tmp/film"; os.makedirs(W, exist_ok=True)
run = lambda *a: subprocess.run(a, check=True); rep = open(f"{OUT}/film.txt", "w")
def say(*a): print(*a, flush=True); print(*a, file=rep, flush=True)
DUR = {k: float(v) for k, v in re.findall(r"(\w+)=([\d.]+)", re.search(r"^DUR = dict\((.*)\)$", open("blender/under_the_bed.py").read(), re.M).group(1))}
T, t = {}, 0.
for k, d in DUR.items(): T[k] = t; t = round(t + d, 3)
END = t; TAIL = 1.0; LEN = END + TAIL; WORDS = json.load(open("public/under-the-bed/words.json"))

# ---------- sound ----------
S = "public/sfx/real/src/"; SR = 48000; N = int(LEN * SR); mix = np.zeros((N, 2), np.float32)
def load(f, flt="anull", ss=0, dur=None):
    a = ["ffmpeg", "-v", "error", "-ss", str(ss)] + (["-t", str(dur)] if dur else []) + ["-i", S + f if not f.startswith("public") else f, "-af", f"aformat=sample_rates={SR}:channel_layouts=stereo,{flt}", "-ar", str(SR), "-ac", "2", "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(a, check=True, capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
def norm(x, peak): return x * (10 ** (peak / 20) / max(1e-6, np.abs(x).max()))
def nrms(x, r): return x * (10 ** (r / 20) / max(1e-6, np.sqrt((x ** 2).mean())))
def fade(x, a, b):
    a, b = min(int(a * SR), len(x)), min(int(b * SR), len(x))
    if a: x[:a] *= np.linspace(0, 1, a)[:, None] ** 1.5
    if b: x[-b:] *= np.linspace(1, 0, b)[:, None] ** 1.5
    return x
def put(x, at, pan=0.):
    i = int(at * SR); x = x[max(0, -i):][:max(0, N - max(0, i))]; i = max(0, i)
    if len(x): mix[i:i + len(x)] += x * np.array([min(1, 1 - pan), min(1, 1 + pan)], np.float32)
def hit(f, at, peak, flt="anull", pan=0., a=.002, b=.03, **k): put(fade(norm(load(f, flt, **k), peak), a, b), at, pan)
def bed(f, t0, t1, rms, flt="anull", a=.05, b=.05, x=.5):
    """Loop a recording with crossfades."""
    s = nrms(load(f, flt), rms); L = int((t1 - t0) * SR); c = int(min(x, len(s) / SR / 3) * SR); o = np.zeros((L + len(s), 2), np.float32); i = 0; s = s.copy(); r = np.sqrt(np.linspace(0, 1, c))[:, None]; e = s.copy(); e[:c] *= r; e[-c:] *= r[::-1]
    while i < L: o[i:i + len(e)] += e; i += len(e) - c
    if c: o[:c] = s[:c]
    put(fade(o[:L], a, b), t0)
WET = "aecho=0.8:0.55:18|37|61:0.32|0.22|0.14"; TIRED = "volume=20dB,afftdn=nr=24:nf=-38"; AMB = "sfx_100_v2/sfx100v2_loop_ambient_01.ogg"
def his(at, inn, out, p, soft=0):   # slow, heavy breath of a big man: a tired breath, two semitones... lower and longer
    v = f"{TIRED},asetrate=48000*0.72,aresample=48000,highpass=f=85,lowpass=f=1800"
    hit("breath_tired.wav", at, p - soft, f"{v},atempo={max(.5, 1.5 / inn):.2f}", ss=1.2, dur=1.1, a=.35, b=.5); hit("breath_tired.wav", at + inn + .12, p + 1.5, f"{v},atempo={max(.5, 1.5 / out):.2f}", ss=0, dur=1.1, a=.3, b=.8)
def her(at, p, fast=1.3, inn=True): hit("breath_tired.wav", at, p, f"{TIRED},highpass=f=230,atempo={fast}", ss=1.2 if inn else 0, dur=.8, a=.05, b=.15)
def heart(t0, t1, p, bpm=1.): bed("heart_slow.wav", t0, t1, p, f"lowpass=f=130,atempo={bpm}", 1.2, .6, .02)
def step(at, p, i, wood=True): hit(f"kdd_DifferentSteps_0/wood0{i % 3 + 1}.ogg" if wood else f"kdd_DifferentSteps_0/leaves0{i % 2 + 1}.ogg", at, p, "lowpass=f=900" if wood else "highpass=f=250", pan=.12 * (-1) ** i)

vo = load("public/under-the-bed/vo.wav", "highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,equalizer=f=3200:t=q:w=1.2:g=1.5"); vo = nrms(vo, -21)
# rooms
bed(AMB, 0, T["window"], -44, "lowpass=f=300", .3, .3); bed(AMB, T["door"], END, -42, "lowpass=f=260", .05, .02); bed("sfx_100_v2/sfx100v2_loop_highway.ogg", T["window"] + .3, T["door"], -43, "lowpass=f=650", .8, .05); bed("oga_water/crickets.mp3", T["window"] + .3, T["door"], -47, "anull", .8, .05)
bed("shop/01 - LEGIT Audio - TheShopCollection_convenience_store_drinks_fridge_drone.mp3", T["boxes"], T["mail"], -45, "lowpass=f=700", .4, .4)
# 1 the man
his(-.25, 1.4, 1.9, -20); heart(.0, T["boxes"], -33); her(2.9, -24, 1.4)
# 2 boxes, front door, hall
hit("MoreSounds/Cloth/Cloth_02.wav", T["boxes"] + .5, -26); hit("100-CC0-wood-metal-SFX/keys_03.ogg", T["front"] - .15, -20, WET); hit("MoreSounds/Paper & Stationery/Stationery_05.wav", T["front"] + .1, -20, dur=1.1); hit("creaky_door_hinge.wav", T["front"], -27, "highpass=f=200", dur=.8, b=.3); hit("door_close_-_starninjas/door.4.ogg", T["front"] + .86, -8, WET)
for i in range(3): step(T["mail"] + .08 + .55 * i, -13, i)
hit("MoreSounds/Paper & Stationery/Stationery_05.wav", T["mail"] + .2, -26, dur=.9)
# 3 the phone slips
q = T["sit"]; hit("MoreSounds/Cloth/Cloth_02.wav", q, -17, "lowpass=f=2500", b=.3); hit("100-CC0-wood-metal-SFX/wood_hit_03.ogg", q + 2.20, -7, "highpass=f=120"); hit("100-CC0-wood-metal-SFX/wood_hit_05.ogg", q + 2.42, -14, "highpass=f=200"); bed("oga_loops/rolling.ogg", q + 2.46, q + 3.30, -31, "highpass=f=300,lowpass=f=3500", .03, .5, .1)
# 4 down on the floor, the touch, the back
q = T["hook"]; hit("MoreSounds/Cloth/Cloth_02.wav", q + .05, -15, "lowpass=f=3000", b=.4); her(q + .5, -25, 1.2); hit("kdd_DifferentSteps_0/wood03.ogg", q + 1.96, -20, "highpass=f=300"); bed("low-rumbling-176033.mp3", q + 2.5, T["close"] + 4.5, -31, "lowpass=f=160", 2.2, 2.5); her(q + 4.98, -15, 1.5); heart(q + 2.7, T["pick"] + 1, -29, 1.1)
# 5 he breathes (in time with the picture: 3.9 s)
q = T["close"]; his(q, 1.5, 2.2, -19); his(q + 3.9, 1.5, 2.2, -10, 5)
# 6 pick up, talk
q = T["pick"]; his(q + 1.3, 1.5, 2.2, -19); hit("MoreSounds/Cloth/Cloth_02.wav", q + 2.2, -21, "lowpass=f=2500", b=.4); bed("oga_loops/rolling.ogg", q + 2.0, q + 2.9, -38, "highpass=f=400,lowpass=f=3000", .1, .4, .1); heart(q + .8, T["lock"], -32, 1.2); his(T["talk"] + 1.4, 1.5, 2.2, -25); hit("MoreSounds/Phone/Phone2.wav", T["talk"] + 3.75, -24)
# 7 walk, lock, water
for i in range(5): step(T["walk"] + .15 + .58 * i, -14 - i * .3, i)
q = T["lock"]; hit("DoorLockSounds/DoorLockSounds/UnlockDoor.wav", q + .52, -9, WET); her(q + 1.1, -22, 1.2, False); q = T["shower"]; hit("100-CC0-wood-metal-SFX/metal_spring_01.ogg", q + .02, -24, WET + ",lowpass=f=4000", dur=.3)
def shower(t0, t1, r, lp, a, b, ss=0):
    bed("oga_water/rain1.wav", t0, t1, r, f"atrim=start={ss},asetpts=PTS-STARTPTS,highpass=f=140,lowpass=f={lp}," + WET, a, b, 1.); bed("oga_splash/loop_water_02.ogg", t0, t1, r - 6, f"lowpass=f={lp}", a, b, .8)
shower(q + .22, T["bath"] + .06, -23, 14000, .30, .06); shower(T["bath"], T["window"] + .1, -31, 9000, .05, .1, 3); shower(T["window"], T["escape"] + .5, -33, 2600, .1, .5, 6); shower(T["escape"], T["police"], -47, 1100, .3, .6, 9); shower(T["street"] + 4.2, T["police"], -40, 1500, .5, .3, 5)
q = T["bath"]; heart(q, T["window"], -27, 1.35); hit("100-CC0-wood-metal-SFX/wood_squeak_01.ogg", q + 2.72, -9, "asetrate=48000*0.62,aresample=48000,lowpass=f=2600," + WET, pan=.35); step(q + 2.92, -13, 0); hit("100-CC0-wood-metal-SFX/wood_squeak_02.ogg", q + 3.30, -8, "asetrate=48000*0.55,aresample=48000,lowpass=f=2300," + WET, pan=.1); step(q + 3.48, -11, 1); hit("sfx_100_v2/sfx100v2_switch_01.ogg", q + 3.94, -10, "lowpass=f=5000," + WET); bed("low-rumbling-176033.mp3", q + 2.6, T["window"], -28, "lowpass=f=150", 1.4, .05); her(q + 4.05, -16, 1.6)
# 8 out
q = T["window"]; hit("100-CC0-wood-metal-SFX/wood_hit_07.ogg", q + .30, -20, "lowpass=f=1500"); hit("MoreSounds/Cloth/Cloth_02.wav", q + .3, -15, b=.3); her(q + .8, -20, 1.6); q = T["escape"]
for i in range(6): step(q + .05 + .40 * i, -15, i, False)
for i in range(3): her(q + .3 + .8 * i, -19 - i, 1.7, i % 2 == 0)
q = T["street"]
for i in range(4): her(q + .3 + 1.35 * i, -23 - 1.5 * i, 1.4 - .1 * i, i % 2 == 0)
bed("low-rumbling-176033.mp3", q + 2.8, T["police"], -33, "lowpass=f=150", 1.5, .4); heart(q + 3.2, T["police"], -33, 1.1)
# 9 blue light
q = T["police"]
for i in range(7): hit("kdd_DifferentSteps_0/gravel.ogg" if i % 2 else "kdd_DifferentSteps_0/stone01.ogg", q + .1 + .37 * i, -21, "lowpass=f=3000", pan=.2 * (-1) ** i)
hit("door_close_-_starninjas/door.2.ogg", q + .05, -22, "lowpass=f=1200")
q = T["officer"]
for i in range(4): hit("kdd_DifferentSteps_0/stone01.ogg", q + .1 + .52 * i, -15 + i, "lowpass=f=3500")
hit("MoreSounds/Cloth/Cloth_02.wav", q + 1.9, -26, b=.3); bed("low-rumbling-176033.mp3", q + 3.4, T["door"], -33, "lowpass=f=150", 2., .02)
# 10 his side of the door; the water stops
q = T["door"]; shower(q, END - .06, -31, 1900, .03, .05, 12); his(q + .2, 1.5, 2.1, -13); his(q + 4.0, 1.4, 1.6, -14); hit("MoreSounds/Cloth/Cloth_02.wav", q + 1.7, -28, "lowpass=f=2200", b=.4); hit("sfx_100_v2/sfx100v2_metal_03.ogg", q + 2.75, -27, "highpass=f=1500", dur=.4, b=.3); bed("low-rumbling-176033.mp3", q + 1.5, END - .03, -26, "lowpass=f=150", 3., .03); hit("DoorLockSounds/DoorLockSounds/DoorLock.wav", END - .08, -20, "lowpass=f=1500"); hit("atmo.mp3", END + .32, -24, "lowpass=f=5000," + WET, dur=.6, b=.3)
# duck the effects a little under the voice
env = np.abs(vo).max(1); k = SR // 100; e = np.repeat(np.array([env[i:i + k].max() if i < len(env) else 0 for i in range(0, N, k)]), k)[:N]; g = (e > .02).astype(np.float32); ker = np.ones(SR // 4) / (SR // 4); n2 = 1
while n2 < N + len(ker): n2 *= 2
g = np.fft.irfft(np.fft.rfft(g, n2) * np.fft.rfft(ker, n2), n2)[len(ker) // 2:][:N]; mix *= (1 - .50 * np.clip(g, 0, 1))[:, None]; sfx = mix.copy(); L = min(N, len(vo)); mix[:L] += vo[:L]
def wav(x, p):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", p], input=x.astype(np.float32).tobytes(), check=True)
wav(mix, f"{W}/raw.wav"); wav(sfx, f"{W}/sfx.wav")
m = json.loads(re.findall(r"\{[^{}]*\}", subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{W}/raw.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=14:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr)[-1])
gain = -14 - float(m["input_i"]); run("ffmpeg", "-v", "error", "-y", "-i", f"{W}/raw.wav", "-af", f"volume={gain:.2f}dB,alimiter=limit=0.80:attack=3:release=60:level=disabled", "-ar", "48000", "-c:a", "pcm_s16le", f"{W}/mix.wav"); run("ffmpeg", "-v", "error", "-y", "-i", f"{W}/mix.wav", "-c:a", "aac", "-b:a", "192k", f"{OUT}/mix.m4a")
l = subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{W}/mix.wav", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; say("sound:", " ".join(re.findall(r"(?:I|LRA|Peak):\s+[-\d.]+ \w+", l)[-3:]), f"gain {gain:.1f} dB")
bad = []   # words that the effects cover, measured where speech is understood (300-5000 Hz)
def speech(x): F = np.fft.rfft(x.mean(1)); f = np.fft.rfftfreq(len(x), 1 / SR); F[(f < 300) | (f > 5000)] = 0; return np.fft.irfft(F, len(x))
for w in WORDS:
    a, b = int(w["start"] * SR), int(w["end"] * SR); v, s = np.sqrt((speech(vo[a:b]) ** 2).mean() + 1e-12), np.sqrt((speech(sfx[a:b]) ** 2).mean() + 1e-12); d = 20 * np.log10(v / s)
    if d < 6: bad.append(f'{w["word"]}@{w["start"]:.1f}({d:.0f} dB)')
say("words less than 6 dB above the effects:", " ".join(bad) or "none")
if IN == "-": sys.exit()

# ---------- picture ----------
G = "rgbashift=rh=-1:bh=1,vignette=PI/6,noise=c0s=6:c0f=t"
def clip(k):
    n = round((T[k] + DUR[k]) * FPS) - round(T[k] * FPS); have = len([f for f in os.listdir(f"{IN}/{k}") if f.endswith(".png")]) if os.path.isdir(f"{IN}/{k}") else 0
    if have < n: say(f"MISSING {k}: {have} of {n} frames")
    src = ["-framerate", str(FPS), "-i", f"{IN}/{k}/%04d.png"] if have >= n else ["-f", "lavfi", "-i", f"color=c=0x202020:s=540x960:r={FPS}"]
    run("ffmpeg", "-v", "error", "-y", *src, "-frames:v", str(n), "-vf", f"scale=1080:1920:flags=lanczos,{G},format=yuv420p", "-c:v", "libx264", "-crf", "12", "-preset", "fast", f"{W}/{k}.mp4"); return n
with ThreadPoolExecutor(4) as ex: ns = list(ex.map(clip, DUR))
run("ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=black:s=1080x1920:r={FPS}", "-frames:v", str(round(TAIL * FPS)), "-vf", "format=yuv420p", "-c:v", "libx264", "-crf", "12", "-preset", "fast", f"{W}/tail.mp4")
open(f"{W}/l.txt", "w").write("".join(f"file '{W}/{k}.mp4'\n" for k in [*DUR, "tail"])); run("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"{W}/l.txt", "-c", "copy", f"{W}/cut.mp4")
ch, cur = [], []   # captions: short groups, never across a sentence end or a pause
for i, w in enumerate(WORDS):
    cur.append(w); nx = WORDS[i + 1] if i + 1 < len(WORDS) else None; s = " ".join(x["word"] for x in cur)
    if not nx or re.search(r"[.,:!?]$", w["word"]) or nx["start"] - w["end"] > .28 or len(cur) >= 3 or len(s + nx["word"]) > 17: ch.append(cur); cur = []
tc = lambda x: f"{int(x // 3600)}:{int(x // 60) % 60:02d}:{x % 60:05.2f}"
A = ["[Script Info]", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 2", "ScaledBorderAndShadow: yes", "[V4+ Styles]", "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
     "Style: C,Montserrat ExtraBold,78,&H00F4F6F8,&H00F4F6F8,&H00101010,&H90000000,0,0,0,0,100,100,0,0,1,5,3,2,90,90,440,1", "Style: L,Montserrat Medium,34,&H30FFFFFF,&H30FFFFFF,&H60000000,&H90000000,0,0,0,0,100,100,0.5,0,1,2,1,8,60,60,210,1", "[Events]", "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text", f"Dialogue: 0,{tc(0)},{tc(3.3)},L,,0,0,0,,{{\\fad(0,300)}}Inspired by a story on r/AskReddit"]
for i, c in enumerate(ch):
    a = c[0]["start"] - .04; b = min(c[-1]["end"] + .22, ch[i + 1][0]["start"] - .04 if i + 1 < len(ch) else 1e9); A.append(f"Dialogue: 1,{tc(max(0, a))},{tc(b)},C,,0,0,0,,{{\\fscx94\\fscy94\\t(0,70,\\fscx100\\fscy100)}}" + re.sub(r"[.,:]$", "", " ".join(x["word"] for x in c)))
open(f"{W}/c.ass", "w").write("\n".join(A) + "\n"); name = f"{OUT}/under-the-bed.mp4"
run("ffmpeg", "-v", "error", "-y", "-i", f"{W}/cut.mp4", "-i", f"{W}/mix.wav", "-vf", f"ass={W}/c.ass", "-c:v", "libx264", "-crf", "17" if FPS >= 24 else "22", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", name)

# ---------- checks ----------
y = subprocess.run(["ffprobe", "-v", "error", "-f", "lavfi", "-i", f"movie={W}/cut.mp4,scale=270:-1,signalstats", "-show_entries", "frame_tags=lavfi.signalstats.YAVG,lavfi.signalstats.YDIF", "-of", "csv=p=0"], capture_output=True, text=True).stdout.split(); Y = [tuple(map(float, r.split(",")[:2])) for r in y]
cuts = {round(v * FPS) for v in T.values()} | {round(END * FPS)}; say(f"{len(Y)} frames, {len(Y) / FPS:.2f} s; dark frames before the end:", [i for i, r in enumerate(Y[:round(END * FPS)]) if r[0] < 19][:20] or "none"); say("jumps that are not cuts:", [(i, round(r[1])) for i, r in enumerate(Y) if r[1] > 9 and i not in cuts] or "none")
for k in DUR: i, j = round(T[k] * FPS), round((T[k] + DUR[k]) * FPS); say(f"{k:8s} {T[k]:6.2f}  brightness {np.mean([r[0] for r in Y[i:j]]):.0f}")
def sheet(a):
    i, st = a; run("ffmpeg", "-v", "error", "-y", "-ss", str(st), "-t", "12.5", "-i", name, "-vf", "fps=2,scale=216:-1,tile=9x3:padding=3", "-frames:v", "1", "-q:v", "3", f"{OUT}/film_{i}.jpg")
with ThreadPoolExecutor(4) as ex: list(ex.map(sheet, enumerate(np.arange(0, LEN, 12.5))))
