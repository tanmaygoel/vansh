import "@fontsource/kalam/devanagari-400.css";
import "@fontsource/kalam/devanagari-700.css";
import "@fontsource/kalam/latin-400.css";
import "@fontsource/kalam/latin-700.css";
import "./print.css";
import type { Book, Chapter } from "@/lib/book/book";
import { samvat } from "@/lib/book/dates";
import { descent, type Line } from "@/lib/book/descent";
import { relationsFrom, type RelationLanguage } from "@/lib/family/relations";
import { nativeName, type Tree } from "@/lib/family/types";
import { EmblemArt } from "../emblem";
import { Stitches } from "./binding";
import { Qr } from "./qr";

/** Half an A4 sheet cut lengthways, tied at the top like a bahi. A print shop trims 3 mm off every side, so its pages are that much bigger. */
function pageRules(bleed: boolean, hindi: boolean): string {
  const b = bleed ? 3 : 0;
  const hole = "%3Ccircle cx='X' cy='4' r='2' fill='none' stroke='%231f2f66' stroke-width='.3' stroke-dasharray='.8 .6'/%3E";
  const holes = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='50mm' height='8mm' viewBox='0 0 50 8'%3E${hole.replace("X", "3")}${hole.replace("X", "47")}%3C/svg%3E")`;
  return `:root { --bleed: ${b}mm; --page-w: ${105 + 2 * b}mm; --page-h: ${297 + 2 * b}mm; }
@page { size: ${105 + 2 * b}mm ${297 + 2 * b}mm; margin: ${26 + b}mm ${11 + b}mm ${17 + b}mm; background: #f3e4bd;
  @top-center { content: ${holes}; vertical-align: middle; }
  @bottom-center { content: "${hindi ? "पन्ना " : ""}" counter(page${hindi ? ", devanagari" : ""}); font: 700 11pt Kalam; color: #1f2f66; } }
@page full { margin: 0; background: #a3231b; @top-center { content: none; } @bottom-center { content: none; } }`;
}

const list = new Intl.ListFormat("en-GB");

/** The words the book itself uses. A family whose language is not here yet reads them in English. */
const WORDS = {
  "hi-IN": { family: "परिवार", hear: (n: string) => `${n} की आवाज़ में सुनिए`, wrote: (n: string) => `${n} के शब्दों में`, signatures: "हस्ताक्षर", right: "हमने यह बही पढ़ी और सही पाई।", thumb: "अँगूठा", later: "आगे की बात", volume: "बही पहली", samvat: "संवत" },
  en: { family: "The family", hear: (n: string) => `Hear ${n} tell this`, wrote: (n: string) => `Written by ${n}`, signatures: "Signatures", right: "", thumb: "Thumb", later: "Written later", volume: "First book", samvat: "Samvat" },
};

function Heading({ chapter: c }: { chapter: Chapter }) {
  return (
    <header>
      <h2>
        {c.native}
        {c.relation && <em>{c.relation.native}</em>}
      </h2>
      <p>{[c.latin !== c.native ? c.latin : "", c.relation?.english ?? "", ...c.facts].filter(Boolean).join(" · ")}</p>
    </header>
  );
}

const Lines = ({ count }: { count: number }) => (
  <ul className="lines" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <li key={i} />
    ))}
  </ul>
);

/** Room to write by hand, for people whose own story has not been told. */
function Room({ name, lines }: { name: string; lines: number }) {
  return (
    <div>
      <p className="also">What do you remember about {name}? Write it here.</p>
      <Lines count={lines} />
    </div>
  );
}

interface Props {
  book: Book;
  tree: Tree;
  reader: string;
  language: RelationLanguage;
  bleed: boolean;
  invented?: boolean;
}

export function BookPages({ book, tree, reader, language, bleed, invented = false }: Props) {
  const hindi = language === "hi-IN";
  const t = hindi ? WORDS["hi-IN"] : WORDS.en;
  const relations = relationsFrom(tree, reader, language);
  const people = new Map(tree.people.map((p) => [p.id, p]));
  const signers = [...book.chapters, ...book.untold].filter((c) => c.person.living !== false && !c.person.death_year);
  const today = new Date();
  const year = samvat(today);
  const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(today);

  const write = (line: Line) => (
    <li key={line.people[0]}>
      {line.people.map((id) => {
        const p = people.get(id)!;
        return (
          <p key={id}>
            {p.is_placeholder ? <span className="blank" aria-label="Not named yet" /> : nativeName(p)} <em>{relations.get(id)?.native}</em>
          </p>
        );
      })}
      {line.children.length > 0 && <ul>{line.children.map(write)}</ul>}
    </li>
  );

  return (
    <div className="book">
      <style>{pageRules(bleed, hindi)}</style>
      <section className="cover">
        <Stitches />
        <div className="label">
          <p className="mark">वंश</p>
          <h1>{book.family}</h1>
          <p>
            {t.volume} · {t.samvat} {year}
          </p>
        </div>
      </section>

      <section className="note">
        <p>
          {book.tellers.length > 0 ? `These stories were spoken by ${list.format(book.tellers)}, not written.` : "Nobody has told a story yet."} Point a phone
          camera at the square below any story and you will hear it in the voice of the person who told it.
        </p>
        <p>
          Relation words are written from where {book.reader} stands in the family. At the end there is room to sign, and room for what is still to be told.
        </p>
        {invented && <p className="soft">This is a demo. The family is invented, and the voices are made by a computer.</p>}
        <p className="dated">
          {date}
          <br />
          {t.samvat} {year}
        </p>
      </section>

      <section className="descent">
        <header>
          <h2>{t.family}</h2>
        </header>
        {descent(tree, reader).map((line) => (
          <ul key={line.people[0]}>{write(line)}</ul>
        ))}
      </section>

      {book.chapters.map((c) => (
        <section key={c.person.id} className="chapter">
          <Heading chapter={c} />
          {tree.emblems?.[c.person.id] && c.tellings.length > 0 && (
            <svg className="drawing" viewBox="0 0 100 100" aria-hidden="true">
              <EmblemArt name={tree.emblems[c.person.id]} initial="" />
            </svg>
          )}
          {c.tellings.map((s) => (
            <article key={s.id} className="telling">
              <p className="told" lang={s.texts[0]!.language}>
                {s.texts[0]!.text}
              </p>
              {s.texts[1] && (
                <p className="other" lang={s.texts[1].language}>
                  {s.texts[1].text}
                </p>
              )}
              <footer>
                {s.listen ? (
                  <>
                    <Qr url={s.listen} label={`Hear ${s.teller} tell this story`} />
                    <p>{t.hear(hindi ? s.tellerNative : s.teller)}</p>
                  </>
                ) : (
                  <p>{t.wrote(hindi ? s.tellerNative : s.teller)}</p>
                )}
              </footer>
            </article>
          ))}
          {c.alsoIn.length > 0 && <p className="also">Also in the story of {list.format(c.alsoIn)}.</p>}
          {c.tellings.length === 0 && <Room name={c.latin} lines={14} />}
        </section>
      ))}

      {book.untold.map((c) => (
        <section key={c.person.id} className="chapter untold">
          <Heading chapter={c} />
          <Room name={c.latin} lines={7} />
        </section>
      ))}

      <section className="signatures">
        <header>
          <h2>{t.signatures}</h2>
          <p>
            {t.right} We have read this book and it is right.
          </p>
        </header>
        <ul>
          {signers.map((c) => (
            <li key={c.person.id}>
              <span>{c.native}</span>
              <i>{t.thumb}</i>
            </li>
          ))}
        </ul>
      </section>

      <section className="later">
        <header>
          <h2>{t.later}</h2>
          <p>For the next person who remembers something. Sign it and write the date.</p>
        </header>
        <Lines count={17} />
      </section>

      <section className="cover back">
        <Stitches />
        <p>Made with Vansh from the family&rsquo;s own voices.</p>
      </section>
    </div>
  );
}
