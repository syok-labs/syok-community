// My shared work and my username.
import { el, button } from "./dom.js";
import { picture, toast } from "./ui.js";
import { cards, makerLink, num, remixLink, str, workLink } from "./cards.js";
import { plural, STATE_WORD, waitingFor } from "./text.js";
import { json, send, signedIn } from "./api.js";
import { head, signInFirst } from "./view-browse.js";
import { STUDIO } from "./config.js";
import { href } from "./routes.js";
import { leave } from "./handover.js";

function username(profile) {
  const box = el("div", { class: "col" });
  function show(p) {
    if (!p) {
      const make = button("Give me a username", "Syok makes a name for you; you can change it", async () => {
        make.disabled = true;
        try { show((await send("POST", "/me")).profile); } catch (e) { toast(e.message); make.disabled = false; }
      });
      box.replaceChildren(el("div", { class: "row" }, el("span", { text: "You have no username yet." }), make));
      return;
    }
    const page = makerLink({ maker: p });
    box.replaceChildren(el("div", { class: "row" }, el("span", { class: "mu", text: "Your username:" }),
      page ? el("a", { class: "line", href: page, title: "See your public page" }, str(p.name)) : el("b", { text: str(p.name) }),
      button("Change", "Change your username", () => edit(p), "pill small")));
  }
  function edit(p) {
    const name = el("input", { class: "field", id: "uName", value: str(p.name), maxlength: "30", title: "2 to 30 letters and numbers" });
    const about = el("input", { class: "field", id: "uAbout", value: str(p.about), maxlength: "300", title: "One line about you (you may leave it empty)" });
    const msg = el("p", { class: "err", role: "alert" });
    const save = el("button", { type: "submit", class: "pill dark small", title: "Saves your username" }, "Save");
    box.replaceChildren(el("form", { class: "box", onsubmit: async (e) => {
      e.preventDefault(); save.disabled = true; msg.textContent = "";
      try { show((await send("PUT", "/me", { name: name.value, about: about.value })).profile); toast("Saved."); }
      catch (err) { msg.textContent = err.message; save.disabled = false; }
    } }, el("label", { for: "uName", text: "Username" }), name, el("label", { for: "uAbout", text: "About you" }), about, msg,
      el("div", { class: "row" }, save, button("Cancel", "Keeps the old name", () => show(p), "pill small"))));
    name.focus();
  }
  show(profile);
  return box;
}

function item(c, removed) {
  const state = str(c.state), name = str(c.name), open = state === "approved" || state === "retired";
  const actions = el("div", { class: "row" });
  const ask = () => {
    const yes = button("Yes, remove it", "Takes it out of the gallery for good", async () => {
      yes.disabled = true;
      try { await send("DELETE", "/m/" + c.id); toast("Removed."); removed(row); }
      catch (e) { toast(e.message); yes.disabled = false; }
    }, "pill dark small");
    const no = button("Keep it", "Does nothing", () => { actions.replaceChildren(...first); start.focus(); }, "pill small");
    actions.replaceChildren(el("span", { text: "Remove “" + name + "” from the gallery?" }), yes, no);
    no.focus();
  };
  const start = button("Remove", "Take this out of the gallery", ask, "pill small");
  // Sent with the card only for a work that can be repaired.
  const fix = str(c.fix) ? el("a", { class: "pill dark small", href: remixLink(STUDIO, c.id), title: "Opens it in 3D Studio with what is wrong already filled in. You see the price before anything is made", onclick: () => leave("fix", c.id) }, "Fix it for me") : null;
  const first = fix ? [fix, start] : [start];
  actions.append(...first);
  const pic = picture(c, "Picture of " + name, 0, { own: !open });
  const facts = [plural(num(c.seen), "view"), plural(num(c.stars), "star"), plural(num(c.remixes), "remix", "remixes"), num(c.used) ? "used by " + num(c.used) : ""].filter(Boolean).join(" · ");
  const row = el("div", { class: "mine" }, pic, el("div", { class: "col" },
    el("div", { class: "row" }, open ? el("a", { class: "nm line", href: workLink(c), title: "Open " + name }, name) : el("b", { text: name }),
      el("span", { class: "state " + (STATE_WORD[state] ? state : ""), text: STATE_WORD[state] || "Waiting" })),
    state === "pending" && c.waitingSince ? el("p", { class: "sm", text: waitingFor(c.waitingSince) }) : null,
    str(c.reason) ? el("p", { class: "sm", text: c.reason }) : null,
    el("p", { class: "mu sm", text: facts }), actions));
  return row;
}

export async function minePage(ctx) {
  if (!signedIn()) return signInFirst("My shared work", "Sign in to see what you shared.");
  const [mine, me, theme] = await Promise.all([json("/mine"), json("/me"), json("/theme").catch(() => ({}))]);
  const items = cards(mine.items);
  const empty = el("p", { class: "mu", hidden: items.length > 0 }, "You have not shared anything yet. ", el("a", { class: "line", href: STUDIO, title: "Opens 3D Studio" }, "Make something in 3D Studio"), ".");
  const box = el("div", { class: "col" });
  for (const c of items) box.append(item(c, (row) => { row.remove(); if (!box.children.length) empty.hidden = false; }));
  return { title: "My shared work", nodes: [head("My shared work", ctx), username(me.profile),
    theme.pick ? el("p", { class: "note" }, "“" + str(theme.pick.name) + "” won the weekly theme. ", el("a", { class: "line", href: href("theme"), title: "Choose one of three themes" }, "Pick the next theme"), ".") : null, box, empty] };
}
