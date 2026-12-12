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

  // Configure the verified Ads destination here when the account is connected.
  // Only this accepted visit may load the tag and send its automatic page view.
  const adsId = "";
  if (!adsId) return;
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag("js", new Date());
  gtag("config", adsId, {
    page_location: location.origin + "/thank-you/",
    page_referrer: "",
    allow_enhanced_conversions: false,
    allow_ad_personalization_signals: false
  });
  const tag = document.createElement("script");
  tag.async = true;
  tag.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(adsId);
  document.head.append(tag);
})();
