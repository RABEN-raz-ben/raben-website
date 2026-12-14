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
      detail: "If you allow it, we’ll use Google Ads cookies to understand which ads lead to quote requests.",
      optional: "You can browse and send a request either way.",
      allow: "Allow ad measurement", decline: "No, thanks", privacy: "Privacy policy"
    } : {
      title: "בחירת הפרטיות שלכם",
      detail: "אם תבחרו לאפשר, נשתמש בעוגיות של Google Ads כדי להבין אילו מודעות הובילו לבקשות להצעת מחיר.",
      optional: "אפשר להמשיך לגלוש ולשלוח פנייה גם בלי לאפשר.",
      allow: "לאפשר מדידה", decline: "לא, תודה", privacy: "מדיניות פרטיות"
    };
    box.className = "raben-ads-notice" + (settings ? " raben-ads-notice--settings" : "");
    box.setAttribute("aria-labelledby", "raben-ads-notice-title");
    box.setAttribute("aria-describedby", "raben-ads-notice-detail");
    const style = document.createElement("style");
    style.textContent = `
      .raben-ads-notice{box-sizing:border-box;position:fixed;inset:auto max(12px,env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));z-index:10000;margin-inline:auto;max-inline-size:31rem;max-block-size:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;padding:clamp(14px,4vw,22px);border:1px solid #dce5f7;border-radius:22px;background:#f8fbff;color:#172441;box-shadow:0 18px 48px #14295630;font:400 .9375rem/1.5 system-ui,sans-serif;text-align:start}
      .raben-ads-notice--settings{position:relative;inset:auto;margin:12px 0;max-block-size:none;box-shadow:none}
      .raben-ads-notice__title{display:flex;align-items:center;gap:10px;margin:0 0 8px;color:#152744;font-size:1.125rem;font-weight:750;line-height:1.35}
      .raben-ads-notice__icon{display:grid;flex:0 0 32px;height:32px;place-items:center;border-radius:11px;background:#e5eeff;color:#224b9c;font-size:1.125rem}
      .raben-ads-notice__copy{margin:0;color:#344563;font-size:inherit}
      .raben-ads-notice__copy span{display:block;margin-block-start:4px}
      .raben-ads-notice__actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-block:14px 8px}
      .raben-ads-notice button{box-sizing:border-box;min-width:0;min-height:44px;padding:7px 8px;border:1px solid #bac9e6;border-radius:12px;background:#fff;color:#20417f;font:inherit;font-weight:680;cursor:pointer;line-height:1.3}
      .raben-ads-notice button:hover:not(:disabled){background:#e8f0ff;border-color:#527ed0}
      .raben-ads-notice button:disabled{background:#e5edfa;color:#334869;cursor:default}
      .raben-ads-notice__link{display:inline-flex;align-items:center;min-height:34px;color:#294f98;text-decoration:underline;text-underline-offset:3px;font-size:.875rem}
      .raben-ads-notice :is(button,a):focus-visible{outline:3px solid #2456ae;outline-offset:2px}
      @media(forced-colors:active){.raben-ads-notice,.raben-ads-notice button{border:1px solid CanvasText}.raben-ads-notice :is(button,a):focus-visible{outline-color:Highlight}}
    `;
    document.head.append(style);
    const heading = document.createElement(settings ? "h3" : "p");
    heading.id = "raben-ads-notice-title";
    heading.className = "raben-ads-notice__title";
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.className = "raben-ads-notice__icon";
    icon.textContent = "◇";
    heading.append(icon, copy.title);
    const detail = document.createElement("p");
    detail.id = "raben-ads-notice-detail";
    detail.className = "raben-ads-notice__copy";
    const note = document.createElement("span");
    note.textContent = copy.optional;
    detail.append(copy.detail, note);
    const actions = document.createElement("div");
    actions.className = "raben-ads-notice__actions";
    box.append(heading, detail, actions);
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
