"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LANGUAGES } from "@/lib/languages";
import { post } from "@/lib/post";

export function StartForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function start(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      const { token } = await post<{ token: string }>("/api/families", fields);
      router.push(`/f/${token}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={start}>
      <label>
        Who will talk first?
        <input name="teller" required maxLength={60} autoComplete="off" />
      </label>
      <fieldset className="gender">
        <legend>They are a</legend>
        <div className="picks two">
          <label>
            <input type="radio" name="gender" value="f" required />
            <b>Woman</b>
          </label>
          <label>
            <input type="radio" name="gender" value="m" required />
            <b>Man</b>
          </label>
        </div>
      </fieldset>
      <label>
        Language they will speak
        <select name="language" defaultValue="hi-IN">
          {Object.entries(LANGUAGES).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Family name, if you like
        <input name="family" maxLength={80} autoComplete="off" />
      </label>
      <button className="button" disabled={busy}>
        {busy ? "Starting…" : "Start"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
