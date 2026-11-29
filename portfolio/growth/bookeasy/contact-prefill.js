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
