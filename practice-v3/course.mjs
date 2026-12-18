import { rng, mean } from "./engine.mjs";
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function hole(seed, index, layout = 2) {
  let rand = rng(seed + index * 83179),
    par = [4, 3, 5][index % 3],
    d = Math.round({ 3: 125, 4: 330, 5: 470 }[par] + rand() * 65);
  let bend = (rand() < 0.5 ? -1 : 1) * (par === 3 ? 9 : 23 + rand() * 12);
  let pin = { x: 100, y: 40 },
    tee = { x: 100, y: d + 40 };
  let mid = { x: 100 + bend, y: 40 + d * 0.52 };
  let hazards = [
    { x: 77, y: 51, r: 10, type: "Sand" },
    { x: 121, y: 33, r: 8, type: "Sand" },
    { x: mid.x - Math.sign(bend) * 35, y: mid.y, r: 25, type: "Water" },
    { x: mid.x + Math.sign(bend) * 27, y: mid.y + 25, r: 11, type: "Sand" },
    { x: mid.x - Math.sign(bend) * 50, y: mid.y - 55, r: 14, type: "Trees" },
  ];
  if (par === 5) hazards.push({ x: 115, y: 165, r: 17, type: "Water" });
  if (layout === 2) {
    // The par-three grove must stay clear of the green.
    if (par === 3)
      hazards[4] = {
        ...hazards[4],
        x: 100 - Math.sign(bend) * 67,
        y: mid.y + 40,
      };
    for (const z of hazards) z.phase = rand() * Math.PI * 2;
  }
  return { par, d, pin, tee, mid, hazards, h: d + 85, layout };
}
export const currentHole = (a) => hole(a.seed, a.index, a.layout ?? 1);
export function radius(z, angle) {
  if (z.phase == null) return z.r;
  const t = angle + z.phase;
  return (
    z.r *
    (1 +
      0.17 * Math.sin(2 * t) +
      0.135 * Math.cos(3 * t) +
      0.065 * Math.sin(5 * t))
  );
}
export function inside(z, p) {
  return distance(z, p) <= radius(z, Math.atan2(p.y - z.y, p.x - z.x));
}
export function halfWidth(h, y) {
  if (h.layout !== 2) return 21;
  const t = (y - h.pin.y) / h.d;
  return (
    (18 + 5 * Math.sin(Math.PI * t) + 3 * Math.sin(t * 15)) *
    (1 - 0.48 * Math.max(0, (t - 0.78) / 0.22))
  );
}
export function line(h, y) {
  let { pin, tee, mid } = h;
  if (h.layout === 2) {
    const t = Math.min(1, Math.max(0, (y - pin.y) / h.d));
    return (
      100 +
      (mid.x - 100) * Math.sin(Math.PI * t) ** 1.4 +
      4 * Math.sin(t * Math.PI * 4)
    );
  }
  return (
    mid.x + ((100 - mid.x) * (y - mid.y)) / ((y > mid.y ? tee : pin).y - mid.y)
  );
}
export function lie(h, b) {
  if (b.x < 8 || b.x > 192 || b.y < 6 || b.y > h.h - 6) return "OB";
  if (distance(h.pin, b) <= 16) return "Green";
  let hazard = h.hazards.find((z) => inside(z, b));
  if (hazard) return hazard.type;
  if (distance(h.tee, b) <= 6) return "Tee";
  return b.y >= 40 &&
    b.y < h.tee.y - 15 &&
    Math.abs(line(h, b.y) - b.x) <= halfWidth(h, b.y)
    ? "Fairway"
    : "Rough";
}
export function land(ball, aim, carry, right) {
  let d = distance(ball, aim) || 1,
    dx = (aim.x - ball.x) / d,
    dy = (aim.y - ball.y) / d;
  return {
    x: ball.x + dx * carry - dy * right,
    y: ball.y + dy * carry + dx * right,
  };
}
export function resolve(h, ball, end, count) {
  let terrain = lie(h, end),
    penalty = Number(["Water", "OB"].includes(terrain));
  let pos = penalty ? ball : end,
    rem = distance(pos, h.pin);
  let finish =
    terrain === "Green"
      ? rem < 2
        ? 1
        : 2
      : rem < 32
        ? terrain === "Sand"
          ? 4
          : 3
        : 0;
  return {
    terrain,
    penalty,
    pos,
    finish,
    done: !!finish || count + 1 + penalty >= h.par + 5,
    strokes: count + 1 + penalty + finish,
  };
}
export function risk(h, ball, aim, c) {
  let rand = rng(712),
    normal = () =>
      Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  let samples = Array.from({ length: 300 }, () =>
    resolve(
      h,
      ball,
      land(
        ball,
        aim,
        Math.max(0, c.carry + c.depth * normal()),
        c.spread * normal(),
      ),
      0,
    ),
  );
  return {
    hazard: Math.round(
      100 *
        mean(
          samples.map((s) =>
            Number(["OB", "Water", "Trees", "Sand"].includes(s.terrain)),
          ),
        ),
    ),
    remain: Math.round(mean(samples.map((s) => distance(s.pos, h.pin)))),
  };
}
// Range conditions are physical, so a recovery instruction changes the requested swing.
export function strategy(h, ball, aim, c) {
  let terrain = lie(h, ball);
  let cap = terrain === "Trees" ? 85 : terrain === "Sand" ? 130 : 600;
  let stock = Math.min(cap, c.carry);
  let effective = {
    ...c,
    carry: stock,
    spread:
      c.spread *
      (["Sand", "Trees"].includes(terrain)
        ? 1.45
        : terrain === "Rough"
          ? 1.2
          : 1),
  };
  let model = risk(h, ball, aim, effective);
  let crossing = [];
  for (let z of h.hazards) {
    let stops = [];
    for (let d = 1; d <= Math.ceil(distance(ball, aim)); d++) {
      if (inside(z, land(ball, aim, d, 0))) stops.push(d);
    }
    if (stops.length)
      crossing.push({ type: z.type, near: stops[0], far: stops.at(-1) });
  }
  return { effective, model, crossing };
}
