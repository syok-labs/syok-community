import test from "node:test";
import assert from "node:assert/strict";
import { codeIn, isTest } from "../site/js/review.js";
test("the helper's link: only a whole fingerprint counts", () => {
  const code = "0123456789abcdef0123456789abcdef";
  assert.equal(codeIn("?helper=" + code), code);
  for (const bad of ["", "?helper=", "?helper=" + code + "0", "?helper=" + code.toUpperCase(), "?helper=<b>"]) assert.equal(codeIn(bad), "");
});
test("the two kinds of link", () => {
  assert.equal(isTest("?helper=x&for=test"), true);
  for (const no of ["?helper=x", "?for=tests", "?for=", ""]) assert.equal(isTest(no), false);
});
