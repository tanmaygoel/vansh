/**
 * Anyone can start a family, so these limits keep one visitor from using up the Sarvam credits.
 * They start again at midnight in India. A call is one request that uses Sarvam: each piece of speech
 * between two pauses takes two, and each question takes one, so an answer is about eight.
 */
export const LIMITS = {
  /** Calls for one family. */
  familyCalls: 200,
  /** Calls for the whole site. More than one network can use up through its families. */
  siteCalls: 1500,
  /** Families started from one network. Phones on the same mobile company, or one office, can share a network. */
  familiesPerVisitor: 6,
};

export type Limits = typeof LIMITS;
/** Which limit was reached. */
export type Reached = "family" | "site";

const MESSAGES: Record<Reached, string> = {
  family: "That is all Vansh can hear from this family today. The tree is saved at this link. Please come back tomorrow.",
  site: "Vansh has talked to as many families as it can today. The tree is saved at this link. Please come back tomorrow.",
};

export class LimitReached extends Error {
  constructor(which: Reached) {
    super(MESSAGES[which]);
  }
}
