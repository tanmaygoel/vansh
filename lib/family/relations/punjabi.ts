import { fromTable, isWoman, isYoungMan, type Words } from "./table";

const words: Words = {
  F: ["ਪਿਤਾ", "pita"], M: ["ਮਾਂ", "maan"], FF: ["ਦਾਦਾ", "dada"], FM: ["ਦਾਦੀ", "dadi"], MF: ["ਨਾਨਾ", "nana"], MM: ["ਨਾਨੀ", "nani"],
  FFF: ["ਪੜਦਾਦਾ", "pardada"], FFM: ["ਪੜਦਾਦੀ", "pardadi"], MFF: ["ਪੜਨਾਨਾ", "parnana"], MFM: ["ਪੜਨਾਨੀ", "parnani"],
  "FB+": ["ਤਾਇਆ", "taya"], "FB+W": ["ਤਾਈ", "tai"], "FB-": ["ਚਾਚਾ", "chacha"], "FB-W": ["ਚਾਚੀ", "chachi"],
  FB: ["ਤਾਇਆ ਜਾਂ ਚਾਚਾ", "taya jaan chacha", "either"], FBW: ["ਤਾਈ ਜਾਂ ਚਾਚੀ", "tai jaan chachi", "either"],
  FZ: ["ਭੂਆ", "bhua"], FZH: ["ਫੁੱਫੜ", "phuphar"], MB: ["ਮਾਮਾ", "mama"], MBW: ["ਮਾਮੀ", "mami"], MZ: ["ਮਾਸੀ", "masi"], MZH: ["ਮਾਸੜ", "masar"],
  "B+": ["ਵੱਡਾ ਭਰਾ", "vadda bhra"], "B-": ["ਛੋਟਾ ਭਰਾ", "chhota bhra"], B: ["ਭਰਾ", "bhra"], "Z+": ["ਵੱਡੀ ਭੈਣ", "vaddi bhain"],
  "Z-": ["ਛੋਟੀ ਭੈਣ", "chhoti bhain"], Z: ["ਭੈਣ", "bhain"],
  BW: ["ਭਰਜਾਈ", "bharjai"], ZH: ["ਜੀਜਾ", "jija"],
  BS: ["ਭਤੀਜਾ", "bhatija"], BD: ["ਭਤੀਜੀ", "bhatiji"], ZS: ["ਭਾਣਜਾ", "bhanja"], ZD: ["ਭਾਣਜੀ", "bhanji"],
  FBS: ["ਚਚੇਰਾ ਭਰਾ", "chachera bhra"], FBD: ["ਚਚੇਰੀ ਭੈਣ", "chacheri bhain"], FZS: ["ਫੁਫੇਰਾ ਭਰਾ", "phuphera bhra"],
  FZD: ["ਫੁਫੇਰੀ ਭੈਣ", "phupheri bhain"],
  MBS: ["ਮਮੇਰਾ ਭਰਾ", "mamera bhra"], MBD: ["ਮਮੇਰੀ ਭੈਣ", "mameri bhain"], MZS: ["ਮਸੇਰਾ ਭਰਾ", "masera bhra"], MZD: ["ਮਸੇਰੀ ਭੈਣ", "maseri bhain"],
  S: ["ਪੁੱਤਰ", "puttar"], SW: ["ਨੂੰਹ", "nooh"], D: ["ਧੀ", "dhee"], DH: ["ਜਵਾਈ", "jawai"],
  SS: ["ਪੋਤਾ", "pota"], SD: ["ਪੋਤੀ", "poti"], DS: ["ਦੋਹਤਾ", "dohta"], DD: ["ਦੋਹਤੀ", "dohti"], SSS: ["ਪੜਪੋਤਾ", "parpota"], SSD: ["ਪੜਪੋਤੀ", "parpoti"],
  SWF: ["ਕੁੜਮ", "kuram"], DHF: ["ਕੁੜਮ", "kuram"], CXF: ["ਕੁੜਮ", "kuram"], SWM: ["ਕੁੜਮਣੀ", "kurmani"], DHM: ["ਕੁੜਮਣੀ", "kurmani"],
  CXM: ["ਕੁੜਮਣੀ", "kurmani"],
  H: ["ਪਤੀ", "pati"], W: ["ਪਤਨੀ", "patni"], HF: ["ਸਹੁਰਾ", "sahura"], WF: ["ਸਹੁਰਾ", "sahura"], XF: ["ਸਹੁਰਾ", "sahura"], HM: ["ਸੱਸ", "sass"],
  WM: ["ਸੱਸ", "sass"], XM: ["ਸੱਸ", "sass"],
  "HB+": ["ਜੇਠ", "jeth"], "HB+W": ["ਜੇਠਾਣੀ", "jethani"], "HB-": ["ਦਿਓਰ", "dior"], "HB-W": ["ਦਰਾਣੀ", "darani"],
  HB: ["ਜੇਠ ਜਾਂ ਦਿਓਰ", "jeth jaan dior", "either"], HBW: ["ਜੇਠਾਣੀ ਜਾਂ ਦਰਾਣੀ", "jethani jaan darani", "either"], HZ: ["ਨਣਾਨ", "nanaan"],
  HZH: ["ਨਣਦੋਈਆ", "nandoiya"],
  WB: ["ਸਾਲਾ", "sala"], WBW: ["ਸਾਲੇਹਾਰ", "salehar"], WZ: ["ਸਾਲੀ", "sali"], WZH: ["ਸਾਂਢੂ", "sandhu"],
  P: ["ਮਾਤਾ ਜਾਂ ਪਿਤਾ", "mata jaan pita", "either"], C: ["ਬੱਚਾ", "bachcha", "either"], X: ["ਜੀਵਨ ਸਾਥੀ", "jeevan sathi", "either"],
  Y: ["ਭਰਾ ਜਾਂ ਭੈਣ", "bhra jaan bhain", "either"],
};

const oblique: Record<string, [string, string]> = {
  "ਦਾਦਾ": ["ਦਾਦੇ", "dade"], "ਨਾਨਾ": ["ਨਾਨੇ", "nane"], "ਪੜਦਾਦਾ": ["ਪੜਦਾਦੇ", "pardade"], "ਪੜਨਾਨਾ": ["ਪੜਨਾਨੇ", "parnane"], "ਤਾਇਆ": ["ਤਾਏ", "taye"],
  "ਚਾਚਾ": ["ਚਾਚੇ", "chache"], "ਤਾਇਆ ਜਾਂ ਚਾਚਾ": ["ਤਾਏ ਜਾਂ ਚਾਚੇ", "taye jaan chache"], "ਮਾਮਾ": ["ਮਾਮੇ", "mame"], "ਵੱਡਾ ਭਰਾ": ["ਵੱਡੇ ਭਰਾ", "vadde bhra"],
  "ਛੋਟਾ ਭਰਾ": ["ਛੋਟੇ ਭਰਾ", "chhote bhra"], "ਜੀਜਾ": ["ਜੀਜੇ", "jije"], "ਭਤੀਜਾ": ["ਭਤੀਜੇ", "bhatije"], "ਭਾਣਜਾ": ["ਭਾਣਜੇ", "bhanje"],
  "ਚਚੇਰਾ ਭਰਾ": ["ਚਚੇਰੇ ਭਰਾ", "chachere bhra"], "ਫੁਫੇਰਾ ਭਰਾ": ["ਫੁਫੇਰੇ ਭਰਾ", "phuphere bhra"], "ਮਮੇਰਾ ਭਰਾ": ["ਮਮੇਰੇ ਭਰਾ", "mamere bhra"],
  "ਮਸੇਰਾ ਭਰਾ": ["ਮਸੇਰੇ ਭਰਾ", "masere bhra"], "ਪੋਤਾ": ["ਪੋਤੇ", "pote"], "ਦੋਹਤਾ": ["ਦੋਹਤੇ", "dohte"], "ਪੜਪੋਤਾ": ["ਪੜਪੋਤੇ", "parpote"],
  "ਸਹੁਰਾ": ["ਸਹੁਰੇ", "sahure"], "ਨਣਦੋਈਆ": ["ਨਣਦੋਈਏ", "nandoiye"], "ਸਾਲਾ": ["ਸਾਲੇ", "sale"], "ਬੱਚਾ": ["ਬੱਚੇ", "bachche"],
};

export const punjabi = fromTable({
  words,
  oblique,
  inPhrase: { "B+": ["ਵੱਡੇ ਭਰਾ", "vadde bhra"] },
  of: (_, noun, isLast) => (isWoman(noun) ? [" ਦੀ ", " di "] : isLast && isYoungMan(noun) ? [" ਦਾ ", " da "] : [" ਦੇ ", " de "]),
});
