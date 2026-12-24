"use client";

import { useEffect, useRef, useState } from "react";
import { Segmenter } from "@/lib/audio/segmenter";
import { downsampler, toWav } from "@/lib/audio/wav";
import { displayName, type Person, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { post } from "@/lib/post";

/** How long the speaker must be silent before the next question. */
const THINKING_TIME = 2_500;
const RETRY_WAITS = [1_000, 3_000];

interface Piece {
  id: string;
  audio: Blob;
  heard: boolean;
}
interface Line {
  id: string;
  text: string;
}
interface Props {
  token: string;
  teller: Person;
  language: Language;
  onTree: (tree: Tree) => void;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One conversation: the microphone, the queue of pieces to send, and the questions spoken back. */
class Conversation {
  private context = new AudioContext();
  private stream: MediaStream | null = null;
  private lock: WakeLockSentinel | null = null;
  private queue: Piece[] = [];
  private sending = false;
  private asking = false;
  private playing = false;
  private stopped = false;
  private lastSound = 0;
  /** True once something was said since the last question. */
  private answered = false;
  private muted = false;
  private sound: AudioBufferSourceNode | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly cutter = new Segmenter((samples) => {
    this.queue.push({ id: crypto.randomUUID(), audio: toWav(samples), heard: false });
    this.report();
    void this.send();
  });

  constructor(
    private readonly api: string,
    private readonly on: {
      question: (text: string) => void;
      line: (line: Line) => void;
      tree: (tree: Tree) => void;
      unsent: (count: number, stuck: string) => void;
      speaking: (now: boolean) => void;
    },
  ) {}

  private session = "";

  async start(teller: string, language: Language): Promise<void> {
    // Resumed straight away, because phones only allow sound that starts from a tap.
    void this.context.resume();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    this.session = (await post<{ id: string }>(`${this.api}/sessions`, { teller, language, consent: true })).id;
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
    this.timer = setInterval(() => {
      const quiet = !this.cutter.speaking && Date.now() - this.lastSound > THINKING_TIME;
      if (!this.muted && this.answered && quiet && !this.sending && this.queue.length === 0) void this.ask();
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

  /** Sends pieces one at a time and in order, so each one sees the people named before it. */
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

  private async ask(): Promise<void> {
    if (this.asking) return;
    this.asking = true;
    this.answered = false;
    try {
      const q = await post<{ text: string | null; audio: string | null }>(`${this.api}/question`, { session: this.session });
      if (this.stopped || this.muted || !q.text) return;
      this.on.question(q.text);
      // If they have started talking again, show the question but do not talk over them.
      if (q.audio && !this.cutter.speaking) await this.play(q.audio);
    } catch {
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

function micProblem(e: unknown): string {
  if (e instanceof DOMException && e.name === "NotAllowedError") {
    return "The microphone is blocked. Allow it for this site in your browser's settings, then try again.";
  }
  if (e instanceof DOMException && e.name === "NotFoundError") return "No microphone was found on this device.";
  return (e as Error).message;
}

export function Talk({ token, teller, language, onTree }: Props) {
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState<"idle" | "starting" | "listening">("idle");
  const [question, setQuestion] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [unsent, setUnsent] = useState({ count: 0, stuck: "" });
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const talk = useRef<Conversation | null>(null);

  useEffect(() => () => talk.current?.stop(), []);

  useEffect(() => {
    if (!unsent.count) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsent.count]);

  async function start() {
    setState("starting");
    setError("");
    const conversation = new Conversation(`/api/f/${token}`, {
      question: setQuestion,
      line: (line) => setLines((all) => [...all, line]),
      tree: onTree,
      unsent: (count, stuck) => setUnsent({ count, stuck }),
      speaking: setSpeaking,
    });
    talk.current = conversation;
    conversation.mute(muted);
    try {
      await conversation.start(teller.id, language);
      setState("listening");
    } catch (e) {
      conversation.stop();
      setError(micProblem(e));
      setState("idle");
    }
  }

  function stop() {
    talk.current?.stop();
    setState("idle");
    setQuestion("");
  }

  function toggleMute() {
    talk.current?.mute(!muted);
    setMuted(!muted);
    setQuestion("");
  }

  const name = displayName(teller);
  return (
    <section className="talk" aria-label="Conversation">
      {state === "idle" ? (
        <>
          <label className="check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>
              {name} agrees to be recorded. The recording is kept for the family, and is sent to Sarvam to be written down.
            </span>
          </label>
          <button className="button" onClick={start} disabled={!agreed || unsent.count > 0}>
            Talk with {name}
          </button>
        </>
      ) : (
        <>
          <p className="question" lang={language} aria-live="polite">
            {muted ? "You ask, Vansh listens." : question || (state === "starting" ? "…" : "")}
          </p>
          <p className="state">
            <span className={speaking ? "dot on" : "dot"} />
            {state === "starting" ? "Getting ready" : speaking ? "Listening" : "Go ahead, take your time"}
          </p>
          <div className="buttons">
            <button className="button plain" onClick={toggleMute}>
              {muted ? "Let Vansh ask" : "Mute questions"}
            </button>
            <button className="button plain" onClick={stop}>
              Stop
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {unsent.stuck ? (
        <div role="alert">
          <p className="error">
            {unsent.stuck} {unsent.count === 1 ? "One recording is" : `${unsent.count} recordings are`} still on this phone. Keep this page open.
          </p>
          <button className="button plain" onClick={() => void talk.current?.send()}>
            Send again
          </button>
        </div>
      ) : (
        unsent.count > 0 && <p className="soft">Adding to the tree…</p>
      )}
      {lines.length > 0 && (
        <div className="said soft" lang={language}>
          {lines.map((l) => (
            <p key={l.id}>{l.text}</p>
          ))}
        </div>
      )}
    </section>
  );
}
