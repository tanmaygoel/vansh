"use client";

import { useState } from "react";

/** There is no account, so the link is the only way back to the family. */
export function SaveLink({ token, name }: { token: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const link = () => `${location.origin}/f/${token}`;

  async function copy() {
    setError("");
    try {
      await navigator.clipboard.writeText(link());
      setCopied(true);
    } catch {
      setError("This browser did not allow copying. Copy the address at the top of the page instead.");
    }
  }

  return (
    <div className="save">
      <p>
        <b>Save your family’s link.</b> There is no account, so this link is the way back. Anyone who has it can open the family.
      </p>
      <div className="buttons">
        <button
          className="button plain small"
          onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${name}: ${link()}`)}`, "_blank", "noopener,noreferrer")}
        >
          Send it to yourself on WhatsApp
        </button>
        <button className="button plain small" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
