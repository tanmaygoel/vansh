import { fromTable, isWoman, isYoungMan, type Words } from "./table";

const words: Words = {
  // Parents and their parents
  F: ["पिता", "pita"], M: ["माँ", "maa"],
  FF: ["दादा", "dada"], FM: ["दादी", "dadi"],
  MF: ["नाना", "nana"], MM: ["नानी", "nani"],
  FFF: ["परदादा", "pardada"], FFM: ["परदादी", "pardadi"],
  MFF: ["परनाना", "parnana"], MFM: ["परनानी", "parnani"],
  // Father's side
  "FB+": ["ताऊ", "tau"], "FB+W": ["ताई", "tai"],
  "FB-": ["चाचा", "chacha"], "FB-W": ["चाची", "chachi"],
  FB: ["ताऊ या चाचा", "tau ya chacha", "either"], FBW: ["ताई या चाची", "tai ya chachi", "either"],
  FZ: ["बुआ", "bua"], FZH: ["फूफा", "phupha"],
  // Mother's side
  MB: ["मामा", "mama"], MBW: ["मामी", "mami"],
  MZ: ["मौसी", "mausi"], MZH: ["मौसा", "mausa"],
  // Brothers and sisters
  "B+": ["भैया", "bhaiya"], "B-": ["छोटा भाई", "chhota bhai"], B: ["भाई", "bhai"],
  "Z+": ["दीदी", "didi"], "Z-": ["छोटी बहन", "chhoti behen"], Z: ["बहन", "behen"],
  "B+W": ["भाभी", "bhabhi"], "B-W": ["छोटे भाई की पत्नी", "chhote bhai ki patni"], BW: ["भाभी", "bhabhi", "either"],
  "Z+H": ["जीजा", "jija"], "Z-H": ["बहनोई", "behnoi"], ZH: ["जीजा या बहनोई", "jija ya behnoi", "either"],
  BS: ["भतीजा", "bhatija"], BD: ["भतीजी", "bhatiji"],
  ZS: ["भांजा", "bhanja"], ZD: ["भांजी", "bhanji"],
  // Cousins
  FBS: ["चचेरा भाई", "chachera bhai"], FBD: ["चचेरी बहन", "chacheri behen"],
  FZS: ["फुफेरा भाई", "phuphera bhai"], FZD: ["फुफेरी बहन", "phupheri behen"],
  MBS: ["ममेरा भाई", "mamera bhai"], MBD: ["ममेरी बहन", "mameri behen"],
  MZS: ["मौसेरा भाई", "mausera bhai"], MZD: ["मौसेरी बहन", "mauseri behen"],
  // Children and theirs
  S: ["बेटा", "beta"], SW: ["बहू", "bahu"],
  D: ["बेटी", "beti"], DH: ["दामाद", "damaad"],
  SS: ["पोता", "pota"], SD: ["पोती", "poti"],
  DS: ["नाती", "naati"], DD: ["नातिन", "naatin"],
  SSS: ["परपोता", "parpota"], SSD: ["परपोती", "parpoti"],
  SWF: ["समधी", "samdhi"], SWM: ["समधन", "samdhan"], DHF: ["समधी", "samdhi"], DHM: ["समधन", "samdhan"],
  CXF: ["समधी", "samdhi"], CXM: ["समधन", "samdhan"],
  // Marriage
  H: ["पति", "pati"], W: ["पत्नी", "patni"],
  HF: ["ससुर", "sasur"], HM: ["सास", "saas"], WF: ["ससुर", "sasur"], WM: ["सास", "saas"],
  XF: ["ससुर", "sasur"], XM: ["सास", "saas"],
  "HB+": ["जेठ", "jeth"], "HB+W": ["जेठानी", "jethani"],
  "HB-": ["देवर", "devar"], "HB-W": ["देवरानी", "devrani"],
  HB: ["जेठ या देवर", "jeth ya devar", "either"], HBW: ["जेठानी या देवरानी", "jethani ya devrani", "either"],
  HZ: ["ननद", "nanad"], HZH: ["ननदोई", "nandoi"],
  WB: ["साला", "saala"], WBW: ["सलहज", "salhaj"],
  WZ: ["साली", "saali"], WZH: ["साढू", "saadhu"],
  // When nobody has said if this is a man or a woman
  P: ["माता या पिता", "mata ya pita", "either"], C: ["संतान", "santaan", "either"],
  X: ["जीवनसाथी", "jeevansaathi", "either"], Y: ["भाई या बहन", "bhai ya behen", "either"],
};

const inPhrase: Words = {
  "B+": ["बड़े भाई", "bade bhai"],
  "Z+": ["बड़ी बहन", "badi behen"],
};

const oblique: Record<string, [string, string]> = {
  "बेटा": ["बेटे", "bete"], "पोता": ["पोते", "pote"], "परपोता": ["परपोते", "parpote"],
  "भतीजा": ["भतीजे", "bhatije"], "भांजा": ["भांजे", "bhanje"], "साला": ["साले", "saale"],
  "छोटा भाई": ["छोटे भाई", "chhote bhai"], "चचेरा भाई": ["चचेरे भाई", "chachere bhai"],
  "फुफेरा भाई": ["फुफेरे भाई", "phuphere bhai"], "ममेरा भाई": ["ममेरे भाई", "mamere bhai"],
  "मौसेरा भाई": ["मौसेरे भाई", "mausere bhai"],
};

export const hindi = fromTable({
  words,
  inPhrase,
  oblique,
  of: (_, noun, isLast) => (isWoman(noun) ? [" की ", " ki "] : isLast && isYoungMan(noun) ? [" का ", " ka "] : [" के ", " ke "]),
});
