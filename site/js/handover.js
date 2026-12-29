// A note for 3D Studio, left in this browser tab before going there: what to open and what to do with it.
// 3D Studio uses it once, only for the work named in its address, and never starts or pays anything by itself.
export const NOTE = "syok.communityJob";
export const MAX_WORDS = 300;
export const tidy = (words) => String(words || "").replace(/\s+/g, " ").trim().slice(0, MAX_WORDS);

export function noteFor(what, id, words, now = Date.now()) {
  return JSON.stringify(what === "fix" ? { do: "fix", id, at: now } : { do: "remix", id, say: tidy(words), at: now });
}
/** Without storage 3D Studio still opens the work itself; only the filled-in sentence is missing then. */
export function leave(what, id, words) {
  try { sessionStorage.setItem(NOTE, noteFor(what, id, words)); } catch { /* the plain link still works */ }
}
/** "Join the theme": 3D Studio asks the server which theme it is, so nothing but the wish is left here. */
export function leaveTheme() {
  try { sessionStorage.setItem(NOTE, JSON.stringify({ do: "theme", at: Date.now() })); } catch { /* 3D Studio opens without it */ }
}
const draftKey = (id) => "syok.communityWords:" + id;
/** The sentence is kept while the person signs in. */
export const keepWords = (id, words) => { try { sessionStorage.setItem(draftKey(id), tidy(words)); } catch { /* ok */ } };
export function takeWords(id) {
  try { const w = tidy(sessionStorage.getItem(draftKey(id))); sessionStorage.removeItem(draftKey(id)); return w; } catch { return ""; }
}
