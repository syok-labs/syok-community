// Real addresses under /syok-community/. No page or network code here, so it can be tested in Node.
export const BASE = "/syok-community";
export const ID = /^[a-z0-9]{20,40}$/;
const COLLECTION = /^(?=.{1,90}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SORTS = { trending: "trending", new: "new", featured: "featured", remixed: "remixed" };
export const PAGES = ["worlds", "things", "films", "trending", "new", "featured", "remixed", "best", "mine", "stars", "review", "theme", "collections"];
/** Words that are never a maker's username. */
export const RESERVED = new Set([...PAGES, "w", "js", "vendor", "fonts", "index.html"]);

const decode = (s) => { try { return decodeURIComponent(s); } catch { return null; } };

export function parse(pathname, search = "") {
  if (pathname !== BASE && !pathname.startsWith(BASE + "/")) return { page: "front", q: "" };
  const parts = pathname.slice(BASE.length).split("/").filter(Boolean).map(decode);
  const q = (new URLSearchParams(search).get("q") || "").trim().slice(0, 60);
  if (parts.some((p) => p === null || p.includes("/"))) return { page: "notfound" };
  const [a, b] = parts;
  if (!a || (a === "index.html" && parts.length === 1)) return { page: "front", q };
  if (a === "w") return parts.length === 2 && ID.test(b) ? { page: "work", id: b } : { page: "notfound" };
  if (a === "collections" && parts.length === 2) return COLLECTION.test(b) ? { page: "collection", id: b } : { page: "notfound" };
  if (RESERVED.has(a)) return parts.length === 1 && PAGES.includes(a) ? { page: a } : { page: "notfound" };
  if (parts.length === 1) return { page: "maker", maker: a };
  if (parts.length === 2) return { page: "work", maker: a, work: b };
  return { page: "notfound" };
}

export const href = (page = "") => BASE + "/" + page;
/** The address of a collection, or "" when its id is not one. */
export const collectionHref = (id) => (typeof id === "string" && COLLECTION.test(id) ? href("collections/" + id) : "");
export const searchHref = (q) => href() + (q ? "?q=" + encodeURIComponent(q) : "");
