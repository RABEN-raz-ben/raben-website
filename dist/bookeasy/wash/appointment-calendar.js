(() => {
  "use strict";
  const zone = {timeZone: "Asia/Jerusalem"};
  const dayKey = new Intl.DateTimeFormat("sv-SE", zone);
  const monthLabel = new Intl.DateTimeFormat("he-IL", {...zone, month: "long", year: "numeric"});
  const shortMonth = new Intl.DateTimeFormat("he-IL", {...zone, month: "short"});
  const dateLabel = new Intl.DateTimeFormat("he-IL", {...zone, weekday: "long", month: "long", day: "numeric"});
  const clock = {...zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23"};
  const timeLabel = new Intl.DateTimeFormat("he-IL", clock);
  const timeWithOffset = new Intl.DateTimeFormat("he-IL", {...clock, timeZoneName: "shortOffset"});
  const weekdays = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
  const heads = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
  const periods = ["לילה", "בוקר", "צהריים", "ערב"];
  const pageSize = 5;

  function button(kind, id, label, active) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = kind;
    el.dataset.value = id;
    el.setAttribute("aria-pressed", String(active));
    el.textContent = label;
    return el;
  }

  window.createAppointmentCalendar = function (container) {
    const grid = container.querySelector(".day-grid");
    const title = container.querySelector(".calendar-month");
    const expand = container.querySelector("#month-view");
    const prev = container.querySelector('[data-month="-1"]');
    const next = container.querySelector('[data-month="1"]');
    const hours = container.querySelector(".calendar-hours");
    const hourTitle = container.querySelector(".hours-title");
    const parts = container.querySelector(".day-parts");
    const choice = document.getElementById("time-choice");
    const days = new Map();
    const full = new Map();
    const waiting = new Set();
    const released = new Set();
    const wait = container.querySelector('#wash-wait');

    function renderWait() {
      if (!wait) return;
      wait.replaceChildren();
      wait.hidden = !full.has(day) && (!released.has(day) || value != null);
      if (wait.hidden) return;
      if (!full.has(day)) {
        wait.textContent = 'התפנה תור! בחרו את השעה למטה';
        return;
      }
      const joined = waiting.has(day);
      const label = document.createElement('strong');
      label.textContent = joined ? 'הצטרפת לרשימת ההמתנה' : 'הכול תפוס';
      wait.append(label);
      function action(title, handler) {
        const control = document.createElement('button');
        control.type = 'button';
        control.textContent = title;
        control.onclick = handler;
        wait.append(control);
      }
      if (joined) action('הדמיית ביטול', () => {
        waiting.delete(day);
        released.add(day);
        days.set(day, [full.get(day)]);
        full.delete(day);
        renderDays();
        renderHours();
        changed();
        hours.querySelector('button')?.focus({preventScroll:true});
      });
      action(joined ? 'יציאה מהרשימה' : 'לרשימת ההמתנה', () => {
        if (joined) waiting.delete(day);
        else waiting.add(day);
        renderWait();
        showChoice();
        wait.querySelector('button')?.focus({preventScroll:true});
      });
    }
    let dates = [], months = [], month = "", day = "", value;
    let expanded = false, period = 1, offset = 0;

    function changed() {
      container.dispatchEvent(new Event("appointmentchange", {bubbles: true}));
    }

    function showChoice() {
      choice.textContent = full.has(day) ? (waiting.has(day) ? 'ברשימת ההמתנה' : 'אין שעות פנויות') : value == null ? "בחרו שעה להמשך" :
        dateLabel.format(value) + " · " + hours.querySelector('[aria-pressed="true"]').textContent;
      choice.classList.toggle("chosen", value != null);
    }

    function renderHours() {
      const starts = days.get(day) || [];
      renderWait();
      hourTitle.textContent = day ? dateLabel.format(new Date(day + 'T12:00Z')) : '';
      const groups = new Map();
      const labels = starts.map(start => timeLabel.format(start));
      const format = new Set(labels).size === labels.length ? timeLabel : timeWithOffset;
      starts.forEach((start, i) => {
        const part = Math.floor(Number(labels[i].slice(0, 2)) / 6);
        if (!groups.has(part)) groups.set(part, []);
        groups.get(part).push(start);
      });
      const split = starts.length > 12 && groups.size > 1;
      // A refreshed day can gain a period selector while the selected time stays valid.
      if (value != null) period = [...groups.keys()].find(key => groups.get(key).includes(value)) ?? period;
      if (groups.size && !groups.has(period)) period = groups.keys().next().value;
      parts.hidden = !split;
      parts.replaceChildren(...[...groups.keys()].map(id =>
        button("day-part", id, periods[id], id === period)));
      const times = split ? groups.get(period) : starts;
      hours.replaceChildren(...times.map(start =>
        button("calendar-time", start, format.format(start), start === value)));
      showChoice();
    }

    function dayButton(key, compact) {
      const at = new Date(key + "T12:00Z");
      const count = days.get(key)?.length || 0;
      const el = button("calendar-day", key, at.getUTCDate(), key === day);
      el.disabled = !count && !full.has(key);
      el.classList.toggle('day-full', full.has(key));
      el.setAttribute("aria-label", dateLabel.format(at) + (count ? "" : full.has(key) ? " · הכול תפוס" : " · אין מועדים"));
      if (compact) {
        const name = document.createElement("span");
        name.textContent = weekdays[at.getUTCDay()];
        const small = document.createElement("small");
        small.textContent = full.has(key) ? 'תפוס' : shortMonth.format(at);
        el.prepend(name, " ");
        el.append(" ", small);
        // Preserve the displayed short date as the name and the full date as a hint.
        el.title = el.getAttribute("aria-label");
        el.removeAttribute("aria-label");
      }
      return el;
    }

    function renderDays() {
      const index = months.indexOf(month);
      prev.disabled = expanded ? index <= 0 : offset === 0;
      next.disabled = expanded ? index >= months.length - 1 : offset + pageSize >= dates.length;
      prev.setAttribute("aria-label", expanded ? "לחודש הקודם" : "לתאריכים הקודמים");
      next.setAttribute("aria-label", expanded ? "לחודש הבא" : "לתאריכים הבאים");
      expand.setAttribute("aria-expanded", String(expanded));
      grid.classList.toggle("monthly", expanded);
      if (!dates.length) {
        title.textContent = "";
        grid.replaceChildren();
        return;
      }
      const first = new Date(month + "-01T12:00Z");
      title.textContent = monthLabel.format(first);
      expand.setAttribute("aria-label", title.textContent + (expanded ? " · סגירת הלוח החודשי" : " · פתיחת לוח חודשי"));
      if (!expanded) {
        grid.replaceChildren(...dates.slice(offset, offset + pageSize).map(key => dayButton(key, true)));
        return;
      }
      const cells = heads.map(name => Object.assign(document.createElement("span"), {textContent: name}));
      for (let i = 0; i < first.getUTCDay(); i++) cells.push(document.createElement("span"));
      const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
      for (let i = 1; i <= last; i++) cells.push(dayButton(month + "-" + String(i).padStart(2, "0"), false));
      grid.replaceChildren(...cells);
    }

    function selectDay(key, keepExpanded = false) {
      if (key !== day) value = undefined;
      day = key;
      month = day.slice(0, 7);
      expanded = keepExpanded;
      offset = Math.floor(dates.indexOf(day) / pageSize) * pageSize;
      renderDays();
      renderHours();
      changed();
    }

    function move(direction, event) {
      if (expanded) {
        selectDay(dates.find(key => key.startsWith(months[months.indexOf(month) + direction])), true);
      } else {
        selectDay(dates[offset + direction * pageSize]);
      }
      if (event.currentTarget.disabled) grid.querySelector("button:enabled")?.focus({preventScroll: true});
    }

    prev.onclick = event => move(-1, event);
    next.onclick = event => move(1, event);
    expand.onclick = () => {
      expanded = !expanded;
      renderDays();
    };
    grid.addEventListener("click", event => {
      const el = event.target.closest("button:enabled");
      if (!el) return;
      if (!expanded && day === el.dataset.value) return;
      selectDay(el.dataset.value);
      grid.querySelector('[aria-pressed="true"]').focus({preventScroll: true});
    });
    parts.addEventListener("click", event => {
      const el = event.target.closest("button");
      if (!el || Number(el.dataset.value) === period) return;
      period = Number(el.dataset.value);
      value = undefined;
      renderHours();
      parts.querySelector('[aria-pressed="true"]').focus({preventScroll: true});
      changed();
    });
    hours.addEventListener("click", event => {
      const el = event.target.closest("button");
      if (!el) return;
      value = Number(el.dataset.value);
      if (wait) wait.hidden = true;
      for (const time of hours.children) time.setAttribute("aria-pressed", String(time === el));
      showChoice();
      changed();
    });

    return {
      get value() { return value; },
      get fullDay() { return full.has(day); },
      focus() { hours.querySelector("button")?.focus(); },
      update(slots) {
        days.clear();
        full.clear();
        for (const {start, demoFull} of slots) {
          const key = dayKey.format(start);
          if (!days.has(key)) days.set(key, []);
          if (demoFull && !released.has(key)) full.set(key, start);
          else days.get(key).push(start);
        }
        dates = [...days.keys()];
        months = [...new Set(dates.map(key => key.slice(0, 7)))];
        if (!days.has(day)) day = dates[0] || "";
        if (!days.get(day)?.includes(value)) value = undefined;
        if (!dates.length) {
          expanded = false;
          period = 1;
        }
        offset = Math.floor(Math.max(0, dates.indexOf(day)) / pageSize) * pageSize;
        month = day.slice(0, 7);
        renderDays();
        renderHours();
      },
    };
  };
})();
