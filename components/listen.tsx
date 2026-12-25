"use client";

import { useMemo } from "react";
import Link from "next/link";
import type { Heard } from "@/lib/book/listen";
import { displayName, nativeName } from "@/lib/family/types";
import { StoryCard, usePlayer, type StorySource } from "./person-panel";

const ignore = () => {};

/** Opened from the printed book: one story, in the voice that told it. */
export function Listen({ heard: { person, teller, moment, texts, sound, isDemo, family } }: { heard: Heard }) {
  const player = usePlayer(ignore);
  const source = useMemo<StorySource>(
    () => ({
      moments: async () => [moment],
      recording: () => sound || null,
      text: async (_, language) => {
        if (!texts[language]) throw new Error("This story has not been translated yet.");
        return texts[language];
      },
      readAloud: () => null,
    }),
    [moment, sound, texts],
  );
  const [native, latin] = [nativeName(person), displayName(person)];
  return (
    <main className="page narrow listen">
      <header className="top">
        <span className="brand">
          वंश <b>Vansh</b>
        </span>
      </header>
      <div className="leaf">
        <h1>
          {native}
          {native !== latin && <span className="soft"> {latin}</span>}
        </h1>
        {player.error && (
          <p className="error" role="alert">
            {player.error}
          </p>
        )}
        <StoryCard moment={moment} teller={teller} source={source} player={player} readIn={moment.language === "en-IN" ? "en-IN" : "hi-IN"} />
        {isDemo && (
          <p>
            <Link href="/">See {family}</Link>
          </p>
        )}
      </div>
    </main>
  );
}
