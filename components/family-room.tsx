"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { familySource } from "./person-panel";
import { Talk } from "./talk";
import { VoiceNote } from "./voice-note";
import { AskRelative } from "./ask-relative";
import { forget, remember } from "@/lib/remembered";
import { DeleteFamily } from "./delete-family";
import { SaveLink } from "./save-link";
import { FamilyTree } from "./family-tree";

interface Props {
  token: string;
  name: string;
  language: Language;
  initialTree: Tree;
}

export function FamilyRoom({ token, name, language, initialTree }: Props) {
  const [tree, setTree] = useState(initialTree);
  const [deleted, setDeleted] = useState(false);
  const [live, setLive] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const known = useRef(new Set(initialTree.people.map((p) => p.id)));

  const show = useCallback((next: Tree) => {
    const added = next.people.filter((p) => !known.current.has(p.id)).map((p) => p.id);
    known.current = new Set(next.people.map((p) => p.id));
    if (added.length) setFresh(new Set(added));
    // The same tree keeps the same object, so that a refresh does not disturb an open story.
    setTree((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
  }, []);

  useEffect(() => {
    let stopped = false;
    const refresh = async () => {
      if (document.hidden) return;
      const res = await fetch(`/api/f/${token}/tree`).catch(() => null);
      if (res?.ok && !stopped) show((await res.json()) as Tree);
    };
    // Shows people added from another phone. The free database sleeps when no page is open.
    const timer = setInterval(refresh, 5_000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [token, show]);

  useEffect(() => remember({ token, name }), [token, name]);

  // Whoever started the family talks here. Relatives answer from their own links.
  const teller = tree.people.find((p) => !p.is_placeholder);

  const named = tree.people.filter((p) => !p.is_placeholder);
  const source = useMemo(() => familySource(token), [token]);

  if (deleted) {
    return (
      <main className="page narrow">
        <div className="leaf">
          <h1>{name} is deleted</h1>
          <p>The tree, the stories and the recordings are gone.</p>
          <Link className="button" href="/">
            Go to the front page
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      {!live && (
        <header className="top">
          <span className="brand">
            वंश <b>Vansh</b>
          </span>
          <h1>{name}</h1>
        </header>
      )}
      <div className={live ? undefined : "leaf desk"}>
        {teller && <Talk token={token} first={teller} language={language} tree={tree} onTree={show} onLive={setLive} />}
        {!live && tree.people.length > 1 && (
          <div className="more">
            <SaveLink token={token} name={name} />
            <details id="ask">
              <summary>Ask a relative</summary>
              <AskRelative token={token} people={named} language={language} />
            </details>
            <details>
              <summary>Add a WhatsApp voice note</summary>
              <VoiceNote token={token} people={named} language={language} onTree={show} />
            </details>
            <p className="prints">
              <a href={`/f/${token}/book`}>Family book</a>
              <a href={`/f/${token}/poster`}>Tree poster</a>
            </p>
          </div>
        )}
      </div>
      <div className="leaf" id="family">
        <FamilyTree tree={tree} rootId={teller?.id} fresh={fresh} list quiet={live} source={live ? undefined : source} onTree={show} startIn={language} />
      </div>
      {!live && <DeleteFamily token={token} name={name} onDeleted={() => (forget(token), setDeleted(true))} />}
    </main>
  );
}
