import { normalise } from "./names";

const set = (words: string) => new Set(words.split(" ").map(normalise));
/** In each of the languages people can speak to Vansh in. */
const YES = set("हाँ हां हा जी बिल्कुल बिलकुल सही haan han ji yes yeah yep right correct होय हो হ্যাঁ হ্যা হুম હા ਹਾਂ ਜੀ ଆମ ହଁ ஆம் ஆமா ஆமாம் అవును ಹೌದು അതെ");
const NO = set("नहीं नही ना मत अलग गलत nahi nahin no not different wrong नाही না નહીં ના ਨਹੀਂ ନା ନାହିଁ இல்லை కాదు లేదు ಅಲ್ಲ ಇಲ್ಲ അല്ല ഇല്ല");

/** True for an answer that opens with a yes and has no "no" near it. "जी नहीं" is a no. */
export function saysYes(transcript: string): boolean {
  const words = normalise(transcript).split(" ");
  return words.slice(0, 2).some((w) => YES.has(w)) && !words.slice(0, 6).some((w) => NO.has(w));
}

const SECOND = set("दूसरी दूसरे दूसरा doosri dusri doosre dusre second");
const MARRIAGE = set("पत्नी बीवी पति शादी patni biwi biwee pati shaadi shadi wife husband marriage");
const MINE = set("मेरी मेरे मेरा meri mere mera my");

/** "Sunita is my second wife", said by her husband to "is Sunita his second wife?", is a yes without the word. */
export function saysMySecond(transcript: string): boolean {
  const words = normalise(transcript).split(" ");
  const isSecond = words.some((w, i) => SECOND.has(w) && MARRIAGE.has(words[i + 1] ?? ""));
  return words.length <= 10 && isSecond && words.some((w) => MINE.has(w)) && !words.some((w) => NO.has(w));
}

/** True for a short answer that opens with a no: "नहीं, दोनों अलग हैं". */
export function saysNo(transcript: string): boolean {
  const words = normalise(transcript).split(" ");
  return words.length <= 10 && words.slice(0, 2).some((w) => NO.has(w));
}
