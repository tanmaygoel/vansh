/** Lets a visitor talk to Vansh without the passcode, inside a fixed budget of Sarvam calls. */
export const TRIAL = {
  on: false,
  /** Calls to Sarvam per trial. One answer takes three: write it down, understand it, ask the next question. */
  uses: 24,
  aDay: 15,
  total: 40,
};

export class TrialOver extends Error {
  constructor() {
    super("This trial is finished. The family tree stays at this link.");
  }
}
