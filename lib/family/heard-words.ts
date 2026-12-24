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
];

const SUPPORTS = new Map(HEARD.flatMap(([forms, words]) => forms.split(" ").map((f) => [normalise(f), words] as const)));
const MY = new Set(["मेरे", "मेरी", "मेरा", "हमारे", "हमारी", "हमारा", "mere", "meri", "mera", "hamare", "hamari", "hamara", "my", "our"]);

/** Titles such as "phuphaji Mahesh" mean the speaker's own phupha unless somebody else is named as the owner. */
const TITLES = new Set<RelationWord>(
  ["dada", "dadi", "nana", "nani", "tau", "tai", "chacha", "chachi", "bua", "phupha", "mama", "mami", "mausi", "mausa"],
);
const SOMEONES = new Set(
  "के की का उनके उनकी उनका उसके उसकी उसका इनके इनकी इनका अपने अपनी ke ki ka unke unki unka uske uski inke inki apne apni his her their s".split(" "),
);

/** What is wrong with a relation, given the words quoted for it, or null when they agree. */
export function relationProblem(r: { person: string; word: RelationWord; of: string; evidence: string }, teller: string): string | null {
  const said = normalise(r.evidence).split(" ");
  const relations = said.filter((w) => SUPPORTS.has(w));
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
