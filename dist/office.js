(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const stages = [...document.querySelectorAll(".office-trail .station")];
  const navigation = [...document.querySelectorAll(".studio-nav a")];
  const bar = document.querySelector(".studio-bar");
  const tour = byId("office-tour");
  const photo = byId("tour-photo");
  const title = byId("tour-room-title");
  const status = byId("tour-status");
  const content = byId("tour-content");
  const previous = byId("tour-prev");
  const next = byId("tour-next");
  const retry = byId("tour-retry");
  const help = byId("help");

  const rooms = [
    {id:"home", file:"entry", name:"הקבלה", alt:"קיר הכניסה לסטודיו ראבן והמעבר לחדר ההדגמות"},
    {id:"showroom", file:"showroom", name:"חדר ההדגמות", alt:"שולחן העבודה והתצוגות בחדר ההדגמות"},
    {id:"projects-room", file:"projects", name:"חדר הפרויקטים", alt:"לוח הפרויקטים של ראבן לצד הפתח לחדר הפגישות"},
    {id:"contact-room", file:"contact", name:"חדר הפגישות", alt:"שולחן הפגישות והכיסאות בחדר המואר של הסטודיו"}
  ];
  let selected = 0;
  let displayed = -1;
  let pending;
  let readingFrame;

  function readingRoom() {
    const readingLine = bar.getBoundingClientRect().bottom + 24;
    let room = 0;
    for (let index = 1; index < stages.length; index++) {
      if (stages[index].getBoundingClientRect().top > readingLine) break;
      room = index;
    }
    return room;
  }

  function updateNavigation() {
    readingFrame = 0;
    const room = stages[readingRoom()];
    for (const link of navigation) {
      if (link.hash === "#" + room.id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  function scheduleNavigation() {
    if (!readingFrame) readingFrame = requestAnimationFrame(updateNavigation);
  }

  function updateControls() {
    previous.disabled = selected === 0;
    next.disabled = selected === rooms.length - 1;
  }
  function cancelPending() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.image.removeAttribute("src");
    pending = null;
  }

  function showRoom(index) {
    cancelPending();
    selected = index;
    retry.hidden = true;
    updateControls();
    const room = rooms[index];
    if (index === displayed) {
      status.textContent = "";
      return;
    }
    status.textContent = "טוענים את צילום " + room.name + "…";
    const image = new Image();
    image.alt = room.alt;
    image.decoding = "async";
    image.draggable = false;
    const request = {image, timer:0};
    pending = request;
    function failed() {
      if (pending !== request || !tour.open) return;
      cancelPending();
      status.textContent = "לא הצלחנו לטעון את צילום " + room.name + ".";
      retry.hidden = false;
    }
    request.timer = setTimeout(failed, 8000);
    // The mobile entrance hero is a wide crop. Use the full reception photo in
    // the viewer, and the full-composition mobile exports for the other rooms.
    const mobile = index > 0 && matchMedia("(max-width:680px)").matches;
    image.src = "assets/office/" + room.file + "-studio" + (mobile ? "-mobile" : "") + ".webp";
    image.decode().then(() => {
      if (pending !== request || !tour.open) return;
      clearTimeout(request.timer);
      pending = null;
      photo.replaceChildren(image);
      displayed = index;
      title.textContent = room.name;
      status.textContent = "חדר " + (index + 1) + " מתוך " + rooms.length;
      content.href = "#" + room.id;
      content.hidden = false;
    }, failed);
  }

  function openTour() {
    if (tour.open) return;
    tour.showModal();
    byId("tour-close").focus({preventScroll:true});
    showRoom(readingRoom());
  }
  byId("tour-toggle").hidden = false;
  byId("tour-toggle").addEventListener("click", openTour);
  byId("help-tour").addEventListener("click", openTour);
  byId("tour-close").addEventListener("click", () => tour.close());
  previous.addEventListener("click", () => showRoom(selected - 1));
  next.addEventListener("click", () => showRoom(selected + 1));
  retry.addEventListener("click", () => {
    byId("tour-close").focus({preventScroll:true});
    showRoom(selected);
  });
  tour.addEventListener("close", () => {
    if (tour.open) return;
    cancelPending();
    displayed = -1;
    photo.replaceChildren();
    title.textContent = status.textContent = "";
    content.hidden = retry.hidden = true;
    content.removeAttribute("href");
  });
  byId("help-open").addEventListener("click", () => help.showModal());
  byId("help-close").addEventListener("click", () => help.close());

  function closeDialogs() {
    if (tour.open) tour.close();
    const dialogs = [...document.querySelectorAll("dialog[open]")];
    for (const dialog of dialogs.reverse()) dialog.close();
  }
  document.addEventListener("click", event => {
    const link = event.target.closest("dialog[open] a[href]");
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (link.origin !== location.origin || link.pathname !== location.pathname) return;
    const room = stages.find(stage => "#" + stage.id === link.hash);
    if (!room) return;
    closeDialogs();
    room.focus({preventScroll:true});
    // The native anchor also scrolls on a second visit to the same hash.
  });

  function followRoom() {
    closeDialogs();
    const legacy = {"#control-room":"projects-room", "#lobby":"home"}[location.hash];
    if (legacy) {
      history.replaceState(history.state, "", "#" + legacy);
      const room = byId(legacy);
      room.focus({preventScroll:true});
      room.scrollIntoView({block:"start", behavior:"instant"});
    }
    scheduleNavigation();
  }
  window.addEventListener("hashchange", followRoom);
  window.addEventListener("scroll", scheduleNavigation, {passive:true});
  window.addEventListener("resize", scheduleNavigation, {passive:true});
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(scheduleNavigation);
    stages.forEach(stage => observer.observe(stage));
  }
  followRoom();
})();
