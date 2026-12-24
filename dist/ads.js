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
    badge: "Ad measurement",
    welcome: "Welcome to RABEN",
    prompt: "Measurement helps us understand how our ads perform. You can continue without measurement, with no change to how you use the site.",
    continueWithout: "Continue without measurement",
    privacyLink: "What’s measured and how do I change my choice?",
    privacy: "Privacy settings",
    google: "How Google uses data"
  } : {
    title: "בחירת הפרטיות שלכם",
    detail: "אם תאשרו מדידה, Google Ads ישתמש בעוגיות, במזהי קליקים ובנתונים טכניים כמו כתובת IP כדי למדוד אילו מודעות הובילו לפניות. לא נשתמש בזה להתאמה אישית של מודעות.",
    optional: "אפשר לגלוש ולשלוח פנייה גם בלי לאשר מדידה.",
    allow: "לאפשר מדידה", decline: "לא, תודה",
    badge: "מדידת מודעות",
    welcome: "ברוכים הבאים לראבן",
    prompt: "המדידה עוזרת לנו לעקוב אחרי ביצועי המודעות שלנו. אפשר להמשיך גם בלי מדידה, בלי שינוי בשימוש באתר.",
    continueWithout: "להמשיך בלי מדידה",
    privacyLink: "מה נמדד ואיך משנים את הבחירה?",
    privacy: "הגדרות פרטיות",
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
  const params = new URLSearchParams(location.search);
  const adArrival = ["gclid", "gbraid", "wbraid"].some(key => params.get(key)?.trim());
  const showPrompt = !choice() && adArrival && !settings;
  if (showPrompt || settings) {
    const box = document.createElement(settings ? "aside" : "dialog");
    if (settings) box.className = "raben-ads-notice raben-ads-notice--settings";
    else box.id = "raben-ads-dialog";

    const style = document.createElement("style");
    style.textContent = `
      .raben-ads-notice{box-sizing:border-box;position:fixed;inset-block-end:calc(10px + env(safe-area-inset-bottom));inset-inline:12px;z-index:10000;margin-inline:auto;max-inline-size:24rem;max-block-size:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;padding:8px 10px;border:1px solid #dce5f7;border-radius:16px;background:#f8fbff;color:#172441;box-shadow:0 10px 30px #14295625;font:400 .875rem/1.4 system-ui,sans-serif;text-align:start}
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

      #raben-ads-dialog{box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(460px,calc(100% - 30px));max-height:calc(100dvh - 32px);overflow:auto;padding:0;background:#fff;color:#172744;border:1px solid #dbe7f7;border-radius:23px;box-shadow:0 26px 90px #051c4b4d;font-family:inherit;text-align:start;line-height:1.55;z-index:2147483647}
      #raben-ads-dialog::backdrop{background:#0b214f82;backdrop-filter:blur(4px)}
      #raben-ads-dialog .rp-inner{padding:28px}
      #raben-ads-dialog .rp-badge{display:inline-flex;align-items:center;gap:8px;background:#eef5ff;color:#19427d;border-radius:30px;padding:5px 11px;font-size:13px;font-weight:700}
      #raben-ads-dialog .rp-badge svg{width:16px;height:16px;stroke:currentColor}
      #raben-ads-dialog h2{margin:14px 0 9px;font-size:clamp(23px,6vw,31px);letter-spacing:-.025em;line-height:1.15;color:#142a55}
      #raben-ads-dialog p{margin:0 0 5px;color:#354765;font-size:16px;line-height:1.62}
      #raben-ads-dialog .rp-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:22px 0 13px}
      #raben-ads-dialog button{appearance:none;font:inherit;font-weight:750;line-height:1.3;font-size:14px;min-height:52px;padding:9px 7px;border:1px solid #9fb8df;background:#eff5ff;color:#173767;border-radius:12px;cursor:pointer;text-align:center}
      #raben-ads-dialog button:hover{background:#dceaff}
      #raben-ads-dialog :is(button,a):focus-visible{outline:3px solid #345c9f;outline-offset:3px}
      #raben-ads-dialog h2:focus{outline:none}
      #raben-ads-dialog a{color:#224e88;font-size:13px;text-decoration:underline;text-underline-offset:3px}
      @media(max-width:360px){#raben-ads-dialog .rp-inner{padding:21px}#raben-ads-dialog .rp-actions{gap:7px}#raben-ads-dialog button{font-size:13px;padding-inline:5px}}
      @media(forced-colors:active){#raben-ads-dialog button{border:1px solid CanvasText}}
    `;
    document.head.append(style);
    function save(value, presented) {
      try {
        localStorage.setItem(key, value === "granted" ? JSON.stringify({
          choice: value, version: policyVersion, at: new Date().toISOString(),
          language: en ? "en" : "he", presented
        }) : value);
        return true;
      } catch { return false; }
    }
    if (!settings) {
      box.setAttribute("dir", en ? "ltr" : "rtl");
      box.setAttribute("aria-labelledby", "raben-ads-dialog-title");
      box.setAttribute("aria-describedby", "raben-ads-dialog-copy");
      const inner = document.createElement("div");
      inner.className = "rp-inner";
      const badge = document.createElement("span");
      badge.className = "rp-badge";
      badge.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" aria-hidden="true"><path d="M4 18.5h16M6.5 15v-3m5.5 3V8m5.5 7V5" stroke-linecap="round"/></svg>';
      badge.append(copy.badge);
      const heading = document.createElement("h2");
      heading.id = "raben-ads-dialog-title";
      heading.tabIndex = -1;
      heading.setAttribute("autofocus", "");
      heading.textContent = copy.welcome;
      const text = document.createElement("p");
      text.id = "raben-ads-dialog-copy";
      text.textContent = copy.prompt;
      const link = document.createElement("a");
      link.href = "/privacy/#ads-settings";
      link.textContent = copy.privacyLink;
      const focusBefore = document.activeElement;
      const finish = value => {
        if (save(value, [copy.prompt, copy.privacyLink, copy.allow, copy.continueWithout]) && value === "granted") activate();
        box.close();
        box.remove();
        if (focusBefore && focusBefore !== document.body && focusBefore.isConnected) focusBefore.focus({preventScroll: true});
        else {
          // Resume at a deep link (for example the contact form), if present.
          const target = document.querySelector("main :target, main:target") || document.querySelector("main h1, main");
          if (target) {
            if (!target.hasAttribute("tabindex")) {
              target.setAttribute("tabindex", "-1");
              target.addEventListener("blur", () => target.removeAttribute("tabindex"), {once: true});
            }
            target.focus({preventScroll: true});
          }
        }
      };
      box.addEventListener("cancel", event => {
        event.preventDefault();
        finish("denied");
      });
      const actions = document.createElement("div");
      actions.className = "rp-actions";
      for (const [value, label] of [["granted", copy.allow], ["denied", copy.continueWithout]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.onclick = () => finish(value);
        actions.append(button);
      }
      inner.append(badge, heading, text, actions, link);
      box.append(inner);
      if (typeof box.showModal === "function") {
        document.body.append(box);
        box.showModal();
        heading.focus({preventScroll: true});
        // Fragment navigation can reset initial focus while the document loads.
        window.addEventListener("load", () => {
          if (box.open && !box.contains(document.activeElement)) heading.focus({preventScroll: true});
        }, {once: true});
      }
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
      const feedback = document.createElement("p");
      feedback.className = "raben-ads-notice__copy";
      feedback.setAttribute("role", "status");
      feedback.tabIndex = -1;
      feedback.hidden = true;
      box.append(header, detail, actions, feedback);
      for (const [value, label] of [["granted", copy.allow], ["denied", copy.decline]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.onclick = () => {
          if (!save(value, [copy.detail, copy.optional, copy.allow, copy.decline])) { box.remove(); return; }
          if (value === "granted") activate();
          else if (loaded) { command("consent", "update", denied); location.reload(); }
          renderChoice();
          // The chosen button is now disabled. Keep focus on the confirmation.
          feedback.textContent = en ? "Saved your choice — " + label : "הבחירה נשמרה — " + label;
          feedback.hidden = false;
          feedback.focus({preventScroll: true});
          feedback.scrollIntoView?.({block: 'nearest', behavior: 'instant'});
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
