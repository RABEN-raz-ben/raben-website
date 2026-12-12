(() => {
  "use strict";
  // Enable after publishing the consent-safe Contact tag and removing URL-based conversion rules.
  const containerReady = false;
  if (!containerReady || window.rabenAds) return;

  const key = "raben-ads-consent-v1";
  const layer = window.dataLayer = window.dataLayer || [];
  function command() { layer.push(arguments); }
  const denied = {
    ad_storage: "denied", ad_user_data: "denied",
    ad_personalization: "denied", analytics_storage: "denied"
  };
  command("consent", "default", denied);
  command("set", {allow_enhanced_conversions: false, allow_ad_personalization_signals: false});
  let loaded = false;
  function choice() {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function activate() {
    if (loaded || choice() !== "granted") return;
    loaded = true;
    command("consent", "update", {...denied, ad_storage: "granted", ad_user_data: "granted"});
    layer.push({"gtm.start": Date.now(), event: "gtm.js"});
    const script = document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtm.js?id=GTM-TFR33WTR";
    document.head.append(script);
  }
  window.rabenAds = {
    confirmed(token) {
      if (loaded && choice() === "granted")
        layer.push({event: "raben_quote_confirmed", transaction_id: token});
    }
  };
  activate();

  const settings = document.getElementById("ads-settings");
  if (!choice() || settings) {
    const en = document.documentElement.lang === "en";
    const box = document.createElement("aside");
    const prompt = en ? "Allow Google Ads cookies to measure which ads lead to quote requests?"
      : "לאפשר עוגיות של Google Ads כדי למדוד אילו מודעות הובילו לבקשת הצעת מחיר?";
    box.setAttribute("aria-label", prompt);
    box.textContent = prompt + " ";
    if (!settings) box.style.cssText = "position:fixed;inset:auto 1rem 1rem;z-index:10000;margin:auto;max-width:36rem;padding:.75rem;background:Canvas;color:CanvasText;border:1px solid;border-radius:.5rem;font:menu";
    for (const [value, label] of [["granted", en ? "Allow" : "אישור"], ["denied", en ? "Decline" : "סירוב"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.onclick = () => {
        try { localStorage.setItem(key, value); } catch { box.remove(); return; }
        if (value === "granted") activate();
        else if (loaded) { command("consent", "update", denied); location.reload(); }
        if (!settings) box.remove();
        else renderChoice();
      };
      box.append(button, " ");
    }
    function renderChoice() {
      const buttons = box.querySelectorAll("button");
      buttons[0].disabled = choice() === "granted";
      buttons[1].disabled = choice() === "denied";
    }
    renderChoice();
    if (!settings) {
      const link = document.createElement("a");
      link.href = "/privacy/#ads-settings";
      link.textContent = en ? "Privacy" : "מדיניות פרטיות";
      box.append(link);
    }
    (settings || document.body).append(box);
  }
  function synchronize() {
    if (loaded !== (choice() === "granted")) location.reload();
  }
  window.addEventListener("storage", synchronize);
  window.addEventListener("pageshow", synchronize);
})();
