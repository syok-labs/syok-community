import test from "node:test";
import assert from "node:assert/strict";
import { search, longestWords } from "../site/js/search.js";

const card = { id: "abcdefghij0123456789" };
const fake = (answers) => { const asked = []; return { asked, list: async ({ sort, q }) => { asked.push(sort + ":" + q); return { items: answers[sort + ":" + q] || [] }; } }; };

test("longest words first, short ones left out", () => assert.deepEqual(longestWords("a red lighthouse on the harbour"), ["lighthouse", "harbour", "red"]));
test("exact match", async () => assert.equal((await search(fake({ "new:red boat": [card] }).list, "red boat")).how, "exact"));
test("then the longest single word", async () => {
  const f = fake({ "new:lighthouse": [card] });
  const r = await search(f.list, "red lighthouse");
  assert.equal(r.how, "close");
  assert.equal(r.word, "lighthouse");
  assert.deepEqual(f.asked, ["new:red lighthouse", "new:lighthouse"]);
});
test("then popular work, and new work when nothing is trending", async () => {
  assert.equal((await search(fake({ "trending:": [card] }).list, "zzzz")).how, "popular");
  assert.equal((await search(fake({ "new:": [card] }).list, "zzzz")).items.length, 1);
});
test("says none only when there is nothing at all", async () => assert.equal((await search(fake({}).list, "zzzz")).how, "none"));
