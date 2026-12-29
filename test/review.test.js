import test from "node:test";
import assert from "node:assert/strict";
import { megabytes, redMarks, reportWord, verdictOf, whyNotApprove } from "../site/js/review.js";

const v = (o) => ({ judges: [{}, {}, {}], shape: "ok", safe: "ok", clean: "ok", good: "ok", outcome: "founder", ...o });
const seen = { fileBad: "", loaded: true, reason: "" };
test("Approve is off until the judges looked and the real file is on the screen", () => {
  assert.equal(whyNotApprove(v(), seen), "");
  assert.match(whyNotApprove(null, seen), /after the three judges/);
  assert.match(whyNotApprove(v(), { ...seen, loaded: false }), /real file is on the screen/);
  assert.match(whyNotApprove(v(), { ...seen, fileBad: "The file is not the one that was shared." }), /not the one that was shared/);
  assert.match(whyNotApprove(v({ outcome: "block" }), seen), /blocked/);
  for (const outcome of ["return", undefined, "other"]) assert.match(whyNotApprove(v({ outcome }), seen), /sent it back/);
});
test("one judge's no on safety or brands is named", () => {
  assert.deepEqual(redMarks(v()), []);
  assert.deepEqual(redMarks(v({ safe: "red", clean: "red", shape: "flag" })), ["Safe", "No brands or known characters"]);
});
test("odd answers from the server", () => {
  assert.equal(verdictOf({ verdict: null }), null);
  assert.equal(verdictOf({ verdict: { judges: "x" } }), null);
  assert.equal(reportWord("mine"), "Says it is their own work");
  assert.equal(reportWord("<b>"), "Report");
});
test("file sizes in plain words", () => { assert.equal(megabytes(900), "under 0.1 MB"); assert.equal(megabytes(17 * 1048576), "17.0 MB"); });
