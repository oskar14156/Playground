import { makeCues, Word } from "../../lib/timing";
import raw from "../../../public/air-bubble/words.json";

export const words = raw as Word[];
export const FPS = 30;
const cue = makeCues(words, FPS);
const A = cue.at;

/** Every cut and every on-screen event hangs on a spoken word. */
export const c = {
  // HOOK
  searching: A("searching"),
  bodies: A("bodies"),
  oneOf: A("one of them"),
  grabs: A("grabs"),
  handEnd: cue.end("hand"),
  // SETUP
  h60: A("60 hours earlier"),
  t430: A("it's 4:30"),
  shipsCook: A("the ship's cook"),
  toilet: A("toilet"),
  thenWave: A("Then a huge"),
  wave: A("wave"),
  hits: A("hits"),
  flips: A("flips"),
  over: A("over"),
  sinks: A("It sinks"),
  m30: A("30 meters"),
  lands: A("lands"),
  seabed: A("seabed"),
  p12: A("12 people"),
  p11: A("11 of them"),
  die: A("die"),
  // REHOOK
  butCook: A("But the cook"),
  swept: A("swept"),
  cabin: A("tiny cabin"),
  lastBubble: A("one last bubble"),
  air1: A("air"),
  pitch: A("It's pitch"),
  black: A("black"),
  crayfish: A("Crayfish"),
  allHeHas: A("And all he has"),
  coke: A("one bottle"),
  // STAKES
  person: A("A person needs"),
  ten: A("10 cubic"),
  aDay: A("a day"),
  hisBubble: A("His bubble"),
  six: A("6"),
  soDead: A("So he should"),
  dead: A("dead"),
  h14: A("14 hours"),
  // TURN
  butOcean: A("But the ocean"),
  kill: A("kill him"),
  keeping: A("keeping him"),
  alive: A("alive"),
  d30: A("30 meters down"),
  squeezes: A("squeezes"),
  four: A("4 times"),
  into: A("into the bubble"),
  turns: A("That turns"),
  h58: A("58"),
  poison: A("And the poison"),
  breath: A("breath"),
  seawater: A("The seawater"),
  soaks: A("soaks"),
  // RESCUE
  day3: A("Then on day"),
  hears: A("hears"),
  hammering: A("hammering"),
  first: A("The first diver"),
  past: A("past him"),
  second: A("So when the second"),
  reaches: A("reaches"),
  dark: A("dark"),
  thinks: A("The diver thinks"),
  corpse: A("corpse"),
  until: A("Until it squeezes"),
  back: A("back"),
  // TWIST
  cantGo: A("But he still"),
  up1: A("up", 2),
  after60: A("After 60 hours"),
  blood: A("his blood"),
  nitrogen: A("nitrogen"),
  swim: A("Swim straight"),
  fizzes: A("fizzes"),
  thatBottle: A("that bottle"),
  soLock: A("So they lock"),
  chamber: A("pressure chamber"),
  days: A("days"),
  // OUTRO
  swore: A("He swore"),
  never: A("never"),
  sea: A("the sea"),
  years2: A("2 years later"),
  became: A("he became"),
} as const;
export const VOICE_END = cue.voiceEnd;
/** the last word flows straight into the first one: 6 frames of air, then frame 0 */
export const DURATION = VOICE_END + 8;
