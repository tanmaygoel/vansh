import { SAMPLE_RATE, Segmenter } from "@/lib/audio/segmenter";
import { downsampler, toWav } from "@/lib/audio/wav";
import type { Expects } from "@/lib/family/agenda";
import type { Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { LONG_NOISE, Patience } from "@/lib/patience";
import { Finished, post } from "@/lib/post";

/** How long the speaker must be silent before the next question. A story is given longer, so that it is not cut short. */
const THINKING_TIME = 1_600;
const STORY_TIME = 4_000;
const RETRY_WAITS = [1_000, 3_000];
/** An answer longer than this was cut on purpose, so that names reach the tree early, and is not joined to the next. */
const SHORT_ANSWER = 7 * SAMPLE_RATE;
/** Sarvam takes at most 30 seconds in one request. */
const LONGEST = 28 * SAMPLE_RATE;
/** How long the first part of an answer waits for the rest. */
const HOLD = 4_000;
/** After a tap, the microphone closes by itself: soon after an answer, later when nothing was said, and at last in any case. */
const TAP_EXTRA = 2_400;
const TAP_EMPTY = 15_000;
const TAP_LONGEST = 30_000;
const TAP_LONGEST_STORY = 120_000;
/** How long an answer that is being given may hold up the change to tap to speak. */
const TAP_WAIT = 6_000;

interface Piece {
  id: string;
  samples: Float32Array;
  /** How loud it was at its loudest. */
  peak: number;
  heard: boolean;
  text: string;
  /** The same answer may go on after a pause. */
  goesOn: boolean;
  /** The question that was open when this began to be said. Null for none, undefined when no questions are asked. */
  question?: string | null;
  /** The first part, already kept, when this is that part and the rest in one recording. */
  first: Piece | null;
}
export interface Line {
  id: string;
  text: string;
}
/** What came of one piece of speech. After "corrected" the question still waits; "nothing" is noise, or no answer. */
export interface Heard {
  id: string;
  text: string;
  question?: string | null;
  result: "learned" | "corrected" | "passed" | "nothing";
  /** People who were put on the tree by it. */
  added: string[];
  /** People whose name was put right by it. */
  renamed: string[];
  peak: number;
}
/** Whose turn it is, so that nobody has to guess whether to speak or to wait. */
export type Phase = "vansh" | "yours" | "hearing" | "working" | "closed";
export interface Asked {
  text: string;
  /** Who it is about, and what its answer will be, so that the empty place can be shown. */
  about: string | null;
  expects: Expects | null;
}
/** Why a question is asked: `unanswered` when the last one met silence, `rename` when a name has to be put right. */
interface Turn {
  unanswered?: true;
  rename?: string;
  /** The question was fetched while an answer to the one before was still coming in, and may be out of date. */
  late?: true;
}
export interface SenderEvents {
  line: (line: Line) => void;
  heard: (heard: Heard) => void;
  /** A sound with no words in it. */
  noise?: (seconds: number, question?: string | null) => void;
  tree: (tree: Tree) => void;
  unsent: (count: number, stuck: string) => void;
  /** The day's limit is reached. */
  finished: (message: string) => void;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Sends pieces of speech one at a time and in order, so that each one sees the people named before it. */
export class Sender {
  session = "";
  private queue: Piece[] = [];
  private sending = false;

  constructor(
    private readonly api: string,
    private readonly on: SenderEvents,
    /** True while more of the same answer is being said. */
    private readonly goingOn = () => false,
  ) {}

  get isIdle(): boolean {
    return !this.sending && this.queue.length === 0;
  }

  /** The speaker is left out when the link itself says who they are. */
  async open(about: { teller?: string; language: Language; kind?: "upload" }): Promise<void> {
    this.session = (await post<{ id: string }>(`${this.api}/sessions`, { ...about, consent: true })).id;
  }

  /** With `goesOn`, what is said straight after it becomes part of the same recording. */
  add(samples: Float32Array, goesOn = false, question?: string | null, peak = 0): void {
    this.queue.push(newPiece(samples, goesOn, question, peak));
    this.report();
    void this.send();
  }

  /** What is said from now on answers something else. */
  seal(): void {
    for (const piece of this.queue) piece.goesOn = false;
  }

  /**
   * People stop to look for a name: "my mother's name is ... Sushila". Read apart, the two halves say nothing.
   * So while the speaker goes on, the first half waits, and both are then heard again as one recording.
   */
  private async joinRest(piece: Piece): Promise<boolean> {
    for (const since = Date.now(); piece.goesOn && !this.queue[1] && this.goingOn() && Date.now() - since < HOLD; ) await wait(50);
    const rest = this.queue[1];
    if (!piece.goesOn || !rest || rest.question !== piece.question || piece.samples.length + rest.samples.length > LONGEST) return false;
    const samples = new Float32Array(piece.samples.length + rest.samples.length);
    samples.set(piece.samples);
    samples.set(rest.samples, piece.samples.length);
    this.queue.splice(0, 2, { ...newPiece(samples, rest.goesOn, piece.question, Math.max(piece.peak, rest.peak)), first: piece });
    this.report();
    return true;
  }

  async send(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    for (let failures = 0; this.queue[0]; ) {
      const piece = this.queue[0];
      try {
        if (!piece.heard) {
          const form = new FormData();
          form.set("id", piece.id);
          form.set("session", this.session);
          form.set("audio", toWav(piece.samples));
          if (piece.question !== undefined) form.set("question", piece.question ?? "");
          for (let part = piece.first; part; part = part.first) form.append("replaces", part.id);
          const { transcript } = await post<{ transcript: string }>(`${this.api}/clips`, form);
          piece.heard = true;
          piece.text = transcript;
          if (transcript) this.on.line({ id: piece.id, text: transcript });
          else {
            // Nothing in the longer recording could be read, but the first part was.
            if (piece.first) this.queue[0] = { ...piece.first, goesOn: false };
            else {
              this.queue.shift();
              this.on.noise?.(piece.samples.length / SAMPLE_RATE, piece.question);
            }
            continue;
          }
        }
        if (await this.joinRest(piece)) continue;
        // From here on it may be on the tree, even if the reply is lost.
        piece.goesOn = false;
        const { tree, heard = "learned", added = [], renamed = [] } = await post<{ tree: Tree; heard?: Heard["result"]; added?: string[]; renamed?: string[] }>(`${this.api}/clips/${piece.id}/understand`, { question: piece.question });
        this.on.tree(tree);
        this.on.heard({ id: piece.id, text: piece.text, question: piece.question, result: heard, added, renamed, peak: piece.peak });
        this.queue.shift();
        failures = 0;
        this.report();
      } catch (e) {
        if (e instanceof Finished) {
          this.queue = [];
          this.on.finished(e.message);
          break;
        }
        const pause = RETRY_WAITS[failures++];
        if (pause === undefined) {
          this.report((e as Error).message);
          // An elder should not have to find a button when the network comes back.
          globalThis.addEventListener?.("online", () => void this.send(), { once: true });
          break;
        }
        await wait(pause);
      }
    }
    this.sending = false;
    if (this.queue.length === 0) this.report();
  }

  private report(stuck = ""): void {
    this.on.unsent(this.queue.length, stuck);
  }
}

function newPiece(samples: Float32Array, goesOn: boolean, question: string | null | undefined, peak: number): Piece {
  return { id: crypto.randomUUID(), samples, peak, heard: false, text: "", goesOn: goesOn && samples.length < SHORT_ANSWER, question, first: null };
}

const openMic = () =>
  navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });

/** One conversation: the microphone, the pieces of speech sent, and the questions spoken back. */
export class Conversation {
  private context = new AudioContext();
  private stream: MediaStream | null = null;
  private mic: AudioWorkletNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private lock: WakeLockSentinel | null = null;
  private asking = false;
  private playing = false;
  stopped = false;
  private lastSound = 0;
  /** The last sound that had words in it. */
  private lastWords = 0;
  /** The question fetched last, the one spoken last, and the one that had been spoken when the speaker began. */
  private newest: string | null = null;
  private question: string | null = null;
  private answering: string | null = null;
  /** The turn being asked for, while it is on its way. */
  private turning: Turn | null = null;
  private turn: Turn = {};
  /** When to change to tap to speak at the latest. Null when that is not planned. */
  private tapBy: number | null = null;
  /** After a long noise there is no answer to wait for. */
  private isNoise = false;
  /** The change was made, and the speaker still has to be told. */
  private tell = false;
  /** To ask something else, once nobody is speaking. */
  private leaving = false;
  /** One tap can fail only once, however many sounds came in. */
  private counted = false;
  private wasOpen = false;
  private openedAt = 0;
  private reopening = false;
  /** True once something that answers the question was understood. Noise in the room does not count. */
  private answered = false;
  /** The speaker said that the answer is complete, so there is nothing to wait for. */
  private hurry = false;
  private pause = THINKING_TIME;
  /** In a noisy room the microphone is open only between two taps. */
  private byTap = false;
  private open = false;
  /** Another question was asked for while this one was being spoken. */
  private next: Turn | null = null;
  /** A question that did not arrive, to be asked for again. */
  private missing: Turn = {};
  /** The question as it was spoken, for saying it once more. */
  private spoken: AudioBuffer | null = null;
  private isOpen = false;
  /** Vansh speaks first. A television that is on already must not keep the first question from being heard. */
  private begun = false;
  /** When it became the speaker's turn. */
  private since = 0;
  /** Something earlier was put right, so the open question is said again. */
  private remind = false;
  /** What was heard before the microphone was closed is still coming in, and is no fault of the speaker. */
  private settling = false;
  private readonly patience = new Patience();
  private phase: Phase | null = null;
  private muted = false;
  private sound: AudioBufferSourceNode | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  readonly sender: Sender;
  private readonly cutter = new Segmenter((samples, peak) => this.sender.add(samples, !this.muted, this.answering, peak));

  constructor(
    private readonly api: string,
    private readonly on: SenderEvents & { question: (asked: Asked) => void; phase: (now: Phase) => void; byTap: (on: boolean) => void },
  ) {
    this.sender = new Sender(api, {
      ...on,
      heard: (heard) => {
        const isLate = this.isLate(heard.question);
        if (heard.result === "learned" || heard.result === "passed") {
          this.answered = true;
          this.cutter.understood(heard.peak);
          this.tapBy = null;
          this.leaving = false;
          // It belongs to the question before. The new one was not spoken, so it is asked afresh, unless this answered it too.
          if (isLate) this.missing = { late: true, rename: this.turn.rename };
          else if (this.missing.late) this.missing = {};
        }
        this.since = Date.now();
        this.remind = heard.result === "corrected" || (isLate && heard.result === "nothing");
        on.heard(heard);
        if (heard.result === "nothing" && !this.muted && !this.settling && !isLate) this.miss(() => this.patience.missed(this.byTap));
      },
      noise: (seconds, question) => {
        this.lastSound = this.lastWords;
        if (this.isLate(question)) this.remind = true;
        else if (!this.muted && !this.settling) this.miss(() => this.patience.noise(seconds, this.byTap), seconds >= LONG_NOISE);
      },
      line: (line) => {
        this.lastWords = this.lastSound;
        this.patience.heard();
        on.line(line);
      },
      finished: (message) => this.finish(message),
    }, () => !this.stopped && (this.cutter.isNear || this.open));
  }

  async start(teller: string | undefined, language: Language): Promise<void> {
    // Resumed straight away, because phones only allow sound that starts from a tap.
    void this.context.resume();
    this.stream = await openMic();
    await this.sender.open({ teller, language });
    await this.context.audioWorklet.addModule("/mic-worklet.js");
    this.mic = new AudioWorkletNode(this.context, "mic", { numberOfOutputs: 0 });
    const down = downsampler(this.context.sampleRate);
    this.mic.port.onmessage = (e: MessageEvent<Float32Array>) => {
      const samples = down(e.data);
      if (this.playing || this.stopped || (!this.begun && !this.muted) || (this.byTap && !this.open)) return;
      const wasSpeaking = this.cutter.speaking;
      // A piece can end inside this push, so what it answers is settled before.
      if (!wasSpeaking) this.answering = this.question;
      this.cutter.push(samples);
      if (this.cutter.isNear) this.lastSound = Date.now();
      this.show();
    };
    this.source = this.context.createMediaStreamSource(this.stream);
    this.source.connect(this.mic);
    await this.stayAwake();
    document.addEventListener("visibilitychange", this.onReturn);
    if (!this.muted) await this.ask();
    if (this.stopped) return;
    this.timer = setInterval(() => {
      this.closeTap();
      const isStill = !this.cutter.isNear && !this.open && !this.asking && this.sender.isIdle;
      if (this.tapBy && !this.asking && (Date.now() > this.tapBy || isStill)) this.startTap();
      else if (this.tell && isStill) this.tellTap();
      else if (this.leaving && isStill) this.turnTo({ unanswered: true });
      const quiet = !this.cutter.isNear && (this.hurry || Date.now() - this.lastSound > this.pause);
      if (this.sender.isIdle) {
        this.hurry &&= this.answered;
        this.settling = false;
      }
      if (!this.muted && !this.open && this.answered && quiet && this.sender.isIdle) void this.ask(this.missing);
      else this.wait();
      this.show();
    }, 200);
  }

  private async stayAwake(): Promise<void> {
    this.lock = (await navigator.wakeLock?.request("screen").catch(() => null)) ?? null;
  }

  /** A phone call or a locked screen can stop the sound and take the microphone away. Both are taken up again. */
  private readonly onReturn = async () => {
    if (document.hidden || this.stopped) return;
    this.since = Date.now();
    this.remind = true;
    this.patience.returned();
    void this.context.resume();
    void this.stayAwake();
    if (this.reopening || this.stream?.getAudioTracks().some((t) => t.readyState === "live")) return;
    this.reopening = true;
    try {
      const stream = await openMic();
      if (this.stopped) return stream.getTracks().forEach((t) => t.stop());
      this.source?.disconnect();
      this.stream?.getTracks().forEach((t) => t.stop());
      this.stream = stream;
      this.source = this.context.createMediaStreamSource(stream);
      this.source.connect(this.mic!);
      this.since = Date.now();
    } catch (e) {
      this.finish(micProblem(e));
    } finally {
      this.reopening = false;
    }
  };

  /** While a question is open and nobody speaks: says it once more, and later asks something else. */
  private wait(): void {
    if (!this.isOpen || this.muted || this.asking || this.playing || this.open || this.answered || this.cutter.isNear || !this.sender.isIdle || document.hidden) return;
    // Measured from the last words, so that a horn every few seconds does not hold up the question for ever.
    const quiet = Date.now() - Math.max(this.since, this.lastWords);
    if (this.remind && quiet > THINKING_TIME) return void this.repeat();
    const next = this.patience.silence(quiet, this.pause === STORY_TIME);
    if (next === "repeat") void this.repeat();
    if (next === "move on") void this.ask({ unanswered: true });
  }

  /** True for an answer to a question that is no longer the open one. */
  private isLate(question: string | null | undefined): boolean {
    return !!this.turning || question !== this.newest;
  }

  /** What was said did not fit, or had no words in it. When that goes on, listening all the time is not working. */
  private miss(count: () => "tap" | "move on" | null, isNoise = false): void {
    if (this.byTap && this.counted) return;
    this.counted = true;
    const next = count();
    // Neither is done at once: the right answer may be on its way.
    if (next === "move on") this.leaving = true;
    if (next !== "tap") return;
    this.tapBy = Date.now() + TAP_WAIT;
    this.isNoise = isNoise;
  }

  private startTap(): void {
    if (this.cutter.isNear && !this.isNoise) {
      // They are in the middle of an answer. It goes on as if they had tapped.
      this.tapBy = null;
      this.byTap = this.open = true;
      this.openedAt = Date.now();
      this.counted = false;
    } else this.tapToTalk(true);
    this.tell = true;
    this.on.byTap(true);
    this.settling = !this.open;
    this.show();
  }

  private tellTap(): void {
    this.tell = false;
    void this.say(async () => {
      const { audio } = await post<{ audio: string | null }>(`${this.api}/question`, { session: this.sender.session, say: "tap" });
      return audio && this.byTap ? this.decode(audio) : null;
    });
  }

  /** An elder may not know that a second tap is wanted. */
  private closeTap(): void {
    if (!this.open) return;
    const [now, isStory] = [Date.now(), this.pause === STORY_TIME];
    const hasSpoken = this.lastSound > this.openedAt;
    const quiet = this.cutter.isNear ? 0 : now - Math.max(this.lastSound, this.openedAt);
    if (quiet > (hasSpoken ? this.pause + TAP_EXTRA : TAP_EMPTY) || now - this.openedAt > (isStory ? TAP_LONGEST_STORY : TAP_LONGEST)) this.done();
  }

  private async repeat(): Promise<void> {
    this.remind = false;
    await this.say(async () => this.spoken);
  }

  /** Speaks without asking anything new. */
  private async say(what: () => Promise<AudioBuffer | null>): Promise<void> {
    if (this.asking) return;
    this.asking = true;
    try {
      const sound = await what();
      if (sound && !this.stopped && !this.muted && !this.cutter.isNear && !this.open) await this.play(sound);
    } catch {
      // The same words are on the screen.
    } finally {
      this.asking = false;
      this.since = Date.now();
      this.show();
    }
    await this.takeUp();
  }

  /** Asks what was asked for while Vansh was speaking. */
  private async takeUp(): Promise<void> {
    const next = this.next;
    this.next = null;
    if (next && !this.stopped) await this.ask(next);
  }

  private show(): void {
    let now: Phase = "yours";
    if (this.playing) now = "vansh";
    else if (this.cutter.isNear || this.open) now = "hearing";
    // The next question is on its way, unless this is a story, which may well go on.
    else if (this.asking || !this.sender.isIdle || (this.answered && !this.muted && this.pause === THINKING_TIME)) now = "working";
    else if (this.byTap) now = "closed";
    if (now === this.phase || this.stopped || !this.stream) return;
    this.phase = now;
    this.on.phase(now);
  }

  /** "That is my answer": sends it now, without waiting for a pause. */
  done(): void {
    this.open = false;
    this.cutter.flush();
    this.hurry = true;
    this.show();
  }

  /** Leaves the question and asks another. */
  skip(): void {
    this.turnTo({});
  }

  /** Asks for the right name of someone, and then for what was asked before. */
  correct(person: string): void {
    this.turnTo({ rename: person });
  }

  private turnTo(turn: Turn): void {
    this.open = false;
    this.sender.seal();
    this.cutter.reset();
    if (this.asking) this.next = turn;
    this.sound?.stop();
    if (!this.asking) void this.ask(turn);
  }

  /** For a noisy room: listens only from a tap until the answer is done. */
  tapToTalk(on: boolean): void {
    this.cutter.flush();
    this.tapBy = null;
    this.tell = this.leaving = false;
    this.byTap = on;
    this.open = false;
    this.since = Date.now();
    this.show();
  }

  /** The tap that opens the microphone. It also cuts the question short. */
  talk(): void {
    this.sound?.stop();
    this.cutter.reset();
    this.answering = this.question;
    this.counted = false;
    this.openedAt = Date.now();
    this.open = true;
    this.show();
  }

  /** While muted, Vansh only listens, so a relative can ask the questions. */
  mute(on: boolean): void {
    if (this.muted && !on) {
      // Vansh takes over the asking again, with the question that was left open.
      this.answered = true;
      this.missing = this.wasOpen ? { late: true } : {};
    }
    if (on) this.wasOpen = this.isOpen && !this.answered;
    this.muted = on;
    this.tapBy = null;
    this.tell = this.leaving = false;
    // What a relative asks is not known here, so nothing said is an answer to an earlier question.
    this.question = this.newest = null;
    this.isOpen = false;
    this.sender.seal();
    if (on) this.sound?.stop();
  }

  /** Stops listening. Anything already said is still sent. */
  stop(): void {
    this.cutter.flush();
    this.stopped = true;
    clearInterval(this.timer);
    document.removeEventListener("visibilitychange", this.onReturn);
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.lock?.release();
    void this.context.close();
  }

  private finish(message: string): void {
    if (!this.stopped) {
      this.cutter.reset();
      this.stop();
    }
    this.on.finished(message);
  }

  private async ask(turn: Turn = {}): Promise<void> {
    if (this.asking) return;
    this.asking = true;
    this.answered = this.hurry = this.remind = false;
    this.missing = {};
    this.tapBy = null;
    this.leaving = false;
    this.turn = this.turning = turn;
    this.show();
    try {
      const q = await post<{ id?: string; text: string | null; audio: string | null; story?: boolean; about?: string | null; expects?: Expects | null }>(`${this.api}/question`, {
        session: this.sender.session,
        ...turn,
      });
      if (this.stopped || this.muted) return;
      this.pause = q.story ? STORY_TIME : THINKING_TIME;
      this.isOpen = !!q.text;
      this.newest = q.id ?? null;
      this.turning = null;
      this.spoken = null;
      this.patience.asked();
      this.on.question({ text: q.text ?? "", about: q.about ?? null, expects: q.expects ?? null });
      if (!q.text || !q.audio) {
        this.question = this.newest;
        return;
      }
      this.spoken = await this.decode(q.audio);
      // If they have gone on talking, show the question but do not talk over them. It is spoken once that is understood.
      if (this.cutter.isNear || this.answered || !this.sender.isIdle) this.remind = true;
      else await this.play(this.spoken);
    } catch (e) {
      if (e instanceof Finished) return this.finish(e.message);
      // A missed question is not worth interrupting the speaker for. The next pause tries again.
      this.answered = true;
      this.missing = turn;
      this.lastSound = Date.now() + RETRY_WAITS[1]!;
    } finally {
      this.asking = false;
      this.begun = true;
      this.turning = null;
      this.since = Date.now();
      this.show();
    }
    await this.takeUp();
  }

  private decode(base64: string): Promise<AudioBuffer> {
    return this.context.decodeAudioData(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer);
  }

  private async play(sound: AudioBuffer): Promise<void> {
    if (this.stopped || this.muted) return;
    // Only now can anyone answer it.
    if (sound === this.spoken) this.question = this.newest;
    this.sender.seal();
    const source = this.context.createBufferSource();
    source.buffer = sound;
    source.connect(this.context.destination);
    this.playing = true;
    this.cutter.reset();
    this.show();
    this.sound = source;
    source.start();
    await Promise.race([new Promise((r) => (source.onended = r)), wait(sound.duration * 1000 + 1000)]);
    this.sound = null;
    if (this.stopped) return;
    if (!this.next) {
      this.chime();
      await wait(200);
    }
    this.playing = false;
  }

  /** A short soft note that says: your turn. */
  private chime(): void {
    const [note, volume, now] = [this.context.createOscillator(), this.context.createGain(), this.context.currentTime];
    note.frequency.value = 660;
    volume.gain.setValueAtTime(0, now);
    volume.gain.linearRampToValueAtTime(0.12, now + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    note.connect(volume).connect(this.context.destination);
    note.start();
    note.stop(now + 0.18);
  }
}

export function micProblem(e: unknown): string {
  if (e instanceof DOMException && e.name === "NotAllowedError") {
    return "The microphone is blocked. Allow it for this site in your browser's settings, then try again.";
  }
  if (e instanceof DOMException && e.name === "NotFoundError") return "No microphone was found on this device.";
  return (e as Error).message;
}
