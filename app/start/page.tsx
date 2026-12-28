import type { Metadata } from "next";
import Link from "next/link";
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
          Say who is in your family, and watch the tree draw itself. Vansh asks a question after each answer. It can be you talking, or
          your mother or father beside you.
        </p>
        <p className="soft">
          There is no account. You will get a private link, and it is the only way back to your family, so save it. Made-up names work just
          as well.
        </p>
        <StartForm />
      </div>
    </main>
  );
}
