"use client";

import { useRef, useState } from "react";
import { SAMPLE_RATE, Segmenter } from "@/lib/audio/segmenter";
import { Sender, type Line } from "@/lib/conversation";
import { displayName, type Person, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { Unsent, useUnsent } from "./use-conversation";

const LONGEST = 15 * 60;

/** Any sound file the browser can open, as 16 kHz mono. */
async function decode(file: File): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const sound = await context.decodeAudioData(await file.arrayBuffer()).catch(() => {
    throw new Error("This browser cannot open that file. Try Chrome, or a different recording.");
  });
  if (sound.duration > LONGEST) throw new Error("That recording is longer than 15 minutes. Please send a shorter one.");
  const mono = new OfflineAudioContext(1, Math.max(1, Math.ceil(sound.duration * SAMPLE_RATE)), SAMPLE_RATE);
  const source = mono.createBufferSource();
  source.buffer = sound;
  source.connect(mono.destination);
  source.start();
  return (await mono.startRendering()).getChannelData(0);
}

/** Adds a WhatsApp voice note, or any recording, as if it had been said here. */
export function VoiceNote({ token, people, language, onTree }: { token: string; people: Person[]; language: Language; onTree: (tree: Tree) => void }) {
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "reading" | "sent">("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const { unsent, report } = useUnsent();
  const sender = useRef<Sender | undefined>(undefined);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    setLines([]);
    setState("reading");
    try {
      const samples = await decode(form.get("file") as File);
      const pieces: Float32Array[] = [];
      const cutter = new Segmenter((piece) => pieces.push(piece));
      cutter.push(samples);
      cutter.flush();
      if (pieces.length === 0) throw new Error("No speech was found in that recording.");
      const next = new Sender(`/api/f/${token}`, {
        heard: () => {},
        line: (l) => setLines((all) => [...all, l]),
        tree: onTree,
        unsent: report,
        finished: (message) => {
          setError(message);
          setState("idle");
        },
      });
      sender.current = next;
      await next.open({ teller: form.get("teller") as string, language, kind: "upload" });
      for (const piece of pieces) next.add(piece);
      setState("sent");
    } catch (err) {
      setError((err as Error).message);
      setState("idle");
    }
  }

  const busy = state === "reading" || unsent.count > 0;
  return (
    <form onSubmit={add}>
      <label>
        Who is speaking in it?
        <select name="teller" required defaultValue="">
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
      <label>
        Recording
        <input name="file" type="file" required accept="audio/*,.opus,.ogg,.m4a,.mp3,.wav,.aac,.amr" />
      </label>
      <label className="check">
        <input type="checkbox" required />
        <span>They agree to the family keeping this recording, and to it being sent to Sarvam to be written down.</span>
      </label>
      <button className="button" disabled={busy}>
        {busy ? "Listening to it…" : "Add voice note"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <Unsent unsent={unsent} sender={sender.current} />
      {state === "sent" && unsent.count === 0 && <p role="status">Added to the tree.</p>}
      {lines.length > 0 && (
        <div className="said soft" lang={language}>
          {lines.map((l) => (
            <p key={l.id}>{l.text}</p>
          ))}
        </div>
      )}
    </form>
  );
}
