import test from "node:test";
import assert from "node:assert/strict";
import { selfContained } from "../site/js/filecheck.js";
import { cubeGlb } from "./sample.mjs";

const buf = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
test("only a complete GLB is opened", () => {
  assert.equal(selfContained(buf(cubeGlb())), true);
  assert.equal(selfContained(buf(cubeGlb("https://elsewhere.example/a.bin"))), false);
  assert.equal(selfContained(new ArrayBuffer(8)), false);
});
