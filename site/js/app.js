// The shell: header, side menu, addresses, loading and errors.
import { el, icon, button } from "./dom.js";
import { parse, href, BASE } from "./routes.js";
import { json, signedIn, signInUrl } from "./api.js";
import { state, dropPictures } from "./ui.js";
import { browse } from "./view-browse.js";
import { workPage } from "./view-work.js";
import { minePage } from "./view-mine.js";
import { reviewPage } from "./view-review.js";
import { themePage } from "./view-theme.js";
import { collectionPage, collectionsPage } from "./view-collections.js";
import { APP, STUDIO } from "./config.js";

const html = document.documentElement, $ = (id) => document.getElementById(id);
const phone = window.matchMedia("(max-width:820px)");
let header = null, crumbs = [], leave = null, turn = 0, askedAt = 0, wasIn = signedIn();

// ---------------------------------------------------------------- the pane
let wide = true, drawer = false;
try { wide = localStorage.getItem("sc.pane") !== "off"; } catch { /* storage may be blocked */ }
const paneOpen = () => (phone.matches ? drawer : wide);
function applyPane() {
  html.classList.toggle("nopane", !phone.matches && !wide);
  html.classList.toggle("drawer", phone.matches && drawer);
  $("shade").hidden = !(phone.matches && drawer);
  const b = $("ownToggle");
  if (b) b.setAttribute("aria-expanded", String(paneOpen()));
  header?.refresh();
}
function setPane(on) {
  if (phone.matches) drawer = on;
  else { wide = on; try { localStorage.setItem("sc.pane", on ? "on" : "off"); } catch { /* ok */ } }
  applyPane();
  if (phone.matches && on) $("side").querySelector("a")?.focus();
}
$("shade").addEventListener("click", () => setPane(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && phone.matches && drawer) setPane(false); });
phone.addEventListener("change", () => { drawer = false; applyPane(); });

// ---------------------------------------------------------------- menus
const MENU = [
  ["", "Home", "home", "The front page"], ["worlds", "Worlds", "globe", "Whole places. Coming soon", true], ["things", "Things", "box", "Single 3D models"], ["films", "Films", "film", "Short films. Coming soon", true],
  ["theme", "This week’s theme", "cup", "What people make this week, and how to join"],
  ["collections", "Collections", "shelf", "Works for a season or a festival"],
  "Charts",
  ["trending", "Trending", "trend", "Popular this week"], ["new", "New", "plus", "The newest work"], ["featured", "Featured", "mark", "Picked by Syok"], ["remixed", "Most remixed", "remix", "Remixed the most"], ["best", "Best of the year", "cup", "Yearly winners"],
  "Mine",
  ["mine", "My shared work", "up", "What you shared and where it stands"], ["stars", "My stars", "star", "Work you starred"],
];
function drawMenus(current, open) {
  const on = (p) => (p === current ? "page" : null);
  const side = $("side"), tabs = $("tabs"), bottom = $("bottom");
  side.replaceChildren();
  tabs.replaceChildren(); bottom.replaceChildren();
  if (open) {
    for (const m of [...MENU, ...(state.front?.founder ? ["Syok", ["review", "Review", "shield", "Works waiting for your yes or no"]] : [])]) {
      if (typeof m === "string") { side.append(el("div", { class: "group", text: m })); continue; }
      const [page, label, ic, title, soon] = m;
      if (page === "collections" && !state.front?.collections?.any) continue; // nothing to look at yet
      side.append(el("a", { class: "nav" + (soon ? " dim" : ""), href: href(page), title, "aria-current": on(page) }, icon(ic), label, soon ? el("span", { class: "soon", text: "Soon" }) : null));
    }
    for (const [page, label, title, soon] of [["", "All", "The front page"], ["worlds", "Worlds", "Coming soon", true], ["things", "Things", "Single 3D models"], ["films", "Films", "Coming soon", true]])
      tabs.append(el("a", { href: href(page), title, "aria-current": on(page) }, label, soon ? el("span", { class: "sm", text: "soon" }) : null));
    bottom.append(
      el("a", { href: href(), title: "Look at shared work", "aria-current": current !== "mine" && current !== "stars" ? "page" : null }, "Explore"),
      el("a", { href: STUDIO, title: "Make and share a model in 3D Studio" }, "Share"),
      el("a", { href: href("mine"), title: "Your shared work", "aria-current": current === "mine" || current === "stars" ? "page" : null }, "Mine"));
  }
  side.append(el("a", { class: "nav acct", href: signedIn() ? APP : signInUrl(), title: signedIn() ? "Your Syok AI account" : "Sign in to Syok AI and come back here" },
    el("span", { class: "av", "aria-hidden": "true", text: signedIn() ? "✓" : "?" }), signedIn() ? "Account" : "Sign in"));
}

// ---------------------------------------------------------------- header
function mountHeader() {
  if (window.SyokHeader) {
    try {
      header = window.SyokHeader.mount({
        tool: "community", name: "Community", theme: "light", vars: { side: "#f9f9f7" }, bridge: window.SyokStudioBridge,
        path: () => crumbs,
        pane: { open: paneOpen, toggle: () => setPane(!paneOpen()), width: () => (phone.matches ? 0 : 236) },
      });
      return;
    } catch { /* the page's own bar is used */ }
  }
  $("top").append(el("header", { class: "bar" },
    el("button", { type: "button", class: "icon", id: "ownToggle", title: "Show or hide the side menu", "aria-label": "Show or hide the side menu", "aria-controls": "side", onclick: () => setPane(!paneOpen()) }, icon("panel")),
    el("a", { href: href(), title: "Community front page" }, el("b", { text: "Community" }))));
}

// ---------------------------------------------------------------- pages
const NAV_OF = { front: "", things: "things", work: "things", maker: "things", collection: "collections" };
const calm = (title, words, ...more) => el("div", { class: "calm" }, el("h1", { text: title }), el("p", { text: words }), more);

async function render(focus) {
  const mine = ++turn, route = parse(location.pathname, location.search), main = $("main");
  leave?.(); leave = null;
  dropPictures();
  document.querySelectorAll("dialog").forEach((d) => d.close());
  main.replaceChildren(el("p", { class: "mu", role: "status", text: "Loading…" }));
  const current = route.page in NAV_OF ? NAV_OF[route.page] : route.page;
  let page, front;
  try {
    // the front page always asks again; other pages reuse an answer less than a minute old
    front = route.page !== "front" && state.front && Date.now() - askedAt < 60_000 ? state.front : await json("/");
    if (mine !== turn) return;
    if (front !== state.front) askedAt = Date.now();
    state.front = front;
    if (route.page === "review" && !front.founder) { drawMenus(current, front.open === true); page = await reviewPage(); }
    else if (front.open !== true && !front.founder) {
      drawMenus(current, false);
      page = { title: "Opening soon", nodes: [calm("Opening soon", "Syok Community is a place to share 3D work and make it your own. It is not open yet. Please come back soon.",
        el("a", { class: "pill dark", href: STUDIO, title: "Make something while you wait" }, "Try 3D Studio"))] };
    } else {
      drawMenus(current, true);
      if (route.page === "notfound") page = { title: "Not found", nodes: [calm("Page not found", "There is nothing at this address.", el("a", { class: "pill", href: href(), title: "Go to the front page" }, "Go to Home"))] };
      else if (route.page === "work") page = await workPage(route, { go });
      else if (route.page === "mine") page = await minePage({ go });
      else if (route.page === "review") page = await reviewPage();
      else if (route.page === "theme") page = await themePage();
      else if (route.page === "collections") page = await collectionsPage();
      else if (route.page === "collection") page = await collectionPage(route.id);
      else page = await browse(route, { go });
      if (front.open !== true) page.nodes.unshift(el("p", { class: "note", text: "Only you can see this. The gallery is not open yet." }));
    }
  } catch (e) {
    if (mine !== turn) return;
    if (!front) drawMenus(current, true);
    const missing = e && e.status === 404;
    const known = e && typeof e.status === "number";
    if (!known) console.error(e);
    page = { title: missing ? "Not found" : "Something went wrong", nodes: [calm(missing ? "Not found" : "Something went wrong", known ? e.message : "This page could not be shown. Try again.",
      el("div", { class: "row" }, missing ? null : button("Try again", "Loads this page again", () => render(true), "pill dark", { id: "retry" }),
        el("a", { class: "pill", href: href(), title: "Go to the front page" }, "Go to Home")))] };
  }
  if (mine !== turn) { page.leave?.(); return; }
  leave = page.leave || null;
  main.replaceChildren(...page.nodes.filter(Boolean));
  document.title = page.title + " · Syok Community";
  const kind = page.kind === "world" ? ["worlds", "Worlds"] : page.kind ? ["things", "Things"] : null;
  crumbs = [...(kind ? [{ t: kind[1], run: () => go(href(kind[0])) }] : []), { t: page.title }];
  header?.refresh();
  if (focus) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
}

function go(to) {
  drawer = false; applyPane();
  if (to !== location.pathname + location.search) history.pushState(null, "", to);
  render(true);
}
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.("a[href]");
  if (!a || a.target || a.closest("#syh, #syhDlg") || a.classList.contains("skip")) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || (u.pathname !== BASE && !u.pathname.startsWith(BASE + "/"))) return;
  e.preventDefault();
  go(u.pathname + u.search);
});
window.addEventListener("popstate", () => render(true));
// signing in or out in another tab
window.addEventListener("storage", () => {
  if (signedIn() === wasIn) return; // a renewed sign-in is not a change
  wasIn = !wasIn; state.front = null; render(false);
});

mountHeader();
applyPane();
render(false);
