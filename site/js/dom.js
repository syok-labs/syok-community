// Building the page. Text from anywhere only ever goes in as text: this file never turns a string into HTML.
export function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "text") n.textContent = v;
    else if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}

const PATHS = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", globe: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  box: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9", film: "M3 5h18v14H3zM10 9l5 3-5 3z", trend: "M4 17l6-6 4 4 6-8M15 7h5v5",
  plus: "M12 5v14M5 12h14", mark: "M6 4h12v16l-6-4-6 4z", remix: "M5 9h11l-3-3M19 15H8l3 3", cup: "M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 20h8M7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4",
  up: "M12 15V4M8 8l4-4 4 4M5 14v6h14v-6", star: "M12 4l2.5 5.2 5.5.8-4 4 .9 5.7L12 17l-4.9 2.7.9-5.7-4-4 5.5-.8z", search: "M11 4.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M16 16l4.5 4.5",
  shelf: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  check: "M5 12.5l4.5 4.5L19 7.5", shield: "M12 3l7 3v6c0 4.5-3 7.5-7 9c-4-1.5-7-4.5-7-9V6zM9 12l2.2 2.2L15.5 10", flag: "M6 21V4h11l-2 4 2 4H6", panel: "M3 4h18v16H3zM9 4v16",
};
export function icon(name) {
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
  p.setAttribute("d", PATHS[name] || ""); s.append(p);
  return s;
}
export const button = (text, title, onclick, cls = "pill", more) => el("button", { type: "button", class: cls, title, onclick, ...more }, text);
