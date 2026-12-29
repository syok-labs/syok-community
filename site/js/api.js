// Calls to the server. The sign-in comes from the same bridge the other Syok tools use (window.SyokStudioBridge); without it, nobody is signed in.
import { apiBase, PREFIX, APP } from "./config.js";

const asked = new URLSearchParams(location.search).get("api");
if (asked) try { sessionStorage.setItem("sc_api", asked); } catch { /* storage blocked */ }
let kept = asked;
try { kept = kept || sessionStorage.getItem("sc_api"); } catch { /* ok */ }
export const BASE_URL = apiBase(location, kept);

const bridge = () => window.SyokStudioBridge || null;
export const signedIn = () => { try { return !!bridge()?.signedIn(); } catch { return false; } };
export function signInUrl(back = location.pathname + location.search) {
  try { const u = bridge()?.signInUrl(back); if (u) return u; } catch { /* ok */ }
  return APP + "?return=" + encodeURIComponent(back);
}
async function headers() {
  if (!signedIn()) return {};
  try { return await bridge().authHeader(); } catch { return {}; }
}

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

/** init.wait: how long to wait for the answer, in milliseconds. */
export async function raw(path, { wait, ...init } = {}) {
  let r;
  try {
    r = await fetch(BASE_URL + PREFIX + path, { ...init, headers: { ...(await headers()), ...init.headers }, signal: AbortSignal.timeout(wait || (path.endsWith("/file") ? 90_000 : 20_000)) });
  } catch { throw new ApiError("No answer from Syok. Check your connection and try again.", 0); }
  return r;
}
export async function json(path, init) {
  const r = await raw(path, init), j = await r.json().catch(() => null);
  if (!r.ok || !j || j.ok === false) throw new ApiError((j && typeof j.message === "string" && j.message) || "Syok did not answer (" + r.status + "). Try again.", r.status);
  return j;
}
export const send = (method, path, body, wait) => json(path, body === undefined ? { method, wait } : { method, wait, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
/** The list of works. */
export const list = (o) => json("/list?" + new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString());
