/** How long a question waits in silence before it is spoken once more, and then before another is asked. A story is given longer. */
const REPEAT_AFTER = 8_000;
const MOVE_ON_AFTER = 12_000;
const STORY_EXTRA = 8_000;
/** Answers in a row that fit nothing, before something has to change. */
const MISSES = 2;
/** Sounds in a row with no words in them. One may be a cough. A long one is the room itself. */
const NOISES = 3;
export const LONG_NOISE = 8;

/**
 * Decides what to do when a question is not getting an answer, so that nobody is left looking at a silent phone.
 * It gives up after one question that met only silence: a phone left on a table must not use up the family's questions.
 */
export class Patience {
  private repeated = false;
  private misses = 0;
  private unheard = 0;
  private noises = 0;

  /** A new question has been asked. */
  asked(): void {
    this.repeated = false;
    this.misses = 0;
    this.noises = 0;
  }

  /** The page was opened again, so somebody is there and may have forgotten the question. */
  returned(): void {
    this.repeated = false;
    this.unheard = 0;
  }

  /** Words were heard, so somebody is there. */
  heard(): void {
    this.unheard = 0;
  }

  /** `quiet` is how long nobody has spoken since it became their turn. */
  silence(quiet: number, isStory: boolean): "repeat" | "move on" | null {
    const extra = isStory ? STORY_EXTRA : 0;
    if (!this.repeated && quiet >= REPEAT_AFTER + extra) {
      this.repeated = true;
      return "repeat";
    }
    if (this.repeated && this.unheard === 0 && quiet >= MOVE_ON_AFTER + extra) {
      this.unheard++;
      return "move on";
    }
    return null;
  }

  /** Something was said that did not fit the question. In a loud room this is the television. */
  missed(byTap: boolean): "tap" | "move on" | null {
    if (++this.misses < MISSES) return null;
    this.misses = 0;
    return byTap ? "move on" : "tap";
  }

  /** A sound came in with no words in it: a fan, a horn, a pressure cooker. */
  noise(seconds: number, byTap: boolean): "tap" | "move on" | null {
    // Somebody pressed the button to speak, so this was meant as an answer.
    if (byTap) return this.missed(true);
    this.noises += seconds >= LONG_NOISE ? NOISES : 1;
    if (this.noises < NOISES) return null;
    this.noises = 0;
    return "tap";
  }
}
