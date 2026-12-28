import { randomUUID } from "node:crypto";
import { openFamily, spend } from "@/lib/access";
import { answerTo, onlyCorrects, passes, saysNobody, withCorrection } from "@/lib/family/agenda";
import { applyChanges } from "@/lib/family/apply";
import { matchPeople } from "@/lib/family/match";
import { inBothScripts } from "@/lib/family/scripts";
import { understand } from "@/lib/family/understand";
import { saysYes } from "@/lib/family/yes";
import { fail, failFrom, isUuid } from "@/lib/http";
import { probabilities } from "@/lib/sarvam/prism";
import { showTree } from "@/lib/show-tree";
import { store } from "@/lib/store";

export const maxDuration = 60;

/** Steps 2 to 4: find people and relations in what was said, check them, and add them to the tree. */
export async function POST(_: Request, { params }: { params: Promise<{ token: string; clip: string }> }) {
  try {
    const { token, clip: clipId } = await params;
    const family = await openFamily(token);
    if (!family) return fail(404, "This family link does not work.");
    const db = store();
    const clip = isUuid(clipId) ? await db.clip(family.id, clipId) : null;
    if (!clip) return fail(404, "That recording was not found.");
    const session = await db.session(family.id, clip.session_id);
    if (!session) return fail(404, "This conversation has ended. Please start again.");

    const [tree, clips, questions] = await Promise.all([
      db.tree(family.id),
      db.recentClips(session.id, 3),
      db.questions(session.id),
    ]);
    if (clip.understood) return Response.json({ tree });

    // Questions are asked in a different order from the one they were thought of in.
    const last = questions.filter((q) => q.asked_at).toSorted((a, b) => Date.parse(a.asked_at!) - Date.parse(b.asked_at!)).at(-1);
    if (!last?.on_yes && passes(clip.transcript)) {
      await db.commit(clip, applyChanges(tree, [], [], { clipId: clip.id, language: clip.language, words: clip.words, newId: randomUUID }));
      return Response.json({ tree, heard: "passed", added: [] });
    }
    const answer = last?.on_yes && saysYes(clip.transcript) ? [last.on_yes] : [];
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
    const plan = applyChanges(tree, [...answer, ...checked.changes], checked.unsure, {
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
    const learned = [people, links, orders, stories, plan.forget, plan.remove.links, plan.questions].some((l) => l.length > 0);
    const old = new Set(tree.people.filter((p) => !p.is_placeholder).map((p) => p.id));
    return Response.json({
      tree: await showTree(family.id),
      heard: learned && onlyCorrects(last?.expects ?? null, checked.changes, tree) ? "corrected" : learned ? "learned" : (last?.on_yes || last?.expects) && saysNobody(clip.transcript) ? "passed" : "nothing",
      added: people.filter((p) => !p.is_placeholder && !old.has(p.id)).map((p) => p.id),
    });
  } catch (e) {
    return failFrom(e);
  }
}
