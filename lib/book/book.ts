import { layoutTree } from "@/lib/family/layout";
import { hasRelations, relationsFrom, type RelationLanguage } from "@/lib/family/relations";
import { displayName, nativeName, type Person, type Story, type Tree } from "@/lib/family/types";

export interface Telling {
  id: string;
  /** As it was told, then in the other language when there is one. */
  texts: { language: string; text: string }[];
  teller: string;
  tellerNative: string;
  /** Where the QR code goes. Null when the story was typed. */
  listen: string | null;
}

export interface Chapter {
  person: Person;
  native: string;
  latin: string;
  /** What the reader calls them. Null for the reader. */
  relation: { native: string; english: string | null } | null;
  facts: string[];
  tellings: Telling[];
  /** Others whose chapter holds a story that this person is in too. */
  alsoIn: string[];
}

export interface Book {
  family: string;
  reader: string;
  tellers: string[];
  chapters: Chapter[];
  /** People nobody has told a story about yet. */
  untold: Chapter[];
}

export interface BookInput {
  family: string;
  tree: Tree;
  reader: string;
  /** The family's language for relation words. English is printed beside it. */
  language: RelationLanguage;
  stories: Story[];
  tellerOf: (story: Story) => string;
  otherText: (story: Story) => { language: string; text: string } | null;
  listen: (story: Story) => string | null;
}

/** Every named person, oldest generation first. Each story is printed once, with the first person it is about. */
export function makeBook({ family, tree, reader, language, stories, tellerOf, otherText, listen }: BookInput): Book {
  const { nodes, waiting } = layoutTree(tree, reader);
  const people = [...nodes.toSorted((a, b) => a.y - b.y || a.x - b.x).map((n) => n.person), ...waiting].filter((p) => !p.is_placeholder);
  const byId = new Map(people.map((p) => [p.id, p]));
  const nameOf = (id: string) => (byId.has(id) ? displayName(byId.get(id)!) : "");
  const nativeOf = (id: string) => (byId.has(id) ? nativeName(byId.get(id)!) : "");
  const homeOf = (s: Story) => s.people.find((id) => byId.has(id));
  const [own, english] = [relationsFrom(tree, reader, language), relationsFrom(tree, reader, "en-IN")];

  const all = people.map((person): Chapter => {
    const [h, e] = [own.get(person.id), english.get(person.id)];
    const years = person.birth_year || person.death_year ? `${person.birth_year ?? "?"} to ${person.death_year ?? (person.living === false ? "?" : "now")}` : "";
    return {
      person,
      native: nativeName(person),
      latin: displayName(person),
      relation: h && e ? { native: h.native, english: h.native === e.native ? null : e.native } : null,
      facts: [person.nicknames.length ? `Also called ${person.nicknames.join(", ")}` : "", person.place ?? "", years].filter(Boolean),
      tellings: stories
        .filter((s) => homeOf(s) === person.id)
        .map((s) => {
          const other = otherText(s);
          return { id: s.id, texts: [{ language: s.language, text: s.text }, ...(other ? [other] : [])], teller: nameOf(tellerOf(s)), tellerNative: nativeOf(tellerOf(s)), listen: listen(s) };
        }),
      alsoIn: [...new Set(stories.filter((s) => s.people.includes(person.id) && homeOf(s) !== person.id).flatMap((s) => homeOf(s) ?? []))].map(nameOf),
    };
  });
  return {
    family,
    reader: nameOf(reader),
    tellers: [...new Set(stories.map((s) => nameOf(tellerOf(s))).filter(Boolean))],
    chapters: all.filter((c) => c.tellings.length || c.alsoIn.length),
    untold: all.filter((c) => !c.tellings.length && !c.alsoIn.length),
  };
}

/** The first language of the family that has relation words here. */
export const wordsFor = (language: string | undefined): RelationLanguage => (language && hasRelations(language) ? language : "hi-IN");

/** Stories are printed as told and in one other language: English, or Hindi when they were told in English. */
export const otherLanguage = (language: string) => (language === "en-IN" ? "hi-IN" : "en-IN");
