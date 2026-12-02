(() => {
  "use strict";
  const form = document.getElementById("studio-contact");
  if (!form) return;
  const topic = document.getElementById("inquiry-topic");
  if (topic) {
    let previousSuggestion = "";
    document.addEventListener("click", event => {
      const link = event.target.closest("a[data-inquiry-topic]");
      if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const suggestion = link.dataset.inquiryTopic.trim();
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
  const submitLabel = submit.textContent;
  let pending = false;

  form.addEventListener("input", event => {
    if (event.target.setCustomValidity) event.target.setCustomValidity("");
    if (!pending && status.dataset.state === "success") status.textContent = "";
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (pending) return;
    for (const field of form.querySelectorAll("input[required], textarea[required]")) {
      field.setCustomValidity(field.value && !field.value.trim() ? "יש למלא את השדה." : "");
    }
    if (!form.reportValidity()) return;

    const payload = new FormData(form);
    const original = new URLSearchParams(payload).toString();
    for (const [key, value] of payload) {
      if (typeof value === "string") payload.set(key, value.trim());
    }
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
      if (!draftChanged) form.reset();
      status.dataset.state = "success";
      status.textContent = draftChanged
        ? "שירות הטפסים קיבל את הפנייה המקורית. השינויים שערכתם מאז נשארו בטופס."
        : "תודה! שירות הטפסים קיבל את הפנייה.";
    } catch {
      status.dataset.state = "error";
      status.textContent = "לא התקבל אישור שליחה. הפרטים נשארו בטופס ואפשר לנסות שוב.";
      alternative.hidden = false;
    } finally {
      clearTimeout(timeout);
      pending = false;
      submit.disabled = false;
      submit.textContent = submitLabel;
    }
  });
})();

/* Preserve links to the studio contact room from earlier BookEasy materials. */
(() => {
  if (new URLSearchParams(location.search).get("product") !== "bookeasy") return;
  const intro = document.querySelector("#contact-room .purpose");
  const form = document.getElementById("studio-contact");
  if (!intro || !form) return;
  const message = form.elements.namedItem("message");
  const subject = form.elements.namedItem("_subject");
  if (!message.value.trim()) message.value = "אשמח לקבל פרטים על בוק איזי לעסק שלי.";
  subject.value = "פנייה על בוק איזי מאתר RABEN";
  intro.textContent = "רוצים שהלקוחות יקבעו תורים אצלכם דרך קישור אחד? השאירו פרטים ונחזור אליכם לגבי בוק איזי.";
})();
