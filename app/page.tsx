import Image from "next/image";
import Link from "next/link";
import { DemoFamily } from "@/components/demo-family";
import { EmblemArt } from "@/components/emblem";
import { Intro } from "@/components/intro";
import { DEMO_FAMILY, demoTree } from "@/lib/demo";
import { demoStories, demoTelling, introWithVoices } from "@/lib/demo-voices";
import { MERGE_AT, NEW_AT } from "@/lib/family/match";
import { relationsFrom } from "@/lib/family/relations";
import { displayName } from "@/lib/family/types";
import { SENTENCE, sentenceSteps } from "@/lib/intro";
import book from "./book.webp";
import call from "./call.webp";

export const dynamic = "force-static";

const CODE = "https://github.com/tanmaygoel/vansh";
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** What each person on the demo tree calls Kiran, worked out by the same rules as the tree. */
function callsKiran() {
  const tree = demoTree();
  const id = (latin: string) => tree.people.find((p) => p.names.latin === latin)!.id;
  return ["Mohan", "Pushpa", "Harinarayan", "Tara"].map((name) => ({ name, word: relationsFrom(tree, id(name), "hi-IN").get(id("Kiran"))! }));
}

export default function Home() {
  const tree = demoTree();
  const kiran = tree.people.find((p) => p.names.latin === "Kiran")!;
  const { pairs, next, nextEnglish } = sentenceSteps();
  return (
    <main className="page home">
      <header className="top">
        <span className="brand">
          वंश <b>Vansh</b>
        </span>
        <nav className="prints">
          <a className="wide-only" href="#family">The tree</a>
          <a href="#book">The book</a>
          <a href="#sarvam">How it works</a>
        </nav>
      </header>

      <Intro {...introWithVoices()}>
        <h1>
          <span>Your parents talk. </span>
          <span>The family tree draws itself.</span>
        </h1>
        <p>
          Vansh asks one question at a time, aloud, in their language. They answer the way they would tell you. There is nothing to type.
        </p>
      </Intro>

      <section className="split" aria-labelledby="call">
        <div className="intro">
          <h2 id="call">Send a relative one question. It opens like a call.</h2>
          <p>
            Pick anyone on the tree, and Vansh suggests a question for them. Send the link on WhatsApp. They tap answer, hear the question and
            talk. No app, no account.
          </p>
          <blockquote lang="hi">
            किरण जी, आपकी साइकिल में घंटी किसने लगवाई थी?
            <footer lang="en">Kiran ji, who had the bell put on your bicycle?</footer>
          </blockquote>
          <p>What she says joins the same tree, in her own voice. When you call her on Sunday, you have something to talk about.</p>
        </div>
        <Image className="phone" src={call} alt="A call screen on a phone. The Kesari family is calling Kiran, with one question for her." sizes="18rem" />
      </section>

      <section className="whole" id="family" aria-labelledby="whole">
        <div className="intro">
          <h2 id="whole">Ten stories later, everyone is there.</h2>
          <p>Tap a person to hear what was said about them. Every name keeps the recording it came from.</p>
        </div>
        <DemoFamily tree={tree} stories={demoStories()} {...demoTelling()} />
      </section>

      <section className="split" id="book" aria-labelledby="book-title">
        <div className="intro">
          <h2 id="book-title">The family book nobody had time to write.</h2>
          <p>
            Vansh makes a book that is ready to print, laid out like the registers that priests in Haridwar keep for families. Scan the code
            beside a story, and hear it in the voice that told it.
          </p>
          <div className="buttons">
            <Link className="button outline" href="/demo/book">
              Open the book
            </Link>
          </div>
        </div>
        <Link href="/demo/book" className="cover-image" aria-label={`Open the book of ${DEMO_FAMILY}`}>
          <Image src={book} alt="A book bound in red cloth, beside a page with a story in blue ink and a square code" sizes="(min-width: 60rem) 32rem, 90vw" />
        </Link>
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

      <section className="leaf sentence" id="sarvam" aria-labelledby="sarvam-title">
        <div className="about">
          <h2 id="sarvam-title">What happens to one sentence</h2>
          <p>Neela, Mohan&rsquo;s sister, is talking. She uses a pet name that nobody has mentioned before.</p>
          <blockquote lang="hi">
            {SENTENCE.text}
            <footer lang="en">{SENTENCE.english}</footer>
          </blockquote>
        </div>
        <ol>
          <li>
            <h3>Saaras hears it</h3>
            <p>Sarvam&rsquo;s speech model writes down her words and marks when each one is spoken, so a person lights up on the tree when you play it back.</p>
          </li>
          <li>
            <h3>Sarvam 105B understands it</h3>
            <p>
              It finds a person, {SENTENCE.latin}, and a relation, tau. It has to quote the words it used, <q lang="hi">{SENTENCE.evidence}</q>, and
              code checks that she said them.
            </p>
          </li>
          <li>
            <h3>Prism compares</h3>
            <p>
              Sarvam Prism scores how likely it is that {SENTENCE.latin} is the {displayName(pairs[0]!.known)} already on the tree. At {percent(MERGE_AT)} or
              more, Vansh joins them as one person. At {percent(NEW_AT)} or less, they stay two. In between, Vansh asks Neela.
            </p>
          </li>
          <li>
            <h3>Rules place him</h3>
            <p>A tau is a father&rsquo;s elder brother. This step is plain code. No model ever decides who is related to whom.</p>
          </li>
          <li>
            <h3>Bulbul speaks the next question</h3>
            <p>
              Rules choose it, and Sarvam&rsquo;s voice model says it aloud.
              <br />
              <b lang="hi">{next.text}</b>
              <br />
              {nextEnglish}
            </p>
          </li>
        </ol>
      </section>

      <section className="end" aria-labelledby="end">
        <h2 id="end">Call them while you can.</h2>
        <div className="buttons">
          <Link className="button light" href="/start">
            Start your family
          </Link>
          <a className="button outline" href={CODE}>
            Read the code
          </a>
        </div>
        <p className="fine">No account is needed. A real family opens only with its secret link.</p>
      </section>
    </main>
  );
}
