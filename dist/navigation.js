(() => {
  "use strict";
  const links = [...document.querySelectorAll(".studio-nav a[href^='#']")];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const header = document.querySelector(".studio-bar");
  let frame;

  function updateNavigation() {
    frame = 0;
    const readingLine = header.getBoundingClientRect().bottom + 24;
    let current = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top > readingLine) break;
      current = section;
    }
    // A short final section can hit the document end before it reaches the header.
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
    const link = event.target.closest("dialog[open] a[href]");
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (link.origin !== location.origin || link.pathname !== location.pathname) return;
    const section = sections.find(item => "#" + item.id === link.hash);
    if (!section) return;
    closeDialogs();
    section.focus({preventScroll:true});
    // Leave scrolling and history to the native link, including repeated hashes.
  });

  function followHash() {
    closeDialogs();
    const legacy = {"#control-room":"projects-room", "#lobby":"home"}[location.hash];
    if (legacy) {
      history.replaceState(history.state, "", "#" + legacy);
      const section = document.getElementById(legacy);
      section.focus({preventScroll:true});
      section.scrollIntoView({block:"start", behavior:"instant"});
    }
    scheduleNavigation();
  }

  window.addEventListener("hashchange", followHash);
  window.addEventListener("scroll", scheduleNavigation, {passive:true});
  window.addEventListener("resize", scheduleNavigation, {passive:true});
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(scheduleNavigation);
    sections.forEach(section => observer.observe(section));
  }
  followHash();
})();
