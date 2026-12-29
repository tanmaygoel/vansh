import type { Language } from "@/lib/languages";
import { correctedWord, hasRelationWord, supportsWord } from "./heard-words";
import type { Plan } from "./apply";
import { asksToRemove, type Change } from "./changes";
import { nameKeys, normalise, quotedIn, sharesName } from "./names";
import { displayName, nativeName, type Person, type Story, type Tree } from "./types";
import { RELATION_STEPS, type RelationWord, type Step as Move } from "./words";

/** What the answer to a question will be, so that a bare "Kailash" can be placed without anyone guessing. */
export type Expects =
  /** Names. Someone named is `of`'s `m` if a man and `f` if a woman. */
  | { kind: "names"; of: string; m: RelationWord; f: RelationWord }
  /** Whether `person` is older or younger than `than`. */
  | { kind: "age"; person: string; than: string }
  /** The right name of someone whose name was heard wrongly. */
  | { kind: "rename"; person: string };

export interface Step {
  /** Asked once in a family, however many conversations it has. */
  key: string;
  about: string;
  text: string;
  expects: Expects | null;
  /** The whole tree comes first, then something about each person. */
  part: "tree" | "details";
  /** Holds no name, so its sound can be shared by every family. */
  general: boolean;
}

type Ask = [hi: string, en: string];

/**
 * The same thing is asked about many people. In the same words each time it sounds like a machine,
 * so each kind of question goes round a few ways of asking.
 */
const WIFE = [
  (hi: string, en: string): Ask => [`${hi} जी की पत्नी का नाम क्या है?`, `What is the name of ${en}'s wife?`],
  (hi: string, en: string): Ask => [`और ${hi} जी की पत्नी? उनका नाम बताइए।`, `And ${en}'s wife? What is her name?`],
  (hi: string, en: string): Ask => [`${hi} जी की शादी किनसे हुई?`, `Who did ${en} marry?`],
];
const HUSBAND = [
  (hi: string, en: string): Ask => [`${hi} जी के पति का नाम क्या है?`, `What is the name of ${en}'s husband?`],
  (hi: string, en: string): Ask => [`और ${hi} जी के पति? उनका नाम बताइए।`, `And ${en}'s husband? What is his name?`],
  (hi: string, en: string): Ask => [`${hi} जी की शादी किनसे हुई?`, `Who did ${en} marry?`],
];
const CHILDREN = [
  (hi: string, en: string): Ask => [`${hi} जी के बच्चों के नाम क्या हैं?`, `What are the names of ${en}'s children?`],
  (hi: string, en: string): Ask => [`और ${hi} जी के बच्चे? उनके नाम बताइए।`, `And ${en}'s children? Tell me their names.`],
  (hi: string, en: string): Ask => [`${hi} जी के बेटे-बेटियों के नाम बताइए।`, `Tell me the names of ${en}'s sons and daughters.`],
];
const ABOUT = [
  (hi: string, en: string): Ask => [`${hi} जी के बारे में कुछ बताइए। वे कौन से गाँव या शहर से हैं?`, `Tell me about ${en}. Which village or town are they from?`],
  (hi: string, en: string): Ask => [`${hi} जी के काम-काज के बारे में बताइए।`, `What kind of work has ${en} done?`],
  (hi: string, en: string): Ask => [`${hi} जी का कोई किस्सा सुनाइए, जो आज भी याद हो।`, `Tell me a story about ${en} that you still remember.`],
  (hi: string, en: string): Ask => [`घर में ${hi} जी किस बात के लिए जाने जाते हैं?`, `What is ${en} known for in the family?`],
  (hi: string, en: string): Ask => [`${hi} जी का स्वभाव कैसा है?`, `What kind of person is ${en}?`],
  (hi: string, en: string): Ask => [`${hi} जी के साथ बिताया कोई दिन याद है? उसके बारे में बताइए।`, `Do you remember a day you spent with ${en}? Tell me about it.`],
];

/** Hindi says "known for" differently of a woman. */
const ABOUT_HER = ABOUT.map((ask) => (hi: string, en: string): Ask => {
  const [inHindi, inEnglish] = ask(hi, en);
  return [inHindi.replace("जाने जाते हैं", "जानी जाती हैं"), inEnglish];
});

/** Put before the key of a question that got no answer, so that it is asked once more when the other names are done. */
export const LATER = "later:";

/**
 * The next thing to ask, chosen by rule: the teller's own parents, brothers and sisters, marriage and children, then the
 * grandparents, uncles and aunts, then their families, and only then the stories. Null when nothing is left.
 * A question that met only silence waits until the others of its part are done.
 */
export function nextStep(tree: Tree, stories: Pick<Story, "people">[], tellerId: string, asked: Set<string>, language: "hi" | "en"): Step | null {
  const byId = new Map(tree.people.map((p) => [p.id, p]));
  const teller = byId.get(tellerId);
  if (!teller) return null;
  const parent = (id: string, gender: "m" | "f") =>
    tree.links.filter((l) => l.type === "parent_of" && l.to_person === id).map((l) => byId.get(l.from_person)!).find((p) => p?.gender === gender);
  const childrenOf = (id: string) => tree.links.filter((l) => l.type === "parent_of" && l.from_person === id).map((l) => byId.get(l.to_person)!);
  const spouseOf = (id: string) => {
    const l = tree.links.find((x) => x.type === "spouse_of" && (x.from_person === id || x.to_person === id));
    return l && byId.get(l.from_person === id ? l.to_person : l.from_person);
  };
  const siblingsOf = (id: string) => {
    const parents = tree.links.filter((l) => l.type === "parent_of" && l.to_person === id).map((l) => l.from_person);
    return [...new Set(parents.flatMap(childrenOf))].filter((p) => p.id !== id && !p.is_placeholder);
  };
  const isNamed = (p: Person | undefined) => !!p && !p.is_placeholder;
  const isOlder = (a: string, b: string, seen = new Set<string>()): boolean =>
    tree.orders.some((o) => o.older === a && !seen.has(o.younger) && (o.younger === b || isOlder(o.younger, b, seen.add(o.younger))));

  const say = (ask: Ask) => ask[language === "hi" ? 0 : 1];
  const steps: Step[] = [];
  const add = (key: string, about: string, ask: Ask, expects: Expects | null, general = true, part: Step["part"] = "tree") =>
    steps.push({ key, about, text: say(ask), expects, general, part });
  /** The way of asking whose turn it is, counted over what this family was asked, so that asking again gives the same words. */
  const words = (kind: string, ways: ((hi: string, en: string) => Ask)[], p: Person): Ask => {
    const before = [...asked].filter((k) => (k.startsWith(LATER) ? k.slice(LATER.length) : k).startsWith(kind)).length;
    return ways[before % ways.length]!(nativeName(p), displayName(p));
  };
  const own = (name: string) => `${tellerId}:${name}`;
  const names = (of: string, m: RelationWord, f: RelationWord = m): Expects => ({ kind: "names", of, m, f });

  const [father, mother] = [parent(tellerId, "m"), parent(tellerId, "f")];
  if (!isNamed(father)) add(own("pita"), tellerId, ["आपके पिताजी का नाम क्या है?", "What is your father's name?"], names(tellerId, "pita"));
  if (!isNamed(mother)) add(own("maa"), tellerId, ["आपकी माताजी का नाम क्या है?", "What is your mother's name?"], names(tellerId, "maa"));
  add(
    own("siblings"), tellerId,
    siblingsOf(tellerId).length
      ? ["आपके और कोई भाई-बहन हैं? उनके नाम बताइए।", "Do you have any other brothers or sisters? Tell me their names."]
      : ["आपके भाई-बहनों के नाम क्या हैं?", "What are the names of your brothers and sisters?"],
    names(tellerId, "bhai", "behen"),
  );
  if (!isNamed(spouseOf(tellerId))) {
    const isWoman = teller.gender === "f";
    add(
      own("spouse"), tellerId,
      isWoman ? ["आपके पति का नाम क्या है?", "What is your husband's name?"] : ["आपकी पत्नी का नाम क्या है?", "What is your wife's name?"],
      names(tellerId, isWoman ? "pati" : "patni"),
    );
  }
  if (spouseOf(tellerId) || childrenOf(tellerId).length) {
    add(own("children"), tellerId, ["आपके बच्चों के नाम क्या हैं?", "What are your children's names?"], names(tellerId, "beta", "beti"));
  }

  const grandparents: [RelationWord, Person | undefined, Ask][] = [
    ["dada", father && parent(father.id, "m"), ["आपके दादाजी का नाम क्या है?", "What is your father's father's name?"]],
    ["dadi", father && parent(father.id, "f"), ["आपकी दादीजी का नाम क्या है?", "What is your father's mother's name?"]],
    ["nana", mother && parent(mother.id, "m"), ["आपके नानाजी का नाम क्या है?", "What is your mother's father's name?"]],
    ["nani", mother && parent(mother.id, "f"), ["आपकी नानीजी का नाम क्या है?", "What is your mother's mother's name?"]],
  ];
  for (const [word, person, ask] of grandparents) if (!isNamed(person)) add(own(word), tellerId, ask, names(tellerId, word));

  if (father) {
    const siblings = siblingsOf(father.id);
    add(own("pita-siblings"), father.id, ["आपके पिताजी के भाई-बहनों के नाम क्या हैं?", "What are the names of your father's brothers and sisters?"], names(father.id, "bhai", "behen"));
    // Without this nobody can say if he is a tau or a chacha.
    for (const p of siblings) {
      if (p.gender !== "m" || isOlder(p.id, father.id) || isOlder(father.id, p.id)) continue;
      add(
        `age:${p.id}`, p.id,
        [`${nativeName(p)} जी आपके पिताजी से बड़े हैं या छोटे?`, `Is ${displayName(p)} older or younger than your father?`],
        { kind: "age", person: p.id, than: father.id },
        false,
      );
    }
  }
  add(own("maa-siblings"), tellerId, ["आपकी माताजी के भाई-बहनों के नाम क्या हैं?", "What are the names of your mother's brothers and sisters?"], names(tellerId, "mama", "mausi"));

  const wider = [...siblingsOf(tellerId), ...(father ? siblingsOf(father.id) : []), ...(mother ? siblingsOf(mother.id) : [])];
  for (const p of wider) {
    const isWoman = p.gender === "f";
    if (p.gender && !isNamed(spouseOf(p.id))) {
      add(
        `spouse:${p.id}`, p.id,
        words("spouse:", isWoman ? HUSBAND : WIFE, p),
        names(p.id, isWoman ? "pati" : "patni"),
        false,
      );
    }
    if (spouseOf(p.id) || childrenOf(p.id).length) {
      add(`children:${p.id}`, p.id, words("children:", CHILDREN, p), names(p.id, "beta", "beti"), false);
    }
  }

  // The oldest are asked about first, because fewest people remember them.
  const told = new Set(stories.flatMap((s) => s.people));
  const height = (id: string, seen = new Set<string>()): number =>
    Math.max(0, ...childrenOf(id).filter((c) => !seen.has(c.id)).map((c) => 1 + height(c.id, new Set([...seen, id]))));
  for (const p of tree.people.filter((x) => !x.is_placeholder && x.id !== tellerId && !told.has(x.id)).toSorted((a, b) => height(b.id) - height(a.id))) {
    add(
      `story:${p.id}`, p.id,
      words("story:", p.gender === "f" ? ABOUT_HER : ABOUT, p),
      null, false, "details",
    );
  }
  if (!told.has(tellerId)) add(own("story"), tellerId, ["अब अपने बारे में बताइए। आपका बचपन कहाँ बीता?", "Now tell me about yourself. Where did you grow up?"], null, true, "details");

  const rank = (s: Step) => (s.part === "tree" ? 0 : 2) + (asked.has(LATER + s.key) ? 1 : 0);
  return steps.filter((s) => !asked.has(s.key)).toSorted((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** A question for one relative that has not been put to anyone yet. Once all have been, they come round again. */
export function suggest(tree: Tree, stories: Pick<Story, "people">[], person: string, before: Set<string>, language: "hi" | "en"): Step | null {
  const passed = new Set<string>();
  for (let step = nextStep(tree, stories, person, passed, language); step; step = nextStep(tree, stories, person, passed, language)) {
    if (!before.has(step.text)) return step;
    passed.add(step.key);
  }
  return nextStep(tree, stories, person, new Set(), language);
}

/** Asks for the right name of someone, when a relative taps "correct the name". */
export function askName(person: Person, language: "hi" | "en"): Step {
  const text = language === "hi" ? `${nativeName(person)} की जगह सही नाम क्या है?` : `What is the right name, instead of ${displayName(person)}?`;
  return { key: `name:${person.id}`, about: person.id, text, expects: { kind: "rename", person: person.id }, part: "tree", general: false };
}

/** True for a question that has not been put off before, and is worth asking again. */
export const canWait = (question: { key: string | null; expects: Expects | null }, asked: Set<string>): boolean =>
  !!question.key && question.expects?.kind !== "rename" && !question.key.startsWith(LATER) && !asked.has(LATER + question.key);

/** The named person that a chain of parents and spouses leads to. */
function personAt(tree: Tree, of: string, word: RelationWord): Person | undefined {
  let at: Person | undefined = tree.people.find((p) => p.id === of);
  for (const { to } of RELATION_STEPS[word]) {
    const from = at?.id;
    if (!from || to === "sibling" || to === "child") return undefined;
    const ids = tree.links.flatMap((l) =>
      to === "spouse"
        ? l.type === "spouse_of" && (l.from_person === from || l.to_person === from) ? [l.from_person === from ? l.to_person : l.from_person] : []
        : l.type === "parent_of" && l.to_person === from ? [l.from_person] : [],
    );
    at = tree.people.find((p) => ids.includes(p.id) && (to === "spouse" || p.gender === (to === "father" ? "m" : "f")));
  }
  return at?.is_placeholder ? undefined : at;
}

/** Everyone with a name whom a relation word can mean, without looking at who is older. */
function everyoneAt(tree: Tree, of: string, word: RelationWord): Set<string> {
  const byId = new Map(tree.people.map((p) => [p.id, p]));
  const parents = (id: string) => tree.links.filter((l) => l.type === "parent_of" && l.to_person === id).map((l) => l.from_person);
  const children = (id: string) => tree.links.filter((l) => l.type === "parent_of" && l.from_person === id).map((l) => l.to_person);
  const near = (id: string, { to }: Move): string[] => {
    if (to === "father" || to === "mother") return parents(id);
    if (to === "child") return children(id);
    if (to === "sibling") return parents(id).flatMap(children).filter((x) => x !== id);
    return tree.links.flatMap((l) => (l.type !== "spouse_of" ? [] : l.from_person === id ? [l.to_person] : l.to_person === id ? [l.from_person] : []));
  };
  let at = new Set([of]);
  for (const step of RELATION_STEPS[word] as Move[]) {
    const gender = step.to === "father" ? "m" : step.to === "mother" ? "f" : "gender" in step ? step.gender : undefined;
    at = new Set([...at].flatMap((id) => near(id, step)).filter((id) => !gender || (byId.get(id)?.gender ?? gender) === gender));
  }
  return new Set([...at].filter((id) => !byId.get(id)?.is_placeholder));
}

const phrases = (list: string) => list.split("|").map(normalise);
const NOT_KNOWN = phrases(
  "पता नहीं|मालूम नहीं|याद नहीं|नहीं पता|नहीं मालूम|नहीं याद|याद नही|पता नही|pata nahi|pata nahin|nahi pata|yaad nahi|yaad nahin|maloom nahi|don't know|do not know|not sure|no idea|don't remember|can't remember|छोड़ो|छोड़िए|अगला सवाल|आगे बढ़ो|आगे बढ़िए|skip|next question|chhodo|agla sawal",
);
const NONE = phrases("नहीं|नही|जी नहीं|कोई नहीं|नहीं है|नहीं हैं|कोई नहीं है|शादी नहीं हुई|अभी नहीं|no|none|nobody|no one|nahi|nahin|koi nahi|not married|nahi hai|और कोई नहीं|नहीं और कोई नहीं|बस|bas|that's all|that is all");

const NO = new Set(phrases("नहीं|नही|no|not|nahi|nahin|गलत|galat|wrong"));

/** True for an answer that is probably only names: short, with no relation in it and nothing denied. */
export function isBareAnswer(transcript: string): boolean {
  const said = normalise(transcript).split(" ");
  return said.length <= 6 && !hasRelationWord(transcript) && !said.some((w) => NO.has(w));
}

const SHRUGS = phrases("क्या मालूम|क्या पता|भगवान जाने|राम जाने|कौन जाने|kya maloom|kya pata|bhagwan jaane|bhagwan jane|god knows|who knows");
/** What may stand round a shrug without telling us anything. */
const NAMES_SOMETHING = new Set(phrases("नाम|naam|name|शायद|shayad|maybe|perhaps|था|थे|थी|tha|thi"));

/** The question that is waiting for an answer. They are asked in a different order from the one they were thought of in. */
export const lastAsked = <T extends { asked_at: string | null }>(questions: T[]): T | undefined =>
  questions.filter((q) => q.asked_at).toSorted((a, b) => Date.parse(a.asked_at!) - Date.parse(b.asked_at!)).at(-1);

/** The question something was said to. A phone that knows sends its id, or nothing when none was open. Otherwise it is the last one. */
export const questionFor = <T extends { id: string; asked_at: string | null }>(questions: T[], id: unknown): T | undefined =>
  id === undefined ? lastAsked(questions) : questions.find((q) => q.id === id && q.asked_at);

/** True for "I don't know" and for "no, nobody", which both mean: ask something else. */
export function passes(transcript: string): boolean {
  const said = normalise(transcript);
  const isShort = said.split(" ").length <= 7;
  const words = said.split(" ");
  if (words.length <= 10 && SHRUGS.some((p) => ` ${said} `.includes(` ${p} `)) && !words.some((w) => NAMES_SOMETHING.has(w))) return true;
  return (isShort && NOT_KNOWN.some((p) => ` ${said} `.includes(` ${p} `))) || NONE.includes(said);
}

const ANY = new Set(phrases("कोई|koi|any|no|none|nobody|married|शादी|shaadi"));

/** True for "मेरा कोई भाई नहीं है": a short answer that names nobody because there is nobody. */
export const saysNobody = (transcript: string): boolean => {
  const said = normalise(transcript).split(" ");
  return said.length <= 10 && said.some((w) => NO.has(w) || w === "don") && said.some((w) => ANY.has(w));
};

const OLDER = new Set(phrases("बड़े|बड़ा|बड़ी|bade|bada|badi|older|elder"));
const YOUNGER = new Set(phrases("छोटे|छोटा|छोटी|chhote|chhota|chote|chota|younger"));

/** Reads "विनोद मामा नहीं, चाचा हैं" and "किरण को हटा दो" by rule, because the model often leaves it out. */
export function withCorrection(changes: Change[], transcript: string, tree: Tree, tellerId: string): Change[] {
  const word = correctedWord(transcript);
  const people = tree.people.filter((p) => p.id !== tellerId && [...nameKeys(p)].some((n) => quotedIn(n, transcript)));
  const [person] = people;
  if (!person || people.length > 1) return changes;
  if (asksToRemove(transcript) && normalise(transcript).split(" ").length <= 10) {
    return [{ op: "remove_person", person: person.id, evidence: transcript.slice(0, 600) }];
  }
  if (!word) return changes;
  const others = changes.filter((c) => !(["move_person", "add_relation", "remove_person"].includes(c.op) && "person" in c && c.person === person.id));
  return [...others, { op: "move_person", person: person.id, word, of: tellerId, evidence: transcript.slice(0, 600) }];
}

/** True when something said before was put right and the question itself still waits for its answer. */
export function onlyCorrects(expects: Expects | null, changes: Change[], tree: Tree): boolean {
  const isCorrection = changes.length > 0 && changes.every((c) => c.op === "rename_person" || c.op === "move_person" || c.op === "remove_person");
  if (!isCorrection || expects?.kind !== "names") return false;
  return expects.m !== expects.f || !personAt(tree, expects.of, expects.m);
}

/** The steps of a relation, without who is older and who is a man or a woman: "bada_bhai" goes where "behen" goes. */
const routeOf = (word: RelationWord): string => RELATION_STEPS[word].map((s) => s.to).join();

/**
 * False when a question for names was met with something else, such as "my mother is Sushila" when asked for children.
 * That was worth writing down, but the question still has no answer.
 */
export function hasAnswer(expects: Expects | null, changes: Change[], before?: Tree, after?: Pick<Plan, "tree" | "merge">): boolean {
  if (expects?.kind !== "names") return true;
  const { of, m, f } = expects;
  // "Vinod is my chacha" names a brother of the father, whatever words the question used.
  if (before && after) {
    const now = (id: string) => after.merge.reduce((x, { gone, kept }) => (x === gone ? kept : x), id);
    for (const word of [m, f]) {
      const known = new Set([...everyoneAt(before, of, word)].map(now));
      if ([...everyoneAt(after.tree, now(of), word)].some((id) => !known.has(id))) return true;
    }
  }
  const wanted = new Set([routeOf(m), routeOf(f)]);
  const parents = wanted.has("father") || wanted.has("mother");
  return changes.some(
    (c) =>
      (c.op === "add_relation" && c.of === of && wanted.has(routeOf(c.word))) ||
      (c.op === "add_link" && c.type === "spouse_of" && wanted.has("spouse") && (c.from === of || c.to === of)) ||
      (c.op === "add_link" && c.type === "parent_of" && ((parents && c.to === of) || (wanted.has("child") && c.from === of))),
  );
}

/** Whatever name answers "what is the right name?" belongs to that person, and to nobody new. */
function asRename(id: string, changes: Change[], transcript: string, tree: Tree): Change[] {
  const person = tree.people.find((p) => p.id === id);
  if (!person || changes.some((c) => c.op === "rename_person" && c.person === id)) return changes;
  // "My brother's name is Ramesh" is not the right name of a mother. Without a relation word, none was said.
  const isElsewhere = (temp: string) =>
    hasRelationWord(transcript) &&
    changes.some(
      (c) =>
        (c.op === "add_relation" && (c.of === temp || (c.person === temp && !everyoneAt(tree, c.of, c.word).has(id)))) ||
        (c.op === "add_link" && (c.from === temp || c.to === temp) && !tree.links.some((l) => l.type === c.type && l.from_person === (c.from === temp ? id : c.from) && l.to_person === (c.to === temp ? id : c.to))),
    );
  const all = changes.filter((c) => c.op === "add_person");
  const said = all.filter((c) => !isElsewhere(c.temp_id));
  if (all.length && !said.length) return changes;
  // "Pushpa नहीं, Pushplata" says the old name too.
  const fresh = said.filter((c) => !sharesName(person, { names: { native: c.name, latin: c.name_latin }, nicknames: [] }));
  const [name, another] = fresh.length ? fresh : said;
  if (!name || another) return [];
  // "Mother is Sunita and my brother is Ramesh" names him too.
  const mine = new Set(said.map((c) => c.temp_id));
  const others = changes.filter((c) => (c.op === "add_person" && !mine.has(c.temp_id)) || (c.op === "add_relation" && !mine.has(c.person) && !mine.has(c.of) && all.some((p) => p.temp_id === c.person)));
  return [{ op: "rename_person", person: id, name: name.name, name_latin: name.name_latin, evidence: name.evidence }, ...others];
}

/** Fills in what the question already said, for an answer that is only a name, or only "older". */
export function answerTo(expects: Expects | null, changes: Change[], transcript: string, tree: Tree): Change[] {
  if (!expects) return changes;
  if (expects.kind === "rename") return asRename(expects.person, changes, transcript, tree);
  // Without a relation word no relation was said, whatever the model makes of it. The question gives it instead.
  if (expects.kind === "names" && !hasRelationWord(transcript)) {
    const { of, m, f } = expects;
    changes = changes.filter((c) => (c.op !== "add_relation" || (c.of === of && (c.word === m || c.word === f))) && !(c.op === "add_link" && c.type === "parent_of"));
  }
  const said = normalise(transcript).split(" ");
  if (expects.kind === "age") {
    const [older, younger] = [said.some((w) => OLDER.has(w)), said.some((w) => YOUNGER.has(w))];
    if (older === younger || said.length > 8 || changes.some((c) => c.op === "add_person")) return changes;
    const [a, b] = older ? [expects.person, expects.than] : [expects.than, expects.person];
    return [...changes.filter((c) => c.op !== "set_order"), { op: "set_order", older: a, younger: b, evidence: transcript.slice(0, 600) }];
  }

  const { of, m, f } = expects;
  const isBare = !hasRelationWord(transcript);
  const holder = m === f ? personAt(tree, of, m) : undefined;
  if (holder) {
    // "No, not Kailash, Kailashchandra" to a question that has its answer is a correction.
    const [name, another] = changes.filter((c) => c.op === "add_person");
    const isCorrection = isBare && name && !another && said.some((w) => NO.has(w)) && !changes.some((c) => c.op === "rename_person");
    if (!isCorrection) return changes;
    const { temp_id, name: spelled, name_latin, evidence } = name;
    return [
      ...changes.filter((c) => !(c.op === "add_person" || (c.op === "add_relation" && (c.person === temp_id || c.of === temp_id)) || (c.op === "add_link" && (c.from === temp_id || c.to === temp_id)))),
      { op: "rename_person", person: holder.id, name: spelled, name_latin, evidence },
    ];
  }

  // Two names cannot both be one father. Each is asked about instead.
  if (m === f && isBare && changes.filter((c) => c.op === "add_person").length > 1) return changes;

  const out: Change[] = [];
  const placed: Change[] = [];
  const mine = new Set<string>();
  for (const c of changes) {
    if (c.op !== "add_person") continue;
    const related = changes.some((r) => (r.op === "add_relation" && (r.person === c.temp_id || r.of === c.temp_id)) || (r.op === "add_link" && (r.from === c.temp_id || r.to === c.temp_id)));
    const word = m === f ? m : c.gender === "m" ? m : c.gender === "f" ? f : null;
    if (!word || (!isBare && (related || !supportsWord(transcript, word)))) continue;
    mine.add(c.temp_id);
    placed.push({ op: "add_relation", person: c.temp_id, word, of, evidence: c.evidence });
  }
  for (const c of changes) {
    // With no relation word in what was said, any relation the model gave these people is a guess.
    if (c.op === "add_relation" && mine.has(c.person)) continue;
    if (c.op === "add_link" && (mine.has(c.from) || mine.has(c.to))) continue;
    out.push(c);
  }
  return [...out, ...placed];
}

/**
 * A family that chose Hindi may talk in English. The questions follow the last whole sentence,
 * so that a name on its own, which belongs to neither language, does not turn them back.
 */
export function languageOf(chosen: Language, said: { transcript: string; language: string }[]): Language {
  if (chosen !== "hi-IN" && chosen !== "en-IN") return chosen;
  const sentence = said.findLast((c) => c.transcript.split(/\s+/).length >= 4 && (c.language === "hi-IN" || c.language === "en-IN"));
  return (sentence?.language as Language | undefined) ?? chosen;
}
