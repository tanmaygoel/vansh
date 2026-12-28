"use client";

import { useEffect, useState } from "react";
import { displayName, nativeName, type Person, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { Turn } from "./turn";
import { TypeAnswer } from "./type-answer";
import { Unsent, useConversation } from "./use-conversation";

interface Props {
  token: string;
  /** Whoever started the family. */
  first: Person;
  language: Language;
  tree: Tree;
  onTree: (tree: Tree) => void;
  /** Told when a conversation starts and stops, so that everything else on the page can step aside. */
  onLive: (live: boolean) => void;
}

const HINDI = { as: (name: string) => `${name} के नाम से`, stop: "रोकिए", all: "पूरा परिवार" };
const ENGLISH: typeof HINDI = { as: (name) => `As ${name}`, stop: "Stop", all: "Whole family" };

export function Talk({ token, first, language, tree, onTree, onLive }: Props) {
  const [typing, setTyping] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [who, setWho] = useState(first.id);
  const named = tree.people.filter((p) => !p.is_placeholder);
  const teller = named.find((p) => p.id === who) ?? first;
  const talk = useConversation({ token, teller: teller.id, language, onTree });
  const { state, unsent, error, muted, start, stop, toggleMute, sender } = talk;

  const name = displayName(teller);
  const live = state !== "idle";
  useEffect(() => onLive(live), [live, onLive]);
  if (typing) {
    return (
      <section className="talk" aria-label="Conversation">
        <TypeAnswer token={token} person={teller} chosen language={language} tree={tree} inHindi={language === "hi-IN"} onTree={onTree} onDone={() => setTyping(false)} />
      </section>
    );
  }
  if (live) {
    const isHindi = language !== "en-IN";
    const t = isHindi ? HINDI : ENGLISH;
    return (
      <section className="live" aria-label="Conversation">
        <header lang={isHindi ? "hi" : "en"}>
          <span className="mark">वंश</span>
          {/* Everything said now is kept as this person's words. */}
          <b>{t.as(isHindi ? nativeName(teller) : name)}</b>
          <button onClick={stop}>
            <i aria-hidden="true" />
            {t.stop}
          </button>
        </header>
        <div className="leaf talk">
          <a className="all" href="#family" lang={isHindi ? "hi" : "en"}>
            {t.all}
          </a>
          <Turn token={token} talk={talk} language={language} tree={tree} viewer={teller.id} onTree={onTree} />
          <Unsent unsent={{ ...unsent, count: 0 }} sender={sender} language={language} />
        </div>
      </section>
    );
  }
  return (
    <section className="talk" aria-label="Conversation">
      {named.length > 1 && (
        <label>
          Who is talking?
          <select
            value={teller.id}
            disabled={unsent.count > 0}
            onChange={(e) => {
              setWho(e.target.value);
              setAgreed(false);
            }}
          >
            {named.map((p) => (
              <option key={p.id} value={p.id}>
                {displayName(p)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="check">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          {name} agrees to be recorded. The recording is kept for the family, and is sent to Sarvam to be written down.
        </span>
      </label>
      <label className="check">
        <input type="checkbox" checked={muted} onChange={toggleMute} />
        <span>I will ask the questions myself. Vansh only listens.</span>
      </label>
      <button className="button" onClick={start} disabled={!agreed || unsent.count > 0}>
        Talk with {name}
      </button>
      <div className="instead">
        <button className="button plain" onClick={() => setTyping(true)} disabled={unsent.count > 0}>
          Type instead
        </button>
        <p className="soft fine">No microphone needed. What you type is kept for the family, and is sent to Sarvam to be read.</p>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <Unsent unsent={unsent} sender={sender} language={language} />
    </section>
  );
}
