// Search never leaves a person with an empty page while there are works.
import { cards } from "./cards.js";

/** The longest words first, at most three, each only once. */
export function longestWords(q, most = 3) {
  const words = [...new Set(String(q).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3))];
  return words.sort((a, b) => b.length - a.length).slice(0, most);
}

/** list({sort, q}) -> {items, next}. Gives {how: "exact" | "close" | "popular" | "none", items, next, word} */
export async function search(list, q) {
  const exact = await list({ sort: "new", q });
  if (cards(exact.items).length) return { how: "exact", items: cards(exact.items), next: exact.next || null, word: q };
  for (const word of longestWords(q)) {
    if (word === q.toLowerCase()) continue;
    const got = await list({ sort: "new", q: word });
    if (cards(got.items).length) return { how: "close", items: cards(got.items), next: got.next || null, word };
  }
  for (const sort of ["trending", "new"]) {
    const got = await list({ sort, q: "" });
    if (cards(got.items).length) return { how: "popular", items: cards(got.items).slice(0, 24), next: null, word: "" };
  }
  return { how: "none", items: [], next: null, word: "" };
}
export const SEARCH_HEAD = { close: "Nothing matches exactly. These are the closest", popular: "Nothing matches exactly. These are popular now" };
