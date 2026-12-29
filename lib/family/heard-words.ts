import { normalise } from "./names";
import { RELATION_WORDS, type RelationWord } from "./words";

/**
 * Hindi and English words people actually say, and the relation words each one can support.
 * "Bhai" supports tau, because "unke bade bhai" said about a father is the speaker's tau.
 * A language that is not listed here is simply not checked.
 */
const HEARD: [forms: string, supports: RelationWord[]][] = [
  ["पिता पिताजी पापा पापाजी बाबूजी pita pitaji papa father dad", ["pita", "dada", "nana", "sasur", "pardada", "parnana"]],
  ["माँ मां माताजी माता मम्मी अम्मा अम्मी maa mata mataji mummy mother mom", ["maa", "dadi", "nani", "saas", "pardadi", "parnani"]],
  ["दादा दादाजी dada dadaji", ["dada", "pardada"]],
  ["दादी दादीजी dadi dadiji", ["dadi", "pardadi"]],
  ["नाना नानाजी nana nanaji", ["nana", "parnana"]],
  ["नानी नानीजी nani naniji", ["nani", "parnani"]],
  ["ताऊ ताऊजी tau tauji", ["tau"]],
  ["ताई ताईजी tai taiji", ["tai"]],
  ["चाचा चाचाजी chacha chachaji", ["chacha"]],
  ["चाची चाचीजी chachi chachiji", ["chachi"]],
  ["बुआ बुआजी bua buaji", ["bua"]],
  ["फूफा फूफाजी phupha phuphaji fufa", ["phupha"]],
  ["मामा मामाजी mama mamaji", ["mama"]],
  ["मामी मामीजी mami mamiji", ["mami"]],
  ["मौसी मौसीजी mausi mausiji", ["mausi"]],
  ["मौसा मौसाजी mausa mausaji", ["mausa"]],
  ["भाई भाइयों भैया bhai bhaiya brother brothers", ["bhai", "bada_bhai", "chhota_bhai", "tau", "chacha", "mama", "jeth", "devar", "saala"]],
  ["बहन बहनें बहनों दीदी behen bahan didi sister sisters", ["behen", "badi_behen", "chhoti_behen", "bua", "mausi", "nanad", "saali"]],
  ["भाभी bhabhi", ["bhabhi"]],
  ["जीजा जीजाजी jija jijaji", ["jija"]],
  ["पति pati husband", ["pati", "phupha", "mausa", "jija", "behnoi", "damaad", "nandoi", "saadhu", "pita", "dada", "nana"]],
  [
    "पत्नी बीवी घरवाली patni biwi wife",
    ["patni", "tai", "chachi", "mami", "bhabhi", "bahu", "jethani", "devrani", "salhaj", "maa", "dadi", "nani"],
  ],
  ["बेटा बेटे बेटों beta bete son sons", ["beta", "pota", "naati", "bhatija", "bhanja"]],
  ["बेटी बेटियाँ बेटियां beti daughter daughters", ["beti", "poti", "naatin", "bhatiji", "bhanji"]],
  ["बहू bahu", ["bahu"]],
  ["दामाद damaad damad", ["damaad"]],
  ["ससुर ससुरजी sasur", ["sasur"]],
  ["सास सासूमाँ saas", ["saas"]],
  ["जेठ जेठजी jeth", ["jeth"]],
  ["जेठानी jethani", ["jethani"]],
  ["देवर devar", ["devar"]],
  ["देवरानी devrani", ["devrani"]],
  ["ननद nanad", ["nanad"]],
  ["ननदोई nandoi", ["nandoi"]],
  ["साला साले सालों saala saale", ["saala"]],
  ["साली सालियाँ saali sali", ["saali"]],
  ["सलहज salhaj", ["salhaj"]],
  ["साढू साढ़ू saadhu sadhu", ["saadhu"]],
  ["समधी samdhi", ["samdhi"]],
  ["समधन samdhan", ["samdhan"]],
  ["पोता पोते पोतों pota pote grandson", ["pota", "naati", "parpota"]],
  ["पोती पोतियाँ पोतियां poti granddaughter", ["poti", "naatin", "parpoti"]],
  ["नाती नातियों naati nati", ["naati"]],
  ["नातिन नातिनें naatin natin", ["naatin"]],
  ["भतीजा भतीजे bhatija bhatije", ["bhatija"]],
  ["भतीजी भतीजियाँ bhatiji", ["bhatiji"]],
  ["भांजा भाँजा भानजा भांजे भाँजे भानजे bhanja bhanje", ["bhanja"]],
  ["भांजी भाँजी भानजी bhanji", ["bhanji"]],
  ["बहनोई behnoi bahnoi", ["behnoi"]],
  ["परदादा pardada", ["pardada"]],
  ["परदादी pardadi", ["pardadi"]],
  ["परनाना parnana", ["parnana"]],
  ["परनानी parnani", ["parnani"]],
  ["परपोता परपोते parpota parpote", ["parpota"]],
  ["परपोती parpoti", ["parpoti"]],
];

/** "Chachere bhai" is not a "bhai": the first word settles which cousin it is. */
const COUSINS: typeof HEARD = [
  ["चचेरा चचेरे चचेरी chachera chachere chacheri", ["chachera_bhai", "chacheri_behen"]],
  ["फुफेरा फुफेरे फुफेरी phuphera phuphere phupheri fufera fufere fuferi", ["phuphera_bhai", "phupheri_behen"]],
  ["ममेरा ममेरे ममेरी mamera mamere mameri", ["mamera_bhai", "mameri_behen"]],
  ["मौसेरा मौसेरे मौसेरी mausera mausere mauseri", ["mausera_bhai", "mauseri_behen"]],
  [
    "कज़िन कजिन cousin cousins",
    ["chachera_bhai", "chacheri_behen", "phuphera_bhai", "phupheri_behen", "mamera_bhai", "mameri_behen", "mausera_bhai", "mauseri_behen"],
  ],
];

const SUPPORTS = new Map([...HEARD, ...COUSINS].flatMap(([forms, words]) => forms.split(" ").map((f) => [normalise(f), words] as const)));
const COUSIN_WORDS = new Set(COUSINS.flatMap(([forms]) => forms.split(" ").map(normalise)));
const MY = new Set(["मेरे", "मेरी", "मेरा", "हमारे", "हमारी", "हमारा", "mere", "meri", "mera", "hamare", "hamari", "hamara", "my", "our"]);

/** Other ways the model writes a relation word. Only words with one possible meaning are here, so "uncle" is not. */
const WRITTEN: Record<string, RelationWord> = {
  father: "pita", mother: "maa", wife: "patni", husband: "pati", son: "beta", daughter: "beti", brother: "bhai", sister: "behen",
  older_brother: "bada_bhai", elder_brother: "bada_bhai", younger_brother: "chhota_bhai",
  older_sister: "badi_behen", elder_sister: "badi_behen", younger_sister: "chhoti_behen",
  daughter_in_law: "bahu", son_in_law: "damaad", father_in_law: "sasur", mother_in_law: "saas",
  bhaiya: "bada_bhai", didi: "badi_behen", biwi: "patni", papa: "pita", mummy: "maa",
};

/** The relation word for something the model wrote, in Hindi, Hindi in English letters or English. */
export function toRelationWord(written: unknown): unknown {
  if (typeof written !== "string") return written;
  const key = normalise(written).replaceAll(" ", "_");
  if (WRITTEN[key]) return WRITTEN[key];
  // A Hindi word in its own script stands for the first relation it can support.
  const own = /[\u0900-\u097F]/.test(key) && !key.includes("_") && !COUSIN_WORDS.has(key) ? SUPPORTS.get(key)?.[0] : undefined;
  return own ?? key;
}

const PARENTHOOD = new Set<RelationWord>(["pita", "maa", "beta", "beti"]);

/** What is wrong with a parent link whose quoted words are about some other relation, such as a sister. */
export function parentLinkProblem(evidence: string): string | null {
  const relations = normalise(evidence).split(" ").filter((w) => SUPPORTS.has(w));
  if (relations.length === 0 || relations.some((w) => SUPPORTS.get(w)!.some((r) => PARENTHOOD.has(r)))) return null;
  return `"${evidence}" does not say that anyone is a parent. Use add_relation with the word that was said.`;
}

/** Titles such as "phuphaji Mahesh" mean the speaker's own phupha unless somebody else is named as the owner. */
const TITLES = new Set<RelationWord>(
  ["dada", "dadi", "nana", "nani", "tau", "tai", "chacha", "chachi", "bua", "phupha", "mama", "mami", "mausi", "mausa"],
);
export const SOMEONES = new Set(
  "के की का उनके उनकी उनका उसके उसकी उसका इनके इनकी इनका अपने अपनी ke ki ka unke unki unka uske uski inke inki apne apni his her their s".split(" "),
);

/** What is wrong with a relation, given the words quoted for it, or null when they agree. */
export function relationProblem(r: { person: string; word: RelationWord; of: string; evidence: string }, teller: string): string | null {
  const said = normalise(r.evidence).split(" ");
  const cousins = said.filter((w) => COUSIN_WORDS.has(w));
  const relations = cousins.length ? cousins : said.filter((w) => SUPPORTS.has(w));
  if (relations.length === 0) return null;
  if (!relations.some((w) => SUPPORTS.get(w)!.includes(r.word))) {
    return `the speaker said "${relations.join(" ")}", which is not "${r.word}". Use the word that was said, about the person it was said of.`;
  }
  if (relations.length === 1 && said.some((w) => MY.has(w)) && r.of !== teller) {
    return `the speaker said "${r.evidence}", so "of" must be the speaker, ${teller}.`;
  }
  if (TITLES.has(r.word) && r.of !== teller && !said.some((w) => SOMEONES.has(w))) {
    return `"${r.evidence}" has no word for whose ${r.word} this is, so "of" is the speaker, ${teller}. If it is someone else's, quote the word that says so.`;
  }
  return null;
}

const OLDER = "बड़े बड़ा बड़ी bade bada badi elder older".split(" ").map(normalise);
const YOUNGER = "छोटे छोटा छोटी chhote chhota chhoti chote chota choti younger".split(" ").map(normalise);
const BY_AGE: Partial<Record<RelationWord, [older: RelationWord, younger: RelationWord]>> = {
  bhai: ["bada_bhai", "chhota_bhai"],
  behen: ["badi_behen", "chhoti_behen"],
};
const SIBLING = new Map(Object.entries(BY_AGE).flatMap(([plain, ages]) => [plain as RelationWord, ...ages!].map((w) => [w, plain as RelationWord] as const)));

/** The model has called a "छोटी बहन" an older sister. The age that was said just before the word decides. */
export function siblingByAge(word: RelationWord, evidence: string): RelationWord {
  const plain = SIBLING.get(word);
  if (!plain) return word;
  const said = normalise(evidence).split(" ");
  const ages = new Set(said.flatMap((w, i) => (!SUPPORTS.get(said[i + 1] ?? "")?.includes(plain) ? [] : OLDER.includes(w) ? [0] : YOUNGER.includes(w) ? [1] : [])));
  return ages.size === 1 ? BY_AGE[plain]![[...ages][0]!]! : word;
}

/** "Behen" can be the older or the younger one. Two different ages cannot be one person. */
export const canBeSameRelation = (a: string, b: string): boolean => {
  const [x, y] = [a, b].map((w) => w.replaceAll(" ", "_") as RelationWord);
  return x === y || (SIBLING.has(x!) && SIBLING.get(x!) === SIBLING.get(y!) && [x, y].includes(SIBLING.get(x!)));
};

/** What can stand between a relation and the name: "meri bua ji ka naam Kiran", "my father's name is Kailash". */
const BETWEEN = "(?: (?:जी|ji|श्री|shri))?(?: (?:का|की|ka|ki|s) (?:नाम|naam|name))?(?: (?:is|was))?";

/**
 * The relation in the plainest thing a family member says, "meri bua Kiran" or "my younger brother Dinesh".
 * The model sometimes misses it late in a conversation, and it needs no judgement. Null for anything less plain.
 */
export function ownRelation(name: string, transcript: string): { word: RelationWord; evidence: string } | null {
  const own = [...MY].map(normalise).join("|");
  const said = ` ${normalise(transcript)} `.match(
    new RegExp(` ((?:${own}) (?:(${[...OLDER, ...YOUNGER].join("|")}) )?(\\S+)${BETWEEN} ${normalise(name)}) `, "u"),
  );
  const word = said && !COUSIN_WORDS.has(said[3]!) ? SUPPORTS.get(said[3]!)?.[0] : undefined;
  if (!said || !word) return null;
  if (!said[2]) return { word, evidence: said[1]! };
  // "Bade papa" is a tau in many homes, so an age word settles only brothers and sisters.
  const byAge = BY_AGE[word]?.[OLDER.includes(said[2]) ? 0 : 1];
  return byAge ? { word: byAge, evidence: said[1]! } : null;
}

/** The relation meant in "Vinod mama nahin, chacha hain". Null unless one word is denied and one other is left. */
export function correctedWord(transcript: string): RelationWord | null {
  const said = normalise(transcript).split(" ");
  const isDenied = (i: number) => /^(नहीं|नही|nahi|nahin)$/.test(said[i + 1] ?? "") || /^not$/.test(said[i - 1] ?? "") || (/^(my|a|an)$/.test(said[i - 1] ?? "") && said[i - 2] === "not");
  const relations = said.flatMap((w, i) => (SUPPORTS.has(w) && !COUSIN_WORDS.has(w) ? [{ w, denied: isDenied(i) }] : []));
  const left = relations.filter((r) => !r.denied);
  if (left.length !== 1 || left.length === relations.length || said.some((w) => SOMEONES.has(w))) return null;
  const word = toRelationWord(left[0]!.w);
  return RELATION_WORDS.find((r) => r === word) ?? null;
}

/** Relations whose side or age the word leaves open. One of these still means that the answer is not a bare name. */
const VAGUE = new Set(
  "grandfather grandmother grandpa grandma grandparents grandson granddaughter grandchildren uncle uncles aunt aunts aunty auntie अंकल आंटी nephew nephews niece nieces law".split(" ").map(normalise),
);

/** True when any word for a relation was said. */
export const hasRelationWord = (transcript: string) => normalise(transcript).split(" ").some((w) => SUPPORTS.has(w) || VAGUE.has(w));

/** Small words that the model has taken for people: "उनके दो बेटे हैं" once gave a दो and a हैं. */
const SMALL = new Set(
  "है हैं हूँ था थे थी थीं और का की के को से में नाम जी एक दो तीन चार पाँच पांच छह सात आठ नौ दस मैं हम वो वे यह ये उनका उनकी उनके hai hain tha the thi aur ka ki ke naam ji ek do teen is are was were and name names one two three four five i we he she they his her their me"
    .split(" ")
    .map(normalise),
);
/** True for "छोटी बहन", "हैं" and "two": every word in it is a relation, a number or grammar. */
export const isNotAName = (name: string): boolean =>
  normalise(name)
    .split(" ")
    .every((w) => SUPPORTS.has(w) || VAGUE.has(w) || SMALL.has(w) || MY.has(w) || OLDER.includes(w) || YOUNGER.includes(w));

/** True when something that was said can mean this relation. */
export const supportsWord = (transcript: string, word: RelationWord) =>
  normalise(transcript).split(" ").some((w) => SUPPORTS.get(w)?.includes(word));
