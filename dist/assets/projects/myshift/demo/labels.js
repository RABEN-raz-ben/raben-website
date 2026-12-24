// The published demo is a compiled React app. Keep names on its dynamic
// controls in sync with visible labels without modifying the vendor bundle.
(() => {
  const originals = new WeakMap();
  function sync() {
    const main = document.querySelector("#root main");
    if (main && !main.id) {
      main.id = "schedule-content";
      main.tabIndex = -1;
    }
    // Let the DOM supply the full time range, worker, workplace and action.
    for (const button of document.querySelectorAll('button[data-filter], button.org-department-button, button:has(.shift-time)')) {
      button.removeAttribute("aria-label");
      // Only one of the long/short filter texts is visible at each breakpoint.
      button.querySelector('span[aria-hidden="true"]')?.removeAttribute("aria-hidden");
    }
    for (const button of document.querySelectorAll('button[aria-label]')) {
      const label = button.getAttribute("aria-label");
      const cached = originals.get(button);
      const original = cached?.applied === label ? cached.original : label;
      const visible = button.innerText.trim().replace(/\s+/g, " ");
      if (!visible) continue;
      let name;
      if (button.matches('button[aria-pressed]:has(small)') && /^.׳/.test(visible)) {
        name = visible + " · " + original;
      } else if (visible === "עריכה" || visible === "מחיקה") {
        name = original.replace(/^עריכת /, "עריכה · ").replace(/^מחיקת /, "מחיקה · ");
      }
      if (name && name !== label) {
        originals.set(button, {original, applied: name});
        button.setAttribute("aria-label", name);
      }
    }
  }
  new MutationObserver(sync).observe(document.body, {subtree: true, childList: true, characterData: true});
  window.addEventListener("resize", sync);
  sync();
})();
