import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StartForm } from "@/components/start-form";
import { TRIAL } from "@/lib/trial";

export const metadata: Metadata = { title: "Talk to Vansh · Vansh" };

export default function Try() {
  if (!TRIAL.on) notFound();
  return (
    <main className="page narrow">
      <header className="top">
        <Link className="brand" href="/">
          वंश <b>Vansh</b>
        </Link>
      </header>
      <div className="leaf">
        <h1>Talk to Vansh yourself</h1>
        <p>
          Say who is in your family, and watch the tree draw itself. Vansh asks a question after each answer. A trial is
          about twelve answers.
        </p>
        <p className="soft">Your recordings open only with the link you are about to get. Made-up names work just as well.</p>
        <StartForm trial />
      </div>
    </main>
  );
}
