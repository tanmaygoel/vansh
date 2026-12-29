import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_RATE } from "@/lib/audio/segmenter";
import { Sender } from "@/lib/conversation";
import { teller } from "./helpers";

const seconds = (n: number) => new Float32Array(n * SAMPLE_RATE);

/** Answers like the server: writes down each recording after a second, and reads it a second later. */
function rig(transcribe: (seconds: number) => string) {
  const kept: { id: string; seconds: number; replaces: FormDataEntryValue[] }[] = [];
  const read: string[] = [];
  const talk = { going: false };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    await new Promise((r) => setTimeout(r, 1_000));
    if (!url.endsWith("/clips")) {
      read.push(url.split("/").at(-2)!);
      return Response.json({ tree: teller() });
    }
    const form = init.body as FormData;
    const long = ((form.get("audio") as Blob).size - 44) / 2 / SAMPLE_RATE;
    kept.push({ id: form.get("id") as string, seconds: long, replaces: form.getAll("replaces") });
    return Response.json({ transcript: transcribe(long) });
  });
  const heard = vi.fn();
  const sender = new Sender("/api/f/x", { line() {}, heard, tree() {}, unsent() {}, finished() {} }, () => talk.going);
  return { sender, talk, kept, read, heard, texts: () => heard.mock.calls.map(([h]) => h.text) };
}

describe("an answer said in two parts", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  it("is read once, from one recording that holds both", async () => {
    const { sender, talk, kept, read, texts } = rig((s) => (s > 2 ? "मेरी माँ का नाम सुशीला है" : "मेरी माँ का नाम"));
    sender.add(seconds(2), true);
    talk.going = true;
    await pass(3_000);
    expect(read).toEqual([]);
    talk.going = false;
    sender.add(seconds(1), true);
    await pass(5_000);
    expect(kept.map((k) => k.seconds)).toEqual([2, 3]);
    expect(kept[1]!.replaces).toEqual([kept[0]!.id]);
    expect(read).toEqual([kept[1]!.id]);
    expect(texts()).toEqual(["मेरी माँ का नाम सुशीला है"]);
    expect(sender.isIdle).toBe(true);
  });

  it("does not wait when nobody goes on", async () => {
    const { sender, read } = rig(() => "सुशीला");
    sender.add(seconds(1), true);
    await pass(2_100);
    expect(read).toHaveLength(1);
  });

  it("waits ten seconds at most, so that a television does not hold up a name", async () => {
    const { sender, talk, read } = rig(() => "सुशीला");
    talk.going = true;
    sender.add(seconds(1), true);
    await pass(10_500);
    expect(read).toHaveLength(0);
    await pass(2_000);
    expect(read).toHaveLength(1);
  });

  it("keeps the first part when the sound after it was only noise", async () => {
    const { sender, kept, read, texts } = rig((s) => (s > 1 ? "" : "सुशीला"));
    sender.add(seconds(1), true);
    sender.add(seconds(1), true);
    await pass(6_000);
    expect(read).toEqual([kept[0]!.id]);
    expect(texts()).toEqual(["सुशीला"]);
  });

  it("does not join answers to two questions", async () => {
    const { sender, talk, kept, texts } = rig((s) => (s > 1 ? "सुनीता" : "सुशीला"));
    sender.add(seconds(1), true);
    talk.going = true;
    await pass(1_500);
    sender.seal();
    talk.going = false;
    sender.add(seconds(2), true);
    await pass(6_000);
    expect(kept.map((k) => k.replaces)).toEqual([[], []]);
    expect(texts()).toEqual(["सुशीला", "सुनीता"]);
  });

  it("leaves a long story, an upload, and more than Sarvam takes in pieces", async () => {
    for (const [first, rest, goesOn] of [[9, 3, true], [2, 2, false], [6, 23, true]] as const) {
      const { sender, kept } = rig(() => "कहानी");
      sender.add(seconds(first), goesOn);
      sender.add(seconds(rest), goesOn);
      await pass(8_000);
      expect(kept.map((k) => k.seconds)).toEqual([first, rest]);
    }
  });

  it("joins a third part too, and names every part it replaces", async () => {
    const { sender, kept, read } = rig(() => "नाम");
    for (let i = 0; i < 3; i++) sender.add(seconds(1), true);
    await pass(8_000);
    expect(kept.map((k) => k.seconds)).toEqual([1, 2, 3]);
    expect(kept[2]!.replaces).toEqual([kept[1]!.id, kept[0]!.id]);
    expect(read).toEqual([kept[2]!.id]);
  });
});
