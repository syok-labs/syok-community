// The rules of the review window. No page or network code here, so they can be tested in Node.
export const QUESTIONS = [["shape", "Shape"], ["safe", "Safe"], ["clean", "No brands or known characters"], ["good", "Good enough"]];
export const MARK = { ok: "OK", flag: "Look", red: "Careful", return: "Send back", block: "Block" };
const KINDS = { mine: "Says it is their own work", copied: "Copied", unsafe: "Unsafe", private: "Private", brand: "Brand or character", other: "Something else" };
export const reportWord = (k) => KINDS[k] || "Report";

export function verdictOf(c) {
  const v = c && c.verdict;
  return v && typeof v === "object" && Array.isArray(v.judges) ? v : null;
}
/** One judge said no to something that matters: approving needs a second press. */
export const silent = (v) => !!v && v.judges.some((j) => j && j.failed);
export const redMarks = (v) => QUESTIONS.filter(([k]) => v[k] === "red").map((q) => q[1]);

/** "" = Approve may be pressed, otherwise why not. The server checks all of it again. */
export function whyNotApprove(v, { fileBad, loaded, reason }) {
  if (fileBad) return "You can not approve this: " + fileBad;
  if (!v) return "You can approve after the three judges have looked.";
  if (v.outcome === "block") return "You can not approve this: the judges blocked it. " + reason;
  if (v.outcome !== "founder") return "You can not approve this: the judges sent it back. " + reason;
  return loaded ? "" : "You can approve when the real file is on the screen.";
}
export const megabytes = (n) => (n < 100_000 ? "under 0.1 MB" : (n / 1048576).toFixed(1) + " MB");
/** The fingerprint in a helper's link (?helper=...), or "". */
export const codeIn = (search) => { const c = new URLSearchParams(search).get("helper") || ""; return /^[0-9a-f]{32}$/.test(c) ? c : ""; };
/** The link asks for test calls, not for bringing in models. */
export const isTest = (search) => new URLSearchParams(search).get("for") === "test";
