// Supplement the browser's native validation without intercepting submissions.
(() => {
  const form = document.getElementById("studio-contact");
  const status = document.getElementById("mail-status");
  const descriptions = new Map();

  function clear(field) {
    if (!descriptions.has(field)) return;
    const original = descriptions.get(field);
    if (original) field.setAttribute("aria-describedby", original);
    else field.removeAttribute("aria-describedby");
    field.removeAttribute("aria-invalid");
    document.getElementById(field.id + "-error")?.remove();
    descriptions.delete(field);
  }

  form.addEventListener("invalid", ({target: field}) => {
    if (!field.id || !field.required) return;
    clear(field);
    const hint = document.createElement("span");
    hint.id = field.id + "-error";
    hint.className = "field-error";
    hint.textContent = field.validity.typeMismatch && field.type === "email"
      ? "הזינו כתובת מייל מלאה, למשל name@example.com."
      : field.validationMessage && field.validity.customError
        ? field.validationMessage : "יש למלא את השדה.";
    const original = field.getAttribute("aria-describedby");
    descriptions.set(field, original);
    // A wrapped label should not repeat the description in the field name.
    if (field.closest("label")) hint.setAttribute("aria-hidden", "true");
    field.after(hint);
    field.setAttribute("aria-describedby", [original, hint.id].filter(Boolean).join(" "));
    field.setAttribute("aria-invalid", "true");
  }, true);
  form.addEventListener("focusin", ({target}) => {
    if (!target.matches("input, select, textarea")) return;
    // Browsers may scroll just the text caret into view in short windows.
    const rect = target.getBoundingClientRect();
    if (rect.top < 6 || rect.bottom > window.innerHeight - 6) {
      target.scrollIntoView({block: "center", behavior: "instant"});
    }
  });
  form.addEventListener("input", event => clear(event.target));
  form.addEventListener("reset", () => descriptions.forEach((_, field) => clear(field)));

  // Disabling the submit button during fetch can drop focus to the page body.
  // Leave visitors who moved on to another field where they are.
  new MutationObserver(() => {
    if (document.activeElement !== document.body) return;
    if (status.dataset.state === "error") {
      form.querySelector('button[type="submit"]').focus();
    } else if (status.dataset.state === "success" && !form.hasAttribute("data-thank-you")) {
      status.tabIndex = -1;
      status.focus();
    }
  }).observe(status, {childList: true});
})();
