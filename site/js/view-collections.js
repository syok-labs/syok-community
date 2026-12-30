// Seasonal collections: the shelf on the front page, all collections, and one collection. Syok picks the works.
import { el } from "./dom.js";
import { grid, picture } from "./ui.js";
import { cards, num, str } from "./cards.js";
import { collectionHref, href } from "./routes.js";
import { daysWord, endsWord, plural } from "./text.js";
import { json } from "./api.js";
import { STUDIO } from "./config.js";

/** Collections with an address and at least one work, whatever the server sent. */
export const good = (list) => (Array.isArray(list) ? list.filter((c) => c && collectionHref(c.id) && str(c.title) && cards(c.items).length) : []);
const when = (c) => (c.state === "now" ? endsWord(c.until) : daysWord(c.from, c.until));
const facts = (c) => [when(c), plural(num(c.count), "work")].filter(Boolean).join(" · ");

export const shelf = (c) => el("section", { class: "col shelf", "data-collection": c.id },
  el("div", { class: "sec" }, el("h2", { text: str(c.title) }), el("span", { class: "mu sm rule-words", text: [str(c.words), endsWord(c.until)].filter(Boolean).join(" ") }),
    el("a", { class: "mu push", href: collectionHref(c.id), title: "See all: " + str(c.title) }, "See all")),
  grid(cards(c.items).slice(0, 6), "one-row"));

function tile(c) {
  const four = el("span", { class: "quad" }, cards(c.items).slice(0, 4).map((w) => picture(w, "")));
  return el("a", { class: "card", href: collectionHref(c.id), title: "Open the collection " + str(c.title) }, four,
    el("span", { class: "nm", text: str(c.title) }), el("span", { class: "mu sm", text: facts(c) }));
}

export async function collectionsPage() {
  const items = good((await json("/collections")).items);
  return { title: "Collections", nodes: [
    el("div", { class: "head" }, el("h1", { text: "Collections" })),
    el("p", { class: "mu", text: "Works that belong together, picked by Syok for a season or a festival." }),
    items.length ? el("div", { class: "grid all" }, items.map(tile)) : el("p", { class: "mu", text: "There is no collection yet." })] };
}

export async function collectionPage(id) {
  const c = (await json("/collections/" + encodeURIComponent(id))).collection || {}, items = cards(c.items);
  return { title: str(c.title) || "Collection", nodes: [
    el("div", { class: "head" }, el("div", { class: "titled" }, el("h1", { text: str(c.title) }), el("p", { text: str(c.words) })),
      el("a", { class: "pill", href: href("collections"), title: "See every collection" }, "All collections"),
      el("a", { class: "pill dark", href: STUDIO, title: "Opens 3D Studio, where you share a model you made" }, "Share my work")),
    c.state === "soon" ? el("p", { class: "note", text: "Only you can see this. Visitors see it from the first day." }) : null,
    el("p", { class: "mu", text: facts(c) + ". Syok picks the works. Share yours, and it may be chosen." }),
    items.length ? grid(items) : el("p", { class: "mu", text: "No work is in this collection just now." })] };
}
