/** How long a question waits in silence before it is spoken once more, and then before another is asked. A story is given longer. */
const REPEAT_AFTER = 8_000;
const MOVE_ON_AFTER = 12_000;
const STORY_EXTRA = 8_000;
/** Answers in a row that fit nothing, before something has to change. */
const MISSES = 2;

/**
 * Decides what to do when a question is not getting an answer, so that nobody is left looking at a silent phone.
 * It gives up after one question that met only silence: a phone left on a table must not use up the family's questions.
 */
export class Patience {
  private repeated = false;
  private misses = 0;
  private unheard = 0;

  /** A new question has been asked. */
  asked(): void {
    this.repeated = false;
    this.misses = 0;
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
}
