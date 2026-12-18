import { uid } from "./sessions.mjs";
import { $, esc, field, btn, date, toast } from "./ui.mjs";
import { label } from "./engine.mjs";
let links = [],
  clips = [];
export function clean() {
  links.forEach((u) => URL.revokeObjectURL(u));
  links = [];
}
export function videoPage(state) {
  return `<section class="stack"><h1>Swing lab</h1><p>Local review only · manual checkpoints · <span id="quota"></span></p>
 <details open><summary>Add a swing</summary><div class="stack"><input aria-label="Choose video" type="file" id="movie" accept="video/*">
 <div class="fields">${field("which", "Swing", "", state.bag.map(label))}${field("angle", "Angle", "", ["Down the line", "Face on", "Other"])}
 ${field("session", "Session", "", ["", ...state.sessions.map((a, i) => date(a.start) + " · " + (i + 1))])}${field("shot", "Shot / notes")}</div>${btn("video:add", "Save video locally", "primary")}</div></details>
 <div id="library" class="stack"></div><div class="grid" id="compare"></div></section>`;
}
export async function videoAction(op, db, state) {
  if (op === "add") {
    let file = $("#movie").files[0],
      q = await navigator.storage?.estimate?.();
    if (
      !file?.type.startsWith("video/") ||
      file.size > 300e6 ||
      (q && file.size > q.quota - q.usage)
    )
      return toast("Choose a playable video under 300 MB within free storage.");
    let val = (k) => $("[name=" + k + "]").value;
    await db.clip(
      {
        id: uid(),
        time: Date.now(),
        size: file.size,
        club: val("which"),
        angle: val("angle"),
        session: state.sessions[$("[name=session]").selectedIndex - 1]?.id,
        notes: val("shot"),
        marks: [],
      },
      file,
    );
    $("#movie").value = "";
    op = "load";
  }
  let [k, index, j] = op.split("-"),
    c = clips[index];
  if (k === "export") {
    const file = await db.file(c.id);
    for (let [blob, name] of [
      [file, file.name || "swing.mp4"],
      [
        new Blob([JSON.stringify(c)], { type: "application/json" }),
        c.id + ".json",
      ],
    ]) {
      let link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    }
    return;
  }
  if (k === "delete" && confirm("Delete this video and its checkpoints?")) {
    await db.remove(c.id);
    op = "load";
  }
  if (op === "load") {
    clean();
    clips = (await db.clips()).sort((a, b) => b.time - a.time);
    if (!$("#library")) return;
    $("#compare").innerHTML = "";
    $("#library").innerHTML = clips.length
      ? clips
          .map(
            (c, i) =>
              `<div class="row panel"><div><b>${esc(c.club)} · ${esc(c.angle)}</b><p>${date(c.time)} · ${(c.size / 1e6).toFixed(1)} MB · ${esc(c.notes)}</p></div><div class="choice">${btn("video:open-" + i, "Review")}${btn("video:export-" + i, "Export")}${btn("video:delete-" + i, "Delete")}</div></div>`,
          )
          .join("")
      : "No saved swings. Open two videos to compare.";
    let q = await navigator.storage?.estimate?.();
    if (q && $("#quota"))
      $("#quota").textContent =
        Math.round(q.usage / 1e6) +
        " MB used of ~" +
        Math.round(q.quota / 1e6) +
        " MB origin quota";
    return;
  }
  let root = $("#clip" + index);
  if (k === "open") {
    if (root) return root.scrollIntoView();
    let compare = $("#compare");
    if (compare.children.length >= 2) {
      URL.revokeObjectURL(links.shift());
      compare.firstChild.remove();
    }
    let url = URL.createObjectURL(await db.file(c.id));
    links.push(url);
    compare.insertAdjacentHTML(
      "beforeend",
      `<div class="panel stack" id="clip${index}"><h3>${esc(c.club)} · ${esc(c.angle)}</h3>
 <video playsinline controls src="${url}"></video><div class="choice">${["back", "slow", "normal", "forward"].map((t, i) => btn("video:" + t + "-" + index, ["−33 ms", "¼ speed", "1×", "+33 ms"][i])).join("")}</div>
 ${field("checkpoint" + index, "Manual checkpoint", "", ["Address", "Top", "Transition", "Impact", "Finish"])}${field("note" + index, "Annotation")}
 ${btn("video:mark-" + index, "Mark current time")}<div class="marks stack"></div></div>`,
    );
    root = $("#clip" + index);
    root.scrollIntoView();
  }
  if (!root) return;
  let v = root.querySelector("video");
  if (k === "slow" || k === "normal") v.playbackRate = k === "slow" ? 0.25 : 1;
  if (k === "back" || k === "forward") {
    v.pause();
    v.currentTime = Math.max(
      0,
      v.currentTime + (k === "forward" ? 1 : -1) / 30,
    );
  }
  if (k === "mark") {
    c.marks.push({
      time: v.currentTime,
      title: root.querySelector("select").value,
      note: root.querySelector("input").value,
    });
    await db.clip(c);
  }
  if (k === "seek") {
    v.pause();
    v.currentTime = c.marks[j].time;
  }
  if (k === "erase") {
    c.marks.splice(j, 1);
    await db.clip(c);
  }
  root.querySelector(".marks").innerHTML = c.marks
    .map(
      (m, i) =>
        '<div class="choice">' +
        btn(
          "video:seek-" + index + "-" + i,
          esc(m.title) + " " + m.time.toFixed(3) + "s · " + esc(m.note),
        ) +
        btn("video:erase-" + index + "-" + i, "Remove") +
        "</div>",
    )
    .join("");
}
