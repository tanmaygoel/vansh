import "server-only";
import { sarvam } from "./client";

const HINDI_VOICE = "ishita_hi_ads";
/** Bulbul's default persona. */
const DEFAULT_VOICE = "shubh_enhi_ads";

/** Bulbul v4 Flash. Returns an MP3. */
export async function speak(text: string, language: string, voice?: string): Promise<Buffer> {
  const res = await sarvam<{ audios: string[] }>("/text-to-speech", {
    text,
    language_code: language,
    model: "bulbul:v4-flash",
    speaker: voice ?? (language === "hi-IN" ? HINDI_VOICE : DEFAULT_VOICE),
    pace: 0.95,
    output_audio_codec: "mp3",
  });
  const audio = res.audios[0];
  if (!audio) throw new Error("Bulbul sent no audio.");
  return Buffer.from(audio, "base64");
}
