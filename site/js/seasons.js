// Prepared collections for the review window. Nothing here is shown to visitors, and everything can be changed before it is saved.
// Festivals that move each year have only days that were looked up in official holiday lists. Browsers' own calendars are not used: some are a day off.
const DAY = 86_400_000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const at = (d) => Date.parse(d + "T00:00:00Z");

export const SEASONS = [
  { title: "New Year", words: "Fireworks, clocks and fresh starts.", days: ["12-26", "01-10"], find: ["firework", "clock", "party", "balloon", "cake", "star", "confetti"] },
  { title: "Valentine’s Day", words: "Hearts, flowers and small gifts.", days: ["02-01", "02-15"], find: ["heart", "rose", "flower", "gift", "chocolate", "bear", "love"] },
  { title: "Halloween", words: "Pumpkins, ghosts and friendly monsters.", days: ["10-10", "11-01"], find: ["pumpkin", "ghost", "witch", "bat", "monster", "skeleton", "spider"] },
  { title: "Christmas", words: "Trees, presents and snow.", days: ["12-01", "12-26"], find: ["christmas", "santa", "reindeer", "snow", "gift", "sled", "candy"] },
  { title: "Lunar New Year", words: "Lanterns, lions and good luck.", day: ["2027-02-06", "2028-01-26"], before: 21, after: 14, find: ["lantern", "dragon", "lion", "envelope", "goat", "firecracker", "drum"] },
  { title: "Hari Raya", words: "Lamps, sweets and open doors.", day: ["2027-03-10"], before: 14, after: 14, find: ["lamp", "ketupat", "lantern", "cookie", "crescent", "drum", "star"] },
  { title: "Mid-Autumn Festival", words: "Lanterns, mooncakes and a full moon.", day: ["2027-09-15"], before: 21, after: 3, find: ["mooncake", "lantern", "rabbit", "moon", "teapot", "tea", "pomelo"] },
  { title: "Deepavali", words: "Lights, colours and patterns.", day: ["2027-10-28"], before: 14, after: 7, find: ["lamp", "candle", "peacock", "elephant", "flower", "sweet", "light"] },
];

/** The days it runs now or next, or null when they are not known yet. */
export function nextRun(s, now = Date.now()) {
  const today = iso(now), year = Number(today.slice(0, 4));
  if (s.days) for (const y of [year - 1, year, year + 1]) {
    const from = y + "-" + s.days[0], until = (s.days[1] < s.days[0] ? y + 1 : y) + "-" + s.days[1];
    if (until >= today) return { from, until };
  }
  for (const d of s.day || []) { const until = iso(at(d) + s.after * DAY); if (until >= today) return { from: iso(at(d) - s.before * DAY), until }; }
  return null;
}
/** Every prepared one, the nearest first; those without known days last. */
export const coming = (now = Date.now()) => SEASONS.map((s) => ({ ...s, run: nextRun(s, now) })).sort((a, b) => (a.run ? a.run.from : "9") < (b.run ? b.run.from : "9") ? -1 : 1);

/** The words to look for when works are suggested: the prepared ones, else the longer words of the title and the sentence. */
export function findWords(title, words = "") {
  const known = SEASONS.filter((s) => title.toLowerCase().includes(s.title.toLowerCase())).sort((a, b) => b.title.length - a.title.length)[0]; // "Lunar New Year" is not "New Year"
  if (known) return known.find;
  const all = (title + " " + words).toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
  return [...new Set(all.filter((w) => w.length > 3 || !/^[a-z]+$/.test(w)).map((w) => (/^[a-z]{4,}s$/.test(w) ? w.slice(0, -1) : w)))].slice(0, 7);
}
