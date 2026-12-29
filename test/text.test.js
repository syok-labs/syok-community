import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { plural, waitingFor, endsWord, STATE_WORD } from "../site/js/text.js";
import { el } from "../site/js/dom.js";

test("server text is only ever put in as text", () => {
  const made = [];
  globalThis.document = { createElement: (tag) => { const n = { tag, kids: [], attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() {}, append(...k) { this.kids.push(...k); } }; made.push(n); return n; } };
  const nasty = "<img src=x onerror=alert(1)>";
  const n = el("p", { text: nasty, title: nasty }, nasty);
  delete globalThis.document;
  assert.equal(n.textContent, nasty);
  assert.equal(n.attrs.title, nasty);
  assert.deepEqual(n.kids, [nasty]); // append() of a string makes a text node
  assert.equal(made.length, 1);
});
test("no file turns a string into HTML", () => {
  const dir = new URL("../site/js/", import.meta.url);
  for (const f of readdirSync(dir)) assert.doesNotMatch(readFileSync(new URL(f, dir), "utf8"), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, f);
});
test("the page keeps a strict rule for scripts", () => {
  const page = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  assert.match(page, /Content-Security-Policy" content="default-src 'none'; script-src 'self' 'wasm-unsafe-eval';/);
  assert.doesNotMatch(page, /<script(?![^>]*\ssrc=)/);
});
test("plain words", () => {
  assert.equal(plural(1, "star"), "1 star");
  assert.equal(plural(2, "remix", "remixes"), "2 remixes");
  const now = Date.parse("2026-12-30T12:00:00Z");
  assert.equal(waitingFor(now - 2 * 86_400_000, now), "Waiting for 2 days");
  assert.equal(waitingFor(now - 3600_000, now), "Waiting since today");
  assert.equal(endsWord("2027-01-03", now), "Ends Sunday");
  assert.equal(endsWord("2027-01-20", now), "Ends 20 Jan");
  assert.equal(endsWord("2026-12-30", now), "Ends today");
  assert.equal(STATE_WORD.returned, "Needs a change");
});
