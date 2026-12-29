import test from "node:test";
import assert from "node:assert/strict";
import { selfContained, inspect } from "../site/js/filecheck.js";
import { cubeGlb } from "./sample.mjs";

const buf = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
test("only a complete GLB is opened", () => {
  assert.equal(selfContained(buf(cubeGlb())), true);
  assert.equal(selfContained(buf(cubeGlb("https://elsewhere.example/a.bin"))), false);
  assert.equal(selfContained(new ArrayBuffer(8)), false);
});
test("a file with a second, hidden list is not opened", () => {
  const g = cubeGlb(), other = cubeGlb("https://elsewhere.example/a.bin"), len = other.readUInt32LE(12);
  const two = buf(Buffer.concat([g, other.subarray(12, 20 + len)]));
  assert.equal(selfContained(two), false);
  assert.throws(() => inspect(two), /not opened/);
});
test("the reviewer's check refuses a file that must not be opened, in plain words", () => {
  const ok = inspect(buf(cubeGlb()));
  assert.equal(ok.tris, 12);
  assert.throws(() => inspect(buf(cubeGlb("https://elsewhere.example/a.bin"))), /outside itself/);
  assert.throws(() => inspect(new ArrayBuffer(40)), /not a GLB/);
  const change = (f) => { // the same cube with another list inside
    const g = cubeGlb(), len = g.readUInt32LE(12), j = JSON.parse(g.subarray(20, 20 + len)); f(j);
    const s = Buffer.from(JSON.stringify(j)), head = Buffer.from(g.subarray(0, 20)); head.writeUInt32LE(s.length, 12);
    return buf(Buffer.concat([head, s, g.subarray(20 + len)]));
  };
  assert.throws(() => inspect(change((j) => { j.accessors[1].count = 4_000_000; })), /1,000,000 triangles/);
  assert.throws(() => inspect(change((j) => { j.accessors[1].count = 3_000_000; j.nodes.push({ mesh: 0 }); })), /1,000,000 triangles/);
  assert.throws(() => inspect(change((j) => { j.extensionsRequired = ["KHR_draco_mesh_compression"]; })), /can not|cannot be pictured/);
});
