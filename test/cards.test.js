import test from "node:test";
import assert from "node:assert/strict";
import { workLink, makerLink, cards, kindOf } from "../site/js/cards.js";

const id = "abcdefghij0123456789";

test("card links use the address, else the id", () => {
  assert.equal(workLink({ id, address: "QuietHarbour482/hill-fort" }), "/syok-community/QuietHarbour482/hill-fort");
  assert.equal(workLink({ id, address: "Quiet Harbour/a?b" }), "/syok-community/Quiet%20Harbour/a%3Fb");
  for (const address of [undefined, "", "one", "a/b/c", "../x", "mine/x", "w/x", "a/"]) assert.equal(workLink({ id, address }), "/syok-community/w/" + id, String(address));
  assert.equal(workLink({ id: "javascript:alert(1)" }), "/syok-community/");
});
test("maker links, and none for Syok's starters", () => {
  assert.equal(makerLink({ maker: { name: "BraveMaple17", id } }), "/syok-community/BraveMaple17");
  assert.equal(makerLink({ maker: { name: "Syok", id: "" } }), "");
});
test("bad cards are dropped and a missing kind is a thing", () => {
  assert.equal(cards([null, { id: "x" }, { id }]).length, 1);
  assert.equal(cards(undefined).length, 0);
  assert.equal(kindOf({}), "thing");
  assert.equal(kindOf({ kind: "world" }), "world");
  assert.equal(kindOf({ kind: "<b>" }), "thing");
});
