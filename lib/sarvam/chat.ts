import "server-only";
import { sarvam } from "./client";

export interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

interface Response {
  choices: { finish_reason: string; message: { content: string | null } }[];
}

/** Sarvam 105B. The JSON shape goes in the prompt, not response_format, and is checked in code. */
export async function chat(messages: Message[], options: { maxTokens: number; temperature?: number }): Promise<string> {
  const res = await sarvam<Response>("/v2/chat/completions", {
    model: "sarvam-105b",
    messages,
    // Thinking is on by default. It used the whole token limit on one sentence and took 14 seconds.
    reasoning_effort: "none",
    temperature: options.temperature ?? 0.2,
    max_tokens: options.maxTokens,
  });
  const choice = res.choices[0];
  if (!choice?.message.content) throw new Error(`Sarvam 105B sent no text (${choice?.finish_reason ?? "no choice"}).`);
  return choice.message.content;
}
