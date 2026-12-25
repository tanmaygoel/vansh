import "./print.css";
import { relationsFrom, type RelationLanguage } from "@/lib/family/relations";
import type { Tree } from "@/lib/family/types";
import { TreeView } from "../tree-view";

export function Poster({ family, tree, reader, language }: { family: string; tree: Tree; reader: string; language: RelationLanguage }) {
  const labels = new Map([...relationsFrom(tree, reader, language)].map(([id, r]) => [id, { text: r.native }]));
  return (
    <main className="poster">
      <style>{"@page { size: A3 landscape; margin: 0; }"}</style>
      <h1>{family}</h1>
      <TreeView tree={tree} rootId={reader} labels={labels} viewerId={reader} across fit />
      <p className="mark">वंश</p>
    </main>
  );
}
