(() => {
  if (!document.body.classList.contains('bookeasy-landing') ||
      !('IntersectionObserver' in window)) return;

  const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');
  const targets = document.querySelectorAll('.hero .slots, .join-form .slots, .plans .plan-top');
  let observer;

  function observeVisibleContent() {
    observer?.disconnect();
    if (!motionAllowed.matches) return;

    // Measure the actual row or heading. Reserve the lower third for the
    // browser controls and consent banner, even on short screens.
    const options = {
      rootMargin: `0px 0px -${Math.round(innerHeight * .35)}px 0px`,
      threshold: .95
    };

    observer = new IntersectionObserver((changes, current) => {
      if (current !== observer || !motionAllowed.matches) return;
      for (const {target, isIntersecting, intersectionRatio} of changes) {
        // An initial notification can intersect without meeting the threshold.
        if (!isIntersecting || intersectionRatio < options.threshold) continue;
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
    if (height !== innerHeight) observeVisibleContent();
    height = innerHeight;
  });
  observeVisibleContent();
  motionAllowed.addEventListener?.('change', observeVisibleContent);
})();
