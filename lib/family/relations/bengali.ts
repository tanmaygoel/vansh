import { fromTable, type Words } from "./table";

/** The words used in Bengali Hindu families. Many Muslim families say chacha, phuphu and khala instead. */
const words: Words = {
  F: ["বাবা", "baba"], M: ["মা", "ma"], FF: ["ঠাকুরদা", "thakurda"], FM: ["ঠাকুরমা", "thakurma"], MF: ["দাদু", "dadu"], MM: ["দিদিমা", "didima"],
  "FB+": ["জ্যাঠা", "jyatha"], "FB+W": ["জেঠিমা", "jethima"], "FB-": ["কাকা", "kaka"], "FB-W": ["কাকিমা", "kakima"],
  FB: ["জ্যাঠা বা কাকা", "jyatha ba kaka", "either"], FBW: ["জেঠিমা বা কাকিমা", "jethima ba kakima", "either"],
  FZ: ["পিসি", "pishi"], FZH: ["পিসেমশাই", "pishemoshai"], MB: ["মামা", "mama"], MBW: ["মামিমা", "mamima"], MZ: ["মাসি", "mashi"],
  MZH: ["মেসোমশাই", "meshomoshai"],
  "B+": ["দাদা", "dada"], B: ["ভাই", "bhai"], "Z+": ["দিদি", "didi"], Z: ["বোন", "bon"],
  "B+W": ["বৌদি", "boudi"], "B-W": ["ভাইয়ের বৌ", "bhaiyer bou"], BW: ["বৌদি বা ভাইয়ের বৌ", "boudi ba bhaiyer bou", "either"],
  "Z+H": ["জামাইবাবু", "jamaibabu"], "Z-H": ["ভগ্নিপতি", "bhognipoti"], ZH: ["জামাইবাবু বা ভগ্নিপতি", "jamaibabu ba bhognipoti", "either"],
  BS: ["ভাইপো", "bhaipo"], BD: ["ভাইঝি", "bhaijhi"], ZS: ["ভাগ্নে", "bhagne"], ZD: ["ভাগ্নি", "bhagni"],
  "FB+S": ["জ্যাঠতুতো ভাই", "jyathtuto bhai"], "FB+D": ["জ্যাঠতুতো বোন", "jyathtuto bon"], "FB-S": ["খুড়তুতো ভাই", "khurtuto bhai"],
  "FB-D": ["খুড়তুতো বোন", "khurtuto bon"],
  FBS: ["জ্যাঠতুতো বা খুড়তুতো ভাই", "jyathtuto ba khurtuto bhai", "either"],
  FBD: ["জ্যাঠতুতো বা খুড়তুতো বোন", "jyathtuto ba khurtuto bon", "either"],
  FZS: ["পিসতুতো ভাই", "pishtuto bhai"], FZD: ["পিসতুতো বোন", "pishtuto bon"], MBS: ["মামাতো ভাই", "mamato bhai"], MBD: ["মামাতো বোন", "mamato bon"],
  MZS: ["মাসতুতো ভাই", "mashtuto bhai"], MZD: ["মাসতুতো বোন", "mashtuto bon"],
  S: ["ছেলে", "chhele"], SW: ["বৌমা", "bouma"], D: ["মেয়ে", "meye"], DH: ["জামাই", "jamai"], SS: ["নাতি", "nati"], DS: ["নাতি", "nati"],
  SD: ["নাতনি", "natni"], DD: ["নাতনি", "natni"],
  SWF: ["বেয়াই", "beyai"], DHF: ["বেয়াই", "beyai"], CXF: ["বেয়াই", "beyai"], SWM: ["বেয়ান", "beyan"], DHM: ["বেয়ান", "beyan"],
  CXM: ["বেয়ান", "beyan"],
  H: ["স্বামী", "shami"], W: ["স্ত্রী", "stri"], HF: ["শ্বশুর", "shoshur"], WF: ["শ্বশুর", "shoshur"], XF: ["শ্বশুর", "shoshur"],
  HM: ["শাশুড়ি", "shashuri"], WM: ["শাশুড়ি", "shashuri"], XM: ["শাশুড়ি", "shashuri"],
  "HB+": ["ভাশুর", "bhashur"], "HB-": ["দেওর", "deor"], HB: ["ভাশুর বা দেওর", "bhashur ba deor", "either"], HBW: ["জা", "ja"], HZ: ["ননদ", "nonod"],
  HZH: ["নন্দাই", "nondai"],
  WB: ["শালা", "shala"], WBW: ["শালাজ", "shalaj"], WZ: ["শালি", "shali"], WZH: ["ভায়রাভাই", "bhayrabhai"],
  P: ["মা বা বাবা", "ma ba baba", "either"], C: ["সন্তান", "shontan", "either"], X: ["জীবনসঙ্গী", "jibonshongi", "either"],
  Y: ["ভাই বা বোন", "bhai ba bon", "either"],
};

/** "Of" is an ending: baba becomes babar, bon becomes boner, and bhai becomes bhaiyer. */
function ending([native, latin]: [string, string]): [string, string] {
  if (native.endsWith("ই") || latin === "ma" || latin === "ja") return ["য়ের ", "yer "];
  return /[\u09BE-\u09CC]$/.test(native) ? ["র ", "r "] : ["ের ", "er "];
}

export const bengali = fromTable({
  words,
  // A sister's children have other names when a woman speaks of them.
  saidBy: { f: { ZS: ["বোনপো", "bonpo"], ZD: ["বোনঝি", "bonjhi"] } },
  of: ending,
});
