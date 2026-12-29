// Plain words built from numbers and dates.
export const plural = (n, word, many = word + "s") => n + " " + (n === 1 ? word : many);

export const STATE_WORD = { pending: "Waiting", returned: "Needs a change", approved: "Approved", retired: "Approved", rejected: "Not accepted", blocked: "Not accepted", hidden: "Hidden", missing: "Hidden" };

export function waitingFor(since, now = Date.now()) {
  if (!(since > 0)) return "";
  const days = Math.floor((now - since) / 86_400_000);
  return days < 1 ? "Waiting since today" : "Waiting for " + plural(days, "day");
}

/** theme.until is "2027-01-03": "Ends Sunday" within a week, else "Ends 14 Jan". */
export function endsWord(until, now = Date.now()) {
  const t = Date.parse(String(until).slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(t)) return "";
  const today = Date.parse(new Date(now).toISOString().slice(0, 10) + "T00:00:00Z");
  const days = Math.round((t - today) / 86_400_000);
  if (days < 0) return "";
  if (days === 0) return "Ends today";
  const d = new Date(t);
  return "Ends " + (days < 7 ? d.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }) : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }));
}
