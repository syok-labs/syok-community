// This week's theme: what to make, the works in it, how to enter, and the winner's choice of the next theme.
import { el, button } from "./dom.js";
import { grid, picture, toast } from "./ui.js";
import { cards, makerName, str, workLink } from "./cards.js";
import { href } from "./routes.js";
import { endsWord, enterWord, plural, takesEntries } from "./text.js";
import { json, send, signedIn, signInUrl } from "./api.js";
import { STUDIO } from "./config.js";
import { leaveTheme } from "./handover.js";

const RULES = ["One work each. You can swap it for another one until entries close.", "The work with the most stars wins. Everybody who is signed in can give stars.", "The winner is Featured and picks the next theme."];

export const joinLink = (words = "Join the theme") => el("a", { class: "pill dark", href: STUDIO, title: "Opens 3D Studio so you can make something for this theme", onclick: leaveTheme }, words);

const lastWinner = (w) => {
  const c = w && cards([w.model])[0];
  return c ? el("p", { class: "sm" }, "Last winner: ", el("a", { class: "line", href: workLink(c), title: "Open " + str(c.name) }, str(c.name)), " by " + makerName(c)) : null;
};

/** The box on the front page. Between two themes it says that the winner is choosing. */
export function themeBox(t, winner, examples, choosing) {
  if (!t) return el("section", { class: "theme", "aria-label": "The weekly theme" }, el("h2", { text: "The weekly theme" }),
    el("p", { class: "t", text: choosing ? "The next theme starts soon" : "No theme just now" }), choosing ? el("p", { class: "mu words", text: "The winner of the last one may choose it." }) : null, lastWinner(winner),
    el("a", { class: "pill", href: href("theme"), title: "Winners and rules" }, "See the winners"));
  const open = takesEntries(t);
  return el("section", { class: "theme", "aria-label": "This week’s theme" },
    el("div", { class: "row" }, el("h2", { text: "This week’s theme" }), el("span", { class: "mu sm push", text: open ? enterWord(t.enterBy) : endsWord(t.until) })),
    el("p", { class: "t" }, el("a", { href: href("theme"), title: "See this theme" }, str(t.title))),
    el("p", { class: "mu words", text: str(t.words) }),
    examples.length ? el("div", { class: "three" }, examples.slice(0, 3).map((c) => el("a", { class: "pic", href: workLink(c), title: "Open " + str(c.name) }, picture(c, str(c.name)).firstChild))) : null,
    lastWinner(winner),
    open ? joinLink() : el("a", { class: "pill", href: href("theme"), title: "See the works and give your star" }, "Star the ones you like"));
}

function pickBox(p, again) {
  const msg = el("p", { class: "err", role: "alert" });
  const all = p.choices.map((c) => el("div", { class: "pick" }, el("b", { text: str(c.title) }), el("p", { class: "mu sm", text: str(c.words) }),
    button("Choose this one", "Starts this theme now", async () => {
      for (const x of box.querySelectorAll("button")) x.disabled = true;
      msg.textContent = "";
      try { await send("POST", "/theme/pick", { key: c.key }); toast("The new theme has started."); await again(); }
      catch (e) { msg.textContent = e.message; for (const x of box.querySelectorAll("button")) x.disabled = false; }
    }, "pill small")));
  const box = el("section", { class: "box", id: "pickBox" }, el("h2", { text: "“" + str(p.name) + "” won. You pick the next theme." }),
    el("p", { text: "Choose one of these three. If you do not choose within a day, Syok does." }), el("div", { class: "picks" }, all), msg);
  return box;
}

function myEntry(m, mine, again) {
  const entry = m.entry, box = el("section", { class: "box", id: "myEntry" });
  box.append(el("h2", { text: "Your entry" }), el("p", { text: entry ? "“" + str(entry.name) + "” is in this theme." : "You have not entered a work yet." }));
  if (!m.takesEntries) { box.append(el("p", { class: "mu sm", text: "This theme takes no more entries." })); return box; }
  const works = cards(mine).filter((c) => m.can.includes(c.id) && c.id !== (entry && entry.id));
  if (!works.length) { box.append(el("p", { class: "mu sm", text: "Make something for the theme and share it. In the Share window, tick “Enter this week’s theme”." }), el("div", { class: "row" }, joinLink(entry ? "Make another one" : "Join the theme"))); return box; }
  const list = el("select", { class: "field", id: "enterWhich", title: "Your works shared since this theme started" }, works.map((c) => el("option", { value: c.id }, str(c.name))));
  const msg = el("p", { class: "err", role: "alert" });
  const go = button(entry ? "Swap it" : "Enter it", entry ? "Takes the place of your entry" : "Puts this work in the theme", async () => {
    go.disabled = true; msg.textContent = "";
    try { await send("POST", "/theme/enter", { id: list.value }); toast("Your work is in the theme."); await again(); }
    catch (e) { msg.textContent = e.message; go.disabled = false; }
  }, "pill dark small");
  box.append(el("label", { for: "enterWhich", text: entry ? "Swap it for another work of yours" : "Enter a work you shared this week" }), el("div", { class: "row" }, list, go), msg,
    el("p", { class: "mu sm", text: "Visitors see your work in the theme once it is approved." }));
  return box;
}

export async function themePage() {
  const out = el("div", { class: "col themepage" });
  async function show() {
    const j = await json("/theme"), t = j.theme, items = cards(j.entries);
    const mine = j.mine && j.mine.can.length ? (await json("/mine").catch(() => ({ items: [] }))).items : [];
    const past = (Array.isArray(j.past) ? j.past : []).filter((p) => p && cards([p.model]).length);
    const open = t && takesEntries(t);
    out.replaceChildren(...[
      j.pick ? pickBox(j.pick, show) : null,
      el("div", { class: "head" }, el("div", null, el("p", { class: "mu", text: t ? "This week’s theme" : "The weekly theme" }), el("h1", { text: t ? str(t.title) : j.choosing ? "The next theme starts soon" : "No theme just now" }), t ? el("p", { text: str(t.words) }) : null), open ? joinLink() : null),
      t ? el("p", { class: "mu", text: [open ? enterWord(t.enterBy) : "Entries are closed", endsWord(t.until), plural(items.length, "work")].filter(Boolean).join(" · ") }) : null,
      el("ol", { class: "rules" }, RULES.map((r) => el("li", { text: r }))),
      el("p", { class: "mu sm", text: "A theme runs until Sunday. Entries close two days earlier. Days end at midnight UTC." }),
      t && j.mine ? myEntry(j.mine, mine, show) : t && open && !signedIn() ? el("p", null, el("a", { class: "line", href: signInUrl(), title: "Sign in to Syok AI and come back here" }, "Sign in"), " to enter a work or give stars.") : null,
      t ? el("section", { class: "col" }, el("h2", { text: "Works in this theme" }), items.length ? grid(items) : el("p", { class: "mu", text: "No work is in this theme yet. Yours could be the first." })) : null,
      past.length ? el("section", { class: "col" }, el("h2", { text: "Winners" }), el("div", { class: "grid all" }, past.map((p) => el("div", { class: "col" }, el("p", { class: "mu sm", text: str(p.title) }), grid([p.model], "single"))))) : null,
    ].filter(Boolean));
  }
  await show();
  return { title: "This week’s theme", nodes: [out] };
}
