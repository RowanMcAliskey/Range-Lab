export const $ = (s) => document.querySelector(s);
export const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const paths = {
  Today: "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
  Practice:
    "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1",
  Play: "M6 21V3l13 4-13 5M3 21h7",
  Insights: "M4 20v-7m7 7V4m7 16V9",
  Swing: "M2 6h13v12H2zM15 10l7-4v12l-7-4",
  Bag: "M6 9h12l-2 13H8zM9 9 7 3H3v2h4m6 4 2-7h5v2h-5",
  Settings: "M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  more: "m9 6 6 6-6 6",
  path: "M3 20Q4 5 19 4M4 14Q9 6 21 13m-5-11 4 2-2 4",
  wedge: "M4 4v16h17M5 19 19 6M11 19q0-4-2-5M17 4h4v4",
  pressure: "M12 3a9 9 0 1 0 9 9M12 12 21 3m-5 0h5v5M12 7a5 5 0 1 0 5 5",
  test: "M5 4h14v17H5zM9 2h6v4H9zm0 11 2 2 5-5",
  shuffle:
    "M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3",
};
export const icon = (k) =>
  `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="${paths[k]}"/></svg>`;
export const btn = (action, txt, cl = "") =>
  `<button type="button" data-act="${action}" class="${cl}">${txt}</button>`;
export const go = (a, t) => btn(a, t + icon("arrow"), "primary");
export const field = (key, title, value = "", opts = null, attrs = "") =>
  `<label>${esc(title)}${opts ? `<select name="${key}" ${attrs}>${opts.map((o) => `<option ${o === value ? "selected" : ""} value="${esc(o)}">${esc(o || "—")}</option>`).join("")}</select>` : `<input name="${key}" value="${esc(value)}" maxlength="500" ${attrs}>`}</label>`;
export const number = (k, t, v, min = 0, max = 600, extra = "") =>
  field(
    k,
    t,
    v,
    null,
    `type="number" inputmode="decimal" step="any" min="${min}" max="${max}" ${extra}`,
  );
export const date = (t) =>
  new Date(t).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export const table = (heads, rows) =>
  `<div class="scroll"><table><thead><tr>${heads.map((h) => "<th>" + esc(h) + "</th>").join("")}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((x) => "<td>" + esc(x) + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
let timer;
export function toast(msg) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  timer = setTimeout(() => ($("#toast").textContent = ""), 5000);
}
