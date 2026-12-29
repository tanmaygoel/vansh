export const SAMPLE_RATE = 16_000;
const FRAME = 320; // 20 ms
const ms = (n: number) => Math.round(n / 20);

const START_AFTER = ms(60);
/** Long enough for an older speaker to look for a name without the sentence being cut in two. */
const PAUSE = ms(1_000);
/** Once a piece is long, a shorter breath is enough, so names reach the tree sooner. */
const LONG = ms(8_000);
const SHORT_PAUSE = ms(260);
/** Sarvam takes at most 30 seconds in one request. */
const MAX = ms(28_000);
const LEAD_IN = ms(300);
const KEEP_AFTER = ms(200);
/** A plain हाँ, जी or बस is only 220 to 260 ms of sound. A knock is shorter. */
const MIN_SPEECH = ms(160);
const QUIETEST_SPEECH = 0.006;
const LOUDEST_ROOM = 0.02;
/**
 * A television or people in the next room are speech too, so silence never comes. But they are quieter than whoever holds the phone.
 * Sound below this share of the speaker's own loudness is the room, and the speaker has stopped.
 */
const ROOM_SHARE = 0.3;
/** How much of the speaker's loudness is remembered from one 20 ms to the next while nobody speaks: half is gone in 5 seconds, so a softer relative can take over. */
const FORGET = 0.5 ** (1 / ms(5_000));

/** A sound is compared with whoever answers only after this long, because a voice starts softly. */
const JUDGE_AFTER = ms(800);
/** Below this share of their loudness it is somebody, or something, further from the phone. */
const FAR_SHARE = 0.35;

const loudness = (f: Float32Array) => Math.sqrt(f.reduce((sum, x) => sum + x * x, 0) / f.length);

/** Cuts a live stream of sound into pieces of speech at natural pauses. */
export class Segmenter {
  private rest = new Float32Array(0);
  private frames: Float32Array[] = [];
  private lead: Float32Array[] = [];
  private floor = 0.004;
  private loud = 0;
  private quiet = 0;
  private spoken = 0;
  /** Sound at the end of the piece that is silence even without comparing it to the speaker. Only this is cut off. */
  private silent = 0;
  /** Loudness over about 100 ms, and the most it has been: how loud the speaker is. */
  private level = 0;
  private voice = 0;
  /** The most this piece has been. */
  private peak = 0;
  /** How loud the person who answers is, once that is known. */
  private answerer = 0;
  speaking = false;

  constructor(private readonly onPiece: (samples: Float32Array, peak: number) => void) {}

  /** Someone is speaking, and is not far softer than the person who answers. A television is still recorded, but nobody waits for it. */
  get isNear(): boolean {
    return this.speaking && (this.frames.length < JUDGE_AFTER || this.peak >= this.answerer * FAR_SHARE);
  }

  /** An answer this loud was understood. A softer relative can take over after a few answers. */
  understood(peak: number): void {
    this.answerer = Math.max(peak, this.answerer * 0.7);
  }

  push(samples: Float32Array): void {
    const all = new Float32Array(this.rest.length + samples.length);
    all.set(this.rest);
    all.set(samples, this.rest.length);
    let at = 0;
    for (; at + FRAME <= all.length; at += FRAME) this.frame(all.slice(at, at + FRAME));
    this.rest = all.slice(at);
  }

  /** Sends whatever is being said now, for when the speaker taps stop or says that the answer is complete. */
  flush(): void {
    if (this.speaking) this.finish();
    this.reset();
  }

  /** Forgets sound that should not be recorded, such as the question being played. */
  reset(): void {
    this.rest = new Float32Array(0);
    this.frames = [];
    this.lead = [];
    this.loud = this.quiet = this.silent = this.spoken = this.peak = 0;
    this.speaking = false;
  }

  private frame(f: Float32Array): void {
    const level = loudness(f);
    const isSound = level > Math.max(QUIETEST_SPEECH, this.floor * 3);
    this.level += (level - this.level) * 0.2;
    const isSpeech = isSound && level > this.voice * ROOM_SHARE;
    this.voice = this.speaking ? Math.max(this.voice, this.level) : this.voice * FORGET;
    // The room's own noise: follows quiet quickly and loudness slowly.
    this.floor += (level - this.floor) * (level < this.floor ? 0.2 : isSound ? 0.0001 : 0.02);
    this.floor = Math.min(this.floor, LOUDEST_ROOM);

    if (!this.speaking) {
      this.lead.push(f);
      if (this.lead.length > LEAD_IN + START_AFTER) this.lead.shift();
      this.loud = isSpeech ? this.loud + 1 : 0;
      if (this.loud < START_AFTER) return;
      this.speaking = true;
      this.frames = this.lead;
      this.lead = [];
      this.spoken = this.loud;
      this.quiet = this.silent = 0;
      return;
    }

    this.frames.push(f);
    this.peak = Math.max(this.peak, this.level);
    if (isSpeech) {
      this.spoken++;
      this.quiet = 0;
    } else {
      this.quiet++;
    }
    this.silent = isSound ? 0 : this.silent + 1;
    const isBreath = this.frames.length > LONG && this.silent >= SHORT_PAUSE;
    if (this.quiet >= PAUSE || isBreath || this.frames.length >= MAX) this.finish();
  }

  private finish(): void {
    const extra = Math.max(0, this.silent - KEEP_AFTER);
    const kept = extra ? this.frames.slice(0, -extra) : this.frames;
    const enough = this.spoken >= MIN_SPEECH;
    const peak = this.peak;
    this.reset();
    if (!enough) return;
    const out = new Float32Array(kept.length * FRAME);
    kept.forEach((f, i) => out.set(f, i * FRAME));
    this.onPiece(out, peak);
  }
}
