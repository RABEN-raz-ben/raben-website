(() => {
  "use strict";
  const token = location.hash.slice(1);
  if (location.search || location.hash) history.replaceState(null, "", "/thank-you/");
  const navigation = performance.getEntriesByType("navigation")[0];
  if (!token || navigation?.type !== "navigate") return;
  try {
    if (sessionStorage.getItem("raben-quote-receipt") !== token) return;
    sessionStorage.removeItem("raben-quote-receipt");
  } catch { return; }

  // Deferred scripts run in document order. Scrub the URL first, then notify
  // the shared consent-aware loader once all deferred scripts are ready.
  document.addEventListener("DOMContentLoaded", () => window.rabenAds?.confirmed(token), {once: true});
})();
