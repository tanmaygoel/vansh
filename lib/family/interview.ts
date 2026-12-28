import "server-only";
import { ENGLISH_NAMES, type Language } from "@/lib/languages";
import { chat } from "@/lib/sarvam/chat";
import type { Gap } from "./gaps";
import { normalise } from "./names";

const MAX_WORDS = 15;

const SYSTEM = `You are a warm, patient interviewer recording an Indian family's history from an elder.
Write the one question to ask next. Reply with the question only: no quotes, no notes.
- At most ${MAX_WORDS - 1} words, in simple everyday spoken language, in the script of the language asked for.
- Respectful: "aap", never "tum". Use the family's own relation words.
- Follow on from what was just said when you can. Ask one thing only.
- Never repeat a question that was already asked, even in other words.
Good questions: "आपके दादाजी का नाम क्या था?" "रमेश जी की कोई बात याद है?" "आपकी नानी किस गाँव से थीं?"`;

export interface InterviewState {
  language: Language;
  gaps: Gap[];
  /** Something the last answer left unclear. It is asked before anything new. */
  unclear: string | null;
  asked: string[];
  /** True before anything has been asked or said. */
  opening: boolean;
  recent: string[];
}

export function isUsable(question: string, asked: string[]): boolean {
  const words = question.trim().split(/\s+/).filter(Boolean).length;
  return words > 0 && words <= MAX_WORDS && !asked.some((q) => normalise(q) === normalise(question));
}

/** The next question to speak, or null when a good one could not be written. Silence beats repeating. */
export async function nextQuestion(s: InterviewState): Promise<{ text: string; about: string | null } | null> {
  if (s.unclear && s.language === "hi-IN" && isUsable(s.unclear, s.asked)) return { text: s.unclear, about: null };

  const goal = s.unclear
    ? `Say this same question in ${ENGLISH_NAMES[s.language]}, in simple words, with nothing added and names in the letters of that language: ${s.unclear}`
    : s.opening
      ? "This is the first question. Ask something easy and pleasant about where they were born and who was at home."
      : `Pick the most natural one of these to ask about:\n${s.gaps.slice(0, 6).map((g) => `- ${g.missing}`).join("\n") || "- any childhood memory"}`;
  const prompt = [
    `Language: ${ENGLISH_NAMES[s.language]}`,
    s.recent.length ? `Just said:\n${s.recent.join("\n")}` : "",
    s.asked.length ? `Already asked:\n${s.asked.map((q) => `- ${q}`).join("\n")}` : "",
    goal,
  ];

  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await chat(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: prompt.filter(Boolean).join("\n\n") },
      ],
      { maxTokens: 200, temperature: 0.3 },
    );
    const text = reply.trim().replace(/^["“']|["”']$/g, "").trim();
    if (isUsable(text, s.asked)) return { text, about: null };
    prompt.push(`"${text}" is too long or was already asked. Write a different, shorter one.`);
  }
  return null;
}
