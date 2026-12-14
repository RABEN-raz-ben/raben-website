(() => {
  "use strict";
  // GTM-TFR33WTR v2 measures confirmed quotes after advertising consent.
  const containerReady = true;
  if (!containerReady || window.rabenAds) return;

  const key = "raben-ads-consent-v1";
  const policyVersion = "ads-measurement-2026-12-14";
  const en = document.documentElement.lang === "en";
  const copy = en ? {
    title: "Your privacy choices",
    detail: "If you allow measurement, Google Ads uses cookies, ad-click identifiers and technical data such as your IP address to measure which ads led to quote requests. We do not use this for personalised ads.",
    optional: "You can use the site and send a request without allowing measurement.",
    allow: "Allow ad measurement", decline: "No, thanks",
    strip: "Google Ads measurement is optional.",
    privacy: "Privacy settings", close: "Close without allowing ad measurement",
    google: "How Google uses data"
  } : {
    title: "בחירת הפרטיות שלכם",
    detail: "אם תאשרו מדידה, Google Ads ישתמש בעוגיות, במזהי קליקים ובנתונים טכניים כמו כתובת IP כדי למדוד אילו מודעות הובילו לפניות. לא נשתמש בזה להתאמה אישית של מודעות.",
    optional: "אפשר לגלוש ולשלוח פנייה גם בלי לאשר מדידה.",
    allow: "לאפשר מדידה", decline: "לא, תודה",
    strip: "מדידה ב־Google Ads היא אופציונלית.",
    privacy: "הגדרות פרטיות", close: "סגירה בלי לאפשר מדידה",
    google: "איך Google משתמשת במידע"
  };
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
    try {
      const raw = localStorage.getItem(key);
      if (raw === "denied") return "denied";
      const record = JSON.parse(raw);
      if (record?.choice === "granted" && record.version === policyVersion
          && typeof record.at === "string" && Number.isFinite(Date.parse(record.at))
          && ["he", "en"].includes(record.language) && Array.isArray(record.presented)
          && record.presented.length === 4 && record.presented.every(value => typeof value === "string" && value.length)) {
        return "granted";
      }
    } catch { /* Legacy or unreadable choices do not enable measurement. */ }
    return null;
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
    const box = document.createElement("aside");
    box.className = "raben-ads-notice" + (settings ? " raben-ads-notice--settings" : "");

    const style = document.createElement("style");
    style.textContent = `
      .raben-ads-notice{box-sizing:border-box;position:fixed;inset-block-end:calc(10px + env(safe-area-inset-bottom));inset-inline:12px;z-index:10000;margin-inline:auto;max-inline-size:24rem;max-block-size:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;padding:8px 10px;border:1px solid #dce5f7;border-radius:16px;background:#f8fbff;color:#172441;box-shadow:0 10px 30px #14295625;font:400 .875rem/1.4 system-ui,sans-serif;text-align:start}
      .raben-ads-notice--strip{display:flex;align-items:center;gap:4px;max-inline-size:46rem;padding-block:4px;padding-inline:12px 6px;border:1px solid #e2e5e9;border-radius:14px;background:#f1f2f4;color:#1d2533;box-shadow:0 4px 16px #14295615}
      .raben-ads-notice--strip p{flex:1;min-inline-size:0;margin:0;line-height:1.45}
      .raben-ads-notice--strip a{color:#294f98;text-decoration:underline;text-underline-offset:2px}
      .raben-ads-notice--strip button.raben-ads-notice__close{flex:0 0 44px;inline-size:44px;padding:0;border-color:transparent;background:transparent;color:inherit;font-size:1.55rem;font-weight:400}
      .raben-ads-notice--strip button.raben-ads-notice__close:hover{background:#dfe3e9}
      .raben-ads-notice--settings{position:relative;inset:auto;margin:12px 0;max-block-size:none;box-shadow:none}
      .raben-ads-notice__header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:2px 8px;margin-block-end:3px}
      .raben-ads-notice__title{margin:0;color:#152744;font-size:1rem;font-weight:750;line-height:1.3}
      .raben-ads-notice__copy{margin:0;color:#344563;font-size:inherit}
      .raben-ads-notice__actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-block-start:5px}
      .raben-ads-notice button{box-sizing:border-box;min-width:0;min-height:44px;padding:5px 8px;border:1px solid #bac9e6;border-radius:10px;background:#fff;color:#20417f;font:inherit;font-weight:680;cursor:pointer;line-height:1.3}
      .raben-ads-notice button:hover:not(:disabled){background:#e8f0ff;border-color:#527ed0}
      .raben-ads-notice button:disabled{background:#e5edfa;color:#334869;cursor:default}
      .raben-ads-notice :is(button,a):focus-visible{outline:3px solid #2456ae;outline-offset:2px}
      @media(forced-colors:active){.raben-ads-notice,.raben-ads-notice button{border:1px solid CanvasText}.raben-ads-notice :is(button,a):focus-visible{outline-color:Highlight}}
    `;
    document.head.append(style);
    if (!settings) {
      box.classList.add("raben-ads-notice--strip");
      box.setAttribute("aria-label", copy.title);
      const text = document.createElement("p");
      const link = document.createElement("a");
      link.href = "/privacy/#ads-settings";
      link.textContent = copy.privacy;
      text.append(copy.strip + " ", link);
      const close = document.createElement("button");
      close.type = "button";
      close.className = "raben-ads-notice__close";
      close.textContent = "×";
      close.setAttribute("aria-label", copy.close);
      close.onclick = () => {
        try { localStorage.setItem(key, "denied"); } catch { /* No measurement without consent. */ }
        box.remove();
      };
      box.append(text, close);
      document.body.append(box);
    } else {
      box.setAttribute("aria-labelledby", "raben-ads-notice-title");
      box.setAttribute("aria-describedby", "raben-ads-notice-detail");
      const heading = document.createElement("h3");
      heading.id = "raben-ads-notice-title";
      heading.className = "raben-ads-notice__title";
      heading.textContent = copy.title;
      const header = document.createElement("div");
      header.className = "raben-ads-notice__header";
      header.append(heading);
      const detail = document.createElement("p");
      detail.id = "raben-ads-notice-detail";
      detail.className = "raben-ads-notice__copy";
      const google = document.createElement("a");
      google.href = "https://business.safety.google/privacy/";
      google.textContent = copy.google;
      detail.append(copy.detail + " " + copy.optional + " ", google);
      const actions = document.createElement("div");
      actions.className = "raben-ads-notice__actions";
      box.append(header, detail, actions);
      for (const [value, label] of [["granted", copy.allow], ["denied", copy.decline]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.onclick = () => {
          try {
            localStorage.setItem(key, value === "granted" ? JSON.stringify({
              choice: value,
              version: policyVersion,
              at: new Date().toISOString(),
              language: en ? "en" : "he",
              presented: [copy.detail, copy.optional, copy.allow, copy.decline]
            }) : value);
          } catch { box.remove(); return; }
          if (value === "granted") activate();
          else if (loaded) { command("consent", "update", denied); location.reload(); }
          renderChoice();
        };
        actions.append(button);
      }
      function renderChoice() {
        const buttons = box.querySelectorAll("button");
        buttons[0].disabled = choice() === "granted";
        buttons[1].disabled = choice() === "denied";
      }
      renderChoice();
      settings.append(box);
    }
  }
  function synchronize() {
    if (loaded !== (choice() === "granted")) location.reload();
  }
  window.addEventListener("storage", synchronize);
  window.addEventListener("pageshow", synchronize);
})();
