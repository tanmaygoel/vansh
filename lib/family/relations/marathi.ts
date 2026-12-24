import { fromTable, isWoman, isYoungMan, type Words } from "./table";

const words: Words = {
  F: ["वडील", "vadil"], M: ["आई", "aai"], FF: ["आजोबा", "ajoba"], MF: ["आजोबा", "ajoba"], FM: ["आजी", "aaji"], MM: ["आजी", "aaji"],
  FFF: ["पणजोबा", "panjoba"], MFF: ["पणजोबा", "panjoba"], FFM: ["पणजी", "panji"], MFM: ["पणजी", "panji"],
  FB: ["काका", "kaka"], FBW: ["काकू", "kaku"], FZ: ["आत्या", "aatya"], FZH: ["आतोबा", "aatoba"],
  MB: ["मामा", "mama"], MBW: ["मामी", "mami"], MZ: ["मावशी", "mavshi"], MZH: ["काका", "kaka"],
  "B+": ["दादा", "dada"], "B-": ["धाकटा भाऊ", "dhakta bhau"], B: ["भाऊ", "bhau"],
  "Z+": ["ताई", "tai"], "Z-": ["धाकटी बहीण", "dhakti bahin"], Z: ["बहीण", "bahin"],
  "B+W": ["वहिनी", "vahini"], "B-W": ["भावजय", "bhavjay"], BW: ["वहिनी", "vahini", "either"],
  "Z+H": ["दाजी", "daji"], "Z-H": ["मेहुणा", "mehuna"], ZH: ["दाजी किंवा मेहुणा", "daji kinva mehuna", "either"],
  BS: ["पुतण्या", "putanya"], BD: ["पुतणी", "putani"], ZS: ["भाचा", "bhacha"], ZD: ["भाची", "bhachi"],
  FBS: ["चुलत भाऊ", "chulat bhau"], FBD: ["चुलत बहीण", "chulat bahin"], FZS: ["आतेभाऊ", "aatebhau"], FZD: ["आतेबहीण", "aatebahin"],
  MBS: ["मामेभाऊ", "mamebhau"], MBD: ["मामेबहीण", "mamebahin"], MZS: ["मावसभाऊ", "mavasbhau"], MZD: ["मावसबहीण", "mavasbahin"],
  S: ["मुलगा", "mulga"], SW: ["सून", "soon"], D: ["मुलगी", "mulgi"], DH: ["जावई", "javai"],
  SS: ["नातू", "natu"], DS: ["नातू", "natu"], SD: ["नात", "naat"], DD: ["नात", "naat"], SSS: ["पणतू", "pantu"], SSD: ["पणती", "panti"],
  SWF: ["व्याही", "vyahi"], DHF: ["व्याही", "vyahi"], CXF: ["व्याही", "vyahi"], SWM: ["विहीण", "vihin"], DHM: ["विहीण", "vihin"],
  CXM: ["विहीण", "vihin"],
  H: ["नवरा", "navra"], W: ["बायको", "bayko"], HF: ["सासरे", "sasre"], WF: ["सासरे", "sasre"], XF: ["सासरे", "sasre"], HM: ["सासू", "sasu"],
  WM: ["सासू", "sasu"], XM: ["सासू", "sasu"],
  HB: ["दीर", "dir"], HBW: ["जाऊ", "jau"], HZ: ["नणंद", "nanand"],
  WB: ["मेहुणा", "mehuna"], WZ: ["मेहुणी", "mehuni"], WZH: ["साडू", "sadu"],
  P: ["आई किंवा वडील", "aai kinva vadil", "either"], C: ["मूल", "mool", "either"], X: ["जोडीदार", "jodidar", "either"],
  Y: ["भाऊ किंवा बहीण", "bhau kinva bahin", "either"],
};

const oblique: Record<string, [string, string]> = {
  "वडील": ["वडिलां", "vadilan"], "आजोबा": ["आजोबां", "ajoban"], "पणजोबा": ["पणजोबां", "panjoban"], "काका": ["काकां", "kakan"],
  "काकू": ["काकूं", "kakun"], "आतोबा": ["आतोबां", "aatoban"], "मामा": ["मामां", "maman"], "मामी": ["मामीं", "mamin"], "भाऊ": ["भावा", "bhava"],
  "धाकटा भाऊ": ["धाकट्या भावा", "dhaktya bhava"], "मोठे भाऊ": ["मोठ्या भावां", "mothya bhavan"], "बहीण": ["बहिणी", "bahini"],
  "धाकटी बहीण": ["धाकट्या बहिणी", "dhaktya bahini"], "मोठी बहीण": ["मोठ्या बहिणी", "mothya bahini"], "वहिनी": ["वहिनीं", "vahinin"],
  "भावजय": ["भावजये", "bhavjaye"], "दाजी": ["दाजीं", "dajin"], "मेहुणा": ["मेहुण्या", "mehunya"],
  "दाजी किंवा मेहुणा": ["दाजी किंवा मेहुण्या", "daji kinva mehunya"], "भाचा": ["भाच्या", "bhachya"], "चुलत भाऊ": ["चुलत भावा", "chulat bhava"],
  "चुलत बहीण": ["चुलत बहिणी", "chulat bahini"], "आतेभाऊ": ["आतेभावा", "aatebhava"], "आतेबहीण": ["आतेबहिणी", "aatebahini"],
  "मामेभाऊ": ["मामेभावा", "mamebhava"], "मामेबहीण": ["मामेबहिणी", "mamebahini"], "मावसभाऊ": ["मावसभावा", "mavasbhava"],
  "मावसबहीण": ["मावसबहिणी", "mavasbahini"], "मुलगा": ["मुला", "mula"], "मुलगी": ["मुली", "muli"], "सून": ["सुने", "sune"], "जावई": ["जावया", "javaya"],
  "नातू": ["नातवा", "natva"], "नात": ["नाती", "nati"], "पणतू": ["पणतवा", "pantva"], "व्याही": ["व्याह्यां", "vyahyan"], "विहीण": ["विहिणी", "vihini"],
  "नवरा": ["नवऱ्या", "navrya"], "सासरे": ["सासऱ्यां", "sasryan"], "दीर": ["दिरा", "dira"], "जाऊ": ["जावे", "jave"], "नणंद": ["नणंदे", "nanande"],
  "मूल": ["मुला", "mula"], "जोडीदार": ["जोडीदारा", "jodidara"], "आई किंवा वडील": ["आई किंवा वडिलां", "aai kinva vadilan"],
  "भाऊ किंवा बहीण": ["भावा किंवा बहिणी", "bhava kinva bahini"],
};

export const marathi = fromTable({
  words,
  // A brother's children are putanya and putani to a man, and bhacha and bhachi to a woman.
  saidBy: { f: { BS: ["भाचा", "bhacha"], BD: ["भाची", "bhachi"] } },
  inPhrase: { "B+": ["मोठे भाऊ", "mothe bhau"], "Z+": ["मोठी बहीण", "mothi bahin"] },
  oblique,
  of: (_, noun, isLast) => {
    if (!isLast) return ["च्या ", "chya "];
    if (isWoman(noun)) return ["ची ", "chi "];
    return isYoungMan(noun) || noun.join("") === "H" ? ["चा ", "cha "] : ["चे ", "che "];
  },
});
