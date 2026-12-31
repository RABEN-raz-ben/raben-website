(() => {
  "use strict";
  const scriptURL = document.currentScript.src;
  const $ = (id) => document.getElementById(id);
  const settings = window.RabenBusinessConfig;
  const { profile, serviceLabel } = settings;
  const { services } = profile;
  const keys = Object.keys(services);
  const viewer = document.querySelector(".viewer");
  const zoom = $("focus-view");
  const motion = (window.bookEasyMotion || matchMedia("(prefers-reduced-motion: reduce)"));
  function icon(name) {
    // Only known catalog keys or local icon names are used here. Business copy
    // is always assigned with textContent.
    return '<svg class="icon" aria-hidden="true"><use href="/bookeasy/wash/wash-icons.svg#' + name + '"/></svg>';
  }

  settings.applyBrand(document.querySelector(".brand"));
  settings.renderDetails($("business-details"));
  document.title = profile.name + " | בקשת תור לטיפול ברכב";
  $("app-title").textContent = document.title;
  document.querySelector('meta[name="description"]').content = profile.description;
  const nav = document.querySelector(".nav-request");
  const panel = $("request-panel");
  const stage = $("showroom");
  let catalog;
  let contactReady = false;
  window.BookEasyContact.mount($("wash-contact"), ready => {
    contactReady = ready;
    document.body.classList.toggle("be-pending", !ready);
    if (!ready) {
      if (!panel.hidden) setPanel(false);
      return;
    }
    const title = viewer.querySelector("h2");
    title.tabIndex = -1;
    title.focus({preventScroll:true});
    viewer.scrollIntoView({block:"center"});
  }, "המשך לבחירת רכב");
  $("appointment-form").addEventListener("submit", event => {
    if (!contactReady) {
      event.preventDefault();
      event.stopImmediatePropagation();
      $("wash-contact").querySelector("input").focus();
    }
  }, true);
  const booking = window.createBooking({ profile, onCatalog });
  if (booking.terms) profile.booking.demo = true;
  const preview = window.createBookingStage(stage, profile);
  const controls = new Map();
  const still = $("treatment-glimpse");
  const comparison = window.createComparison(still.querySelector(".comparison"), describePhoto);
  const car = $("request-vehicle");
  const fleet = $("fleet");
  const vehicleButtons = new Map();
  const issue = $("problem");
  const compareMode = $("compare-mode");
  const query = new URLSearchParams(location.search);
  let comparing = false;
  const setInquiry = window.RabenInquiry.init({ root: $("inquiry"), profile });
  const serviceTerms = (key) => booking.terms ? booking.terms(key) : settings.serviceTerms(key, car.value);
  const url = (path) => window.localAsset?.(path) || new URL(path, scriptURL).href;

  function describePhoto(amount) {
    const key = stage.dataset.step;
    if (!key) return;
    const notes = window.treatmentNotes[key];
    const mode = amount === 0 ? "before" : amount === 100 ? "after" : "compare";
    for (const id of ["before", "after", "compare"]) {
      $("detail-" + id).setAttribute("aria-pressed", String(id === mode));
    }
    $("photo-explanation").textContent = notes[mode] || "גררו את הקו כדי להשוות את התוצאה.";
    $("photo-limit").textContent = notes.limit;
  }

  function displayPhoto(key) {
    const step = services[key]?.package?.[0] || key;
    issue.value = step;
    preview.compare(step);
    setInquiry({
      name: services[step].name,
      problem: services[step].choice,
      vehicle: profile.vehicleTypes[car.value],
    });
    $("service-name").textContent = services[step].name;
  }
  $("book-treatment").addEventListener("click", () => demonstrate(issue.value));
  issue.addEventListener("change", () => displayPhoto(issue.value));
  document.querySelector('label[for="problem"]').textContent = profile.selectionLabel;
  for (const key of keys)
    if (!services[key].package) {
      issue.add(new Option(services[key].choice + " · " + services[key].name, key));
    }
  for (const [mode, value] of [
    ["before", 0],
    ["compare", 50],
    ["after", 100],
  ]) {
    $("detail-" + mode).addEventListener("click", () => comparison.reveal(value));
  }
  function exitPreview() {
    preview.clear();
  }
  $("end-preview").addEventListener("click", exitPreview);
  compareMode.addEventListener("click", () => {
    if (comparing) exitPreview();
    else displayPhoto(stage.dataset.step || issue.value);
    viewer.scrollIntoView({ block: "start" });
  });
  compareMode.hidden = !issue.options.length;

  function syncVehicle(id) {
    car.value = id;
    for (const [key, button] of vehicleButtons) button.setAttribute("aria-pressed", String(id === key));
    $("order-vehicle").textContent = profile.vehicleTypes[id];
    $("order-car").src = url("bay/" + id + "/thumb.webp");
    for (const [key, { card, toggle }] of controls) {
      const s = services[key];
      const price = card.querySelector(".service-terms");
      price.textContent = serviceTerms(key);
      price.hidden = !price.textContent || !!coveredBy(key);
      toggle.setAttribute(
        "aria-description",
        [s.purpose, s.includes, s.value, price.hidden ? "" : price.textContent].join(" "),
      );
    }
    preview.changeVehicle(id);
    if (comparing) displayPhoto(issue.value);
    refreshSelection();
  }
  for (const [id, label] of Object.entries(profile.vehicleTypes)) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.car = id;
    const img = new Image();
    img.alt = "";
    img.src = url("bay/" + id + "/thumb.webp");
    const name = document.createElement("span");
    name.textContent = label.includes(" · ") ? label.replace(/^רכב /, "") : label;
    button.append(img, name);
    button.setAttribute("aria-label", label);
    button.addEventListener("click", () => {
      if (car.value !== id) syncVehicle(id);
      else if (stage.dataset.bay !== "poster") exitPreview();
      revealStage();
    });
    fleet.append(button);
    vehicleButtons.set(id, button);
  }
  car.addEventListener("change", () => syncVehicle(car.value));

  function syncComparison() {
    const step = stage.dataset.step;
    if (!still.hidden && step)
      comparison.display(step, services[step].name, stage.dataset.vehicle);
  }
  new MutationObserver(syncComparison).observe(still, { attributes: true, attributeFilter: ["hidden"] });

  // Preserve the customer's individual choices while the package covers them.
  const selected = new Set();
  function components(key) {
    return catalog ? catalog.get(key)?.includes : services[key].package;
  }

  function onCatalog(next) {
    const removed = [...selected].some(key => !next.has(key));
    catalog = next;
    for (const [key, {card, toggle}] of controls) {
      const item = next.get(key);
      if (item) services[key].name = item.name;
      card.querySelector(".service-name").textContent = services[key].name;
      card.querySelector(".service-terms").textContent = serviceTerms(key);
      toggle.disabled = !item;
      if (!item) selected.delete(key);
    }
    const requested = refreshSelection(true);
    if (removed) {
      const notice = "טיפול שנבחר אינו זמין עוד. בדקו את הבחירה.";
      $("count").textContent = $("booking-error").textContent = notice;
    }
    return requested;
  }

  function coveredBy(key) {
    return keys.find((id) => selected.has(id) && components(id)?.includes(key));
  }

  function setPanel(open) {
    panel.hidden = !open;
    document.body.classList.toggle("booking", open);
    document.querySelector(".selector").inert = open;
    nav.querySelector("span").textContent = open ? "עריכת הבחירה" : "הבחירה שלי";
    $("request-open").setAttribute("aria-expanded", String(open));
    nav.setAttribute("aria-expanded", String(open));
  }

  const pick = $("pick-active");
  function updatePick(key) {
    pick.hidden = !key;
    if (!key) return;
    const included = !!coveredBy(key);
    const chosen = selected.has(key) || included;
    pick.disabled = included || Boolean(catalog && !catalog.has(key));
    pick.setAttribute("aria-pressed", String(chosen));
    const action = included ? "כלול בחבילה" : chosen ? "הסרה" : "הוספה";
    pick.setAttribute("aria-label", action + " · " + services[key].name);
    pick.innerHTML = icon(chosen ? "check" : "plus") + action;
  }
  pick.addEventListener("click", () => {
    const key = stage.dataset.effect;
    if (key && !coveredBy(key)) toggleService(key, true);
  });

  function refreshSelection(fromCatalog = false) {
    updatePick(stage.dataset.effect);
    const requested = keys.filter((key) => selected.has(key) && !coveredBy(key));
    for (const [key, { toggle, mark, card, note }] of controls) {
      const owner = coveredBy(key);
      const chosen = selected.has(key);
      const name = services[key].name;
      toggle.setAttribute("aria-pressed", String(Boolean(owner) || chosen));
      toggle.setAttribute(
        "aria-label",
        owner
          ? name + " כלול בחבילת " + services[owner].name + ". לפרטי החבילה"
          : chosen
            ? "נבחר · " + name + ". לחצו להסרה"
            : "הוספה לבקשה · " + name,
      );
      toggle.classList.toggle("included", Boolean(owner));
      card.dataset.state = owner ? "included" : chosen ? "chosen" : "available";
      mark.textContent = owner ? "כלול" : chosen ? "הסרה" : "הוספה";
      if (toggle.disabled) mark.textContent = "לא זמין";
      card.querySelector(".service-terms").hidden = Boolean(owner) || !serviceTerms(key);
      note.textContent = packageNote(key, owner);
      note.hidden = !note.textContent;
    }
    const summary = requested.map((key) => services[key].name);
    nav.querySelector("b").textContent = requested.length;
    $("chosen-label").textContent = requested.length
      ? (requested.length === 1 ? "טיפול אחד" : requested.length + " טיפולים") +
        " · " +
        profile.vehicleTypes[car.value].split(" · ").at(-1)
      : "הבחירה שלי";
    $("count").textContent = summary.length ? summary.join(" · ") : "טרם נבחרו טיפולים";
    $("count").title = summary.join(" · ");
    if (booking.estimate) {
      const total = booking.estimate(requested);
      if (total) $("count").textContent = total;
    }
    $("request").classList.toggle("has-selection", Boolean(requested.length));
    $("request-open").disabled = !requested.length;
    $("selection-list").replaceChildren(
      ...requested.map((key) => {
        const item = document.createElement("li");
        item.innerHTML = icon(key);
        const label = catalog ? services[key].name : serviceLabel(key);
        item.append([label, serviceTerms(key)].filter(Boolean).join(" · "));
        return item;
      }),
    );
    if (!requested.length) {
      setPanel(false);
      if (fromCatalog && !catalog.size) $("count").textContent = "אין טיפולים זמינים כרגע";
    }
    if (!fromCatalog) booking.update(requested);
    const state = { vehicle: car.value, selected: [...selected] };
    try {
      history.replaceState(state, "");
    } catch {
      /* Embedded preview. */
    }
    return requested;
  }

  function packageNote(key, owner) {
    if (owner) {
      return "כלול בחבילת " + services[owner].name + ". כדי לשנות את ההרכב, הסירו את החבילה ובחרו טיפולים בנפרד.";
    }
    const retained = components(key)?.filter((id) => selected.has(id));
    if (!selected.has(key) || !retained?.length) return "";
    return (
      "אם תסירו את החבילה, יישארו בבקשה הטיפולים שבחרתם קודם — " +
      retained.map((id) => services[id].name).join(", ")
    );
  }

  function createDetails(key) {
    const service = services[key];
    const details = $("service-detail-template").content.firstElementChild.cloneNode(true);
    details.id = "details-" + key;
    details.setAttribute("aria-label", "פרטי הטיפול · " + service.name);
    details.querySelector(".detail-purpose").textContent = service.purpose;
    details.querySelector(".detail-includes").textContent = service.includes;
    details.querySelector(".detail-value").textContent = service.value;
    if (service.package) {
      const excluded = keys.filter((id) => id !== key && !service.package.includes(id));
      const list = details.querySelector(".detail-excludes");
      list.textContent = excluded.map((id) => services[id].name).join(", ");
      list.parentElement.hidden = !excluded.length;
    }
    return details;
  }

  function toggleDetails(key) {
    const { card, more, details } = controls.get(key);
    details.hidden = !details.hidden;
    more.setAttribute("aria-expanded", String(!details.hidden));
    if (!details.hidden) card.scrollIntoView({ block: "nearest" });
  }

  function updatePlayer(key, step) {
    updatePick(key);
    const index = Math.max(0, keys.indexOf(key));
    const parts = key && services[key].package;
    const caption = $("stage-caption");
    caption.textContent = key ? services[key].name : "";
    if (parts)
      caption.textContent +=
        " · " + services[step].name + " (" + (parts.indexOf(step) + 1) + "/" + parts.length + ")";
    viewer.classList.toggle("previewing", Boolean(key));
    const rotating = !key && !stage.dataset.bay;
    $("end-preview").hidden = !key && !rotating;
    $("end-preview").setAttribute("aria-label", rotating ? "חזרה למכון השטיפה" : "חזרה לרכב");
    if (comparing) caption.textContent = "לפני ואחרי";
    viewer.classList.toggle("comparing", comparing);
    $("problem-row").hidden = $("photo-detail").hidden = !comparing;
    compareMode.setAttribute("aria-pressed", String(comparing));
    $("replay-label").textContent = key ? "הדגמה חוזרת" : "הדגמת " + services[keys[0]].name;
    $("replay").setAttribute(
      "aria-label",
      key ? "הדגמה חוזרת של " + services[key].name : $("replay-label").textContent,
    );
    for (const [button, offset] of [
      ["previous-preview", -1],
      ["next-preview", 1],
    ]) {
      const control = $(button);
      const target = keys[(index + offset + keys.length) % keys.length];
      control.hidden = keys.length < 2;
      control.title = (offset < 0 ? "הדגמה קודמת · " : "הדגמה הבאה · ") + services[target].name;
      control.setAttribute("aria-label", control.title);
      control.dataset.target = target;
    }
    for (const [id, { play }] of controls) {
      play.classList.toggle("current", key === id);
      const label = (key === id ? "הדגמה חוזרת של " : "הדגמה של ") + services[id].name;
      play.setAttribute("aria-label", label);
      play.title = label;
    }
  }
  stage.addEventListener("treatmentstep", ({ detail }) => {
    comparing = detail.comparing;
    updatePlayer(detail.key, detail.step);
    // Moving between two stills does not toggle the figure's hidden attribute.
    syncComparison();
  });

  function demonstrate(key) {
    preview.play(key);
    revealStage();
  }
  $("watch-wash").addEventListener("click", () => {
    demonstrate("wash");
    $("replay").focus({ preventScroll: true });
  });

  function revealStage() {
    const bounds = stage.getBoundingClientRect();
    if (bounds.top < 58 || bounds.bottom > window.innerHeight - 104) {
      viewer.scrollIntoView({ block: "start", behavior: motion.matches ? "instant" : "smooth" });
    }
  }

  function toggleService(key, keepPreview = false) {
    if (coveredBy(key)) {
      toggleDetails(key);
      return;
    }
    if (selected.delete(key)) {
      if (!keepPreview) preview.cancel(key);
    } else {
      selected.add(key);
    }
    refreshSelection();
  }

  for (const key of keys) {
    const service = services[key];
    const card = document.createElement("div");
    card.className = "service-card";
    const row = document.createElement("div");
    row.className = "service-row";
    card.append(row);
    row.innerHTML =
      '<div class="service-info">' +
      icon(key) +
      '<div><span class="service-name"></span><span class="service-brief"></span></div></div>';
    card.querySelector(".service-name").textContent = service.name;
    card.querySelector(".service-brief").textContent = service.brief;
    const offer = document.createElement("span");
    offer.className = "service-terms";
    card.querySelector(".service-brief").after(offer);
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "service";
    toggle.dataset.service = key;
    toggle.innerHTML = icon("plus") + icon("check") + icon("minus") + '<span class="service-mark"></span>';
    toggle.addEventListener("click", () => toggleService(key));

    const details = createDetails(key);
    const more = document.createElement("button");
    more.type = "button";
    more.className = "service-more";
    more.dataset.details = key;
    more.setAttribute("aria-label", "פרטים על הטיפול · " + service.name);
    more.setAttribute("aria-expanded", "false");
    more.setAttribute("aria-controls", details.id);
    more.innerHTML = "פרטים" + icon("next");
    more.addEventListener("click", () => toggleDetails(key));

    const play = document.createElement("button");
    play.type = "button";
    play.className = "preview";
    play.dataset.preview = key;
    play.dataset.mode = key;
    play.setAttribute("aria-controls", "showroom");
    play.innerHTML = icon("play") + icon("again") + "<span>הדגמה</span>";
    play.addEventListener("click", () => demonstrate(key));
    row.append(more, play, toggle);
    card.append(details);
    $("services").append(card);
    controls.set(key, {
      card, toggle, play, more, details,
      mark: toggle.querySelector(".service-mark"),
      note: details.querySelector(".package-note"),
    });
  }

  $("replay").addEventListener("click", () => demonstrate(stage.dataset.effect || keys[0]));
  for (const id of ["previous-preview", "next-preview"]) {
    $(id).addEventListener("click", (event) => demonstrate(event.currentTarget.dataset.target));
  }

  // Keep the original canvas and its Worker alive in the enlarged view.
  // A native dialog handles keyboard containment, Escape and inert siblings.
  function setZoom(open) {
    const target = open ? zoom : $("viewer-home");
    // Keep media playback and focus intact across the two view sizes.
    if (target.moveBefore) target.moveBefore(viewer, null);
    else target.append(viewer);
    const button = $("expand");
    button.title = open ? "סגירת התצוגה המוגדלת" : "הגדלת התצוגה";
    button.setAttribute("aria-label", button.title);
    if (open) zoom.showModal();
    button.focus({ preventScroll: true });
  }
  $("expand").addEventListener("click", () => (zoom.open ? zoom.close() : setZoom(true)));
  zoom.addEventListener("close", () => setZoom(false));

  function editServices() {
    setPanel(false);
    const target = controls.get(stage.dataset.effect) || controls.get(keys[0]);
    target?.toggle.focus({ preventScroll: true });
    (target?.toggle || viewer).scrollIntoView({ block: "center" });
  }

  function openRequest() {
    if (!contactReady) return;
    if (!selected.size) {
      editServices();
      $("count").textContent = "כדי להכין בקשה יש לבחור לפחות טיפול אחד";
      return;
    }
    if (comparing) exitPreview();
    setPanel(true);
    booking.open();
    $("request-title").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  $("request-open").addEventListener("click", openRequest);
  nav.addEventListener("click", (event) => {
    event.preventDefault();
    panel.hidden ? openRequest() : editServices();
  });
  $("edit-services").addEventListener("click", (event) => {
    event.preventDefault();
    editServices();
  });
  const saved = history.state;
  const startCar =
    [saved?.vehicle, query.get("vehicle"), "private"].find((key) => vehicleButtons.has(key)) || car.value;
  for (const key of saved?.selected || []) if (controls.has(key)) selected.add(key);
  syncVehicle(startCar);
  if (!keys.length) {
    $("viewer-tools").hidden = true;
    $("selection-help").textContent = "אין כרגע טיפולים לבחירה.";
    $("request").hidden = nav.hidden = true;
  } else updatePlayer("", "");
  const initial = query.get("preview");
  if (query.has("compare") && issue.options.length)
    displayPhoto(controls.has(initial) ? initial : issue.value);
  else if (controls.has(initial)) demonstrate(initial);
  document.querySelector(".brand").addEventListener("click", (event) => {
    event.preventDefault();
    if (!panel.hidden) setPanel(false);
    exitPreview();
    window.scrollTo(0, 0);
  });
  window.bookEasyEntrances?.(document.querySelectorAll('.section-title, .service-info'));
})();
