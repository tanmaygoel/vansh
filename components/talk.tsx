"use client";

import { useState } from "react";
import { displayName, type Person, type Tree } from "@/lib/family/types";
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
}

export function Talk({ token, first, language, tree, onTree }: Props) {
  const [typing, setTyping] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [who, setWho] = useState(first.id);
  const named = tree.people.filter((p) => !p.is_placeholder);
  const teller = named.find((p) => p.id === who) ?? first;
  const talk = useConversation({ token, teller: teller.id, language, onTree });
  const { state, unsent, error, muted, start, stop, toggleMute, sender } = talk;

  const name = displayName(teller);
  if (typing) {
    return (
      <section className="talk" aria-label="Conversation">
        <TypeAnswer token={token} person={teller} chosen language={language} tree={tree} inHindi={language === "hi-IN"} onTree={onTree} onDone={() => setTyping(false)} />
      </section>
    );
  }
  return (
    <section className="talk" aria-label="Conversation">
      {state === "idle" ? (
        <>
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
          <button className="button" onClick={start} disabled={!agreed || unsent.count > 0}>
            Talk with {name}
          </button>
          <div className="instead">
            <button className="button plain" onClick={() => setTyping(true)} disabled={unsent.count > 0}>
              Type instead
            </button>
            <p className="soft fine">No microphone needed. What you type is kept for the family, and is sent to Sarvam to be read.</p>
          </div>
        </>
      ) : (
        <>
          <p className="soft fine">
            Talking with <b>{name}</b>. Everything said now is taken as {name}&rsquo;s words.
          </p>
          <Turn token={token} talk={talk} language={language} tree={tree} onTree={onTree} />
          <div className="buttons">
            <button className="button plain" onClick={toggleMute}>
              {muted ? "Let Vansh ask" : "Mute questions"}
            </button>
            <button className="button plain" onClick={stop}>
              Stop
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <Unsent unsent={unsent} sender={sender} />
    </section>
  );
}
