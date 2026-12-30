import test from "node:test";
import assert from "node:assert/strict";
import { collectionHref, parse, searchHref, href } from "../site/js/routes.js";
import { apiBase, API } from "../site/js/config.js";

const id = "abcdefghij0123456789";

test("front, search and fixed pages", () => {
  assert.deepEqual(parse("/syok-community/"), { page: "front", q: "" });
  assert.deepEqual(parse("/syok-community"), { page: "front", q: "" });
  assert.deepEqual(parse("/syok-community/", "?q=red%20boat"), { page: "front", q: "red boat" });
  for (const p of ["worlds", "things", "films", "trending", "new", "featured", "remixed", "best", "mine", "stars", "review", "theme", "collections"]) assert.deepEqual(parse(href(p)), { page: p });
  assert.equal(searchHref("a&b"), "/syok-community/?q=a%26b");
});
test("collections", () => {
  assert.deepEqual(parse("/syok-community/collections/lunar-new-year-2027"), { page: "collection", id: "lunar-new-year-2027" });
  for (const bad of ["A", "a--b", "-a", "a%20b", "a".repeat(91), "a/b", "%2e%2e"]) assert.deepEqual(parse("/syok-community/collections/" + bad), { page: "notfound" });
  assert.equal(collectionHref("christmas-2026"), "/syok-community/collections/christmas-2026");
  for (const bad of ["", null, "../x", "javascript:1", "A"]) assert.equal(collectionHref(bad), "");
});
test("works and makers", () => {
  assert.deepEqual(parse("/syok-community/w/" + id), { page: "work", id });
  assert.deepEqual(parse("/syok-community/QuietHarbour482/hill-fort"), { page: "work", maker: "QuietHarbour482", work: "hill-fort" });
  assert.deepEqual(parse("/syok-community/Quiet%20Harbour"), { page: "maker", maker: "Quiet Harbour" });
});
test("reserved words and bad addresses are not found", () => {
  for (const p of ["w/short", "w", "mine/thing", "w/" + id + "/x", "a/b/c", "%E0%A4%A", "a%2Fb", "vendor", "review/x"]) assert.equal(parse("/syok-community/" + p).page, "notfound", p);
});
test("the server address changes only on localhost, and only to localhost", () => {
  const live = { hostname: "example.org", origin: "https://example.org" }, local = { hostname: "localhost", origin: "http://localhost:4173" };
  assert.equal(apiBase(live, "http://localhost:9"), API);
  assert.equal(apiBase(local, null), "http://localhost:4173");
  assert.equal(apiBase(local, "http://127.0.0.1:9/x"), "http://127.0.0.1:9");
  assert.equal(apiBase(local, "https://evil.example"), "http://localhost:4173");
});
