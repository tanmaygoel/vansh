"use client";

import { useEffect, useRef, useState } from "react";
import { Conversation, micProblem, type Heard, type Phase, type Sender } from "@/lib/conversation";
import type { Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";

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

export function Unsent({ unsent, sender }: { unsent: { count: number; stuck: string }; sender: Sender | undefined }) {
  if (!unsent.stuck) return unsent.count > 0 && <p className="soft">Adding to the tree…</p>;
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

/** The last thing said, and what came of it. */
export interface LastHeard {
  text: string;
  result: Heard["result"] | "waiting";
  added: string[];
}

export function useConversation({ token, teller, language, onTree }: Options) {
  const [state, setState] = useState<"idle" | "starting" | "listening">("idle");
  const [question, setQuestion] = useState("");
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

  useEffect(() => () => talk.current?.stop(), []);

  async function start() {
    setState("starting");
    setPhase("working");
    setError("");
    setHeard(null);
    setMissed(0);
    const conversation = new Conversation(`/api/f/${token}`, {
      question: (text) => {
        setQuestion(text);
        setMissed(0);
      },
      line: ({ text }) => {
        setHeard({ text, result: "waiting", added: [] });
        setSpoken((n) => n + 1);
      },
      heard: ({ text, result, added }) => {
        setHeard({ text, result, added });
        setMissed((n) => (result === "nothing" ? n + 1 : 0));
      },
      tree: onTree,
      unsent: report,
      phase: setPhase,
      finished: (message) => {
        setError(message);
        setState("idle");
        setQuestion("");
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
      setError(micProblem(e));
      setState("idle");
    }
  }

  function stop() {
    talk.current?.stop();
    setState("idle");
    setQuestion("");
  }

  function toggleMute() {
    talk.current?.mute(!muted);
    setMuted(!muted);
    setQuestion("");
  }

  function toggleTap() {
    talk.current?.tapToTalk(!byTap);
    setByTap(!byTap);
  }

  return {
    state,
    question,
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
    done: () => talk.current?.done(),
    skip: () => talk.current?.skip(),
    talk: () => talk.current?.talk(),
    sender: talk.current?.sender,
  };
}
