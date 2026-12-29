import type { Expects } from "@/lib/family/agenda";
import type { Plan, Question } from "@/lib/family/apply";
import type { Change } from "@/lib/family/changes";
import type { ClipText } from "@/lib/family/moments";
import type { Person, Story, Tree, Word } from "@/lib/family/types";
import type { Language } from "@/lib/languages";
import type { Limits, Reached } from "@/lib/limits";

export interface Family {
  id: string;
  name: string;
  languages: Language[];
}

export interface NewFamily {
  name: string;
  language: Language;
  token_hash: string;
}

export interface Session {
  id: string;
  family_id: string;
  teller_person: string;
  language: Language;
}

export type Facts = Pick<Person, "names" | "place" | "birth_year" | "death_year">;

export type SessionKind = "conversation" | "link_answer" | "upload";

export interface Invite {
  id: string;
  family_id: string;
  /** Who the question is for. */
  person: string;
  question: string;
  opened_at: string | null;
  answered: boolean;
}

export interface Clip {
  /** Made on the phone, so a piece sent twice is saved once. */
  id: string;
  family_id: string;
  session_id: string;
  /** Null when the answer was typed. */
  storage_path: string | null;
  transcript: string;
  words: Word[];
  language: string;
  understood: boolean;
}

export interface AskedQuestion extends Question {
  id: string;
  /** What it is for. Null for one that came from something unclear. */
  key: string | null;
  expects: Expects | null;
  asked_at: string | null;
}

export interface Store {
  /** Null when this visitor has already started as many families today as one may. */
  createFamily(family: NewFamily, teller: Person, visitor: string, limits: Limits): Promise<Family | null>;
  /** Counts one call to Sarvam, or says which of the day's limits is reached. */
  spend(familyId: string, limits: Limits): Promise<Reached | null>;
  /** Gives one call back, because Sarvam did not answer it. */
  unspend(familyId: string): Promise<void>;
  /** Opens with the family link, or with a link made for one relative. */
  familyByToken(tokenHash: string): Promise<Family | null>;
  /** Deletes everything the family has, recordings first. If that fails, the family is still there to delete again. */
  deleteFamily(familyId: string): Promise<void>;
  tree(familyId: string): Promise<Tree>;
  /** Saves what a relative checked or corrected, and marks the person as confirmed. */
  confirmPerson(familyId: string, id: string, facts: Facts): Promise<boolean>;
  /** Takes a person off the tree. With `keepPlace`, an unnamed box stays where they were. Recordings are kept. */
  removePerson(familyId: string, id: string, keepPlace: boolean): Promise<void>;
  /** True when the person has recorded something here, or was given a link. */
  hasSpoken(familyId: string, id: string): Promise<boolean>;
  stories(familyId: string): Promise<Story[]>;
  story(familyId: string, id: string): Promise<(Story & { translations: Record<string, string> }) | null>;
  saveTranslation(familyId: string, storyId: string, language: Language, text: string): Promise<void>;
  /** The code printed for each story. It opens that story alone. */
  listenCodes(familyId: string): Promise<Map<string, string>>;
  storyByCode(code: string): Promise<{ family_id: string; id: string } | null>;
  /** The named recordings, with who was talking. */
  clipTexts(familyId: string, ids: string[]): Promise<ClipText[]>;
  /** With an invite, its question is the first one asked. */
  createSession(s: { family_id: string; teller_person: string; language: Language; kind?: SessionKind; invite?: Invite }): Promise<Session>;
  createInvite(i: { id: string; family_id: string; token_hash: string; person: string; question: string }): Promise<void>;
  inviteByToken(tokenHash: string): Promise<Invite | null>;
  openInvite(id: string): Promise<void>;
  /** Newest first. */
  invites(familyId: string): Promise<Invite[]>;
  session(familyId: string, id: string): Promise<Session | null>;
  clip(familyId: string, id: string): Promise<Clip | null>;
  /** Oldest first. */
  recentClips(sessionId: string, count: number): Promise<Clip[]>;
  /** The sound is null when the answer was typed. */
  saveClip(clip: Clip, audio: ArrayBuffer | null): Promise<void>;
  /** Deletes the parts of an answer that are now in one longer recording. One that taught the tree something always stays. */
  dropParts(sessionId: string, ids: string[]): Promise<void>;
  /** All or nothing. False when this clip was already recorded. */
  commit(clip: Clip, plan: Plan): Promise<boolean>;
  /** Oldest first. */
  questions(sessionId: string): Promise<AskedQuestion[]>;
  /** Returns the id of the question. */
  markAsked(session: Session, question: { id: string | null; text: string; about: string | null; key: string | null; expects: Expects | null }): Promise<string>;
  /** Gives a yes its meaning back, after something that did not answer the question. */
  keepYes(sessionId: string, questionId: string, change: Change): Promise<void>;
  /** Renames the key of a question that got no answer, so that it comes round once more. */
  postpone(sessionId: string, questionId: string): Promise<void>;
  /** Takes back a question that something more urgent has interrupted. It is asked again next. */
  reopen(sessionId: string, questionId: string): Promise<void>;
  /** What this family has been asked already. A question left on the screen when a conversation stopped can be asked again. */
  askedKeys(familyId: string, sessionId: string): Promise<Set<string>>;
  audio(path: string): Promise<ArrayBuffer | null>;
  /** Keeps sound made by Bulbul, so that nothing is paid for twice. */
  saveAudio(path: string, sound: ArrayBuffer): Promise<void>;
  dropAudio(path: string): Promise<void>;
}
