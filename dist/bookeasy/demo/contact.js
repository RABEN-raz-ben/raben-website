// This is a read-only illustration. No contact values leave the view.
(() => {
  "use strict";
  function mount(host, onChange, nextLabel = "המשך לבחירת שירות") {
    host.classList.add("be-contact");
    host.innerHTML = `
      <form autocomplete="off" aria-labelledby="demo-contact-title" aria-describedby="demo-contact-hint">
        <h2 id="demo-contact-title" tabindex="-1">1. פרטים אישיים</h2>
        <p id="demo-contact-hint">בהזמנה אמיתית מזינים שם וטלפון כדי להמשיך. בדמו מילאנו פרטים לדוגמה ואפשר להמשיך מיד.</p>
        <div class="be-fields">
          <label>שם מלא לדוגמה
            <input readonly autocomplete="off" value="נועה לוי">
          </label>
          <label>מספר טלפון לדוגמה
            <input readonly type="tel" dir="ltr" autocomplete="off" value="050-000-0000">
          </label>
        </div>
        <button type="submit" class="be-continue"></button>
      </form>
      <button type="button" class="be-edit" hidden>חזרה לפרטים לדוגמה</button>`;
    const form = host.querySelector("form");
    const back = host.querySelector(".be-edit");
    form.querySelector(".be-continue").textContent = nextLabel;
    form.addEventListener("submit", event => {
      event.preventDefault();
      form.hidden = true;
      back.hidden = false;
      onChange(true);
    });
    back.addEventListener("click", () => {
      back.hidden = true;
      form.hidden = false;
      onChange(false);
      form.querySelector("h2").focus();
    });
  }

  // Keep the selected week, staff and slot when reviewing the example.
  function useContact(React) {
    const [stage, setStage] = React.useState("start");
    const ref = React.useCallback(host => {
      if (host && !host.firstChild) mount(host, ok => setStage(ok ? "ready" : "edit"));
    }, []);
    return {ref, stage, ready: stage === "ready"};
  }
  window.BookEasyContact = {mount, useContact};
})();