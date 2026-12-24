import { normalise } from "@/lib/family/names";
import type { Word } from "@/lib/family/types";

/**
 * Gives the words of a known text the times at which a speech model heard them.
 * The model may spell or split a word differently, so words are lined up in order first,
 * and any left over share the gap between their neighbours.
 */
export function align(text: string, heard: Word[]): Word[] {
  const words = text.split(/\s+/).filter(Boolean);
  const timed = heard.filter((h) => h.start !== null && h.end !== null);
  const [a, b] = [words.map(normalise), timed.map((h) => normalise(h.w))];
  const best = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      best[i]![j] = a[i] === b[j] ? best[i + 1]![j + 1]! + 1 : Math.max(best[i + 1]![j]!, best[i]![j + 1]!);
    }
  }
  const out: Word[] = words.map((w) => ({ w, start: null, end: null }));
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) [out[i]!.start, out[i]!.end, i, j] = [timed[j]!.start, timed[j]!.end, i + 1, j + 1];
    else if (best[i + 1]![j]! >= best[i]![j + 1]!) i++;
    else j++;
  }
  const last = timed.at(-1)?.end;
  if (last == null) return out;
  for (let i = 0; i < out.length; i++) {
    if (out[i]!.start !== null) continue;
    let until = i;
    while (until < out.length && out[until]!.start === null) until++;
    const from = i ? out[i - 1]!.end! : 0;
    const to = Math.max(from, until < out.length ? out[until]!.start! : last);
    const each = (to - from) / (until - i);
    for (let k = i; k < until; k++) [out[k]!.start, out[k]!.end] = [from + each * (k - i), from + each * (k - i + 1)];
    i = until;
  }
  return out;
}
