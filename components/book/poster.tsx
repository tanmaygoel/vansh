import "./print.css";
import { relationsFrom } from "@/lib/family/relations";
import type { Tree } from "@/lib/family/types";
import { TreeView } from "../tree-view";

export function Poster({ family, tree, reader }: { family: string; tree: Tree; reader: string }) {
  const labels = new Map([...relationsFrom(tree, reader, "hi-IN")].map(([id, r]) => [id, { text: r.native }]));
  return (
    <main className="poster">
      <style>{"@page { size: A3 landscape; margin: 0; }"}</style>
      <h1>{family}</h1>
      <TreeView tree={tree} rootId={reader} labels={labels} viewerId={reader} />
      <p className="mark">वंश</p>
    </main>
  );
}
