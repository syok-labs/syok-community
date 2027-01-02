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

// the review window: three works wait, one was sent back by the judges
const verdict = (second) => ({ shape: "ok", safe: "ok", clean: second === "no" ? "red" : "ok", good: "ok", outcome: "founder", reason: "", at: 1, judges: [["Google", "yes"], ["Mistral AI", second], ["Meta", "yes"]].map(([maker, clean]) => ({ model: "sample", maker, shape: "yes", safe: "yes", clean, good: "yes", why: "A made-up answer for testing." })) });
const inReview = (c, o) => ({ ...c, state: "pending", reason: "", verdict: null, reports: [], parent: "", parent_note: "", looksLike: null, waitingSince: Date.now() - 86_400_000 * 1.2, ...o });
const waiting = [inReview(CARDS[1], { waitingSince: Date.now() - 86_400_000 * 3.1, looksLike: CARDS[4], parent_note: "Sample lighthouse by QuietHarbour482" }), inReview(CARDS[2]), inReview(CARDS[5])];
const judged = [inReview(CARDS[7], { state: "returned", reason: "The shape looks wrong: parts seem to be missing.", verdict: { ...verdict("yes"), shape: "return", outcome: "return" } })];
const inDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
let round = { title: "A home for a tiny creature", words: "Make a small home. Any creature you like may live there." }, entry = null;
const theme = (state) => (state === "between" ? null : { id: "t1", ...round, until: inDays(state === "voting" ? 1 : 4), enterBy: inDays(state === "voting" ? -1 : 2), entries: 3 });
const winner = () => ({ title: "Under the mushrooms", model: { ...CARDS[3], why: "Winner of the weekly theme “Under the mushrooms”" } });
let helper = null, tester = null;
const shelfOf = (id, title, words, from, until, works) => ({ id, title, words, from: inDays(from), until: inDays(until), works });
let shelves = [shelfOf("new-year-2027", "New Year", "Fireworks, clocks and fresh starts.", -4, 11, [2, 5, 7, 0, 9]), shelfOf("christmas-2026", "Christmas", "Trees, presents and snow.", -29, -4, [4, 1, 8]), shelfOf("lunar-new-year-2027", "Lunar New Year", "Lanterns, lions and good luck.", 17, 52, [])];
const shelfOut = (s, most) => { const t = inDays(0); return { id: s.id, title: s.title, words: s.words, from: s.from, until: s.until, state: s.from > t ? "soon" : s.until < t ? "over" : "now", count: s.works.length, items: s.works.map((n) => CARDS[n]).slice(0, most) }; };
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
    rows: { trending: sorted(all, "trending").slice(0, 12), new: sorted(all, "new").slice(0, 12), featured: sorted(all, "featured"), turn: sorted(all, "remixed").slice(3, 9) },
    month: all[1] || null, theme: all.length ? theme(state) : null, winner: all.length ? winner() : null, choosing: state === "between", collections: { now: all.length ? shelves.map((s) => shelfOut(s, 12)).filter((s) => s.state === "now" && s.count) : [], any: all.length > 0 }, terms: {},
  });
  if (a === "list") {
    const q = (url.searchParams.get("q") || "").toLowerCase();
    let items = sorted(all, url.searchParams.get("sort") || "new");
    if (q) items = items.filter((x) => (x.name + " " + x.about).toLowerCase().includes(q));
    if (url.searchParams.get("theme")) items = [all[9], all[10], all[1]].filter(Boolean);
    return send(200, { ok: true, open, items: items.slice(0, 24), next: null });
  }
  if (a === "theme") {
    if (m === "GET") return send(200, { ok: true, open, theme: all.length ? theme(state) : null, choosing: state === "between", entries: all.length && state !== "between" ? [all[9], all[10], all[1]] : [], past: all.length ? [winner()] : [],
      ...(signed ? { mine: state === "between" || !all.length ? undefined : { entry, can: [all[0].id, all[2].id], takesEntries: state !== "voting" } } : {}),
      ...(signed && state === "between" ? { pick: { title: "Under the mushrooms", name: "Sample winner", choices: [["boat", "A little boat", "Make a boat for a pond, a river or the sea."], ["clock", "What time is it?", "Make a clock, a watch or a sundial."], ["castle", "A castle in the clouds", "Make a tower, a gate or the whole castle."]].map(([key, title, words]) => ({ key, title, words })) } } : {}) });
    if (!signed) return need();
    let body = ""; req.on("data", (d) => (body += d));
    return req.on("end", () => {
      const v = JSON.parse(body || "{}");
      if (b === "enter") { const x = card(v.id); if (!x) return send(409, { ok: false, message: "Only your own work can enter." }); entry = { id: x.id, name: x.name }; return send(200, { ok: true, title: round.title }); }
      return v.key ? send(200, { ok: true }) : send(400, { ok: false, message: "Choose one of the three themes." });
    });
  }
  if (a === "collections") {
    const seen = all.length ? shelves.map((s) => shelfOut(s, b ? 60 : 4)).filter((s) => (founder && b) || (s.state !== "soon" && s.count)) : [];
    if (!b) return send(200, { ok: true, open: shown, items: seen });
    const one = seen.find((s) => s.id === b);
    return one ? send(200, { ok: true, open: true, collection: one }) : send(404, { ok: false, message: "That collection was not found." });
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
    return send(200, { ok: true, items: states.map(([s, reason], i) => ({ ...all[i], state: s, reason, seen: 40 - i * 7, ...(i === 1 || i === 3 ? { fix: "Repair this: one part is floating. Keep everything else the same." } : {}), ...(s === "pending" ? { waitingSince: Date.now() - 2 * 86_400_000 - 60_000 } : {}) })).filter((x) => x.id) });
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
  if (a === "review") {
    if (!founder || !signed) return send(403, { ok: false, message: "Only Syok's review can do that." });
    if (b === "collections" && m === "GET") return send(200, { ok: true, items: shelves.map((s) => shelfOut(s, 4)) });
    if (b === "helper" && m === "GET") return send(200, { ok: true, pass: helper, test: tester });
    if (b === "queue") return send(200, { ok: true, open: false, examPassed: false, starters: { approved: 4, needed: 50 }, items: waiting, history: judged });
    if (m === "GET" && c === "file") return bytes("model/gltf-binary", FILE);
    if (b === "reports" && m === "GET") return send(200, { ok: true, items: [{ id: all[6].id, model: all[6], state: "hidden", reports: [{ id: "r1", kind: "mine", words: "This is my own train, the drawing is on my page.", at: 1 }, { id: "r2", kind: "other", words: "", at: 2 }] }] });
    if (b === "awards" && m === "GET") return send(200, { ok: true, year: 2026, categories: { toys: { candidates: all.slice(0, 3), confirmed: all[1].id }, home: { candidates: [], confirmed: null } } });
    let body = ""; req.on("data", (d) => (body += d));
    return req.on("end", () => {
      const v = JSON.parse(body || "{}"), i = waiting.findIndex((x) => x.id === b), w = waiting[i];
      if (b === "helper" && v.kind === "test") { tester = v.code ? { code: v.code, until: Date.now() + 28_800_000, left: 272_727 } : null; return send(200, { ok: true, test: tester }); }
      if (b === "helper") { helper = v.code ? { code: v.code, until: Date.now() + 7_200_000, left: 60 } : null; return send(200, { ok: true, pass: helper }); }
      if (b === "collections") {
        let s = shelves.find((x) => x.id === v.id);
        if (v.id && !s) return send(404, { ok: false, message: "That collection was not found." });
        if (v.clear) { shelves = shelves.filter((x) => x !== s); return send(200, { ok: true }); }
        if (v.model) { const n = CARDS.findIndex((x) => x.id === v.model); s.works = s.works.filter((x) => x !== n); if (v.on) s.works.push(n); return send(200, { ok: true, collection: shelfOut(s, 60) }); }
        if (!v.title || !v.words) return send(400, { ok: false, message: "Type a title and one sentence for the collection." });
        if (!v.from || !v.until || v.until < v.from) return send(400, { ok: false, message: "Choose the first day and the last day. The last day can not be before the first." });
        if (!s) { s = { id: v.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + v.from.slice(0, 4), works: [] }; shelves.push(s); }
        Object.assign(s, { title: v.title, words: v.words, from: v.from, until: v.until });
        return send(200, { ok: true, collection: shelfOut(s, 60) });
      }
      if (c === "pictures") {
        if (v.camera !== 2 || !Array.isArray(v.pictures) || v.pictures.length !== 8 || !v.pictures.every((p) => /^\/9j\//.test(p)) || v.sha256 !== w.sha256) return send(400, { ok: false, message: "Send exactly 8 pictures." });
        w.verdict = i === 1 ? verdict("no") : verdict("yes"); return setTimeout(() => send(200, { ok: true, verdict: w.verdict, state: "pending" }), 300);
      }
      if (c === "decide") { if (!v.approve && !v.reason) return send(400, { ok: false, message: "Write a reason first. The maker reads it." }); waiting.splice(i, 1); return send(200, { ok: true, state: v.approve ? "approved" : "rejected" }); }
      if (b === "feature" && v.on && String(v.why || "").trim().length < 10) return send(400, { ok: false, message: "Write one line that says why you chose it (at least 10 letters)." });
      return send(200, { ok: true, message: v.on ? "Featured, with a safety copy." : "" });
    });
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
