(() => {
  "use strict";
  const form = document.getElementById("studio-contact");
  if (!form || !window.fetch || !window.AbortController) return;
  const status = document.getElementById("mail-status");
  const submit = form.querySelector('button[type="submit"]');
  let pending = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    const payload = new FormData(form);
    for (const key of ["name", "email", "message"]) {
      const value = String(payload.get(key) || "").trim();
      if (!value) {
        status.dataset.state = "error";
        status.textContent = "יש למלא שם, כתובת מייל והודעה לפני השליחה.";
        form.elements.namedItem(key)?.focus();
        return;
      }
      payload.set(key, value);
    }
    pending = true;
    submit.disabled = true;
    submit.textContent = "שולח…";
    status.textContent = "";
    delete status.dataset.state;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method: "POST", body: payload, headers: { Accept: "application/json" },
        credentials: "omit", signal: controller.signal
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error("not accepted");
      form.reset();
      status.dataset.state = "success";
      status.textContent = "הפנייה נשלחה. תודה! נחזור אליכם בהקדם.";
    } catch {
      status.dataset.state = "error";
      status.textContent = "לא הצלחנו לאשר שהפנייה נשלחה. הפרטים נשמרו כאן; אפשר לנסות שוב.";
    } finally {
      clearTimeout(timeout);
      pending = false;
      submit.disabled = false;
      submit.textContent = "שלחו פנייה";
    }
  });
})();
/* BookEasy attribution only; the existing Formspree form still owns submission. */
(() => {
  if (new URLSearchParams(location.search).get("product") !== "bookeasy") return;
  const form = document.getElementById("studio-contact");
  if (!form) return;
  const message = form.elements.namedItem("message");
  const subject = form.elements.namedItem("_subject");
  if (message instanceof HTMLTextAreaElement && !message.value.trim()) {
    message.value = "אשמח לקבל פרטים על בוק איזי לעסק שלי.";
  }
  if (subject instanceof HTMLInputElement) subject.value = "פנייה על בוק איזי מאתר ראבן";
  const intro = document.querySelector("#contact-room .purpose");
  if (intro) intro.textContent = "רוצים שהלקוחות יקבעו תורים אצלכם דרך קישור אחד? השאירו פרטים ונחזור אליכם לגבי בוק איזי.";
})();
