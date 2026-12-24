(() => {
  "use strict";
  const root = document.getElementById("root");
  const selector = '[role="dialog"][aria-modal="true"]';
  const controls = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
  let active, lastAction;
  const launchers = new WeakMap();
  const blocked = [];

  root.addEventListener("click", event => {
    lastAction = event.target.closest(controls) || document.activeElement;
  }, true);

  function sync() {
    // The compiled demo renders labeled groups and replaces the filters
    // when opening the full-screen view. Preserve their names and selection.
    for (const group of root.querySelectorAll(".simpleWorkflow, .heroVisual, .radarFilters, .pulseStats")) {
      if (group.matches("div[aria-label]:not([role])")) group.setAttribute("role", "group");
    }
    for (const filter of root.querySelectorAll(".radarFilters button")) {
      filter.setAttribute("aria-pressed", String(filter.classList.contains("active")));
    }
    const dialogs = root.querySelectorAll(selector);
    const next = dialogs[dialogs.length - 1];
    if (next === active) return;
    for (const element of blocked.splice(0)) element.inert = false;
    const closing = active && !active.isConnected;
    const returnTo = closing && launchers.get(active);
    active = next;
    document.querySelector('.raben-access').inert = Boolean(active);
    if (!active) {
      if (returnTo?.isConnected) returnTo.focus({preventScroll:true});
      return;
    }
    if (!launchers.has(active)) launchers.set(active, lastAction || document.activeElement);
    // These React overlays share the application root with their launchers.
    // Hide their siblings from keyboard and assistive technology while open.
    for (let node = active; node !== root; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling !== node && !sibling.inert) {
          sibling.inert = true;
          blocked.push(sibling);
        }
      }
    }
    const target = returnTo && active.contains(returnTo) ? returnTo : active.querySelector(controls);
    target?.focus({preventScroll:true});
  }

  new MutationObserver(sync).observe(root, {childList:true, subtree:true, attributeFilter:["class"]});
  document.addEventListener("keydown", event => {
    if (!active) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      active.querySelector(".passportHeader button, .radarCloseButton")?.click();
    } else if (event.key === "Tab") {
      const buttons = [...active.querySelectorAll(controls)].filter(control => control.getClientRects().length);
      const first = buttons[0], last = buttons[buttons.length - 1];
      if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    }
  }, true);
  sync();
})();
