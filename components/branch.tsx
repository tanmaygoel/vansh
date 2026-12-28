import { useMemo } from "react";
import type { Expects } from "@/lib/family/agenda";
import { branchFor, type Leaf, type Twig } from "@/lib/family/branch";
import { PICKS } from "@/lib/family/pick";
import { hasRelations, relationsFrom } from "@/lib/family/relations";
import { displayName, nativeName, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { initialOf } from "./emblem";

/** One row, and the middle of a circle inside it, in rem. */
const ROW = 7.6;
const MIDDLE = 2.1;
const RADIUS = 1.9;

interface Props {
  tree: Tree;
  viewer: string;
  /** Whoever has just joined or is being talked about. Without them, the empty place that the question asks for is shown. */
  person?: string;
  expects?: Expects | null;
  /** True once somebody has joined, and false while their place is only waiting. */
  isNew: boolean;
  language: Language;
}

const WORDS = {
  hindi: { you: "आप", sibling: "भाई-बहन", child: "बच्चे", uncle: "मामा-मौसी", region: "परिवार की डाल" },
  english: { you: "You", sibling: "Brother or sister", child: "Children", uncle: "Mother's brother or sister", region: "This part of the family" },
};

/** The part of the tree that is being talked about, drawn above the question. */
export function Branch({ tree, viewer, person, expects, isNew, language }: Props) {
  const branch = useMemo(() => branchFor(tree, viewer, { person, expects }), [tree, viewer, person, expects]);
  const calls = useMemo(() => relationsFrom(tree, viewer, hasRelations(language) ? language : "hi-IN"), [tree, viewer, language]);
  if (!branch) return null;
  const isEnglish = language === "en-IN";
  const [t, nameOf] = isEnglish ? [WORDS.english, displayName] : [WORDS.hindi, nativeName];
  const { leaves, twigs, focus, columns, rows } = branch;

  const wanted = () => {
    if (expects?.kind !== "names") return "";
    const pick = PICKS.find((p) => p.word === expects.m);
    const word = expects.m === expects.f ? (pick ? (isEnglish ? pick.english : pick.hindi) : "") : expects.m === "beta" ? t.child : expects.m === "mama" ? t.uncle : t.sibling;
    const of = tree.people.find((p) => p.id === expects.of);
    if (!of || of.id === viewer || of.is_placeholder) return word;
    return isEnglish ? `${nameOf(of)}’s ${word.toLowerCase()}` : `${nameOf(of)} ${expects.m === "patni" ? "की" : "के"} ${word}`;
  };
  const label = (l: Leaf) => {
    if (!l.person) return l === focus ? wanted() : "";
    if (l.person.id === viewer) return t.you;
    const r = calls.get(l.person.id);
    return r ? r.native + (r.certain ? "" : " ?") : "";
  };
  const x = (l: Leaf) => l.column + 0.5;
  const y = (l: Leaf) => l.row * ROW + MIDDLE;
  const path = ({ from, to, kind }: Twig) => {
    if (kind === "couple") return `M${x(from)} ${y(from)}H${x(to)}`;
    if (kind === "siblings") return `M${x(from)} ${y(from)}V${y(from) - RADIUS - 0.15}H${x(to)}V${y(to)}`;
    const couple = twigs.filter((o) => o.kind === "parent" && o.to === to);
    if (couple.length < 2) return x(from) === x(to) ? `M${x(from)} ${y(from)}V${y(to)}` : `M${x(from)} ${y(from)}H${x(to)}V${y(to)}`;
    return `M${x(from)} ${y(from)}H${x(to)}V${y(to)}`;
  };
  const isFocus = (twig: Twig) => twig.from === focus || twig.to === focus;

  return (
    <div className="branch" role="group" aria-label={t.region} style={{ height: `${rows * ROW}rem`, maxWidth: `${columns * 9}rem` }}>
      <svg viewBox={`0 0 ${columns} ${rows * ROW}`} preserveAspectRatio="none" aria-hidden="true">
        {[...twigs]
          .sort((a, b) => Number(isFocus(a)) - Number(isFocus(b)))
          .map((twig, i) => (
            <path key={i} className={isFocus(twig) ? (isNew ? "new" : focus.person ? undefined : "empty") : undefined} d={path(twig)} />
          ))}
      </svg>
      {leaves.map((l, i) => {
        const isNamed = !!l.person && !l.person.is_placeholder;
        const kind = [l === focus && (isNew ? "new" : "asked"), !isNamed && "empty"].filter(Boolean).join(" ");
        return (
          <p key={l.person?.id ?? `empty${i}`} className={kind || undefined} style={{ left: `${(100 * l.column) / columns}%`, top: `${l.row * ROW}rem`, width: `${100 / columns}%` }}>
            <span className="seal" aria-hidden="true">
              {isNamed ? initialOf(nameOf(l.person!)) : "?"}
            </span>
            {isNamed && <b>{nameOf(l.person!)}</b>}
            <small>{label(l)}</small>
          </p>
        );
      })}
    </div>
  );
}
