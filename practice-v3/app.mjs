import { startSession, appendShot, undoEntry } from "./sessions.mjs";
import {
  modes,
  ratings,
  club,
  label,
  coach,
  mean,
  sd,
  families,
  estimate,
} from "./engine.mjs";
import { currentHole, lie, distance, strategy } from "./course.mjs";
import { planner } from "./round.mjs";
import { intro, openTour, closeTour, example, description } from "./intro.mjs";
let step = 0,
  exampleAim = null,
  alternate = false,
  returnTo = "Today";
function exitTour() {
  closeTour();
  if (location.search.includes("welcome"))
    history.replaceState(null, "", location.pathname);
  navigate(returnTo);
}

import { local, preview, atlas, csv, validate } from "./data.mjs";
import {
  $,
  esc,
  icon,
  btn,
  go,
  field,
  number,
  date,
  table,
  toast,
} from "./ui.mjs";
import { videoPage, videoAction, clean } from "./video.mjs";
let db,
  state,
  page = "Today",
  mode = 0,
  editing = -1,
  pending,
  filter = "",
  rest,
  failed = false;
const nav = ["Today", "Practice", "Play", "Insights", "Swing", "Bag"];
const desc = [
  "Mix clubs and distances based on your recent results.",
  "Build a repeatable stock shot",
  "Work the ball and control flight",
  "Calibrate partial swings and carry",
  "Make three in a row in ten balls",
  "Repeat a fixed test over time",
  "Play a simulated round",
];
const icons = [
  "shuffle",
  "Practice",
  "path",
  "wedge",
  "pressure",
  "test",
  "Play",
];
const title = (t, side = "") => `<div class="title"><h1>${t}</h1>${side}</div>`;
const unit = () => state.profile.unit,
  scale = () => (unit() === "m" ? 0.9144 : 1);
const fmt = (x) => (x == null ? "—" : Math.round(x * scale()) + " " + unit());
const yards = (x) => (x === "" || x == null ? null : Number(x) / scale());
const all = () => state.sessions.flatMap((a) => a.shots);
const name = (a) => (a.legacy ? "Imported" : modes[a.mode]);
const success = (rows) => rows.filter((s) => s.rating === "Success").length;
const pct = (rows) => {
  let n = rows.filter((s) => s.rating).length;
  return n ? Math.round((success(rows) * 100) / n) + "%" : "—";
};
const stats = (rows, n) =>
  `<div class="stats">${[
    [n, "Sessions"],
    [rows.length, "Shots"],
    [pct(rows), "Success"],
  ]
    .map(([v, t]) => `<div><strong>${v}</strong><small>${t}</small></div>`)
    .join("")}</div>`;
function menu(ids) {
  return (
    '<div class="list">' +
    ids
      .map((i) =>
        btn(
          "setup:" + i,
          `<span class="badge">${icon(icons[i])}</span><span><h3>${modes[i]}</h3><small>${desc[i]}</small></span>${icon("more")}`,
        ),
      )
      .join("") +
    "</div>"
  );
}
function home() {
  let a = state.active,
    recent = state.sessions.filter((s) => s.start > Date.now() - 604800000),
    last = state.sessions.filter((s) => s.mode === 5 && s.finished).at(-1);
  return (
    title(
      "Today",
      "<small>" +
        new Date().toLocaleDateString("en", {
          weekday: "long",
          month: "long",
          day: "numeric",
        }) +
        "</small>",
    ) +
    `<section class="hero"><div class="eyebrow">${icon(a ? "Play" : "shuffle")}${a ? "Session in progress" : "Recommended session"}</div>
 <h2>${a ? name(a) : "Adaptive random"}</h2><p>${a ? a.shots.length + " shots recorded · Saved on this device" : "One ball, one decision. Train with a mix of clubs and targets."}</p>
 <div class="choice">${go(a ? "resume" : "start", "" + (a ? "Resume session" : "Start practice"))}${a ? "" : btn("setup:0", "20 balls · Edit", "plain")}</div></section>
 <div class="grid"><section><h2>Practice modes</h2>${menu([1, 3, 4, 2, 5])}</section>
 <section><h2>Last 7 days</h2><div class="panel stack">${stats(
   recent.flatMap((s) => s.shots),
   recent.length,
 )}
 <div class="divider stack"><div class="eyebrow">${icon("Practice")} Training focus</div>${coach(
   all(),
 )
   .map((t) => "<p>" + esc(t) + "</p>")
   .join("")}
 ${btn("Insights", "View insights " + icon("arrow"))}</div></div>
 <div class="choice" style="margin-top:15px">${icon("test")}<small>${last ? "Repeat benchmark after " + date(last.start + 604800000) : "First benchmark available"}</small></div></section></div>`
  );
}
function setup() {
  let m = mode;
  if (m === 3 && !state.bag.some((c) => c.family === "Wedge"))
    return title("Wedge lab") + go("Bag", "Add a wedge");
  let options = ["Vary clubs", ...state.bag.map(label)];
  return `<section class="narrow stack">${title(modes[m], btn("Practice", "Back"))}<form id="setup" class="panel stack"><p>${desc[m]}</p>
 ${
   m === 6
     ? field("limit", "Holes", "3", ["3", "6", "9", "18"]) +
       number("seed", "Course seed", 430, 1, 999999, 'required step="1"') +
       "<p>Fictional course · stroke and distance for water and OB. Inside 32 yd the short finish is estimated. Pick up at par +5.</p>"
     : m === 5
       ? "<p>Stock circle v1 · two passes in bag order. Diameter 18% of carry, minimum 6 yd. Compare only the same setup and conditions.</p>" +
         field("conditions", "Conditions", "Calm range")
       : m === 4
         ? "<p>Ten shots. A playable or poor shot resets your streak. Finish with a qualifying run.</p>"
         : field("limit", "Balls", "20", ["5", "10", "20", "30", "50"])
 }
 ${m === 1 ? field("block", "Club or swing", "", options) + field("drill", "Focus", "", ["Land on the marker", "Find the center of the face", "Start through a gate", "Keep a consistent window", "Hold the fairway"]) : ""}
 ${m === 3 ? field("drill", "Exercise", "", ["Random carry", "Ladder", "Precision"]) : ""}
 <small>Check your estimated distances in My bag before training.</small><button class="primary">Start ${m === 6 ? "round" : "session"} ${icon("arrow")}</button></form>${btn("Bag", "My bag")}</section>`;
}
function begin(d = {}) {
  alternate = false;
  if (!state.active) startSession(state, mode, d);
  navigate("Active");
  save();
}
function feedback(a, c) {
  let dir = ["", "Left", "Center", "Right"];
  return `<form id="feedback" class="stack">
 <div class="row"><h3>Record outcome</h3>${btn("toggle", a.detail ? "Use quick" : "Use detailed")}</div>
 <div class="choice">${dir
   .slice(1)
   .map((d) =>
     btn(
       "dir:" + d,
       (d === "Left" ? "← " : d === "Right" ? "→ " : "↑ ") + d,
       a.direction === d ? "on" : "",
     ),
   )
   .join("")}</div>
 ${a.detail || a.mode === 3 ? `<div class="fields">${field("sourceType", "Distance source", "Estimated", ["Estimated", "Measured"])}${number("carry", "Carry (" + unit() + ")", "", 0, Math.floor(600 * scale()))}<div class="signed">${number("right", "Lateral (− left, + right)", "", -350, 350)}<button type="button" data-act="sign:right" aria-label="Reverse lateral direction">±</button></div></div>` : ""}
 ${a.detail ? `<div class="fields">${field("contact", "Contact", "", ["", "Solid", "Thin", "Heavy", "Heel", "Toe"])}${field("startLine", "Start direction", "", dir)}${field("curve", "Curvature", "", ["", "Straight", "Curves left", "Curves right"])}${field("actualFlight", "Actual flight", "", ["", "High", "Stock", "Low"])}${number("totalActual", "Total (" + unit() + ")", "", 0, Math.floor(600 * scale()))}${field("confidence", "Confidence", "", ["", "Low", "Medium", "High"])}${field("notes", "Shot notes")}</div>` : ""}
 ${a.mode === 6 ? "<small>Without measured carry and lateral offset, placement is simulated. Positive offset is right of aim.</small>" : ""}
 <div class="rate">${ratings.map((r, i) => `<button name="rating" value="${r}">${["✓", "≈", "×"][i]} ${r}</button>`).join("")}</div>
 ${[4, 5].includes(a.mode) ? "" : btn("skip", "Log without rating", "plain")}</form>`;
}
function streak(a) {
  let n = 0,
    best = 0;
  for (let s of a.shots) {
    n = s.rating === "Success" ? n + 1 : 0;
    best = Math.max(n, best);
  }
  return [n, best];
}
function active() {
  let a = state.active,
    c = a.current,
    n = a.shots.length,
    play = a.mode === 6;
  if (a.paused)
    return (
      '<div class="narrow stack"><h1>Paused</h1>' +
      go("resume", "Resume") +
      btn("Today", "Today") +
      "</div>"
    );
  let planning = play && !a.committed && !a.finished;
  let content = a.finished
    ? summary(a)
    : play && !a.committed
      ? planner(state, fmt, scale(), alternate)
      : `<section class="shot"><div class="eyebrow" style="justify-content:center">${esc(label(c))}</div><strong>${fmt(c.target)}</strong>
 <h2>${c.shape === "Stock" && c.flight === "Stock" ? "Stock shot" : esc(c.shape) + " · " + esc(c.flight) + " flight"}</h2><p>${play ? esc(c.lie) : fmt(c.width) + " wide target"} · ${esc(c.cue)}</p></section>
 ${a.mode === 4 ? "<b>Streak " + streak(a)[0] + " / 3</b>" : ""}
 ${feedback(a, c)}${a.mode === 0 ? "<details><summary>Why this shot?</summary>" + esc(c.why) + "</details>" : ""}${play ? btn("reaim", "Change aim before hitting") : ""}`;
  return `<div class="stack ${planning ? "planning" : "narrow"}">${
    planning
      ? ""
      : `<div class="row"><h3>${name(a)} · ${play ? a.scores.length : Math.min(n + 1, a.limit)} / ${a.limit}</h3>${a.finished ? "" : btn("pause", "Pause")}</div>
 <progress aria-label="Session progress" value="${play ? a.scores.length : n}" max="${a.limit}"></progress>`
  }${content}
 ${field("journal", "Session notes", a.notes)}
 <div class="row">${n ? btn("undo", "↶ Undo entry") : ""}${a.finished ? "" : btn("rest", "Rest 30s")}${btn("finish", a.finished ? "Save & finish" : "End early", a.finished ? "primary" : "")}</div></div>`;
}
function record(data, rating) {
  alternate = false;
  appendShot(state, data, rating);
  save();
  render();
}
function summary(a) {
  return `<div class="panel stack"><h2>${a.finished ? "Session complete" : "Session summary"}</h2>${stats(a.shots, 1)}
 ${a.mode === 4 ? "Best streak " + streak(a)[1] + " · " + (streak(a)[1] >= 3 ? "Qualified" : "Below three") : ""}
 ${a.key ? "<p>" + esc(a.key) + " · " + success(a.shots) + " / " + a.limit + "</p>" : ""}
 ${
   a.scores
     ? "<h3>Score " +
       a.scores.reduce((n, s) => n + s.score, 0) +
       "</h3>" +
       table(
         ["Hole", "Par", "Strokes", "Est. finish"],
         a.scores.map((s, i) => [i + 1, s.par, s.score, s.finish || "Pickup"]),
       )
     : ""
 }
 ${coach(a.shots)
   .map((t) => "<p>" + esc(t) + "</p>")
   .join("")}</div>`;
}
function measured(rows) {
  return rows.filter((s) => s.sourceType === "Measured" && s.carry != null);
}
function insights() {
  let rows = all(),
    names = [...new Set(rows.map((s) => s.name))];
  let group = rows.filter((s) => !filter || filter === s.name),
    rated = group.filter((s) => s.rating),
    obs = measured(group),
    errors = obs.map((s) => s.carry - s.target),
    points = obs.filter((s) => s.right != null);
  let extent = points.reduce(
    (m, s) => Math.max(m, Math.abs(s.right), Math.abs(s.carry - s.target)),
    15,
  );
  let trend = state.sessions
    .map((a) => ({
      a,
      shots: a.shots.filter((s) => !filter || filter === s.name),
    }))
    .filter((x) => x.shots.length);
  let count = (k) =>
    [...new Set(group.map((s) => s[k]).filter(Boolean))]
      .map((v) => esc(v) + " " + group.filter((s) => s[k] === v).length)
      .join(" · ") || "No observations";
  let tests = state.sessions.filter((a) => a.mode === 5 && a.finished);
  return (
    title("Insights") +
    (rows.length
      ? `<div class="stack">
 <div class="panel stack">${field("filter", "Club filter", filter, ["", ...names])}
 ${stats(group, trend.length)}<small>${rated.length} rated · all difficulty levels combined. Compare matched tests for progress.</small>
 <h3>Final direction</h3><p>${count("direction")}</p><h3>Contact</h3><p>${count("contact")}</p>
 ${coach(group)
   .map((t) => "<b>" + esc(t) + "</b>")
   .join("")}</div>
 <div class="panel stack"><h2>Skill by swing</h2><p>Weighted success estimate ± one model standard deviation. Proficiency requires at least 20 ratings across three dates. Established ≥70%, developing ≥50%, otherwise building.</p>
 ${table(
   ["Swing", "Shots", "Rated", "Estimate", "Level", "Measured carry", "SD"],
   [...new Set(group.map(label))].map((l) => {
     let g = group.filter((s) => label(s) === l),
       e = estimate(g),
       m = measured(g).map((s) => s.carry);
     return [
       l,
       g.length,
       e.n,
       e.n
         ? Math.round(e.p * 100) + " ± " + Math.round(e.u * 100) + " pp"
         : "—",
       e.mass < 15 ||
       e.n < 20 ||
       new Set(g.filter((s) => s.rating).map((s) => date(s.time))).size < 3
         ? "Unassessed"
         : e.p >= 0.7
           ? "Established"
           : e.p >= 0.5
             ? "Developing"
             : "Building",
       fmt(mean(m)) + " (n=" + m.length + ")",
       fmt(sd(m)),
     ];
   }),
 )}</div>
 <div class="panel stack"><h2>Measured dispersion</h2><p>Carry error · n=${obs.length} · bias ${fmt(mean(errors))} · SD ${fmt(sd(errors))} · short ${errors.filter((x) => x < 0).length} · long ${errors.filter((x) => x > 0).length}</p>
 ${
   points.length
     ? `<svg viewBox="-120 -120 240 240" style="width:100%;max-width:400px;margin:auto" role="img" aria-label="Lateral and carry errors"><path d="M-100 0H100M0-100V100" stroke="#466658" stroke-dasharray="2 2"/><circle r="4" fill="none" stroke="black"/>${points
         .slice(-500)
         .map(
           (s) =>
             `<circle cx="${(96 * s.right) / extent}" cy="${(96 * (s.target - s.carry)) / extent}" r="3" fill="#b44310" opacity=".66"/>`,
         )
         .join(
           "",
         )}</svg><small>Left / right · long above, short below · ±${fmt(extent)} per axis · last ${Math.min(points.length, 500)} paired measurements</small>`
     : "Record measured carry and lateral offset to plot landings."
 }</div>
 <div class="panel stack"><h2>Recent sessions</h2>
 ${
   trend.length > 1
     ? '<small>Rated success by session · oldest to newest · blank means unrated</small><div class="bars">' +
       trend
         .slice(-12)
         .map(
           ({ shots }) =>
             "<div><small>" +
             pct(shots) +
             '</small><span style="height:' +
             (parseInt(pct(shots)) || 0) +
             'px"></span></div>',
         )
         .join("") +
       "</div>"
     : ""
 }${table(
   ["Date", "Mode", "Rated", "Success", "Mean measured carry", "n"],
   trend
     .slice(-12)
     .map(({ a, shots }) => [
       date(a.start),
       name(a),
       shots.filter((s) => s.rating).length,
       pct(shots),
       fmt(mean(measured(shots).map((s) => s.carry))),
       measured(shots).length,
     ]),
 )}</div>
 <h2>Benchmarks · all clubs</h2>${
   tests.length
     ? tests
         .slice()
         .reverse()
         .map(
           (a) =>
             '<div class="panel"><b>' +
             date(a.start) +
             " · " +
             success(a.shots) +
             " / " +
             a.limit +
             "</b><p>" +
             esc(a.key) +
             " yd</p></div>",
         )
         .join("")
     : "Finish a benchmark to set a baseline."
 }
 <h2>History · all sessions</h2>${state.sessions
   .map(
     (a, i) =>
       `<details data-session="${i}"><summary>${date(a.start)} · ${name(a)} · ${a.shots.length} shots</summary><div></div></details>`,
   )
   .reverse()
   .join("")}</div>`
      : '<div class="panel stack"><h2>No finished sessions yet</h2><p>Save your first session to see club patterns, measured dispersion and benchmarks.</p>' +
        go("Practice", "Choose practice") +
        "</div>")
  );
}
function bag() {
  let wedges = state.bag
    .filter((c) => c.family === "Wedge")
    .sort((a, b) => a.carry - b.carry);
  return (
    title("My bag", btn("edit:-1", "+ Add swing", "primary")) +
    `<section class="stack"><p>Example distances are provisional. Add a separate entry for each swing length. Edit the golfer profile in Settings.</p>
 <div class="list">${state.bag.map((c, i) => btn("edit:" + i, `<span class="badge">${icon("Bag")}</span><span><h3>${esc(label(c))}</h3><small>${esc(c.family)} · ${esc(c.source)} · ${all().filter((s) => label(s) === label(c)).length} shots</small></span>${fmt(c.carry)} ${icon("more")}`)).join("")}</div>
 <h2>Wedge matrix</h2>${table(
   ["Swing", "Carry", "Gap", "Measured mean", "SD", "n"],
   wedges.map((c, i) => {
     let m = measured(
       all().filter((s) => label(s) === label(c) && s.target === c.carry),
     ).map((s) => s.carry);
     return [
       label(c),
       fmt(c.carry),
       i ? fmt(c.carry - wedges[i - 1].carry) : "—",
       fmt(mean(m)),
       fmt(sd(m)),
       m.length,
     ];
   }),
 )}</section>`
  );
}
function editor() {
  let c = state.bag[editing] || club("", 100, "Iron");
  let dist = (k, t, min = 0) =>
    number(
      k,
      t + " (" + unit() + ")",
      +(c[k] * scale()).toFixed(3),
      min,
      Math.ceil(600 * scale()),
      "required",
    );
  return `<form class="stack narrow" id="editor">${title(editing < 0 ? "Add swing" : "Edit swing", btn("Bag", "Cancel"))}<div class="panel fields">
 ${field("name", "Club name", c.name, null, "required")}${field("family", "Family", c.family, families)}${number("loft", "Loft °", c.loft, 0, 90)}${field("length", "Swing length", c.length, null, "required")}
 ${dist("carry", "Carry", 1)}${dist("total", "Total")}${dist("spread", "Lateral SD")}${dist("depth", "Carry SD")}
 ${field("shape", "Shape capability", c.shape, ["Stock", "Draw", "Fade", "Both"])}${field("flight", "Flight", c.flight, ["Stock", "High", "Low"])}${field("source", "Estimate confidence", c.source, ["Provisional", "Player estimate", "Measured baseline"])}</div>
 <button class="primary">Save swing</button>${editing >= 0 && state.bag.length > 1 ? btn("remove", "Remove swing") : ""}</form>`;
}
function settings() {
  let p = state.profile,
    f = (k, t, o) => field(k, t, p[k], o);
  return (
    title("Settings", btn("guide", "App tour")) +
    `<div class="stack"><form id="profile" class="panel stack"><h2>Player profile</h2><div class="fields">
 ${number("ability", "Estimated handicap", p.ability, 0, 54, "required")}${f("hand", "Dominant hand", ["Right", "Left"])}${f("goal", "Practice priority", ["Balanced", ...families])}${f("shape", "Preferred shape", ["Stock", "Draw", "Fade"])}${f("miss", "Typical miss")}${number("frequency", "Sessions per week", p.frequency, 0, 30)}${f("equipment", "Equipment")}${f("unit", "Units", ["yd", "m"])}${f("difficulty", "Difficulty", ["Easy", "Standard", "Hard"])}${f("feedback", "Feedback", ["Quick", "Detailed"])}${field("contrast", "Contrast", p.contrast ? "High" : "Normal", ["Normal", "High"])}</div><button class="primary">Save profile</button></form>
 <div class="panel stack"><h2>Local data</h2><p>Keep a backup outside this browser. JSON includes active practice and history. Videos and annotations stay separate in Swing. No cloud connection.</p>
 <div class="choice">${btn("backup", "Backup JSON")}${btn("csv", "Shot CSV")}${btn("atlas", "Atlas JSON")}</div>
 <label>Preview backup or compatible legacy JSON<input type="file" id="import" accept=".json"></label><div id="preview"></div></div></div>`
  );
}
function navigate(p) {
  page = p;
  render();
}
function render() {
  clean();
  clearInterval(rest);
  document.body.className = state.profile.contrast ? "high" : "";
  const guide = page === "Intro";
  const selected =
    page === "Setup"
      ? mode === 6
        ? "Play"
        : "Practice"
      : page === "Active"
        ? state.active.mode === 6
          ? "Play"
          : "Practice"
        : page === "Editor"
          ? "Bag"
          : page;
  document.body.dataset.page = page;
  const brand = '<div class="brand"><img src="mark.svg" alt="">RangeLab</div>';
  $("header").innerHTML =
    `<div class="bar">${brand}${guide ? btn("skipIntro", returnTo === "Today" ? "Skip tour" : "Close tour", "plain") : `<nav>${nav.map((t) => btn(t, icon(t) + t, selected === t ? "on" : "")).join("")}</nav><div class="tools">${btn("guide", "Tour", "plain")}<button aria-label="Settings" data-act="Settings" class="plain">${icon("Settings")}</button></div>`}</div>`;
  $("main").innerHTML = {
    Intro: () => intro(step, state, fmt, exampleAim),
    Today: home,
    Practice: () =>
      title("Practice") +
      (state.active
        ? go("resume", "Resume " + name(state.active))
        : menu([0, 1, 2, 3, 4, 5])),
    Setup: setup,
    Active: active,
    Bag: bag,
    Editor: editor,
    Settings: settings,
    Insights: insights,
    Swing: () => videoPage(state),
  }[page]();
  for (let button of document.querySelectorAll("nav button.on"))
    button.setAttribute("aria-current", "page");
  if (page === "Swing") videoAction("load", db, state).catch(error);
  for (const el of document.querySelectorAll('[data-act^="dir:"]'))
    el.setAttribute("aria-pressed", String(el.classList.contains("on")));
  if (guide) $("h1").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function error(e) {
  toast(e.message || "Storage unavailable. Check free space.");
}
let writes = 0;
function save() {
  if (failed) return;
  writes++;
  document.body.dataset.save = "pending";
  db.save(state)
    .then(() => {
      if (--writes === 0 && !failed) document.body.dataset.save = "saved";
    })
    .catch((e) => {
      document.body.dataset.save = "failed";
      failed = true;
      alert(
        "Saving stopped. Export a backup in Settings before reloading. " +
          e.message,
      );
    });
}
function download(kind) {
  let a = document.createElement("a");
  a.download = "rangelab-" + kind + (kind === "csv" ? ".csv" : ".json");
  a.href = URL.createObjectURL(
    new Blob(
      [
        kind === "csv"
          ? csv(state)
          : JSON.stringify(kind === "atlas" ? atlas(state) : state),
      ],
      { type: kind === "csv" ? "text/csv" : "application/json" },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function updateDirection(direction) {
  for (const b of document.querySelectorAll('[data-act^="dir:"]')) {
    const on = b.dataset.act === "dir:" + direction;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  }
}
async function action(key) {
  let [k, i] = key.split(":"),
    a = state.active;
  if (k === "sign") {
    const el = document.querySelector('input[name="' + i + '"]');
    if (el.value) {
      el.value = String(-Number(el.value));
      if (i === "right") {
        a.direction =
          +el.value < 0 ? "Left" : +el.value > 0 ? "Right" : "Center";
        updateDirection(a.direction);
        save();
      }
    } else {
      el.focus();
      toast("Enter a distance, then tap ± to reverse it.");
    }
    return;
  }
  if (k === "guide") {
    step = 0;
    exampleAim = null;
    returnTo = page === "Settings" ? "Settings" : "Today";
    if (page === "Active" || page === "Setup") returnTo = page;
    return navigate("Intro");
  }
  if (k === "sample") {
    $("#response").textContent = description(+i);
    document
      .querySelectorAll("[data-act^='sample:']")
      .forEach((el) =>
        el.setAttribute("aria-pressed", String(el.dataset.act === key)),
      );
    return;
  }
  if (k === "tour") {
    step = +i;
    return render();
  }
  if (k === "skipIntro") return exitTour();
  if (k === "view") {
    alternate = !alternate;
    return updatePlan();
  }
  if (nav.includes(k) || k === "Settings") {
    if (k === "Play") {
      if (a) return navigate("Active");
      mode = 6;
      return navigate("Setup");
    }
    if (k === "Insights") filter = "";
    return navigate(k);
  }
  if (k === "setup") {
    if (a) return navigate("Active");
    mode = +i;
    return navigate("Setup");
  }
  if (k === "start") {
    mode = 0;
    return begin();
  }
  if (k === "edit") {
    if (a) return toast("Finish practice before changing clubs.");
    editing = +i;
    return navigate("Editor");
  }
  if (k === "remove") {
    if (!confirm("Remove this swing from your bag?")) return;
    state.bag.splice(editing, 1);
    page = "Bag";
  }
  if (k === "delete") {
    if (!confirm("Permanently delete this session?")) return;
    state.sessions.splice(+i, 1);
    filter = "";
  }
  if (["backup", "atlas", "csv"].includes(k)) return download(k);
  if (k === "import") {
    if (pending.restore) {
      if (
        !confirm(
          "Replace all profile, bag and session data with the previewed backup?",
        )
      )
        return;
      state = pending.restore;
    } else
      state.sessions = state.sessions
        .concat(pending.add)
        .sort((a, b) => a.start - b.start);
    pending = null;
  }
  if (k === "video") return videoAction(i, db, state);
  if (k === "pause") {
    a.paused = Date.now();
  }
  if (k === "resume") {
    alternate = false;
    if (a.paused) a.breaks = (a.breaks || 0) + Date.now() - a.paused;
    a.paused = null;
    page = "Active";
  }
  if (k === "rest") {
    let t = 30,
      el = $("[data-act=rest]");
    clearInterval(rest);
    rest = setInterval(() => {
      el.textContent = --t ? t + "s remaining" : "Rest 30s";
      if (!t) clearInterval(rest);
    }, 1000);
    return;
  }
  if (k === "undo") {
    alternate = false;
    undoEntry(a);
  }
  if (k === "finish") {
    if (
      !a.finished &&
      !confirm("End this session now? Recorded shots will be kept.")
    )
      return;
    a.duration = Date.now() - a.start - (a.breaks || 0);
    if (a.shots.length) state.sessions.push(a);
    state.active = null;
    filter = "";
    page = "Insights";
  }
  if (k === "toggle") {
    let form = $("#feedback"),
      values = Object.fromEntries(new FormData(form));
    a.detail = !a.detail;
    form.outerHTML = feedback(a, a.current);
    updateDirection(a.direction);
    for (let [key, value] of Object.entries(values)) {
      let el = $("#feedback").elements.namedItem(key);
      if (el) el.value = value;
    }
    return save();
  }
  if (k === "dir") {
    a.direction = a.direction === i ? "" : i;
    const lateral = $("input[name=right]");
    if (lateral?.value && a.direction) {
      lateral.value =
        a.direction === "Center"
          ? "0"
          : String(
              Math.abs(+lateral.value) * (a.direction === "Left" ? -1 : 1),
            );
    }
    updateDirection(a.direction);
    return save();
  }
  if (k === "skip") {
    if ($("#feedback").reportValidity())
      record(Object.fromEntries(new FormData($("#feedback"))), "");
    return;
  }
  if (k === "pin") {
    a.aim = currentHole(a).pin;
    save();
    return updatePlan();
  }
  if (k === "reaim") {
    alternate = false;
    a.committed = false;
  }
  if (k === "commit") {
    let h = currentHole(a),
      target = distance(a.aim, a.ball),
      c = state.bag[a.club],
      l = lie(h, a.ball);
    if (target < 1 || target > 600)
      return toast("Choose a reachable aim point.");
    let { effective } = strategy(h, a.ball, a.aim, c);
    a.current = {
      ...effective,
      target: effective.carry,
      lie: l,
      cue:
        effective.carry < c.carry
          ? "Partial recovery · carry " + fmt(effective.carry)
          : "Aim along the line to your " + fmt(target) + " marker.",
    };
    a.committed = true;
  }
  save();
  render();
}
function updatePlan() {
  const y = window.scrollY;
  const open = $("#aimTools").open;
  const focus = document.activeElement;
  const restore =
    focus.name === "club"
      ? "[name=club]"
      : focus.dataset.act
        ? '[data-act="' + focus.dataset.act + '"]'
        : null;
  $(".round").outerHTML = planner(state, fmt, scale(), alternate);
  $("#aimTools").open = open;
  if (restore) $(restore)?.focus({ preventScroll: true });
  window.scrollTo(0, y);
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-act]");
  if (b) return action(b.dataset.act).catch(error);
  let svg = e.target.closest("#course");
  if (svg) {
    let p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        svg.getScreenCTM().inverse(),
      ),
      a = state.active;
    const demo = page === "Intro";
    if (
      p.x >= 0 &&
      p.x <= 200 &&
      p.y >= 0 &&
      p.y <= (demo ? example : currentHole(a)).h
    ) {
      if (demo) {
        exampleAim = { x: p.x, y: p.y };
        return render();
      }
      a.aim = { x: p.x, y: p.y };
      save();
      updatePlan();
    } else toast("Outside the boundary. Aim inside the dashed lines.");
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  let d = Object.fromEntries(new FormData(e.target));
  if (e.target.id === "personal") {
    Object.assign(state.profile, {
      goal: d.goal,
      ability: +d.ability,
      unit: d.unit,
    });
    save();
    return exitTour();
  }
  if (e.target.id === "fine") {
    const a = state.active;
    const x = a.ball.x + yards(d.side),
      y = a.ball.y - yards(d.forward);
    if (x < 0 || x > 200 || y < 0 || y > currentHole(a).h)
      return toast("That point is outside this map.");
    a.aim = { x, y };
    alternate = false;
    save();
    updatePlan();
    return;
  }
  if (e.target.id === "setup") return begin(d);
  if (e.target.id === "feedback" && e.submitter)
    return record(d, e.submitter.value);
  if (e.target.id === "editor") {
    for (let k of ["carry", "total", "spread", "depth"])
      d[k] = +yards(d[k]).toFixed(3);
    if (
      d.length.length > 40 ||
      !d.name.trim() ||
      !d.length.trim() ||
      d.name.length > 60 ||
      state.bag.some((c, i) => i !== editing && label(c) === label(d))
    )
      return toast("Use a distinct club and swing length.");
    let bag = state.bag.slice();
    bag[editing < 0 ? bag.length : editing] = d;
    try {
      validate({ ...state, bag });
    } catch {
      return toast("Check distances and club details.");
    }
    state.bag = bag;
    page = "Bag";
  }
  if (e.target.id === "profile") {
    state.profile = {
      ...d,
      ability: +d.ability,
      frequency: +d.frequency,
      contrast: d.contrast === "High",
    };
    toast("Profile saved");
  }
  save();
  render();
});
document.addEventListener("input", (e) => {
  if (e.target.name === "journal") {
    state.active.notes = e.target.value;
    save();
  }
});
document.addEventListener("change", async (e) => {
  let el = e.target,
    a = state.active;
  if (
    el.name === "right" &&
    el.value &&
    a.direction === "Left" &&
    el.valueAsNumber > 0
  ) {
    el.value = -el.valueAsNumber;
  }
  if (el.name === "right" && el.value) {
    a.direction =
      el.valueAsNumber < 0 ? "Left" : el.valueAsNumber > 0 ? "Right" : "Center";
    updateDirection(a.direction);
    save();
  }
  if (el.name === "filter") {
    filter = el.value;
    render();
  }
  if (page === "Active" && el.name === "club") {
    a.club = el.selectedIndex;
    save();
    updatePlan();
  }
  if (el.id === "import") {
    let file = el.files[0];
    pending = null;
    $("#preview").textContent = "";
    if (!file || file.size > 25000000) return toast("Choose JSON up to 25 MB.");
    try {
      pending = preview(await file.text(), state);
      let p = pending;
      $("#preview").innerHTML =
        "<p>" +
        (p.restore
          ? "Replace with " +
            p.restore.sessions.length +
            " sessions and " +
            p.restore.bag.length +
            " swings."
          : p.add.length +
            " new · " +
            p.duplicates +
            " duplicate · " +
            p.rejected +
            " incompatible sessions") +
        "</p>" +
        (p.restore || p.add.length ? btn("import", "Confirm import") : "");
    } catch {
      $("#preview").textContent =
        "Invalid or incompatible data. Nothing changed.";
    }
  }
});
try {
  db = await local();
  state = await db.load();
  if (new URLSearchParams(location.search).has("welcome") || openTour())
    page = "Intro";
  render();
} catch (e) {
  $("main").textContent =
    "Unable to open RangeLab. Check browser storage. " + e.message;
}

document.addEventListener(
  "toggle",
  (e) => {
    const section = e.target;
    if (!section.matches("details[data-session]")) return;
    const i = Number(section.dataset.session);
    const a = state.sessions[i];
    section.lastElementChild.innerHTML =
      section.open && a
        ? `<div class="stack">${summary(a)}<p>${esc(a.notes)}</p>${table(
            [
              "Swing",
              "Target",
              "Rating",
              "Final",
              "Carry",
              "Source",
              "Placement",
              "Lie after",
              "Intent",
              "Flight",
              "Start",
              "Curve",
              "Contact",
              "Offset",
              "Total",
              "Confidence",
              "Notes",
            ],
            a.shots.map((s) => [
              label(s),
              fmt(s.target),
              s.rating,
              s.direction,
              fmt(s.carry),
              s.sourceType,
              s.placement,
              s.result?.terrain,
              s.shape,
              s.actualFlight,
              s.startLine,
              s.curve,
              s.contact,
              fmt(s.right),
              fmt(s.totalActual),
              s.confidence,
              s.notes,
            ]),
          )}${btn("delete:" + i, "Delete session")}</div>`
        : "";
  },
  true,
);
