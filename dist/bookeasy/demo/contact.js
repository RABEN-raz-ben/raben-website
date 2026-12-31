// Keep all example input inside this form. Consumers receive only a boolean.
// No storage, URL parameters or network requests for contact data.
(() => {
  "use strict";
  function mount(host, onChange, nextLabel = "המשך לבחירת שירות") {
    host.classList.add("be-contact");
    host.innerHTML = `
      <form novalidate autocomplete="off" aria-labelledby="demo-contact-title">
        <h2 id="demo-contact-title" tabindex="-1">1. פרטים אישיים</h2>
        <p>שם וטלפון נדרשים כדי להמשיך להזמנה. בדמו משתמשים בפרטים לדוגמה בלבד. הם לא נשמרים ולא נשלחים.</p>
        <button type="button" class="be-example">מילוי פרטים לדוגמה</button>
        <div class="be-fields">
          <label>שם מלא לדוגמה
            <input required maxlength="80" autocomplete="off" placeholder="נועה לוי">
          </label>
          <label>מספר טלפון לדוגמה
            <input required type="tel" dir="ltr" maxlength="24" autocomplete="off" placeholder="050-1234567">
          </label>
        </div>
        <p role="alert" id="be-field-error"></p>
        <button type="submit" class="be-continue"></button>
      </form>
      <button type="button" class="be-edit" hidden>עריכת פרטים לדוגמה</button>`;
    const form = host.querySelector("form");
    const edit = host.querySelector(".be-edit");
    const message = form.querySelector("[role=alert]");
    const [name, phone] = form.querySelectorAll("input");
    form.querySelector(".be-continue").textContent = nextLabel;
    function clear() {
      for (const input of [name, phone]) {
        input.removeAttribute("aria-invalid");
        input.removeAttribute("aria-describedby");
      }
      message.textContent = "";
    }
    function fail(input, error) {
      message.textContent = error;
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", message.id);
      input.focus();
    }
    form.addEventListener("input", clear);
    form.querySelector(".be-example").addEventListener("click", () => {
      clear();
      name.value = "נועה לוי";
      phone.value = "050-1234567";
      form.querySelector(".be-continue").focus();
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      clear();
      if (!/^[\p{L}\p{M} .’'״׳"‐‑-]+$/u.test(name.value.trim()) || (name.value.match(/\p{L}/gu) || []).length < 2)
        return fail(name, "מלאו שם לדוגמה עם שתי אותיות לפחות, למשל נועה לוי.");
      const number = phone.value.trim().replace(/[ ()-]/g, "").replace(/^\+972/, "0");
      if (!/^(?:0(?:[23489]\d{7}|[57]\d{8})|\+[1-9]\d{7,14})$/.test(number))
        return fail(phone, "מלאו טלפון לדוגמה כולל קידומת, למשל 050-1234567.");
      form.hidden = true;
      edit.hidden = false;
      onChange(true);
    });
    edit.addEventListener("click", () => {
      edit.hidden = true;
      form.hidden = false;
      onChange(false);
      name.focus();
    });
  }

  // Keep this node mounted while editing so the week, staff and slot stay intact.
  function useContact(React) {
    const [stage, setStage] = React.useState("start");
    const ref = React.useCallback(host => {
      if (host && !host.firstChild) mount(host, ok => setStage(ok ? "ready" : "edit"));
    }, []);
    return {ref, stage, ready: stage === "ready"};
  }
  window.BookEasyContact = {mount, useContact};
})();