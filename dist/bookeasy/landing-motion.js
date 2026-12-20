(() => {
  if (!document.body.classList.contains('bookeasy-landing') ||
      !('IntersectionObserver' in window)) return;

  const smallScreen = matchMedia('(max-width: 760px)');
  const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');
  const desktopTargets = document.querySelectorAll('.hero .surface-preview, .plan, .steps li');
  const phoneTargets = document.querySelectorAll('.hero .slots, .plans .plan-top');
  let observer;

  function observeVisibleContent() {
    observer?.disconnect();
    if (!motionAllowed.matches) return;

    // Measure the actual row or heading. Reserve the lower third for the
    // browser controls and consent banner, even on short screens.
    const phone = smallScreen.matches;
    const targets = phone ? phoneTargets : desktopTargets;
    const options = phone
      ? {rootMargin: `0px 0px -${Math.round(innerHeight * .35)}px 0px`, threshold: .95}
      : {threshold: .18};

    observer = new IntersectionObserver((changes, current) => {
      if (current !== observer || !motionAllowed.matches) return;
      for (const {target, isIntersecting, intersectionRatio} of changes) {
        // An initial notification can intersect without meeting the threshold.
        if (!isIntersecting || (phone && intersectionRatio < options.threshold)) continue;
        current.unobserve(target);
        target.classList.add('bookeasy-arrived');
      }
    }, options);

    targets.forEach((target) => {
      if (!target.classList.contains('bookeasy-arrived')) observer.observe(target);
    });
  }

  let height = innerHeight;
  window.addEventListener('resize', () => {
    if (smallScreen.matches && height !== innerHeight) observeVisibleContent();
    height = innerHeight;
  });
  observeVisibleContent();
  smallScreen.addEventListener?.('change', observeVisibleContent);
  motionAllowed.addEventListener?.('change', observeVisibleContent);
})();
