import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_FAMILY } from "@/lib/demo";

export const metadata: Metadata = { title: "Watch the demo · Vansh" };

export default function Watch() {
  return (
    <main className="page watch">
      <header className="top">
        <Link className="brand" href="/">
          वंश <b>Vansh</b>
        </Link>
      </header>
      <h1>Your parents talk. The family tree draws itself.</h1>
      <video controls playsInline preload="metadata" poster="/vansh-demo.jpg" src="/vansh-demo.mp4" aria-label="Demo of Vansh, two minutes, with sound and English captions" />
      <p>Two minutes, with sound. {DEMO_FAMILY} is invented, and its voices are made by a computer.</p>
      <div className="buttons">
        <Link className="button light" href="/start">
          Start your family
        </Link>
        <Link className="button outline" href="/">
          See the demo family
        </Link>
      </div>
    </main>
  );
}
