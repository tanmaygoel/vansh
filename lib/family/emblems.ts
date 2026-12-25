import type { Person, Story, Tree } from "./types";

/**
 * Words that call for each picture. Code picks it, so the same story always gives the same picture.
 * A star stands for any ending. `loose` words are common in every family story, so they are used
 * only when nothing better is near the person's name.
 */
const WORDS = {
  lantern: { words: "लालटेन*, चिराग*, lantern, laltain, oil lamp" },
  mill: { words: "चक्की*, आटा, आटे, पीसती, flour, chakki, grindstone" },
  cloth: { words: "कपड़े, कपड़ा, कपड़ों, थान*, बुनकर, साड़ी, साड़ियाँ, साड़ियां, cloth, fabric, saree*, sari*, weaver, textile*" },
  jar: { words: "अचार, मर्तबान, मुरब्बा, papad, पापड़, pickle*, achar" },
  cycle: { words: "साइकिल*, साईकिल*, cycle, bicycle, cycling" },
  train: { words: "रेल*, ट्रेन*, स्टेशन*, train*, railway*, station" },
  umbrella: { words: "छाता, छाते, छतरी, umbrella, बारिश, बरसात, monsoon", loose: "rain" },
  shehnai: { words: "शादी, विदाई, बारात, बाराती*, ब्याह, शहनाई, दूल्हा, दुल्हन, wedding, married, baraat, shehnai, bride, groom" },
  moon: { words: "चाँद, चांद, तारे, छत, moon, terrace, rooftop", loose: "रात, night" },
  book: { words: "किताब*, लेखक, पुस्तक*, library, लाइब्रेरी, कविता*, book*, poet, poem*, writer" },
  bus: { words: "बस में, बस से, बस का, बस की, बस स्टैंड, बस अड्डे, बस ड्राइवर, bus, buses" },
  stethoscope: { words: "डॉक्टर*, डाक्टर*, अस्पताल*, नर्स, doctor*, hospital, nurse" },
  phone: { words: "फ़ोन*, मोबाइल, phone, telephone, mobile" },
  mortar: { words: "वैद्य*, हकीम*, जड़ी*, आयुर्वेद*, vaidya, hakim, ayurved*, herbs", loose: "दवा*, दवाई*, medicine*" },
  temple: { words: "मंदिर*, मन्दिर*, पुजारी, पूजा, तीर्थ*, हरिद्वार, temple, priest, pilgrimage, puja" },
  school: { words: "स्कूल*, मास्टर*, अध्यापक*, अध्यापिका, टीचर*, शिक्षक*, पाठशाला, school, teacher*, headmaster, professor" },
  tea: { words: "चाय*, tea, chai" },
  thali: { words: "रोटी, रोटियाँ, रोटियां, रसोई, पकाती, पकाते, खीर, खाना बनाती, cooked, cooking, kitchen, roti*, recipe*", loose: "खाना, food" },
  sweets: { words: "मिठाई*, लड्डू*, जलेबी*, हलवाई*, गुड़, sweets, laddu*, laddoo*, jalebi*" },
  mango: { words: "आम के पेड़, आमों, बाग, बगीचा, बगीचे, mango*, orchard, garden" },
  tree: { words: "पेड़*, नीम, बरगद, पीपल, जंगल*, tree, trees, forest, banyan, neem" },
  wheat: { words: "खेत*, खेती*, किसान*, फसल*, गेहूँ, गेहूं, धान, farm*, field*, harvest, wheat" },
  cow: { words: "गाय*, भैंस*, बैल, बैलों, cow*, buffalo*, cattle", loose: "दूध, milk" },
  boat: { words: "नाव*, नदी*, गंगा*, मछली*, समुद्र*, boat*, river*, fish*, sea, ganga, ship*" },
  letter: { words: "चिट्ठी*, चिट्ठियाँ, चिट्ठियां, पोस्टमैन, डाकिया, डाकखाने, डाकघर, letter*, postman, post office" },
  radio: { words: "रेडियो*, radio, transistor" },
  camera: { words: "कैमरा, कैमरे, फ़ोटोग्राफ़र, फोटोग्राफर, camera*, photographer", loose: "फ़ोटो, फोटो, तस्वीर*, photo*" },
  scooter: { words: "स्कूटर*, मोटरसाइकिल*, बुलेट, scooter*, motorcycle*, motorbike" },
  car: { words: "कार, गाड़ी चलाते, ट्रक*, जीप, टैक्सी, ड्राइवर, एम्बेसडर, car, truck*, jeep, taxi, ambassador" },
  plane: { words: "हवाई*, विदेश*, अमेरिका, लंदन, दुबई, plane, airport, abroad, america, london, dubai, pilot" },
  medal: { words: "फ़ौज*, फौज*, सेना, सिपाही, सूबेदार, लड़ाई में, पुलिस*, army, soldier, police*, navy, air force, regiment, medal*, war" },
  cricket: { words: "क्रिकेट*, cricket*, बल्लेबाज़*, बल्लेबाज*" },
  tabla: { words: "तबला, तबले, हारमोनियम, ढोलक*, संगीत*, भजन*, गाना, गाने, गीत*, गाती, गाते, tabla, harmonium, music*, song*, singing, sang, singer, bhajan*" },
  sewing: { words: "सिलाई*, दर्ज़ी*, दर्जी*, मशीन चलाती, बुनाई, स्वेटर*, tailor*, sewing, knitting, sweater*, stitched" },
  scales: { words: "दुकान*, दुकानदार, व्यापार*, किराना, बाज़ार, बाजार, shop*, trader, business, merchant, grocery" },
  coins: { words: "मुनीम*, बैंक*, बही, हिसाब, bank*, accountant, savings", loose: "पैसे, पैसा, रुपये, रुपए, money" },
  bangles: { words: "चूड़ी, चूड़ियाँ, चूड़ियां, कंगन*, गहने, गहनों, सुनार, bangle*, jewell*, jewel*, goldsmith" },
  kite: { words: "पतंग*, kite*" },
  diya: { words: "दिवाली*, दीवाली*, दीपावली, दीया, दीये, diwali, diya*" },
  clock: { words: "घड़ी*, clock*, watchmaker, wristwatch" },
  matka: { words: "कुआँ, कुएँ, कुआं, कुएं, मटका, मटके, घड़ा, घड़े, कुम्हार, well water, water pot, potter*" },
  glasses: { words: "चश्मा, चश्मे, spectacles, glasses" },
  scroll: { words: "वकील*, अदालत*, जज, कचहरी, lawyer*, court, judge, advocate" },
  tools: { words: "बढ़ई, मिस्त्री*, लोहार, कारखाने, कारख़ाने, फ़ैक्ट्री*, फैक्ट्री*, इंजीनियर*, carpenter, mechanic, factory, engineer*, blacksmith" },
  film: { words: "सिनेमा*, फ़िल्म*, फिल्म*, नाटक*, cinema, film*, movie*, theatre" },
  house: { words: "हवेली*, मकान बनवाया, haveli, mansion", loose: "मकान*, घर, home, house" },
} satisfies Record<string, { words: string; loose?: string }>;

export type EmblemName = keyof typeof WORDS;
export const EMBLEMS = Object.keys(WORDS) as EmblemName[];

/** ज़ and ज are typed both ways, and so are upper and lower case. */
const plain = (text: string) => text.normalize("NFD").replaceAll("\u093c", "").toLowerCase();

const finder = (list: string) =>
  new RegExp(
    `(?<![\\p{L}\\p{M}])(?:${plain(list)
      .split(", ")
      .map((w) => w.replaceAll("*", "[\\p{L}\\p{M}]*"))
      .join("|")})(?![\\p{L}\\p{M}])`,
    "gu",
  );
const FINDERS = EMBLEMS.map((name) => {
  const { words, loose }: { words: string; loose?: string } = WORDS[name];
  return { name, near: finder(words), loose: loose ? finder(loose) : null };
});

/** A word before the name is more likely to be about somebody else. */
const BEFORE = 2;
const LOOSE = 150;
/** For someone a story mentions but is not mainly about. */
const ASIDE = 60;

function choices(person: Person, story: Story): { name: EmblemName; far: number }[] {
  const text = plain(story.text);
  const called = [person.names.native, person.names.latin, ...person.nicknames].filter((n): n is string => !!n).map(plain);
  const said = called.map((n) => text.indexOf(n)).filter((i) => i >= 0);
  const at = said.length ? Math.min(...said) : 0;
  const aside = story.people[0] === person.id ? 0 : ASIDE;
  return FINDERS.flatMap(({ name, near, loose }) => {
    const far = (find: RegExp | null, extra: number) => (find ? [...text.matchAll(find)].map((m) => (m.index >= at ? m.index - at : (at - m.index) * BEFORE) + extra) : []);
    const all = [...far(near, aside), ...far(loose, aside + LOOSE)];
    return all.length ? [{ name, far: Math.min(...all) }] : [];
  });
}

/**
 * One picture for each person, from what was said about them. Two people share a picture only when
 * there is nothing else to choose. Someone with no story yet has none, and is shown by their initial.
 */
export function emblemsFor(tree: Tree, stories: Story[]): Record<string, EmblemName> {
  const people = tree.people.filter((p) => !p.is_placeholder);
  const all = people
    .flatMap((p) => stories.filter((s) => s.people.includes(p.id)).flatMap((s) => choices(p, s).map((c) => ({ ...c, id: p.id }))))
    .sort((a, b) => a.far - b.far);
  const chosen: Record<string, EmblemName> = {};
  const taken = new Set<EmblemName>();
  for (const { id, name } of all) {
    if (chosen[id] || taken.has(name)) continue;
    chosen[id] = name;
    taken.add(name);
  }
  for (const { id, name } of all) chosen[id] ??= name;
  // Whoever talked first keeps the book.
  const first = people[0];
  if (first && stories.length) chosen[first.id] ??= "book";
  return chosen;
}
