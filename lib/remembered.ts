export interface Remembered {
  token: string;
  name: string;
}

const KEY = "vansh-families";
const MOST = 3;

/** The families opened on this phone, newest first. Kept in the browser only, because the link is the only way back. */
export function remembered(): Remembered[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((f) => typeof f?.token === "string" && typeof f?.name === "string") : [];
  } catch {
    return [];
  }
}

function keep(families: Remembered[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(families.slice(0, MOST)));
  } catch {
    // A private window may refuse. The link still works.
  }
}

export const forget = (token: string) => keep(remembered().filter((f) => f.token !== token));
export const remember = (family: Remembered) => keep([family, ...remembered().filter((f) => f.token !== family.token)]);
