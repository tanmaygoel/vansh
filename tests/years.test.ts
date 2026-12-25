import { describe, expect, it } from "vitest";
import type { Change } from "@/lib/family/changes";
import { commonYear } from "@/lib/family/years";
import { add, apply, check, named, parentsOf, person, relate, say, teller } from "./helpers";

describe("years in Indian calendars", () => {
  it.each([
    ["उनका जन्म संवत 2005 में हुआ", 2005, 1948],
    ["उनका जन्म संवत २००५ में हुआ", 2005, 1948],
    ["he was born in samvat 1990", 1990, 1933],
    ["शक संवत 1870 में", 1870, 1948],
    ["शके 1870 मध्ये", 1870, 1948],
    ["उनका जन्म 1950 में हुआ", 1950, 1950],
    ["Vikram was born in 1970", 1970, 1970],
    ["संवत 2005 में जन्म हुआ और फिर बहुत साल बाद वे दिल्ली आए और 1995 में गुज़र गए", 1995, 1995],
    ["संवत दो हज़ार पाँच में", 2005, 1948],
    ["संवत उन्नीस सौ पचास में", 1950, null],
  ])("%s", (text, said, year) => expect(commonYear(said, text)).toBe(year));

  it("saves the common year and drops one still to come", () => {
    const heard = (text: string, birth_year: number) =>
      check([{ op: "update_person", person: "e1", birth_year, evidence: text }], text).changes[0];
    expect(heard("जन्म संवत 2005 में", 2005)).toMatchObject({ birth_year: 1948 });
    expect(heard("जन्म 2095 में", 2095)).toMatchObject({ birth_year: null });
  });
});

describe("years that do not fit", () => {
  const born = (who: string, birth_year: number): Change => ({ op: "update_person", person: who, birth_year, evidence: "x" });
  const tree = () => ({ ...teller(), people: [person("me", "Mohan", { gender: "m", birth_year: 1955 })] });

  it("keeps the father, sets his year aside and asks", () => {
    const plan = apply(tree(), [add("p1", "Kailash", { birth_year: 1946 }), relate("p1", "pita")]);
    const father = named(plan.tree, "Kailash");
    expect(parentsOf(plan.tree, "me")).toContain(father.id);
    expect(father.birth_year).toBeNull();
    expect(plan.questions).toHaveLength(1);
    expect(plan.questions[0]).toMatchObject({ about: father.id });
    expect(plan.questions[0]!.text).toMatch(/1946.*1955.*के पिता हैं.*Kailash का जन्म किस साल/);
  });

  it("asks about the year just heard, not the one already known", () => {
    const before = say(teller(), "pita", "Kailash").tree;
    named(before, "Kailash").birth_year = 1930;
    const plan = apply(before, [born("me", 1935)]);
    expect(named(plan.tree, "Mohan").birth_year).toBeNull();
    expect(named(plan.tree, "Kailash").birth_year).toBe(1930);
    expect(plan.questions[0]!.text).toMatch(/Mohan का जन्म किस साल/);
  });

  it("asks when a death comes before a birth", () => {
    const plan = apply(tree(), [{ op: "update_person", person: "me", death_year: 1940, evidence: "x" }]);
    expect(named(plan.tree, "Mohan")).toMatchObject({ birth_year: 1955, death_year: null });
    expect(plan.questions[0]!.text).toMatch(/Mohan का देहांत किस साल/);
  });

  it("lets ordinary years through and does not nag about old ones", () => {
    const fine = apply(tree(), [add("p1", "Kailash", { birth_year: 1928, death_year: 1954 }), relate("p1", "pita")]);
    expect(fine.questions).toEqual([]);
    const odd = structuredClone(fine.tree);
    named(odd, "Kailash").birth_year = 1950;
    named(odd, "Kailash").death_year = null;
    expect(say(odd, "behen", "Lata").questions).toEqual([]);
  });
});
