import type { Metadata } from "next";
import Link from "next/link";
import { RememberedFamilies } from "@/components/remembered-families";
import { StartForm } from "@/components/start-form";

export const metadata: Metadata = { title: "Start your family · Vansh" };

export default function Start() {
  return (
    <main className="page narrow">
      <header className="top">
        <Link className="brand" href="/">
          वंश <b>Vansh</b>
        </Link>
      </header>
      <div className="leaf">
        <h1>Start your family</h1>
        <p>
          Vansh asks, you answer aloud, and the tree draws itself. It can be you talking, or your mother or father beside you.
        </p>
        <p className="soft">
          No account needed. Made-up names work just as well.
        </p>
        <StartForm />
      </div>
      <RememberedFamilies />
    </main>
  );
}
