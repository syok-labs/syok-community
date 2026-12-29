// Front page, the chart lists, search, best of the year, maker and stars pages.
import { el, button } from "./dom.js";
import { card, grid, paged, picture, searchBox, stars, state } from "./ui.js";
import { cards, kindOf, makerName, str, workLink, remixLink } from "./cards.js";
import { href } from "./routes.js";
import { endsWord } from "./text.js";
import { search, SEARCH_HEAD } from "./search.js";
import { json, list, signedIn, signInUrl } from "./api.js";
import { STUDIO } from "./config.js";

export const TRENDING_RULE = "Stars this week, plus two points for each remix";

export const head = (title, ctx, q = "") => el("div", { class: "head" },
  el("h1", { text: title }),
  searchBox(q, ctx.go),
  el("a", { class: "pill dark", href: STUDIO, title: "Opens 3D Studio, where you share a model you made" }, "Share my work"));

function hero(c, label) {
  const pic = picture(c, "Picture of " + str(c.name));
  pic.classList.add("big");
  pic.append(el("span", { class: "kind", text: label }), el("div", { class: "over" },
    el("div", { class: "who" },
      el("p", null, el("a", { class: "t", href: workLink(c), title: "Open " + str(c.name) }, str(c.name))),
      el("p", { class: "mu sm", text: "by " + makerName(c) }),
      str(c.why) ? el("p", { class: "sm why", text: c.why, title: c.why }) : null),
    stars(c.stars),
    el("a", { class: "pill look push", href: workLink(c), title: "Open it and turn it around in 3D" }, "Look around"),
    el("a", { class: "pill dark", href: remixLink(STUDIO, c.id), title: "Open it in 3D Studio and make your own version" }, "Remix")));
  return pic;
}

function themeBox(t, examples) {
  return el("section", { class: "theme", "aria-label": "This week's theme" },
    el("div", { class: "row" }, el("h2", { text: "This week’s theme" }), el("span", { class: "mu sm push", text: endsWord(t.until) })),
    el("p", { class: "t", text: str(t.title) }),
    el("p", { class: "mu words", text: str(t.words) }),
    examples.length ? el("div", { class: "three" }, examples.slice(0, 3).map((c) => el("a", { class: "pic", href: workLink(c), title: "Open " + str(c.name) }, picture(c, str(c.name)).firstChild))) : null,
    el("a", { class: "pill", href: STUDIO, title: "Opens 3D Studio so you can make something for this theme" }, "Join the theme"));
}

const section = (title, all, items, rule, names) => el("section", { class: "col" },
  el("div", { class: "sec" }, el("h2", { text: title }), rule ? el("span", { class: "mu sm rule-words", text: rule }) : null,
    el("a", { class: "mu push", href: all, title: "See all: " + title }, "See all")),
  grid(items.slice(0, 6), "one-row" + (names ? " names" : "")));

async function front(ctx) {
  const f = state.front;
  const rows = f.rows || {}, featured = cards(rows.featured), trending = cards(rows.trending), fresh = cards(rows.new);
  const month = cards([f.month])[0];
  const big = featured.find((c) => c.why) || featured[0] || month;
  const t = f.theme && str(f.theme.title) ? f.theme : null;
  const examples = t ? cards((await list({ sort: "new", theme: "1" }).catch(() => ({ items: [] }))).items) : [];
  const out = [head("Pick one you like. Make it yours.", ctx)];
  if (big || t) out.push(el("div", { class: "hero" + (big && t ? "" : " one") },
    big ? hero(big, featured.length ? "Featured " + kindOf(big) : "Model of the month") : null,
    t ? themeBox(t, examples) : null));
  if (trending.length) out.push(section("Trending", href("trending"), trending, TRENDING_RULE));
  if (fresh.length) out.push(section("New", href("new"), fresh, "", true));
  if (!trending.length && !fresh.length) out.push(el("p", { class: "mu", text: "Nothing is shared here yet. Yours could be the first: press Share my work." }));
  return { title: "Home", nodes: out };
}

async function results(ctx, q) {
  const r = await search(list, q);
  const out = [head("Search", ctx, q)];
  if (r.how === "exact") out.push(el("h2", { text: "Results for “" + q + "”" }), paged(r, (cursor) => list({ sort: "new", q, cursor })));
  else if (r.how === "none") out.push(el("p", { class: "mu", text: "Nothing is shared here yet, so there is nothing to find." }));
  else out.push(el("h2", { text: SEARCH_HEAD[r.how] }), r.how === "close" ? paged(r, (cursor) => list({ sort: "new", q: r.word, cursor })) : grid(r.items));
  return { title: "Search", nodes: out };
}

const LIST = {
  trending: ["Trending", "trending", TRENDING_RULE], new: ["New", "new", "The newest approved work first"],
  featured: ["Featured", "featured", "Picked by Syok"], remixed: ["Most remixed", "remixed", "The work people made their own the most"],
  things: ["Things", "new", "Single 3D models"],
};
async function chart(ctx, page) {
  const [title, sort, rule] = LIST[page];
  const only = page === "things" ? (j) => ({ ...j, items: cards(j.items).filter((c) => kindOf(c) === "thing") }) : (j) => j;
  const get = async (cursor) => only(await list({ sort, cursor }));
  const first = await get("");
  const nothing = !cards(first.items).length && !first.next;
  return { title, nodes: [head(title, ctx), el("p", { class: "mu", text: rule }), nothing ? el("p", { class: "mu", text: "Nothing here yet." }) : paged(first, get)] };
}

const SOON = { worlds: ["Worlds", "Soon you will be able to share whole places made in Syok Open World."], films: ["Films", "Soon you will be able to share short films here."] };
function soon(ctx, page) {
  const [title, words] = SOON[page];
  return { title, nodes: [el("div", { class: "calm" }, el("h1", { text: title }), el("p", { text: "Soon. " + words }),
    el("a", { class: "pill", href: href("things"), title: "See the 3D models people shared" }, "See Things"))] };
}

const CAT = { animals: "Animals", vehicles: "Vehicles", people: "People", toys: "Toys", home: "Home", game: "Game" };
async function best(ctx) {
  const now = new Date().getFullYear(), out = el("div", { class: "col" });
  let year = now;
  async function show() {
    const j = await json("/awards?year=" + year);
    const items = (Array.isArray(j.items) ? j.items : []).filter((a) => a && cards([a.model]).length);
    const move = (d) => async () => { year += d; try { await show(); } catch (e) { out.replaceChildren(el("p", { class: "err", text: e.message })); year -= d; } };
    out.replaceChildren(
      el("div", { class: "row" }, el("h2", { text: "Winners of " + year }),
        button("← " + (year - 1), "Show the year before", move(-1), "pill small"),
        year < now ? button(year + 1 + " →", "Show the year after", move(1), "pill small") : ""),
      items.length ? el("div", { class: "grid all" }, items.map((a) => el("div", { class: "col" }, el("p", { class: "mu sm", text: CAT[a.category] || str(a.category) }), card(a.model))))
        : el("p", { class: "mu", text: "No winners for " + year + " yet." }));
  }
  await show();
  return { title: "Best of the year", nodes: [head("Best of the year", ctx), out] };
}

async function maker(ctx, name) {
  const j = await json("/at/" + encodeURIComponent(name)), m = j.maker || {}, items = cards(j.items);
  return { title: str(m.name) || name, nodes: [head(str(m.name) || name, ctx),
    str(m.about) ? el("p", { text: m.about }) : null,
    items.length ? grid(items) : el("p", { class: "mu", text: "Nothing shared yet." })] };
}

async function myStars(ctx) {
  if (!signedIn()) return signInFirst("My stars", "Sign in to see the work you starred.");
  const j = await json("/me/stars"), items = cards(j.items);
  return { title: "My stars", nodes: [head("My stars", ctx), items.length ? grid(items) : el("p", { class: "mu", text: "No stars yet. Open a work you like and press the star." })] };
}

export const signInFirst = (title, words) => ({ title, nodes: [el("div", { class: "calm" }, el("h1", { text: title }), el("p", { text: words }),
  el("a", { class: "pill dark", href: signInUrl(), title: "Sign in to Syok AI and come back here" }, "Sign in"))] });

export function browse(route, ctx) {
  if (route.page === "front") return route.q ? results(ctx, route.q) : front(ctx);
  if (route.page === "maker") return maker(ctx, route.maker);
  if (route.page === "best") return best(ctx);
  if (route.page === "stars") return myStars(ctx);
  if (SOON[route.page]) return soon(ctx, route.page);
  return chart(ctx, route.page);
}
