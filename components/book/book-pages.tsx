import "./print.css";
import type { Book, Chapter } from "@/lib/book/book";
import { relationsFrom, type RelationLanguage } from "@/lib/family/relations";
import type { Tree } from "@/lib/family/types";
import { TreeView } from "../tree-view";
import { Qr } from "./qr";

/** A5. A print shop trims 3 mm off every side, so its pages are that much bigger. */
function pageRules(bleed: boolean): string {
  const b = bleed ? 3 : 0;
  return `:root { --bleed: ${b}mm; --page-w: ${148 + 2 * b}mm; --page-h: ${210 + 2 * b}mm; }
@page { size: ${148 + 2 * b}mm ${210 + 2 * b}mm; margin: ${16 + b}mm ${15 + b}mm ${18 + b}mm; @bottom-center { content: counter(page); font: 9pt Mukta; color: #6f5d49; } }
@page full { margin: 0; @bottom-center { content: none; } }`;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Heading({ chapter: c }: { chapter: Chapter }) {
  return (
    <header>
      <h2>{c.native}</h2>
      {c.latin !== c.native && <p className="latin">{c.latin}</p>}
      {c.relation && (
        <p className="relation">
          {c.relation.native} {c.relation.english && <span>{c.relation.english}</span>}
        </p>
      )}
      {c.facts.length > 0 && <p className="facts">{c.facts.join(" · ")}</p>}
    </header>
  );
}

/** Room to write by hand, for people whose own story has not been told. */
function Room({ name, lines }: { name: string; lines: number }) {
  return (
    <div>
      <p className="also">What do you remember about {name}? Write it here.</p>
      <ul className="lines" aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => (
          <li key={i} />
        ))}
      </ul>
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
  const labels = new Map([...relationsFrom(tree, reader, language)].map(([id, r]) => [id, { text: r.native }]));
  const people = book.chapters.length + book.untold.length;
  return (
    <div className="book">
      <style>{pageRules(bleed)}</style>
      <section className="cover">
        <p className="mark">वंश</p>
        <h1>{book.family}</h1>
        {book.tellers.length > 0 && <p>as told by {new Intl.ListFormat("en-GB").format(book.tellers)}</p>}
      </section>

      <section className="note">
        <p>
          {book.tellers.length > 0 ? "These stories were spoken, not written." : "Nobody has told a story yet."} Point a phone camera at the square beside
          any story and you will hear it in the voice of the person who told it.
        </p>
        <p>
          Relation words are written from where {book.reader} stands in the family.
          {book.untold.length > 0 && " At the end there is room for the people whose stories are still to be told."}
        </p>
        {invented && <p className="soft">This is a demo. The family is invented, and the voices are made by a computer.</p>}
      </section>

      <section className="tree-page">
        <div>
          <h2>
            {count(people, "person", "people")}, {count(book.chapters.reduce((n, c) => n + c.tellings.length, 0), "story", "stories")}
          </h2>
          <TreeView tree={tree} rootId={reader} labels={labels} viewerId={reader} />
        </div>
      </section>

      {book.chapters.map((c) => (
        <section key={c.person.id} className="chapter">
          <Heading chapter={c} />
          {c.tellings.map((t) => (
            <article key={t.id} className="telling">
              <p className="told" lang={t.texts[0]!.language}>
                {t.texts[0]!.text}
              </p>
              {t.texts[1] && (
                <p className="other" lang={t.texts[1].language}>
                  {t.texts[1].text}
                </p>
              )}
              <footer>
                <Qr url={t.listen} label={`Hear ${t.teller} tell this story`} />
                <p>
                  Hear {t.teller}
                  <br />
                  tell this story
                </p>
              </footer>
            </article>
          ))}
          {c.alsoIn.length > 0 && <p className="also">Also in the story of {new Intl.ListFormat("en-GB").format(c.alsoIn)}.</p>}
          {c.tellings.length === 0 && <Room name={c.latin} lines={11} />}
        </section>
      ))}

      {book.untold.map((c) => (
        <section key={c.person.id} className="chapter untold">
          <Heading chapter={c} />
          <Room name={c.latin} lines={12} />
        </section>
      ))}

      <section className="cover back">
        <p className="mark">वंश</p>
        <p>Made with Vansh from the family&rsquo;s own voices.</p>
      </section>
    </div>
  );
}
