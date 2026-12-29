import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Sender } from "@/lib/conversation";
import { answerTo, passes } from "@/lib/family/agenda";
import { applyChanges } from "@/lib/family/apply";
import { hasRelationWord, isNotAName } from "@/lib/family/heard-words";
import { listenFor } from "@/lib/family/names";
import { add, apply, check, named, parentsOf, person, relate, say, teller } from "./helpers";

/** Each of these went wrong on the live site on 28 December 2026, with an invented family and computer-made voices. */
describe("a relation that is not the one asked about", () => {
  const children = { kind: "names", of: "me", m: "beta", f: "beti" } as const;
  it.each(["मेरे grandfather का नाम गोपाल था।", "मेरा पोता गोपाल है", "My uncle Gopal", "मेरा भतीजा गोपाल", "My brothers Gopal and Dinesh"])("does not make a son of %s", (said) => {
    expect(hasRelationWord(said)).toBe(true);
    expect(answerTo(children, [add("p1", "गोपाल", { gender: "m" })], said, teller()).some((c) => c.op === "add_relation")).toBe(false);
  });
  it("still places a bare name", () => {
    expect(answerTo(children, [add("p1", "गोपाल", { gender: "m" })], "गोपाल", teller())).toContainEqual(expect.objectContaining({ op: "add_relation", word: "beta" }));
  });
});

describe("words that are not names", () => {
  it.each(["छोटी बहन", "हैं", "दो", "मेरी पत्नी", "younger sister", "two"])("does not take %s for a person", (name) => {
    expect(isNotAName(name)).toBe(true);
    expect(check([add("p1", name), relate("p1", "behen", "e1")], `${name} बहन`).changes).toEqual([]);
  });
  it.each(["किरण", "माता प्रसाद", "Kiran", "राम स्वरूप", "दो सिंह"])("keeps %s", (name) => expect(isNotAName(name)).toBe(false));
});

describe("two people with one name", () => {
  const family = () => {
    let tree = say(teller(), "pita", "Kailash").tree;
    tree = say(tree, "dada", "Gopal").tree;
    return say(tree, "bhai", "Dinesh").tree;
  };
  it("adds an uncle who is called the same as a brother, and does not ask if father and grandfather are one person", () => {
    const tree = family();
    const [brother, father] = [named(tree, "Dinesh").id, named(tree, "Kailash").id];
    const plan = applyChanges(tree, [add("p1", "Dinesh"), relate("p1", "bhai", father)], [], {
      clipId: "c", language: "hi-IN", words: [], newId: () => crypto.randomUUID(),
      matches: new Map([["p1", [{ person: brother, same: "yes" }]]]),
    });
    expect(plan.questions.map((q) => q.text)).toEqual([]);
    const uncle = plan.tree.people.find((p) => p.names.latin === "Dinesh" && p.id !== brother)!;
    expect(parentsOf(plan.tree, uncle.id)).toContain(named(tree, "Gopal").id);
    expect(parentsOf(plan.tree, brother)).toEqual(parentsOf(tree, brother));
  });
  it("still asks when two people could both be the one who was named", () => {
    const tree = say(say(teller(), "tau", "Ramesh").tree, "mama", "Ramavtar").tree;
    const both = [named(tree, "Ramesh"), named(tree, "Ramavtar")].map((p) => ({ person: p.id, same: "yes" as const }));
    const plan = applyChanges(tree, [add("p1", "Rammu")], [], { clipId: "c", language: "hi-IN", words: [], newId: () => crypto.randomUUID(), matches: new Map([["p1", both]]) });
    expect(plan.questions.filter((q) => q.on_yes?.op === "same_person")).toHaveLength(2);
  });
  it("says which Dinesh it means", () => {
    const tree = family();
    const plan = applyChanges(tree, [add("p1", "Dinesh"), relate("p1", "mama")], [], {
      clipId: "c", language: "hi-IN", words: [], newId: () => crypto.randomUUID(),
      matches: new Map([["p1", [{ person: named(tree, "Dinesh").id, same: "unsure" }]]]),
    });
    expect(plan.questions[0]!.text).toBe("Dinesh नाम के एक और हैं, Kailash के बेटे। क्या ये वही हैं?");
  });
});

describe("hearing a new name", () => {
  const people = [person("a", "Sushila", { names: { latin: "Sushila", native: "सुशीला" } })];
  it("does not push the recogniser towards names it already knows when a new one is expected", () => {
    expect(listenFor(people, { key: "me:siblings", expects: { kind: "names" } })).toEqual([]);
    // "किरण आपके क्या लगते हैं?" has no key, and is often answered with more names.
    expect(listenFor(people, { key: null, expects: null })).toEqual([]);
    for (const q of [undefined, { key: "age:x", expects: { kind: "age" } }, { key: "story:x", expects: null }]) expect(listenFor(people, q)).toEqual(["सुशीला", "Sushila"]);
  });
});

describe("not knowing, as people say it", () => {
  it.each(["अरे मुझे क्या मालूम बेटा, बहुत पुरानी बात है।", "भगवान जाने", "क्या पता"])("moves on after %s", (said) => expect(passes(said)).toBe(true));
  it("does not lose a name that follows", () => expect(passes("भगवान जाने, शायद कैलाश नाम था")).toBe(false));
});

describe("a lost connection", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it("sends the recording by itself when the network is back", async () => {
    let online = false;
    const listeners: (() => void)[] = [];
    vi.stubGlobal("addEventListener", (type: string, run: () => void) => type === "online" && listeners.push(run));
    vi.stubGlobal("fetch", async (url: string) => {
      if (!online) throw new Error("offline");
      return Response.json(url.endsWith("/clips") ? { transcript: "सुशीला" } : { tree: teller() });
    });
    const heard = vi.fn();
    const sender = new Sender("/api/f/x", { line() {}, heard, tree() {}, unsent() {}, finished() {} });
    sender.add(new Float32Array(1600));
    await vi.advanceTimersByTimeAsync(6_000);
    expect(heard).not.toHaveBeenCalled();
    online = true;
    listeners.forEach((run) => run());
    await vi.advanceTimersByTimeAsync(100);
    expect(heard).toHaveBeenCalledOnce();
    expect(sender.isIdle).toBe(true);
  });
});
