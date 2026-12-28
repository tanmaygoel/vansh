import Image from "next/image";
import Link from "next/link";
import { DemoFamily } from "@/components/demo-family";
import { EmblemArt } from "@/components/emblem";
import { DEMO_FAMILY, demoTree } from "@/lib/demo";
import { demoStories, demoTelling } from "@/lib/demo-voices";
import { relationsFrom } from "@/lib/family/relations";
import { TRIAL } from "@/lib/trial";
import book from "./book.webp";
import call from "./call.webp";

export const dynamic = "force-static";

/** What each person on the demo tree calls Kiran, worked out by the same rules as the tree. */
function callsKiran() {
  const tree = demoTree();
  const id = (latin: string) => tree.people.find((p) => p.names.latin === latin)!.id;
  return ["Mohan", "Pushpa", "Harinarayan", "Tara"].map((name) => ({ name, word: relationsFrom(tree, id(name), "hi-IN").get(id("Kiran"))! }));
}

export default function Home() {
  const tree = demoTree();
  const kiran = tree.people.find((p) => p.names.latin === "Kiran")!;
  return (
    <main className="page home">
      <header className="top">
        <span className="brand">
          वंश <b>Vansh</b>
        </span>
        <nav className="prints">
          <Link href="/demo/book">The book</Link>
          <a href="#how">How it works</a>
        </nav>
      </header>
      <div className="intro">
        <h1>Your parents talk, and the family tree draws itself.</h1>
        <p>Vansh asks about the people they remember, keeps the stories in their own voice, and prints it all as a book.</p>
      </div>
      <DemoFamily tree={tree} stories={demoStories()} {...demoTelling()}>
        {TRIAL.on && (
          <Link className="button outline" href="/try">
            Try it with your voice
          </Link>
        )}
      </DemoFamily>

      <section id="how" className="how" aria-labelledby="how-title">
        <h2 id="how-title">A reason to call, and something to keep</h2>
        <ol className="steps">
          <li>
            <h3>Your mother or father talks</h3>
            <p>Vansh asks one question at a time, aloud, in their language. No typing, and no forms about birth dates.</p>
            <blockquote lang="hi">
              बुआ किरण गाँव की पहली लड़की थीं जिन्होंने साइकिल चलाई।
              <footer lang="en">Kiran was the first girl in the village to ride a bicycle.</footer>
            </blockquote>
          </li>
          <li>
            <h3>Everyone else gets a call</h3>
            <p>Send a link on WhatsApp. It opens like an incoming call with a question only they can answer. They need no app or account.</p>
            <Image src={call} alt="A call screen on a phone, asking a relative a question in Hindi" sizes="16rem" />
          </li>
          <li>
            <h3>It becomes a book</h3>
            <p>Printed like the registers that priests in Haridwar keep for families. Scan a code beside a story to hear it in the voice that told it.</p>
            <Link href="/demo/book" aria-label={`Open the book of ${DEMO_FAMILY}`}>
              <Image src={book} alt="Pages of the printed book, with stories in blue ink and square codes" sizes="(min-width: 60rem) 24rem, 90vw" />
            </Link>
          </li>
        </ol>
      </section>

      <section className="leaf calls" aria-labelledby="calls">
        <div className="about">
          <h2 id="calls">One person, four names</h2>
          <p>
            Hindi has a word for every place in a family, and it changes with who is speaking. Vansh works it out from fixed rules, never
            from an AI&rsquo;s guess, in six languages.
          </p>
        </div>
        <div className="who">
          <svg className="emblem" aria-hidden="true" viewBox="-6 -6 112 112">
            <EmblemArt name={tree.emblems?.[kiran.id]} initial="कि" />
          </svg>
          <dl>
            {callsKiran().map(({ name, word }) => (
              <div key={name}>
                <dt>To {name}, Kiran is</dt>
                <dd>
                  <b lang="hi">{word.native}</b> <span className="soft">{word.latin}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="end" aria-labelledby="end">
        <h2 id="end">Call them while you can.</h2>
        <div className="buttons">
          {TRIAL.on && (
            <Link className="button light" href="/try">
              Try it with your voice
            </Link>
          )}
          <Link className="button outline" href="/start">
            I have a passcode
          </Link>
        </div>
        <p className="fine">
          Built with Sarvam: Saaras hears, Sarvam 105B understands, Prism tells two people apart, and Bulbul asks the next question. A real
          family opens only with its secret link.
        </p>
      </section>
    </main>
  );
}
