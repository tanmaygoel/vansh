import { Segmenter } from "@/lib/audio/segmenter";
import { downsampler, toWav } from "@/lib/audio/wav";
import type { Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { Finished, post } from "@/lib/post";

/** How long the speaker must be silent before the next question. A story is given longer, so that it is not cut short. */
const THINKING_TIME = 1_600;
const STORY_TIME = 4_000;
const RETRY_WAITS = [1_000, 3_000];

interface Piece {
  id: string;
  audio: Blob;
  heard: boolean;
  text: string;
}
export interface Line {
  id: string;
  text: string;
}
/** What came of one piece of speech. After "corrected" the question still waits; "nothing" is noise, or no answer. */
export interface Heard {
  id: string;
  text: string;
  result: "learned" | "corrected" | "passed" | "nothing";
  /** People who were put on the tree by it. */
  added: string[];
}
/** Whose turn it is, so that nobody has to guess whether to speak or to wait. */
export type Phase = "vansh" | "yours" | "hearing" | "working" | "closed";
export interface SenderEvents {
  line: (line: Line) => void;
  heard: (heard: Heard) => void;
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
  ) {}

  get isIdle(): boolean {
    return !this.sending && this.queue.length === 0;
  }

  /** The speaker is left out when the link itself says who they are. */
  async open(about: { teller?: string; language: Language; kind?: "upload" }): Promise<void> {
    this.session = (await post<{ id: string }>(`${this.api}/sessions`, { ...about, consent: true })).id;
  }

  add(samples: Float32Array): void {
    this.queue.push({ id: crypto.randomUUID(), audio: toWav(samples), heard: false, text: "" });
    this.report();
    void this.send();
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
          form.set("audio", piece.audio);
          const { transcript } = await post<{ transcript: string }>(`${this.api}/clips`, form);
          piece.heard = true;
          piece.text = transcript;
          if (transcript) this.on.line({ id: piece.id, text: transcript });
          else {
            this.queue.shift();
            continue;
          }
        }
        const { tree, heard = "learned", added = [] } = await post<{ tree: Tree; heard?: Heard["result"]; added?: string[] }>(`${this.api}/clips/${piece.id}/understand`);
        this.on.tree(tree);
        this.on.heard({ id: piece.id, text: piece.text, result: heard, added });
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

/** One conversation: the microphone, the pieces of speech sent, and the questions spoken back. */
export class Conversation {
  private context = new AudioContext();
  private stream: MediaStream | null = null;
  private lock: WakeLockSentinel | null = null;
  private asking = false;
  private playing = false;
  stopped = false;
  private lastSound = 0;
  /** True once something that answers the question was understood. Noise in the room does not count. */
  private answered = false;
  /** The speaker said that the answer is complete, so there is nothing to wait for. */
  private hurry = false;
  private patience = THINKING_TIME;
  /** In a noisy room the microphone is open only between two taps. */
  private byTap = false;
  private open = false;
  /** Another question was asked for while this one was being spoken. */
  private again = false;
  private phase: Phase | null = null;
  private muted = false;
  private sound: AudioBufferSourceNode | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  readonly sender: Sender;
  private readonly cutter = new Segmenter((samples) => this.sender.add(samples));

  constructor(
    private readonly api: string,
    private readonly on: SenderEvents & { question: (text: string) => void; phase: (now: Phase) => void },
  ) {
    this.sender = new Sender(api, {
      ...on,
      heard: (heard) => {
        if (heard.result === "learned" || heard.result === "passed") this.answered = true;
        on.heard(heard);
      },
      finished: (message) => this.finish(message),
    });
  }

  async start(teller: string | undefined, language: Language): Promise<void> {
    // Resumed straight away, because phones only allow sound that starts from a tap.
    void this.context.resume();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    await this.sender.open({ teller, language });
    await this.context.audioWorklet.addModule("/mic-worklet.js");
    const mic = new AudioWorkletNode(this.context, "mic", { numberOfOutputs: 0 });
    const down = downsampler(this.context.sampleRate);
    mic.port.onmessage = (e: MessageEvent<Float32Array>) => {
      const samples = down(e.data);
      if (this.playing || this.stopped || (this.byTap && !this.open)) return;
      this.cutter.push(samples);
      if (this.cutter.speaking) this.lastSound = Date.now();
      this.show();
    };
    this.context.createMediaStreamSource(this.stream).connect(mic);
    this.lock = (await navigator.wakeLock?.request("screen").catch(() => null)) ?? null;
    if (!this.muted) await this.ask();
    if (this.stopped) return;
    this.timer = setInterval(() => {
      const quiet = !this.cutter.speaking && (this.hurry || Date.now() - this.lastSound > this.patience);
      if (this.sender.isIdle) this.hurry &&= this.answered;
      if (!this.muted && !this.open && this.answered && quiet && this.sender.isIdle) void this.ask();
      this.show();
    }, 200);
  }

  private show(): void {
    let now: Phase = "yours";
    if (this.playing) now = "vansh";
    else if (this.cutter.speaking || this.open) now = "hearing";
    // The next question is on its way, unless this is a story, which may well go on.
    else if (this.asking || !this.sender.isIdle || (this.answered && !this.muted && this.patience === THINKING_TIME)) now = "working";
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
    this.open = false;
    this.cutter.reset();
    this.again = this.asking;
    this.sound?.stop();
    void this.ask();
  }

  /** For a noisy room: listens only from a tap until the answer is done. */
  tapToTalk(on: boolean): void {
    this.cutter.reset();
    this.byTap = on;
    this.open = false;
    this.show();
  }

  /** The tap that opens the microphone. It also cuts the question short. */
  talk(): void {
    this.sound?.stop();
    this.cutter.reset();
    this.open = true;
    this.show();
  }

  /** While muted, Vansh only listens, so a relative can ask the questions. */
  mute(on: boolean): void {
    this.muted = on;
    if (on) this.sound?.stop();
  }

  /** Stops listening. Anything already said is still sent. */
  stop(): void {
    this.cutter.flush();
    this.stopped = true;
    clearInterval(this.timer);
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

  private async ask(): Promise<void> {
    if (this.asking) return;
    this.asking = true;
    this.answered = this.hurry = false;
    this.show();
    try {
      const q = await post<{ text: string | null; audio: string | null; story?: boolean }>(`${this.api}/question`, { session: this.sender.session });
      if (this.stopped || this.muted) return;
      this.patience = q.story ? STORY_TIME : THINKING_TIME;
      this.on.question(q.text ?? "");
      if (!q.text) return;
      // If they have started talking again, show the question but do not talk over them.
      if (q.audio && !this.cutter.speaking) await this.play(q.audio);
    } catch (e) {
      if (e instanceof Finished) return this.finish(e.message);
      // A missed question is not worth interrupting the speaker for. The next pause tries again.
      this.answered = true;
      this.lastSound = Date.now() + RETRY_WAITS[1]!;
    } finally {
      this.asking = false;
      this.show();
    }
    if (this.again && !this.stopped) {
      this.again = false;
      await this.ask();
    }
  }

  private async play(base64: string): Promise<void> {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const sound = await this.context.decodeAudioData(bytes.buffer);
    if (this.stopped || this.muted) return;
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
    if (!this.again) {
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
