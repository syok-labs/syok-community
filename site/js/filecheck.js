// The same two checks 3D Studio makes before it opens a shared file.
export const MAX_FILE = 30 * 1024 * 1024;

export async function fingerprint(buf, subtle = globalThis.crypto && globalThis.crypto.subtle) {
  if (!subtle) throw new Error("This browser cannot check the file, so it was not opened.");
  return Array.from(new Uint8Array(await subtle.digest("SHA-256", buf)), (x) => x.toString(16).padStart(2, "0")).join("");
}

/** The 3D loader reads the LAST list in a file and this check the first, so a file with two lists is refused. */
function oneList(d, end) {
  let lists = 0;
  for (let at = 12; at + 8 <= end; at += 8 + d.getUint32(at, true)) if (d.getUint32(at + 4, true) === 0x4e4f534a) lists++;
  return lists === 1;
}

/** A shared model must hold everything itself: a GLB that names files elsewhere would make the browser fetch them. */
export function selfContained(buf) {
  const d = new DataView(buf);
  if (buf.byteLength < 20 || d.getUint32(0, true) !== 0x46546c67 || d.getUint32(16, true) !== 0x4e4f534a) return false;
  const len = d.getUint32(12, true);
  if (len > buf.byteLength - 20 || !oneList(d, buf.byteLength)) return false;
  let j;
  try { j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len))); } catch { return false; }
  return [...(j.buffers || []), ...(j.images || [])].every((x) => !x || x.uri === undefined || String(x.uri).indexOf("data:") === 0);
}

export const MAX_TRIS = 1_000_000;
/** Reads the list inside a GLB before anything is loaded, for the reviewer. Throws a plain sentence for a file that must not be opened. */
export function inspect(buf) {
  const d = new DataView(buf);
  if (buf.byteLength < 20 || d.getUint32(0, true) !== 0x46546c67 || d.getUint32(4, true) !== 2 || d.getUint32(16, true) !== 0x4e4f534a) throw new Error("This is not a GLB 3D file.");
  if (buf.byteLength > MAX_FILE) throw new Error("The file is over 30 MB.");
  const len = d.getUint32(12, true);
  let j;
  try { j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len))); } catch { throw new Error("The list inside this 3D file is damaged."); }
  if (!selfContained(buf)) throw new Error("The file points to something outside itself or is not built as it should be, so it was not opened.");
  for (const e of j.extensionsRequired || []) if (e === "KHR_draco_mesh_compression" || e === "KHR_texture_basisu") throw new Error("The file uses a packing that cannot be pictured here (" + e + ").");
  const many = () => new Error("The model has more than 1,000,000 triangles."), acc = j.accessors || [];
  for (const a of acc) if (!(a.count >= 0) || a.count > 3 * MAX_TRIS + 100_000) throw many();
  let tris = 0;
  for (const n of j.nodes || []) {
    const mesh = n.mesh === undefined ? null : (j.meshes || [])[n.mesh];
    if (!mesh) continue;
    const one = Object.values(n.extensions?.EXT_mesh_gpu_instancing?.attributes || {})[0], times = one !== undefined && acc[one] ? acc[one].count : 1;
    for (const p of mesh.primitives || []) {
      const c = acc[p.indices !== undefined ? p.indices : (p.attributes || {}).POSITION]?.count || 0, mode = p.mode === undefined ? 4 : p.mode;
      tris += times * (mode === 4 ? Math.floor(c / 3) : mode > 4 ? Math.max(0, c - 2) : 0);
    }
  }
  if (tris > MAX_TRIS) throw many();
  return { json: j, tris, bin: 20 + len + 8 };
}
