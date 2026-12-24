/** Each one is a page of its own, and the same name with /pdf/ in front is that page as a PDF. */
export const BOOK_DOWNLOADS = [
  { what: "book", name: "Download the book" },
  { what: "book-press", name: "For a print shop" },
];
export const POSTER_DOWNLOADS = [{ what: "poster", name: "Download the poster" }];

export const isBook = (what: string) => BOOK_DOWNLOADS.some((d) => d.what === what);
export const isPrint = (what: string) => isBook(what) || what === "poster";
