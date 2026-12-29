// Plain words built from numbers and dates.
export const plural = (n, word, many = word + "s") => n + " " + (n === 1 ? word : many);

export const STATE_WORD = { pending: "Waiting", returned: "Needs a change", approved: "Approved", retired: "Approved", rejected: "Not accepted", blocked: "Not accepted", hidden: "Hidden", missing: "Hidden" };

export function waitingFor(since, now = Date.now()) {
  if (!(since > 0)) return "";
  const days = Math.floor((now - since) / 86_400_000);
  return days < 1 ? "Waiting since today" : "Waiting for " + plural(days, "day");
}

/** "2027-01-03" as a word: "today", "Sunday" within a week, else "14 Jan". Empty for a day that is over. */
function dayWord(date, now) {
  const t = Date.parse(String(date).slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(t)) return "";
  const days = Math.round((t - Date.parse(new Date(now).toISOString().slice(0, 10) + "T00:00:00Z")) / 86_400_000);
  if (days < 0) return "";
  if (days === 0) return "today";
  return new Date(t).toLocaleDateString("en-GB", days < 7 ? { weekday: "long", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" });
}
export const endsWord = (until, now = Date.now()) => { const w = dayWord(until, now); return w && "Ends " + w; };
export const enterWord = (date, now = Date.now()) => { const w = dayWord(date, now); return w && (w === "today" ? "Last day to enter" : "Enter until " + w); };
/** Whether the theme still takes entries (its days end at midnight UTC). */
export const takesEntries = (t, now = Date.now()) => new Date(now).toISOString().slice(0, 10) <= String(t.enterBy || t.until);
