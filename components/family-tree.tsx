"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { relationsFrom, type Relation } from "@/lib/family/relations";
import { displayName, type Tree } from "@/lib/family/types";
import { TreeView, type Label } from "./tree-view";

const guessed = (r: Relation, text: string) => (r.certain || / (ya|or|या) /.test(text) ? text : `${text} ?`);

/** How relation words can be shown. A new language needs its table in lib/family/relations and one line here. */
const SHOWN = {
  hindi: { name: "हिन्दी", language: "hi-IN", label: (r: Relation): Label => ({ text: guessed(r, r.native) }) },
  hindi_latin: { name: "Hindi in English letters", language: "hi-IN", label: (r: Relation): Label => ({ text: guessed(r, r.latin) }) },
  english: {
    name: "English",
    language: "en-IN",
    label: (r: Relation): Label => ({ text: guessed(r, r.native), detail: r.detail === r.native ? undefined : r.detail }),
  },
} as const;
type Shown = keyof typeof SHOWN;

interface Props {
  tree: Tree;
  rootId: string | undefined;
  fresh?: Set<string>;
  startIn: Shown;
}

export function FamilyTree({ tree, rootId, fresh, startIn }: Props) {
  const [chosen, setChosen] = useState<string>();
  const [shown, setShown] = useState<Shown>(startIn);
  const named = tree.people.filter((p) => !p.is_placeholder);
  const viewerId = named.some((p) => p.id === chosen) ? chosen : rootId;

  // On a phone the tree is wider than the screen, so start at the person whose side it is.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [scroller, node] = [box.current?.querySelector(".tree"), box.current?.querySelector(".viewer")];
    if (!scroller || !node) return;
    const [outer, inner] = [scroller.getBoundingClientRect(), node.getBoundingClientRect()];
    scroller.scrollBy({ left: inner.left + inner.width / 2 - outer.left - outer.width / 2 });
  }, [viewerId]);

  const labels = useMemo(() => {
    if (!viewerId) return undefined;
    const { language, label } = SHOWN[shown];
    return new Map([...relationsFrom(tree, viewerId, language)].map(([id, r]) => [id, label(r)]));
  }, [tree, viewerId, shown]);

  return (
    <div className="family-tree" ref={box}>
      {named.length > 1 && (
        <div className="seen-by">
          <label>
            See the family as
            <select value={viewerId} onChange={(e) => setChosen(e.target.value)}>
              {named.map((p) => (
                <option key={p.id} value={p.id}>
                  {displayName(p)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Relations in
            <select value={shown} onChange={(e) => setShown(e.target.value as Shown)}>
              {Object.entries(SHOWN).map(([key, s]) => (
                <option key={key} value={key}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <TreeView tree={tree} rootId={rootId} fresh={fresh} labels={labels} viewerId={viewerId} />
    </div>
  );
}
