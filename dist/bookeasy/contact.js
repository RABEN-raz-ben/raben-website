(() => {
  "use strict";
  const form = document.getElementById("studio-contact");
  if (!form) return;
  const query = new URLSearchParams(location.search);
  const attributionNames = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];

  for (const name of attributionNames) {
    const field = form.elements.namedItem(name);
    if (!field) continue;
    const value = (query.get(name) || "").replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, " ").trim();
    field.value = Array.from(value).slice(0, 120).join("");
  }

  /* Keep the contact link printed in earlier BookEasy materials working. */
  const bookEasyIntro = document.querySelector("#contact-room .purpose");
  if (bookEasyIntro && query.get("product") === "bookeasy") {
    const message = form.elements.namedItem("message");
    const subject = form.elements.namedItem("_subject");
    if (!message.value.trim()) message.value = "אשמח לקבל פרטים על בוק איזי לעסק שלי.";
    subject.value = "פנייה על בוק איזי מאתר RABEN";
    bookEasyIntro.textContent = "רוצים שהלקוחות יקבעו תורים אצלכם דרך קישור אחד? השאירו פרטים ונחזור אליכם לגבי בוק איזי.";
  }

  const topic = document.getElementById("inquiry-topic");
  if (topic) {
    let previousSuggestion = "";
    document.addEventListener("click", event => {
      const link = event.target.closest("a[data-inquiry-topic]");
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const suggestion = link.dataset.inquiryTopic.trim().slice(0, topic.maxLength);
      if (!suggestion) return;
      if (!topic.value.trim() || topic.value === previousSuggestion) topic.value = suggestion;
      previousSuggestion = suggestion;
      topic.disabled = false;
      topic.closest("label").hidden = false;
    });
    form.addEventListener("reset", () => {
      topic.disabled = true;
      topic.closest("label").hidden = true;
      previousSuggestion = "";
    });
  }

  if (!window.fetch || !window.AbortController) return;
  const status = document.getElementById("mail-status");
  const alternative = document.getElementById("contact-alternative");
  const submit = form.querySelector('button[type="submit"]');

  let pending = false;

  const quote = form.hasAttribute("data-thank-you");
  const draftFields = ["name", "email", "phone", "topic", "message"];
  let leaving = false;

  // Keep edits made during a request on the form's own history entry.
  // Remove that temporary draft as soon as the visitor returns.
  function restoreDraft() {
    const state = history.state;
    if (!quote || !state?.quoteDraft) return;
    for (const name of draftFields) {
      if (!(name in state.quoteDraft)) continue;
      const field = form.elements.namedItem(name);
      field.value = state.quoteDraft[name];
      if (field === topic) {
        field.disabled = false;
        field.closest("label").hidden = false;
      }
    }
    const { quoteDraft, ...rest } = state;
    history.replaceState(rest, "");
  }

  window.addEventListener("pageshow", () => {
    leaving = false;
    if (!pending) submit.disabled = false;
    restoreDraft();
  });

  form.addEventListener("input", event => {
    if (event.target.setCustomValidity) event.target.setCustomValidity("");
    if (!pending && status.dataset.state === "success") {
      delete status.dataset.state;
      status.textContent = "";
    }
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (pending || leaving) return;
    for (const field of form.querySelectorAll("input[required], textarea[required]")) {
      field.setCustomValidity(field.value && !field.value.trim() ? "יש למלא את השדה." : "");
    }
    if (!form.reportValidity()) return;

    const payload = new FormData(form);
    const original = new URLSearchParams(payload).toString();
    for (const [key, value] of payload) {
      if (typeof value === "string") payload.set(key, value.trim());
    }
    for (const name of attributionNames) {
      if (!payload.get(name)) payload.delete(name);
    }
    // The isolated review server removes the provider URL and marks the form.
    // Validate the normal payload locally, without sending or retaining it.
    if (form.hasAttribute("data-preview")) {
      const plan = payload.get("plan") === "plus" ? "הצטרפות ל־Plus" : payload.get("plan") === "premium" ? "הצעת מחיר ל־Premium" :
        payload.get("plan") === "basic" ? "הצטרפות ל־Basic" : "הצעת מחיר";
      status.dataset.state = "success";
      status.textContent = "בדיקת טופס " + plan + " הושלמה. זו הדגמה בלבד, הפרטים לא נשלחו ולא נשמרו.";
      return;
    }
    const submitLabel = submit.textContent;
    pending = true;
    submit.disabled = true;
    submit.textContent = "שולחים…";
    status.dataset.state = "pending";
    status.textContent = "הפנייה נשלחת.";
    alternative.hidden = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method: "POST", body: payload, headers: { Accept: "application/json" },
        credentials: "omit", signal: controller.signal
      });
      const result = await response.json();
      if (!response.ok || result?.ok !== true) throw new Error("Submission unconfirmed");
      const draftChanged = original !== new URLSearchParams(new FormData(form)).toString();
      if (!draftChanged) {
        form.reset();
        // reset() also resets the hidden campaign and legacy subject fields.
        for (const field of form.querySelectorAll('input[type="hidden"]')) {
          if (payload.has(field.name)) field.value = payload.get(field.name);
        }
      }
      status.dataset.state = "success";
      status.textContent = draftChanged
        ? "הפנייה המקורית שלכם התקבלה, ואנחנו משתדלים לחזור בתוך 24–48 שעות. השינויים שערכתם מאז נשארו בטופס."
        : "תודה שפניתם אלינו! 😊 הפנייה שלכם התקבלה, ואנחנו משתדלים לחזור לכל פנייה בתוך 24–48 שעות. נשמח להכיר את העסק שלכם ולעזור לכם למצוא את הפתרון המתאים ביותר.";
      if (!quote && payload.get("plan") === "premium") {
        // Premium is a quote request. Keep the inline confirmation and the
        // existing consent-gated event; Basic sign-up is not a quote.
        try { window.rabenAds?.confirmed(crypto.randomUUID()); }
        catch { /* Measurement must never affect a confirmed submission. */ }
      }
      if (quote) {
        if (draftChanged) {
          const current = new FormData(form);
          const quoteDraft = Object.fromEntries(draftFields.filter(name => current.has(name))
            .map(name => [name, current.get(name)]));
          try {
            history.replaceState({ ...history.state, quoteDraft }, "");
          } catch {
            return; // Keep the edited form visible if history is unavailable.
          }
        }
        let destination = "/thank-you/";
        try {
          const receipt = crypto.randomUUID();
          sessionStorage.setItem("raben-quote-receipt", receipt);
          destination += "#" + receipt;
        } catch { /* Confirmation still works when storage is unavailable. */ }
        leaving = true;
        const confirmation = document.createElement("a");
        confirmation.href = destination;
        confirmation.rel = "noreferrer";
        confirmation.click();
      }
    } catch {
      status.dataset.state = "error";
      status.textContent = controller.signal.aborted
        ? "לא התקבל אישור שליחה בזמן. הפרטים נשארו בטופס ואפשר לנסות שוב."
        : "לא התקבל אישור שליחה. הפרטים נשארו בטופס ואפשר לנסות שוב.";
      alternative.hidden = false;
    } finally {
      clearTimeout(timeout);
      pending = false;
      submit.disabled = leaving;
      submit.textContent = submit.dataset.label || submitLabel;
    }
  });
})();
