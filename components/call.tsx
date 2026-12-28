"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { displayName, nativeName, type Person, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { post } from "@/lib/post";
import { FamilyTree } from "./family-tree";
import { familySource } from "./person-panel";
import { TypeAnswer } from "./type-answer";
import { Unsent, useConversation } from "./use-conversation";

interface Props {
  token: string;
  family: string;
  person: Person;
  question: string;
  language: Language;
  initialTree: Tree;
}

/** The person answering may be a grandparent, so everything on this screen is in Hindi unless the family chose another language. */
const HINDI = {
  asks: (name: string) => `${name} जी, आपके लिए एक सवाल है`,
  notNow: "अभी नहीं",
  answer: "उठाइए",
  finish: "बात पूरी हुई",
  consent: "फ़ोन उठाने का मतलब है कि आप अपनी आवाज़ रिकॉर्ड करने के लिए राज़ी हैं। रिकॉर्डिंग आपके परिवार के पास रहती है, और लिखने के लिए Sarvam को भेजी जाती है।",
  later: "कोई जल्दी नहीं। जब भी फ़ुर्सत हो, इसी लिंक से बात कर सकते हैं।",
  now: "अब बात कर सकते हैं",
  connecting: "जोड़ रहे हैं",
  listening: "सुन रहे हैं",
  goAhead: "बोलिए, आराम से",
  thanks: (name: string) => `धन्यवाद, ${name} जी।`,
  nothing: "कुछ रिकॉर्ड नहीं हुआ। जब चाहें, फिर से बात कर सकते हैं।",
  added: (names: string) => `आपने परिवार में ${names} को जोड़ा। यह रहा आपका परिवार, आपकी नज़र से।`,
  kept: "आपकी आवाज़ अब परिवार के पास है। यह रहा आपका परिवार, आपकी नज़र से।",
  more: "कुछ और बताइए",
  type: "लिखकर बताइए",
  typeConsent: "आप जो लिखेंगे वह आपके परिवार के पास रहेगा, और पढ़ने के लिए Sarvam को भेजा जाएगा।",
  wrote: "आपकी बात अब परिवार के पास है। यह रहा आपका परिवार, आपकी नज़र से।",
};
const ENGLISH: typeof HINDI = {
  asks: (name) => `has a question for you, ${name}`,
  notNow: "Not now",
  answer: "Answer",
  finish: "Finish",
  consent: "By answering, you agree to be recorded. Your family keeps the recording, and it is sent to Sarvam to be written down.",
  later: "No hurry. This link will work whenever you have a few minutes.",
  now: "I can talk now",
  connecting: "Connecting",
  listening: "Listening",
  goAhead: "Go ahead, take your time",
  thanks: (name) => `Thank you, ${name}.`,
  nothing: "Nothing was recorded. You can call back whenever you like.",
  added: (names) => `You added ${names} to the family. Here is the tree as you see it.`,
  kept: "Your voice is now part of the family. Here is the tree as you see it.",
  more: "Say something more",
  type: "Type instead",
  typeConsent: "What you type is kept by your family, and is sent to Sarvam to be read.",
  wrote: "What you wrote is now with the family. Here is the tree as you see it.",
};

const Handset = ({ down = false }: { down?: boolean }) => (
  <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="currentColor" style={down ? { transform: "rotate(135deg)" } : undefined}>
    <path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .6 3.6 1 1 0 0 1-.25 1z" />
  </svg>
);

/** A link that opens like an incoming call: answer, hear one question, and talk. */
export function Call({ token, family, person, question: first, language, initialTree }: Props) {
  const [tree, setTree] = useState(initialTree);
  const [stage, setStage] = useState<"ringing" | "later" | "talking" | "typing" | "done">("ringing");
  const [wrote, setWrote] = useState(false);
  const before = useRef(new Set(initialTree.people.map((p) => p.id)));
  const source = useMemo(() => familySource(token), [token]);
  const talk = useConversation({ token, language, onTree: setTree });
  const isHindi = language === "hi-IN";
  const [t, name, lang] = isHindi ? [HINDI, nativeName(person), "hi"] : [ENGLISH, displayName(person), "en"];

  useEffect(() => void post(`/api/f/${token}/opened`).catch(() => {}), [token]);

  if (stage === "done") {
    const added = tree.people.filter((p) => !p.is_placeholder && !before.current.has(p.id));
    return (
      <main className="page">
        <header className="top">
          <span className="brand">
            वंश <b>Vansh</b>
          </span>
          <h1 lang={lang}>{t.thanks(name)}</h1>
        </header>
        <div className="leaf">
          <Unsent unsent={talk.unsent} sender={talk.sender} />
          <p lang={lang}>{talk.lines.length === 0 && !wrote ? t.nothing : added.length ? t.added(added.map(isHindi ? nativeName : displayName).join(", ")) : talk.lines.length ? t.kept : t.wrote}</p>
          <button className="button plain" onClick={() => setStage("ringing")}>
            {t.more}
          </button>
          <FamilyTree tree={tree} rootId={person.id} fresh={new Set(added.map((p) => p.id))} source={source} onTree={setTree} startIn={language} />
        </div>
      </main>
    );
  }

  if (stage === "typing") {
    return (
      <main className="page narrow">
        <header className="top">
          <span className="brand">
            वंश <b>Vansh</b>
          </span>
          <h1>{family}</h1>
        </header>
        <div className="leaf" lang={lang}>
          <TypeAnswer
            token={token}
            person={person}
            chosen={false}
            language={language}
            tree={tree}
            first={first}
            inHindi={isHindi}
            onTree={setTree}
            onAnswer={() => setWrote(true)}
            onDone={() => setStage("done")}
          />
        </div>
      </main>
    );
  }

  const isTalking = stage === "talking" && talk.state !== "idle";
  return (
    <main lang={lang} className={isTalking ? "call talking" : "call"}>
      <div className="caller">
        <p className="ring" aria-hidden="true">
          वंश
        </p>
        <h1>{family}</h1>
        <p>{isTalking ? (talk.state === "starting" ? t.connecting : talk.speaking ? t.listening : t.goAhead) : t.asks(name)}</p>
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
              {t.finish}
            </button>
          </div>
        </>
      ) : stage === "later" ? (
        <div className="stack">
          <p>{t.later}</p>
          <button className="button light" onClick={() => setStage("ringing")}>
            {t.now}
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
              {t.notNow}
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
              {t.answer}
            </button>
          </div>
          <p className="fine">{t.consent}</p>
          <button className="button outline" onClick={() => setStage("typing")}>
            {t.type}
          </button>
          <p className="fine">{t.typeConsent}</p>
        </div>
      )}
    </main>
  );
}
