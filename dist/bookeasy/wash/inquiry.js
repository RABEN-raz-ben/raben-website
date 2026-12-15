(() => {
  "use strict";

  function init({ root, profile }) {
    let selected = {};

    root.innerHTML = `
      <button id="inquiry-prepare" type="button" aria-expanded="false" aria-controls="inquiry-body"></button>
      <div id="inquiry-body" hidden>
        <label for="inquiry-notes">מה תרצו להוסיף לפנייה?</label>
        <textarea id="inquiry-notes" rows="2" maxlength="1400" dir="rtl"></textarea>
        <label for="inquiry-draft">טיוטת הפנייה</label>
        <p id="inquiry-hint">הטיוטה זמינה להעתקה. השליחה מתבצעת בנפרד.</p>
        <textarea id="inquiry-draft" rows="4" readonly aria-describedby="inquiry-hint" dir="rtl"></textarea>
        <div class="inquiry-actions">
          <button id="inquiry-copy" type="button">העתקת הטיוטה</button>
          <a id="inquiry-contact" target="_blank" rel="noopener noreferrer" hidden></a>
        </div>
        <p id="inquiry-status" role="status" aria-live="polite"></p>
      </div>`;

    const prepare = root.querySelector("#inquiry-prepare");
    const body = root.querySelector("#inquiry-body");
    const draft = root.querySelector("#inquiry-draft");
    const notes = root.querySelector("#inquiry-notes");
    const copy = root.querySelector("#inquiry-copy");
    const contact = root.querySelector("#inquiry-contact");
    const status = root.querySelector("#inquiry-status");
    const demo = profile.booking.demo;
    prepare.textContent = demo ? "הכנת פנייה לדוגמה" : "הכנת פנייה ל־" + profile.name;
    if (demo) {
      copy.hidden = notes.hidden = notes.labels[0].hidden = true;
      root.querySelector("#inquiry-hint").textContent = "הטיוטה להמחשה בלבד.";
    } else if (profile.contact) {
      contact.hidden = false;
      contact.href = profile.contact.href;
      contact.textContent = profile.contact.label + " (בלשונית חדשה)";
    }

    function renderDraft() {
      const {name, problem, vehicle} = selected;
      draft.value = [
        demo ? "פנייה לדוגמה ל־" + profile.name : profile.inquiryIntro || "שלום " + profile.name + ", אשמח לפרטים על הטיפול.",
        name && "טיפול בהדגמה: " + name,
        problem && "הבעיה ברכב: " + problem,
        vehicle && "סוג הרכב: " + vehicle,
        notes.value.trim(),
      ].filter(Boolean).join("\n");
      status.textContent = "";
    }

    function select(service) {
      selected = service;
      renderDraft();
    }

    renderDraft();
    prepare.addEventListener("click", () => {
      const opening = body.hidden;
      body.hidden = !opening;
      prepare.setAttribute("aria-expanded", String(opening));
      if (opening) {
        // Focus the group without summoning a phone keyboard before the visitor chooses to edit.
        body.tabIndex = -1;
        body.focus({ preventScroll: true });
      }
    });

    notes.addEventListener("input", renderDraft);

    copy.addEventListener("click", async () => {
      const value = draft.value;
      if (demo || copy.disabled) return;
      copy.disabled = true;
      try {
        await navigator.clipboard.writeText(value);
        if (value === draft.value) {
          status.textContent = "הטיוטה הועתקה.";
        }
      } catch {
        if (value !== draft.value) return;
        draft.focus();
        draft.select();
        draft.setSelectionRange(0, draft.value.length);
        status.textContent = "הטקסט מסומן. בחרו ״העתקה״ בתפריט המכשיר, או לחצו Ctrl+C במחשב (⌘C במק).";
      } finally {
        copy.disabled = false;
      }
    });

    return select;
  }

  window.RabenInquiry = { init };
})();
