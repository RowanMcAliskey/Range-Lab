import { currentHole, lie, distance, strategy } from "./course.mjs";
import { map } from "./map.mjs";
import { btn, go, icon, field, number, esc } from "./ui.mjs";
import { label } from "./engine.mjs";
export function planner(state, fmt, scale, alternate) {
  const a = state.active,
    h = currentHole(a),
    b = a.ball,
    t = a.aim,
    c = state.bag[a.club];
  const { model: sim, effective, crossing } = strategy(h, b, t, c);
  const prev = a.shots.at(-1),
    trail = a.shots.filter((s) => s.before.index === a.index);
  const unit = state.profile.unit;
  const last = prev
    ? `<p class="lastBall">${prev.placement === "Measured" ? "Measured" : "Simulated"} → ${esc(prev.result.terrain)}${prev.result.penalty ? " · +1 penalty" : ""}${prev.result.finish ? " · +" + esc(prev.result.finish) + " estimated finish" : ""}</p>`
    : "";
  const carry = fmt(effective.carry);
  const delta = Math.round((effective.carry - distance(b, t)) * scale);
  const warning =
    Math.abs(delta) > Math.max(8, effective.depth * scale * 1.5)
      ? `<p class="warning">Expected carry is ${Math.abs(delta)} ${unit} ${delta < 0 ? "short of" : "past"} your aim point.</p>`
      : "";
  return `<section class="round">
 <div class="roundTitle"><div><h1>Hole ${a.index + 1} <span>of ${a.limit}</span></h1><span class="par">Par ${h.par}</span></div><div><b>Stroke ${a.count + 1}</b>${btn("pause", "Pause", "quiet")}</div></div>
 <div class="play">
 <div class="yardage">
 ${map(h, b, t, effective, alternate, trail)}
 <div class="pinDistance"><small>To pin</small><strong>${fmt(distance(b, h.pin))}</strong></div>
 ${btn("view", distance(b, h.tee) < 1 ? (alternate ? "Full hole" : "Zoom aim") : alternate ? "Shot view" : "Full hole", "view")}
 ${btn("pin", icon("Play") + " Aim at flag", "recenter")}
 <span class="ballLie">${lie(h, b)}</span>
 </div>
 <div class="planControls">
 <div class="metrics" aria-live="polite"><div><small>Aim · ${lie(h, t)}</small><strong>${fmt(distance(b, t))}</strong></div><div><small>Hazard risk</small><strong>~${sim.hazard}%</strong></div><div><small>Est. to pin</small><strong>${fmt(sim.remain)}</strong></div></div>
 <div class="clubLine">${field("club", "Club", label(c), state.bag.map(label))}<div><small>${effective.carry < c.carry ? "Recovery" : "Stock"} carry</small><strong>${carry}</strong></div></div>
 ${warning}
 ${go("commit", "Commit to shot")}
 ${last}
 <p class="tip">Tap the map to aim. The dashed oval estimates your spread at ${carry}.</p>
 ${crossing.map((z) => "<b>" + esc(z.type) + " on line · " + fmt(z.near) + " to " + fmt(z.far) + "</b>").join("")}
 ${effective.carry < c.carry ? "<b>Play a controlled recovery or choose less club.</b>" : ""}
 <details id="aimTools"><summary>Fine aim &amp; map key</summary>
 <form id="fine" class="stack"><div class="fields"><div class="signed">${number("forward", "Forward (" + unit + ")", Math.round((b.y - t.y) * scale), -600, 600, "required")}<button type="button" data-act="sign:forward" aria-label="Reverse forward distance">±</button></div><div class="signed">${number("side", "Right (+) / left (−)", Math.round((t.x - b.x) * scale), -200, 200, "required")}<button type="button" data-act="sign:side" aria-label="Reverse side direction">±</button></div></div>
 <button>Apply aim</button></form>
 <div class="legend"><span>Water</span><span>Sand</span><span>Trees</span><span>OB line</span></div>
 <p>The white ball marks your lie. The crosshair sets your line. The dotted trail shows prior shots. Hazard risk includes sand, trees, water and out of bounds. Estimates use 300 simulated landings with independent, centered errors. Water and OB cost one penalty and a replay.</p></details>
 </div></div></section>`;
}
