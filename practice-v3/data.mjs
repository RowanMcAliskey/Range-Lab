import { initial, ratings, families, coach } from "./engine.mjs";
const fail = () => {
  throw Error("Invalid or incompatible RangeLab record");
};
const check = (x) => {
  if (!x) fail();
};
const num = (x, min = 0, max = 600) =>
  Number.isFinite(x) && x >= min && x <= max;
const str = (x) => typeof x === "string" && x.length <= 20000;
function safe(x, d = 0) {
  check(d < 14);
  if (x && typeof x === "object") {
    for (let [k, v] of Object.entries(x)) {
      check(
        ![
          "__proto__",
          "prototype",
          "constructor",
          "toString",
          "valueOf",
        ].includes(k),
      );
      safe(v, d + 1);
    }
  } else
    check(x === null || typeof x === "boolean" || str(x) || Number.isFinite(x));
}
function validateClub(c) {
  check(
    str(c.name) &&
      c.name.length <= 60 &&
      c.name.trim() &&
      str(c.length) &&
      c.length.length <= 40 &&
      c.length.trim() &&
      families.includes(c.family) &&
      num(c.carry, 1) &&
      num(c.total) &&
      num(c.depth) &&
      num(c.spread),
  );
}
function validateShot(s) {
  check(
    str(s.name) &&
      num(s.time, 0, 9e15) &&
      (!s.rating || ratings.includes(s.rating)) &&
      num(s.target, 1) &&
      [s.carry, s.totalActual].every((v) => v == null || num(v)) &&
      (s.right == null || num(s.right, -400, 400)),
  );
}
export function validate(v) {
  safe(v);
  if (v.version === 2 && v.profile && v.sessions && v.bag) {
    v.profile = { ...initial().profile, ...v.profile };
    v.version = 3;
    v.active ??= null;
  }
  check(
    v.version === 3 &&
      Array.isArray(v.bag) &&
      v.bag.length &&
      v.bag.length <= 150 &&
      Array.isArray(v.sessions),
  );
  v.bag.forEach(validateClub);
  check(
    ["yd", "m"].includes(v.profile.unit) &&
      ["Easy", "Standard", "Hard"].includes(v.profile.difficulty) &&
      num(v.profile.ability, 0, 54),
  );
  const ids = new Set();
  for (let a of [...v.sessions, ...(v.active ? [v.active] : [])]) {
    check(
      str(a.id) &&
        !ids.has(a.id) &&
        num(a.start, 0, 9e15) &&
        Number.isInteger(a.mode) &&
        num(a.mode, 0, 6) &&
        Array.isArray(a.shots),
    );
    ids.add(a.id);
    check(
      a.limit == null || (Number.isInteger(a.limit) && num(a.limit, 1, 300)),
    );
    check(!a.key || str(a.key));
    if (a.scores != null)
      check(
        Array.isArray(a.scores) &&
          a.scores.length <= 18 &&
          a.scores.every(
            (s) =>
              num(s.score, 1, 20) && num(s.finish, 0, 4) && num(s.par, 3, 5),
          ),
      );
    a.shots.forEach(validateShot);
    if (a === v.active) {
      check(Number.isInteger(a.limit) && num(a.limit, 1, 300));
      if (a.block) validateClub(a.block);
      if (a.mode === 3) check(v.bag.some((c) => c.family === "Wedge"));
      if (a.mode === 5) {
        check(a.test.length * 2 === a.limit);
        a.test.forEach(validateClub);
      }
      for (let s of a.shots) validateClub({ ...s, carry: s.stockCarry });
      if (a.mode === 6) {
        check(
          num(a.index, 0, 18) &&
            num(a.count) &&
            Number.isInteger(a.seed) &&
            v.bag[a.club] &&
            Array.isArray(a.scores),
        );
        check(a.scores.length === a.index && Number.isInteger(a.club));
        const point = (p) => p && num(p.x, -100, 400) && num(p.y, -100, 700);
        check(a.finished || (point(a.ball) && point(a.aim)));
        if (a.committed && !a.finished) {
          validateClub(a.current);
          check(num(a.current.target, 1));
        }
        for (let s of a.shots) {
          let b = s.before;
          check(
            point(b.ball) &&
              point(b.aim) &&
              Number.isInteger(b.index) &&
              num(b.index, 0, 17) &&
              num(b.count) &&
              Number.isInteger(b.club) &&
              v.bag[b.club] &&
              num(s.result.finish, 0, 4),
          );
        }
      } else if (!a.finished) {
        check(a.shots.length < a.limit);
        validateClub(a.current);
        check(num(a.current.target, 1));
      }
    }
  }
  return v;
}
export function preview(raw, state) {
  let input = JSON.parse(raw);
  if (input.version === 3 || input.version === 2)
    return { restore: validate(input) };
  check(input.version == null || input.version === 1);
  let list = Array.isArray(input) ? input : input.sessions;
  check(Array.isArray(list));
  let ids = new Set(state.sessions.map((a) => a.id)),
    add = [],
    duplicates = 0,
    rejected = 0;
  for (let a of list) {
    try {
      safe(a);
      check(
        str(a.id) &&
          num(a.start, 0, 9e15) &&
          Array.isArray(a.shots) &&
          a.shots.length,
      );
      if (ids.has(a.id) || state.active?.id === a.id) {
        duplicates++;
        continue;
      }
      let shots = a.shots.map((s) => {
        let row = {
          name: s.name,
          target: s.target,
          time: s.time ?? a.start,
          rating: s.rating ?? "",
          length: s.length ?? "",
          family: families.includes(s.family) ? s.family : "Unknown",
          carry: s.carry ?? null,
          sourceType: s.sourceType === "Measured" ? "Measured" : "Unknown",
          direction: s.direction ?? "",
        };
        validateShot(row);
        return row;
      });
      ids.add(a.id);
      add.push({ id: a.id, start: a.start, mode: 0, legacy: true, shots });
    } catch {
      rejected++;
    }
  }
  return { add, duplicates, rejected };
}
export const atlas = (v) => ({
  schema: "rangelab.atlas/1",
  goal: v.profile.goal,
  priorities: coach(v.sessions.flatMap((s) => s.shots)),
  sessions: v.sessions.map((a) => ({
    id: a.id,
    start: a.start,
    durationMs: a.duration ?? null,
    mode: a.mode,
    volume: a.shots.length,
    success: a.shots.filter((s) => s.rating === "Success").length,
    test: a.key ?? null,
    complete: !!a.finished,
  })),
});
export function csv(v) {
  let keys = [
    "id",
    "start",
    "mode",
    "time",
    "name",
    "length",
    "target",
    "rating",
    "sourceType",
    "carry",
    "right",
    "contact",
    "direction",
    "curve",
    "notes",
  ];
  let quote = (x) =>
    '"' +
    String(x ?? "")
      .replace(/^[\s]*[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  return [
    keys.join(","),
    ...v.sessions.flatMap((a) =>
      a.shots.map((s) =>
        keys
          .map((k) => quote(["id", "start", "mode"].includes(k) ? a[k] : s[k]))
          .join(","),
      ),
    ),
  ].join("\r\n");
}
export async function local() {
  let db = await new Promise((ok, no) => {
    let req = indexedDB.open("RangeLab3.private", 1);
    req.onupgradeneeded = () => {
      for (let n of ["state", "clips", "media"])
        req.result.createObjectStore(n);
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
  function run(names, write, fn) {
    return new Promise((ok, no) => {
      let t = db.transaction(names, write ? "readwrite" : "readonly"),
        r = fn(...names.map((n) => t.objectStore(n)));
      t.oncomplete = () => ok(r?.result);
      t.onabort = () =>
        no(
          t.error ||
            Error("Another tab saved changes. Reload before continuing."),
        );
    });
  }
  let revision = 0,
    savedSessions = null,
    savedCount = -1;
  return {
    async load() {
      let history;
      let x = await run(["state"], false, (s) => {
        history = s.get("history");
        return s.get(1);
      });
      revision = x?.revision || 0;
      if (!x) return initial();
      if (!x.data.sessions) {
        x.data.sessions = history.result;
        savedSessions = x.data.sessions;
        savedCount = savedSessions.length;
      }
      return validate(x.data);
    },
    save(data) {
      let expected = revision++,
        copy = structuredClone({ ...data, sessions: undefined });
      // Finished sessions are immutable. Rewrite only on append, delete or replacement.
      let history = null;
      if (
        data.sessions !== savedSessions ||
        savedCount !== data.sessions.length
      ) {
        history = structuredClone(data.sessions);
        savedCount = history.length;
        savedSessions = data.sessions;
      }
      return run(["state"], true, (s) => {
        let r = s.get(1);
        r.onsuccess = () => {
          if ((r.result?.revision || 0) !== expected) s.transaction.abort();
          else {
            if (history) s.put(history, "history");
            s.put({ revision: expected + 1, data: copy }, 1);
          }
        };
      });
    },
    clips: () => run(["clips"], false, (s) => s.getAll()),
    file: (id) => run(["media"], false, (s) => s.get(id)),
    clip: (meta, file) =>
      run(["clips", "media"], true, (s, m) => {
        s.put(meta, meta.id);
        if (file) m.put(file, meta.id);
      }),
    remove: (id) =>
      run(["clips", "media"], true, (s, m) => {
        s.delete(id);
        m.delete(id);
      }),
  };
}
