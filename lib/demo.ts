import { applyChanges } from "./family/apply";
import { emblemsFor } from "./family/emblems";
import type { Change } from "./family/changes";
import type { Gender, Person, Story, Tree } from "./family/types";
import type { RelationWord } from "./family/words";

/** The Kesari family is invented, and so is everything they say. No real person is described here. */
export const DEMO_ROOT = "demo-0";
export const DEMO_FAMILY = "The Kesari family";

interface DemoClip {
  id: string;
  /** Who is talking: the root, or someone already on the tree. */
  teller: string;
  text: string;
  people?: [name: string, latin: string, word: RelationWord, of: string, evidence: string, place?: string][];
  about: string[];
}

const ROOT = "Mohan";

export const DEMO_CLIPS: DemoClip[] = [
  {
    id: "vaidya",
    teller: ROOT,
    text: "मेरे दादाजी हरिनारायण गाँव के वैद्य थे। आधी रात को भी कोई बुलाने आ जाए, तो लालटेन लेकर निकल पड़ते थे। पैसे किसी से नहीं माँगे।",
    people: [["हरिनारायण", "Harinarayan", "dada", ROOT, "मेरे दादाजी हरिनारायण"]],
    about: ["Harinarayan"],
  },
  {
    id: "song",
    teller: ROOT,
    text: "दादी शांति सुबह चार बजे चक्की चलाती थीं, और साथ में गाती थीं। हम बच्चे उसी गाने से जागते थे। वो गाना आज भी मुझे पूरा याद है।",
    people: [["शांति", "Shanti", "dadi", ROOT, "दादी शांति"]],
    about: ["Shanti"],
  },
  {
    id: "cloth",
    teller: ROOT,
    text: "मेरे पिताजी कैलाश रेलवे में थे, और ताऊजी रमेश की जयपुर में कपड़े की दुकान थी। दिवाली पर ताऊजी एक ही थान से सबके कपड़े सिलवाते थे। फ़ोटो में पूरा परिवार एक जैसा दिखता है।",
    people: [
      ["कैलाश", "Kailash", "pita", ROOT, "मेरे पिताजी कैलाश"],
      ["रमेश", "Ramesh", "tau", ROOT, "ताऊजी रमेश", "जयपुर"],
    ],
    about: ["Ramesh", "Kailash"],
  },
  {
    id: "pickle",
    teller: ROOT,
    text: "ताईजी कमला का आम का अचार पूरे मोहल्ले में मशहूर था। उनका बेटा अनिल और मैं रात को छत पर जाकर मर्तबान खोलते थे। पकड़ा हर बार अनिल ही जाता था, मैं कभी नहीं।",
    people: [
      ["कमला", "Kamla", "tai", ROOT, "ताईजी कमला"],
      ["अनिल", "Anil", "beta", "Ramesh", "उनका बेटा अनिल"],
    ],
    about: ["Kamla", "Anil"],
  },
  {
    id: "bicycle",
    teller: ROOT,
    text: "बुआ किरण गाँव की पहली लड़की थीं जिन्होंने साइकिल चलाई। लोगों ने बहुत बातें कीं। दादाजी ने कुछ नहीं कहा, बस अगले दिन साइकिल में घंटी लगवा दी।",
    people: [["किरण", "Kiran", "bua", ROOT, "बुआ किरण"]],
    about: ["Kiran", "Harinarayan"],
  },
  {
    id: "wedding",
    teller: ROOT,
    text: "माँ पुष्पा और पिताजी की शादी में बारात बैलगाड़ी से गई थी। रास्ते में बारिश आ गई। पिताजी सेहरा बचाने के लिए पूरे रास्ते छाता पकड़े बैठे रहे।",
    people: [["पुष्पा", "Pushpa", "maa", ROOT, "माँ पुष्पा"]],
    about: ["Pushpa", "Kailash"],
  },
  {
    id: "brother",
    teller: "Pushpa",
    text: "मेरा छोटा भाई विनोद मेरी विदाई में इतना रोया, कि बाराती भी रोने लगे। कैलाश जी आज भी उसे चिढ़ाते हैं।",
    people: [["विनोद", "Vinod", "chhota_bhai", "Pushpa", "मेरा छोटा भाई विनोद"]],
    about: ["Vinod", "Pushpa"],
  },
  {
    id: "seat",
    teller: ROOT,
    text: "मेरी पत्नी सुधा से मैं पहली बार बस में मिला था। उसने मेरी सीट ले ली थी। तीस साल हो गए, सीट आज तक वापस नहीं मिली।",
    people: [["सुधा", "Sudha", "patni", ROOT, "मेरी पत्नी सुधा"]],
    about: ["Sudha"],
  },
  {
    id: "doctor",
    teller: ROOT,
    text: "छोटी बहन नीला हमारे घर की पहली डॉक्टर बनी। जिस दिन उसका नतीजा आया, पिताजी दादाजी की पुरानी लालटेन लेकर आए और उसके हाथ में रख दी।",
    people: [["नीला", "Neela", "chhoti_behen", ROOT, "छोटी बहन नीला"]],
    about: ["Neela", "Harinarayan"],
  },
  {
    id: "phone",
    teller: ROOT,
    text: "और हमारी बेटी तारा, वही ये सारी कहानियाँ फ़ोन पर रिकॉर्ड करती है। मैं रुकता हूँ तो कहती है, पापा, बोलते रहिए।",
    people: [["तारा", "Tara", "beti", ROOT, "हमारी बेटी तारा"]],
    about: ["Tara"],
  },
];

/** People that a relative has looked at and said are right. */
const CHECKED = new Set(["Harinarayan", "Shanti", "Kailash", "Pushpa", "Sudha", "Neela", "Tara"]);

export const demoRoot: Person = {
  id: DEMO_ROOT,
  names: { latin: ROOT, native: "मोहन" },
  nicknames: [],
  gender: "m" satisfies Gender,
  living: true,
  place: null,
  birth_year: null,
  death_year: null,
  is_placeholder: false,
  confirmed: true,
  clip_id: null,
  evidence: null,
};

/** The demo goes through the same rules as a real conversation, one recording after another. */
export function demoFamily(): { tree: Tree; stories: Story[]; tellers: Map<string, string>; steps: Tree[] } {
  let tree: Tree = { people: [demoRoot], links: [], orders: [] };
  const stories: Story[] = [];
  const tellers = new Map<string, string>();
  /** The tree as it stood before the first recording, and after each one. */
  const steps = [tree];
  let n = 1;
  for (const clip of DEMO_CLIPS) {
    const idOf = (latin: string) => tree.people.find((p) => p.names.latin === latin)?.id ?? latin;
    const words = clip.text.split(" ");
    const changes: Change[] = (clip.people ?? []).flatMap(([name, latin, word, of, evidence, place]): Change[] => [
      { op: "add_person", temp_id: latin, name, name_latin: latin, place, evidence },
      { op: "add_relation", person: latin, word, of: idOf(of), evidence },
    ]);
    changes.push({ op: "add_story", about: clip.about.map(idOf), text: clip.text, evidence_start_word: 0, evidence_end_word: words.length - 1 });
    tellers.set(clip.id, idOf(clip.teller));
    const plan = applyChanges(tree, changes, [], { clipId: clip.id, language: "hi-IN", words: [], newId: () => `demo-${n++}` });
    tree = plan.tree;
    steps.push(tree);
    stories.push(...plan.save.stories.map((s) => ({ ...s, id: clip.id })));
  }
  for (const p of tree.people) p.confirmed ||= CHECKED.has(p.names.latin ?? "");
  tree.emblems = emblemsFor(tree, stories);
  return { tree, stories, tellers, steps: steps.map((s) => ({ ...s, emblems: tree.emblems })) };
}

export const demoTree = (): Tree => demoFamily().tree;
