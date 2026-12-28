"use client";

import { useState } from "react";
import { displayName, nativeName, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { post } from "@/lib/post";
import type { useConversation } from "./use-conversation";

const ENGLISH = {
  vansh: "Vansh is asking",
  yours: "Your turn. Speak now.",
  hearing: "Listening",
  working: "One moment",
  closed: "Tap the button, then speak",
  ask: "Ask your question. Vansh is listening.",
  over: "That is everything Vansh wanted to ask. Tell any story you like, or stop here.",
  heard: "Heard",
  missed: "Vansh did not get that. Please say it once more, or skip.",
  noisy: "Still not clear. If the room is noisy, use tap to speak.",
  passed: "No problem.",
  corrected: "Corrected. The question is still open.",
  added: "Added",
  wrong: (name: string) => `${name} is wrong, take off the tree`,
  done: "That's my answer",
  tap: "Tap and speak",
  skip: "I don't know, skip",
  byTap: "Noisy room? Tap to speak",
  open: "Listen all the time",
};
const HINDI: typeof ENGLISH = {
  vansh: "वंश पूछ रहा है",
  yours: "अब आप बोलिए",
  hearing: "सुन रहे हैं",
  working: "एक पल रुकिए",
  closed: "बटन दबाकर बोलिए",
  ask: "आप पूछिए, वंश सुन रहा है।",
  over: "वंश के सवाल पूरे हुए। कोई भी बात बताइए, या यहीं रुक जाइए।",
  heard: "सुना",
  missed: "समझ नहीं आया। एक बार फिर बोलिए, या छोड़ दीजिए।",
  noisy: "अब भी साफ़ नहीं है। शोर हो तो बटन दबाकर बोलिए।",
  passed: "कोई बात नहीं।",
  corrected: "ठीक कर दिया। अब इस सवाल का जवाब दीजिए।",
  added: "जोड़ा",
  wrong: (name) => `${name} ग़लत है, हटाइए`,
  done: "मेरा जवाब पूरा हुआ",
  tap: "दबाकर बोलिए",
  skip: "पता नहीं, आगे बढ़िए",
  byTap: "शोर है? दबाकर बोलिए",
  open: "लगातार सुनिए",
};

interface Props {
  token: string;
  talk: ReturnType<typeof useConversation>;
  language: Language;
  tree: Tree;
  /** Shown until the first question comes. */
  first?: string;
  onTree: (tree: Tree) => void;
}

/** One turn of the conversation: the question, whose turn it is, and what was just heard. */
export function Turn({ token, talk, language, tree, first = "", onTree }: Props) {
  const isHindi = language !== "en-IN";
  const t = isHindi ? HINDI : ENGLISH;
  const [problem, setProblem] = useState("");
  const { phase, heard, missed, byTap, muted } = talk;
  const isReady = talk.state === "listening";
  const nameOf = isHindi ? nativeName : displayName;
  const added = tree.people.filter((p) => heard?.added.includes(p.id) && !p.is_placeholder);

  async function remove(id: string) {
    setProblem("");
    try {
      onTree((await post<{ tree: Tree }>(`/api/f/${token}/people/${id}`, undefined, "DELETE")).tree);
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  return (
    <div className="turn" lang={isHindi ? "hi" : "en"}>
      <p className="question" lang={language} aria-live="polite">
        {muted ? t.ask : talk.question || (isReady ? (phase === "working" ? "…" : t.over) : first || "…")}
      </p>
      <p className={`state ${phase}`} role="status">
        <span className="wave" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {t[phase]}
      </p>
      {isReady && (
        <div className="buttons">
          {byTap && phase !== "hearing" ? (
            <button className="button" onClick={talk.talk} disabled={phase === "working"}>
              {t.tap}
            </button>
          ) : (
            <button className="button" onClick={talk.done} disabled={phase !== "hearing"}>
              {t.done}
            </button>
          )}
          {!muted && (
            <button className="button plain" onClick={talk.skip} disabled={phase === "working"}>
              {t.skip}
            </button>
          )}
        </div>
      )}
      <div className="heard" aria-live="polite">
        {heard && (
          <p>
            <small>{t.heard}</small> {heard.text}
          </p>
        )}
        {(heard?.result === "passed" || heard?.result === "corrected") && <p>{t[heard.result]}</p>}
        {missed > 0 && !muted && <p>{missed > 1 && !byTap ? t.noisy : t.missed}</p>}
        {added.length > 0 && (
          <p className="chips">
            <small>{t.added}</small>
            {added.map((p) => (
              <button key={p.id} className="chip" onClick={() => void remove(p.id)} aria-label={t.wrong(nameOf(p))}>
                {nameOf(p)} <span aria-hidden="true">✕</span>
              </button>
            ))}
          </p>
        )}
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
      </div>
      {isReady && (
        <button className="link" onClick={talk.toggleTap}>
          {byTap ? t.open : t.byTap}
        </button>
      )}
    </div>
  );
}
