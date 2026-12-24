import type { KeyboardEvent } from "react";
import { layoutTree, NODE, type Placed } from "@/lib/family/layout";
import { displayName, nativeName, type Person, type Tree } from "@/lib/family/types";

const NOBODY = new Set<string>();

interface Props {
  tree: Tree;
  rootId: string | undefined;
  fresh?: Set<string>;
  labels?: Map<string, Label>;
  /** Whose side the labels are written from. */
  viewerId?: string;
  /** People being named in the recording that is playing. */
  lit?: Set<string>;
  openId?: string;
  onOpen?: (id: string) => void;
}

function childLines(parents: Placed[], children: Placed[]): string[] {
  const x = parents.reduce((sum, p) => sum + p.x, 0) / parents.length;
  const top = parents[0]!.y + (parents.length > 1 ? 0 : NODE.height / 2);
  return children.map((c) => {
    const end = c.y - NODE.height / 2;
    const bend = (parents[0]!.y + NODE.height / 2 + end) / 2;
    return `M${x} ${top}V${bend - 12}C${x} ${bend + 12} ${c.x} ${bend - 12} ${c.x} ${bend + 12}V${end}`;
  });
}

interface Line {
  text: string;
  kind: "name" | "latin" | "relation" | "detail";
}
const LINE_HEIGHT = { name: 24, latin: 18, relation: 19, detail: 15 };

/** Breaks a phrase over two lines at the space nearest the middle. */
function wrap(text: string, longest: number): string[] {
  if (text.length <= longest) return [text];
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index);
  if (!spaces.length) return [text];
  const cut = spaces.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a));
  return [text.slice(0, cut), text.slice(cut + 1)];
}

function linesFor(p: Person, label: Label | undefined): Line[] {
  const [main, latin] = [nativeName(p), displayName(p)];
  const lines: Line[] = p.is_placeholder ? [{ text: "?", kind: "name" }] : [{ text: main, kind: "name" }];
  if (!p.is_placeholder && main !== latin) lines.push({ text: latin, kind: "latin" });
  if (label) {
    lines.push(...wrap(label.text, 17).map((text) => ({ text, kind: "relation" as const })));
    if (label.detail) lines.push(...wrap(label.detail, 23).map((text) => ({ text, kind: "detail" as const })));
  }
  return lines;
}

/** What to write under a name: the relation word and, where the word alone is vague, the steps behind it. */
export interface Label {
  text: string;
  detail?: string;
}

export function TreeView({ tree, rootId, fresh = NOBODY, labels, viewerId, lit = NOBODY, openId, onOpen }: Props) {
  const opens = (id: string) =>
    onOpen && {
      role: "button",
      tabIndex: 0,
      onClick: () => onOpen(id),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        onOpen(id);
      },
    };
  const { width, height, nodes, couples, families, waiting } = layoutTree(tree, rootId);
  return (
    <div className="tree" tabIndex={0} role="region" aria-label="Family tree">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group">
        {couples.map(({ a, b, married }) => (
          <path key={`${a.person.id},${b.person.id}`} className={married ? undefined : "unmarried"} d={`M${a.x} ${a.y}L${b.x} ${b.y}`} />
        ))}
        {families.flatMap((f) =>
          childLines(f.parents, f.children).map((d, i) => <path key={`${f.parents[0]!.person.id},${f.children[i]!.person.id}`} d={d} />),
        )}
        {nodes.map(({ person: p, x, y }) => {
          const lines = linesFor(p, labels?.get(p.id));
          let y0 = -lines.reduce((sum, l) => sum + LINE_HEIGHT[l.kind], 0) / 2;
          const kind = [p.is_placeholder && "unnamed", fresh.has(p.id) && "fresh", p.id === viewerId && "viewer", lit.has(p.id) && "lit", p.id === openId && "open"].filter(Boolean).join(" ");
          return (
            <g key={p.id} data-id={p.id} className={`node ${kind}`} style={{ transform: `translate(${x}px, ${y}px)` }} {...(!p.is_placeholder && opens(p.id))}>
              <title>{p.is_placeholder ? "Not named yet" : `${displayName(p)}${p.confirmed ? ", checked by the family" : ""}`}</title>
              <rect x={-NODE.width / 2} y={-NODE.height / 2} width={NODE.width} height={NODE.height} rx={10} />
              {p.confirmed && <path className="tick" d={`M${NODE.width / 2 - 20} ${-NODE.height / 2 + 14}l4 4 7-8`} />}
              {lines.map((l, i) => {
                y0 += LINE_HEIGHT[l.kind];
                return (
                  <text key={i} className={l.kind} y={y0 - LINE_HEIGHT[l.kind] * 0.28}>
                    {l.text}
                  </text>
                );
              })}
            </g>
          );
        })}
      </svg>
      {waiting.length > 0 && (
        <p className="waiting soft">
          <span>Not placed yet:</span>
          {waiting.map((p) => (
            <span key={p.id} className={onOpen && "link"} {...opens(p.id)}>
              {nativeName(p)}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
