import { normalise } from "./names";
import type { RelationWord } from "./words";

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
  ["भाई भाइयों भैया bhai bhaiya brother", ["bhai", "bada_bhai", "chhota_bhai", "tau", "chacha", "mama", "jeth", "devar", "saala"]],
  ["बहन बहनें बहनों दीदी behen bahan didi sister", ["behen", "badi_behen", "chhoti_behen", "bua", "mausi", "nanad", "saali"]],
  ["भाभी bhabhi", ["bhabhi"]],
  ["जीजा जीजाजी jija jijaji", ["jija"]],
  ["पति pati husband", ["pati", "phupha", "mausa", "jija", "behnoi", "damaad", "nandoi", "saadhu", "pita", "dada", "nana"]],
  [
    "पत्नी बीवी घरवाली patni biwi wife",
    ["patni", "tai", "chachi", "mami", "bhabhi", "bahu", "jethani", "devrani", "salhaj", "maa", "dadi", "nani"],
  ],
  ["बेटा बेटे बेटों beta bete son", ["beta", "pota", "naati", "bhatija", "bhanja"]],
  ["बेटी बेटियाँ बेटियां beti daughter", ["beti", "poti", "naatin", "bhatiji", "bhanji"]],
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
