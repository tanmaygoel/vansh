import { openFamily, spend } from "@/lib/access";
import { suggest } from "@/lib/family/agenda";
import { forTranslation } from "@/lib/family/moments";
import { fail, failFrom, isUuid } from "@/lib/http";
import { translateStory } from "@/lib/sarvam/translate";
import { store } from "@/lib/store";

export const maxDuration = 60;

/** A question only this relative is likely to answer. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const family = await openFamily((await params).token);
    if (!family) return fail(404, "This family link does not work.");
    /** `shown`: suggestions that were passed over for another. */
    const { person: id, shown } = ((await req.json().catch(() => null)) ?? {}) as { person?: unknown; shown?: unknown };
    const db = store();
    const [tree, stories, invites] = await Promise.all([db.tree(family.id), db.stories(family.id), db.invites(family.id)]);
    const person = isUuid(id) && tree.people.find((p) => p.id === id && !p.is_placeholder);
    if (!person) return fail(400, "That person is not on the tree.");
    const language = family.languages[0] ?? "hi-IN";
    const asked = [...invites.map((i) => i.question), ...(Array.isArray(shown) ? shown.filter((q) => typeof q === "string") : [])];
    const step = suggest(tree, stories, person.id, new Set(asked), language === "en-IN" ? "en" : "hi");
    if (!step) return Response.json({ question: "" });
    // Written by rule, so that every name in it is spelled as it is on the tree. Other languages are made from the Hindi.
    const isWritten = language === "hi-IN" || language === "en-IN";
    const question = isWritten ? step.text : await spend(family.id, () => translateStory(forTranslation(step.text, tree.people, language), "hi-IN", language));
    return Response.json({ question });
  } catch (e) {
    return failFrom(e);
  }
}
