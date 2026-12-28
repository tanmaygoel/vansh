import type { Language } from "./languages";
import { MESSAGES } from "./limits";

/** What can go wrong while an elder is talking, for families who chose Hindi. Everything else on these screens already is in Hindi. */
const HINDI: Record<string, string> = {
  "No connection. Please check the internet and try again.": "इंटरनेट नहीं चल रहा है।",
  "Something went wrong. Please try again.": "कुछ गड़बड़ हो गई। एक बार फिर कोशिश कीजिए।",
  "Sarvam did not answer. Please try again.": "अभी आवाज़ पढ़ी नहीं जा सकी। एक बार फिर कोशिश कीजिए।",
  "This conversation has ended. Please start again.": "यह बातचीत ख़त्म हो गई है। फिर से शुरू कीजिए।",
  "This family link does not work.": "यह लिंक काम नहीं कर रहा है।",
  "The microphone is blocked. Allow it for this site in your browser's settings, then try again.":
    "माइक बंद है। ब्राउज़र की सेटिंग में इस साइट को माइक की इजाज़त दीजिए, फिर दोबारा कोशिश कीजिए।",
  "No microphone was found on this device.": "इस फ़ोन में माइक नहीं मिला।",
  [MESSAGES.family]: "आज के लिए इतना ही। आपका परिवार इसी लिंक पर सुरक्षित है। कल फिर बात करेंगे।",
  [MESSAGES.site]: "आज वंश बहुत से परिवारों से बात कर चुका है। आपका परिवार इसी लिंक पर सुरक्षित है। कल फिर आइए।",
};

export const inLanguage = (message: string, language: Language): string => (language === "hi-IN" ? (HINDI[message] ?? message) : message);
