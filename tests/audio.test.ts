import { describe, expect, it } from "vitest";
import { SAMPLE_RATE, Segmenter } from "@/lib/audio/segmenter";
import { downsampler, toWav } from "@/lib/audio/wav";

const tone = (seconds: number, level = 0.2) =>
  Float32Array.from({ length: seconds * SAMPLE_RATE }, (_, i) => Math.sin(i / 5) * level);
const hush = (seconds: number) => tone(seconds, 0.001);

function pieces(...parts: Float32Array[]): number[] {
  const out: number[] = [];
  const s = new Segmenter((p) => out.push(p.length / SAMPLE_RATE));
  for (const part of parts) for (let i = 0; i < part.length; i += 700) s.push(part.slice(i, i + 700));
  s.flush();
  return out;
}

describe("Segmenter", () => {
  it("cuts at a pause", () => {
    const out = pieces(hush(1), tone(2), hush(1), tone(3), hush(1));
    expect(out).toHaveLength(2);
    expect(out[0]).toBeCloseTo(2.5, 0);
  });
  it("does not cut at a short breath", () => {
    expect(pieces(hush(1), tone(2), hush(0.4), tone(2), hush(1))).toHaveLength(1);
  });
  it("waits while a speaker looks for a name", () => {
    expect(pieces(hush(1), tone(2), hush(0.9), tone(2), hush(1.5))).toHaveLength(1);
  });
  it("cuts at a short breath once the piece is long", () => {
    expect(pieces(hush(1), tone(9), hush(0.4), tone(2), hush(1))).toHaveLength(2);
  });
  it("never sends more than 30 seconds, and loses nothing", () => {
    const out = pieces(hush(1), tone(70), hush(1));
    expect(Math.max(...out)).toBeLessThan(30);
    expect(out.reduce((a, b) => a + b)).toBeGreaterThan(69.8);
  });
  it("hears the end of an answer over a television", () => {
    const over = (seconds: number, level: number) => tone(seconds, level).map((x, i) => x + Math.sin(i / 7) * 0.02);
    const out = pieces(tone(1, 0.02), over(2, 0.2), tone(4, 0.02));
    expect(out).toHaveLength(1);
    expect(out[0]).toBeLessThan(4.6);
  });
  it("still hears a softer relative who answers later", () => {
    expect(pieces(hush(1), tone(2, 0.3), hush(6), tone(2, 0.05), hush(1.5))).toHaveLength(2);
  });
  it("keeps a last word that is said softly", () => {
    const [length] = pieces(hush(1), tone(2, 0.3), tone(0.5, 0.05), hush(2));
    expect(length).toBeGreaterThan(2.6);
  });
  it("ignores silence and a single knock", () => {
    expect(pieces(hush(2), tone(0.1), hush(2))).toEqual([]);
  });
  it("does not lose a short हाँ", () => {
    expect(pieces(hush(2), tone(0.22), hush(2))).toHaveLength(1);
  });
  it("sends the last words when stopped mid-sentence", () => {
    expect(pieces(hush(1), tone(1))).toHaveLength(1);
  });
});

describe("sound conversion", () => {
  it.each([44_100, 48_000, 16_000])("brings %i Hz to 16 kHz without drifting", (rate) => {
    const down = downsampler(rate);
    let total = 0;
    for (let i = 0; i < 100; i++) total += down(new Float32Array(2048)).length;
    expect(Math.abs(total - (204_800 / rate) * SAMPLE_RATE)).toBeLessThan(2);
  });
  it("writes a WAV header that matches its data", async () => {
    const view = new DataView(await toWav(new Float32Array(160)).arrayBuffer());
    expect(view.byteLength).toBe(44 + 320);
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint32(40, true)).toBe(320);
  });
});
