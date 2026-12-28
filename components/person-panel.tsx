"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DemoStories } from "@/lib/demo-voices";
import type { Moment } from "@/lib/family/moments";
import { displayName, nativeName, type Person, type Tree } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import { post } from "@/lib/post";
import { EmblemArt, initialOf } from "./emblem";
import { CheckPerson } from "./check-person";

export interface StorySource {
  moments(personId: string): Promise<Moment[]>;
  /** Null when there is no sound to play. */
  recording(clipId: string): string | null;
  text(storyId: string, language: Language): Promise<string>;
  readAloud(storyId: string, language: Language): string | null;
  /** Left out where nothing can be changed, such as the demo. */
  save?(personId: string, facts: object): Promise<Tree>;
  remove?(personId: string): Promise<Tree>;
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url).catch(() => null);
  if (!res) throw new Error("No connection. Please check the internet and try again.");
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? "Something went wrong. Please try again.");
  return body;
}

export function familySource(token: string): StorySource {
  const api = `/api/f/${token}`;
  return {
    moments: async (id) => (await get<{ moments: Moment[] }>(`${api}/people/${id}`)).moments,
    recording: (id) => `${api}/clips/${id}/audio`,
    text: async (id, language) => (await get<{ text: string }>(`${api}/stories/${id}/${language}`)).text,
    readAloud: (id, language) => `${api}/stories/${id}/${language}/audio`,
    save: async (id, facts) => (await post<{ tree: Tree }>(`${api}/people/${id}`, facts, "PUT")).tree,
    remove: async (id) => (await post<{ tree: Tree }>(`${api}/people/${id}`, undefined, "DELETE")).tree,
  };
}

export function demoSource({ moments, english, hasSound }: DemoStories): StorySource {
  return {
    moments: async (id) => moments[id] ?? [],
    recording: (id) => (hasSound ? `/demo/${id}.mp3` : null),
    text: async (id) => {
      if (!english[id]) throw new Error("This story has not been translated yet.");
      return english[id];
    },
    readAloud: (id) => (hasSound ? `/demo/${id}-en.mp3` : null),
  };
}

/** A name stays lit a little after it is spoken, so that the eye can find it. */
const GLOW = 1.4;

interface Playing {
  key: string;
  state: "loading" | "playing";
  /** The word being spoken now. */
  word: number;
}

const SILENCE = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

/** Stops whichever player on the page is speaking, so that two voices are never heard together. */
let hush: (() => void) | undefined;

/** Plays one sound at a time, and says which word is being spoken. `onHush` runs when another player on the page takes over. */
export function usePlayer(onLight: (people: Set<string>) => void, onHush?: () => void) {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [error, setError] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);
  const files = useRef(new Map<string, string>());
  const turn = useRef(0);

  const stop = useCallback(() => {
    turn.current++;
    audio.current?.pause();
    setPlaying(null);
    onLight(new Set());
  }, [onLight]);
  const yieldTo = useCallback(() => {
    stop();
    onHush?.();
  }, [stop, onHush]);

  useEffect(() => {
    const made = files.current;
    return () => {
      if (hush === yieldTo) hush = undefined;
      stop();
      for (const url of made.values()) URL.revokeObjectURL(url);
    };
  }, [stop, yieldTo]);

  /** Runs `then` only if the sound reaches its end, not if it is stopped, and `otherwise` in place of an error if it cannot be played. */
  async function play(key: string, url: string, moment?: Moment, then?: () => void, otherwise?: () => void) {
    if (hush !== yieldTo) hush?.();
    hush = yieldTo;
    stop();
    const mine = turn.current;
    setError("");
    setPlaying({ key, state: "loading", word: -1 });
    // The element is made and unlocked inside the tap, because phones refuse sound that starts later.
    const sound = (audio.current ??= new Audio());
    if (!sound.src) {
      sound.src = SILENCE;
      void sound.play().catch(() => {});
    }
    try {
      if (!files.current.has(url)) {
        // Fetched whole, because the recordings are private and phones only skip ahead in files they hold.
        const res = await fetch(url).catch(() => null);
        if (!res?.ok) throw new Error("The recording could not be loaded. Please try again.");
        files.current.set(url, URL.createObjectURL(await res.blob()));
      }
      if (mine !== turn.current) return;
      sound.src = files.current.get(url)!;
      await new Promise((ready, failed) => {
        sound.onloadedmetadata = ready;
        sound.onerror = () => failed(new Error("This phone could not play the recording."));
        sound.load();
      });
      if (mine !== turn.current) return;
      if (moment?.start != null) sound.currentTime = Math.max(0, moment.start - 0.15);
      await sound.play();
    } catch (e) {
      if (mine !== turn.current) return;
      stop();
      if (otherwise) otherwise();
      else setError((e as Error).message);
      return;
    }

    let [word, lit] = [-2, ""];
    const follow = () => {
      if (mine !== turn.current) return;
      const now = sound.currentTime;
      if (sound.ended || (moment?.end != null && now > moment.end + 0.3)) {
        stop();
        return then?.();
      }
      const words = moment?.words ?? [];
      const at = words.findLastIndex((w) => w.start !== null && w.start <= now);
      const named = words.filter((w) => w.person && w.start !== null && w.start <= now && now < w.start + GLOW).map((w) => w.person!);
      if (at !== word) setPlaying({ key, state: "playing", word: (word = at) });
      if (named.join() !== lit) {
        lit = named.join();
        onLight(new Set(named));
      }
      requestAnimationFrame(follow);
    };
    follow();
  }

  return { playing, error, play, stop };
}

type Player = ReturnType<typeof usePlayer>;

function PlayButton({ id, player, url, moment, children }: { id: string; player: Player; url: string | null; moment?: Moment; children: string }) {
  if (!url) return null;
  const mine = player.playing?.key === id ? player.playing.state : null;
  return (
    <button className={moment?.kind === "story" ? "button small" : "button plain small"} onClick={mine ? player.stop : () => void player.play(id, url, moment)}>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14">
        {mine ? <path d="M2 1h4v12H2zM8 1h4v12H8z" /> : <path d="M2 1l11 6-11 6z" />}
      </svg>
      {mine === "loading" ? "Loading" : mine ? "Stop" : children}
    </button>
  );
}

const READ_IN: [Language, string][] = [
  ["hi-IN", "हिन्दी"],
  ["en-IN", "English"],
];

export function StoryCard({ moment, teller, source, player, readIn }: { moment: Moment; teller: string; source: StorySource; player: Player; readIn: Language }) {
  const [language, setLanguage] = useState<string>(moment.language);
  const [texts, setTexts] = useState<Record<string, string>>({ [moment.language]: moment.text });
  const [error, setError] = useState("");
  const isOriginal = language === moment.language;
  const choices = READ_IN.some(([code]) => code === moment.language) ? READ_IN : [[moment.language as Language, "As told"] as [Language, string], ...READ_IN];

  const { id, language: original, text: told } = moment;
  const read = useCallback(
    async (to: string) => {
      setLanguage(to);
      setError("");
      try {
        const text = to === original ? told : await source.text(id, to as Language);
        setTexts((t) => ({ ...t, [to]: text }));
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [id, original, told, source],
  );
  useEffect(() => void read(readIn), [read, readIn]);

  const [voice, reader] = [`${moment.id} voice`, `${moment.id} ${language}`];
  const isSpeaking = player.playing?.key === voice;
  return (
    <article className="story">
      <div className="tabs" role="group" aria-label="Read in">
        {choices.map(([code, name]) => (
          <button key={code} aria-pressed={code === language} onClick={() => void read(code)}>
            {name}
          </button>
        ))}
      </div>
      {isSpeaking ? (
        <Spoken moment={moment} at={player.playing!.word} />
      ) : (
        <p lang={language}>{texts[language] ?? (error || "Translating…")}</p>
      )}
      <div className="buttons">
        <PlayButton id={voice} player={player} url={moment.typed ? null : source.recording(moment.clip_id)} moment={moment}>
          {`Hear ${teller}`}
        </PlayButton>
        {!isOriginal && texts[language] && (
          <PlayButton id={reader} player={player} url={source.readAloud(moment.id, language as Language)}>
            Read aloud
          </PlayButton>
        )}
      </div>
      {moment.typed && <p className="soft fine">Written by {teller}</p>}
      {!isOriginal && <p className="soft fine">Translated by Sarvam 105B.{source.readAloud(moment.id, language as Language) && " Read aloud by a computer voice."}</p>}
    </article>
  );
}

/** The words as they were really said, following the voice. */
export function Spoken({ moment, at }: { moment: Moment; at: number }) {
  return (
    <p lang={moment.language} className="spoken">
      {moment.words.map((w, i) => (
        <span key={i} className={[i === at && "now", w.person && "name"].filter(Boolean).join(" ")}>
          {w.w}{" "}
        </span>
      ))}
    </p>
  );
}

interface Props {
  person: Person;
  tree: Tree;
  relation: string | undefined;
  viewer: Person | undefined;
  source: StorySource;
  readIn: Language;
  onLight: (people: Set<string>) => void;
  onTree?: (tree: Tree) => void;
  onView: () => void;
  onClose: () => void;
}

export function PersonPanel({ person, tree, relation, viewer, source, readIn, onLight, onTree, onView, onClose }: Props) {
  const [moments, setMoments] = useState<Moment[]>();
  const [error, setError] = useState("");
  const player = usePlayer(onLight);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const close = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  // Asked again when the tree changes, because the new recording may be about this person.
  useEffect(() => {
    let left = false;
    source.moments(person.id).then(
      (m) => !left && setMoments(m),
      (e: Error) => !left && setError(e.message),
    );
    return () => void (left = true);
  }, [person.id, source, tree]);

  const nameOf = (id: string) => {
    const p = tree.people.find((x) => x.id === id);
    return p ? displayName(p) : "them";
  };
  const [native, latin] = [nativeName(person), displayName(person)];
  const years = person.birth_year || person.death_year ? `${person.birth_year ?? "?"} to ${person.death_year ?? (person.living === false ? "?" : "now")}` : "";
  const facts = [person.nicknames.length ? `Also called ${person.nicknames.join(", ")}` : "", person.place ?? "", years].filter(Boolean);
  const [stories, said] = [moments?.filter((m) => m.kind === "story"), moments?.filter((m) => m.kind === "said")];

  return (
    <aside className="panel" aria-label={latin}>
      <header>
        <svg className="emblem" aria-hidden="true" width="76" height="76" viewBox="-6 -6 112 112">
          <EmblemArt name={tree.emblems?.[person.id]} initial={initialOf(native)} />
        </svg>
        <div>
          <h2 ref={heading} tabIndex={-1}>
            {native}
            {native !== latin && <span className="soft"> {latin}</span>}
          </h2>
          {relation && viewer && (
            <p className="relation">
              {displayName(viewer)}: {relation}
            </p>
          )}
          {facts.length > 0 && <p className="soft">{facts.join(" · ")}</p>}
        </div>
        <button className="close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      <CheckPerson person={person} source={source} onTree={onTree} onRemoved={onClose} />
      {(error || player.error) && (
        <p className="error" role="alert">
          {error || player.error}
        </p>
      )}
      {!moments && !error && <p className="soft">Loading…</p>}
      {stories?.map((m) => <StoryCard key={m.id} moment={m} teller={nameOf(m.teller)} source={source} player={player} readIn={readIn} />)}
      {moments && stories?.length === 0 && <p className="soft">No stories about {latin} yet.</p>}
      {said && said.length > 0 && (
        <section>
          <h3>In the family&rsquo;s words</h3>
          {said.map((m) => (
            <div key={m.id} className="quote">
              {player.playing?.key === m.id ? <Spoken moment={m} at={player.playing.word} /> : <p lang={m.language}>{m.text}</p>}
              <PlayButton id={m.id} player={player} url={m.typed ? null : source.recording(m.clip_id)} moment={m}>
                {`Hear ${nameOf(m.teller)}`}
              </PlayButton>
              {m.typed && <p className="soft fine">Written by {nameOf(m.teller)}</p>}
            </div>
          ))}
        </section>
      )}
      {viewer?.id !== person.id && (
        <button className="button plain small" onClick={onView}>
          See the family as {latin}
        </button>
      )}
    </aside>
  );
}
