import { btn, go, icon, field, number, esc } from "./ui.mjs";
import { ratings, families } from "./engine.mjs";
import { hole, lie, distance } from "./course.mjs";
import { map } from "./map.mjs";

const key = "rangelab3.tour.1";
export function openTour() {
  try {
    return localStorage.getItem(key) !== "done";
  } catch {
    return true;
  }
}
export function closeTour() {
  try {
    localStorage.setItem(key, "done");
  } catch {}
}
export const example = hole(430, 1);
const examples = [
  ["The ball landed in the target.", "Success"],
  ["You missed the target but still have a clear next shot.", "Playable"],
  ["You need a recovery shot or a penalty.", "Poor"],
];
export const description = (i) => examples[i][0];
export function intro(step, state, fmt, aim) {
  const profile = state.profile;
  const club = state.bag.find((c) => c.name === "7 iron") || state.bag[0];
  const slides = [
    [
      "Welcome to RangeLab",
      "Every ball gets a purpose.",
      "Turn a bucket of balls into a round of decisions. RangeLab gives you one shot at a time, then uses your results to choose what to practice next.",
      '<img class="cover" src="welcome.webp" alt="A golfer finishing a shot toward a mountain fairway">',
    ],
    [
      "01  /  Practice",
      "One shot at a time.",
      "Pick a real target at the range, commit and hit one ball. Rate the result, then move on. Use Detailed for measured carry or contact notes.",
      `<div class="exampleShot"><div class="eyebrow">${icon("Practice")} Example shot</div><strong>${fmt(club.carry)}</strong><span>${esc(club.name)} · Stock shot</span>
 <div class="rate">${ratings.map((r, i) => btn("sample:" + i, ["✓", "≈", "×"][i] + " " + r)).join("")}</div>
 <p id="response" aria-live="polite">Try a rating here. It won’t be saved.</p></div>`,
    ],
    [
      "02  /  Play",
      "Bring the course to the range.",
      "Tap the map to set your line. The dashed oval shows likely landings for your club. In Play, choose a club and commit. Your measured shot or a simulated result sets up the next one.",
      "",
    ],
    [
      "03  /  Set up",
      "Make it yours.",
      "Adjust your practice priorities now. In Bag, replace the example distances with your own and add partial swings.",
      '<div class="guideScene"></div>',
    ],
  ];
  const [tag, heading, text, art] = slides[step];
  const target = aim || example.pin;
  const visual =
    step === 2
      ? `<div class="mapDemo">${map(example, example.tee, target, { carry: example.d, spread: 13, depth: 10 })}<b aria-live="polite">${fmt(distance(example.tee, target))} · ${lie(example, target)}</b></div>`
      : art;
  return `<section class="guide guide${step}" aria-label="Introduction, page ${step + 1} of 4">
 <div class="guideArt">${visual}</div>
 <div class="guideCopy">
 <div class="guideStep"><div class="eyebrow">${tag}</div><div class="dots">${slides.map((_, i) => `<span class="${step === i ? "current" : ""}"></span>`).join("")}</div></div>
 <h1 tabindex="-1">${heading}</h1>
 <p>${text}</p>
 ${
   step === 3
     ? `<form id="personal" class="stack"><div class="fields">${field("unit", "Units", profile.unit, ["yd", "m"])}${number("ability", "Handicap (est.)", profile.ability, 0, 54, "required")}</div>
 ${field("goal", "Practice priority", profile.goal, ["Balanced", ...families])}
 <small>See progress in Insights and review videos in Swing. Data stays in this browser. Back up your journal in Settings.</small></form>`
     : ""
 }
 <div class="tourActions">${step ? btn("tour:" + (step - 1), "Back", "plain") : ""}
 ${step === 3 ? `<button class="primary" form="personal">Save &amp; continue ${icon("arrow")}</button>` : go("tour:" + (step + 1), step ? "Next" : "Show me how")}</div>
 </div></section>`;
}
