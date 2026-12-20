(() => {
  "use strict";
  const scriptURL = document.currentScript.src;

  // The player owns the result image. Only fetch the matching original
  // here when the comparison is displayed.
  window.createComparison = function (root, onChange) {
    const result = root.querySelector("img");
    const original = new Image();
    original.alt = "";
    result.before(original);
    root.insertAdjacentHTML("beforeend", `
      <span class="split-before" aria-hidden="true">לפני</span>
      <span class="split-after" aria-hidden="true">אחרי</span>
      <span class="divider" aria-hidden="true">
        <svg class="icon"><use href="/bookeasy/wash/wash-icons.svg#split"/></svg>
      </span>
      <input type="range" dir="ltr" min="0" max="100" value="50">
    `);
    const input = root.querySelector("input");
    const before = root.querySelector(".split-before");
    const after = root.querySelector(".split-after");

    function reveal(amount) {
      input.value = amount;
      root.style.setProperty("--split", amount + "%");
      input.setAttribute("aria-valuetext", amount === 0 ? "לפני הטיפול" :
        amount === 100 ? "אחרי הטיפול" : amount + "% מהתמונה אחרי הטיפול");
      before.hidden = amount > 78;
      after.hidden = amount < 22;
      if (onChange) onChange(amount);
    }
    // A native range can jump on touch-down before the browser recognises
    // a vertical scroll. Wait for a tap or horizontal move to show the change.
    let touch;
    input.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch" && event.isPrimary) {
        touch = {id: event.pointerId, x: event.clientX, previous: input.valueAsNumber};
      }
    });
    input.addEventListener("pointermove", event => {
      if (event.pointerId === touch?.id && Math.abs(event.clientX - touch.x) > 6) touch.horizontal = true;
    });
    input.addEventListener("pointercancel", event => {
      if (event.pointerId !== touch?.id) return;
      reveal(touch.previous);
      touch = null;
    });
    input.addEventListener("pointerup", event => {
      if (event.pointerId !== touch?.id) return;
      touch = null;
      reveal(input.valueAsNumber);
    });
    input.addEventListener("input", () => {
      if (!touch || touch.horizontal) reveal(input.valueAsNumber);
    });
    original.addEventListener("load", () => {
      if (original.currentSrc === original.src) original.style.visibility = "";
    });
    function display(key, name, vehicle) {
      touch = null;
      const path = window.detailAsset(vehicle, key, "before");
      const src = window.localAsset?.(path) || new URL(path, scriptURL).href;
      if (original.getAttribute("src") !== src) {
        original.style.visibility = "hidden";
        original.src = src;
      }
      input.setAttribute("aria-label", name + " · השוואה בין לפני ואחרי הטיפול");
      reveal(50);
    }
    return {display, reveal};
  };
})();
