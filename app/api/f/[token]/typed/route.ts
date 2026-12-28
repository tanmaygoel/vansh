import { randomUUID } from "node:crypto";
import { z } from "zod";
import { openFamily, spend } from "@/lib/access";
import { PICK_WORDS, pickedText, pickPerson, typedIn, typedWords } from "@/lib/family/pick";
import { inBothScripts } from "@/lib/family/scripts";
import { fail, failFrom } from "@/lib/http";
import { showTree } from "@/lib/show-tree";
import { store } from "@/lib/store";
import type { Clip } from "@/lib/store/types";

const about = { id: z.uuid(), session: z.uuid() };
const input = z.union([
  z.object({ ...about, text: z.string().trim().min(1).max(1_000) }),
  z.object({ ...about, of: z.uuid(), word: z.enum(PICK_WORDS), name: z.string().trim().min(1).max(80) }),
]);

/** Keeps an answer that was typed, to be understood next like speech, or a relation and a name that were picked, which are added now. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    const body = input.safeParse(await req.json().catch(() => null));
    if (!body.success) return fail(400, "Please write a little less, and try again.");
    const answer = body.data;
    const db = store();
    const session = await db.session(family.id, answer.session);
    if (!session) return fail(404, "This conversation has ended. Please start again.");
    // The same answer can arrive twice after a dropped connection.
    if (await db.clip(family.id, answer.id)) return Response.json({ tree: await showTree(family.id) });

    const clip = (text: string): Clip => ({
      id: answer.id,
      family_id: family.id,
      session_id: session.id,
      storage_path: null,
      transcript: text,
      words: typedWords(text),
      language: typedIn(text, session.language),
      understood: false,
    });
    // Counted although Sarvam is not asked yet, so that the day's limit also covers what is stored.
    const save = (c: Clip) => spend(family.id, () => db.saveClip(c, null));

    if ("text" in answer) {
      await save(clip(answer.text));
    } else {
      const tree = await db.tree(family.id);
      if (!tree.people.some((p) => p.id === answer.of && !p.is_placeholder)) return fail(400, "That person is not on the tree.");
      const c = clip(pickedText(tree, answer, session.teller_person));
      const plan = pickPerson({ tree, ...answer, text: c.transcript, language: c.language, clipId: c.id, newId: randomUUID });
      if (typeof plan === "string") return fail(409, plan);
      await save(c);
      await inBothScripts(plan.save.people, session.language);
      await db.commit(c, plan);
    }
    return Response.json({ tree: await showTree(family.id) });
  } catch (e) {
    return failFrom(e);
  }
}
