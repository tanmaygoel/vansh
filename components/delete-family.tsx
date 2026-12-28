"use client";

import { useState } from "react";
import { post } from "@/lib/post";

/** Three taps, each saying more, because an older relative may be holding the phone and nothing can be brought back. */
export function DeleteFamily({ token, name, onDeleted }: { token: string; name: string; onDeleted: () => void }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await post(`/api/f/${token}`, undefined, "DELETE");
      onDeleted();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <details className="delete" onToggle={() => setSure(false)}>
      <summary>Delete this family</summary>
      <div className="made">
        <p>
          This deletes the tree, the stories and every recording. This link, the links sent to relatives and the codes in a printed book
          stop working. Save the family book first if you want to keep a copy.
        </p>
        {sure ? (
          <>
            <p role="alert">
              <b>Delete {name} for good? Nobody can bring it back.</b>
            </p>
            <div className="buttons">
              <button className="button small" disabled={busy} onClick={() => void remove()}>
                {busy ? "Deleting…" : "Yes, delete everything"}
              </button>
              <button className="button plain small" disabled={busy} onClick={() => setSure(false)}>
                Keep it
              </button>
            </div>
          </>
        ) : (
          <button className="button plain small" onClick={() => setSure(true)}>
            Delete everything
          </button>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
