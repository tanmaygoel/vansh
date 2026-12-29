"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { forget, remembered, type Remembered } from "@/lib/remembered";

/** The way back for someone who did not save the link. */
export function RememberedFamilies() {
  const [families, setFamilies] = useState<Remembered[]>([]);
  useEffect(() => setFamilies(remembered()), []);
  if (!families.length) return null;
  return (
    <section className="leaf" aria-labelledby="opened">
      <h2 id="opened">Opened on this phone</h2>
      <ul className="opened">
        {families.map((f) => (
          <li key={f.token}>
            <Link className="button plain" href={`/f/${f.token}`}>
              {f.name}
            </Link>
            <button
              className="link"
              aria-label={`Hide ${f.name} from this list`}
              onClick={() => {
                forget(f.token);
                setFamilies(remembered());
              }}
            >
              Hide
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
