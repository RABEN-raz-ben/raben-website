(() => {
  "use strict";
  if (!("IntersectionObserver" in window) || !Element.prototype.animate) return;
  const mobile = matchMedia("(max-width: 680px) and (prefers-reduced-motion: no-preference)");
  const previews = document.querySelectorAll("#projects-room .portfolio-preview");
  const settled = new WeakSet();
  const running = new Set();
  const observer = new IntersectionObserver(entries => {
    if (!mobile.matches) return;
    for (const {target, intersectionRatio} of entries) {
      if (intersectionRatio < .22 || settled.has(target)) continue;
      settled.add(target);
      observer.unobserve(target);
      [...target.querySelectorAll("img")].forEach((image, i) => {
        const animation = image.animate(
          [{transform: `translate3d(${i ? "-9px" : "9px"}, ${i ? "13px" : "19px"}, 0) scale(.955)`, opacity: .78},
           {transform: "none", opacity: 1}],
          {duration: 490, delay: i * 75, easing: "cubic-bezier(.19,.76,.26,1)", fill: "backwards"}
        );
        running.add(animation);
        animation.onfinish = animation.oncancel = () => running.delete(animation);
      });
    }
  }, {threshold: .22});

  function syncPreference() {
    observer.disconnect();
    if (mobile.matches) {
      for (const preview of previews) if (!settled.has(preview)) observer.observe(preview);
    } else {
      for (const animation of running) animation.cancel();
      running.clear();
    }
  }
  mobile.addEventListener?.("change", syncPreference);
  syncPreference();
})();
