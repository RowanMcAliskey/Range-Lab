import { rng } from "./engine.mjs";
import { line, halfWidth, radius, land, distance } from "./course.mjs";

const series = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const point = (x, y) => x.toFixed(2) + " " + y.toFixed(2);
function outline(z) {
  return (
    "M" +
    series(72, (i) => {
      const t = (i * Math.PI) / 36,
        r = radius(z, t);
      return point(z.x + r * Math.cos(t), z.y + r * Math.sin(t)) + " ";
    }) +
    "Z"
  );
}
function corridor(h) {
  const bottom = h.tee.y - 15,
    n = Math.ceil((bottom - 40) / 3);
  function edge(side, i) {
    const y = 40 + ((bottom - 40) * i) / n;
    return point(line(h, y) + side * halfWidth(h, y), y) + " ";
  }
  return (
    "M" +
    series(n + 1, (i) => edge(1, i)) +
    series(n + 1, (i) => edge(-1, n - i)) +
    "Z"
  );
}
function trees(rand, count, x, y, w, h) {
  return series(count, () => {
    const scale = 0.55 + rand() * 0.82;
    const tone = ["#2f7147", "#4c8646", "#206043", "#377946", "#508746"][
      Math.floor(rand() * 5)
    ];
    return `<use href="#pine" transform="translate(${point(x + w * rand(), y + h * rand())}) scale(${scale.toFixed(2)})" color="${tone}"/>`;
  });
}
function terrain(h) {
  const rand = rng(Math.floor(h.mid.x * 12345) + h.d);
  const path = corridor(h);
  // A scalloped edge leaves breathing room around the playable boundary.
  const verge = (side) =>
    series(30, (i) => {
      const y = (h.h * i) / 29;
      const spread = 7 + (19 * (1 + Math.sin(i * 0.61 + side + h.d))) / 2;
      const x = side === 1 ? 195 + spread : 5 - spread;
      return `<circle cx="${x}" cy="${y}" r="29" fill="#487c3f"/>${trees(rand, 6, x - 15, y - 10, 30, 20)}`;
    });
  const groves = h.hazards
    .map((z, i) => {
      const d = outline(z);
      if (z.type === "Trees")
        return `<clipPath id="grove${i}"><path d="${d}"/></clipPath><path d="${d}" fill="#1f5036"/><g clip-path="url(#grove${i})">${trees(rand, 32, z.x - 18, z.y - 18, 36, 36)}</g>`;
      const pond = z.type === "Water";
      return `<path d="${d}" fill="none" stroke="${pond ? "#40744e" : "#608539"}" stroke-width="${pond ? 6 : 3}"/>
    <path d="${d}" fill="${pond ? "url(#pond)" : "url(#sand)"}" stroke="${pond ? "#a2d7bd" : "#e0c68b"}" stroke-width="1.5"/>
    <path d="${d}" fill="url(#${pond ? "waves" : "dots"})"/>`;
    })
    .join("");
  return `<defs>
 <linearGradient id="pond" x2=".3" y2="1"><stop stop-color="#247784"/><stop offset="1" stop-color="#75cbd0"/></linearGradient>
 <linearGradient id="sand" x2=".3" y2="1"><stop stop-color="#d7bb81"/><stop offset=".32" stop-color="#ffe9b0"/><stop offset="1" stop-color="#fff2ca"/></linearGradient>
 <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".55" fill="#74563c" opacity=".52"/></pattern>
 <pattern id="waves" width="12" height="7" patternUnits="userSpaceOnUse"><path d="M0 3q3 -2 6 0t6 0" fill="none" stroke="#dcfffb" opacity=".68" stroke-width=".9"/></pattern>
 <pattern id="stripe" width="10" height="25" patternUnits="userSpaceOnUse" patternTransform="rotate(26)"><rect width="10" height="25" fill="#a5cf68"/><rect width="10" height="12.5" fill="#b9d975"/></pattern>
 <pattern id="grain" patternUnits="userSpaceOnUse" width="47" height="47">${series(230, () => `<circle cx="${rand() * 47}" cy="${rand() * 47}" r=".57" fill="${rand() < 0.5 ? "#fff" : "#183823"}"/>`)}</pattern>
 <g id="pine"><ellipse cx="3.9" cy="5.2" rx="9" ry="7" fill="#103825" opacity=".38" transform="rotate(38)"/>
 <path fill="#173f30" d="M-8-3L-5-4-4-8 1-7 5-8 6-5 9-3 8 1 9 4 6 5 5 8 1 7-2 9-5 6-8 6-7 3-10 0Z"/>
 <path fill="currentColor" d="M-8-3L-5-4-4-9 1-7 5-8 6-5 9-3 6 0 7 3 4 3 2 6-2 4-5 6-5 2-9 1Z"/>
 <path fill="#c1df72" opacity=".46" d="M-8-3L-5-4-4-9 0-7 5-8 3-5-1-5-2-2-5-1-7 2-9 0Z"/></g>
 <pattern id="woodland" width="110" height="115" patternUnits="userSpaceOnUse"><rect width="110" height="115" fill="#26573b"/>${trees(rand, 155, -9, -9, 130, 131)}</pattern>
 <radialGradient id="grass" r=".68"><stop stop-color="#92bc50"/><stop offset=".72" stop-color="#689f48"/><stop offset="1" stop-color="#3c753c"/></radialGradient>
 </defs>
 <rect x="-900" y="-900" width="2000" height="2400" fill="url(#woodland)"/>
 <rect x="-18" width="236" height="${h.h}" rx="19" fill="url(#grass)"/>
 ${verge(-1)}${verge(1)}
 <rect x="0" width="200" height="${h.h}" rx="10" fill="url(#grass)"/>
 ${series(13, (i) => `<path d="M-4 ${i * 58}q100 -38 212 -6" stroke="#245731" stroke-opacity=".065" stroke-width="24" fill="none"/>`)}
 ${trees(rand, Math.floor(h.h / 3), -12, 0, 16, h.h)}${trees(rand, Math.floor(h.h / 3), 196, 0, 16, h.h)}
 <rect x="8" y="6" width="184" height="${h.h - 12}" stroke="white" opacity=".8" fill="none" stroke-dasharray="6 5"/>
 <path d="${path}" fill="none" stroke="#79b24a" stroke-width="16" stroke-linejoin="round"/>
 <path d="${path}" fill="url(#stripe)" stroke="#85ba4b" stroke-width="1.3"/>
 <circle cx="100" cy="40" r="22" fill="#90bc56"/>
 ${groves}
 <circle cx="100" cy="40" r="16" fill="#d0ed88" stroke="#a2ce62" stroke-width="1.4"/>
 <rect x="90" y="${h.tee.y - 9}" width="20" height="18" rx="5" fill="#407636"/>
 <rect x="93" y="${h.tee.y - 6}" width="14" height="12" rx="3" fill="#b8dd7b"/>
 <rect x="-500" y="-100" width="1200" height="${h.h + 200}" opacity=".105" fill="url(#grain)"/>`;
}
// Keep the yard grid isotropic. SVG's meet transform is also used to convert taps.
export function map(h, b, a, c, alternate = false, trail = []) {
  const deg = (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI;
  const center = land(b, a, c.carry, 0);
  const zoom = alternate && distance(h.tee, b) < 1;
  const whole = alternate && !zoom;
  const height = zoom
    ? 124
    : whole
      ? h.h
      : Math.min(h.h, Math.max(165, b.y + 40, a.y + 20));
  const width = zoom
    ? 112
    : whole
      ? 200
      : Math.max(
          150,
          Math.abs(b.x - 100) * 2 + 35,
          Math.abs(a.x - 100) * 2 + 32,
        );
  const left = (zoom ? a.x : 100) - width / 2;
  const top = zoom ? Math.max(0, Math.min(h.h - height, a.y - height / 2)) : 0;
  const k = Math.max(width / 340, height / 380);
  const flag = k * 25;
  const onPin = distance(a, h.pin) < 3;
  return `<svg id="course" role="img" aria-label="Golf hole. White ball, crosshair aim, dashed landing area and flag. Use fine aim controls below for keyboard aiming." viewBox="${left} ${top} ${width} ${height}">
 ${terrain(h)}
 ${trail
   .filter((s) => Number.isFinite(s.end?.x) && Number.isFinite(s.end?.y))
   .map(
     (s) =>
       `<path d="M${point(s.before.ball.x, s.before.ball.y)} L${point(s.end.x, s.end.y)}" fill="none" stroke="#173e32" stroke-dasharray="3 4" stroke-width="2"/>`,
   )
   .join("")}
 <ellipse cx="${center.x}" cy="${center.y}" rx="${c.depth * 1.5}" ry="${c.spread * 1.5}" transform="rotate(${deg} ${center.x} ${center.y})" fill="#fff6" stroke="#133529" stroke-width="${1.7 * k}" stroke-dasharray="${4 * k} ${3 * k}"/>
 ${distance(center, a) > 7 ? `<path d="M${point(a.x, a.y)}L${point(center.x, center.y)}" stroke="#133628" stroke-width="${2 * k}" stroke-dasharray="${4 * k} ${3 * k}"/>` : ""}
 <path d="M${point(b.x, b.y)}L${point(a.x, a.y)}" stroke="#14342c" stroke-width="${3.7 * k}"/>
 <path d="M${point(b.x, b.y)}L${point(a.x, a.y)}" stroke="white" stroke-width="${1.85 * k}"/>
 <ellipse cx="100" cy="40" rx="3.2" ry="2" fill="#194233"/>
 <path d="M100 40v-${flag}" stroke="#123428" stroke-width="${2 * k}"/>
 <path d="M100 ${40 - flag}l${flag * 0.72} ${flag * 0.22} -${flag * 0.72} ${flag * 0.22}z" fill="#fc552c" stroke="white" stroke-width="${k}"/>
 <g transform="translate(${point(a.x, a.y)}) scale(${k})"><circle r="11" stroke="white" stroke-width="4" fill="#ffffff4d"/><circle r="11" stroke="#152f29" stroke-width="2" fill="none"/><path d="M-16 0H-7M7 0H16M0 7V16${onPin ? "" : "M0 -16V-7"}" stroke="#152f29" stroke-width="2.3"/></g>
 <circle cx="${b.x}" cy="${b.y}" r="${8 * k}" stroke="#102c24" stroke-width="${2.5 * k}" fill="white"/>
 </svg>`;
}
