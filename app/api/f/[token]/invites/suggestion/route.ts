import { openFamily, spend } from "@/lib/access";
import { findGaps } from "@/lib/family/gaps";
import { nextQuestion } from "@/lib/family/interview";
import { displayName } from "@/lib/family/types";
import { fail, failFrom, isUuid } from "@/lib/http";
import { store } from "@/lib/store";

export const maxDuration = 60;

/** A question only this relative is likely to answer. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    const { person: id } = ((await req.json().catch(() => null)) ?? {}) as { person?: unknown };
    const db = store();
    const [tree, stories, invites] = await Promise.all([db.tree(family.id), db.stories(family.id), db.invites(family.id)]);
    const person = isUuid(id) && tree.people.find((p) => p.id === id && !p.is_placeholder);
    if (!person) return fail(400, "That person is not on the tree.");
    const question = await spend(family.id, () =>
      nextQuestion({
        language: family.languages[0] ?? "hi-IN",
        // Their own parents and stories first, which nobody else knows as well.
        gaps: findGaps(tree, stories, person.id),
        unclear: null,
        asked: invites.map((i) => i.question),
        opening: false,
        recent: [`The question will be sent to ${displayName(person)}, who answers it alone on their phone.`],
      }),
    );
    return Response.json({ question: question?.text ?? "" });
  } catch (e) {
    return failFrom(e);
  }
}
