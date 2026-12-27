"use client";

import { useEffect, useRef, useState } from "react";
import { Conversation, micProblem, type Line, type Sender } from "@/lib/conversation";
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

export function useConversation({ token, teller, language, onTree }: Options) {
  const [state, setState] = useState<"idle" | "starting" | "listening">("idle");
  const [question, setQuestion] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const { unsent, report } = useUnsent();
  const talk = useRef<Conversation | null>(null);

  useEffect(() => () => talk.current?.stop(), []);

  async function start() {
    setState("starting");
    setError("");
    const conversation = new Conversation(`/api/f/${token}`, {
      question: setQuestion,
      line: (line) => setLines((all) => [...all, line]),
      tree: onTree,
      unsent: report,
      speaking: setSpeaking,
      finished: (message) => {
        setError(message);
        setState("idle");
        setQuestion("");
      },
    });
    talk.current = conversation;
    conversation.mute(muted);
    try {
      await conversation.start(teller, language);
      // The first question may already have found the trial finished.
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

  return { state, question, lines, speaking, unsent, error, muted, start, stop, toggleMute, sender: talk.current?.sender };
}
