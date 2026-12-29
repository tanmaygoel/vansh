import { z } from "zod";
import { isNotAName, ownRelation, parentLinkProblem, relationProblem, siblingByAge, toRelationWord } from "./heard-words";
import { quotedIn } from "./names";
import { genderOf, RELATION_WORDS } from "./words";
import { commonYear } from "./years";

/** The change list the language model returns after reading one piece of speech. */
const evidence = z.string().min(1).max(600);
const ref = z.string().min(1).max(40);
const year = z.number().int().min(1700).max(2100).nullish();

const facts = {
  nicknames: z.array(z.string().min(1).max(60)).max(5).nullish(),
  gender: z.enum(["m", "f"]).nullish(),
  living: z.boolean().nullish(),
  place: z.string().max(80).nullish(),
  birth_year: year,
  death_year: year,
};

const changeSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("add_person"),
    temp_id: ref,
    /** Exactly as written in the transcript. */
    name: z.string().min(1).max(80),
    name_latin: z.string().min(1).max(80),
    ...facts,
    evidence,
  }),
  z.object({ op: z.literal("update_person"), person: ref, ...facts, evidence }),
  z.object({
    op: z.literal("add_relation"),
    /** `person` is the `word` of `of`: "mere tau Ramesh" is person Ramesh, word tau, of the speaker. */
    person: ref,
    word: z.preprocess(toRelationWord, z.enum(RELATION_WORDS)),
    of: ref,
    evidence,
  }),
  z.object({
    op: z.literal("add_link"),
    type: z.enum(["parent_of", "spouse_of"]),
    from: ref,
    to: ref,
    evidence,
  }),
  z.object({ op: z.literal("same_person"), a: ref, b: ref, evidence }),
  /** Corrections: another name, another relation, or nobody the family knows. */
  z.object({ op: z.literal("rename_person"), person: ref, name: z.string().min(1).max(80), name_latin: z.string().min(1).max(80), evidence }),
  z.object({ op: z.literal("move_person"), person: ref, word: z.preprocess(toRelationWord, z.enum(RELATION_WORDS)), of: ref, evidence }),
  z.object({ op: z.literal("remove_person"), person: ref, evidence }),
  z.object({ op: z.literal("set_order"), older: ref, younger: ref, evidence }),
  z.object({
    op: z.literal("add_story"),
    about: z.array(ref).min(1).max(12),
    text: z.string().min(1).max(4000),
    evidence_start_word: z.number().int().min(0),
    evidence_end_word: z.number().int().min(0),
  }),
]);

/** `again` marks a second marriage that the speaker has said yes to. It is not in the schema, so a model cannot set it. */
export type Change = z.infer<typeof changeSchema> & { again?: true };

const unsureSchema = z.object({ question: z.string().min(1).max(200), about: ref.nullish() });
export type Unsure = z.infer<typeof unsureSchema>;

export interface CheckedChanges {
  changes: Change[];
  unsure: Unsure[];
  /** Plain sentences the model can act on when asked to try again. */
  problems: string[];
}

export interface CheckContext {
  transcript: string;
  /** Earlier pieces and the question just asked. A name may come from here; evidence may not. */
  recent: string[];
  wordCount: number;
  /** Ids of people already on the tree, as shown to the model. */
  known: Set<string>;
  teller: string;
  /** The question asked for names, so a name on its own is already placed. */
  asksForNames?: boolean;
}

const said = (words: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${words})(?![\\p{L}\\p{M}])`, "iu");
const DENIES = "नहीं|नही|nahi|nahin|no|not|isn't|wrong|galat|गलत|ग़लत";
/** What must have been said before something already on the tree is changed. The model is too ready to remove people. */
const NEEDED: Partial<Record<Change["op"], RegExp>> = {
  rename_person: said(`${DENIES}|नाम|naam|name|called`),
  move_person: said(DENIES),
  remove_person: said("हटा|हटाओ|हटाइए|हटा दो|निकाल|निकालो|निकालिए|मिटा|मिटाओ|मिटाइए|hata|hatao|hataiye|nikalo|remove|delete|take \\S+(?: \\S+)? off|no such person|nobody called|ऐसा कोई नहीं|ऐसे कोई नहीं|नाम का कोई नहीं"),
};

export const asksToRemove = (transcript: string) => NEEDED.remove_person!.test(transcript);

/** Finds the JSON object in a reply that may have a code fence or stray words around it. */
export function parseReply(reply: string): unknown {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The reply has no JSON object.");
  return JSON.parse(reply.slice(start, end + 1));
}

function refsOf(c: Change): string[] {
  switch (c.op) {
    case "add_person":
      return [];
    case "update_person":
    case "rename_person":
    case "remove_person":
      return [c.person];
    case "add_relation":
    case "move_person":
      return [c.person, c.of];
    case "add_link":
      return [c.from, c.to];
    case "same_person":
      return [c.a, c.b];
    case "set_order":
      return [c.older, c.younger];
    case "add_story":
      return c.about;
  }
}

/**
 * Keeps only changes that are well formed, point at real people and quote words
 * the speaker actually said. Everything else is reported, never saved.
 */
export function checkChanges(raw: unknown, ctx: CheckContext): CheckedChanges {
  const problems: string[] = [];
  const body = (raw && typeof raw === "object" ? raw : {}) as { changes?: unknown; unsure?: unknown };
  if (!Array.isArray(body.changes)) {
    return { changes: [], unsure: [], problems: ['"changes" must be a list.'] };
  }

  const wellFormed: { change: Change; at: string }[] = [];
  body.changes.slice(0, 60).forEach((item, i) => {
    const at = `changes[${i}]`;
    const parsed = changeSchema.safeParse(item);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path.join(".") || "item";
      const given = item && typeof item === "object" ? JSON.stringify((item as Record<string, unknown>)[field]) : undefined;
      const message = field === "word" ? "is not one of the relation words listed above." : (issue?.message ?? "is not valid");
      problems.push(`${at}: ${field} ${given ?? ""} ${message}`);
      return;
    }
    const change = parsed.data;
    if (change.op === "add_story") {
      if (change.evidence_end_word < change.evidence_start_word || change.evidence_end_word >= ctx.wordCount) {
        problems.push(`${at}: the word range must lie inside words 0 to ${ctx.wordCount - 1}.`);
        return;
      }
    } else if (!quotedIn(change.evidence, ctx.transcript)) {
      problems.push(`${at}: evidence "${change.evidence}" is not in the transcript word for word.`);
      return;
    }
    if (NEEDED[change.op]?.test(ctx.transcript) === false) return;
    if ((change.op === "add_person" || change.op === "rename_person") && ![ctx.transcript, ...ctx.recent].some((t) => quotedIn(change.name, t))) {
      problems.push(`${at}: name "${change.name}" was not said. Copy it exactly as the transcript spells it.`);
      return;
    }
    if ((change.op === "add_person" || change.op === "rename_person") && isNotAName(change.name)) {
      problems.push(`${at}: "${change.name}" is not a person's name. Leave this person out.`);
      return;
    }
    if (change.op === "add_relation" || change.op === "move_person") change.word = siblingByAge(change.word, change.evidence);
    if (change.op === "add_relation" || change.op === "move_person" || (change.op === "add_link" && change.type === "parent_of")) {
      const wrong = change.op !== "add_link" ? relationProblem(change, ctx.teller) : parentLinkProblem(change.evidence);
      if (wrong) {
        problems.push(`${at}: ${wrong}`);
        return;
      }
    }
    if (change.op === "add_person" || change.op === "update_person") {
      // "The first doctor in our house" once gave someone "our house" as a home town.
      if (change.place && /(?:^|\s)(?:घर|ghar|home|house|family|परिवार)$/iu.test(change.place.trim())) change.place = null;
      for (const field of ["birth_year", "death_year"] as const) {
        if (!change[field]) continue;
        const year = commonYear(change[field], ctx.transcript);
        change[field] = year && year <= new Date().getFullYear() ? year : null;
      }
    }
    wellFormed.push({ change, at });
  });

  const relatedNow = new Set(wellFormed.flatMap(({ change: c }) => (c.op === "add_relation" || c.op === "add_link" ? refsOf(c) : [])));
  for (const { change: c, at } of [...wellFormed]) {
    if (c.op !== "add_person" || relatedNow.has(c.temp_id)) continue;
    const plain = ownRelation(c.name, ctx.transcript);
    if (plain) wellFormed.push({ change: { op: "add_relation", person: c.temp_id, of: ctx.teller, ...plain }, at });
  }

  const temps = new Set<string>();
  for (const { change } of wellFormed) if (change.op === "add_person") temps.add(change.temp_id);

  const added = new Map(wellFormed.flatMap(({ change: c }) => (c.op === "add_person" ? [[c.temp_id, c] as const] : [])));
  const related = new Set(wellFormed.flatMap(({ change: c }) => (c.op === "add_relation" || c.op === "add_link" ? refsOf(c) : [])));
  for (const { change: c, at } of wellFormed) {
    if (c.op === "add_person" && !related.has(c.temp_id) && !ctx.asksForNames) {
      problems.push(`${at}: nothing says how "${c.name}" is related to anyone. Add the relation if it was said, or leave this out if it is not a person's name.`);
    }
  }

  const changes = wellFormed
    .filter(({ change, at }) => {
      if (change.op === "add_person" && ctx.known.has(change.temp_id)) {
        problems.push(`${at}: temp_id "${change.temp_id}" is already a person on the tree.`);
        return false;
      }
      const person = change.op === "add_relation" ? added.get(change.person) : undefined;
      if (change.op === "add_relation" && person?.gender && genderOf(change.word) && genderOf(change.word) !== person.gender) {
        const others = wellFormed.some(({ change: c }) => c !== change && c.op === "add_relation" && c.person === change.person);
        // With nothing else to go on, the word that was said beats the model's guess at a gender.
        if (others) {
          problems.push(`${at}: "${person.name}" cannot be a ${change.word}. Check who is whose ${change.word}.`);
          return false;
        }
      }
      const missing = refsOf(change).find((r) => !temps.has(r) && !ctx.known.has(r));
      if (missing) problems.push(`${at}: there is no person "${missing}".`);
      return !missing;
    })
    .map(({ change }) => change);

  const unsure = (Array.isArray(body.unsure) ? body.unsure : [])
    .map((u) => unsureSchema.safeParse(u))
    .flatMap((r) => (r.success ? [r.data] : []))
    // Nobody can answer a question about "e2", which is the model's own label for a person.
    .filter((u) => !/(?<![\p{L}\p{N}])[ep]\d+(?!\p{N})/u.test(u.question))
    .slice(0, 5);

  return { changes, unsure, problems };
}
