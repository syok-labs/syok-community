import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const git = (...a) => execFileSync("git", ["-C", root, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    if (n === ".git" || n === "node_modules") return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

test("no personal Gmail address in our own files", () => {
  // written in two pieces, so this file does not match itself
  const gmail = new RegExp("[\\w.+-]+@g" + "mail\\.com", "i");
  // Other people's libraries keep their own copyright lines exactly as they wrote them.
  for (const f of files(root).filter((x) => !relative(root, x).split(sep).join("/").startsWith("site/vendor/"))) assert.doesNotMatch(readFileSync(f, "latin1"), gmail, f);
});
test("every commit uses a no-reply address", (t) => {
  let log;
  try { log = git("log", "--format=%ae%n%ce"); } catch { return t.skip("no git history"); }
  const ok = /(noreply@anthropic\.com|@users\.noreply\.github\.com|^noreply@github\.com)$/;
  for (const mail of log.split("\n").filter(Boolean)) assert.ok(ok.test(mail), "a commit uses another address");
});

test("every script of the page can be read by the browser", async () => {
  const { execFileSync } = await import("node:child_process"), { readdirSync } = await import("node:fs"), { fileURLToPath } = await import("node:url");
  const dir = fileURLToPath(new URL("../site/js/", import.meta.url));
  for (const f of readdirSync(dir)) execFileSync(process.execPath, ["--check", dir + f], { stdio: "pipe" });
});
