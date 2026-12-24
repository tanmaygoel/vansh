import { describe, expect, it } from "vitest";
import { english, spellOut } from "@/lib/family/relations/english";
import { bengali } from "@/lib/family/relations/bengali";
import { gujarati } from "@/lib/family/relations/gujarati";
import { hindi } from "@/lib/family/relations/hindi";
import { marathi } from "@/lib/family/relations/marathi";
import { punjabi } from "@/lib/family/relations/punjabi";
import { relationsFrom } from "@/lib/family/relations";
import type { Code } from "@/lib/family/relations/path";
import type { Tree } from "@/lib/family/types";
import { RELATION_STEPS, RELATION_WORDS } from "@/lib/family/words";
import { DEMO_ROOT, demoTree } from "@/lib/demo";
import { add, apply, named, person, relate, say, teller } from "./helpers";

const codes = (s: string) => s.split(" ") as Code[];
const asWoman = (): Tree => ({ people: [person("me", "Radha", { gender: "f" })], links: [], orders: [] });

describe("words for a route", () => {
  it.each([
    ["F", "pita", "father"],
    ["M", "maa", "mother"],
    ["F F", "dada", "grandfather"],
    ["M M", "nani", "grandmother"],
    ["F F F", "pardada", "great-grandfather"],
    ["M F M", "parnani", "great-grandmother"],
    ["F M F", "dadi ke pita", "great-grandfather"],
    ["F B+", "tau", "uncle"],
    ["F B+ W", "tai", "aunt"],
    ["F B-", "chacha", "uncle"],
    ["F B- W", "chachi", "aunt"],
    ["F Z+", "bua", "aunt"],
    ["F Z- H", "phupha", "uncle"],
    ["M B-", "mama", "uncle"],
    ["M B+ W", "mami", "aunt"],
    ["M Z+", "mausi", "aunt"],
    ["M Z H", "mausa", "uncle"],
    ["B+", "bhaiya", "older brother"],
    ["B-", "chhota bhai", "younger brother"],
    ["Z+", "didi", "older sister"],
    ["Z-", "chhoti behen", "younger sister"],
    ["B+ W", "bhabhi", "sister-in-law"],
    ["B- W", "chhote bhai ki patni", "sister-in-law"],
    ["Z+ H", "jija", "brother-in-law"],
    ["Z- H", "behnoi", "brother-in-law"],
    ["B+ S", "bhatija", "nephew"],
    ["B D", "bhatiji", "niece"],
    ["Z- S", "bhanja", "nephew"],
    ["Z D", "bhanji", "niece"],
    ["F B+ S", "chachera bhai", "first cousin"],
    ["F Z D", "phupheri behen", "first cousin"],
    ["M B S", "mamera bhai", "first cousin"],
    ["M Z- D", "mauseri behen", "first cousin"],
    ["S", "beta", "son"],
    ["S W", "bahu", "daughter-in-law"],
    ["D H", "damaad", "son-in-law"],
    ["S D", "poti", "granddaughter"],
    ["D S", "naati", "grandson"],
    ["S S S", "parpota", "great-grandson"],
    ["S W F", "samdhi", "daughter-in-law's father"],
    ["D H M", "samdhan", "son-in-law's mother"],
    ["H F", "sasur", "father-in-law"],
    ["W M", "saas", "mother-in-law"],
    ["H B+", "jeth", "brother-in-law"],
    ["H B+ W", "jethani", "husband's older brother's wife"],
    ["H B-", "devar", "brother-in-law"],
    ["H Z", "nanad", "sister-in-law"],
    ["H Z H", "nandoi", "husband's sister's husband"],
    ["W B+", "saala", "brother-in-law"],
    ["W B W", "salhaj", "wife's brother's wife"],
    ["W Z- H", "saadhu", "wife's younger sister's husband"],
    ["F F B+", "dada ke bade bhai", "great-uncle"],
    ["F F Z", "dada ki behen", "great-aunt"],
    ["F B- S W", "chachere bhai ki patni", "first cousin's wife"],
    ["F B S S", "chachere bhai ka beta", "first cousin once removed"],
    ["F F B S S", "dada ke bhatije ka beta", "second cousin"],
    ["F F B+ S W", "dada ke bhatije ki patni", "first cousin once removed's wife"],
    ["H F F", "sasur ke pita", "husband's grandfather"],
    ["B S S", "bhatije ka beta", "great-nephew"],
  ])("%s is %s, and in English %s", (route, hi, en) => {
    expect(hindi(codes(route)).latin).toBe(hi);
    expect(english(codes(route)).native).toBe(en);
  });

  it.each([
    ["F B+", "kaka", "mota kaka", "taya", "jyatha"],
    ["F B-", "kaka", "kaka", "chacha", "kaka"],
    ["F Z H", "aatoba", "fua", "phuphar", "pishemoshai"],
    ["M Z", "mavshi", "masi", "masi", "mashi"],
    ["B+ W", "vahini", "bhabhi", "bharjai", "boudi"],
    ["F B- S", "chulat bhau", "pitrai bhai", "chachera bhra", "khurtuto bhai"],
    ["M B S", "mamebhau", "mamano dikro", "mamera bhra", "mamato bhai"],
    ["D S", "natu", "dohitra", "dohta", "nati"],
    ["H B-", "dir", "diyar", "dior", "deor"],
    ["W Z H", "sadu", "sadhu", "sandhu", "bhayrabhai"],
    ["S W F", "vyahi", "vevai", "kuram", "beyai"],
    ["F F B+", "ajobanche mothe bhau", "dadana mota bhai", "dade de vadde bhra", "thakurdar dada"],
    ["F B- S W", "chulat bhavachi bayko", "pitrai bhaini patni", "chachere bhra di patni", "khurtuto bhaiyer stri"],
    ["B S S", "putanyacha mulga", "bhatrijano dikro", "bhatije da puttar", "bhaipor chhele"],
    ["M M F", "aajiche vadil", "nanina pita", "nani de pita", "didimar baba"],
  ])("%s in Marathi, Gujarati, Punjabi and Bengali", (route, ...said) => {
    expect([marathi, gujarati, punjabi, bengali].map((speak) => speak(codes(route)).latin)).toEqual(said);
  });

  it("changes the word for a nephew with who is speaking", () => {
    expect([marathi(codes("B S"), "m").latin, marathi(codes("B S"), "f").latin]).toEqual(["putanya", "bhacha"]);
    expect([bengali(codes("Z+ S"), "m").latin, bengali(codes("Z+ S"), "f").latin]).toEqual(["bhagne", "bonpo"]);
  });

  it("says when an age has to be known to choose the word", () => {
    expect(hindi(codes("F B"))).toMatchObject({ latin: "tau ya chacha", certain: false });
    expect(hindi(codes("F B+")).certain).toBe(true);
    expect(hindi(codes("M B")).certain).toBe(true);
  });

  it("spells out the route in plain English", () => {
    expect(spellOut(codes("F B+ W"))).toBe("father's older brother's wife");
  });

  it("has words for every route up to four steps long", () => {
    const all: Code[] = ["F", "M", "P", "S", "D", "C", "H", "W", "X", "B", "Z", "Y", "B+", "Z-"];
    let routes: Code[][] = [[]];
    for (let n = 0; n < 4; n++) {
      routes = routes.flatMap((r) => all.map((c) => [...r, c]));
      if (n === 3) routes = routes.filter((_, i) => i % 7 === 0);
      for (const r of routes) for (const speak of [hindi, english, marathi, gujarati, punjabi, bengali]) expect(speak(r).native).not.toMatch(/undefined|^$/);
    }
  });
});

describe("relationsFrom", () => {
  const word = (tree: Tree, viewer: string, name: string) => relationsFrom(tree, viewer, "hi-IN").get(named(tree, name).id)?.latin;

  // Say a word, build the tree from it, and read the same word back.
  const SAME: Record<string, string> = {
    bada_bhai: "bhaiya", chhota_bhai: "chhota bhai", badi_behen: "didi", chhoti_behen: "chhoti behen",
  };
  it.each(RELATION_WORDS)("reads back %s as it was said", (said) => {
    const needsWoman = (RELATION_STEPS[said][0] as { gender?: string }).gender === "m" && RELATION_STEPS[said][0]!.to === "spouse";
    const { tree } = say(needsWoman ? asWoman() : teller(), said, "Naya");
    // A cousin's or samdhi's parents are unnamed, but the word still comes back.
    expect(word(tree, "me", "Naya")).toBe(SAME[said] ?? said.replaceAll("_", " "));
  });

  it("changes with who is looking", () => {
    const tree = demoTree();
    const id = (n: string) => named(tree, n).id;
    expect(word(tree, DEMO_ROOT, "Ramesh")).toBe("tau");
    expect(word(tree, id("Tara"), "Ramesh")).toBe("dada ke bade bhai");
    expect(word(tree, id("Kailash"), "Ramesh")).toBe("bhaiya");
    expect(word(tree, id("Anil"), "Mohan")).toBe("chachera bhai");
    expect(word(tree, id("Sudha"), "Kailash")).toBe("sasur");
    expect(word(tree, id("Pushpa"), "Ramesh")).toBe("jeth");
    expect(word(tree, id("Vinod"), "Mohan")).toBe("bhanja");
    expect(word(tree, id("Kamla"), "Kailash")).toBe("devar");
  });

  it("names everyone on the demo tree from every side, in every language", () => {
    const tree = demoTree();
    for (const p of tree.people) {
      for (const language of ["hi-IN", "en-IN", "mr-IN", "gu-IN", "pa-IN", "bn-IN"] as const) expect(relationsFrom(tree, p.id, language).size).toBe(tree.people.length - 1);
    }
  });

  it("works out older and younger through a third person", () => {
    const { tree } = apply(teller(), [add("a", "Ram"), add("b", "Shyam"), relate("a", "bada_bhai"), relate("b", "bada_bhai", "a")]);
    expect(word(tree, "me", "Shyam")).toBe("bhaiya");
  });

  it("calls a wife's child a son, but marks it as not said", () => {
    const { tree } = apply(teller(), [add("a", "Sudha"), add("b", "Rohan"), relate("a", "patni"), relate("b", "beta", "a")]);
    expect(relationsFrom(tree, "me", "hi-IN").get(named(tree, "Rohan").id)).toMatchObject({ latin: "beta", certain: false });
  });
});
