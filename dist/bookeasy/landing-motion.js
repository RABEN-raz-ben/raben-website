(() => {
  if (!document.body.classList.contains('bookeasy-landing') ||
      !('IntersectionObserver' in window)) return;

  const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');
  const sections = document.querySelectorAll(
    '.sample, .plans .row, .plan, .process h2, .process li, .agenda, .answers h2, ' +
    '.answers details, .invitation .wrap, .join-business, .surface-preview, .join-contact'
  );
  const accents = document.querySelectorAll('.hero .slots, .join-form .slots, .plans .plan-top');
  let entrances, highlights;

  // Content is always visible. Only start a one-off effect once it can be seen.
  function observe(targets, threshold, bottom) {
    const observer = new IntersectionObserver((changes, current) => {
      if (!motionAllowed.matches || (current !== entrances && current !== highlights)) return;
      for (const {target, isIntersecting, intersectionRatio} of changes) {
        if (!isIntersecting || intersectionRatio < threshold) continue;
        current.unobserve(target);
        if (current === entrances && target.matches(':focus-within')) continue;
        target.classList.add('bookeasy-arrived');
      }
    }, {rootMargin: `0px 0px -${bottom}px 0px`, threshold});

    for (const target of targets) {
      if (!target.classList.contains('bookeasy-arrived')) observer.observe(target);
    }
    return observer;
  }

  // Keep the lower third clear for browser controls and the consent banner
  // before drawing the highlights on the small time rows and plan headings.
  let height;
  function observeHighlights() {
    height = innerHeight;
    highlights?.disconnect();
    if (motionAllowed.matches) highlights = observe(accents, .95, Math.round(height * .35));
  }

  function syncMotion() {
    entrances?.disconnect();
    if (motionAllowed.matches) entrances = observe(sections, 0, 0);
    observeHighlights();
  }

  window.addEventListener('resize', () => {
    if (height !== innerHeight) observeHighlights();
  });
  syncMotion();
  motionAllowed.addEventListener?.('change', syncMotion);
})();
