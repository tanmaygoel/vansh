import { applyChanges } from "./family/apply";
import type { Change } from "./family/changes";
import type { Tree } from "./family/types";
import type { RelationWord } from "./family/words";

/** The Kesari family is invented. No real person is described here. */
export const DEMO_ROOT = "demo-0";

const TOLD: [name: string, latin: string, word: RelationWord, of: string][] = [
  ["हरिनारायण", "Harinarayan", "dada", "root"],
  ["शांति", "Shanti", "dadi", "root"],
  ["कैलाश", "Kailash", "pita", "root"],
  ["पुष्पा", "Pushpa", "maa", "root"],
  ["रमेश", "Ramesh", "tau", "root"],
  ["कमला", "Kamla", "patni", "Ramesh"],
  ["किरण", "Kiran", "bua", "root"],
  ["विनोद", "Vinod", "mama", "root"],
  ["सुधा", "Sudha", "patni", "root"],
  ["अनिल", "Anil", "beta", "Ramesh"],
  ["नीला", "Neela", "chhoti_behen", "root"],
  ["तारा", "Tara", "beti", "root"],
];

export function demoTree(): Tree {
  const changes: Change[] = TOLD.flatMap(([name, latin, word, of]): Change[] => [
    { op: "add_person", temp_id: latin, name, name_latin: latin, evidence: name },
    { op: "add_relation", person: latin, word, of: of === "root" ? DEMO_ROOT : of, evidence: name },
  ]);
  let n = 1;
  const root: Tree["people"][number] = {
    id: DEMO_ROOT,
    names: { latin: "Mohan", native: "मोहन" },
    nicknames: [],
    gender: "m",
    living: true,
    place: null,
    birth_year: null,
    death_year: null,
    is_placeholder: false,
    confirmed: true,
    clip_id: null,
    evidence: null,
  };
  return applyChanges({ people: [root], links: [], orders: [] }, changes, [], {
    clipId: "demo",
    language: "hi-IN",
    words: [],
    newId: () => `demo-${n++}`,
  }).tree;
}
