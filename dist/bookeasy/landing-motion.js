(() => {
  if (!document.body.classList.contains('bookeasy-landing') ||
      !('IntersectionObserver' in window)) return;

  const smallScreen = matchMedia('(max-width: 760px)');
  const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');
  const targets = document.querySelectorAll('.hero .surface-preview, .plan, .steps li');
  let observer;

  function observeVisibleContent() {
    observer?.disconnect();
    if (!motionAllowed.matches) return;

    // Wait on phones until the item has entered the reading area. The desktop
    // threshold stays unchanged. Content is visible even before this callback.
    const options = smallScreen.matches
      ? {rootMargin: `0px 0px -${Math.round(innerHeight * .35)}px 0px`, threshold: .24}
      : {threshold: .18};

    observer = new IntersectionObserver((changes) => {
      if (!motionAllowed.matches) return;
      for (const {target, isIntersecting} of changes) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        target.classList.add('bookeasy-arrived');
      }
    }, options);

    targets.forEach((target) => {
      if (!target.classList.contains('bookeasy-arrived')) observer.observe(target);
    });
  }

  observeVisibleContent();
  smallScreen.addEventListener?.('change', observeVisibleContent);
  motionAllowed.addEventListener?.('change', observeVisibleContent);
})();
