import "server-only";
import { emblemsFor } from "./family/emblems";
import type { Tree } from "./family/types";
import { store } from "./store";

/** The tree as it is shown, with a picture for each person from their stories. */
export async function showTree(familyId: string): Promise<Tree> {
  const db = store();
  const [tree, stories] = await Promise.all([db.tree(familyId), db.stories(familyId)]);
  return { ...tree, emblems: emblemsFor(tree, stories) };
}
