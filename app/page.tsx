import Link from "next/link";
import { DemoFamily } from "@/components/demo-family";
import { DEMO_FAMILY, demoTree } from "@/lib/demo";
import { demoStories } from "@/lib/demo-voices";

export const dynamic = "force-static";

export default function Home() {
  return (
    <main className="page">
      <header className="top">
        <span className="brand">वंश Vansh</span>
        <Link href="/start">Start your family</Link>
      </header>
      <div className="intro">
        <h1>Your parents talk, and the family tree draws itself.</h1>
        <p>Vansh asks about the people they remember, keeps their voice, and works out who is whose tau, mama and bua.</p>
      </div>
      <section aria-labelledby="demo">
        <h2 id="demo">{DEMO_FAMILY}</h2>
        <p>Tap anyone to hear their story, and watch the tree as people are named.</p>
        <p className="prints">
          <Link href="/demo/book">See their printed book</Link>
          <Link href="/demo/poster">See the tree poster</Link>
        </p>
        <p className="soft">A demo. This family is invented, and the voices are made by a computer.</p>
      </section>
      <DemoFamily tree={demoTree()} stories={demoStories()} />
    </main>
  );
}
