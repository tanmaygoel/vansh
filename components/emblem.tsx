import type { EmblemName } from "@/lib/family/emblems";
import { ART } from "./emblem-art";

/** The object from a person's story, or their initial while nobody has told one. Drawn on a 100 by 100 square. */
export function EmblemArt({ name, initial }: { name: EmblemName | undefined; initial: string }) {
  if (!name) {
    return (
      <text className="initial" x={50} y={69}>
        {initial}
      </text>
    );
  }
  return <g className="art" dangerouslySetInnerHTML={{ __html: ART[name] }} />;
}

/** The first written letter, with the vowel sign that belongs to it. */
export const initialOf = (name: string) => new Intl.Segmenter("hi", { granularity: "grapheme" }).segment(name)[Symbol.iterator]().next().value?.segment ?? "";
