import type { Plan, Question } from "@/lib/family/apply";
import type { ClipText } from "@/lib/family/moments";
import type { Person, Story, Tree, Word } from "@/lib/family/types";
import type { Language } from "@/lib/languages";

export interface Family {
  id: string;
  name: string;
  languages: Language[];
}

export interface Session {
  id: string;
  family_id: string;
  teller_person: string;
  language: Language;
}

export interface Clip {
  /** Made on the phone, so a piece sent twice is saved once. */
  id: string;
  family_id: string;
  session_id: string;
  storage_path: string;
  transcript: string;
  words: Word[];
  language: string;
  understood: boolean;
}

export interface AskedQuestion extends Question {
  id: string;
  asked_at: string | null;
}

export interface Store {
  createFamily(family: { name: string; language: Language; token_hash: string }, teller: Person): Promise<Family>;
  familyByToken(tokenHash: string): Promise<Family | null>;
  tree(familyId: string): Promise<Tree>;
  stories(familyId: string): Promise<Story[]>;
  story(familyId: string, id: string): Promise<(Story & { translations: Record<string, string> }) | null>;
  saveTranslation(familyId: string, storyId: string, language: Language, text: string): Promise<void>;
  /** The named recordings, with who was talking. */
  clipTexts(familyId: string, ids: string[]): Promise<ClipText[]>;
  createSession(s: { family_id: string; teller_person: string; language: Language }): Promise<Session>;
  session(familyId: string, id: string): Promise<Session | null>;
  clip(familyId: string, id: string): Promise<Clip | null>;
  /** Oldest first. */
  recentClips(sessionId: string, count: number): Promise<Clip[]>;
  saveClip(clip: Clip, audio: ArrayBuffer): Promise<void>;
  /** All or nothing. False when this clip was already recorded. */
  commit(clip: Clip, plan: Plan): Promise<boolean>;
  /** Oldest first. */
  questions(sessionId: string): Promise<AskedQuestion[]>;
  markAsked(session: Session, question: { id: string | null; text: string; about: string | null }): Promise<void>;
  audio(path: string): Promise<ArrayBuffer | null>;
  /** Keeps sound made by Bulbul, so that nothing is paid for twice. */
  saveAudio(path: string, sound: ArrayBuffer): Promise<void>;
}
