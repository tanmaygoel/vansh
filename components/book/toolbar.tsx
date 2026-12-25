"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface Props {
  /** Where this family's pages live, such as /f/abc or /demo. */
  base: string;
  reader?: string;
  people?: { id: string; name: string }[];
  downloads: { what: string; name: string }[];
}

/** Making a PDF takes several seconds, so the wait is shown here and not in an empty tab. */
export function Toolbar({ base, reader, people, downloads }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function download(what: string) {
    setBusy(what);
    setError("");
    try {
      const res = await fetch(`${base}/pdf/${what}${reader && people ? `?as=${reader}` : ""}`);
      if (!res.ok) throw new Error();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await res.blob());
      link.download = `vansh-${what}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    } catch {
      setError("The PDF could not be made. Please try again.");
    }
    setBusy("");
  }

  return (
    <nav className="page narrow screen-only toolbar" aria-label="Print">
      <a href={base === "/demo" ? "/" : base}>Back to the tree</a>
      {people && (
        <label>
          Written for
          <select value={reader} onChange={(e) => router.replace(`?as=${e.target.value}`)}>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="buttons">
        {downloads.map(({ what, name }, i) => (
          <button key={what} className={i ? "button plain" : "button"} disabled={!!busy} onClick={() => void download(what)}>
            {busy === what ? "Making the PDF…" : name}
          </button>
        ))}
      </div>
      {downloads.length > 1 && (
        <p className="soft">
          To make it at home, print two pages on each A4 sheet, cut the sheets in half lengthways, punch the two marks at the top and tie the pages with string.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </nav>
  );
}
