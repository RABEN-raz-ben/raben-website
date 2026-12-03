(() => {
  "use strict";
  const links = [...document.querySelectorAll(".studio-nav a, .header-quote")];
  const header = document.querySelector(".studio-bar");
  const highlightTargets = new Set(["#home", ...links.map(link => link.hash)]);
  const sections = [...document.querySelectorAll("main section[id]")]
    .filter(section => highlightTargets.has("#" + section.id));
  const showroom = document.getElementById("showroom");
  const legacyHashes = {"#control-room": "projects-room", "#lobby": "home"};
  let frame;

  function updateNavigation() {
    frame = 0;
    const readingLine = Math.max(0, header.getBoundingClientRect().bottom) + 28;
    let current = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top > readingLine) break;
      current = section;
    }
    const scroller = document.scrollingElement;
    if (scroller.scrollTop > 0 && scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 2) {
      current = sections[sections.length - 1];
    }
    for (const link of links) {
      if (link.hash === "#" + current.id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  function scheduleNavigation() {
    if (!frame) frame = requestAnimationFrame(updateNavigation);
  }

  function closeDialogs() {
    for (const dialog of [...document.querySelectorAll("dialog[open]")].reverse()) dialog.close();
  }

  document.addEventListener("click", event => {
    const link = event.target.closest("dialog[open] a[href^='#']");
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const section = document.getElementById(link.hash.slice(1));
    if (!section) return;
    closeDialogs();
    section.focus({preventScroll: true});
    // The native link scrolls and updates history, including repeated hashes.
  });

  function followHash() {
    closeDialogs();
    if (location.hash === "#showroom") showroom.open = true;
    const legacyId = Object.hasOwn(legacyHashes, location.hash) && legacyHashes[location.hash];
    if (legacyId) {
      history.replaceState(history.state, "", "#" + legacyId);
      const section = document.getElementById(legacyId);
      section.focus({preventScroll: true});
      section.scrollIntoView({block: "start", behavior: "instant"});
    }
    scheduleNavigation();
  }

  window.addEventListener("hashchange", followHash);
  window.addEventListener("scroll", scheduleNavigation, {passive: true});
  window.addEventListener("resize", scheduleNavigation, {passive: true});
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(scheduleNavigation);
    observer.observe(document.querySelector("main"));
    observer.observe(header);
  }
  followHash();
})();
