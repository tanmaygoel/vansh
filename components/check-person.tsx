"use client";

import { useState } from "react";
import { displayName, type Person, type Tree } from "@/lib/family/types";
import type { StorySource } from "./person-panel";

export const Tick = () => (
  <svg aria-hidden="true" width="16" height="14" viewBox="0 0 16 14">
    <path d="M2 7l4 4 8-9" />
  </svg>
);

const year = (v: FormDataEntryValue | null) => (v ? Number(v) : null);

/** What the AI heard stays marked as that until a relative says it is right, or puts it right. */
export function CheckPerson({ person: p, source, onTree, onRemoved }: { person: Person; source: StorySource; onTree?: (tree: Tree) => void; onRemoved: () => void }) {
  const [mode, setMode] = useState<"look" | "edit" | "remove">("look");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { save, remove } = source;
  const canEdit = save && remove && onTree;

  async function run(work: () => Promise<Tree>, after: () => void) {
    setBusy(true);
    setError("");
    try {
      onTree?.(await work());
      after();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  const asIs = { native: p.names.native ?? "", latin: p.names.latin ?? "", place: p.place ?? "", birth_year: p.birth_year, death_year: p.death_year };
  const done = () => setMode("look");

  return (
    <div className="check-person">
      <p className="checked soft">{p.confirmed ? <><Tick /> Checked by the family</> : "Heard by the AI. Nobody has checked it yet."}</p>
      {canEdit && mode === "look" && (
        <div className="buttons">
          {!p.confirmed && (
            <button className="button small" disabled={busy} onClick={() => void run(() => save(p.id, asIs), done)}>
              Yes, this is right
            </button>
          )}
          <button className="button plain small" disabled={busy} onClick={() => setMode("edit")}>
            Correct it
          </button>
        </div>
      )}
      {canEdit && mode === "edit" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const facts = { native: f.get("native"), latin: f.get("latin"), place: f.get("place"), birth_year: year(f.get("birth_year")), death_year: year(f.get("death_year")) };
            void run(() => save(p.id, facts), done);
          }}
        >
          <label>
            Name in Hindi or their own script
            <input name="native" defaultValue={asIs.native} maxLength={80} autoComplete="off" />
          </label>
          <label>
            Name in English letters
            <input name="latin" defaultValue={asIs.latin} maxLength={80} autoComplete="off" />
          </label>
          <label>
            Place
            <input name="place" defaultValue={asIs.place} maxLength={80} autoComplete="off" />
          </label>
          <div className="pair">
            <label>
              Born in
              <input name="birth_year" inputMode="numeric" pattern="[0-9]{4}" placeholder="1948" defaultValue={asIs.birth_year ?? ""} />
            </label>
            <label>
              Died in
              <input name="death_year" inputMode="numeric" pattern="[0-9]{4}" defaultValue={asIs.death_year ?? ""} />
            </label>
          </div>
          <div className="buttons">
            <button className="button small" disabled={busy}>
              Save
            </button>
            <button type="button" className="button plain small" onClick={done}>
              Cancel
            </button>
            <button type="button" className="button plain small" onClick={() => setMode("remove")}>
              Remove from the tree
            </button>
          </div>
        </form>
      )}
      {canEdit && mode === "remove" && (
        <>
          <p>Remove {displayName(p)}? Their name and details are deleted from the tree. The recordings are kept.</p>
          <div className="buttons">
            <button className="button small" disabled={busy} onClick={() => void run(() => remove(p.id), onRemoved)}>
              Remove {displayName(p)}
            </button>
            <button className="button plain small" onClick={done}>
              Keep
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
