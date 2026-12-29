"use client";

import { useState } from "react";
import { displayName, nativeName, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { inLanguage } from "@/lib/messages";
import { post } from "@/lib/post";
import { Branch } from "./branch";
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
  added: (name: string) => `Added ${name}`,
  renamed: (name: string) => `The name is now ${name}`,
  unplaced: (name: string) => `Heard ${name}`,
  rename: "Correct the name",
  remove: "Remove",
  done: "That's my answer",
  tap: "Tap and speak",
  skip: "I don't know, skip",
  byTap: "Noisy room? Tap to speak",
  open: "Listen all the time",
  trouble: "Something went wrong?",
  told: "Thank you, we have noted it. Only the timing was sent, not your words.",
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
  added: (name) => `${name} को जोड़ा`,
  renamed: (name) => `अब नाम ${name} है`,
  unplaced: (name) => `${name} का नाम मिला`,
  rename: "नाम सुधारिए",
  remove: "हटाइए",
  done: "मेरा जवाब पूरा हुआ",
  tap: "दबाकर बोलिए",
  skip: "पता नहीं, आगे बढ़िए",
  byTap: "शोर है? दबाकर बोलिए",
  open: "बिना दबाए बोलिए",
  trouble: "कुछ गड़बड़ हुई?",
  told: "धन्यवाद, लिख लिया। सिर्फ़ समय भेजा गया, आपकी बात नहीं।",
};

interface Props {
  token: string;
  talk: ReturnType<typeof useConversation>;
  language: Language;
  tree: Tree;
  /** Whoever is talking. */
  viewer: string;
  /** Shown until the first question comes. */
  first?: string;
  onTree: (tree: Tree) => void;
}

/** One turn of the conversation: the branch being talked about, the question, whose turn it is, and what was just heard. */
export function Turn({ token, talk, language, tree, viewer, first = "", onTree }: Props) {
  const isHindi = language !== "en-IN";
  const t = isHindi ? HINDI : ENGLISH;
  const [problem, setProblem] = useState("");
  const [chosen, setChosen] = useState("");
  const [isTold, setTold] = useState(false);
  const { phase, heard, missed, byTap, muted, asked } = talk;
  const isReady = talk.state === "listening";
  const nameOf = isHindi ? nativeName : displayName;
  const added = tree.people.filter((p) => heard?.added.includes(p.id) && !p.is_placeholder);
  const renamed = tree.people.filter((p) => heard?.renamed.includes(p.id));
  /** The newest person stays in view until the next answer begins. Then the place that waits for it is shown. */
  const shown = phase === "hearing" || asked.expects?.kind === "rename" ? undefined : (added.find((p) => p.id === chosen) ?? added.at(-1) ?? renamed.at(-1));
  const isPlaced = !!shown && tree.links.some((l) => l.from_person === shown.id || l.to_person === shown.id);
  const isWaiting = !isReady || phase === "working" || phase === "hearing";

  async function remove(id: string) {
    setProblem("");
    try {
      onTree((await post<{ tree: Tree }>(`/api/f/${token}/people/${id}`, undefined, "DELETE")).tree);
    } catch (e) {
      setProblem(inLanguage((e as Error).message, language));
    }
  }

  async function tell() {
    setProblem("");
    try {
      await talk.trouble();
      setTold(true);
    } catch (e) {
      setProblem(inLanguage((e as Error).message, language));
    }
  }

  return (
    <div className="turn" lang={isHindi ? "hi" : "en"}>
      <Branch
        tree={tree}
        viewer={viewer}
        person={shown?.id ?? (asked.expects ? undefined : (asked.about ?? undefined))}
        expects={muted ? null : asked.expects}
        isNew={!!shown}
        language={language}
      />
      <div className="heard" aria-live="polite">
        {shown ? (
          <>
            {added.length > 1 && (
              <p className="chips">
                {added.map((p) => (
                  <button key={p.id} className="chip" aria-pressed={p === shown} onClick={() => setChosen(p.id)}>
                    {nameOf(p)}
                  </button>
                ))}
              </p>
            )}
            <p className="joined">
              <b>{(!added.includes(shown) ? t.renamed : isPlaced ? t.added : t.unplaced)(nameOf(shown))}</b>
              <button className="link" disabled={isWaiting || muted} onClick={() => talk.correct(shown.id)}>
                {t.rename}
              </button>
              <button className="link" disabled={isWaiting} onClick={() => void remove(shown.id)}>
                {t.remove}
              </button>
            </p>
          </>
        ) : (
          heard && (
            <p className="said">
              <small>{t.heard}</small> {heard.text}
            </p>
          )
        )}
        {(heard?.result === "passed" || heard?.result === "corrected") && <p>{t[heard.result]}</p>}
        {missed > 0 && !muted && <p>{missed > 1 && !byTap ? t.noisy : t.missed}</p>}
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
      </div>
      <p className="question" lang={language} aria-live="polite">
        {muted ? t.ask : talk.question || (isReady ? (phase === "working" ? "…" : t.over) : first || "…")}
      </p>
      <div className="now">
        <p className={`state ${phase}${isReady && phase === "closed" ? " unseen" : ""}`} role="status">
          <span className="wave" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {t[phase]}
        </p>
        {isReady && phase === "hearing" && (
          <button className="button" onClick={talk.done}>
            {t.done}
          </button>
        )}
        {isReady && byTap && phase !== "hearing" && (
          <button className="button wide" onClick={talk.talk} disabled={phase === "working"}>
            {t.tap}
          </button>
        )}
      </div>
      {isReady && (
        <div className="buttons">
          <button className="button plain" onClick={talk.toggleTap}>
            {byTap ? t.open : t.byTap}
          </button>
          {!muted && (
            <button className="button plain" onClick={talk.skip} disabled={phase === "working"}>
              {t.skip}
            </button>
          )}
        </div>
      )}
      {isReady && (
        <p className="trouble" role="status">
          {isTold ? (
            t.told
          ) : (
            <button className="link" onClick={() => void tell()}>
              {t.trouble}
            </button>
          )}
        </p>
      )}
    </div>
  );
}
