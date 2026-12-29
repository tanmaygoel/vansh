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

const HINDI = {
  as: (name: string) => `${name} के नाम से`,
  stop: "रोकिए",
  all: (n: number) => `पूरा परिवार (${n})`,
  ended: "धन्यवाद",
  added: (names: string) => `आज परिवार में जुड़े: ${names}।`,
  kept: "आपकी बात परिवार के पास सुरक्षित है।",
  total: (n: number) => `अब परिवार में ${n} नाम हैं।`,
  relative: "किसी रिश्तेदार से पूछिए",
  book: "परिवार की किताब देखिए",
};
const ENGLISH: typeof HINDI = {
  as: (name) => `As ${name}`,
  stop: "Stop",
  all: (n) => `Whole family (${n})`,
  ended: "Thank you",
  added: (names) => `Added today: ${names}.`,
  kept: "What you said is kept with the family.",
  total: (n) => `The tree now has ${n} ${n === 1 ? "name" : "names"}.`,
  relative: "Ask a relative",
  book: "See the family book",
};

export function Talk({ token, first, language, tree, onTree, onLive }: Props) {
  const [typing, setTyping] = useState(false);
  /** Who was on the tree, and how much had been said, when the last conversation began. */
  const [before, setBefore] = useState<{ people: Set<string>; spoken: number }>();
  const [who, setWho] = useState(first.id);
  const named = tree.people.filter((p) => !p.is_placeholder);
  const teller = named.find((p) => p.id === who) ?? first;
  const talk = useConversation({ token, teller: teller.id, language, onTree });
  const { state, unsent, error, muted, start, stop, toggleMute, sender } = talk;

  const name = displayName(teller);
  const live = state !== "idle";
  useEffect(() => onLive(live), [live, onLive]);
  const isHindi = language !== "en-IN";
  const t = isHindi ? HINDI : ENGLISH;
  if (typing) {
    return (
      <section className="talk" aria-label="Conversation">
        <TypeAnswer token={token} person={teller} chosen language={language} tree={tree} inHindi={language === "hi-IN"} onTree={onTree} onDone={() => setTyping(false)} />
      </section>
    );
  }
  if (live) {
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
            {t.all(named.length)}
          </a>
          <Turn token={token} talk={talk} language={language} tree={tree} viewer={teller.id} onTree={onTree} />
          <Unsent unsent={{ ...unsent, count: 0 }} sender={sender} language={language} />
        </div>
      </section>
    );
  }
  const added = before ? named.filter((p) => !before.people.has(p.id)) : [];
  return (
    <section className="talk" aria-label="Conversation">
      {before && talk.spoken > before.spoken && (
        <div className="ended" lang={isHindi ? "hi" : "en"} role="status">
          <h2>{t.ended}</h2>
          <p>
            {added.length ? t.added(added.map(isHindi ? nativeName : displayName).join(", ")) : t.kept} {t.total(named.length)}
          </p>
          <div className="buttons">
            {named.length > 1 && (
              <button
                className="button plain small"
                onClick={() => {
                  const ask = document.getElementById("ask");
                  if (ask) (ask as HTMLDetailsElement).open = true;
                  ask?.scrollIntoView({ block: "start" });
                }}
              >
                {t.relative}
              </button>
            )}
            <a className="button plain small" href={`/f/${token}/book`}>
              {t.book}
            </a>
          </div>
        </div>
      )}
      {named.length > 1 && (
        <label>
          Who is talking?
          <select
            value={teller.id}
            disabled={unsent.count > 0}
            onChange={(e) => setWho(e.target.value)}
          >
            {named.map((p) => (
              <option key={p.id} value={p.id}>
                {displayName(p)}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        className="button"
        onClick={() => {
          setBefore({ people: new Set(named.map((p) => p.id)), spoken: talk.spoken });
          void start();
        }}
        disabled={unsent.count > 0}
      >
        Talk with {name}
      </button>
      <p className="soft">
        By starting, {name} agrees to be recorded. The recording is kept for the family, and is sent to Sarvam to be written down.
      </p>
      <label className="check">
        <input type="checkbox" checked={muted} onChange={toggleMute} />
        <span>I will ask the questions myself. Vansh only listens.</span>
      </label>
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
