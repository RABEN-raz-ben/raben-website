(() => {
  "use strict";

  const zone = {timeZone: "Asia/Jerusalem"};
  const dayKey = new Intl.DateTimeFormat("sv-SE", zone);
  const clock = new Intl.DateTimeFormat("he-IL", {
    ...zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const slotLabel = new Intl.DateTimeFormat("he-IL", {
    ...zone, weekday: "long", day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "shortOffset",
  });
  const hour = 3600000;

  // An unqualified timestamp would silently use the visitor's system time zone.
  function instant(value) {
    if (typeof value !== "string" ||
        !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.test(value)) {
      return NaN;
    }
    const date = value.slice(0, 10);
    const start = Date.parse(value);
    if (!Number.isFinite(start) || new Date(date).toISOString().slice(0, 10) !== date) return NaN;
    return start;
  }

  // Round-trip both modern Israel offsets. A gap has no match and a fold has two.
  function preferenceTimes(date, time) {
    const utc = Date.parse(date + "T" + time + "Z");
    return [utc - 2 * hour, utc - 3 * hour].filter(start =>
      Number.isFinite(start) && dayKey.format(start) === date && clock.format(start) === time
    );
  }

  // Demo slots and preference choices are never a source of verified availability.
  const halfHours = Array.from({length: 48}, (_, i) =>
    String(Math.floor(i / 2)).padStart(2, "0") + (i % 2 ? ":30" : ":00"));
  const sample = ["08:00", "09:00", "10:30", "11:30", "13:00", "14:30", "15:30", "16:30", "17:30"];

  function calendarChoices(now, demo) {
    const base = Date.parse(dayKey.format(now) + "T00:00Z");
    const choices = [];
    for (let i = 0; i < 42; i++) {
      const date = new Date(base + i * 24 * hour);
      const weekday = date.getUTCDay();
      const serial = date.getTime() / (24 * hour);
      if (demo && weekday === 6) continue;
      const demoFull = demo && i > 0 && (weekday === 1 || weekday === 3);
      const key = date.toISOString().slice(0, 10);
      const times = demo ? sample.filter((_, j) =>
        (weekday !== 5 || j < 4) && (serial + j) % 4 !== 0) : halfHours;
      for (const time of demoFull ? ["10:30"] : times) {
        const matches = preferenceTimes(key, time);
        if (matches.length === 1 && matches[0] > now) choices.push({start: matches[0], demoFull});
      }
    }
    return choices;
  }

  function verifiedSlots(source, selected, now) {
    if (source?.verified !== true || !(instant(source.validUntil) > now) || !Array.isArray(source.slots)) return [];
    const starts = new Set();
    for (const slot of source.slots) {
      const start = instant(slot?.start);
      if (start > now && Array.isArray(slot.services) && selected.every(key => slot.services.includes(key))) {
        starts.add(start);
      }
    }
    return [...starts].sort((a, b) => a - b).map(start => ({start}));
  }

  function validPhone(input) {
    if (!/^\+?[\d ()-]+$/.test(input)) return false;
    const number = input.replace(/[ ()-]/g, "");
    if (number.startsWith("+") && !number.startsWith("+972")) return /^\+[1-9]\d{7,14}$/.test(number);
    return /^(?:0|\+972)(?:[23489]\d{7}|[57]\d{8})$/.test(number);
  }

  function connectedBooking({profile, onCatalog}, $, calendar) {
    const car = $("request-vehicle");
    const submit = $("request-prepare");
    const error = $("booking-error");
    const note = $("timing-note");
    const refresh = $("demo-switch");
    const panel = $("request-panel");
    const badge = $("demo-badge");
    const formatter = new Intl.NumberFormat("he-IL", {style: "currency", currency: "ILS", minimumFractionDigits: 0});
    let catalog = new Map();
    let selected = [];
    let quote;
    let previousQuote;
    let availability;
    let version = 0;
    let sending = false;
    let booked = false;
    let catalogVersion = 0;
    let pendingCatalog;
    const demoNote = "הבקשה תישמר ב־BookEasy עם פרטי בדיקה בלבד.";
    let times = new Map();

    badge.hidden = false;
    badge.classList.add("bookeasy-nav");
    const back = document.createElement("a");
    back.href = "/bookeasy/#premium";
    back.textContent = "חזרה ל־BookEasy";
    const contact = document.createElement("a");
    contact.href = "/bookeasy/join/?plan=premium";
    contact.textContent = "לקבלת הצעת מחיר";
    const plan = document.createElement("span");
    plan.textContent = "דמו Premium";
    badge.replaceChildren(back, plan, contact);
    $("timing-options").hidden = $("contact-fields").hidden = true;
    $("vehicle-field").hidden = false;
    $("request-title").textContent = "הזמנת דמו";
    $("request-open").querySelector("span").textContent = "לבחירת מועד";
    const details = $("appointment-form").querySelector(".booking-details");
    const changeTime = document.createElement("a");
    changeTime.href = "#slot-field";
    changeTime.className = "change-time";
    changeTime.textContent = "שינוי מועד";
    changeTime.hidden = true;
    changeTime.addEventListener("click", event => {
      event.preventDefault();
      $("slot-field").scrollIntoView({block: "start"});
      $("month-view").focus({preventScroll: true});
    });
    $("time-choice").after(changeTime);
    $("draft-note").textContent = demoNote;
    submit.textContent = "שמירת הזמנת דמו";
    refresh.textContent = "רענון מחיר וזמינות";
    refresh.removeAttribute("aria-pressed");
    const followUp = document.createElement("div");
    followUp.className = "bookeasy-next";
    followUp.hidden = true;
    const dashboard = document.createElement("a");
    dashboard.href = "/dashboard?businessId=biz_detailing";
    dashboard.textContent = "ללוח הניהול של הדמו";
    followUp.append(contact.cloneNode(true), dashboard);
    $("timing-note").after(followUp);

    function reset() {
      version++;
      availability?.abort();
      details.hidden = refresh.hidden = false;
      changeTime.hidden = true;
      followUp.hidden = true;
      note.classList.remove("demo-receipt");
      $("details-heading").textContent = "פרטי הבקשה";
      note.removeAttribute("tabindex");
      quote = undefined;
      times.clear();
      // Keep the hidden calendar state until fresh server data can validate it.
      submit.disabled = true;
      $("calendar-options").hidden = $("time-choice").hidden = true;
    }

    async function read(path, signal) {
      const response = await fetch(path, {cache: "no-store", signal, redirect: "error"});
      if (!response.ok) throw new Error("BookEasy");
      return response.json();
    }

    async function loadCatalog() {
      const revision = ++catalogVersion;
      const data = await read("/api/businesses/raben-wash-demo", AbortSignal.timeout(8000));
      if (revision !== catalogVersion) return;
      if (!data.demo || data.business.id !== "biz_detailing" || data.business.timezone !== zone.timeZone ||
          data.currency !== "ILS") throw new Error("Unexpected demo");
      catalog = new Map(data.services.map(service => [service.id, service]));
      selected = onCatalog(catalog);
    }

    function summary(rate) {
      return formatter.format(rate.price) + " · " + rate.durationMinutes + " דקות";
    }

    function estimate(keys) {
      const rates = keys.map(key => catalog.get(key)?.vehicleRates?.[car.value]);
      if (!rates.length || rates.some(rate => !rate)) return "";
      return summary({
        price: rates.reduce((sum, rate) => sum + rate.price, 0),
        durationMinutes: rates.reduce((sum, rate) => sum + rate.durationMinutes, 0),
      });
    }

    function terms(key) {
      const rate = catalog.get(key)?.vehicleRates?.[car.value];
      return rate ? summary(rate) : "";
    }

    async function open(message = "") {
      if (sending) return;
      clearTimeout(pendingCatalog);
      if (booked || message) previousQuote = undefined;
      booked = false;
      $("draft-note").textContent = demoNote;
      reset();
      const token = version;
      availability = new AbortController();
      note.textContent = "בודקים מחיר וזמינות ב־BookEasy…";
      error.textContent = message;
      try {
        await loadCatalog();
        if (token !== version || !selected.length || panel.hidden) return;
        const base = Date.parse(dayKey.format(Date.now()) + "T00:00Z");
        const signal = AbortSignal.any([availability.signal, AbortSignal.timeout(12000)]);
        const results = await Promise.all(Array.from({length: 14}, (_, i) => {
          const date = new Date(base + i * 24 * hour).toISOString().slice(0, 10);
          const query = new URLSearchParams({date, vehicleType: car.value});
          for (const key of selected) query.append("serviceIds", key);
          return read("/api/businesses/biz_detailing/slots?" + query, signal);
        }));
        if (token !== version) return;
        const first = results[0].quote;
        if (first.vehicleType !== car.value || !Number.isFinite(first.price) ||
            !Number.isInteger(first.durationMinutes) || first.durationMinutes <= 0 ||
            JSON.stringify(first.serviceIds) !== JSON.stringify(selected)) throw new Error("Invalid quote");
        const available = new Map();
        for (const result of results) {
          if (JSON.stringify(result.quote) !== JSON.stringify(first)) throw new Error("Quote changed");
          for (const slot of result.slots) {
            if (!slot.available) continue;
            const [start] = preferenceTimes(slot.date, slot.startTime);
            if (start > Date.now()) available.set(start, slot);
          }
        }
        const hadTime = Boolean(previousQuote && calendar.value);
        if (previousQuote !== JSON.stringify(first)) calendar.update([]);
        times = available;
        quote = first;
        previousQuote = JSON.stringify(first);
        calendar.update([...times.keys()].map(start => ({start})));
        $("calendar-options").hidden = $("time-choice").hidden = !times.size;
        $("draft-note").textContent = summary(first) + " · הדגמה בלבד";
        syncChoice();
        const prompt = !times.size ? "אין תורים פנויים בשבועיים הקרובים"
          : hadTime && submit.disabled ? "הבחירה או הזמינות השתנו. בחרו שעה מחדש"
          : "בחרו מועד בשבועיים הקרובים";
        note.textContent = summary(first) + " · " + prompt;
      } catch {
        if (token !== version) return;
        reset();
        note.textContent = "לא ניתן לקבל מחיר וזמינות מ־BookEasy. נסו לרענן או לשנות את הבחירה.";
      }
    }

    function panelNavigation(locked) {
      $("edit-services").inert = locked;
      document.querySelector(".nav-request").disabled = locked;
      document.querySelector(".brand").inert = locked;
    }

    function syncChoice() {
      submit.disabled = sending || booked || !times.has(calendar.value);
      changeTime.hidden = submit.disabled;
      $("details-heading").textContent = submit.disabled ? "פרטי הבקשה" : "סיכום ואישור";
    }
    $("slot-field").addEventListener("appointmentchange", () => {
      syncChoice();
      if (submit.disabled) return;
      error.textContent = "";
      if (matchMedia("(max-width: 760px)").matches) {
        details.scrollIntoView({block: "nearest", behavior:
          matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
      }
    });
    refresh.addEventListener("click", () => open());
    $("appointment-form").addEventListener("submit", async event => {
      event.preventDefault();
      const slot = times.get(calendar.value);
      if (!quote || !slot || sending || booked) return;
      sending = true;
      car.disabled = refresh.disabled = submit.disabled = true;
      $("calendar-options").inert = true;
      panelNavigation(true);
      const token = version;
      error.textContent = "שומרים ב־BookEasy…";
      const body = {
        source: "raben-demo", businessId: "biz_detailing", vehicleType: car.value,
        serviceIds: selected, date: slot.date, startTime: slot.startTime,
        expectedPrice: quote.price, expectedDurationMinutes: quote.durationMinutes,
      };
      let conflict = false;
      try {
        const response = await fetch("/api/bookings", {
          method: "POST", headers: {"Content-Type": "application/json"},
          body: JSON.stringify(body), signal: AbortSignal.timeout(12000), redirect: "error",
        });
        if (token !== version) return;
        if (response.status === 409 || response.status === 400) {
          conflict = true;
          return;
        }
        const {booking} = await response.json();
        if (token !== version) return;
        if (response.status !== 201 || !booking?.id || booking.status !== "pending" ||
            booking.businessId !== body.businessId || booking.date !== slot.date ||
            booking.startTime !== slot.startTime || booking.endTime !== slot.endTime ||
            booking.quote?.vehicleType !== body.vehicleType || booking.quote.price !== body.expectedPrice ||
            booking.quote.durationMinutes !== body.expectedDurationMinutes ||
            JSON.stringify(booking.quote.serviceIds) !== JSON.stringify(quote.serviceIds)) throw new Error("Receipt");
        booked = true;
        previousQuote = undefined;
        details.hidden = refresh.hidden = true;
        followUp.hidden = false;
        error.textContent = "";
        $("calendar-options").hidden = true;
        const title = document.createElement("strong");
        title.textContent = "הזמנת הדמו נשמרה בהצלחה";
        const when = document.createElement("time");
        when.dateTime = slot.date + "T" + slot.startTime;
        const day = new Date(slot.date + "T12:00Z").toLocaleDateString("he-IL", {
          ...zone, weekday: "long", day: "numeric", month: "long",
        });
        when.textContent = day + " בשעה " + slot.startTime;
        note.classList.add("demo-receipt");
        const total = document.createElement("span");
        total.textContent = summary(booking.quote);
        note.replaceChildren(title, when, total, "זו הדגמה בלבד. לא נקבע תור אמיתי.");
        note.tabIndex = -1;
        note.focus();
        note.scrollIntoView({block: "center"});
      } catch {
        if (token === version) {
          previousQuote = undefined;
          reset();
          $("draft-note").textContent = demoNote;
          note.textContent = "לא התקבל אישור מ־BookEasy. בדקו את לוח הניהול לפני ניסיון נוסף.";
          note.scrollIntoView({block: "center"});
          error.textContent = "";
        }
      } finally {
        sending = false;
        panelNavigation(false);
        car.disabled = refresh.disabled = false;
        $("calendar-options").inert = false;
        if (conflict) {
          open("המחיר, הטיפולים או המועד השתנו. בדקו את הפרטים ובחרו שעה מחדש.");
          note.scrollIntoView({block: "start"});
        }
      }
    });

    function reload() {
      if (sending || (booked && !panel.hidden)) return;
      if (!panel.hidden) return open();
      clearTimeout(pendingCatalog);
      pendingCatalog = setTimeout(() => loadCatalog().catch(() => {
        $("count").textContent = "אין חיבור ל־BookEasy. נסו לרענן את הדף.";
      }), 100);
    }
    window.addEventListener("focus", reload);
    return {
      terms,
      estimate,
      open,
      update(keys) {
        selected = [...keys];
        if (!panel.hidden) open();
        else {
          reset();
          reload();
        }
      },
    };
  }


  window.createBooking = function ({profile, onCatalog}) {
    const $ = id => document.getElementById(id);
    const form = $("appointment-form");
    const calendar = window.createAppointmentCalendar($("slot-field"));
    const preferred = $("prefer-time");
    const callback = $("prefer-callback");
    const name = $("request-name");
    const phone = $("request-phone");
    const vehicle = $("request-vehicle");
    const prepare = $("request-prepare");
    const summary = $("request-summary");
    const copy = $("request-copy");
    const contact = $("request-contact");
    const status = $("request-status");
    const error = $("booking-error");
    const demoSwitch = $("demo-switch");
    const {allowPreferred, allowCallback, allowDemo} = profile.booking;
    const demoOnly = profile.synthetic || profile.booking.demo;
    let demo = demoOnly || (allowDemo && (new URL(location.href).searchParams.get("demo") === "calendar" ||
      (profile.booking.demoFirst && !profile.availability)));
    let selected = [];
    let slots = [];
    let schedule;
    let draft;
    let timer;

    form.noValidate = true;
    for (const [key, label] of Object.entries(profile.vehicleTypes)) vehicle.add(new Option(label, key));
    if (location.pathname === "/wash/index.html") return connectedBooking({profile, onCatalog}, $, calendar);
    callback.checked = allowCallback;
    preferred.checked = allowPreferred && !allowCallback;
    callback.parentElement.hidden = !allowCallback;
    preferred.parentElement.hidden = !allowPreferred;
    demoSwitch.hidden = demoOnly || !allowDemo;

    function invalidate() {
      draft = undefined;
      $("handoff").hidden = true;
      summary.value = "";
      status.textContent = "";
      error.textContent = "";
      for (const field of form.querySelectorAll('[aria-invalid="true"]')) {
        field.removeAttribute("aria-invalid");
        field.removeAttribute("aria-describedby");
      }
    }

    function fail(message, field) {
      invalidate();
      // Keep feedback close to the control, including above a phone keyboard.
      const group = field?.closest(".fields, #timing-options") || (slots.length ? $("hours-title").parentElement : $("calendar-title"));
      group.after(error);
      error.textContent = message;
      if (field) {
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-describedby", error.id);
        field.focus();
      }
    }

    function refresh() {
      const now = Date.now();
      const before = schedule && calendar.value;
      const verified = !demo && selected.length ? verifiedSlots(profile.availability, selected, now) : [];
      const canPrefer = !demo && allowPreferred && !verified.length;
      const preference = canPrefer && preferred.checked;
      const mode = demo ? "demo" : preference ? "preference" : verified.length ? "verified" : "callback";
      if (schedule !== mode) {
        schedule = mode;
        slots = [];
        calendar.update([]);
      }
      const next = selected.length && (demo || preference) ? calendarChoices(now, demo) : verified;
      if (slots.length !== next.length || slots.some((slot, index) => slot.start !== next[index].start || slot.demoFull !== next[index].demoFull)) {
        slots = next;
        calendar.update(slots);
      }
      const hasSlots = slots.length > 0;
      const enabled = hasSlots || (!demo && (canPrefer || allowCallback));
      const fixed = demo || (hasSlots && !preference);
      $("calendar-options").hidden = $("time-choice").hidden = !hasSlots;
      $("timing-options").hidden = fixed || !enabled;
      callback.disabled = fixed || !allowCallback;
      preferred.disabled = fixed || !canPrefer;
      preferred.parentElement.hidden = !canPrefer;
      $("calendar-title").textContent = fixed ? "בחירת מועד" : "תיאום מועד";
      const note = demo ? "בחרו יום ושעה"
        : fixed ? "בחרו יום ושעה. התור כפוף לאישור העסק."
        : !enabled ? "כרגע אין מועדים מתאימים לבקשה זו."
        : preference ? "בחרו מועד מועדף. הזמינות תיבדק מול העסק."
        : "אפשר להשאיר פרטים לתיאום עם העסק.";
      if ($("timing-note").textContent !== note) $("timing-note").textContent = note;
      $("vehicle-field").hidden = !enabled || vehicle.options.length <= 1;
      $("contact-fields").hidden = name.disabled = phone.disabled = demo || !enabled;
      prepare.disabled = !selected.length || !enabled || calendar.fullDay;
      prepare.textContent = demo ? "הצגת סיכום" : "הכנת בקשת תור";

      // Recheck on expiry, on return from a background tab and before any handoff.
      clearTimeout(timer);
      if (selected.length && !document.hidden) {
        let limit = now + hour - now % hour;
        if (hasSlots) limit = Math.min(limit, slots[0].start);
        if (hasSlots && !demo && !preference) limit = Math.min(limit, instant(profile.availability.validUntil));
        if (draft?.start > now) limit = Math.min(limit, draft.start);
        timer = setTimeout(refresh, limit - now);
      }
      if (before && !calendar.value) {
        if (!hasSlots && allowCallback && canPrefer) callback.checked = preferred.checked = false;
        fail(before <= now ? "המועד שבחרתם עבר. בחרו מועד חדש." : "המועד כבר אינו זמין. בחרו מחדש איך לתאם את התור.");
        return false;
      }
      return true;
    }

    function setMode() {
      invalidate();
      schedule = undefined;
      $("demo-badge").hidden = !demo;
      $("draft-note").hidden = demo;
      $("draft-note").textContent = demo ? ""
        : "הכינו סיכום להעברה לעסק. התור ייקבע רק לאחר אישור העסק.";
      demoSwitch.setAttribute("aria-pressed", String(demo));
      demoSwitch.textContent = demo ? "לתיאום מול העסק" : "הצגת מועדי דוגמה";
      copy.hidden = demo;
      contact.hidden = demo || !profile.contact;
      contact.removeAttribute("href");
      if (!contact.hidden) {
        contact.href = profile.contact.href;
        contact.textContent = profile.contact.label + " (בלשונית חדשה)";
      }
      $("summary-title").hidden = summary.hidden = $("handoff-note").hidden = demo;
      $("wash-summary").hidden = !demo;
      $("summary-title").textContent = "סיכום הבקשה להעתקה";
      $("handoff-note").textContent = demo ? ""
        : contact.hidden ? "הבקשה מוכנה להעתקה. יש להעביר אותה לעסק כדי לתאם תור."
        : "הבקשה טרם נשלחה. העתיקו את הסיכום, הדביקו אותו בטופס ושלחו שם.";
      refresh();
    }

    function showDemoSummary(start) {
      const {serviceLabel, serviceTerms} = window.RabenBusinessConfig;
      $("wash-date").textContent = new Intl.DateTimeFormat("he-IL", {
        ...zone, weekday: "long", day: "numeric", month: "long"
      }).format(start);
      $("wash-hour").textContent = clock.format(start);
      $("wash-hour").dateTime = new Date(start).toISOString();
      $("wash-car").textContent = vehicle.selectedOptions[0].text;
      $("wash-treatments").replaceChildren(...selected.map(key => {
        const item = document.createElement("li");
        item.textContent = [serviceLabel(key), serviceTerms(key, vehicle.value)].filter(Boolean).join(" · ");
        return item;
      }));
    }

    function requestText(start) {
      const {serviceLabel, serviceTerms} = window.RabenBusinessConfig;
      const services = selected.map(key => "• " + [serviceLabel(key), serviceTerms(key,vehicle.value)].filter(Boolean).join(" · "));
      return [
        "בקשת תור" + " · " + profile.name,
        vehicle.value && "סוג רכב: " + vehicle.selectedOptions[0].text,
        "טיפולים מבוקשים:",
        ...services,
        start ? (schedule === "preference" ? "מועד מועדף: " : "המועד שנבחר: ") +
                slotLabel.format(start) + " (שעון ישראל, כפוף לאישור)"
              : "אשמח שתחזרו אליי לתיאום מועד.",
        ...(!demo ? ["שם: " + name.value.trim(), "טלפון לחזרה: " + phone.value.trim()] : []),
      ].filter(Boolean).join("\n");
    }

    function prepareRequest(event) {
      event.preventDefault();
      invalidate();
      if (!refresh() || prepare.disabled) return;
      const start = calendar.value;
      if (slots.length && !start) {
        fail("בחרו שעה מתוך היומן.");
        calendar.focus();
        return;
      }
      if (!slots.length && !callback.checked) {
        return fail("בחרו איך לתאם את המועד.", callback);
      }
      if (!demo) {
        const fullName = name.value.trim();
        if (!/^[\p{L}\p{M} .׳״'’־-]+$/u.test(fullName) || (fullName.match(/\p{L}/gu) || []).length < 2) {
          return fail("הזינו שם עם שתי אותיות לפחות.", name);
        }
        if (!validPhone(phone.value.trim())) return fail("הזינו מספר טלפון תקין, כולל קידומת.", phone);
      }
      draft = {start, lastOpen: -Infinity};
      $("handoff").hidden = false;
      if (demo) {
        showDemoSummary(start);
        $("wash-summary").focus({preventScroll: true});
      } else {
        summary.value = requestText(start);
        summary.style.height = "auto";
        summary.style.height = summary.scrollHeight + 2 + "px";
        summary.focus({preventScroll: true});
      }
      $("handoff").scrollIntoView({block: "nearest"});
      refresh();
    }

    function currentDraft() {
      return !demo && draft && refresh() && summary.value === requestText(draft.start);
    }

    copy.addEventListener("click", async () => {
      if (!currentDraft() || copy.disabled) return;
      const pending = draft;
      copy.disabled = true;
      try {
        await navigator.clipboard.writeText(summary.value);
        if (pending === draft) status.textContent = "הבקשה הועתקה. יש להעביר אותה לעסק.";
      } catch {
        if (pending !== draft) return;
        summary.focus();
        summary.select();
        summary.setSelectionRange(0, summary.value.length);
        status.textContent = "ההעתקה נכשלה. הטקסט מסומן, בחרו ״העתקה״ בתפריט המכשיר.";
      } finally {
        copy.disabled = false;
      }
    });
    contact.addEventListener("click", event => {
      if (!currentDraft() || event.timeStamp - draft.lastOpen < 1000) {
        event.preventDefault();
        return;
      }
      draft.lastOpen = event.timeStamp;
      status.textContent = "אם הטופס לא נפתח, הסיכום זמין כאן להעתקה ולהעברה ידנית.";
    });
    form.addEventListener("submit", prepareRequest);
    form.addEventListener("input", invalidate);
    $("timing-options").addEventListener("change", () => {
      schedule = undefined;
      refresh();
    });
    $("slot-field").addEventListener("appointmentchange", () => {
      invalidate();
      refresh();
    });
    demoSwitch.addEventListener("click", () => {
      if (demoOnly || !allowDemo) return;
      demo = !demo;
      const url = new URL(location.href);
      if (demo) url.searchParams.set("demo", "calendar");
      else url.searchParams.delete("demo");
      try { history.replaceState(history.state, "", url); } catch { /* Standalone document */ }
      setMode();
    });
    document.addEventListener("visibilitychange", refresh);
    setMode();

    return {
      update(keys) {
        selected = [...keys];
        invalidate();
        refresh();
      },
      open: refresh,
    };
  };
})();
