import Link from "next/link";
import { FamilyTree } from "@/components/family-tree";
import { DEMO_ROOT, demoTree } from "@/lib/demo";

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
        <h2 id="demo">The Kesari family</h2>
        <p className="soft">A demo. This family is invented.</p>
      </section>
      <FamilyTree tree={demoTree()} rootId={DEMO_ROOT} startIn="hindi" />
    </main>
  );
}
