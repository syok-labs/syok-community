import test from "node:test";
import assert from "node:assert/strict";
import { coming, findWords, nextRun, SEASONS } from "../site/js/seasons.js";
import { daysWord } from "../site/js/text.js";

const at = (d) => Date.parse(d + "T12:00:00Z"), of = (t) => SEASONS.find((s) => s.title === t);

test("the next days of an occasion", () => {
  assert.deepEqual(nextRun(of("New Year"), at("2026-12-30")), { from: "2026-12-26", until: "2027-01-10" }); // running now, over the turn of the year
  assert.deepEqual(nextRun(of("New Year"), at("2027-01-10")), { from: "2026-12-26", until: "2027-01-10" });
  assert.deepEqual(nextRun(of("New Year"), at("2027-01-11")), { from: "2027-12-26", until: "2028-01-10" });
  assert.deepEqual(nextRun(of("Christmas"), at("2026-12-30")), { from: "2027-12-01", until: "2027-12-26" });
  // 6 February 2027 in the official lists; the browser's own calendar says the 7th
  assert.deepEqual(nextRun(of("Lunar New Year"), at("2026-12-30")), { from: "2027-01-16", until: "2027-02-20" });
  assert.deepEqual(nextRun(of("Lunar New Year"), at("2027-02-21")), { from: "2028-01-05", until: "2028-02-09" });
  assert.equal(nextRun(of("Lunar New Year"), at("2028-02-10")), null); // not known: the person types the days
});
test("the nearest first, unknown days last", () => {
  assert.deepEqual(coming(at("2026-12-30")).map((s) => s.title), ["New Year", "Lunar New Year", "Valentine’s Day", "Hari Raya", "Mid-Autumn Festival", "Halloween", "Deepavali", "Christmas"]);
  assert.equal(coming(at("2030-01-01")).filter((s) => !s.run).length, 4);
  assert.ok(coming(at("2030-01-01")).slice(-4).every((s) => !s.run));
});
test("words to look for", () => {
  assert.ok(findWords("Lunar New Year 2027").includes("lantern"));
  assert.deepEqual(findWords("Boats of the world", "Ships and sails"), ["boat", "world", "ship", "sail"]);
  assert.deepEqual(findWords("海洋"), ["海洋"]);
});
test("days in words", () => {
  assert.equal(daysWord("2027-01-16", "2027-02-20"), "16 Jan to 20 Feb 2027");
  assert.equal(daysWord("2026-12-26", "2027-01-10"), "26 Dec 2026 to 10 Jan 2027");
  assert.equal(daysWord("2027-02-14", "2027-02-14"), "14 Feb 2027");
  assert.equal(daysWord(undefined, "x"), "");
});
