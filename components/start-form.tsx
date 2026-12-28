"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LANGUAGES } from "@/lib/languages";
import { post } from "@/lib/post";

export function StartForm({ trial = false }: { trial?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function start(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (trial) fields.family = `${fields.teller}'s family`;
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
      {!trial && (
        <label>
          Family name
          <input name="family" required maxLength={80} autoComplete="off" />
        </label>
      )}
      <label>
        {trial ? "Your name" : "Who will talk first?"}
        <input name="teller" required maxLength={trial ? 60 : 80} autoComplete="off" />
      </label>
      <label>
        {trial ? "You are a" : "They are a"}
        <select name="gender" required defaultValue="">
          <option value="" disabled>
            Choose
          </option>
          <option value="m">Man</option>
          <option value="f">Woman</option>
        </select>
      </label>
      <label>
        {trial ? "Language you will speak" : "Language they will speak"}
        <select name="language" defaultValue="hi-IN">
          {Object.entries(LANGUAGES).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {!trial && (
        <label>
          Passcode
          <input name="passcode" type="password" autoComplete="off" />
        </label>
      )}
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
