"use client";

import { useState } from "react";
import { displayName, type Person, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { Unsent, useConversation } from "./use-conversation";

interface Props {
  token: string;
  teller: Person;
  language: Language;
  onTree: (tree: Tree) => void;
}

export function Talk({ token, teller, language, onTree }: Props) {
  const [agreed, setAgreed] = useState(false);
  const { state, question, lines, speaking, unsent, error, muted, start, stop, toggleMute, sender } = useConversation({
    token,
    teller: teller.id,
    language,
    onTree,
  });

  const name = displayName(teller);
  return (
    <section className="talk" aria-label="Conversation">
      {state === "idle" ? (
        <>
          <label className="check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>
              {name} agrees to be recorded. The recording is kept for the family, and is sent to Sarvam to be written down.
            </span>
          </label>
          <button className="button" onClick={start} disabled={!agreed || unsent.count > 0}>
            Talk with {name}
          </button>
        </>
      ) : (
        <>
          <p className="question" lang={language} aria-live="polite">
            {muted ? "You ask, Vansh listens." : question || (state === "starting" ? "…" : "")}
          </p>
          <p className="state">
            <span className={speaking ? "dot on" : "dot"} />
            {state === "starting" ? "Getting ready" : speaking ? "Listening" : "Go ahead, take your time"}
          </p>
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
      {lines.length > 0 && (
        <div className="said soft" lang={language}>
          {lines.map((l) => (
            <p key={l.id}>{l.text}</p>
          ))}
        </div>
      )}
    </section>
  );
}
