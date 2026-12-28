"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Moment } from "@/lib/family/moments";
import type { Line, Seat } from "@/lib/intro";
import { initialOf } from "./emblem";
import { Spoken, usePlayer } from "./person-panel";

/** One row, the middle of a circle in it, and the bar that joins brothers and sisters, in rem. */
const [ROW, MIDDLE, BAR] = [8, 2.1, 7.6];
/** A breath between two speakers, and how long a word stays when there is no sound, in milliseconds. */
const [BREATH, WORD] = [450, 380];
/** What is left free at the edge of a phone when the page moves by itself, in pixels. */
const EDGE = 12;

interface Props {
  lines: Line[];
  moments: Moment[];
  seats: Seat[];
  hasSound: boolean;
  /** The heading and the words under it. */
  children: React.ReactNode;
}

/** The opening of the home page: three questions, three answers, and a family that appears as it is named. */
export function Intro({ lines, moments, seats, hasSound, children }: Props) {
  /** The line being spoken. Undefined before the start and after the end, when the whole family is shown. */
  const [at, setAt] = useState<number>();
  const [isOver, setIsOver] = useState(false);
  /** How many lines have been heard far enough to know who they name. */
  const [heard, setHeard] = useState(0);
  /** The word being spoken when there is no sound to follow. */
  const [word, setWord] = useState(-1);
  const now = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leaf = useRef<HTMLDivElement>(null);
  const buttons = useRef<HTMLDivElement>(null);

  const onLight = useCallback((people: Set<string>) => people.size > 0 && setHeard(now.current + 1), []);
  const finish = useCallback(() => {
    clearTimeout(timer.current);
    setAt(undefined);
  }, []);
  const player = usePlayer(onLight, finish);
  useEffect(() => () => clearTimeout(timer.current), []);

  function say(i: number, isSilent: boolean) {
    const moment = moments[i];
    if (!moment) {
      setIsOver(true);
      return finish();
    }
    now.current = i;
    setAt(i);
    setWord(-1);
    const next = () => {
      setHeard(i + 1);
      timer.current = setTimeout(() => say(i + 1, isSilent), BREATH);
    };
    // Without sound the words are shown at the pace of speech, so the opening still tells its story.
    const showWord = (w: number) => {
      if (w === moment.words.length) return next();
      setWord(w);
      if (moment.words[w]!.person) setHeard(i + 1);
      timer.current = setTimeout(() => showWord(w + 1), WORD);
    };
    if (isSilent) showWord(0);
    else void player.play(moment.id, `/demo/${moment.id}.mp3`, moment, next, () => say(i, true));
  }
  function start() {
    clearTimeout(timer.current);
    setHeard(0);
    setIsOver(false);
    if (hasSound) for (const { id } of moments) void fetch(`/demo/${id}.mp3`).catch(() => {});
    say(0, !hasSound);
    // On a phone the leaf comes into view, but never so far that the button that stops the sound goes out of it.
    const [hidden, room] = [leaf.current!.getBoundingClientRect().bottom + EDGE - window.innerHeight, buttons.current!.getBoundingClientRect().top - EDGE];
    if (hidden > 0) window.scrollBy({ top: Math.min(hidden, room), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function stop() {
    player.stop();
    finish();
  }

  const isPlaying = at !== undefined;
  // At rest the first question is shown again with the whole family, so that the idea can be read without playing it.
  const turn = isPlaying ? at - (at % 2) : 0;
  const isHere = (s: Seat) => s.joins === null || !isPlaying || heard > s.joins;
  const newest = isPlaying ? seats.findLast((s) => s.joins !== null && heard > s.joins) : undefined;
  const isNew = (s: Seat) => s === newest && at! <= s.joins! + 1;
  const isAsked = (s: Seat) => isPlaying && s.joins === turn + 1 && !isHere(s);
  const [father, mother, , sister] = seats as [Seat, Seat, Seat, Seat];
  const drawn = (s: Seat) => (isNew(s) ? "new" : isHere(s) ? undefined : "empty");

  return (
    <div className="hero">
      <div className="intro">
        {children}
        <div className="buttons" ref={buttons}>
          <button className="button light" onClick={isPlaying ? stop : start}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 14 14">
              <path d={isPlaying ? "M1 1h12v12H1z" : "M2 1l11 6-11 6z"} fill="currentColor" />
            </svg>
            {isPlaying ? "Stop" : isOver ? "Play it again" : hasSound ? "Hear them talk" : "Watch them talk"}
          </button>
          <Link className="button outline" href="/start">
            Start your family
          </Link>
        </div>
      </div>
      <div className="leaf opening" ref={leaf}>
        <div className="branch" role="group" aria-label="Mohan’s family so far" style={{ height: `${2 * ROW}rem` }}>
          <svg viewBox={`0 0 2 ${2 * ROW}`} preserveAspectRatio="none" aria-hidden="true">
            <path className={drawn(sister)} d={`M1 ${BAR}H1.5V${ROW + MIDDLE}`} />
            <path className={drawn(mother)} d={`M1.5 ${MIDDLE}H1`} />
            <path className={drawn(father)} d={`M.5 ${MIDDLE}H1`} />
            <path className={drawn(father)} d={`M1 ${MIDDLE}V${BAR}H.5V${ROW + MIDDLE}`} />
          </svg>
          {seats.map((s, i) => (
            <p
              key={s.word}
              className={[isNew(s) && "new", isAsked(s) && "asked", !isHere(s) && "empty"].filter(Boolean).join(" ") || undefined}
              style={{ left: `${50 * (i % 2)}%`, top: `${ROW * Math.floor(i / 2)}rem`, width: "50%" }}
            >
              <span className="seal" lang="hi" aria-hidden="true">
                {isHere(s) ? initialOf(s.name) : "?"}
              </span>
              {isHere(s) && <b lang="hi">{s.name}</b>}
              <small>
                {isHere(s) && `${s.latin}${s.relation && ", "}`}
                <span lang="hi">{isHere(s) ? s.relation : s.wanted}</span>
              </small>
            </p>
          ))}
        </div>
        {/* All three exchanges share one place, so that the leaf never changes its height while they talk. */}
        <div className="exchanges">
          {[0, 2, 4].map((first) => (
            <div key={first} className={first === turn ? "exchange" : "exchange away"}>
              {[first, first + 1].map((i) => {
                const isSpeaking = at === i;
                return (
                  <div key={i} className={[lines[i]!.who, isSpeaking && "hearing", isPlaying && at < i && "away"].filter(Boolean).join(" ")}>
                    <p className="who-speaks">
                      {lines[i]!.who === "vansh" ? "Vansh asks" : "Mohan answers"}
                      {isSpeaking && (
                        <span className="wave" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                      )}
                    </p>
                    <Spoken moment={moments[i]!} at={isSpeaking ? (player.playing?.word ?? word) : -1} />
                    <p className="soft">{lines[i]!.english}</p>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <p className="soft fine">An invented family{hasSound && ", computer voices"}, shorter pauses.</p>
      </div>
    </div>
  );
}
