import type { Gender } from "./types";

/**
 * What a Hindi relation word means, as steps through the tree.
 * The model only reports the word it heard. This table decides the links.
 * `order` compares a sibling with the person the step starts from.
 */
export type Step =
  | { to: "father" | "mother" }
  | { to: "sibling"; gender?: Gender; order?: "older" | "younger" }
  | { to: "spouse"; gender?: Gender }
  | { to: "child"; gender?: Gender };

const father: Step = { to: "father" };
const mother: Step = { to: "mother" };
const wife: Step = { to: "spouse", gender: "f" };
const husband: Step = { to: "spouse", gender: "m" };
const son: Step = { to: "child", gender: "m" };
const daughter: Step = { to: "child", gender: "f" };
const brother: Step = { to: "sibling", gender: "m" };
const sister: Step = { to: "sibling", gender: "f" };
const olderBrother: Step = { ...brother, order: "older" };
const youngerBrother: Step = { ...brother, order: "younger" };
const olderSister: Step = { ...sister, order: "older" };
const youngerSister: Step = { ...sister, order: "younger" };

export const RELATION_STEPS = {
  pita: [father],
  maa: [mother],
  dada: [father, father],
  dadi: [father, mother],
  nana: [mother, father],
  nani: [mother, mother],
  pardada: [father, father, father],
  pardadi: [father, father, mother],
  parnana: [mother, father, father],
  parnani: [mother, father, mother],
  tau: [father, olderBrother],
  tai: [father, olderBrother, wife],
  chacha: [father, youngerBrother],
  chachi: [father, youngerBrother, wife],
  bua: [father, sister],
  phupha: [father, sister, husband],
  mama: [mother, brother],
  mami: [mother, brother, wife],
  mausi: [mother, sister],
  mausa: [mother, sister, husband],
  bhai: [brother],
  bada_bhai: [olderBrother],
  chhota_bhai: [youngerBrother],
  behen: [sister],
  badi_behen: [olderSister],
  chhoti_behen: [youngerSister],
  bhabhi: [olderBrother, wife],
  jija: [olderSister, husband],
  behnoi: [youngerSister, husband],
  pati: [husband],
  patni: [wife],
  beta: [son],
  beti: [daughter],
  bahu: [son, wife],
  damaad: [daughter, husband],
  pota: [son, son],
  poti: [son, daughter],
  naati: [daughter, son],
  naatin: [daughter, daughter],
  bhatija: [brother, son],
  bhatiji: [brother, daughter],
  bhanja: [sister, son],
  bhanji: [sister, daughter],
  sasur: [{ to: "spouse" }, father],
  saas: [{ to: "spouse" }, mother],
  jeth: [husband, olderBrother],
  jethani: [husband, olderBrother, wife],
  devar: [husband, youngerBrother],
  devrani: [husband, youngerBrother, wife],
  nanad: [husband, sister],
  nandoi: [husband, sister, husband],
  saala: [wife, brother],
  salhaj: [wife, brother, wife],
  saali: [wife, sister],
  saadhu: [wife, sister, husband],
  chachera_bhai: [father, brother, son],
  chacheri_behen: [father, brother, daughter],
  phuphera_bhai: [father, sister, son],
  phupheri_behen: [father, sister, daughter],
  mamera_bhai: [mother, brother, son],
  mameri_behen: [mother, brother, daughter],
  mausera_bhai: [mother, sister, son],
  mauseri_behen: [mother, sister, daughter],
  parpota: [son, son, son],
  parpoti: [son, son, daughter],
  samdhi: [{ to: "child" }, { to: "spouse" }, father],
  samdhan: [{ to: "child" }, { to: "spouse" }, mother],
} satisfies Record<string, Step[]>;

/** The gender a relation word gives the person it names. */
export function genderOf(word: RelationWord): Gender | undefined {
  const last: Step = RELATION_STEPS[word].at(-1)!;
  return last.to === "father" ? "m" : last.to === "mother" ? "f" : "gender" in last ? last.gender : undefined;
}

export type RelationWord = keyof typeof RELATION_STEPS;
export const RELATION_WORDS = Object.keys(RELATION_STEPS) as [RelationWord, ...RelationWord[]];
