import { Segmenter } from "@/lib/audio/segmenter";
import { downsampler, toWav } from "@/lib/audio/wav";
import type { Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { Finished, post } from "@/lib/post";

/** How long the speaker must be silent before the next question. */
const THINKING_TIME = 2_500;
const RETRY_WAITS = [1_000, 3_000];

interface Piece {
  id: string;
  audio: Blob;
  heard: boolean;
}
export interface Line {
  id: string;
  text: string;
}
export interface SenderEvents {
  line: (line: Line) => void;
  tree: (tree: Tree) => void;
  unsent: (count: number, stuck: string) => void;
  /** A trial has reached its limit. */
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
    this.queue.push({ id: crypto.randomUUID(), audio: toWav(samples), heard: false });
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
          if (transcript) this.on.line({ id: piece.id, text: transcript });
          else {
            this.queue.shift();
            continue;
          }
        }
        this.on.tree((await post<{ tree: Tree }>(`${this.api}/clips/${piece.id}/understand`)).tree);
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
  /** True once something was said since the last question. */
  private answered = false;
  private muted = false;
  private sound: AudioBufferSourceNode | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  readonly sender: Sender;
  private readonly cutter = new Segmenter((samples) => this.sender.add(samples));

  constructor(
    private readonly api: string,
    private readonly on: SenderEvents & { question: (text: string) => void; speaking: (now: boolean) => void },
  ) {
    this.sender = new Sender(api, { ...on, finished: (message) => this.finish(message) });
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
      if (this.playing || this.stopped) return;
      this.cutter.push(samples);
      if (this.cutter.speaking) {
        this.lastSound = Date.now();
        this.answered = true;
      }
      this.on.speaking(this.cutter.speaking);
    };
    this.context.createMediaStreamSource(this.stream).connect(mic);
    this.lock = (await navigator.wakeLock?.request("screen").catch(() => null)) ?? null;
    if (!this.muted) await this.ask();
    if (this.stopped) return;
    this.timer = setInterval(() => {
      const quiet = !this.cutter.speaking && Date.now() - this.lastSound > THINKING_TIME;
      if (!this.muted && this.answered && quiet && this.sender.isIdle) void this.ask();
    }, 300);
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
    this.on.speaking(false);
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
    this.answered = false;
    try {
      const q = await post<{ text: string | null; audio: string | null }>(`${this.api}/question`, { session: this.sender.session });
      if (this.stopped || this.muted || !q.text) return;
      this.on.question(q.text);
      // If they have started talking again, show the question but do not talk over them.
      if (q.audio && !this.cutter.speaking) await this.play(q.audio);
    } catch (e) {
      if (e instanceof Finished) return this.finish(e.message);
      // A missed question is not worth interrupting the speaker for. The next pause tries again.
    } finally {
      this.asking = false;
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
    this.sound = source;
    source.start();
    await Promise.race([new Promise((r) => (source.onended = r)), wait(sound.duration * 1000 + 1000)]);
    await wait(200);
    this.sound = null;
    this.playing = false;
  }
}

export function micProblem(e: unknown): string {
  if (e instanceof DOMException && e.name === "NotAllowedError") {
    return "The microphone is blocked. Allow it for this site in your browser's settings, then try again.";
  }
  if (e instanceof DOMException && e.name === "NotFoundError") return "No microphone was found on this device.";
  return (e as Error).message;
}
