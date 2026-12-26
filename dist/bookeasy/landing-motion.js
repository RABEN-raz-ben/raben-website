(() => {
  if (!document.body.classList.contains('bookeasy-landing') ||
      !('IntersectionObserver' in window)) return;

  const motionAllowed = (window.bookEasyFullMotion || matchMedia('(prefers-reduced-motion: no-preference)'));
  const sections = document.querySelectorAll(
    '.sample, .plans .row, .plan, .process h2, .process li, .agenda, .answers h2, ' +
    '.answers details, .invitation .wrap, .join-business, .surface-preview, .join-contact'
  );
  const accents = document.querySelectorAll('.hero .slots, .join-form .slots, .plans .plan-top');
  window.bookEasyEntrances?.(sections);

  // The accents draw behind existing content. They never replace the artwork.
  let observer, height;
  function observeHighlights() {
    height = innerHeight;
    observer?.disconnect();
    if (!motionAllowed.matches) return;
    observer = new IntersectionObserver((changes, current) => {
      if (current !== observer || !motionAllowed.matches) return;
      for (const {target, isIntersecting, intersectionRatio} of changes) {
        if (!isIntersecting || intersectionRatio < .95) continue;
        current.unobserve(target);
        target.classList.add('bookeasy-arrived');
      }
    }, {rootMargin: `0px 0px -${Math.round(height * .35)}px 0px`, threshold: .95});
    for (const target of accents) {
      if (!target.classList.contains('bookeasy-arrived')) observer.observe(target);
    }
  }

  window.addEventListener('resize', () => {
    if (height !== innerHeight) observeHighlights();
  });
  observeHighlights();
  motionAllowed.addEventListener?.('change', observeHighlights);
})();
