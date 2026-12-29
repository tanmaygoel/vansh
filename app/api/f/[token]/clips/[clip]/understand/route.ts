import { randomUUID } from "node:crypto";
import { openFamily, spend } from "@/lib/access";
import { answerTo, canWait, hasAnswer, lastAsked, onlyCorrects, passes, questionFor, saysNobody, withCorrection } from "@/lib/family/agenda";
import { applyChanges } from "@/lib/family/apply";
import { matchPeople } from "@/lib/family/match";
import { inBothScripts } from "@/lib/family/scripts";
import { understand } from "@/lib/family/understand";
import { saysMySecond, saysNo, saysYes } from "@/lib/family/yes";
import { fail, failFrom, isUuid } from "@/lib/http";
import { probabilities } from "@/lib/sarvam/prism";
import { showTree } from "@/lib/show-tree";
import { store } from "@/lib/store";

export const maxDuration = 60;

/** Steps 2 to 4: find people and relations in what was said, check them, and add them to the tree. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string; clip: string }> }) {
  try {
    const { token, clip: clipId } = await params;
    const family = await openFamily(token);
    if (!family) return fail(404, "This family link does not work.");
    const db = store();
    const [clip, tree] = await Promise.all([isUuid(clipId) ? db.clip(family.id, clipId) : null, db.tree(family.id)]);
    if (!clip) return fail(404, "That recording was not found.");
    const [session, clips, questions] = await Promise.all([
      db.session(family.id, clip.session_id),
      db.recentClips(clip.session_id, 3),
      db.questions(clip.session_id),
    ]);
    if (!session) return fail(404, "This conversation has ended. Please start again.");
    if (clip.understood) return Response.json({ tree });

    // An answer can arrive after the next question was fetched, and still belongs to the one before.
    const { question } = ((await req.json().catch(() => null)) ?? {}) as { question?: unknown };
    const last = questionFor(questions, question);
    /** Saving takes away what a yes means. It is given back when the open question still has no answer. */
    const keepYes = async (isUnanswered: boolean) => {
      if (!questions.some((q) => q.on_yes)) return;
      // Read again, because the next question may have been asked meanwhile.
      const open = lastAsked(await db.questions(session.id));
      const change = questions.find((q) => q.id === open?.id)?.on_yes;
      if (open && change && (isUnanswered || open.id !== last?.id)) await db.keepYes(session.id, open.id, change);
    };
    if (passes(clip.transcript)) {
      await db.commit(clip, applyChanges(tree, [], [], { clipId: clip.id, language: clip.language, words: clip.words, newId: randomUUID }));
      await keepYes(false);
      return Response.json({ tree, heard: "passed", added: [] });
    }
    const { on_yes } = last ?? {};
    const isSecond = on_yes?.op === "add_link" && on_yes.again && [on_yes.from, on_yes.to].includes(session.teller_person) && saysMySecond(clip.transcript);
    const yes = last?.on_yes && (isSecond || saysYes(clip.transcript)) ? [last.on_yes] : [];
    const start = performance.now();
    const checked = await spend(family.id, () =>
      understand({
        tree,
        tellerId: session.teller_person,
        transcript: clip.transcript,
        words: clip.words,
        recent: clips.filter((c) => c.id !== clip.id).map((c) => c.transcript),
        lastQuestion: last?.text ?? null,
        expects: last?.expects,
      }),
    );
    console.log(`Understood in ${Math.round(performance.now() - start)} ms`);
    checked.changes = answerTo(last?.expects ?? null, withCorrection(checked.changes, clip.transcript, tree, session.teller_person), clip.transcript, tree);
    // The model likes to ask again what is asked anyway. Its question is worth a turn only for someone it could not place.
    const isPlaced = (id: string) => checked.changes.some((c) => (c.op === "add_relation" && c.person === id) || (c.op === "add_link" && (c.from === id || c.to === id)));
    checked.unsure = checked.unsure.filter((u) => checked.changes.some((c) => c.op === "add_person" && c.temp_id === u.about) && !isPlaced(u.about!));
    const leaving = checked.changes.flatMap((c) => (c.op === "remove_person" ? [c.person] : []));
    const spoken = await Promise.all(leaving.map((id) => id === session.teller_person || db.hasSpoken(family.id, id)));
    // Without Prism only equal names are taken as the same person, so the conversation can go on.
    const matches = await matchPeople(tree, checked.changes, session.teller_person, clip.transcript, probabilities).catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : "Matching failed");
      return undefined;
    });
    const plan = applyChanges(tree, checked.changes, checked.unsure, {
      yes,
      clipId: clip.id,
      language: clip.language,
      words: clip.words,
      newId: randomUUID,
      matches,
      keep: new Set(leaving.filter((_, i) => spoken[i])),
    });
    await inBothScripts(plan.save.people, session.language);
    plan.problems.unshift(...checked.problems);
    await db.commit(clip, plan);
    const { people, links, orders, stories } = plan.save;
    // The same name said again is an answer too: it was right.
    const isNameGiven = last?.expects?.kind === "rename" && checked.changes.some((c) => c.op === "rename_person");
    const learned = isNameGiven || [people, links, orders, stories, plan.forget, plan.remove.links, plan.questions].some((l) => l.length > 0);
    // Someone else was named while a name was being put right. The right name is still wanted.
    const isBesideName = last?.expects?.kind === "rename" && !isNameGiven;
    const isCorrection = learned && (isBesideName || onlyCorrects(last?.expects ?? null, checked.changes, tree));
    // Something else was said. It is kept, and the question comes round once more after the others.
    if (learned && !isCorrection && last?.key && !hasAnswer(last.expects, checked.changes, tree, plan) && canWait(last, await db.askedKeys(family.id, session.id))) {
      await db.postpone(session.id, last.id);
    }
    const heard = isCorrection ? "corrected" : learned ? "learned" : (on_yes && saysNo(clip.transcript)) || ((on_yes || last?.expects) && saysNobody(clip.transcript)) ? "passed" : "nothing";
    await keepYes(heard === "nothing");
    const old = new Set(tree.people.filter((p) => !p.is_placeholder).map((p) => p.id));
    return Response.json({
      tree: await showTree(family.id),
      heard,
      added: people.filter((p) => !p.is_placeholder && !old.has(p.id)).map((p) => p.id),
      renamed: checked.changes.flatMap((c) => (c.op === "rename_person" ? [c.person] : [])),
    });
  } catch (e) {
    return failFrom(e);
  }
}
