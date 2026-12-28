import "server-only";
import type { Word } from "@/lib/family/types";
import { sarvam } from "./client";

interface Response {
  transcript: string;
  language_code: string | null;
  words?: { text: string; start: number | null; end: number | null }[] | null;
}

export interface Transcript {
  text: string;
  language: string | null;
  words: Word[];
}

/** Saaras v4. One piece of speech under 30 seconds, helped by the family names already on the tree. */
export async function transcribe(audio: Blob, language: string, familyNames: string[]): Promise<Transcript> {
  const form = new FormData();
  form.set("file", audio, audio.type === "audio/mpeg" ? "speech.mp3" : "speech.wav");
  form.set("model", "saaras:v4");
  // English words stay in English letters, so that a family can mix the two languages.
  form.set("mode", "codemix");
  form.set("language_code", language);
  form.set("timestamp_granularity", "word");
  const terms = [...new Set(familyNames)].filter((n) => n && n.length <= 64).slice(0, 50);
  if (terms.length) form.set("keyterms", JSON.stringify(terms));

  const res = await sarvam<Response>("/speech-to-text", form);
  const text = res.transcript.trim();
  const words = res.words?.length
    ? res.words.map((w) => ({ w: w.text, start: w.start, end: w.end }))
    : text.split(/\s+/).filter(Boolean).map((w) => ({ w, start: null, end: null }));
  return { text, language: res.language_code, words };
}
