// The one place that says where the server is. Everything else asks apiBase().
export const API = "https://syok-ai-router.hosehmanagement.workers.dev";
export const PREFIX = "/v1/community3d";
export const STUDIO = "https://syok-ai.com/syok-3d-studio/";
export const APP = "https://syok-ai.com/app/";
export const LICENCE_URL = "https://creativecommons.org/licenses/by/4.0/";

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** On the live site this is always API. On localhost only: the page's own address, or ?api= pointing at another localhost. */
export function apiBase(loc, asked) {
  if (!LOCAL.has(loc.hostname)) return API;
  if (asked) {
    try { const u = new URL(asked); if (LOCAL.has(u.hostname) && /^https?:$/.test(u.protocol)) return u.origin; } catch { /* not an address */ }
  }
  return loc.origin;
}
