#!/bin/bash
# Sound for the look test "hook". usage: pov_mix_hook.sh <silent.mp4> <out.mp4>
set -euo pipefail
C=public/sfx/real/src; A="aformat=sample_rates=48000:channel_layouts=stereo"
ffmpeg -v error -y -i "$1" -i $C/breath_tired.wav -i $C/MoreSounds/Cloth/Cloth_02.wav -i $C/sfx_100_v2/sfx100v2_loop_ambient_01.ogg -i $C/heart_slow.wav -i out/voices/under-the-bed/1_nah.mp3 -i $C/kdd_DifferentSteps_0/wood03.ogg -filter_complex "
[1:a]$A,volume=20dB,afftdn=nr=24:nf=-38,volume=-20dB,asplit=4[b1][b2][b3][b4];
[b1]atrim=0:1.3,asetpts=PTS-STARTPTS,highpass=f=180,volume=12dB,afade=t=in:d=0.08,afade=t=out:st=1.0:d=0.3[h1];
[b2]atrim=1.2:1.85,asetpts=PTS-STARTPTS,highpass=f=250,volume=13dB,afade=t=in:d=0.05,atempo=1.35,afade=t=out:st=0.35:d=0.12,adelay=1750:all=1[h2];
[b3]atrim=1.2:2.3,asetpts=PTS-STARTPTS,asetrate=48000*0.74,aresample=48000,atempo=0.8,highpass=f=90,lowpass=f=1900,volume=13dB,afade=t=in:d=0.25,afade=t=out:st=1.3:d=0.5,adelay=2750:all=1[m1];
[b4]atrim=0:1.1,asetpts=PTS-STARTPTS,asetrate=48000*0.70,aresample=48000,atempo=0.8,highpass=f=90,lowpass=f=1700,volume=13dB,afade=t=in:d=0.25,afade=t=out:st=1.3:d=0.5,adelay=4200:all=1[m2];
[2:a]$A,volume=-9dB,afade=t=out:st=1.0:d=0.4[cl];
[6:a]$A,volume=4dB,adelay=1350:all=1[tp];
[3:a]$A,atrim=0:5.5,lowpass=f=260,volume=-8dB[rt];
[4:a]$A,aloop=2:86400,atrim=0:3.2,lowpass=f=140,volume=10dB,afade=t=in:d=0.8,adelay=2300:all=1[hb];
[5:a]$A,atrim=0:2.9,volume=4dB,afade=t=out:st=2.8:d=0.1,adelay=2050:all=1[vo];
[h1][h2][m1][m2][cl][tp][rt][hb][vo]amix=inputs=9:normalize=0:duration=longest,atrim=0:5.5,afade=t=out:st=5.3:d=0.2,loudnorm=I=-16:TP=-1.5:LRA=14,aresample=48000[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -shortest "$2"
