// The Collections tab of Syok's review window: make a collection, give it days, and pick its works. Showing and hiding goes by the days alone.
import { el, button } from "./dom.js";
import { picture } from "./ui.js";
import { cards, makerName, num, str, workLink } from "./cards.js";
import { collectionHref } from "./routes.js";
import { daysWord, plural } from "./text.js";
import { json, list, send } from "./api.js";
import { coming, findWords } from "./seasons.js";

const STATE = { now: ["Showing now", "approved"], soon: ["Coming", "pending"], over: ["Over", ""] };
const UTC_HERE = new Date(Date.UTC(2027, 0, 1)).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const post = (body) => send("POST", "/review/collections", body);

/** Fills `body`. `still()` is false when another tab was opened meanwhile. */
export async function collectionsTab(body, still) {
  let all = (await json("/review/collections")).items || [], open = null;
  if (!still()) return;
  const paint = (...nodes) => { if (still()) body.replaceChildren(...nodes.filter(Boolean)); };
  const back = (...more) => el("div", { class: "row" }, button("← All collections", "Back to the list", overview, "pill small"), more);

  function overview() {
    open = null;
    const fresh = coming().filter((s) => !s.run || !all.some((c) => c.title === s.title && c.from <= s.run.until && c.until >= s.run.from));
    paint(
      el("section", { class: "box" }, el("h2", { text: "Make a collection" }),
        el("p", { class: "mu sm", text: "Choose an occasion. The title, the sentence and the days are filled in, and you can change them." }),
        el("div", { class: "row", id: "rcNew" }, fresh.map((s) => button(s.title, s.run ? "Next: " + daysWord(s.run.from, s.run.until) : "You type the days", () => edit({ title: s.title, words: s.words, ...(s.run || {}) }), "pill small")),
          button("Something else", "Start with an empty form", () => edit({}), "pill small"))),
      el("section", { class: "col" }, el("h2", { text: "Your collections" }), all.length ? all.map((c) => {
        const [word, cls] = c.state === "now" && !num(c.count) ? ["Empty", "pending"] : STATE[c.state] || STATE.over;
        return el("div", { class: "mine" }, cards(c.items)[0] ? picture(cards(c.items)[0], "", 0, { own: true }) : null, el("div", { class: "col grow" },
          el("div", { class: "row" }, el("b", { text: str(c.title) }), el("span", { class: "state " + cls, text: word })),
          el("p", { class: "mu sm", text: daysWord(c.from, c.until) + " · " + plural(num(c.count), "work") }),
          num(c.count) ? null : el("p", { class: "sm", text: "Visitors see it only when it has a work." }),
          el("div", { class: "row" }, button("Change", "Change its words, its days and its works", () => load(c), "pill small"))));
      }) : el("p", { class: "mu", text: "You have made none yet." })));
  }
  /** The list holds a few works of each; all of them come with the collection itself. */
  async function load(c) {
    open = c; paint(el("p", { class: "mu", role: "status", text: "Loading…" }));
    try { const r = await json("/collections/" + c.id); if (open === c) { keep(r.collection); edit(r.collection); } }
    catch (x) { if (open === c) paint(back(), el("p", { class: "err", role: "alert", text: x.message })); }
  }
  const keep = (c) => { all = [c, ...all.filter((x) => x.id !== c.id)].sort((a, b) => (a.from < b.from ? 1 : -1)); };

  function edit(c) {
    open = c;
    const field = (id, value, more) => el("input", { class: "field", id, value: str(value), ...more });
    const title = field("rcT", c.title, { maxlength: "60", title: "A short title", required: true }), words = field("rcW", c.words, { maxlength: "200", title: "One sentence for visitors", required: true });
    const from = field("rcF", c.from, { type: "date", title: "The first day visitors see it", required: true }), until = field("rcU", c.until, { type: "date", title: "The last day it is on the front page", required: true });
    const msg = el("p", { role: "status" }), save = el("button", { type: "submit", class: "pill dark small", title: c.id ? "Keeps your changes" : "Then you pick the works" }, c.id ? "Save" : "Save, then pick works");
    const form = el("form", { class: "box", onsubmit: async (e) => {
      e.preventDefault(); save.disabled = true; msg.textContent = "";
      try { const r = await post({ ...(c.id ? { id: c.id } : {}), title: title.value, words: words.value, from: from.value, until: until.value }); keep(r.collection); if (open === c) { edit(r.collection); document.getElementById("rcSaid")?.replaceChildren("Saved."); } }
      catch (x) { msg.className = "err"; msg.textContent = x.message; save.disabled = false; }
    } }, el("h2", { text: c.id ? "The words and the days" : "A new collection" }),
      el("label", { for: "rcT", text: "Title" }), title, el("label", { for: "rcW", text: "One sentence for visitors" }), words,
      el("div", { class: "row" }, el("label", { for: "rcF", text: "First day" }), from, el("label", { for: "rcU", text: "Last day" }), until),
      el("p", { class: "mu sm", text: (c.from || c.id ? "" : "This occasion moves each year, or is your own: choose the days. ") + "It comes to the front page on the first day and leaves after the last one, by itself. Days begin and end at midnight UTC, " + UTC_HERE + " your time. Its own page stays." }),
      el("div", { class: "row" }, save, el("span", { class: "mu sm", id: "rcSaid", role: "status" })), msg);
    if (!c.id) return paint(back(), form);

    const inside = el("div", { class: "col" }), found = el("div", { class: "col" }), said = el("p", { class: "err", role: "alert" }), box = el("input", { class: "field", type: "search", maxlength: "60", "aria-label": "Search the approved works", title: "Type plain words" });
    let now = cards(c.items), offers = [], asked = 0;
    const line = (w, label, tip, on) => el("div", { class: "mine" }, picture(w, "Picture of " + str(w.name), 0, { own: true }), el("div", { class: "col grow" },
      el("div", { class: "row" }, el("a", { class: "nm line", href: workLink(w), title: "Open " + str(w.name) }, str(w.name)), el("span", { class: "mu", text: "by " + makerName(w) })),
      el("div", { class: "row" }, button(label, tip, async (e) => {
        const b = e.currentTarget; b.disabled = true; said.textContent = "";
        try { const r = await post({ id: c.id, model: w.id, on }); keep(r.collection); if (open === c) { now = cards(r.collection.items); lists(); } }
        catch (x) { said.textContent = x.message; b.disabled = false; }
      }, "pill small"))));
    const lists = () => {
      const has = new Set(now.map((w) => w.id)), rest = offers.filter((w) => !has.has(w.id));
      inside.replaceChildren(el("h2", { text: "In this collection: " + now.length }), ...(now.length ? now.map((w) => line(w, "Take it out", "Removes it from this collection only", false)) : [el("p", { class: "mu", text: "Nothing yet. Visitors see the collection only when it has a work." })]));
      found.replaceChildren(...(rest.length ? rest.map((w) => line(w, "Put it in", "Adds it to this collection", true)) : [el("p", { class: "mu", text: offers.length ? "All of them are in." : "No approved work fits these words." })]));
    };
    const look = async (terms) => {
      const mine = ++asked;
      said.textContent = ""; found.replaceChildren(el("p", { class: "mu", role: "status", text: "Searching…" }));
      try {
        const got = (await Promise.all(terms.map((q) => list({ sort: "new", q })))).flatMap((j) => cards(j.items).slice(0, 12)), once = new Map(got.map((w) => [w.id, w]));
        if (open !== c || mine !== asked) return; // a newer search is on its way
        offers = [...once.values()].slice(0, 24); lists();
      } catch (x) { if (open === c && mine === asked) found.replaceChildren(el("p", { class: "err", text: x.message })); }
    };
    const remove = button("Delete this collection", "Deletes the collection. The works stay in the gallery", () => {
      const yes = button("Yes, delete it", "This can not be undone", async () => { yes.disabled = true; try { await post({ id: c.id, clear: true }); all = all.filter((x) => x.id !== c.id); if (open === c) overview(); } catch (x) { said.textContent = x.message; yes.disabled = false; } }, "pill small");
      const ask = el("span", { class: "row" }, el("span", { text: "Delete “" + str(c.title) + "”? Its works stay in the gallery." }), yes, button("Keep it", "Closes this question", () => ask.replaceWith(remove), "pill small"));
      remove.replaceWith(ask);
    }, "pill small");
    paint(back(el("a", { class: "pill small", href: collectionHref(c.id), title: "Opens the page visitors see" }, "See its page")), form, said, inside,
      el("section", { class: "col" }, el("h2", { text: "Works that may fit" }),
        el("form", { class: "row", onsubmit: (e) => { e.preventDefault(); const q = box.value.trim(); look(q ? [q] : findWords(c.title, c.words)); } }, box, el("button", { type: "submit", class: "pill small", title: "Looks in the approved works" }, "Search")), found),
      el("div", { class: "row" }, remove));
    lists(); look(findWords(c.title, c.words));
  }
  overview();
}
