import { next, label } from "./engine.mjs";
import { currentHole, distance, line, lie, land, resolve } from "./course.mjs";
export const uid = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
function prepare(state, a) {
  let h = currentHole(a);
  if (!a.ball) {
    a.ball = h.tee;
    a.count = 0;
  }
  let rem = distance(a.ball, h.pin),
    terrain = lie(h, a.ball);
  let max = terrain === "Trees" ? 85 : terrain === "Sand" ? 130 : 600;
  let eligible = state.bag
    .map((c, i) => ({ c, i }))
    .filter((x) => x.c.carry <= max);
  if (!eligible.length) eligible = state.bag.map((c, i) => ({ c, i }));
  a.club = eligible.sort(
    (x, y) => Math.abs(rem - x.c.carry) - Math.abs(rem - y.c.carry),
  )[0].i;
  let y = Math.max(40, a.ball.y - state.bag[a.club].carry);
  a.aim = rem < state.bag[a.club].carry + 15 ? h.pin : { x: line(h, y), y };
  a.committed = false;
}
export function startSession(state, mode, d = {}, random = Math.random) {
  if (state.active) throw Error("Session already active");
  let m = mode,
    a = (state.active = {
      id: uid(),
      start: Date.now(),
      mode: m,
      limit: Number(d.limit || 20),
      shots: [],
      notes: "",
      drill: d.drill || "",
      detail: state.profile.feedback === "Detailed",
    });
  if (m === 1) a.block = state.bag.find((c) => label(c) === d.block) || null;
  if (m === 4) a.limit = 10;
  if (m === 5) {
    a.test = structuredClone(state.bag);
    a.limit = a.test.length * 2;
    a.key =
      "Circle v1 · " +
      d.conditions +
      " · " +
      a.test.map((c) => label(c) + " " + c.carry).join(", ");
  }
  if (m === 6) {
    Object.assign(a, {
      seed: Math.floor(+d.seed),
      layout: 2,
      index: 0,
      scores: [],
      count: 0,
    });
    prepare(state, a);
  } else a.current = next(state, random);
  return a;
}
export function appendShot(state, data, rating, random = Math.random) {
  const yards = (x) =>
    x == null || x === ""
      ? null
      : Number(x) / (state.profile.unit === "m" ? 0.9144 : 1);
  let a = state.active,
    c = a.current,
    play = a.mode === 6;
  let s = {
    ...c,
    ...data,
    stockCarry: c.carry,
    time: Date.now(),
    rating,
    direction: a.direction || "",
    carry: yards(data.carry),
    right: yards(data.right),
    totalActual: yards(data.totalActual),
    sourceType: data.sourceType || "Estimated",
  };
  if (s.right != null)
    s.direction = s.right < 0 ? "Left" : s.right > 0 ? "Right" : "Center";
  if (play) {
    let h = currentHole(a),
      measured =
        s.sourceType === "Measured" && s.carry != null && s.right != null;
    s.placement = measured ? "Measured" : "Simulated";
    let k = rating === "Poor" ? 2.4 : rating === "Playable" ? 1.25 : 0.43;
    let lateral =
      s.right ??
      (s.direction === "Center"
        ? 0
        : (s.direction === "Left"
            ? -1
            : s.direction === "Right"
              ? 1
              : random() < 0.5
                ? -1
                : 1) *
          c.spread *
          k);
    let carry =
      s.carry ?? Math.max(0, c.carry + c.depth * k * (random() * 2 - 1));
    s.before = {
      ball: a.ball,
      aim: a.aim,
      index: a.index,
      count: a.count,
      club: a.club,
    };
    s.end = land(a.ball, a.aim, carry, lateral);
    s.result = resolve(h, a.ball, s.end, a.count);
    a.ball = s.result.pos;
    a.count = s.result.strokes;
    if (s.result.done) {
      a.scores.push({ par: h.par, score: a.count, finish: s.result.finish });
      a.index++;
      a.ball = null;
    }
    a.finished = a.index === a.limit;
    if (!a.finished) prepare(state, a);
  }
  a.shots.push(s);
  a.direction = "";
  if (!play) {
    a.finished = a.shots.length >= a.limit;
    if (!a.finished) a.current = next(state, random);
  }
  return s;
}
export function undoEntry(a) {
  let s = a.shots.pop();
  a.current = Object.fromEntries(
    Object.entries(s).filter(
      ([k]) =>
        ![
          "before",
          "end",
          "result",
          "time",
          "rating",
          "direction",
          "right",
          "totalActual",
          "sourceType",
          "placement",
          "notes",
          "contact",
          "actualFlight",
          "curve",
          "startLine",
          "confidence",
        ].includes(k),
    ),
  );
  a.current.carry = s.stockCarry;
  a.finished = false;
  a.direction = s.direction;
  if (a.mode === 6) {
    let { ball, aim, index, count, club } = s.before;
    Object.assign(a, { ball, aim, index, count, club });
    a.scores.length = a.index;
    a.committed = true;
  }
}
