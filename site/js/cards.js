// Reading the server's cards safely, and the links they lead to.
import { BASE, ID, RESERVED } from "./routes.js";

export const str = (v) => (typeof v === "string" ? v : "");
export const num = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
export const cards = (list) => (Array.isArray(list) ? list.filter((c) => c && ID.test(str(c.id))) : []);
export const kindOf = (c) => (c && (c.kind === "world" || c.kind === "film") ? c.kind : "thing");
export const KIND_WORD = { thing: "Thing", world: "World", film: "Film" };
export const makerName = (c) => str(c && c.maker && c.maker.name) || "Unknown maker";

const usable = (p) => !!p && p !== "." && p !== ".." && !p.includes("/");

/** "<maker>/<work>" when the card has a good address, else the link by id. */
export function workLink(c) {
  const parts = str(c && c.address).split("/");
  if (parts.length === 2 && parts.every(usable) && !RESERVED.has(parts[0])) return BASE + "/" + parts.map(encodeURIComponent).join("/");
  return ID.test(str(c && c.id)) ? BASE + "/w/" + c.id : BASE + "/";
}
/** A maker's page, or "" when there is none (Syok's starter work has no maker page). */
export function makerLink(c) {
  const name = str(c && c.maker && c.maker.name);
  return str(c && c.maker && c.maker.id) && usable(name) && !RESERVED.has(name) ? BASE + "/" + encodeURIComponent(name) : "";
}
export const remixLink = (studio, id) => studio + "?model=" + encodeURIComponent(id);
