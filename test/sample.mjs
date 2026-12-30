// Made-up sample data for the fake server: works, simple drawn pictures and a tiny 3D file.
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

export function cubeGlb(uri) {
  const P = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
  const I = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3];
  const bin = Buffer.alloc(96 + 72);
  P.flat().forEach((v, i) => bin.writeFloatLE(v, i * 4));
  I.forEach((v, i) => bin.writeUInt16LE(v, 96 + i * 2));
  const json = {
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.75, 0.3, 0.18, 1], metallicFactor: 0, roughnessFactor: 0.7 } }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [-1, -1, -1], max: [1, 1, 1] }, { bufferView: 1, componentType: 5123, count: 36, type: "SCALAR" }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 96 }, { buffer: 0, byteOffset: 96, byteLength: 72 }],
    buffers: [{ byteLength: bin.length, ...(uri ? { uri } : {}) }],
  };
  let j = Buffer.from(JSON.stringify(json));
  j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + j.length + bin.length, 8); head.writeUInt32LE(j.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, j, bh, bin]);
}

const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4); data.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length); return out; };
/** A flat drawing: a sky, a floor, a block and a ball. `n` picks the colours and, with `angle`, where things stand. */
export function picture(n, angle = 0) {
  const W = 640, H = 480, raw = Buffer.alloc((W * 3 + 1) * H);
  const hues = [[190, 214, 232], [238, 208, 176], [206, 224, 200], [222, 210, 236], [232, 222, 190], [200, 222, 224]];
  const inks = [[176, 80, 58], [76, 110, 160], [120, 140, 76], [130, 98, 170], [196, 148, 46], [52, 132, 122]];
  const sky = hues[n % 6], ink = inks[(n + 1) % 6], ball = inks[(n + 3) % 6], x0 = 200 + ((n * 37 + angle * 60) % 140);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let c = y < 320 ? sky : [206, 200, 188];
    if (x > x0 && x < x0 + 180 && y > 170 && y < 370) c = x > x0 + 130 ? ink.map((v) => v * 0.75) : ink;
    if ((x - x0 - 90) ** 2 + (y - 120) ** 2 < 3600) c = ball;
    raw.set(c, y * (W * 3 + 1) + 1 + x * 3);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const glb = cubeGlb(), sha = createHash("sha256").update(glb).digest("hex");
export const FILE = glb;
const MAKERS = ["QuietHarbour482", "BraveMaple17", "SunnyKite205", "TinyComet96"];
const NAMES = ["Sample lighthouse", "Sample pocket dragon", "Sample rocking horse", "Sample treasure chest", "Sample astronaut", "Sample armchair", "Sample steam train", "Sample submarine",
  "Sample tractor", "Sample mushroom house", "Sample snail on wheels", "Sample fishing boat", "Sample robot", "Sample teapot"];
export const CARDS = NAMES.map((name, i) => {
  const starter = i % 5 === 3, maker = starter ? { name: "Syok", id: "" } : { name: MAKERS[i % 4], id: "maker" + String(i % 4).padStart(20, "0") };
  const id = "sample" + String(i).padStart(18, "0");
  return {
    id, name, about: "A made-up sample used for testing. It is not real shared work.", category: "toys", maker, stars: 128 - i * 7, remixes: 34 - i * 2, featured: i === 0, starter,
    approvedAt: 1_800_000_000_000 - i * 3_600_000, licence: "CC BY 4.0", credit: `"${name}" by ${maker.name}, CC BY 4.0. Made with Syok 3D Studio.`,
    remixedFrom: i === 2 ? { id: "sample" + "0".repeat(18), note: "Sample lighthouse by QuietHarbour482" } : null,
    picture: `/v1/community3d/m/${id}/picture/0`, size: glb.length, tris: 12, sha256: sha, address: maker.name + "/" + slug(name),
    ...(i === 0 ? { why: "Picked because it is a clear example to start from." } : {}),
    ...(i === 1 ? { used: 12, uses: [{ id: "sample" + "0".repeat(18), note: "Sample lighthouse by QuietHarbour482" }, { id: "", note: "Sample <b>kite</b> by Gone" }] } : {}),
  };
});
