// A small local server: the page under /syok-community/ and a pretend API with made-up cards. For trying the page, never for real use.
//   node test/fake-server.mjs            PORT=4173  STATE=open|closed|founder|empty|error
//   HEADER_DIR=<folder of the site>      optional: also serve the shared header from there
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { CARDS, FILE, picture } from "./sample.mjs";

const SITE = fileURLToPath(new URL("../site/", import.meta.url));
const PREFIX = "/v1/community3d";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png" };
const pictures = new Map();
const pic = (n, a) => { const k = n + "." + a; if (!pictures.has(k)) pictures.set(k, picture(n, a)); return pictures.get(k); };
// a pretend sign-in with the same shape as the real bridge
const BRIDGE = `window.SyokStudioBridge={signedIn:function(){return /(^|; )signed=1/.test(document.cookie)},authHeader:async function(){return{Authorization:"Bearer fake"}},signInUrl:function(b){return "/app/?return="+encodeURIComponent(b)}};`;
let profile = { id: "maker" + "0".repeat(20), name: "QuietHarbour482", about: "" };

const theme = () => ({ title: "A home for a tiny creature", words: "Make a small home. Any creature you like may live there.", until: new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10) });
const sorted = (items, sort) => (sort === "new" ? [...items].sort((a, b) => b.approvedAt - a.approvedAt) : sort === "featured" ? items.filter((c) => c.featured) : sort === "remixed" ? [...items].sort((a, b) => b.remixes - a.remixes) : [...items].sort((a, b) => b.stars - a.stars));

function api(req, res, url, state, signed) {
  const send = (status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
  const bytes = (type, body) => { res.writeHead(200, { "Content-Type": type, "Content-Length": body.length }); res.end(body); };
  const gone = () => send(404, { ok: false, message: "That model was not found." });
  const need = () => send(401, { ok: false, message: "Sign in first." });
  if (state === "error") return send(503, { ok: false, message: "The gallery is not available right now." });
  const founder = state === "founder", open = state !== "closed" && !founder, shown = open || founder;
  const all = state === "empty" || !shown ? [] : CARDS;
  const path = url.pathname.slice(PREFIX.length).split("/").filter(Boolean).map(decodeURIComponent), [a, b, c] = path, m = req.method;
  const card = (id) => all.find((x) => x.id === id);
  if (!a) return send(200, !shown ? { ok: true, open: false, founder: false } : {
    ok: true, open, founder, categories: ["animals", "vehicles", "people", "toys", "home", "game"],
    rows: { trending: sorted(all, "trending").slice(0, 12), new: sorted(all, "new").slice(0, 12), featured: sorted(all, "featured") },
    month: all[1] || null, theme: all.length ? theme() : null, terms: {},
  });
  if (a === "list") {
    const q = (url.searchParams.get("q") || "").toLowerCase();
    let items = sorted(all, url.searchParams.get("sort") || "new");
    if (q) items = items.filter((x) => (x.name + " " + x.about).toLowerCase().includes(q));
    if (url.searchParams.get("theme")) items = [all[9], all[10], all[1]].filter(Boolean);
    return send(200, { ok: true, open, items: items.slice(0, 24), next: null });
  }
  if (a === "at") {
    const theirs = all.filter((x) => x.maker.name === b);
    if (!theirs.length) return gone();
    if (c) { const one = theirs.find((x) => x.address === b + "/" + c); return one ? send(200, { ok: true, model: one, moved: false }) : gone(); }
    return send(200, { ok: true, maker: { id: theirs[0].maker.id, name: b, about: "A made-up maker for testing." }, items: theirs });
  }
  if (a === "maker") {
    const theirs = all.filter((x) => x.maker.id === b);
    return theirs.length ? send(200, { ok: true, maker: { id: b, name: theirs[0].maker.name, about: "A made-up maker for testing." }, items: theirs }) : gone();
  }
  if (a === "m") {
    const x = card(b);
    if (m === "DELETE") return signed ? send(200, { ok: true }) : need();
    if (!x) return gone();
    const n = CARDS.indexOf(x);
    if (m === "GET" && !c) return send(200, { ok: true, model: x });
    if (c === "file") return bytes("model/gltf-binary", FILE);
    if (c === "picture") return Number(path[3]) < 5 ? bytes("image/png", pic(n, Number(path[3]))) : gone();
    if (c === "seen" || c === "report") return send(200, { ok: true });
    if (c === "star") return signed ? send(200, { ok: true, starred: true, stars: x.stars + 1 }) : need();
    return gone();
  }
  if (a === "mine") {
    if (!signed) return need();
    const states = [["pending", ""], ["returned", "One part is floating. Join it and share again."], ["approved", ""], ["rejected", "It uses a brand logo."], ["hidden", "Hidden while Syok checks a report."]];
    return send(200, { ok: true, items: states.map(([s, reason], i) => ({ ...all[i], state: s, reason, seen: 40 - i * 7, ...(s === "pending" ? { waitingSince: Date.now() - 2 * 86_400_000 - 60_000 } : {}) })).filter((x) => x.id) });
  }
  if (a === "me") {
    if (!signed) return need();
    if (b === "stars") return send(200, { ok: true, items: all.slice(4, 8) });
    if (m === "PUT") {
      let body = ""; req.on("data", (d) => (body += d));
      return req.on("end", () => { const v = JSON.parse(body || "{}"); if (String(v.name || "").trim().length < 2) return send(400, { ok: false, message: "Type a name of 2 to 30 characters." }); profile = { ...profile, name: v.name.trim(), about: String(v.about || "") }; send(200, { ok: true, profile }); });
    }
    return send(200, { ok: true, profile });
  }
  if (a === "awards") return send(200, { ok: true, open: true, year: Number(url.searchParams.get("year")), items: all.length ? [{ category: "toys", model: all[2] }, { category: "vehicles", model: all[6] }] : [] });
  return gone();
}

const file = async (res, path, type) => {
  try { const data = await readFile(path); res.writeHead(200, { "Content-Type": type || TYPES[extname(path)] || "application/octet-stream" }); res.end(data); }
  catch { res.writeHead(404); res.end("Not found"); }
};

export const server = createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const cookie = req.headers.cookie || "", set = [];
  let state = /(?:^|; )state=(\w+)/.exec(cookie)?.[1] || process.env.STATE || "open";
  let signed = /(?:^|; )signed=1/.test(cookie);
  if (url.searchParams.has("state")) { state = url.searchParams.get("state").replace(/\W/g, ""); set.push(`state=${state}; Path=/`); }
  if (url.searchParams.has("signed")) { signed = url.searchParams.get("signed") === "1"; set.push(`signed=${signed ? 1 : 0}; Path=/`); }
  if (set.length) res.setHeader("Set-Cookie", set);
  const p = url.pathname;
  if (p.startsWith(PREFIX)) return api(req, res, url, state, /^Bearer /.test(req.headers.authorization || ""));
  if (p === "/syok-3d-studio/bridge.js") { res.writeHead(200, { "Content-Type": TYPES[".js"] }); return res.end(BRIDGE); }
  if (["/syok-header.js", "/syok-dice-logo-small.png", "/syok-die.png"].includes(p) && process.env.HEADER_DIR) return file(res, join(process.env.HEADER_DIR, p));
  if (p === "/") { res.writeHead(302, { Location: "/syok-community/" + url.search }); return res.end(); }
  if (p.startsWith("/syok-community")) {
    let rest; try { rest = decodeURIComponent(p.slice("/syok-community".length)); } catch { rest = ""; }
    const path = normalize(join(SITE, rest));
    if (path.startsWith(SITE.endsWith(sep) ? SITE : SITE + sep) && extname(path) && TYPES[extname(path)]) return file(res, path);
    return file(res, join(SITE, "index.html"));
  }
  res.writeHead(404); res.end("Not found");
});
if (!process.env.NODE_TEST_CONTEXT) server.listen(Number(process.env.PORT || 4173), "127.0.0.1", () => console.log(`http://localhost:${server.address().port}/syok-community/`));
