"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PICKS, type PickWord } from "@/lib/family/pick";
import { displayName, nativeName, type Person, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { post } from "@/lib/post";

const ENGLISH = {
  answer: "Type your answer",
  hint: "Hindi, English or a mix",
  send: "Send",
  sending: "Reading…",
  another: "Another question",
  pick: "Or pick a relation and type a name",
  of: "Whose relative?",
  relation: "They are the",
  name: "Name",
  add: "Add to the tree",
  adding: "Adding…",
  done: "Done",
  corrected: "Corrected. The question is still open.",
  unread: "No name or relation was found in that. Write it another way, or take another question.",
  added: (name: string) => `${name} is on the tree.`,
};
const HINDI: typeof ENGLISH = {
  answer: "अपना जवाब लिखिए",
  hint: "हिन्दी, अंग्रेज़ी, या दोनों",
  send: "भेजिए",
  sending: "पढ़ रहे हैं…",
  another: "दूसरा सवाल",
  pick: "या रिश्ता चुनकर नाम लिखिए",
  of: "किनके रिश्तेदार?",
  relation: "रिश्ता",
  name: "नाम",
  add: "परिवार में जोड़िए",
  adding: "जोड़ रहे हैं…",
  done: "पूरा हुआ",
  corrected: "ठीक कर दिया। अब इस सवाल का जवाब दीजिए।",
  unread: "इसमें कोई नाम या रिश्ता नहीं मिला। दूसरे शब्दों में लिखिए, या दूसरा सवाल लीजिए।",
  added: (name) => `परिवार में ${name} का नाम जुड़ गया।`,
};

interface Props {
  token: string;
  /** Who is answering. */
  person: Person;
  /** False when the link itself says who is answering. */
  chosen: boolean;
  language: Language;
  tree: Tree;
  /** Shown until the first question comes. */
  first?: string;
  inHindi?: boolean;
  onTree: (tree: Tree) => void;
  onAnswer?: () => void;
  onDone: () => void;
}

/** The same conversation without a microphone: read the question, then type an answer, or pick a relation and give a name. */
export function TypeAnswer({ token, person, chosen, language, tree, first = "", inHindi = false, onTree, onAnswer, onDone }: Props) {
  const t = inHindi ? HINDI : ENGLISH;
  const api = `/api/f/${token}`;
  const [question, setQuestion] = useState(first);
  const [text, setText] = useState("");
  const [of, setOf] = useState(person.id);
  const [word, setWord] = useState<PickWord>();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<"" | "sending" | "adding" | "asking">("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  /** Messages are shown beside the button that was pressed, because the two are a screen apart on a phone. */
  const [adds, setAdds] = useState(false);
  const session = useRef<Promise<string>>(null);
  /** Kept until the answer is saved, so that trying again does not save it twice. */
  const id = useRef("");

  const top = useRef<HTMLDivElement>(null);

  const teller = chosen ? person.id : undefined;
  const open = useCallback(() => {
    session.current ??= post<{ id: string }>(`${api}/sessions`, { teller, language, consent: true }).then((s) => s.id);
    // A failed start is tried again with the next answer.
    session.current.catch(() => (session.current = null));
    return session.current;
  }, [api, teller, language]);

  const ask = useCallback(async () => {
    const q = await post<{ text: string | null }>(`${api}/question`, { session: await open(), silent: true });
    if (q.text) setQuestion(q.text);
  }, [api, open]);

  const isFirst = useRef(true);
  useEffect(() => {
    if (!isFirst.current) return;
    isFirst.current = false;
    // Without a question the person can still write what they like.
    ask().catch((e: Error) => setError(e.message));
  }, [ask]);

  async function run(what: "sending" | "adding" | "asking", work: () => Promise<void>) {
    setBusy(what);
    setAdds(what === "adding");
    setError("");
    setNote("");
    await work().catch((e: Error) => setError(e.message));
    setBusy("");
  }

  /** What came of the answer: "unread" when nothing in it could be put on the tree. */
  async function save(answer: object, understood: boolean): Promise<"learned" | "corrected" | "unread"> {
    let isHeard = true;
    let isFixed = false;
    id.current ||= crypto.randomUUID();
    let { tree: next } = await post<{ tree: Tree }>(`${api}/typed`, { ...answer, id: id.current, session: await open() });
    if (!understood) {
      const read = await post<{ tree: Tree; heard?: string }>(`${api}/clips/${id.current}/understand`);
      next = read.tree;
      isHeard = read.heard !== "nothing";
      isFixed = read.heard === "corrected";
    }
    id.current = "";
    onTree(next);
    onAnswer?.();
    return isFixed ? "corrected" : isHeard ? "learned" : "unread";
  }

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    void run("sending", async () => {
      const result = await save({ text }, false);
      if (result === "unread") return setNote(t.unread);
      setText("");
      if (result === "corrected") return setNote(t.corrected);
      // The answer is saved, so a missing next question is not worth an error.
      await ask().catch(() => {});
    });
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    void run("adding", async () => {
      await save({ of, word, name }, true);
      setNote(t.added(name.trim()));
      // The next question is a screen above the picker on a phone, so both it and the note are brought back into view.
      setAdds(false);
      setName("");
      setWord(undefined);
      await ask().catch(() => {});
      top.current?.scrollIntoView({ block: "start" });
    });
  };

  const change = <T,>(set: (value: T) => void) => (value: T) => {
    id.current = "";
    set(value);
  };
  const [setAnswer, setGiven, pickWord, pickOf] = [change(setText), change(setName), change(setWord), change(setOf)];
  const from = tree.people.find((p) => p.id === of);
  const picks = PICKS.filter((p) => !(p.word === "pati" && from?.gender === "m") && !(p.word === "patni" && from?.gender === "f"));

  const message = (
    <>
      <p role="status">{note}</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );

  return (
    <div className="typing" ref={top}>
      <p className="question" lang={language} aria-live="polite">
        {question || "…"}
      </p>
      <form onSubmit={send}>
        <label>
          {t.answer}
          <textarea rows={3} required maxLength={1000} value={text} placeholder={t.hint} onChange={(e) => setAnswer(e.target.value)} />
        </label>
        <div className="buttons">
          <button className="button" disabled={!!busy || !text.trim()}>
            {busy === "sending" ? t.sending : t.send}
          </button>
          <button type="button" className="button plain" disabled={!!busy} onClick={() => void run("asking", ask)}>
            {t.another}
          </button>
        </div>
        {!adds && message}
      </form>
      <form onSubmit={add} className="pick">
        <h3>{t.pick}</h3>
        <label>
          {t.of}
          <select value={of} onChange={(e) => pickOf(e.target.value)}>
            {tree.people
              .filter((p) => !p.is_placeholder)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {inHindi ? nativeName(p) : displayName(p)}
                </option>
              ))}
          </select>
        </label>
        <fieldset>
          <legend>{t.relation}</legend>
          <div className="picks">
            {picks.map((p) => (
              <label key={p.word}>
                <input type="radio" name="word" required checked={word === p.word} onChange={() => pickWord(p.word)} />
                <b lang="hi">{p.hindi}</b>
                <span lang="en">{p.english}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {word && (
          <label>
            {t.name}
            <input required maxLength={80} autoComplete="off" value={name} onChange={(e) => setGiven(e.target.value)} />
          </label>
        )}
        {word && (
          <button className="button" disabled={!!busy || !name.trim()}>
            {busy === "adding" ? t.adding : t.add}
          </button>
        )}
        {adds && message}
      </form>
      <button type="button" className="button plain" disabled={!!busy} onClick={onDone}>
        {t.done}
      </button>
    </div>
  );
}
