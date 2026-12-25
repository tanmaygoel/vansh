import type { KeyboardEvent } from "react";
import { layoutTree, NODE, type Layout, type Placed } from "@/lib/family/layout";
import { displayName, nativeName, type Person, type Tree } from "@/lib/family/types";
import { EmblemArt, initialOf } from "./emblem";

const NOBODY = new Set<string>();
const R = NODE.radius;

/** What to write under a name: the relation word and, where the word alone is vague, the steps behind it. */
export interface Label {
  text: string;
  detail?: string;
}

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
  /** Generations as the folds of an open ledger, side by side. Otherwise one under another. */
  across?: boolean;
  /** Names in English letters, and headings in English. */
  latin?: boolean;
  /** Fills the width it is given, for print. */
  fit?: boolean;
}

interface Line {
  text: string;
  kind: "name" | "relation" | "detail";
}
const LINE_HEIGHT = { name: 25, relation: 19, detail: 15 };
const heightOf = (lines: Line[]) => lines.reduce((sum, l) => sum + LINE_HEIGHT[l.kind], 0);

/** Breaks a phrase over two lines at the space nearest the middle. */
function wrap(text: string, longest: number): string[] {
  if (text.length <= longest) return [text];
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index);
  if (!spaces.length) return [text];
  const cut = spaces.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a));
  return [text.slice(0, cut), text.slice(cut + 1)];
}

function linesFor(p: Person, label: Label | undefined, latin: boolean): Line[] {
  const lines: Line[] = p.is_placeholder ? [] : wrap(latin ? displayName(p) : nativeName(p), 13).map((text) => ({ text, kind: "name" }));
  if (label) {
    lines.push(...wrap(label.text, 16).map((text) => ({ text, kind: "relation" as const })));
    if (label.detail) lines.push(...wrap(label.detail, 20).map((text) => ({ text, kind: "detail" as const })));
  }
  return lines;
}

const GENERATIONS = {
  hindi: { "-3": "परदादा-परदादी, परनाना-परनानी", "-2": "दादा-दादी, नाना-नानी", "-1": "माता-पिता", "0": "आपकी पीढ़ी", "1": "बच्चे", "2": "नाती-पोते" },
  english: { "-3": "Great-grandparents", "-2": "Grandparents", "-1": "Parents", "0": "Your generation", "1": "Children", "2": "Grandchildren" },
} as Record<string, Record<string, string>>;

/** Too small a step to draw as a bend. */
const LEVEL = 12;
const mean = (all: number[]) => all.reduce((sum, n) => sum + n, 0) / all.length;

/** From parents across the fold to each child. Families in the same fold bend at different places, so that their lines stay apart. */
function linesAcross({ families, folds }: Layout): string[] {
  const bends: { end: number; lane: number; from: number; to: number }[] = [];
  return families
    .toSorted((a, b) => a.parents[0]!.y - b.parents[0]!.y)
    .flatMap(({ parents, children }) => {
      const from = parents.reduce((a, b) => (b.x > a.x ? b : a));
      const fold = folds.find((f) => from.x >= f.start && from.x < f.start + f.size)!;
      const end = fold.start + fold.size;
      const isFirst = (c: Placed) => folds.some((f) => c.x === f.start + NODE.pad);
      const above = (c: Placed) => c.y - R - 13;
      const reach = [from.y, ...children.map((c) => (isFirst(c) ? c.y : above(c)))];
      const [top, bottom] = [Math.min(...reach), Math.max(...reach)];
      let lane = 0;
      while (bends.some((b) => b.end === end && b.lane === lane && b.from <= bottom && b.to >= top)) lane++;
      bends.push({ end, lane, from: top, to: bottom });
      const bend = end - 6 - Math.min(lane, 4) * 9;
      return children.map((c) =>
        isFirst(c) && Math.abs(c.y - from.y) < LEVEL
          ? `M${from.x + R + 5} ${from.y}H${c.x - R - 5}`
          : `M${from.x + R + 5} ${from.y}H${bend}${isFirst(c) ? `V${c.y}H${c.x - R - 5}` : `V${above(c)}H${c.x}V${c.y - R - 3}`}`,
      );
    });
}

function linesDown({ families }: Layout, words: number): string[] {
  return families.flatMap(({ parents, children }) => {
    const x = mean(parents.map((p) => p.x));
    const top = parents[0]!.y + (parents.length > 1 ? 0 : R + words);
    return children.map((c) => {
      const end = c.y - R - 3;
      const bend = (parents[0]!.y + R + words + end) / 2;
      return `M${x} ${top}V${bend - 10}C${x} ${bend + 10} ${c.x} ${bend - 10} ${c.x} ${bend + 10}V${end}`;
    });
  });
}

export function TreeView({ tree, rootId, fresh = NOBODY, labels, viewerId, lit = NOBODY, openId, onOpen, across = false, latin = false, fit = false }: Props) {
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
  const written = new Map(tree.people.map((p) => [p.id, linesFor(p, labels?.get(p.id), latin)]));
  const words = Math.max(44, ...[...written.values()].map(heightOf));
  const layout = layoutTree(tree, rootId, { across, words });
  const { width, height, nodes, folds, couples, waiting, generationOf } = layout;
  const from = generationOf.get(viewerId ?? "") ?? 0;
  const part = (n: number, of: number) => `${(100 * n) / of}%`;
  return (
    <div className={across ? "tree across" : "tree"} tabIndex={0} role="region" aria-label="Family tree">
      <div className="sheet" style={fit ? { width: "100%", aspectRatio: `${width} / ${height}` } : { width, height }}>
        {folds.map((f) => (
          <div
            key={f.generation}
            className="fold"
            style={across ? { left: part(f.start, width), width: part(f.size, width) } : { top: part(f.start, height), height: part(f.size, height) }}
          >
            <span>{GENERATIONS[latin ? "english" : "hindi"]![f.generation - from]}</span>
          </div>
        ))}
        <svg width={fit ? "100%" : width} height={fit ? "100%" : height} viewBox={`0 0 ${width} ${height}`} role="group">
          {couples.map(({ a, b }) => (
            <path key={`${a.person.id},${b.person.id}`} className="line" d={`M${a.x} ${a.y}L${b.x} ${b.y}`} />
          ))}
          {(across ? linesAcross(layout) : linesDown(layout, words)).map((d, i) => (
            <path key={i} className="line" d={d} />
          ))}
          {nodes.map(({ person: p, x, y }) => {
            let y0 = R + 3;
            const kind = [
              p.is_placeholder && "unnamed",
              fresh.has(p.id) && "fresh",
              p.id === viewerId && "viewer",
              lit.has(p.id) && "lit",
              p.id === openId && "open",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <g
                key={p.id}
                data-id={p.id}
                className={`node ${kind}`}
                style={{ transform: `translate(${x}px, ${y}px)` }}
                {...(!p.is_placeholder && opens(p.id))}
              >
                <title>{p.is_placeholder ? "Not named yet" : `${displayName(p)}${p.confirmed ? ", checked by the family" : ""}`}</title>
                <circle className="ring" r={R} />
                <g transform="translate(-33 -33) scale(.66)">
                  <EmblemArt name={tree.emblems?.[p.id]} initial={p.is_placeholder ? "?" : initialOf(latin ? displayName(p) : nativeName(p))} />
                </g>
                {p.confirmed && (
                  <g className="tick" transform={`translate(${R * 0.76} ${R * 0.76})`}>
                    <circle r={11} />
                    <path d="M-4.5 .5l3.2 3.2 6-7" />
                  </g>
                )}
                {written.get(p.id)!.map((l, i) => {
                  y0 += LINE_HEIGHT[l.kind];
                  return (
                    <text key={i} className={l.kind} y={y0 - LINE_HEIGHT[l.kind] * 0.22}>
                      {l.text}
                    </text>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
      {waiting.length > 0 && (
        <p className="waiting soft">
          <span>Not placed yet:</span>
          {waiting.map((p) => (
            <span key={p.id} className={onOpen && "link"} {...opens(p.id)}>
              {latin ? displayName(p) : nativeName(p)}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
