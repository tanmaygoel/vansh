import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_RATE } from "@/lib/audio/segmenter";
import { Conversation, type Heard } from "@/lib/conversation";
import { teller } from "./helpers";

/** A whole conversation with a made-up microphone, loudspeaker and server. */
async function rig({ said = [], results = [], byTap = false, before = false }: { said?: string[]; results?: Heard["result"][]; byTap?: boolean; before?: boolean } = {}) {
  const questions: Record<string, unknown>[] = [];
  const clips: { seconds: number; question: FormDataEntryValue | null }[] = [];
  const read: unknown[] = [];
  const tracks: { readyState: string; stop: () => void }[] = [];
  const listeners = new Map<string, () => void>();
  const seen = { spoken: 0, byTap: vi.fn() };
  let mic: { port: { onmessage: (e: { data: Float32Array }) => void } } | undefined;
  const node = () => ({ connect: (x: unknown) => x, disconnect() {}, frequency: {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, start() {}, stop() {} });
  vi.stubGlobal("AudioContext", class {
    sampleRate = SAMPLE_RATE;
    currentTime = 0;
    audioWorklet = { addModule: async () => {} };
    resume = async () => {};
    close = async () => {};
    createMediaStreamSource = node;
    createOscillator = node;
    createGain = node;
    decodeAudioData = async () => ({ duration: 1 });
    createBufferSource = () => {
      const source = { ...node(), onended: () => {}, start() { seen.spoken++; setTimeout(() => source.onended(), 1_000); }, stop() { source.onended(); } };
      return source;
    };
  });
  vi.stubGlobal("AudioWorkletNode", class { port = { onmessage: () => {} }; constructor() { mic = this as never; } });
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: async () => {
    await new Promise((r) => setTimeout(r, 300));
    const track = { readyState: "live", stop() { track.readyState = "ended"; } };
    tracks.push(track);
    return { getTracks: () => [track], getAudioTracks: () => [track] };
  } } });
  vi.stubGlobal("document", { hidden: false, addEventListener: (type: string, run: () => void) => listeners.set(type, run), removeEventListener() {} });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const body = init.body instanceof FormData ? null : JSON.parse((init.body as string) ?? "{}");
    // Counted when it is asked for, not when the reply arrives.
    const asked = url.endsWith("/question") ? questions.push(body) : 0;
    await new Promise((r) => setTimeout(r, 800));
    if (url.endsWith("/sessions")) return Response.json({ id: "s" });
    if (url.endsWith("/understand")) {
      read.push(body.question);
      return Response.json({ tree: teller(), heard: results.shift() ?? "learned" });
    }
    if (url.endsWith("/clips")) {
      const form = init.body as FormData;
      clips.push({ seconds: ((form.get("audio") as Blob).size - 44) / 2 / SAMPLE_RATE, question: form.get("question") });
      return Response.json({ transcript: said.shift() ?? "" });
    }
    return Response.json(body.say ? { text: "tap", audio: "AA==" } : { id: `q${asked}`, text: "?", audio: "AA==" });
  });
  const talk = new Conversation("/api/f/x", { line() {}, heard() {}, tree() {}, unsent() {}, finished() {}, question() {}, phase() {}, byTap: seen.byTap });
  if (byTap) talk.tapToTalk(true);
  /** Lets time pass while the room is loud or quiet. */
  const room = async (seconds: number, loud: boolean | number = false) => {
    for (let t = 0; t < seconds * 10; t++) {
      mic?.port.onmessage({ data: new Float32Array(SAMPLE_RATE / 10).map((_, i) => Number(loud && (loud === true ? 0.2 : loud)) * Math.sin(i)) });
      await vi.advanceTimersByTimeAsync(100);
    }
  };
  void talk.start("me", "hi-IN");
  await room(5, before);
  return { talk, room, questions, clips, read, tracks, seen, back: () => listeners.get("visibilitychange")!() };
}

describe("a whole conversation", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("asks the next question after an answer", async () => {
    const { room, questions, read, seen } = await rig({ said: ["कैलाश"] });
    await room(1, true);
    await room(7);
    expect(read).toEqual(["q1"]);
    expect(questions).toHaveLength(2);
    expect(seen.spoken).toBe(2);
  });

  it("asks the next question although a television goes on talking", async () => {
    const { room, questions, seen } = await rig({ said: ["कैलाश"], results: ["learned", "nothing", "nothing"] });
    await room(2, true);
    await room(14, 0.055);
    expect(questions.length).toBeGreaterThanOrEqual(2);
    expect(seen.spoken).toBeGreaterThanOrEqual(2);
  });

  it("speaks the first question although a television is on already, and knows what is answered", async () => {
    const { room, clips, read, seen } = await rig({ said: ["कैलाश"], before: true });
    expect(seen.spoken).toBe(1);
    await room(1, true);
    await room(6);
    expect(read).toEqual(["q1"]);
    expect(clips[0]!.question).toBe("q1");
  });

  it("still waits for the person who answers, when they speak more softly than before", async () => {
    const { room, seen } = await rig({ said: ["रमेश", "और दिनेश"] });
    await room(1, true);
    await room(2.4);
    await room(6, 0.09);
    expect(seen.spoken).toBe(1);
  });

  it("does not take the end of one answer for the answer to a question nobody has heard", async () => {
    const { room, questions, clips, read, seen } = await rig({ said: ["रमेश", "और दिनेश"] });
    await room(1, true);
    while (questions.length < 2) await room(0.1);
    // The next question is on its way when they go on.
    await room(1.5, true);
    await room(8);
    expect(read).toEqual(["q1", "q1"]);
    expect(questions[2]).toMatchObject({ late: true });
    // The first question, and the one that was asked afresh. The one in between was never spoken.
    expect(seen.spoken).toBe(2);
  });

  it("puts a third name where the first two went", async () => {
    const { room, questions, read, seen } = await rig({ said: ["रमेश", "और सुरेश", "और सुनीता"] });
    await room(1, true);
    while (questions.length < 2) await room(0.1);
    await room(1.5, true);
    await room(1.3);
    // The second question has arrived by now, but was not spoken.
    await room(1, true);
    await room(10);
    expect(new Set(read)).toEqual(new Set(["q1"]));
    expect(seen.spoken).toBe(2);
  });

  it("does not leave a question while it is being answered after a tap", async () => {
    const { talk, room, clips, questions } = await rig({ said: ["", "", "मेरे पिताजी कैलाश"], byTap: true });
    talk.talk();
    await room(0.5, true);
    await room(1.5);
    await room(0.5, true);
    await room(1.5);
    await room(4, true);
    await room(8);
    expect(Math.max(...clips.map((c) => c.seconds))).toBeGreaterThan(3.5);
    expect(questions.some((q) => q.unanswered)).toBe(false);
  });

  it("goes on when nobody taps a second time", async () => {
    const { talk, room, questions } = await rig({ said: ["कैलाश"], byTap: true });
    talk.talk();
    await room(1, true);
    await room(12);
    expect(questions).toHaveLength(2);
  });

  it("closes the microphone in the end in a room that is never quiet", async () => {
    const { talk, room, clips, questions } = await rig({ said: ["कैलाश"], byTap: true });
    talk.talk();
    await room(45, true);
    expect(clips.length).toBeLessThanOrEqual(2);
    expect(questions.length).toBeGreaterThan(1);
  });

  it("changes to tap to speak when the room makes sounds without words", async () => {
    const { room, clips, seen } = await rig();
    for (let i = 0; i < 24; i++) {
      await room(1, true);
      await room(4);
    }
    expect(seen.byTap).toHaveBeenCalledWith(true);
    expect(clips).toHaveLength(3);
  });

  it("does the same for a noise that never stops", async () => {
    const { room, clips, seen } = await rig();
    await room(60, true);
    expect(seen.byTap).toHaveBeenCalledWith(true);
    expect(clips.length).toBeLessThanOrEqual(2);
  });

  it("still repeats a question while a horn sounds now and then", async () => {
    const { room, seen } = await rig();
    await room(1, true);
    await room(4);
    await room(1, true);
    await room(6);
    expect(seen.spoken).toBeGreaterThanOrEqual(2);
  });

  it("keeps what is being said when it changes to tap to speak", async () => {
    const { room, clips, seen } = await rig({ said: ["बारिश", "क्रिकेट", "मेरे पिताजी कैलाश"], results: ["nothing", "nothing", "learned"] });
    await room(1, true);
    await room(4);
    await room(1, true);
    await room(2.2);
    // The right answer starts just before the second one turns out to be nothing.
    await room(3, true);
    await room(5);
    expect(clips).toHaveLength(3);
    expect(clips[2]!.seconds).toBeGreaterThan(2.5);
    expect(seen.byTap).not.toHaveBeenCalled();
  });

  it("hears a long answer to its end during the change to tap to speak", async () => {
    const { room, clips, seen } = await rig({ said: ["बारिश", "क्रिकेट", "मेरे पिताजी कैलाश"], results: ["nothing", "nothing", "learned"] });
    await room(1, true);
    await room(4);
    await room(1, true);
    await room(2.2);
    await room(12, true);
    await room(8);
    expect(seen.byTap).toHaveBeenCalledWith(true);
    expect(clips.slice(2).reduce((sum, c) => sum + c.seconds, 0)).toBeGreaterThan(11.5);
  });

  it("says the question again after a locked screen, and leaves no microphone on", async () => {
    const { talk, room, seen, tracks, back } = await rig();
    await room(60);
    const before = seen.spoken;
    back();
    await room(3);
    expect(seen.spoken).toBe(before + 1);
    tracks[0]!.stop();
    back();
    back();
    await room(3);
    expect(tracks).toHaveLength(2);
    talk.stop();
    expect(tracks.every((t) => t.readyState === "ended")).toBe(true);
  });

  it("asks again when Vansh takes over from a relative", async () => {
    const { talk, room, questions } = await rig();
    talk.mute(true);
    await room(20);
    expect(questions).toHaveLength(1);
    talk.mute(false);
    await room(3);
    expect(questions[1]).toMatchObject({ late: true });
  });
});
