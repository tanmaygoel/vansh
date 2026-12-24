import { SAMPLE_RATE } from "./segmenter";

/** Brings the microphone's own rate down to 16 kHz by averaging, keeping its place between chunks. */
export function downsampler(fromRate: number): (chunk: Float32Array) => Float32Array {
  const ratio = fromRate / SAMPLE_RATE;
  let held = new Float32Array(0);
  let offset = 0;
  return (chunk) => {
    const input = new Float32Array(held.length + chunk.length);
    input.set(held);
    input.set(chunk, held.length);
    const out: number[] = [];
    let at = offset;
    for (; at + ratio <= input.length; at += ratio) {
      const start = Math.floor(at);
      const end = Math.max(start + 1, Math.floor(at + ratio));
      let sum = 0;
      for (let i = start; i < end; i++) sum += input[i]!;
      out.push(sum / (end - start));
    }
    const used = Math.min(Math.floor(at), input.length);
    held = input.slice(used);
    offset = at - used;
    return Float32Array.from(out);
  };
}

/** 16-bit mono WAV. */
export function toWav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 0x7fff, true));
  return new Blob([view.buffer as ArrayBuffer], { type: "audio/wav" });
}
