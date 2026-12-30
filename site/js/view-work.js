// One work.
import { el, icon, button } from "./dom.js";
import { picture, toast, copy, grid } from "./ui.js";
import { keepWords, leave, MAX_WORDS, takeWords } from "./handover.js";
import { cards, kindOf, KIND_WORD, makerName, makerLink, num, str, workLink, remixLink } from "./cards.js";
import { plural } from "./text.js";
import { json, raw, send, signedIn, signInUrl, ApiError } from "./api.js";
import { fingerprint, selfContained, MAX_FILE } from "./filecheck.js";
import { STUDIO, LICENCE_URL } from "./config.js";

const seen = new Set();
const KINDS = [["mine", "This is my work"], ["copied", "It copies someone else’s work"], ["unsafe", "It is unsafe or not suitable"],
  ["private", "It shows a private person or private details"], ["brand", "It uses a brand or logo without permission"], ["other", "Something else"]];

const askSignIn = (what) => toast("Sign in to " + what + " this.", { href: signInUrl(), text: "Sign in", title: "Sign in to Syok AI and come back here" });

async function fetchFile(c) {
  const r = await raw("/m/" + c.id + "/file");
  if (!r.ok) { const j = await r.json().catch(() => null); throw new ApiError(str(j && j.message) || "The file could not be fetched. Try again.", r.status); }
  if (Number(r.headers.get("content-length") || 0) > MAX_FILE) throw new Error("This file is too large, so it was not opened.");
  const buf = await r.arrayBuffer();
  if (buf.byteLength > MAX_FILE) throw new Error("This file is too large, so it was not opened.");
  if ((await fingerprint(buf)) !== c.sha256) throw new Error("This file is not the one that was checked, so it was not opened. Please report it.");
  if (!selfContained(buf)) throw new Error("This file is not a complete 3D model, so it was not opened.");
  return buf;
}

function reportDialog(c) {
  const words = el("textarea", { id: "reportWords", maxlength: "500", "aria-label": "Tell us more", title: "Tell Syok what is wrong" });
  const msg = el("p", { class: "err", role: "alert" });
  const hint = el("p", { class: "mu sm", text: "You can add a few words." });
  const radios = KINDS.map(([k, label]) => el("label", { title: label }, el("input", { type: "radio", name: "kind", value: k, onchange: () => { msg.textContent = ""; hint.textContent = k === "mine" ? "Say where your own work can be seen, or how you can show it is yours (at least 20 letters)." : "You can add a few words."; } }), label));
  const go = el("button", { type: "submit", class: "pill dark", title: "Sends your report to Syok" }, "Send report");
  const d = el("dialog", { "aria-labelledby": "reportTitle" }, el("form", { method: "dialog", onsubmit: async (e) => {
    e.preventDefault();
    const kind = d.querySelector("input[name=kind]:checked")?.value, text = words.value.trim();
    if (!kind) { msg.textContent = "Choose what is wrong."; return; }
    if (kind === "mine" && [...text].length < 20) { msg.textContent = "Please write at least 20 letters."; return; }
    go.disabled = true; msg.textContent = "";
    try { await send("POST", "/m/" + c.id + "/report", { kind, words: text }); d.close(); toast("Thank you. Syok will check it."); }
    catch (err) { msg.textContent = err.message; go.disabled = false; }
  } },
    el("h2", { id: "reportTitle", text: "Report this " + KIND_WORD[kindOf(c)].toLowerCase() }),
    el("fieldset", { "aria-label": "What is wrong" }, radios), hint, words, msg,
    el("div", { class: "row" }, go, button("Cancel", "Closes without sending", () => d.close()))));
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
}

export async function workPage(route, ctx) {
  let c, moved = false;
  if (route.id) c = (await json("/m/" + route.id)).model;
  else { const j = await json("/at/" + encodeURIComponent(route.maker) + "/" + encodeURIComponent(route.work)); c = j.model; moved = j.moved === true; }
  if (!cards([c]).length) throw new ApiError("That work was not found.", 404);
  // show the short address by name, also after a move
  const short = workLink(c);
  if ((moved || route.id) && short !== location.pathname) history.replaceState(history.state, "", short);
  if (!seen.has(c.id)) { seen.add(c.id); raw("/m/" + c.id + "/seen", { method: "POST" }).catch(() => {}); }

  const name = str(c.name), maker = makerName(c), kind = KIND_WORD[kindOf(c)];
  let stop = null, gone = false;

  // ---- picture, angles, 3D view
  let cover = picture(c, "Picture of " + name);
  const stage = el("div", { class: "pic stage" });
  const note = el("p", { class: "mu sm", role: "status", hidden: true });
  const say = (text, cls = "mu sm") => { note.className = cls; note.textContent = text; note.hidden = !text; };
  const look = button("Look around", "Loads the 3D file so you can turn it", async () => {
    if (stop) return;
    look.disabled = true; say("Loading the 3D view…");
    try {
      const buf = await fetchFile(c);
      const { startView } = await import("./viewer.js");
      if (gone) return;
      const end = await startView(stage, buf, name);
      if (gone) return end();
      stop = end; cover.hidden = true; back.hidden = false; look.hidden = true;
      say("Drag to turn, scroll or pinch to zoom. Arrow keys turn it too.");
      stage.querySelector("canvas").focus({ preventScroll: true });
    } catch (e) {
      say(e instanceof ApiError || /file/.test(e.message) ? e.message : "The 3D view could not start in this browser. The pictures still work.", "err sm");
    }
    look.disabled = false;
  }, "pill dark");
  const closeView = () => { if (stop) { stop(); stop = null; } cover.hidden = false; back.hidden = true; look.hidden = false; say(""); };
  const back = button("Cover picture", "Closes the 3D view and shows the picture", closeView, "pill");
  back.hidden = true;
  stage.append(cover, el("div", { class: "stagebar" }, look, back));

  const angles = el("div", { class: "angles", role: "group", "aria-label": "Other angles" });
  const pick = (n, b) => {
    closeView();
    const next = picture(c, "Picture of " + name + (n ? ", angle " + n : ""), n);
    cover.replaceWith(next); cover = next;
    for (const x of angles.children) x.setAttribute("aria-pressed", String(x === b));
  };
  for (let n = 0; n < 8; n++) {
    const thumb = picture(c, "", n);
    const b = el("button", { type: "button", title: n ? "Show angle " + n : "Show the cover picture", "aria-label": n ? "Angle " + n : "Cover picture", "aria-pressed": String(!n), onclick: () => pick(n, b) }, thumb.firstChild);
    thumb.addEventListener("nopicture", () => b.remove());
    angles.append(b);
  }

  // ---- star, link, remix
  let starred = c.starred === true, count = num(c.stars);
  const starText = el("span"), star = el("button", { type: "button", class: "pill", onclick: async () => {
    if (!signedIn()) return askSignIn("star");
    star.disabled = true;
    try { const r = await send("POST", "/m/" + c.id + "/star", { on: !starred }); starred = r.starred === true; count = num(r.stars); paint(); }
    catch (e) { if (e.status === 401) askSignIn("star"); else toast(e.message); }
    star.disabled = false;
  } }, icon("star"), starText);
  function paint() {
    starText.textContent = count + (starred ? " · Starred" : "");
    star.setAttribute("aria-pressed", String(starred));
    star.setAttribute("aria-label", (starred ? "Remove your star. " : "Give a star. ") + plural(count, "star"));
    star.title = starred ? "Takes your star back" : "Gives this a star";
  }
  paint();

  const link = location.origin + workLink(c);
  const share = button("Copy link", "Copies the link to this page", async () => toast((await copy(link)) ? "Link copied." : "Copy this link: " + link));
  const creditBox = el("p", { class: "copybox sm", hidden: true, text: str(c.credit) });
  const credit = button("Copy the credit line", "Copies the words that name the maker", async () => {
    if (await copy(str(c.credit))) toast("Credit line copied."); else creditBox.hidden = false;
  }, "line");

  let from = null;
  if (c.remixedFrom) {
    const note2 = str(c.remixedFrom.note) || "another work";
    const id = cards([{ id: c.remixedFrom.id }]).length ? c.remixedFrom.id : "";
    from = el("p", { class: "mu sm" }, "Remixed from ", id ? el("a", { class: "line", href: workLink({ id }), title: "Open the first work" }, note2) : note2);
  }

  // Shared works inside this one: every maker is named, also when the work itself is gone.
  const inside = Array.isArray(c.uses) ? c.uses.filter((x) => x && str(x.note)) : [];
  const parts = inside.length ? el("p", { class: "mu sm", id: "uses" }, "Made with: ", ...inside.flatMap((x, i) => {
    const id = cards([{ id: x.id }]).length ? x.id : "";
    return [i ? ", " : "", id ? el("a", { class: "line", href: workLink({ id }), title: "Open this work" }, str(x.note)) : str(x.note)];
  })) : null;

  // ---- Remix: one sentence, then 3D Studio opens with it filled in
  const wish = el("textarea", { id: "remixSay", maxlength: String(MAX_WORDS), rows: "2", placeholder: "make it a blue robot", title: "One sentence in your own words" });
  if (signedIn()) wish.value = takeWords(c.id);
  const remixForm = el("form", { class: "col", onsubmit: (e) => {
    e.preventDefault();
    if (!signedIn()) { keepWords(c.id, wish.value); return askSignIn("remix"); }
    leave("remix", c.id, wish.value); location.href = remixLink(STUDIO, c.id);
  } }, el("label", { for: "remixSay", text: "What should be different?" }), wish,
    el("div", null, el("button", { type: "submit", class: "pill dark", title: "Opens this work in 3D Studio with your sentence" }, "Remix in 3D Studio")),
    el("p", { class: "mu sm", text: "Nothing is paid until you see the price there and say yes." }));

  const mLink = makerLink(c);
  const side = el("div", { class: "col" },
    el("h1", { text: name }),
    el("p", { class: "row" }, el("span", { class: "av", "aria-hidden": "true", text: maker.charAt(0).toUpperCase() }),
      mLink ? el("a", { href: mLink, class: "line", title: "See all work by " + maker }, maker) : el("span", { text: maker }),
      el("span", { class: "mu", text: kind })),
    str(c.about) ? el("p", { text: c.about }) : null,
    from,
    parts,
    el("div", { class: "row" }, star, el("span", { class: "ct" }, icon("remix"), plural(num(c.remixes), "remix", "remixes")), num(c.used) ? el("span", { class: "ct", title: "People who placed this in something of their own" }, "Used by " + num(c.used)) : null, share),
    el("div", { class: "box" }, el("h2", { text: "Make it yours" }),
      remixForm),
    el("div", { class: "rule" }, el("h2", { text: "You may use this" }),
      el("p", { class: "tick" }, icon("check"), el("span", { text: "Use it, change it and sell what you make, as long as you name " + maker + "." })),
      el("p", { class: "mu sm" }, "Licence: ", el("a", { class: "line", href: LICENCE_URL, target: "_blank", rel: "noopener", title: "Read the full licence" }, str(c.licence) || "CC BY 4.0"), "."),
      credit, creditBox,
      c.mine ? null : el("button", { type: "button", class: "line mu sm row", title: "Tell Syok about a problem", onclick: () => (signedIn() ? reportDialog(c) : askSignIn("report")) }, icon("flag"), "Report this " + kind.toLowerCase())));

  // other work by the same person, under the picture; left out when there is none
  const more = el("section", { class: "col more", hidden: true });
  if (mLink) json("/maker/" + encodeURIComponent(c.maker.id)).then((j) => {
    const others = cards(j.items).filter((x) => x.id !== c.id).slice(0, 5);
    if (!others.length) return;
    more.append(el("div", { class: "sec" }, el("h2", { text: "More by " + maker }), el("a", { class: "mu push", href: mLink, title: "See all work by " + maker }, "See all")), grid(others, "one-row five names"));
    more.hidden = false;
  }).catch(() => {});

  return {
    title: name, kind: kindOf(c),
    nodes: [el("div", { class: "work" }, el("div", { class: "col lead" }, stage, note, angles, more), side)],
    leave: () => { gone = true; closeView(); },
  };
}
