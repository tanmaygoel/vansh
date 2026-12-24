import "server-only";
import { sarvam } from "./client";

export interface YesNo {
  question: string;
  yes: string;
  no: string;
}

/** Sarvam Prism. Gives the probability, from 0 to 1, that the answer to each question is yes. */
export async function probabilities(state: string, questions: YesNo[]): Promise<number[]> {
  if (questions.length === 0) return [];
  const res = await sarvam<{ answers: Record<string, { noul: number }> }>(
    "/v2/systemone",
    {
      model: "sarvam-prism",
      state,
      questions: Object.fromEntries(
        questions.map((q, i) => [`q${i}`, { type: "noul", instructions: q.question, criteria: { true: q.yes, false: q.no } }]),
      ),
    },
    8_000,
  );
  return questions.map((_, i) => {
    const p = res.answers[`q${i}`]?.noul;
    if (typeof p !== "number") throw new Error("Sarvam Prism left a question unanswered.");
    return p;
  });
}
