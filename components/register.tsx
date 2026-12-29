import { registerOf } from "@/lib/family/register";
import { displayName, nativeName, type Person, type Tree } from "@/lib/family/types";
import { Tick } from "./check-person";
import type { Label } from "./tree-view";

const HEADINGS = {
  hindi: { "-3": "परदादा-परदादी, परनाना-परनानी", "-2": "दादा-दादी, नाना-नानी", "-1": "माता-पिता की पीढ़ी", "0": "आपकी पीढ़ी", "1": "बच्चों की पीढ़ी", "2": "नाती-पोते" },
  english: { "-3": "Great-grandparents", "-2": "Grandparents", "-1": "Parents’ generation", "0": "Your generation", "1": "Children’s generation", "2": "Grandchildren" },
} as Record<string, Record<string, string>>;

interface Props {
  tree: Tree;
  rootId: string | undefined;
  viewerId: string | undefined;
  fresh?: Set<string>;
  labels?: Map<string, Label>;
  openId?: string;
  onOpen?: (id: string) => void;
  latin: boolean;
}

/** The family as a page of the ledger: two columns of names under each generation. */
export function Register({ tree, rootId, viewerId, fresh, labels, openId, onOpen, latin }: Props) {
  const { generations, waiting } = registerOf(tree, rootId, viewerId);
  const nameOf = latin ? displayName : nativeName;
  const t = latin ? { missing: "no name yet", you: "You", unplaced: "Not placed yet" } : { missing: "नाम बाकी है", you: "आप", unplaced: "जगह बाकी है" };
  const row = (p: Person) => {
    const inside = (
      <>
        <b>{p.is_placeholder ? t.missing : nameOf(p)}</b>
        <span>
          {p.id === viewerId ? t.you : labels?.get(p.id)?.text}
          {p.confirmed && !p.is_placeholder && <Tick />}
        </span>
      </>
    );
    const kind = [p.is_placeholder && "empty", fresh?.has(p.id) && "fresh", p.id === viewerId && "viewer", p.id === openId && "open"].filter(Boolean).join(" ");
    return (
      <li key={p.id} data-id={p.id} className={kind || undefined}>
        {onOpen && !p.is_placeholder ? (
          <button type="button" onClick={() => onOpen(p.id)}>
            {inside}
          </button>
        ) : (
          <div>{inside}</div>
        )}
      </li>
    );
  };
  return (
    <div className="register" role="region" aria-label="Family list">
      {generations.map(({ generation, people }) => (
        <section key={generation}>
          <h3>{HEADINGS[latin ? "english" : "hindi"]![generation] ?? "…"}</h3>
          <ul>{people.map(row)}</ul>
        </section>
      ))}
      {waiting.length > 0 && (
        <section>
          <h3>{t.unplaced}</h3>
          <ul>{waiting.map(row)}</ul>
        </section>
      )}
    </div>
  );
}
