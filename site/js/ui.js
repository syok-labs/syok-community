// Pieces used on more than one page.
import { el, icon, button } from "./dom.js";
import { cards, kindOf, KIND_WORD, makerName, num, str, workLink } from "./cards.js";
import { plural } from "./text.js";
import { searchHref } from "./routes.js";
import { BASE_URL, raw } from "./api.js";
import { PREFIX } from "./config.js";

export const state = { front: null, me: null };
let urls = [];
export function dropPictures() { for (const u of urls) URL.revokeObjectURL(u); urls = []; }

/** Pictures of approved work in an open gallery are for everybody. All others (`own`: my waiting work, the review window) are fetched with the sign-in. */
export function picture(card, alt, n = 0, { own = false } = {}) {
  const holder = el("span", { class: "pic" }), img = el("img", { alt, loading: "lazy" });
  holder.append(img);
  const path = str(card.picture).replace(/\/0$/, "/" + n);
  const none = () => { holder.classList.add("none"); img.alt = ""; holder.dispatchEvent(new Event("nopicture")); };
  img.addEventListener("error", none);
  if (!path.startsWith(PREFIX + "/")) queueMicrotask(none);
  else if (!own && state.front && state.front.open === true) img.src = BASE_URL + path;
  else raw(path.slice(PREFIX.length)).then(async (r) => { if (!r.ok) return none(); const u = URL.createObjectURL(await r.blob()); urls.push(u); img.src = u; }).catch(none);
  return holder;
}

export const stars = (n) => el("span", { class: "ct", title: plural(num(n), "star") }, icon("star"), String(num(n)));

export function card(c, { kind = true } = {}) {
  const pic = picture(c, "Picture of " + str(c.name));
  if (kind) pic.append(el("span", { class: "kind", text: KIND_WORD[kindOf(c)] }));
  return el("a", { class: "card", href: workLink(c), title: "Open " + str(c.name) },
    pic, el("span", { class: "nm", text: str(c.name) }),
    el("span", { class: "by" }, el("span", { text: makerName(c) }), stars(c.stars)));
}
export const grid = (items, cls = "all") => el("div", { class: "grid " + cls }, cards(items).map((c) => card(c)));

/** A grid with "Show more" while the server says there is more. */
export function paged(first, more) {
  const g = grid(first.items), msg = el("p", { class: "err", role: "status" });
  let next = str(first.next) || null;
  const b = button("Show more", "Loads the next works", async () => {
    b.disabled = true; msg.textContent = "";
    try { const j = await more(next); for (const c of cards(j.items)) g.append(card(c)); next = str(j.next) || null; }
    catch (e) { msg.textContent = e.message; }
    b.disabled = false; b.hidden = !next;
  });
  b.hidden = !next;
  return el("div", { class: "col" }, g, msg, el("div", { class: "center" }, b));
}

export function searchBox(value, go) {
  const input = el("input", { type: "search", value, maxlength: "60", placeholder: "Search shared work", "aria-label": "Search shared work", title: "Type plain words, then press Enter" });
  return el("form", { class: "search", role: "search", onsubmit: (e) => { e.preventDefault(); go(searchHref(input.value.trim())); } }, icon("search"), input);
}

export function toast(text, link) {
  const box = document.getElementById("toast");
  const t = el("div", null, el("span", { text }), link ? el("a", { href: link.href, title: link.title }, link.text) : null);
  box.replaceChildren(t);
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.remove(), 8000);
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
