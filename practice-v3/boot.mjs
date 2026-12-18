// A returning player may still have the original cache-first worker. Wait for
// its replacement before importing modules with different named exports.
if ("serviceWorker" in navigator) {
  const sw = navigator.serviceWorker;
  const previous = sw.controller;
  try {
    const changed = new Promise((resolve) =>
      sw.addEventListener("controllerchange", resolve, { once: true }),
    );
    const reg = await sw.register("./sw.js", {
      scope: "./",
      updateViaCache: "none",
    });
    if (previous && (reg.installing || reg.waiting)) {
      await Promise.race([
        changed,
        new Promise((resolve) => setTimeout(resolve, 5500)),
      ]);
    }
  } catch {
    /* Offline or unavailable. Native storage remains independent. */
  }
}
import("./app.mjs").catch(() => {
  document.querySelector("main").textContent =
    "RangeLab could not load. Reconnect and refresh this page. Your saved journal is still in this browser.";
});
