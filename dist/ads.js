(() => {
  "use strict";
  // GTM-TFR33WTR v2 measures confirmed quotes after advertising consent.
  const containerReady = true;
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
    const copy = en ? {
      title: "Your privacy choices",
      detail: "Google Ads cookies help us see which ads led to quote requests.",
      optional: "You can send a request without them.",
      allow: "Allow ad measurement", decline: "No, thanks", privacy: "Privacy policy"
    } : {
      title: "בחירת הפרטיות שלכם",
      detail: "עוגיות Google Ads עוזרות לראבן למדוד פניות ממודעות.",
      optional: "אפשר לפנות גם בלי להסכים.",
      allow: "לאפשר מדידה", decline: "לא, תודה", privacy: "מדיניות פרטיות"
    };
    box.className = "raben-ads-notice" + (settings ? " raben-ads-notice--settings" : "");
    box.setAttribute("aria-labelledby", "raben-ads-notice-title");
    box.setAttribute("aria-describedby", "raben-ads-notice-detail");
    const style = document.createElement("style");
    style.textContent = `
      .raben-ads-notice{box-sizing:border-box;position:fixed;inset-block-end:calc(10px + env(safe-area-inset-bottom));inset-inline:12px;z-index:10000;margin-inline:auto;max-inline-size:24rem;max-block-size:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;padding:8px 10px;border:1px solid #dce5f7;border-radius:16px;background:#f8fbff;color:#172441;box-shadow:0 10px 30px #14295625;font:400 .875rem/1.4 system-ui,sans-serif;text-align:start}
      @media(min-width:640px){.raben-ads-notice:not(.raben-ads-notice--settings){inset-inline-start:auto;inset-inline-end:max(16px,env(safe-area-inset-left),env(safe-area-inset-right));inline-size:24rem;margin:0}}
      .raben-ads-notice--settings{position:relative;inset:auto;margin:12px 0;max-block-size:none;box-shadow:none}
      .raben-ads-notice__header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:2px 8px;margin-block-end:3px}
      .raben-ads-notice__title{margin:0;color:#152744;font-size:1rem;font-weight:750;line-height:1.3}
      .raben-ads-notice__copy{margin:0;color:#344563;font-size:inherit}
      .raben-ads-notice__actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-block-start:5px}
      .raben-ads-notice button{box-sizing:border-box;min-width:0;min-height:44px;padding:5px 8px;border:1px solid #bac9e6;border-radius:10px;background:#fff;color:#20417f;font:inherit;font-weight:680;cursor:pointer;line-height:1.3}
      .raben-ads-notice button:hover:not(:disabled){background:#e8f0ff;border-color:#527ed0}
      .raben-ads-notice button:disabled{background:#e5edfa;color:#334869;cursor:default}
      .raben-ads-notice__link{display:inline-flex;align-items:center;min-height:32px;color:#294f98;text-decoration:underline;text-underline-offset:3px;font-size:.8125rem}
      .raben-ads-notice :is(button,a):focus-visible{outline:3px solid #2456ae;outline-offset:2px}
      @media(forced-colors:active){.raben-ads-notice,.raben-ads-notice button{border:1px solid CanvasText}.raben-ads-notice :is(button,a):focus-visible{outline-color:Highlight}}
    `;
    document.head.append(style);
    const heading = document.createElement(settings ? "h3" : "p");
    heading.id = "raben-ads-notice-title";
    heading.className = "raben-ads-notice__title";
    heading.textContent = copy.title;
    const header = document.createElement("div");
    header.className = "raben-ads-notice__header";
    header.append(heading);
    const detail = document.createElement("p");
    detail.id = "raben-ads-notice-detail";
    detail.className = "raben-ads-notice__copy";
    detail.textContent = copy.detail + " " + copy.optional;
    const actions = document.createElement("div");
    actions.className = "raben-ads-notice__actions";
    box.append(header, detail, actions);
    for (const [value, label] of [["granted", copy.allow], ["denied", copy.decline]]) {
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
      actions.append(button);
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
      link.textContent = copy.privacy;
      link.className = "raben-ads-notice__link";
      header.append(link);
    }
    (settings || document.body).append(box);
  }
  function synchronize() {
    if (loaded !== (choice() === "granted")) location.reload();
  }
  window.addEventListener("storage", synchronize);
  window.addEventListener("pageshow", synchronize);
})();
