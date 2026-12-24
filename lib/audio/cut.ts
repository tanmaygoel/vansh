const HEADER = 44;

/** Part of one of our own recordings: 16-bit mono WAV with a plain 44-byte header, as `toWav` makes it. */
export function cutWav(wav: ArrayBuffer, start: number, end: number): ArrayBuffer {
  const rate = new DataView(wav).getUint32(24, true);
  const at = (seconds: number) => Math.min(wav.byteLength, HEADER + Math.max(0, Math.round(seconds * rate)) * 2);
  const sound = new Uint8Array(wav.slice(at(start), at(end)));
  const out = new Uint8Array(HEADER + sound.length);
  out.set(new Uint8Array(wav, 0, HEADER));
  out.set(sound, HEADER);
  const view = new DataView(out.buffer);
  view.setUint32(4, 36 + sound.length, true);
  view.setUint32(40, sound.length, true);
  return out.buffer;
}
