export function rng(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const mean = (a) =>
  a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
export const sd = (a) => {
  let meanCached = mean(a);
  return a.length < 2
    ? null
    : Math.sqrt(
        a.reduce((s, x) => s + (x - meanCached) ** 2, 0) / (a.length - 1),
      );
};
export const ratings = ["Success", "Playable", "Poor"];
export const modes = [
  "Adaptive random",
  "Fundamentals",
  "Shotmaking",
  "Wedge lab",
  "Pressure",
  "Benchmark",
  "Course",
];
export const families = ["Driver", "Wood", "Iron", "Wedge"];
export const club = (name, carry, family, loft = "", length = "Full") => ({
  name,
  carry,
  total: carry,
  family,
  loft,
  length,
  spread: Math.round(carry * 0.08),
  depth: Math.round(carry * 0.06),
  flight: "Stock",
  shape: "Stock",
  source: "Provisional",
});
export function initial() {
  return {
    version: 3,
    profile: {
      hand: "Right",
      ability: 18,
      goal: "Balanced",
      miss: "Hook",
      shape: "Stock",
      frequency: 2,
      equipment: "Range markers",
      unit: "yd",
      difficulty: "Standard",
      feedback: "Quick",
      contrast: false,
    },
    bag: [
      club("Driver", 250, "Driver"),
      club("7 iron", 155, "Iron"),
      club("52°", 100, "Wedge", 52),
      club("56°", 75, "Wedge", 56, "¾"),
      club("56°", 50, "Wedge", 56, "Half"),
    ],
    sessions: [],
    active: null,
  };
}
export const label = (c) =>
  c.name + (c.length === "Full" ? "" : " · " + c.length);
export function estimate(rows, now = Date.now()) {
  let a = 3,
    b = 2,
    n = 0;
  for (let s of rows) {
    if (!ratings.includes(s.rating)) continue;
    let w = 2 ** (-Math.max(0, now - s.time) / 5184000000);
    if (s.rating === "Success") a += w;
    else b += w;
    n++;
  }
  let p = a / (a + b);
  return { p, n, u: Math.sqrt((p * (1 - p)) / (a + b + 1)), mass: a + b - 5 };
}
export function weights(bag, rows, profile, now = Date.now()) {
  let recent = rows.slice(-10),
    last = recent.slice(-2),
    distinct = new Set(bag.map((c) => c.name)).size;
  let list = bag.map((c) => {
    let same = (s) => s.name === c.name && s.length === c.length;
    let skill = estimate(rows.filter(same), now),
      f = estimate(
        rows.filter((s) => s.family === c.family && !same(s)),
        now,
      );
    let p = skill.p + ((f.p - 0.6) * 2) / (5 + skill.mass);
    let exposure = recent.filter(same).length;
    let goal = profile.goal === c.family;
    let repeat = last.length === 2 && last.every((s) => s.name === c.name);
    let w =
      (({ Driver: 1, Wood: 0.65, Iron: 1.6, Wedge: 1.2 }[c.family] /
        bag.filter((x) => x.family === c.family).length) *
        (1.65 - p) *
        (1 + 2 * skill.u) *
        (goal ? 2 : 1)) /
      (1 + 0.65 * exposure);
    if (distinct > 1 && repeat) w = 0;
    else if (last.at(-1)?.name === c.name) w *= 0.42;
    if (
      c.family === "Driver" &&
      recent.filter((s) => s.family === "Driver").length >= 3
    )
      w *= 0.55;
    return {
      c,
      w,
      p,
      why:
        (goal ? "Training priority. " : "") +
        skill.n +
        " rated with this swing, " +
        exposure +
        " in the last ten. " +
        (skill.n < 6
          ? "Building evidence."
          : p < 0.5
            ? "Extra weight for low success."
            : "Maintaining coverage."),
    };
  });
  let sum = list.reduce((s, x) => s + x.w, 0);
  return list.map((x) => ({ ...x, w: x.w / sum }));
}
export function next(state, random = Math.random) {
  let { active: a, profile, bag } = state,
    i = a.shots.length,
    m = a.mode;
  let rows = state.sessions.flatMap((s) => s.shots).concat(a.shots);
  let pool = m === 3 ? bag.filter((c) => c.family === "Wedge") : bag;
  let r = random(),
    choices = weights(pool, rows, profile),
    pick =
      choices.find((x) => (r -= x.w) < 0) ?? choices.findLast((x) => x.w > 0);
  let { c, p, why } = pick;
  if (m === 5) c = a.test[i % a.test.length];
  if (m === 1 && a.block) c = a.block;
  if (m === 3 && a.drill === "Ladder")
    c = pool.sort((a, b) => a.carry - b.carry)[i % pool.length];
  if (c !== pick.c) p = choices.find((x) => label(x.c) === label(c))?.p ?? 0.6;
  let target = c.carry,
    flight = c.flight,
    shape = c.shape === "Both" ? profile.shape : c.shape;
  let cue = "Pick a landing spot. Commit to the line.";
  if (m === 0 && c.shape === "Both" && random() < 0.35)
    shape = random() < 0.5 ? "Fade" : "Draw";
  if (m === 0 && c.family === "Driver")
    cue = "Choose two fairway edges and start between them.";
  if (m === 0 && c.family === "Wedge")
    cue = "Land on the front edge of your chosen spot.";
  if (m === 1) cue = a.drill;
  if (m === 2) {
    let options =
      c.family === "Driver"
        ? ["High", "Low"]
        : ["Low", "High", "Knockdown", "Punch recovery"];
    flight =
      options[
        Math.floor(random() * (profile.ability > 24 ? 2 : options.length))
      ];
    if (c.shape === "Both") shape = random() < 0.5 ? "Draw" : "Fade";
    if (["Knockdown", "Punch recovery"].includes(flight))
      target = Math.max(
        1,
        Math.round(target * (flight === "Knockdown" ? 0.85 : 0.6)),
      );
    cue = "Choose a window for the ball to fly through.";
  }
  if (m === 3) {
    if (a.drill === "Precision" || a.drill === "Random carry")
      target = Math.max(
        1,
        target - Math.floor(random() * Math.min(11, target * 0.15)),
      );
    cue = "Land level with the marker. Record carry for calibration.";
  }
  if (m === 4)
    cue = "Final stretch. Make three consecutive successes before ball ten.";
  if (m === 5) {
    cue = "Stock swing. Score only landings inside the target circle.";
    flight = shape = "Stock";
  }
  let width = Math.max(
    6,
    Math.round(
      target *
        (m === 5
          ? 0.18
          : (0.17 + Math.min(40, profile.ability) * 0.002) *
            { Easy: 1.25, Standard: 1, Hard: 0.78 }[profile.difficulty] *
            (1.3 - 0.5 * p)),
    ),
  );
  if (m === 3 && a.drill === "Precision")
    width = Math.max(4, Math.round(width * 0.65));
  return { ...c, target, width, flight, shape, cue, why: m === 0 ? why : cue };
}
export function coach(rows) {
  let notes = [];
  for (let name of new Set(rows.map((s) => s.name))) {
    let group = rows.filter((s) => s.name === name).slice(-30);
    let dir = group.filter((s) => s.direction);
    for (let d of ["Left", "Right"]) {
      let k = dir.filter((s) => s.direction === d).length;
      if (dir.length >= 8 && k / dir.length >= 0.6)
        notes.push(
          name +
            " finished " +
            d.toLowerCase() +
            " " +
            k +
            "/" +
            dir.length +
            " times. Test a start-line gate.",
        );
    }
    let contact = group.filter((s) => s.contact);
    if (
      contact.length >= 8 &&
      contact.filter((s) => s.contact !== "Solid").length >= contact.length / 2
    )
      notes.push(
        name +
          " · at least half of " +
          contact.length +
          " contacts off center. Try a short contact block.",
      );
    let errors = group
      .filter((s) => s.sourceType === "Measured" && s.carry != null)
      .map((s) => s.carry - s.target);
    if (
      errors.length >= 8 &&
      Math.abs(mean(errors)) > Math.max(5, sd(errors) * 0.6)
    )
      notes.push(
        name +
          " · " +
          errors.length +
          " measured carries lean " +
          (mean(errors) > 0 ? "long" : "short") +
          ". Retest stock carry.",
      );
  }
  let rated = rows
    .filter((s) => s.rating)
    .slice(-20)
    .map((s) => Number(s.rating === "Success"));
  if (
    rated.length === 20 &&
    mean(rated.slice(0, 10)) - mean(rated.slice(10)) >= 0.4
  )
    notes.unshift(
      "Success dropped ≥40 points across two ten-shot blocks. Check fatigue and target difficulty. Take a break.",
    );
  return notes.length
    ? notes.slice(0, 2)
    : [
        rows.length
          ? "Build a comparison with a fixed benchmark on another day."
          : "Start with varied targets. Record final direction to uncover a pattern.",
      ];
}
