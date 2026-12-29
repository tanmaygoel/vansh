"use client";

import { useCallback, useEffect, useState } from "react";
import { displayName, type Person } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { post } from "@/lib/post";

interface Sent {
  id: string;
  person: string;
  question: string;
  opened_at: string | null;
  answered: boolean;
}

/** Makes a link that rings like a phone call and asks one relative one question. */
export function AskRelative({ token, people, language }: { token: string; people: Person[]; language: Language }) {
  const [person, setPerson] = useState("");
  const [question, setQuestion] = useState("");
  const [link, setLink] = useState("");
  const [state, setState] = useState<"idle" | "thinking" | "making">("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  /** Suggestions already seen for this person. */
  const [shown, setShown] = useState<string[]>([]);
  const [sent, setSent] = useState<Sent[]>([]);
  const nameOf = (id: string) => {
    const p = people.find((x) => x.id === id);
    return p ? displayName(p) : "";
  };

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/f/${token}/invites`).catch(() => null);
    if (res?.ok) setSent(((await res.json()) as { invites: Sent[] }).invites);
  }, [token]);
  useEffect(() => void refresh(), [refresh]);

  async function run(next: "thinking" | "making", work: () => Promise<void>) {
    setState(next);
    setError("");
    await work().catch((e: Error) => setError(e.message));
    setState("idle");
  }

  const suggest = (id: string, seen: string[]) =>
    run("thinking", async () => {
      const { question: text } = await post<{ question: string }>(`/api/f/${token}/invites/suggestion`, { person: id, shown: seen });
      setQuestion(text);
      setShown([...seen, text]);
    });

  function choose(id: string) {
    setPerson(id);
    setLink("");
    setQuestion("");
    void suggest(id, []);
  }

  const make = (e: React.FormEvent) => {
    e.preventDefault();
    void run("making", async () => {
      const made = await post<{ token: string }>(`/api/f/${token}/invites`, { person, question });
      setLink(`${location.origin}/call/${made.token}`);
      setCopied(false);
      await refresh();
    });
  };

  const message = `${nameOf(person)}, ${question} ${link}`;
  return (
    <form onSubmit={make}>
      <label>
        Who do you want to ask?
        <select value={person} required onChange={(e) => choose(e.target.value)}>
          <option value="" disabled>
            Choose
          </option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {displayName(p)}
            </option>
          ))}
        </select>
      </label>
      {person && (
        <label>
          Question
          <textarea
            lang={language}
            rows={2}
            required
            maxLength={200}
            value={state === "thinking" ? "" : question}
            placeholder={state === "thinking" ? "Thinking of a good one…" : ""}
            onChange={(e) => {
              setQuestion(e.target.value);
              setLink("");
            }}
          />
        </label>
      )}
      {person && !link && (
        <div className="buttons">
          <button className="button" disabled={state !== "idle" || !question.trim()}>
            {state === "making" ? "Making…" : "Make the link"}
          </button>
          <button type="button" className="button plain" disabled={state !== "idle"} onClick={() => void suggest(person, shown)}>
            Another question
          </button>
        </div>
      )}
      {link && (
        <div className="made">
          <p>
            Send this only to {nameOf(person)}. It opens without an account, and also shows the family tree.
          </p>
          <input readOnly value={link} aria-label="Link" onFocus={(e) => e.target.select()} />
          <div className="buttons">
            <a className="button" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
              Send on WhatsApp
            </a>
            <button type="button" className="button plain" onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(true))}>
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {sent.length > 0 && (
        <ul className="sent">
          {sent.map((i) => (
            <li key={i.id}>
              <span lang={language}>{i.question}</span>
              <span className="soft">
                {nameOf(i.person)}, {i.answered ? "answered" : i.opened_at ? "opened" : "not opened yet"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
