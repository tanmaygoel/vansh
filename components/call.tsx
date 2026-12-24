"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { displayName, type Person, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { post } from "@/lib/post";
import { FamilyTree } from "./family-tree";
import { familySource } from "./person-panel";
import { Unsent, useConversation } from "./use-conversation";

interface Props {
  token: string;
  family: string;
  person: Person;
  question: string;
  language: Language;
  initialTree: Tree;
}

const Handset = ({ down = false }: { down?: boolean }) => (
  <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="currentColor" style={down ? { transform: "rotate(135deg)" } : undefined}>
    <path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .6 3.6 1 1 0 0 1-.25 1z" />
  </svg>
);

/** A link that opens like an incoming call: answer, hear one question, and talk. */
export function Call({ token, family, person, question: first, language, initialTree }: Props) {
  const [tree, setTree] = useState(initialTree);
  const [stage, setStage] = useState<"ringing" | "later" | "talking" | "done">("ringing");
  const before = useRef(new Set(initialTree.people.map((p) => p.id)));
  const source = useMemo(() => familySource(token), [token]);
  const talk = useConversation({ token, language, onTree: setTree });
  const name = displayName(person);

  useEffect(() => void post(`/api/f/${token}/opened`).catch(() => {}), [token]);

  if (stage === "done") {
    const added = tree.people.filter((p) => !p.is_placeholder && !before.current.has(p.id));
    return (
      <main className="page">
        <header className="top">
          <h1>Thank you, {name}.</h1>
          <span className="brand">वंश Vansh</span>
        </header>
        <Unsent unsent={talk.unsent} sender={talk.sender} />
        <p>
          {talk.lines.length === 0
            ? "Nothing was recorded. You can call back whenever you like."
            : added.length
              ? `You added ${added.map(displayName).join(", ")} to the family. Here is the tree as you see it.`
              : "Your voice is now part of the family. Here is the tree as you see it."}
        </p>
        <button className="button plain" onClick={() => setStage("ringing")}>
          Say something more
        </button>
        <FamilyTree tree={tree} rootId={person.id} fresh={new Set(added.map((p) => p.id))} source={source} onTree={setTree} startIn={language === "en-IN" ? "english" : "hindi"} />
      </main>
    );
  }

  const isTalking = stage === "talking" && talk.state !== "idle";
  return (
    <main className={isTalking ? "call talking" : "call"}>
      <div className="caller">
        <p className="ring" aria-hidden="true">
          वंश
        </p>
        <h1>{family}</h1>
        <p>{isTalking ? (talk.state === "starting" ? "Connecting" : talk.speaking ? "Listening" : "Go ahead, take your time") : `has a question for you, ${name}`}</p>
      </div>
      {isTalking ? (
        <>
          <p className="question" lang={language} aria-live="polite">
            {talk.question || first}
          </p>
          <div className="answers">
            <button
              className="answer no"
              onClick={() => {
                talk.stop();
                setStage("done");
              }}
            >
              <span>
                <Handset down />
              </span>
              Finish
            </button>
          </div>
        </>
      ) : stage === "later" ? (
        <div className="stack">
          <p>No hurry. This link will work whenever you have a few minutes.</p>
          <button className="button light" onClick={() => setStage("ringing")}>
            I can talk now
          </button>
        </div>
      ) : (
        <div className="stack">
          {talk.error && (
            <p className="alert" role="alert">
              {talk.error}
            </p>
          )}
          <div className="answers">
            <button className="answer no" onClick={() => setStage("later")}>
              <span>
                <Handset down />
              </span>
              Not now
            </button>
            <button
              className="answer yes"
              onClick={() => {
                setStage("talking");
                void talk.start();
              }}
            >
              <span>
                <Handset />
              </span>
              Answer
            </button>
          </div>
          <p className="fine">By answering, you agree to be recorded. Your family keeps the recording, and it is sent to Sarvam to be written down.</p>
        </div>
      )}
    </main>
  );
}
