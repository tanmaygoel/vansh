import type { Change, Unsure } from "./changes";
import type { Matches } from "./match";
import { holdsTreeTogether } from "./remove";
import { fixLatin, nameKey, nameKeys, sharesName } from "./names";
import { nativeName, type Gender, type Link, type Person, type SiblingOrder, type Story, type Tree, type Word } from "./types";
import { genderOf, RELATION_STEPS, type RelationWord, type Step } from "./words";
import { askAboutYears, yearClashes } from "./years";

export interface Question {
  text: string;
  about: string | null;
  /** What a plain yes to this question means. */
  on_yes: Change | null;
}

const YES = { evidence: "हाँ" };
const isTheir = (person: Person, word: RelationWord, of: Person): Change => ({ op: "add_relation", person: person.id, word, of: of.id, ...YES });

export interface Plan {
  tree: Tree;
  /** Rows to write, and unnamed placeholders that turned out to be a named person. */
  save: { people: Person[]; links: Link[]; orders: SiblingOrder[]; stories: Story[] };
  remove: { people: string[]; links: string[]; orders: string[] };
  /** Two entries that turned out to be one person, in order. */
  merge: { gone: string; kept: string }[];
  /** People the speaker said should not be on the tree. */
  forget: string[];
  /** People whose name was put right. They now point to the recording with the right name. */
  renamed: string[];
  questions: Question[];
  problems: string[];
}

export interface ApplyContext {
  clipId: string;
  language: string;
  words: Word[];
  newId: () => string;
  /** Which new names are someone already here. Without it, only equal names match. */
  matches?: Matches;
  /** What a plain yes to the last question means. It is done first, so that names said with it find their place. */
  yes?: Change[];
  /** People who have talked here. Their recordings hang on them, so they stay. */
  keep?: Set<string>;
}

/** Thrown when the words said do not settle one answer. The change is undone and the question is asked. */
class Ask extends Error {
  constructor(readonly question: Question) {
    super(question.text);
  }
}

/** Thrown when someone who is married would get another husband or wife. */
class AnotherMarriage extends Ask {}

/** Thrown when a change cannot be true, such as a person being their own ancestor. */
class Impossible extends Error {}

/** `whose` tells two people with one name apart: "कैलाश के बेटे". */
const samePerson = (a: Person, b: Person, whose = ""): Question => ({
  text:
    whose && sharesName(a, b)
      ? `${nativeName(b)} नाम के एक और हैं, ${whose}। क्या ये वही हैं?`
      : `${nativeName(a)} और ${nativeName(b)}, क्या ये एक ही व्यक्ति हैं?`,
  about: b.id,
  on_yes: { op: "same_person", a: a.id, b: b.id, ...YES },
});

const howRelated = (p: Person): string => `आप${p.gender === "f" ? "की क्या लगती" : "के क्या लगते"} हैं?`;

const secondMarriage = (of: Person, another: Person): Question => {
  const isWoman = another.gender === "f" || (another.gender === null && of.gender === "m");
  return {
    text: `क्या ${nativeName(another)} जी ${nativeName(of)} जी ${isWoman ? "की दूसरी पत्नी" : "के दूसरे पति"} हैं?`,
    about: another.id,
    on_yes: { op: "add_link", type: "spouse_of", from: of.id, to: another.id, again: true, ...YES },
  };
};

class Draft {
  merge: Plan["merge"] = [];
  forget: string[] = [];
  /** Things to check with the speaker about changes that were kept. */
  doubts: Question[] = [];

  constructor(
    readonly tree: Tree,
    private readonly ctx: ApplyContext,
    private evidence: string = "",
  ) {}

  fork(evidence: string): Draft {
    const copy = new Draft(structuredClone(this.tree), this.ctx, evidence);
    copy.merge = [...this.merge];
    copy.forget = [...this.forget];
    copy.doubts = [...this.doubts];
    return copy;
  }

  get(id: string): Person {
    const p = this.tree.people.find((x) => x.id === id);
    if (!p) throw new Impossible(`There is no person ${id}.`);
    return p;
  }

  add(p: Partial<Person>): Person {
    const person: Person = {
      id: this.ctx.newId(),
      names: {},
      nicknames: [],
      gender: null,
      living: null,
      place: null,
      birth_year: null,
      death_year: null,
      is_placeholder: false,
      confirmed: false,
      clip_id: this.ctx.clipId,
      evidence: this.evidence || null,
      ...p,
    };
    this.tree.people.push(person);
    return person;
  }

  parents(id: string): Person[] {
    return this.tree.links.filter((l) => l.type === "parent_of" && l.to_person === id).map((l) => this.get(l.from_person));
  }

  children(id: string): Person[] {
    return this.tree.links.filter((l) => l.type === "parent_of" && l.from_person === id).map((l) => this.get(l.to_person));
  }

  spouses(id: string): Person[] {
    return this.tree.links
      .filter((l) => l.type === "spouse_of" && (l.from_person === id || l.to_person === id))
      .map((l) => this.get(l.from_person === id ? l.to_person : l.from_person));
  }

  /** Who someone is, by the closest named person: "कैलाश के बेटे". Empty when nobody named is near. */
  whose(id: string): string {
    const isNamed = (p: Person) => !p.is_placeholder;
    const isWoman = this.get(id).gender === "f";
    const [parent, spouse, child] = [this.parents(id).find(isNamed), this.spouses(id).find(isNamed), this.children(id).find(isNamed)];
    if (parent) return `${nativeName(parent)} ${isWoman ? "की बेटी" : "के बेटे"}`;
    if (spouse) return `${nativeName(spouse)} ${isWoman ? "की पत्नी" : "के पति"}`;
    return child ? `${nativeName(child)} ${isWoman ? "की माँ" : "के पिता"}` : "";
  }

  siblings(id: string): Person[] {
    const found = new Map<string, Person>();
    for (const parent of this.parents(id)) for (const c of this.children(parent.id)) if (c.id !== id) found.set(c.id, c);
    return [...found.values()];
  }

  isAncestor(ancestor: string, of: string, seen = new Set<string>()): boolean {
    return this.parents(of).some((p) => {
      if (p.id === ancestor) return true;
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return this.isAncestor(ancestor, p.id, seen);
    });
  }

  /** 1 when a is known to be older, -1 when younger, 0 when nobody has said. */
  compareAge(a: string, b: string): -1 | 0 | 1 {
    const reaches = (from: string, to: string, seen: Set<string>): boolean =>
      this.tree.orders.some(
        (o) => o.older === from && !seen.has(o.younger) && (o.younger === to || reaches(o.younger, to, seen.add(o.younger))),
      );
    if (reaches(a, b, new Set())) return 1;
    if (reaches(b, a, new Set())) return -1;
    const [ya, yb] = [this.get(a).birth_year, this.get(b).birth_year];
    if (ya && yb && ya !== yb) return ya < yb ? 1 : -1;
    return 0;
  }

  setGender(id: string, gender: Gender): void {
    const p = this.get(id);
    if (p.gender && p.gender !== gender) {
      throw new Ask({ text: `${nativeName(p)} के बारे में फिर से बताइए, वे ${howRelated(p)}`, about: id, on_yes: null });
    }
    p.gender = gender;
  }

  /** Adds other names someone goes by. */
  alsoCalled(id: string, names: string[]): void {
    const p = this.get(id);
    for (const n of names) if (!nameKeys(p).has(nameKey(n))) p.nicknames.push(n);
  }

  /** Two entries for one place on the tree. Fold an unnamed one in; otherwise ask, unless the speaker has said so. */
  sameSlot(a: string, b: string, saidSo = false): string {
    if (a === b) return a;
    const [pa, pb] = [this.get(a), this.get(b)];
    // A father and his son are never one person, so there is nothing to ask.
    if (this.isAncestor(a, b) || this.isAncestor(b, a)) throw new Impossible("A person cannot be their own ancestor.");
    if (!saidSo && !pa.is_placeholder && !pb.is_placeholder) throw new Ask(samePerson(pa, pb, this.whose(a)));
    // A named person stays before an unnamed one, and the one known longer before a newcomer.
    const isNewer = this.tree.people.indexOf(pa) > this.tree.people.indexOf(pb);
    const [gone, kept] = pa.is_placeholder || (!pb.is_placeholder && isNewer) ? [pa, pb] : [pb, pa];
    if (gone.gender) this.setGender(kept.id, gone.gender);
    if (this.isAncestor(gone.id, kept.id) || this.isAncestor(kept.id, gone.id)) {
      throw new Impossible("A person cannot be their own ancestor.");
    }
    const swap = (id: string) => (id === gone.id ? kept.id : id);
    for (const l of this.tree.links) [l.from_person, l.to_person] = [swap(l.from_person), swap(l.to_person)];
    for (const o of this.tree.orders) [o.older, o.younger] = [swap(o.older), swap(o.younger)];
    this.tree.people = this.tree.people.filter((p) => p.id !== gone.id);
    this.merge.push({ gone: gone.id, kept: kept.id });
    if (!gone.is_placeholder) {
      this.alsoCalled(kept.id, [gone.names.native, gone.names.latin, ...gone.nicknames].filter((n): n is string => !!n));
      kept.living ??= gone.living;
      kept.place ??= gone.place;
      kept.birth_year ??= gone.birth_year;
      kept.death_year ??= gone.death_year;
    }
    this.dropRepeats();
    // Folding can leave the kept person with two fathers or two mothers.
    for (const g of ["m", "f"] as const) {
      const [first, second] = this.parents(kept.id).filter((p) => p.gender === g);
      if (first && second) this.sameSlot(first.id, second.id);
    }
    const [one, two] = this.spouses(kept.id);
    if (one && two && (one.is_placeholder || two.is_placeholder)) this.sameSlot(one.id, two.id);
    return kept.id;
  }

  private dropRepeats(): void {
    const seen = new Set<string>();
    this.tree.links = this.tree.links.filter((l) => {
      if (l.from_person === l.to_person) return false;
      const ends = l.type === "spouse_of" ? [l.from_person, l.to_person].sort() : [l.from_person, l.to_person];
      const key = [l.type, ...ends].join();
      return !seen.has(key) && !!seen.add(key);
    });
    this.tree.orders = this.tree.orders.filter((o) => {
      const key = `order,${o.older},${o.younger}`;
      return o.older !== o.younger && !seen.has(key) && !!seen.add(key);
    });
  }

  private link(type: Link["type"], from: string, to: string): void {
    this.tree.links.push({
      id: this.ctx.newId(),
      type,
      from_person: from,
      to_person: to,
      confirmed: false,
      clip_id: this.ctx.clipId,
      evidence: this.evidence || null,
    });
  }

  addParent(parent: string, child: string): void {
    if (parent === child || this.isAncestor(child, parent)) throw new Impossible("A person cannot be their own ancestor.");
    const current = this.parents(child);
    if (current.some((p) => p.id === parent)) return;
    const gender = this.get(parent).gender;
    const sameGender = gender && current.find((p) => p.gender === gender);
    if (sameGender) {
      this.sameSlot(sameGender.id, parent);
      return;
    }
    if (current.length >= 2) {
      throw new Ask({ text: `${nativeName(this.get(child))} के माता और पिता के नाम फिर से बताइए?`, about: child, on_yes: null });
    }
    this.link("parent_of", parent, child);
  }

  addSpouse(a: string, b: string, again = false): void {
    if (a === b) throw new Impossible("A person cannot be their own spouse.");
    if (this.isAncestor(a, b) || this.isAncestor(b, a)) throw new Impossible("A person cannot be married to their own ancestor.");
    const current = this.spouses(a);
    if (current.some((p) => p.id === b)) return;
    const [pa, pb] = [this.get(a), this.get(b)];
    const known = this.spouses(b).filter((p) => !p.is_placeholder);
    const other = current.find((p) => !p.is_placeholder && !sharesName(p, pb));
    if (!again && pa.is_placeholder && !pb.is_placeholder && other) {
      // A second chachi may be the wife of another chacha.
      throw new AnotherMarriage({
        text: `क्या ${nativeName(other)} जी और ${nativeName(pb)} जी ${pa.gender === "f" ? "की पत्नी" : "के पति"} एक ही हैं?`,
        about: b,
        on_yes: { op: "add_link", type: "spouse_of", from: a, to: b, again: true, ...YES },
      });
    }
    if (pa.is_placeholder && known[0]) {
      // "Pushpa is my chachi" when her husband is Vinod: then he is the chacha, unless he already has another place.
      if (known.length > 1 || this.parents(known[0].id).length || this.isAncestor(a, known[0].id)) {
        throw new AnotherMarriage({ text: `${nativeName(pb)} ${howRelated(pb)}`, about: b, on_yes: null });
      }
      this.sameSlot(a, known[0].id);
      return;
    }
    const existing = current.find((p) => p.is_placeholder) ?? current.find((p) => sharesName(p, pb)) ?? current[0];
    // The other way round: "Ramesh's wife is Pushpa" when Pushpa is Mohan's wife.
    if (!again && known.length && !(existing && !existing.is_placeholder && sharesName(existing, pb))) throw new AnotherMarriage(secondMarriage(pb, pa));
    if (existing && (existing.is_placeholder || pb.is_placeholder || sharesName(existing, pb))) {
      this.sameSlot(existing.id, b);
      return;
    }
    if (!again && existing) throw new AnotherMarriage(secondMarriage(pa, pb));
    // After a yes, someone unnamed who was waiting in that place is this person.
    const unnamed = this.spouses(b).find((p) => p.is_placeholder);
    if (unnamed) this.sameSlot(unnamed.id, a);
    else this.link("spouse_of", a, b);
  }

  addOrder(older: string, younger: string): void {
    const known = this.compareAge(older, younger);
    if (known === 1) return;
    if (known === -1 || older === younger) {
      throw new Ask({
        text: `${nativeName(this.get(older))} और ${nativeName(this.get(younger))} में बड़े कौन हैं?`,
        about: older,
        on_yes: null,
      });
    }
    this.tree.orders.push({
      id: this.ctx.newId(),
      older,
      younger,
      clip_id: this.ctx.clipId,
      evidence: this.evidence || null,
    });
  }

  /** Siblings share both parents. Parents nobody has named become placeholders, which are later asked about. */
  private makeSiblings(a: string, b: string): void {
    for (const gender of ["m", "f"] as const) {
      const pa = this.parents(a).find((p) => p.gender === gender);
      const pb = this.parents(b).find((p) => p.gender === gender);
      if (pa && pb) this.sameSlot(pa.id, pb.id);
      else if (pa) this.addParent(pa.id, b);
      else if (pb) this.addParent(pb.id, a);
      else {
        const parent = this.add({ is_placeholder: true, gender });
        this.addParent(parent.id, a);
        this.addParent(parent.id, b);
      }
    }
  }

  /** Takes away every tie, so that the person can be put somewhere else or removed. */
  private untie(id: string): void {
    this.tree.links = this.tree.links.filter((l) => l.from_person !== id && l.to_person !== id);
    this.tree.orders = this.tree.orders.filter((o) => o.older !== id && o.younger !== id);
  }

  /** The speaker says that someone is a mama and not a chacha. */
  move(id: string, of: string, word: RelationWord): void {
    const p = this.get(id);
    if (id === of) throw new Impossible("A person cannot be their own relative.");
    if (holdsTreeTogether(this.tree, id)) {
      throw new Ask({ text: `${nativeName(p)} से और लोग भी जुड़े हैं। वे ${howRelated(p)}`, about: id, on_yes: null });
    }
    this.untie(id);
    p.gender = genderOf(word) ?? p.gender;
    this.relate(id, word, of);
  }

  /** The speaker says that someone is not in the family. */
  forgetPerson(id: string): void {
    if (this.ctx.keep?.has(id)) throw new Impossible("Someone who has talked here stays on the tree.");
    const p = this.get(id);
    if (holdsTreeTogether(this.tree, id)) {
      Object.assign(p, { names: {}, nicknames: [], living: null, place: null, birth_year: null, death_year: null, is_placeholder: true, confirmed: false });
      return;
    }
    this.untie(id);
    this.tree.people = this.tree.people.filter((x) => x.id !== id);
    this.forget.push(id);
  }

  /** Follows a relation word from one person and puts another at the end of it. */
  relate(target: string, word: RelationWord, of: string): void {
    const steps: Step[] = RELATION_STEPS[word];
    const last = steps.at(-1)!;
    let at = of;
    for (const step of steps.slice(0, -1)) at = this.through(at, step, target, last);
    this.place(at, last, target);
    this.doubtUnnamed(at, last, target);
  }

  /** Puts `target` one step away from `from`. */
  place(from: string, step: Step, target: string): void {
    switch (step.to) {
      case "father":
      case "mother":
        this.setGender(target, step.to === "father" ? "m" : "f");
        return this.addParent(target, from);
      case "spouse":
        if (step.gender) this.setGender(target, step.gender);
        return this.addSpouse(from, target);
      case "child":
        if (step.gender) this.setGender(target, step.gender);
        return this.addParent(from, target);
      case "sibling":
        if (step.gender) this.setGender(target, step.gender);
        this.makeSiblings(from, target);
        if (step.order === "older") this.addOrder(target, from);
        if (step.order === "younger") this.addOrder(from, target);
    }
  }

  /** A brother or son has just been named. An unnamed one already on the tree might be the same person. */
  doubtUnnamed(from: string, step: Step, target: string): void {
    if (step.to !== "sibling" && step.to !== "child") return;
    const named = this.get(target);
    for (const p of step.to === "child" ? this.children(from) : this.siblings(from)) {
      if (!p.is_placeholder || (named.gender && p.gender && named.gender !== p.gender)) continue;
      if (step.to === "sibling" && this.compareAge(p.id, from) * this.compareAge(target, from) === -1) continue;
      const child = this.children(p.id).find((c) => !c.is_placeholder);
      const spouse = this.spouses(p.id).find((s) => !s.is_placeholder);
      if (!child && !spouse) continue;
      const isWoman = (p.gender ?? named.gender) === "f";
      const role = child ? (isWoman ? "की माँ" : "के पिता") : isWoman ? "की पत्नी" : "के पति";
      const word = child ? (isWoman ? "maa" : "pita") : isWoman ? "patni" : "pati";
      const relative = (child ?? spouse)!;
      this.doubts.push({
        text: `क्या ${nativeName(relative)} ${role} ${nativeName(named)} हैं?`,
        about: target,
        on_yes: isTheir(named, word, relative),
      });
    }
  }

  /**
   * The person one step away on the route to someone else, or a new placeholder if nobody is there.
   * `last` is the step that ends the route.
   */
  through(from: string, step: Step, onTheWayTo: string, last: Step): string {
    const gender = step.to === "father" ? "m" : step.to === "mother" ? "f" : "gender" in step ? step.gender : undefined;
    let near: Person[];
    if (step.to === "father" || step.to === "mother") near = this.parents(from);
    else if (step.to === "spouse") near = this.spouses(from);
    else if (step.to === "child") near = this.children(from);
    else near = this.siblings(from);
    near = near.filter((p) => p.id !== onTheWayTo && (!gender || p.gender === gender));

    let ageUnknown = false;
    if (step.to === "sibling" && step.order) {
      const wanted = step.order === "older" ? 1 : -1;
      near = near.filter((p) => this.compareAge(p.id, from) !== -wanted);
      ageUnknown = near.some((p) => this.compareAge(p.id, from) === 0);
    }
    if (near.length > 1 || ageUnknown) {
      const names = near.filter((p) => !p.is_placeholder).map(nativeName).join(", ");
      const who = nativeName(this.get(onTheWayTo));
      throw new Ask({ text: `${who} किनके परिवार से हैं${names ? `, ${names}` : ""}?`, about: onTheWayTo, on_yes: null });
    }
    const only = near[0];
    if (only) {
      // One known chacha does not make every cousin his child, unless both were named in the same breath.
      const isGuess = last.to === "child" && (step.to === "sibling" || step.to === "child") && only.clip_id !== this.ctx.clipId;
      const known = this.children(only.id);
      if (isGuess && !known.some((c) => c.id === onTheWayTo)) {
        const who = this.get(onTheWayTo);
        const isWoman = (last.gender ?? who.gender) === "f";
        const child = known.find((c) => !c.is_placeholder);
        if (!only.is_placeholder) {
          throw new Ask({
            text: `क्या ${nativeName(who)} ${nativeName(only)} ${isWoman ? "की बेटी" : "के बेटे"} हैं?`,
            about: who.id,
            on_yes: isTheir(who, isWoman ? "beti" : "beta", only),
          });
        }
        if (child) {
          throw new Ask({
            text: `क्या ${nativeName(who)} और ${nativeName(child)} के माता-पिता एक ही हैं?`,
            about: who.id,
            on_yes: isTheir(who, isWoman ? "behen" : "bhai", child),
          });
        }
      }
      return only.id;
    }
    const unnamed = this.add({ is_placeholder: true, gender: gender ?? null });
    this.place(from, step, unnamed.id);
    return unnamed.id;
  }
}

/** Works out the new tree from checked changes. Pure: nothing is saved here. */
export function applyChanges(before: Tree, changes: Change[], unsure: Unsure[], ctx: ApplyContext): Plan {
  let draft = new Draft(structuredClone(before), ctx);
  const ids = new Map<string, string>();
  const stories: Story[] = [];
  const questions: Question[] = [];
  const problems: string[] = [];
  const renamed = new Set<string>();
  const idOf = (ref: string) => draft.merge.reduce((id, m) => (id === m.gone ? m.kept : id), ids.get(ref) ?? ref);

  /** Runs one change on a copy, so a change that has to be asked about leaves nothing behind. */
  const attempt = (evidence: string, run: (d: Draft) => void) => {
    const copy = draft.fork(evidence);
    try {
      run(copy);
      draft = copy;
    } catch (e) {
      if (e instanceof Ask) questions.push(e.question);
      else if (e instanceof Impossible) problems.push(e.message);
      else throw e;
    }
  };

  /** False when what was said of the new name cannot be true of this person, so it is somebody else with that name. */
  const canBe = (id: string, tempId: string): boolean =>
    changes.every((c) => {
      if (c.op !== "add_relation" || c.person !== tempId || !draft.tree.people.some((p) => p.id === idOf(c.of))) return true;
      try {
        draft.fork(c.evidence).relate(id, c.word, idOf(c.of));
        return true;
      } catch (e) {
        // Sooner two people with one name than one person married twice, which would have been said.
        // Someone who stands beside the tree is still waiting for that very answer.
        const isWaiting = !draft.tree.links.some((l) => l.from_person === id || l.to_person === id);
        return !(e instanceof Impossible || (e instanceof AnotherMarriage && !isWaiting));
      }
    });

  const setFacts = (d: Draft, id: string, c: Extract<Change, { op: "add_person" | "update_person" }>) => {
    const p = d.get(id);
    p.nicknames = [...new Set([...p.nicknames, ...(c.nicknames ?? [])])];
    p.living = c.living ?? p.living;
    p.place = c.place ?? p.place;
    p.birth_year = c.birth_year ?? p.birth_year;
    p.death_year = c.death_year ?? p.death_year;
  };

  // The model's idea of someone's gender is a guess from the name. A relation word such as bua is
  // what the speaker said, so the guess is used only where no word has settled it.
  const guessed = new Map<string, Gender>();
  const useGuess = (d: Draft, id: string) => {
    const p = d.get(id);
    p.gender ??= guessed.get(id) ?? null;
  };

  const run = (c: Exclude<Change, { op: "add_person" | "add_story" }>) =>
    attempt(c.evidence, (d) => {
      switch (c.op) {
        case "update_person":
          if (c.gender) d.setGender(idOf(c.person), c.gender);
          return setFacts(d, idOf(c.person), c);
        case "same_person":
          d.sameSlot(idOf(c.a), idOf(c.b), true);
          return;
        case "set_order":
          return d.addOrder(idOf(c.older), idOf(c.younger));
        case "add_link":
          useGuess(d, idOf(c.from));
          useGuess(d, idOf(c.to));
          return c.type === "parent_of" ? d.addParent(idOf(c.from), idOf(c.to)) : d.addSpouse(idOf(c.from), idOf(c.to), c.again);
        case "add_relation":
          return d.relate(idOf(c.person), c.word, idOf(c.of));
        case "move_person":
          return d.move(idOf(c.person), idOf(c.of), c.word);
        case "remove_person":
          return d.forgetPerson(idOf(c.person));
        case "rename_person": {
          const p = d.get(idOf(c.person));
          p.names = { latin: fixLatin(c.name, c.name_latin), native: c.name.trim() };
          p.is_placeholder = false;
          p.clip_id = ctx.clipId;
          p.evidence = c.evidence;
          renamed.add(p.id);
        }
      }
    });
  for (const c of ctx.yes ?? []) if (c.op !== "add_person" && c.op !== "add_story") run(c);

  // People first, so that the order of the list does not matter.
  for (const c of changes) {
    if (c.op !== "add_person") continue;
    attempt(c.evidence, (d) => {
      const names = { latin: fixLatin(c.name, c.name_latin), native: c.name.trim() };
      const matches = (ctx.matches?.get(c.temp_id) ?? []).map((m) => ({ ...m, person: idOf(m.person) }));
      const isSame = (p: Person) =>
        !p.is_placeholder && sharesName(p, { names, nicknames: c.nicknames ?? [] }) && !(c.gender && p.gender && c.gender !== p.gender);
      const same = d.tree.people.filter((p) => (ctx.matches ? matches.some((m) => m.person === p.id && m.same === "yes") : isSame(p)) && canBe(p.id, c.temp_id));
      const person = same.length === 1 ? same[0]! : d.add({ names });
      if (same.length === 1) {
        if (sharesName(person, { names, nicknames: [] })) person.names = { ...names, ...person.names };
        else d.alsoCalled(person.id, [names.native, names.latin]);
      } else for (const m of matches) if (m.same === "unsure" || (m.same === "yes" && canBe(m.person, c.temp_id))) d.doubts.push(samePerson(d.get(m.person), person, d.whose(m.person)));
      setFacts(d, person.id, c);
      ids.set(c.temp_id, person.id);
      if (c.gender) guessed.set(person.id, c.gender);
    });
  }

  // Relation words are what was said; bare links are the model's own reading, so they come last.
  // Closer relations first: "phupha Mahesh" can only be tied to bua Kiran once she is on the tree.
  const distance = (c: Change) => (c.op === "add_relation" ? RELATION_STEPS[c.word].length : c.op === "add_link" ? 9 : 0);
  for (const c of changes.toSorted((a, b) => distance(a) - distance(b))) {
    if (c.op === "add_person") continue;
    if (c.op === "add_story") {
      const start = ctx.words[c.evidence_start_word]?.start;
      const end = ctx.words[c.evidence_end_word]?.end;
      stories.push({
        id: ctx.newId(),
        text: c.text.trim(),
        language: ctx.language,
        people: c.about,
        clip_id: ctx.clipId,
        start_ms: start == null ? null : Math.round(start * 1000),
        end_ms: end == null ? null : Math.round(end * 1000),
      });
      continue;
    }
    run(c);
  }

  for (const id of guessed.keys()) if (draft.tree.people.some((p) => p.id === id)) useGuess(draft, id);

  // A relation is what was said, so when years do not fit it is the newly heard year that waits for an answer.
  for (const clash of yearClashes(draft.tree)) {
    const person = draft.get(clash.person);
    const child = clash.child ? draft.get(clash.child) : person;
    const first = { of: person, field: clash.field };
    const second = { of: child, field: "birth_year" as const };
    // An earlier clash may already have set one of these aside.
    if (!person[clash.field] || !child.birth_year) continue;
    const was = ({ of, field }: typeof first) => before.people.find((p) => p.id === of.id)?.[field] ?? null;
    const heard = [first, second].find((y) => y.of[y.field] !== was(y));
    const isNewLink = child !== person && !before.links.some((l) => l.type === "parent_of" && l.from_person === person.id && l.to_person === child.id);
    if (!heard && !isNewLink) continue;
    const doubt = heard ?? first;
    questions.push({ text: askAboutYears(first, second, doubt, nativeName), about: doubt.of.id, on_yes: null });
    if (heard) heard.of[heard.field] = was(heard);
  }

  // Someone who was named but not placed must be asked about, or they stay beside the tree.
  const placed = new Set(draft.tree.links.flatMap((l) => [l.from_person, l.to_person]));
  for (const id of new Set(ids.values())) {
    const p = draft.tree.people.find((x) => x.id === id);
    if (!p || placed.has(id) || before.people.some((x) => x.id === id) || [...questions, ...draft.doubts].some((q) => q.about === id)) continue;
    if (unsure.some((u) => u.about && idOf(u.about) === id)) continue;
    questions.push({ text: `${nativeName(p)} ${howRelated(p)}`, about: id, on_yes: null });
  }

  for (const u of unsure) questions.push({ text: u.question, about: u.about ? idOf(u.about) : null, on_yes: null });

  // A doubt may have been settled by a later change in the same breath.
  questions.push(...draft.doubts.filter((q) => q.about && idOf(q.about) === q.about));
  const once = [...new Map(questions.map((q) => [q.text, q])).values()];

  const present = new Set(draft.tree.people.map((p) => p.id));
  for (const s of stories) s.people = [...new Set(s.people.map(idOf))].filter((id) => present.has(id));

  const changed = <T extends { id: string }>(was: T[], now: T[]): T[] => {
    const old = new Map(was.map((r) => [r.id, JSON.stringify(r)]));
    return now.filter((r) => old.get(r.id) !== JSON.stringify(r));
  };
  const gone = (was: { id: string }[], now: { id: string }[]): string[] => {
    const left = new Set(now.map((r) => r.id));
    return was.filter((r) => !left.has(r.id)).map((r) => r.id);
  };
  const { tree } = draft;
  return {
    tree,
    save: {
      people: changed(before.people, tree.people),
      links: changed(before.links, tree.links),
      orders: changed(before.orders, tree.orders),
      stories: stories.filter((s) => s.people.length > 0),
    },
    remove: {
      people: gone(before.people, tree.people),
      links: gone(before.links, tree.links),
      orders: gone(before.orders, tree.orders),
    },
    merge: draft.merge,
    forget: draft.forget,
    renamed: [...renamed].filter((id) => present.has(id)),
    questions: once.map((q) => ({ ...q, about: q.about && present.has(q.about) ? q.about : null })),
    problems,
  };
}
