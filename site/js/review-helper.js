// The founder allows a helper (Claude's workspace) to bring in finished starter models, or to make test calls for the judges' exam (&for=test).
// Shown only when the review page is opened with the helper's link.
import { el, button } from "./dom.js";
import { json, send } from "./api.js";
import { num } from "./cards.js";
import { codeIn, isTest } from "./review.js";

const clock = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** 1,000 neurons cost US$0.011. */
const dollars = (neurons) => (Math.ceil((num(neurons) * 0.011) / 10) / 100).toFixed(2);

/** `reload` shows the waiting works again. Null when the page was not opened with such a link. */
export function helperBox(search, reload) {
  const code = codeIn(search), test = isTest(search);
  if (!code) return null;
  const box = el("section", { class: "box", id: "helperBox" }), msg = el("p", { class: "err", role: "alert" });
  const act = (label, title, run, cls) => { const b = button(label, title, async () => { b.disabled = true; msg.textContent = ""; try { await run(); } catch (e) { msg.textContent = e.message; b.disabled = false; } }, cls); return b; };
  const set = (value) => async () => paint(mine(await send("POST", "/review/helper", { code: value, ...(test ? { kind: "test" } : {}) })));
  const mine = (j) => (test ? j.test : j.pass);
  function paint(pass) {
    const on = pass && pass.code === code;
    if (test) return box.replaceChildren(...(on ? [
      el("h2", { text: "Claude may make test calls until " + clock(pass.until) }),
      el("p", { text: "Tell Claude in your chat that you pressed Allow. Left to spend: at most US$" + dollars(pass.left) + "." }),
      el("div", { class: "row" }, act("Show what is left", "Asks the server again", async () => paint(mine(await json("/review/helper"))), "pill small"), act("End it now", "Claude can make no more test calls", set(null), "pill small")), msg,
    ] : [
      el("h2", { text: "Let Claude test the judges?" }),
      el("p", { text: "For eight hours, Claude can ask Cloudflare's AIs about pictures, to find three judges that pass the exam. It costs at most US$3 on your Cloudflare account, and Syok's server stops it there. It can not see, approve, change or delete anything. Press Allow only if Claude gave you this link in your own chat, with these last six letters and numbers: " + code.slice(-6) + ". An earlier permission of this kind ends." }),
      el("div", { class: "row" }, act("Allow, at most US$3", "Claude may make test calls for eight hours", set(code), "pill dark small")), msg,
    ]));
    box.replaceChildren(...(on ? [
      el("h2", { text: "Claude may add starter models until " + clock(pass.until) }),
      el("p", { text: "Tell Claude in your chat that you pressed Allow. The models then wait here for the judges and for you. " + num(pass.left) + " more can be added." }),
      el("div", { class: "row" }, act("Show what is waiting", "Loads the waiting works again", async () => { await reload(); paint(mine(await json("/review/helper"))); }, "pill dark small"), act("End it now", "Claude can add nothing more", set(null), "pill small")), msg,
    ] : [
      el("h2", { text: "Let Claude bring in the finished starter models?" }),
      el("p", { text: "For two hours, Claude can add models to your waiting list. Nothing else: it can not approve, change or delete anything. Press Allow only if Claude gave you this link in your own chat, with these last six letters and numbers: " + code.slice(-6) + ". An earlier permission ends." }),
      el("div", { class: "row" }, act("Allow", "Claude may add starter models for two hours", set(code), "pill dark small")), msg,
    ]));
  }
  paint(null);
  json("/review/helper").then((j) => paint(mine(j))).catch((e) => { msg.textContent = e.message; });
  return box;
}
