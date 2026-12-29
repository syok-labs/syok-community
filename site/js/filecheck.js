// The same two checks 3D Studio makes before it opens a shared file.
export const MAX_FILE = 30 * 1024 * 1024;

export async function fingerprint(buf, subtle = globalThis.crypto && globalThis.crypto.subtle) {
  if (!subtle) throw new Error("This browser cannot check the file, so it was not opened.");
  return Array.from(new Uint8Array(await subtle.digest("SHA-256", buf)), (x) => x.toString(16).padStart(2, "0")).join("");
}

/** A shared model must hold everything itself: a GLB that names files elsewhere would make the browser fetch them. */
export function selfContained(buf) {
  const d = new DataView(buf);
  if (buf.byteLength < 20 || d.getUint32(0, true) !== 0x46546c67 || d.getUint32(16, true) !== 0x4e4f534a) return false;
  const len = d.getUint32(12, true);
  if (len > buf.byteLength - 20) return false;
  let j;
  try { j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len))); } catch { return false; }
  return [...(j.buffers || []), ...(j.images || [])].every((x) => !x || x.uri === undefined || String(x.uri).indexOf("data:") === 0);
}
