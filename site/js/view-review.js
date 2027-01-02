// Syok's own review window: works waiting for a yes or no, reports, and what the front page shows. The server refuses every one of these calls to anybody else.
import { el, icon, button } from "./dom.js";
import { picture, state, toast } from "./ui.js";
import { cards, kindOf, KIND_WORD, makerName, makerLink, num, str, workLink } from "./cards.js";
import { plural, waitingFor } from "./text.js";
import { json, raw, send, signedIn, ApiError, list as listWorks } from "./api.js";
import { fingerprint, inspect, MAX_FILE } from "./filecheck.js";
import { megabytes, QUESTIONS, MARK, verdictOf, redMarks, silent, whyNotApprove, reportWord } from "./review.js";
import { collectionsTab } from "./review-collections.js";
import { helperBox } from "./review-helper.js";
import { signInFirst } from "./view-browse.js";
import { STUDIO } from "./config.js";

const REASONS = ["The model is broken or has parts missing.", "This looks like a known brand or character. Please share your own idea.", "This is not suitable for the gallery.", "The quality is not good enough yet. Please improve it and share it again."];
const SIDES = ["Front", "Front left, from below", "Left", "Back left, from above", "Back", "Back right, from below", "Right", "Front right, from above"];
const JUDGES_MS = 150_000, READ_MS = 90_000;
/** A model of up to 30 MB on a slow line: the patience for getting the file itself. */
const FILE_MS = 360_000;
const post = (path, body, wait) => send("POST", "/review/" + path, body, wait);

async function realFile(c) {
  const r = await raw("/review/" + c.id + "/file", { wait: FILE_MS });
  if (!r.ok) { const j = await r.json().catch(() => null); throw new ApiError(str(j && j.message) || "The file could not be fetched. Try again.", r.status); }
  const buf = await r.arrayBuffer();
  if (buf.byteLength > MAX_FILE) throw new Error("The file is over 30 MB.");
  if ((await fingerprint(buf)) !== c.sha256) throw new Error("The file is not the one that was shared. Do not approve it.");
  inspect(buf);
  return buf;
}

export async function reviewPage() {
  if (!signedIn()) return signInFirst("Review", "Sign in with Syok’s reviewer account.");
  if (!state.front || state.front.founder !== true) return { title: "Review", nodes: [el("div", { class: "calm" }, el("h1", { text: "Review" }), el("p", { text: "This page is only for Syok’s reviewer." }))] };

  let gone = false, turn = 0, stopView = null, q, at = 0, all = null, deciding = false;
  const shots = new Map(), running = new Map(), failed = new Map();
  const body = el("div", { class: "col review", role: "tabpanel" });
  const endView = () => { stopView?.(); stopView = null; };

  // ---------------------------------------------------------------- the tabs
  const TABS = [["waiting", "Waiting", "Works that need your yes or no", waiting], ["reports", "Reports", "What people told Syok", reports], ["front", "Front page", "Featured, theme, model of the month, awards", frontTab], ["collections", "Collections", "Works for a season or a festival", (mine) => collectionsTab(body, () => mine === turn && !gone)], ["judged", "Sent back by the judges", "What the judges turned down by themselves", judged]];
  const tabs = el("div", { class: "row", role: "tablist", "aria-label": "Review" }, TABS.map(([id, label, title]) => button(label, title, () => show(id), "pill", { role: "tab", "data-tab": id, "aria-selected": "false" })));
  async function show(id) {
    const mine = ++turn;
    endView();
    for (const b of tabs.children) b.setAttribute("aria-selected", String(b.dataset.tab === id));
    body.replaceChildren(el("p", { class: "mu", role: "status", text: "Loading…" }));
    try { await TABS.find((t) => t[0] === id)[3](mine); }
    catch (e) { if (mine === turn && !gone) body.replaceChildren(el("p", { class: "err", role: "alert", text: e.message }), button("Try again", "Loads this again", () => show(id))); }
  }
  const loadQueue = async () => { const j = await json("/review/queue", { wait: 60_000 }); q = { ...j, items: cards(j.items), history: cards(j.history) }; };

  // ---------------------------------------------------------------- the judges
  /** Takes eight pictures of the real file and asks the three judges. One run for one work, whoever asks. */
  function judge(c, file) {
    if (running.has(c.id)) return running.get(c.id);
    failed.delete(c.id);
    const p = (async () => {
      const { CAMERA, eightPictures } = await import("./eight.js");
      const pictures = await eightPictures(await (file || realFile(c)));
      shots.set(c.id, pictures);
      const r = await post(c.id + "/pictures", { camera: CAMERA, pictures, sha256: c.sha256 }, JUDGES_MS);
      // A refusal without a state comes only from a judge that did not answer: Syok kept nothing, and the work is still unchecked.
      if (!r.verdict || (r.state === undefined && r.verdict.outcome !== "founder")) { c.verdict = null; throw new Error("A judge did not answer. Try again."); }
      c.verdict = r.verdict; c.state = r.state || c.state; c.reason = c.state === "pending" ? "" : r.verdict.reason;
    })().catch((e) => { failed.set(c.id, e.message); throw e; }).finally(() => running.delete(c.id));
    running.set(c.id, p);
    return p;
  }
  const settled = (c) => c.state !== "pending";

  async function checkAll() {
    const todo = q.items.filter((c) => !verdictOf(c) && !settled(c)), run = all = { on: true, stop: false, done: 0, total: todo.length, bad: 0 };
    paintHead();
    for (const c of todo) {
      if (run.stop || gone) break;
      try { await judge(c); } catch { run.bad++; }
      run.done++; paintHead(); if (q.items[at] === c) paintSide();
    }
    run.on = false; paintHead();
  }

  // ---------------------------------------------------------------- Waiting
  let headBox, side, angles, fileBad = "", loaded = false, sending = false, draft = "";
  async function waiting(mine) {
    await loadQueue();
    if (mine !== turn || gone) return;
    at = Math.min(at, Math.max(0, q.items.length - 1));
    paintWork();
  }
  function paintHead() {
    if (!headBox || headBox.parentNode !== body) return;
    const n = q.items.length, todo = q.items.filter((c) => !verdictOf(c) && !settled(c)).length;
    headBox.replaceChildren(
      el("b", { text: n ? (at + 1) + " of " + n + " waiting" : "Nothing is waiting for you." }),
      ...(n ? [button("← Before", "The work before this one", () => move(-1), "pill small", { disabled: at <= 0 }), button("Next →", "Look at the next one first", () => move(1), "pill small", { disabled: at >= n - 1 })] : []),
      ...(all?.on ? [el("span", { role: "status", text: "Checking " + Math.min(all.done + 1, all.total) + " of " + all.total + "…" }), button(all.stop ? "Stopping…" : "Stop", "Stops after this one", () => { all.stop = true; paintHead(); }, "pill small", { disabled: all.stop })]
        : [todo > 1 ? button("Let the judges check all " + todo, "Takes pictures of each one and asks the three judges", checkAll, "pill small") : "",
          all && all.total ? el("span", { class: "mu sm", role: "status", text: all.done - all.bad + " checked" + (all.bad ? ", " + all.bad + " could not be checked" : "") + "." }) : ""]));
  }
  function move(by) { at = Math.max(0, Math.min(q.items.length - 1, at + by)); paintWork(); }

  function paintWork() {
    turn++; endView();
    const mine = turn, c = q.items[at];
    fileBad = ""; loaded = false; sending = false; draft = "";
    headBox = el("div", { class: "row" });
    body.replaceChildren(headBox); paintHead();
    if (!c) return;
    const name = str(c.name), stage = el("div", { class: "pic stage" }), note = el("p", { class: "mu sm", role: "status", text: "Getting the real file…" });
    stage.append(picture(c, "Picture of " + name, 0, { own: true }));
    angles = el("div", { class: "eight", "aria-label": "The eight pictures the judges saw" });
    side = el("div", { class: "col" });
    body.append(el("div", { class: "work" }, el("div", { class: "col lead" }, stage, note, angles), side));
    paintAngles(c); paintSide();
    const file = realFile(c), stale = () => gone || mine !== turn;
    file.then(async (buf) => {
      const { startView } = await import("./viewer.js");
      if (stale()) return;
      const end = await startView(stage, buf, name);
      if (stale()) return end();
      stage.querySelector(".pic")?.remove();
      stopView = end; loaded = true; note.textContent = "This is the real file. Drag to turn, scroll or pinch to zoom.";
    }).catch((e) => { if (stale()) return; fileBad = e.message; note.className = "err"; note.textContent = e.message; }).finally(() => { if (!stale()) paintSide(); });
    if (!verdictOf(c) && !settled(c) && !failed.has(c.id)) ask(c, file, stale);
  }
  function ask(c, file, stale = () => gone || q.items[at] !== c) {
    c.verdict = null; // nothing is approved on the old answers while the judges look again
    judge(c, file).catch(() => {}).finally(() => { if (stale()) return; paintAngles(c); paintHead(); paintSide(); });
    paintSide();
  }
  function paintAngles(c) {
    const mine = shots.get(c.id);
    if (!mine && !verdictOf(c)) return angles.replaceChildren();
    angles.replaceChildren(...SIDES.map((s, n) => {
      const alt = "Picture from the " + s.toLowerCase();
      const pic = mine ? el("span", { class: "pic" }, el("img", { src: "data:image/jpeg;base64," + mine[n], alt })) : picture(c, alt, n, { own: true });
      return el("figure", null, pic, el("figcaption", { class: "mu sm", text: s }));
    }));
  }

  const judgesTable = (v) => el("div", { class: "col" },
    el("div", { class: "scroll" }, el("table", null,
      el("thead", null, el("tr", null, el("th", { text: "The three judges" }), v.judges.map((j) => el("th", { scope: "col", text: str(j.maker) || "Judge" })))),
      el("tbody", null, QUESTIONS.map(([k, label]) => el("tr", null, el("th", { scope: "row" }, label, " ", el("span", { class: "mark " + (MARK[v[k]] ? v[k] : "flag"), text: MARK[v[k]] || "Look" })),
        v.judges.map((j) => el("td", { class: j.failed || j[k] !== "yes" ? "err" : null, text: j.failed ? "no answer" : j[k] === "yes" ? "yes" : "no" }))))))),
    v.judges.filter((j) => j.why && !j.failed).map((j) => el("p", { class: "mu sm", text: (str(j.maker) || "Judge") + ": " + str(j.why) })));

  function twinBox(t) {
    const box = el("div", { class: "note row", role: "note" }, picture(t, "Picture of " + str(t.name), 0, { own: true }), el("div", { class: "col" },
      el("b", { text: "The shape is almost the same as another work" }),
      el("p", { class: "sm" }, el("a", { class: "line", href: workLink(t), target: "_blank", rel: "noopener", title: "Opens that work in a new tab" }, str(t.name)), " by " + makerName(t) + ". Compare them before you say yes.")));
    return box;
  }

  function paintSide() {
    const c = q.items[at];
    if (!c || !side) return;
    const v = verdictOf(c), page = makerLink(c), reps = Array.isArray(c.reports) ? c.reports.length : 0, from = str(c.parent_note);
    const facts = [KIND_WORD[kindOf(c)], str(c.category), plural(num(c.tris), "triangle").replace(/^\d+/, (n) => Number(n).toLocaleString("en-US")), megabytes(num(c.size))].filter(Boolean).join(" · ");
    side.replaceChildren(
      el("h1", { text: str(c.name) }),
      el("p", null, "by ", page ? el("a", { class: "line", href: page, target: "_blank", rel: "noopener", title: "Opens the maker’s page in a new tab" }, makerName(c)) : makerName(c), c.starter ? " (starter)" : ""),
      str(c.about) ? el("p", { text: c.about }) : "",
      el("p", { class: "mu sm", text: facts }),
      from ? el("p", { class: "sm", text: "Remixed from " + from }) : "",
      el("p", { class: "sm", text: waitingFor(c.waitingSince) + (reps ? " · " + plural(reps, "report") : "") }),
      c.looksLike && cards([c.looksLike]).length ? twinBox(c.looksLike) : "",
      v ? el("div", { class: "col" }, judgesTable(v), silent(v) && !settled(c) ? el("div", null, button("Ask the judges again", "One judge did not answer. Takes new pictures and asks all three again", () => ask(c), "pill small")) : "") : running.has(c.id) ? el("p", { role: "status", text: shots.has(c.id) ? "The three judges are looking…" : "Taking eight pictures…" })
        : failed.has(c.id) ? el("div", { class: "col" }, el("p", { class: "err", role: "alert", text: "Not checked: " + failed.get(c.id) }), el("div", null, button("Ask the judges again", "Takes new pictures and asks again", () => ask(c), "pill small"))) : "",
      actions(c, v));
  }
  function actions(c, v) {
    if (settled(c)) return el("div", { class: "box" }, el("p", { text: "The judges " + (c.state === "blocked" ? "blocked this." : "sent this back.") + " The maker reads: " + str(c.reason) }), button("Next", "Goes to the next work", () => drop(c), "pill dark"));
    const no = whyNotApprove(v, { fileBad, loaded, reason: str(v?.reason) }), msg = el("p", { class: "err", role: "alert" }), box = el("div", { class: "box" });
    const decide = async (approve, reason, b) => {
      if (deciding) { msg.textContent = "Your last answer is still being sent. Press again in a moment."; return; }
      deciding = true; b.disabled = true; msg.textContent = "";
      try {
        await post(c.id + "/decide", { approve, reason }, READ_MS);
        toast((approve ? "Approved: " : "Not accepted: ") + str(c.name));
        if (c.starter && approve && q.starters) q.starters.approved++;
        deciding = false; if (!gone) drop(c);
      } catch (e) { deciding = false; b.disabled = false; msg.textContent = e.message; }
    };
    const start = () => {
      const red = redMarks(v || {});
      const yes = button("Approve", "Puts it in the gallery", () => {
        if (!red.length) return decide(true, "", yes);
        const sure = button("Yes, approve it", "Puts it in the gallery", () => decide(true, "", sure), "pill dark");
        const back = button("Go back", "Does nothing", start, "pill");
        box.replaceChildren(el("p", { text: (silent(v) ? "One judge did not answer, so this is not sure: " : "One judge said no to: ") + red.join(", ") + ". Approve it anyway?" }), el("div", { class: "row" }, sure, back), msg);
        back.focus();
      }, "pill dark", { disabled: !!no });
      box.replaceChildren(el("div", { class: "row" }, yes, button("Do not accept", "You write one line; the maker reads it", () => refuse().focus(), "pill")), no ? el("p", { class: "mu sm", text: no }) : "", msg);
    };
    const refuse = () => {
      sending = true;
      const words = el("textarea", { maxlength: "300", "aria-label": "Why it is not accepted", title: "One plain sentence. The maker reads it.", oninput: () => { draft = words.value; msg.textContent = ""; } });
      words.value = draft;
      const go = button("Send", "Sends your reason to the maker", () => { const t = words.value.replace(/\s+/g, " ").trim(); if (!t) { msg.textContent = "Write a reason first."; return; } decide(false, t, go); }, "pill dark");
      box.replaceChildren(el("p", { text: "Why? Press a ready sentence or write your own. The maker reads it." }), REASONS.map((r) => button(r, "Uses this sentence", () => { words.value = draft = r; msg.textContent = ""; words.focus(); }, "line sm left")).reduce((d, b) => (d.append(b), d), el("div", { class: "col" })),
        words, el("div", { class: "row" }, go, button("Cancel", "Does nothing", () => { sending = false; draft = ""; msg.textContent = ""; paintSide(); }, "pill")), msg);
      return words;
    };
    start();
    if (sending) { // the box is drawn again while you write, for example when the judges answer: your words and your place stay
      const old = side.querySelector("textarea"), here = old && document.activeElement === old, from = old?.selectionStart ?? draft.length, words = refuse();
      if (here) queueMicrotask(() => { words.focus({ preventScroll: true }); words.setSelectionRange(from, from); });
    }
    return box;
  }
  function drop(c) {
    const i = q.items.indexOf(c), shown = q.items[at] === c;
    if (i >= 0) q.items.splice(i, 1);
    if (settled(c)) q.history.unshift(c);
    if (i >= 0 && i < at) at--;
    shots.delete(c.id);
    at = Math.min(at, Math.max(0, q.items.length - 1));
    if (tabs.querySelector("[aria-selected=true]")?.dataset.tab !== "waiting") return;
    if (shown) paintWork(); else paintHead(); // another work is on the screen: leave it, and what you typed, alone
  }

  async function judged(mine) {
    await loadQueue();
    if (mine !== turn || gone) return;
    body.replaceChildren(...(q.history.length ? q.history.map((c) => { const v = verdictOf(c); return el("div", { class: "mine" }, picture(c, "Picture of " + str(c.name), 0, { own: true }), el("div", { class: "col" },
      el("div", { class: "row" }, el("b", { text: str(c.name) }), el("span", { class: "mu", text: "by " + makerName(c) }), el("span", { class: "state " + (c.state === "blocked" ? "blocked" : "returned"), text: c.state === "blocked" ? "Blocked" : "Sent back" })),
      el("p", { class: "sm", text: str(c.reason) }), v ? el("details", null, el("summary", { title: "Shows what each judge said" }, "The judges’ answers"), judgesTable(v)) : "")); }) : [el("p", { class: "mu", text: "The judges have not turned anything down." })]));
  }

  // ---------------------------------------------------------------- Reports
  async function reports(mine) {
    const items = (await json("/review/reports")).items;
    if (mine !== turn || gone) return;
    const rows = (Array.isArray(items) ? items : []).filter((x) => x && cards([x.model]).length);
    const none = el("p", { class: "mu", text: "No open reports." }), box = el("div", { class: "col" });
    for (const x of rows) {
      const name = str(x.model.name), msg = el("p", { class: "err", role: "alert" }), acts = el("div", { class: "row" });
      const act = async (keep, b) => {
        b.disabled = true; msg.textContent = "";
        try { await post("reports/" + x.id, { keep }, READ_MS); row.remove(); toast((keep ? "Kept: " : "Taken down: ") + name); if (!box.children.length) box.append(none); }
        catch (e) { msg.textContent = e.message; b.disabled = false; }
      };
      const start = () => {
        const keep = button("Keep it", "Closes the reports; the work stays", () => act(true, keep), "pill small");
        acts.replaceChildren(keep, button("Take it down", "Removes it from the gallery", () => {
          const sure = button("Yes, take it down", "Removes it from the gallery", () => act(false, sure), "pill dark small"), back = button("Go back", "Does nothing", start, "pill small");
          acts.replaceChildren(el("span", { text: "Take down “" + name + "”?" }), sure, back); back.focus();
        }, "pill small"));
      };
      start();
      const row = el("div", { class: "mine" }, picture(x.model, "Picture of " + name, 0, { own: true }), el("div", { class: "col" },
        el("div", { class: "row" }, el("a", { class: "nm line", href: workLink(x.model), target: "_blank", rel: "noopener", title: "Opens it in a new tab" }, name), el("span", { class: "mu", text: "by " + makerName(x.model) }), x.state === "hidden" ? el("span", { class: "state hidden", text: "Hidden now" }) : ""),
        (Array.isArray(x.reports) ? x.reports : []).map((r) => el("p", { class: "sm" }, r.kind === "mine" ? el("b", { text: reportWord(r.kind) }) : reportWord(r.kind), str(r.words) ? ": " + r.words : "")), acts, msg));
      box.append(row);
    }
    if (!rows.length) box.append(none);
    body.replaceChildren(box);
  }

  // ---------------------------------------------------------------- Front page
  async function frontTab(mine) {
    const [f] = await Promise.all([json("/"), loadQueue()]);
    if (mine !== turn || gone) return;
    state.front = f;
    const tell = (e, box) => { box.textContent = e ? e.message : ""; };

    // what is Featured, and a search to choose more
    const found = el("div", { class: "col" }), q1 = el("input", { type: "search", class: "field", id: "rvFind", maxlength: "60", placeholder: "Type a name", title: "Type part of the name, then press Enter" });
    const monthName = el("b", { text: cards([f.month])[0] ? str(f.month.name) : "none" });
    const row = (c) => {
      const why = el("input", { class: "field", maxlength: "140", value: str(c.why), "aria-label": "Why you chose " + str(c.name), placeholder: "Why you chose it, in one line", title: "Everybody can read this line" });
      const msg = el("p", { class: "err sm", role: "alert" }), said = el("span", { class: "mu sm", role: "status" }), acts = el("div", { class: "row" });
      const run = async (b, f2) => { b.disabled = true; tell(null, msg); said.textContent = ""; try { await f2(); } catch (e) { tell(e, msg); } b.disabled = false; };
      const paint = () => {
        const on = button(c.featured ? "Save the line" : "Feature it", c.featured ? "Changes the line everybody reads" : "Puts it in Featured with your line", () => run(on, async () => { const r = await post("feature", { id: c.id, on: true, why: why.value.trim() }, READ_MS); c.featured = true; paint(); said.textContent = str(r.message); }), "pill small" + (c.featured ? "" : " dark"));
        const month = button("Model of the month", "Shows it as the model of the month", () => run(month, async () => { await post("month", { id: c.id }); monthName.textContent = str(c.name); said.textContent = "It is the model of the month now."; }), "pill small");
        const off = c.featured ? button("Stop featuring", "Takes it out of Featured", () => run(off, async () => { await post("feature", { id: c.id, on: false }); c.featured = false; why.value = ""; paint(); said.textContent = "Not featured any more."; }), "pill small") : "";
        acts.replaceChildren(on, off, month, said);
      };
      paint();
      return el("div", { class: "mine" }, picture(c, "Picture of " + str(c.name), 0, { own: true }), el("div", { class: "col grow" }, el("div", { class: "row" }, el("a", { class: "nm line", href: workLink(c), title: "Open " + str(c.name) }, str(c.name)), el("span", { class: "mu", text: "by " + makerName(c) })), why, acts, msg));
    };
    const find = async () => {
      found.replaceChildren(el("p", { class: "mu", role: "status", text: "Searching…" }));
      try { const items = cards((await listWorks({ sort: "new", q: q1.value.trim() })).items); found.replaceChildren(...(items.length ? items.map(row) : [el("p", { class: "mu", text: "No approved work has that name." })])); }
      catch (e) { found.replaceChildren(el("p", { class: "err", text: e.message })); }
    };
    const featured = cards(f.rows && f.rows.featured);

    // the weekly theme
    const t = f.theme || {}, plus7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10), tMsg = el("p", { role: "status" });
    const title = el("input", { class: "field", id: "rvT", maxlength: "60", value: str(t.title), title: "A short title" }), words = el("input", { class: "field", id: "rvW", maxlength: "200", value: str(t.words), title: "One sentence for visitors" }), until = el("input", { class: "field", id: "rvU", type: "date", value: str(t.until) || plus7, title: "The last day of the theme" });
    const saveTheme = async (e, b, clear) => { e?.preventDefault(); b.disabled = true; tMsg.textContent = ""; try { await post("theme", clear ? { clear: true } : { title: title.value, words: words.value, until: until.value }); if (clear) title.value = words.value = ""; tMsg.className = "mu"; tMsg.textContent = clear ? "There is no theme now." : "Theme saved."; } catch (x) { tMsg.className = "err"; tMsg.textContent = x.message; } b.disabled = false; };
    const save = el("button", { type: "submit", class: "pill dark small", title: "Shows this theme on the front page" }, "Save the theme"), stop = button("No theme", "Takes the theme off the front page. Syok starts no new one until you save one", () => saveTheme(null, stop, true), "pill small");

    // yearly awards
    const awards = el("div", { class: "col" }), year = new Date().getUTCFullYear();
    const paintAwards = async () => {
      try {
        const got = Object.entries((await json("/review/awards?year=" + year)).categories || {}).filter(([, x]) => (x.candidates || []).length || x.confirmed);
        awards.replaceChildren(...(got.length ? got.map(([category, x]) => el("div", { class: "col" }, el("b", { text: category }), (x.candidates || []).map((c) => {
          const on = x.confirmed === c.id, b = button(on ? "Take the award back" : "Give the award", on ? "Removes this award" : "Makes it the winner of " + year, async () => { b.disabled = true; try { await post("awards", { year, category, id: on ? null : c.id }); await paintAwards(); } catch (e) { toast(e.message); b.disabled = false; } }, "pill small");
          return el("div", { class: "row" }, el("span", { text: str(c.name) + " by " + makerName(c) + ", " + plural(num(c.stars), "star") }), on ? el("span", { class: "state approved", text: "Winner" }) : "", b);
        }))) : [el("p", { class: "mu", text: "No work from " + year + " can win yet." })]));
      } catch (e) { awards.replaceChildren(el("p", { class: "err", text: e.message })); }
    };

    const st = q.starters || {};
    const noMonth = button("Remove it", "There will be no model of the month", async () => { noMonth.disabled = true; try { await post("month", { id: null }); monthName.textContent = "none"; } catch (e) { toast(e.message); } noMonth.disabled = false; }, "pill small");
    body.replaceChildren(
      el("section", { class: "box" }, el("h2", { text: q.open ? "The gallery is open" : "The gallery is closed" }),
        el("p", { text: num(st.approved) + " of " + (num(st.needed) || 50) + " starter works approved. The judges’ exam is " + (q.examPassed ? "passed." : "not passed yet.") }),
        el("p", { class: "mu sm" }, "Making starters, the exam and opening are in ", el("a", { class: "line", href: STUDIO, title: "Opens 3D Studio; press Review there" }, "3D Studio"), ", under Review.")),
      el("section", { class: "col" }, el("h2", { text: "Featured" }), featured.length ? featured.map(row) : el("p", { class: "mu", text: "Nothing is featured." }),
        el("form", { class: "row", onsubmit: (e) => { e.preventDefault(); find(); } }, el("label", { for: "rvFind", text: "Find a work" }), q1, el("button", { type: "submit", class: "pill small", title: "Looks in the approved works" }, "Search")), found),
      el("section", { class: "row" }, el("h2", { text: "Model of the month:" }), monthName, noMonth),
      el("form", { class: "box", onsubmit: (e) => saveTheme(e, save) }, el("h2", { text: "This week’s theme" }), el("p", { class: "mu sm", text: (t.id ? plural(num(t.entries), "work") + " entered. Entries close on " + str(t.enterBy) + ". " : "") + "While the gallery is open, a new theme starts by itself each week. Saving here changes the running theme and keeps its entries." }), el("label", { for: "rvT", text: "Title" }), title, el("label", { for: "rvW", text: "What people should make" }), words, el("label", { for: "rvU", text: "Last day" }), until, el("div", { class: "row" }, save, stop), tMsg),
      el("section", { class: "col" }, el("h2", { text: "Awards of " + year }), awards));
    paintAwards();
  }

  show("waiting");
  return { title: "Review", nodes: [el("h1", { text: "Review" }), helperBox(location.search, () => show("waiting")), tabs, body], leave: () => { gone = true; if (all) all.stop = true; endView(); } };
}
