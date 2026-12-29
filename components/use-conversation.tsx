"use client";

import { useEffect, useRef, useState } from "react";
import { Conversation, micProblem, type Asked, type Heard, type Phase, type Sender } from "@/lib/conversation";
import type { Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { inLanguage } from "@/lib/messages";
import { post } from "@/lib/post";

/** Warns before the page is closed while a recording has not been sent. */
export function useUnsent() {
  const [unsent, setUnsent] = useState({ count: 0, stuck: "" });
  useEffect(() => {
    if (!unsent.count) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsent.count]);
  return { unsent, report: (count: number, stuck: string) => setUnsent({ count, stuck }) };
}

export function Unsent({ unsent, sender, language = "en-IN" }: { unsent: { count: number; stuck: string }; sender: Sender | undefined; language?: Language }) {
  const isHindi = language === "hi-IN";
  if (!unsent.stuck) return unsent.count > 0 && <p className="soft">{isHindi ? "परिवार में जोड़ रहे हैं…" : "Adding to the tree…"}</p>;
  if (isHindi) {
    return (
      <div role="alert" lang="hi">
        <p className="error">{inLanguage(unsent.stuck, language)} आपकी बात इसी फ़ोन पर सुरक्षित है। यह पेज खुला रखिए।</p>
        <button className="button plain" onClick={() => void sender?.send()}>
          फिर से भेजिए
        </button>
      </div>
    );
  }
  return (
    <div role="alert">
      <p className="error">
        {unsent.stuck} {unsent.count === 1 ? "One recording is" : `${unsent.count} recordings are`} still on this phone. Keep this page open.
      </p>
      <button className="button plain" onClick={() => void sender?.send()}>
        Send again
      </button>
    </div>
  );
}

interface Options {
  token: string;
  /** Left out when the link itself says who is talking. */
  teller?: string;
  language: Language;
  onTree: (tree: Tree) => void;
}

const NOTHING: Asked = { text: "", about: null, expects: null };

/** The last thing said, and what came of it. */
export interface LastHeard {
  text: string;
  result: Heard["result"] | "waiting";
  added: string[];
  renamed: string[];
}

export function useConversation({ token, teller, language, onTree }: Options) {
  const [state, setState] = useState<"idle" | "starting" | "listening">("idle");
  const [question, setQuestion] = useState<Asked>(NOTHING);
  const [heard, setHeard] = useState<LastHeard | null>(null);
  /** How many pieces of speech were kept. */
  const [spoken, setSpoken] = useState(0);
  /** Answers in a row that did not fit the question. */
  const [missed, setMissed] = useState(0);
  const [phase, setPhase] = useState<Phase>("working");
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [byTap, setByTap] = useState(false);
  const { unsent, report } = useUnsent();
  const talk = useRef<Conversation | null>(null);
  /** When each step happened, never what was said. It is sent only when something goes wrong. */
  const steps = useRef<{ from: number; list: [number, string][] }>({ from: 0, list: [] });
  const note = (what: string) => steps.current.list.push([(Date.now() - steps.current.from) / 1000, what]);

  async function tellTrouble(why: "pressed" | "stopped"): Promise<void> {
    const device = /iPhone|iPad/.test(navigator.userAgent) ? "iphone" : /Android/.test(navigator.userAgent) ? "android" : "computer";
    await post(`/api/f/${token}/trouble`, { why, device, language, steps: steps.current.list.slice(-60) });
  }

  useEffect(() => () => talk.current?.stop(), []);

  async function start() {
    setState("starting");
    setPhase("working");
    setError("");
    setHeard(null);
    setMissed(0);
    steps.current = { from: Date.now(), list: [] };
    const conversation = new Conversation(`/api/f/${token}`, {
      question: (asked) => {
        setQuestion(asked);
        setMissed(0);
      },
      line: ({ text }) => {
        setHeard({ text, result: "waiting", added: [], renamed: [] });
        setSpoken((n) => n + 1);
      },
      heard: ({ text, result, added, renamed }) => {
        note(result);
        setHeard({ text, result, added, renamed });
        setMissed((n) => (result === "nothing" ? n + 1 : 0));
      },
      tree: onTree,
      unsent: (count, stuck) => {
        if (stuck) note("stuck");
        report(count, stuck);
      },
      phase: (now) => {
        note(now);
        setPhase(now);
      },
      byTap: (on) => {
        note(on ? "tap on" : "tap off");
        setByTap(on);
        setMissed(0);
      },
      finished: (message) => {
        // Nobody is left to press a button. If this cannot be sent either, the message on the page is what matters.
        if (message) void tellTrouble("stopped").catch(() => {});
        setError(inLanguage(message, language));
        setState("idle");
        setQuestion(NOTHING);
      },
    });
    talk.current = conversation;
    conversation.mute(muted);
    conversation.tapToTalk(byTap);
    try {
      await conversation.start(teller, language);
      // The first question may already have reached the day's limit.
      if (!conversation.stopped) setState("listening");
    } catch (e) {
      conversation.stop();
      setError(inLanguage(micProblem(e), language));
      setState("idle");
    }
  }

  function stop() {
    talk.current?.stop();
    setState("idle");
    setQuestion(NOTHING);
  }

  function toggleMute() {
    talk.current?.mute(!muted);
    setMuted(!muted);
    setQuestion(NOTHING);
  }

  function toggleTap() {
    talk.current?.tapToTalk(!byTap);
    setByTap(!byTap);
  }

  return {
    state,
    question: question.text,
    /** Who the question is about, and what its answer will be. */
    asked: question,
    heard,
    spoken,
    missed,
    phase,
    unsent,
    error,
    muted,
    byTap,
    start,
    stop,
    toggleMute,
    toggleTap,
    trouble: () => tellTrouble("pressed"),
    done: () => talk.current?.done(),
    skip: () => talk.current?.skip(),
    correct: (person: string) => talk.current?.correct(person),
    talk: () => talk.current?.talk(),
    sender: talk.current?.sender,
  };
}
