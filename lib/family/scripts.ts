import "server-only";
import type { Language } from "@/lib/languages";
import { transliterate } from "@/lib/sarvam/transliterate";
import type { Person } from "./types";

const isLatin = (name: string) => !/(?!\p{Script=Latin})\p{L}/u.test(name);

/** "Pushpa" comes back as पुष्प. A woman's name that ends in "a" ends in ा. */
export const closeEnd = (latin: string, native: string, gender: Person["gender"]): string =>
  gender === "f" && /[^a]a$/i.test(latin.trim()) && /[क-ह]़?$/.test(native) ? `${native}ा` : native;

/**
 * Gives each named person their name in both scripts, so that a tree is never half Hindi and half English:
 * a name typed in English and one heard in Hindi are shown the same way.
 */
export async function inBothScripts(people: Person[], language: Language, write = transliterate): Promise<void> {
  const own: Language = language === "en-IN" ? "hi-IN" : language;
  await Promise.all(
    people.map(async (p) => {
      const { native, latin } = p.names;
      if (p.is_placeholder || !(native || latin)) return;
      try {
        if (!native || isLatin(native)) p.names = { latin: latin ?? native, native: closeEnd((latin ?? native)!, await write((latin ?? native)!, "en-IN", own), p.gender) };
        else if (!latin || !isLatin(latin)) p.names = { native, latin: await write(native, own, "en-IN") };
      } catch {
        // The name is still right in one script. A relative can add the other.
      }
    }),
  );
}
