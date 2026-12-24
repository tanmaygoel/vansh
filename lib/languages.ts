/** The languages that Saaras, Bulbul and Mayura all cover. */
export const LANGUAGES = {
  "hi-IN": "हिन्दी",
  "en-IN": "English",
  "bn-IN": "বাংলা",
  "gu-IN": "ગુજરાતી",
  "kn-IN": "ಕನ್ನಡ",
  "ml-IN": "മലയാളം",
  "mr-IN": "मराठी",
  "od-IN": "ଓଡ଼ିଆ",
  "pa-IN": "ਪੰਜਾਬੀ",
  "ta-IN": "தமிழ்",
  "te-IN": "తెలుగు",
} as const;

export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as [Language, ...Language[]];

export const ENGLISH_NAMES: Record<Language, string> = {
  "hi-IN": "Hindi",
  "en-IN": "English",
  "bn-IN": "Bengali",
  "gu-IN": "Gujarati",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "mr-IN": "Marathi",
  "od-IN": "Odia",
  "pa-IN": "Punjabi",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
};
