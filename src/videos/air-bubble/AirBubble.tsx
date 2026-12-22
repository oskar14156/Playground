import React, { Suspense, useLayoutEffect } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, delayRender, continueRender } from "remotion";
import { usePbr } from "../../lib/three/pbr";
import { useGltf } from "../../lib/three/gltf";
import { FilmLook } from "../../lib/Backdrop";
import { Captions } from "../../lib/Captions";
import { LoopBridge } from "../../lib/Loop";
import { MusicBed, Sfx as SfxRaw } from "../../lib/Sound";
import { palettes } from "../../lib/theme";
import { GlitchCut } from "../../lib/ViewMode";
import { c, DURATION, words } from "./cues";
import { Set, SetBubble, SetCoke, SetCrayfish, SetDark, SetFlip, SetGhost, SetHook, SetNight, SetSink, SetSwept, SetToilet, SetWave } from "./setsA";
import { SetBlood, SetBreath, SetClock, SetDead, SetFizz, SetMath, SetOcean, SetSqueeze } from "./setsB";
import { SetChamber, SetCorpse, SetDeck, SetHear, SetLand, SetMiss, SetReach, SetUp } from "./setsC";

export { DURATION };
export const SETS: { from: number; C: Set }[] = [
  { from: 0, C: SetHook },
  { from: c.h60 - 3, C: SetNight },
  { from: c.shipsCook, C: SetToilet },
  { from: c.thenWave, C: SetWave },
  { from: c.hits + 6, C: SetFlip },
  { from: c.sinks - 2, C: SetSink },
  { from: c.p12 - 2, C: SetGhost },
  { from: c.butCook - 2, C: SetSwept },
  { from: c.lastBubble - 8, C: SetBubble },
  { from: c.pitch - 2, C: SetDark },
  { from: c.crayfish - 2, C: SetCrayfish },
  { from: c.allHeHas - 2, C: SetCoke },
  { from: c.person - 3, C: SetMath },
  { from: c.soDead - 2, C: SetDead },
  { from: c.butOcean - 2, C: SetOcean },
  { from: c.d30 - 2, C: SetSqueeze },
  { from: c.turns - 2, C: SetClock },
  { from: c.poison - 2, C: SetBreath },
  { from: c.day3 - 2, C: SetHear },
  { from: c.first - 2, C: SetMiss },
  { from: c.second - 2, C: SetReach },
  { from: c.thinks - 2, C: SetCorpse },
  { from: c.cantGo - 3, C: SetUp },
  { from: c.after60 - 2, C: SetBlood },
  { from: c.swim - 2, C: SetFizz },
  { from: c.soLock - 2, C: SetChamber },
  { from: c.swore - 2, C: SetLand },
  { from: c.years2 - 2, C: SetDeck },
];
export const World: React.FC = () => {
  const f = useCurrentFrame();
  const S = SETS.filter((s) => s.from <= f).pop()!.C;
  return <S f={f} />;
};

const SQ = c.until + 8;
/** Master gain of the whole mix: brings it to -14 LUFS without clipping. */
const MASTER = 0.8;
const Sfx: typeof SfxRaw = (p) => <SfxRaw {...p} volume={(p.volume ?? 1) * MASTER} />;
export const Sound: React.FC = () => (
  <>
    <Audio src={staticFile("air-bubble/vo.mp3")} volume={1.25 * MASTER} />
    <MusicBed
      name="dark"
      words={words}
      volume={0.26 * MASTER}
      cuts={[
        [c.oneOf - 6, c.grabs],
        [c.black, c.crayfish],
        [c.day3, c.first],
        [c.corpse - 4, SQ],
      ]}
    />
    {/* hook */}
    <Sfx at={0} name="bubbles" volume={0.3} />
    <Sfx at={2} name="hum" volume={0.22} />
    <Sfx at={c.oneOf - 6} name="creak" volume={0.26} />
    <Sfx at={c.grabs} name="impact" volume={0.62} />
    <Sfx at={c.grabs + 1} name="bubbles" volume={0.38} />
    <Sfx at={c.handEnd - 6} name="bass808" volume={0.42} />
    {/* storm */}
    <Sfx at={c.h60 - 3} name="whoosh_fast" volume={0.44} />
    <Sfx at={c.h60 + 15} name="rumble" volume={0.44} />
    <Sfx at={c.t430} name="tick" volume={0.42} />
    <Sfx at={c.shipsCook} name="creak" volume={0.4} />
    <Sfx at={c.toilet + 1} name="pop" volume={0.3} />
    <Sfx at={c.thenWave - 4} name="riser" volume={0.4} />
    <Sfx at={c.wave} name="rumble" volume={0.5} />
    <Sfx at={c.hits + 4} name="boom" volume={0.5} />
    <Sfx at={c.hits + 6} name="splash" volume={0.48} />
    <Sfx at={c.flips} name="creak" volume={0.38} />
    <Sfx at={c.over} name="splash" volume={0.34} />
    <Sfx at={c.sinks} name="bubbles" volume={0.34} />
    <Sfx at={c.m30} name="hum" volume={0.36} />
    <Sfx at={c.seabed + 4} name="thud" volume={0.7} />
    <Sfx at={c.seabed + 5} name="clang" volume={0.34} />
    <Sfx at={c.p12} name="ping" volume={0.24} />
    {[0, 2, 4, 6, 8, 10].map((i) => (
      <Sfx key={i} at={Math.round(c.p11 + i * 1.7)} name="tick" volume={0.36} />
    ))}
    <Sfx at={c.die + 2} name="bass808" volume={0.44} />
    {/* bubble */}
    <Sfx at={c.butCook} name="splash" volume={0.5} />
    <Sfx at={c.swept} name="whoosh" volume={0.42} />
    <Sfx at={c.cabin + 4} name="bubbles" volume={0.42} />
    <Sfx at={c.lastBubble - 8} name="swell" volume={0.36} />
    <Sfx at={c.lastBubble + 4} name="ping" volume={0.24} />
    <Sfx at={c.pitch + 5} name="tick" volume={0.45} />
    <Sfx at={c.black - 1} name="shutter" volume={0.45} />
    <Sfx at={c.crayfish - 2} name="glitch" volume={0.36} />
    <Sfx at={c.crayfish + 6} name="scratch" volume={0.32} />
    <Sfx at={c.crayfish + 24} name="scratch" volume={0.16} />
    <Sfx at={c.coke} name="ding" volume={0.34} />
    {/* maths */}
    {[0, 2, 4, 6, 8].map((i) => (
      <Sfx key={`p${i}`} at={Math.round(c.person + 5 + i * 2.6)} name="pop" volume={0.3} />
    ))}
    <Sfx at={c.hisBubble} name="whoosh_fast" volume={0.34} />
    <Sfx at={c.six - 2} name="glitch" volume={0.32} />
    <Sfx at={c.soDead} name="hum" volume={0.4} />
    <Sfx at={c.h14 + 4} name="stamp" volume={0.5} />
    {/* the sea */}
    <Sfx at={c.butOcean} name="rumble" volume={0.18} />
    <Sfx at={c.keeping - 8} name="swell" volume={0.3} />
    <Sfx at={c.alive} name="chime" volume={0.36} />
    <Sfx at={c.d30} name="whoosh" volume={0.36} />
    <Sfx at={c.squeezes} name="creak" volume={0.44} />
    <Sfx at={c.into + 2} name="stamp" volume={0.42} />
    <Sfx at={c.turns + 8} name="dialup" volume={0.09} />
    <Sfx at={c.h58 + 9} name="ding" volume={0.2} />
    <Sfx at={c.poison} name="hum" volume={0.34} />
    <Sfx at={c.breath} name="whoosh" volume={0.26} />
    <Sfx at={c.soaks} name="bubbles" volume={0.4} />
    {/* rescue */}
    <Sfx at={c.day3} name="bass808" volume={0.4} />
    {[0, 9, 18].map((d, i) => (
      <Sfx key={`h${d}`} at={c.hammering + d} name="clang" volume={0.6 - i * 0.08} />
    ))}
    <Sfx at={c.first} name="bubbles" volume={0.3} />
    <Sfx at={c.past} name="whoosh" volume={0.26} />
    <Sfx at={c.second} name="riser" volume={0.3} />
    <Sfx at={c.reaches + 6} name="splash" volume={0.32} />
    <Sfx at={c.thinks - 2} name="glitch" volume={0.32} />
    <Sfx at={c.corpse - 4} name="beep" volume={0.28} />
    <Sfx at={SQ} name="impact" volume={0.62} />
    <Sfx at={SQ + 1} name="bubbles" volume={0.34} />
    <Sfx at={c.back} name="chime" volume={0.4} />
    {/* twist */}
    <Sfx at={c.up1 - 6} name="stamp" volume={0.52} />
    <Sfx at={c.after60} name="hum" volume={0.36} />
    <Sfx at={c.nitrogen} name="ping" volume={0.13} />
    <Sfx at={c.swim} name="whoosh" volume={0.36} />
    <Sfx at={c.fizzes - 2} name="pop" volume={0.4} />
    <Sfx at={c.fizzes} name="bubbles" volume={0.42} />
    <Sfx at={c.soLock} name="clang" volume={0.34} />
    <Sfx at={c.days - 4} name="tick" volume={0.42} />
    <Sfx at={c.swore} name="swell" volume={0.36} />
    <Sfx at={c.sea} name="pop" volume={0.34} />
    <Sfx at={c.years2} name="whoosh" volume={0.36} />
    <Sfx at={c.became - 8} name="clang" volume={0.3} />
    <Sfx at={c.became - 2} name="splash" volume={0.5} />
  </>
);

/** captions sit lower in two shots where the picture needs their place, and leave before the loop closes */
const Subs: React.FC = () => {
  const f = useCurrentFrame();
  const y = f >= c.swim - 2 && f < c.soLock - 2 ? 0.5 : (f >= c.d30 - 2 && f < c.turns - 2) || (f >= c.first - 4 && f < c.second - 2) ? 0.79 : 0.7;
  return (
    <Sequence durationInFrames={DURATION - 9} layout="none">
      <Captions
          words={words}
          palette={palettes.night}
          variant="word"
          y={y}
          highlight={["bodies,", "grabs", "4:30", "toilet.", "wave", "flips", "30", "11", "die.", "bubble", "black.", "Crayfish", "Coke.", "10", "6.", "dead", "14", "alive.", "4", "58.", "poison", "seawater", "3,", "hammering.", "past", "corpse.", "squeezes", "can't", "nitrogen.", "fizzes,", "pressure", "never", "2"]}
        />
    </Sequence>
  );
};

/** While a texture or model is still loading React shows nothing: hold the frame until the picture is there. */
const Hold: React.FC = () => {
  useLayoutEffect(() => {
    const h = delayRender("loading textures and models", { timeoutInMilliseconds: 200000 });
    return () => continueRender(h);
  }, []);
  return null;
};
/** Everything the shots load, requested at the very first frame instead of at the cut. */
const Assets: React.FC = () => {
  usePbr("coast_sand_rocks_02");
  usePbr("brown_mud_rocks_01");
  useGltf("man_b.glb");
  useGltf("man_c.glb");
  useGltf("ual/ual1_ue.glb");
  useGltf("ual/ual2.glb");
  return null;
};
export const AirBubble: React.FC = () => (
  <Suspense fallback={<Hold />}>
    <Assets />
    <Reel />
  </Suspense>
);
const Reel: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <World />
    <LoopBridge frames={13} opening={<World />} />
    <GlitchCut at={c.h60 - 3} color="#ffb15e" />
    <GlitchCut at={c.p12 - 2} color="#4ceeff" />
    <GlitchCut at={c.crayfish - 2} color="#5dfc8d" />
    <GlitchCut at={c.thinks - 2} color="#dff5ff" />
    <GlitchCut at={c.after60 - 2} color="#4ceeff" />
    <FilmLook vignette={0.18} />
    <Subs />
    <Sound />
  </AbsoluteFill>
);
