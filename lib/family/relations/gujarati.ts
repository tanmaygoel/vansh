import { fromTable, isWoman, isYoungMan, type Words } from "./table";

/** Cousins through a mother or an aunt have no single word: they are "mama no dikro", the uncle's son. */
const words: Words = {
  F: ["પિતા", "pita"], M: ["મા", "maa"], FF: ["દાદા", "dada"], FM: ["દાદી", "dadi"], MF: ["નાના", "nana"], MM: ["નાની", "nani"],
  FFF: ["પરદાદા", "pardada"], FFM: ["પરદાદી", "pardadi"], MFF: ["પરનાના", "parnana"], MFM: ["પરનાની", "parnani"],
  "FB+": ["મોટા કાકા", "mota kaka"], "FB+W": ["મોટા કાકી", "mota kaki"], FB: ["કાકા", "kaka"], FBW: ["કાકી", "kaki"], FZ: ["ફોઈ", "foi"],
  FZH: ["ફુઆ", "fua"],
  MB: ["મામા", "mama"], MBW: ["મામી", "mami"], MZ: ["માસી", "masi"], MZH: ["માસા", "masa"],
  "B+": ["મોટા ભાઈ", "mota bhai"], "B-": ["નાનો ભાઈ", "nano bhai"], B: ["ભાઈ", "bhai"], "Z+": ["મોટી બહેન", "moti bahen"],
  "Z-": ["નાની બહેન", "nani bahen"], Z: ["બહેન", "bahen"],
  BW: ["ભાભી", "bhabhi"], ZH: ["બનેવી", "banevi"],
  BS: ["ભત્રીજો", "bhatrijo"], BD: ["ભત્રીજી", "bhatriji"], ZS: ["ભાણેજ", "bhanej"], ZD: ["ભાણી", "bhani"],
  FBS: ["પિતરાઈ ભાઈ", "pitrai bhai"], FBD: ["પિતરાઈ બહેન", "pitrai bahen"],
  S: ["દીકરો", "dikro"], SW: ["વહુ", "vahu"], D: ["દીકરી", "dikri"], DH: ["જમાઈ", "jamai"],
  SS: ["પૌત્ર", "pautra"], SD: ["પૌત્રી", "pautri"], DS: ["દોહિત્ર", "dohitra"], DD: ["દોહિત્રી", "dohitri"], SSS: ["પ્રપૌત્ર", "prapautra"],
  SSD: ["પ્રપૌત્રી", "prapautri"],
  SWF: ["વેવાઈ", "vevai"], DHF: ["વેવાઈ", "vevai"], CXF: ["વેવાઈ", "vevai"], SWM: ["વેવાણ", "vevan"], DHM: ["વેવાણ", "vevan"], CXM: ["વેવાણ", "vevan"],
  H: ["પતિ", "pati"], W: ["પત્ની", "patni"], HF: ["સસરા", "sasra"], WF: ["સસરા", "sasra"], XF: ["સસરા", "sasra"], HM: ["સાસુ", "sasu"],
  WM: ["સાસુ", "sasu"], XM: ["સાસુ", "sasu"],
  "HB+": ["જેઠ", "jeth"], "HB+W": ["જેઠાણી", "jethani"], "HB-": ["દિયર", "diyar"], "HB-W": ["દેરાણી", "derani"],
  HB: ["જેઠ કે દિયર", "jeth ke diyar", "either"], HBW: ["જેઠાણી કે દેરાણી", "jethani ke derani", "either"], HZ: ["નણંદ", "nanand"],
  HZH: ["નણદોઈ", "nandoi"],
  WB: ["સાળો", "salo"], WBW: ["સાળાવેલી", "salaveli"], WZ: ["સાળી", "sali"], WZH: ["સાઢુ", "sadhu"],
  P: ["માતા કે પિતા", "mata ke pita", "either"], C: ["સંતાન", "santan", "either"], X: ["જીવનસાથી", "jivansathi", "either"],
  Y: ["ભાઈ કે બહેન", "bhai ke bahen", "either"],
};

export const gujarati = fromTable({
  words,
  oblique: {
    "દીકરો": ["દીકરા", "dikra"], "ભત્રીજો": ["ભત્રીજા", "bhatrija"], "સાળો": ["સાળા", "sala"], "નાનો ભાઈ": ["નાના ભાઈ", "nana bhai"],
  },
  of: (_, noun, isLast) => (isWoman(noun) ? ["ની ", "ni "] : isLast && isYoungMan(noun) ? ["નો ", "no "] : ["ના ", "na "]),
});
