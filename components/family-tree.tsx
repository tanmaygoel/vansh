"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { relationsFrom, type Relation, type RelationLanguage } from "@/lib/family/relations";
import { displayName, type Tree } from "@/lib/family/types";
import { LANGUAGES, type Language } from "@/lib/languages";
import { PersonPanel, type StorySource } from "./person-panel";
import { Tick } from "./check-person";
import { Register } from "./register";
import { TreeView, type Label } from "./tree-view";

const guessed = (r: Relation, text: string) => (r.certain || / (ya|or|या|किंवा|કે|ਜਾਂ|বা) /.test(text) ? text : `${text} ?`);

interface Way {
  name: string;
  language: RelationLanguage;
  label: (r: Relation) => Label;
}
const inOwnScript = (r: Relation): Label => ({ text: guessed(r, r.native) });

/** How relation words can be shown. A new language needs its table in lib/family/relations and one line here. */
const SHOWN = {
  hindi: { name: LANGUAGES["hi-IN"], language: "hi-IN", label: inOwnScript },
  hindi_latin: { name: "Hindi in English letters", language: "hi-IN", label: (r) => ({ text: guessed(r, r.latin) }) },
  english: { name: "English", language: "en-IN", label: (r) => ({ text: guessed(r, r.native), detail: r.detail === r.native ? undefined : r.detail }) },
  marathi: { name: LANGUAGES["mr-IN"], language: "mr-IN", label: inOwnScript },
  gujarati: { name: LANGUAGES["gu-IN"], language: "gu-IN", label: inOwnScript },
  punjabi: { name: LANGUAGES["pa-IN"], language: "pa-IN", label: inOwnScript },
  bengali: { name: LANGUAGES["bn-IN"], language: "bn-IN", label: inOwnScript },
} satisfies Record<string, Way>;
type Shown = keyof typeof SHOWN;
const keys = Object.keys(SHOWN) as Shown[];

const LATIN: Shown[] = ["hindi_latin", "english"];

const WIDE = "(min-width: 60rem)";
const onWidth = (changed: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};
/** Unknown until the page has reached a screen. */
const useWide = () =>
  useSyncExternalStore<boolean | undefined>(
    onWidth,
    () => window.matchMedia(WIDE).matches,
    () => undefined,
  );

interface Props {
  tree: Tree;
  rootId: string | undefined;
  fresh?: Set<string>;
  /** The family's own language. */
  startIn: Language;
  /** Where stories and recordings come from. Without it, people cannot be opened. */
  source?: StorySource;
  /** People being named in a recording that plays outside the tree. */
  named?: Set<string>;
  /** On a phone the family starts as a list, which never has to be scrolled sideways. */
  list?: boolean;
  /** Leaves out the choices, while somebody is talking. */
  quiet?: boolean;
  /** Called when a relative has corrected something. */
  onTree?: (tree: Tree) => void;
}

export function FamilyTree({ tree, rootId, fresh, startIn, source, named: heard, list = false, quiet = false, onTree }: Props) {
  const [chosen, setChosen] = useState<string>();
  const [shown, setShown] = useState<Shown>(() => keys.find((key) => SHOWN[key].language === startIn) ?? "hindi");
  const [asList, setAsList] = useState<boolean>();
  const named = tree.people.filter((p) => !p.is_placeholder);
  const viewerId = named.some((p) => p.id === chosen) ? chosen : rootId;

  const [openId, setOpenId] = useState<string>();
  const [inPanel, setLit] = useState<Set<string>>(new Set());
  const lit = heard ?? inPanel;
  const open = named.find((p) => p.id === openId);

  const wide = useWide();
  const box = useRef<HTMLDivElement>(null);
  /** Scrolls so that a person can be seen beside the open panel, or above it on a phone. */
  const bring = useCallback((id: string | undefined, always: boolean) => {
    const [scroller, node] = [box.current?.querySelector(".tree"), id && box.current?.querySelector(`[data-id="${id}"]`)];
    if (!node) return;
    const [outer, inner] = [(scroller ?? box.current!).getBoundingClientRect(), node.getBoundingClientRect()];
    const panel = box.current?.querySelector(".panel")?.getBoundingClientRect();
    const isBeside = !!panel && panel.left > 0;
    const right = isBeside ? Math.min(outer.right, panel.left) : outer.right;
    const bottom = panel && !isBeside ? panel.top : window.innerHeight;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (scroller && (always || inner.left < outer.left || inner.right > right)) {
      scroller.scrollBy({ left: inner.left + inner.width / 2 - (outer.left + right) / 2, behavior });
    }
    if (panel && (inner.top < 0 || inner.bottom > bottom)) window.scrollBy({ top: inner.top + inner.height / 2 - bottom / 2, behavior });
  }, []);
  // On a phone the tree is wider than the screen, so it starts at the person whose side it is, and follows who is named.
  useEffect(() => bring(viewerId, true), [bring, viewerId, wide, asList]);
  useEffect(() => bring(openId, false), [bring, openId]);
  useEffect(() => bring([...lit][0], false), [bring, lit]);

  const labels = useMemo(() => {
    if (!viewerId) return undefined;
    const { language, label }: Way = SHOWN[shown];
    return new Map([...relationsFrom(tree, viewerId, language)].map(([id, r]) => [id, label(r)]));
  }, [tree, viewerId, shown]);

  return (
    <div className={open ? "family-tree opened" : "family-tree"} ref={box}>
      {named.length > 1 && !heard && !quiet && (
        <div className="controls">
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
          {list && (
            <div className="tabs" role="group" aria-label="Show the family as">
              {[true, false].map((isList) => (
                <button key={String(isList)} type="button" aria-pressed={(asList ?? !wide) === isList} onClick={() => setAsList(isList)}>
                  {isList ? "List" : "Tree"}
                </button>
              ))}
            </div>
          )}
          <p className="checked soft">
            <Tick /> Checked by the family: {named.filter((p) => p.confirmed).length} of {named.length}. The rest is what the AI heard.
          </p>
        </div>
      )}
      {/* The page is made before the screen is known, so it holds both shapes and the stylesheet shows one. */}
      {(wide === undefined ? [true, false] : [wide]).map((across) => (
        <div key={String(across)} className={wide === undefined ? (across ? "only-wide" : "only-narrow") : undefined}>
          {list && (asList ?? !across) ? (
            <Register tree={tree} rootId={rootId} viewerId={viewerId} fresh={fresh} labels={labels} openId={openId} onOpen={source && setOpenId} latin={LATIN.includes(shown)} />
          ) : (
            <TreeView
              tree={tree}
              rootId={rootId}
              fresh={fresh}
              labels={labels}
              viewerId={viewerId}
              lit={lit}
              openId={openId}
              onOpen={source && setOpenId}
              across={across}
              latin={LATIN.includes(shown)}
            />
          )}
        </div>
      ))}
      {open && source && (
        <PersonPanel
          key={open.id}
          person={open}
          tree={tree}
          relation={open.id === viewerId ? undefined : labels?.get(open.id)?.text}
          viewer={named.find((p) => p.id === viewerId)}
          source={source}
          readIn={shown === "english" ? "en-IN" : "hi-IN"}
          onTree={onTree}
          onLight={setLit}
          onView={() => setChosen(open.id)}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </div>
  );
}
