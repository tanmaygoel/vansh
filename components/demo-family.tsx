"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { DEMO_ROOT } from "@/lib/demo";
import type { DemoStories, Telling } from "@/lib/demo-voices";
import type { Tree } from "@/lib/family/types";
import { FamilyTree } from "./family-tree";
import { demoSource, Spoken, usePlayer } from "./person-panel";

interface Props {
  tree: Tree;
  stories: DemoStories;
  first: Tree;
  tellings: Telling[];
  /** What stands beside the play button at the top of the page. */
  children: React.ReactNode;
}

const nobody = new Set<string>();
const added = (from: Tree, to: Tree) => new Set(to.people.filter((p) => !p.is_placeholder && !from.people.some((q) => q.id === p.id && !q.is_placeholder)).map((p) => p.id));

/** The demo conversation. Played from the start, each person joins the tree at the moment their name is spoken. */
export function DemoFamily({ tree, stories, first, tellings, children }: Props) {
  const source = useMemo(() => demoSource(stories), [stories]);
  const [at, setAt] = useState<number>();
  /** How many recordings the tree on the screen includes. */
  const [heard, setHeard] = useState(0);
  const [lit, setLit] = useState(nobody);
  const leaf = useRef<HTMLElement>(null);
  const now = useRef(0);

  const treeAfter = (count: number) => (count ? tellings[count - 1]!.tree : first);
  const onLight = useCallback(
    (people: Set<string>) => {
      setLit(people);
      const before = now.current ? tellings[now.current - 1]!.tree : first;
      const joining = added(before, tellings[now.current]!.tree);
      if ([...people].some((id) => joining.has(id))) setHeard(now.current + 1);
    },
    [first, tellings],
  );
  const player = usePlayer(onLight);

  function tell(i: number) {
    const telling = tellings[i];
    if (!telling) return finish();
    now.current = i;
    setAt(i);
    const url = source.recording(telling.moment.clip_id)!;
    const next = tellings[i + 1];
    if (next) void fetch(source.recording(next.moment.clip_id)!).catch(() => {});
    void player.play(telling.moment.id, url, telling.moment, () => {
      setHeard(i + 1);
      tell(i + 1);
    });
  }
  function start() {
    setHeard(0);
    tell(0);
    leaf.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function finish() {
    player.stop();
    setAt(undefined);
  }

  const telling = at === undefined ? undefined : tellings[at];
  const playing = telling && !player.error;
  return (
    <>
      <div className="buttons">
        {stories.hasSound && (
          <button className="button light" onClick={start}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 14 14">
              <path d="M2 1l11 6-11 6z" fill="currentColor" />
            </svg>
            Watch the tree draw itself
          </button>
        )}
        {children}
      </div>
      <section className={playing ? "leaf playing" : "leaf"} aria-labelledby="demo" ref={leaf}>
        {playing ? (
          <div className="speaking">
            <div className="words">
              <h2 id="demo">{telling.moment.teller === DEMO_ROOT ? "Mohan is talking" : "Pushpa, Mohan’s mother, is talking"}</h2>
              <Spoken moment={telling.moment} at={player.playing?.word ?? -1} />
              <p className="soft">{telling.english}</p>
            </div>
            <button className="button plain small" onClick={finish}>
              Stop, show everyone
            </button>
          </div>
        ) : (
          <div className="about">
            <h2 id="demo">The Kesari family</h2>
            <p>Tap anyone to hear their story.</p>
            <p className="soft">A demo. This family is invented, and the voices are made by a computer.</p>
            {player.error && (
              <p className="error" role="alert">
                {player.error}
              </p>
            )}
          </div>
        )}
        <FamilyTree
          tree={playing ? treeAfter(heard) : tree}
          rootId={DEMO_ROOT}
          startIn="hi-IN"
          source={playing ? undefined : source}
          named={playing ? lit : undefined}
          fresh={playing && heard > at! ? added(treeAfter(at!), treeAfter(heard)) : undefined}
        />
      </section>
    </>
  );
}
