import test from "node:test";
import assert from "node:assert/strict";
import { leave, leaveTheme, noteFor, takeWords, keepWords, NOTE } from "../site/js/handover.js";

test("the note for 3D Studio: one job, one work, at most 300 letters", () => {
  assert.deepEqual(JSON.parse(noteFor("remix", "a1", "  make it \n blue ", 5)), { do: "remix", id: "a1", say: "make it blue", at: 5 });
  assert.equal(JSON.parse(noteFor("remix", "a1", "x".repeat(900), 5)).say.length, 300);
  assert.deepEqual(JSON.parse(noteFor("fix", "a1", "not used", 5)), { do: "fix", id: "a1", at: 5 });
});
test("a browser without storage: nothing breaks", () => {
  const old = globalThis.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, get() { throw new Error("blocked"); } });
  leave("fix", "a1"); keepWords("a1", "x"); assert.equal(takeWords("a1"), "");
  const m = new Map(); Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) } });
  keepWords("a1", "make it blue"); assert.equal(takeWords("a2"), ""); assert.equal(takeWords("a1"), "make it blue"); assert.equal(takeWords("a1"), "");
  leave("fix", "a1"); assert.equal(JSON.parse(m.get(NOTE)).do, "fix");
  leaveTheme(); assert.deepEqual(Object.keys(JSON.parse(m.get(NOTE))), ["do", "at"]);
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: old });
});
