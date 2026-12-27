/** Lets a visitor talk to Vansh without the passcode, inside a fixed budget of Sarvam calls. */
export const TRIAL = {
  on: true,
  /** Calls to Sarvam per trial. Each piece of speech between two pauses takes two, and each question takes one. */
  uses: 100,
  aDay: 10,
  total: 10,
};

export class TrialOver extends Error {
  constructor() {
    super("This trial is finished. The family tree stays at this link.");
  }
}
