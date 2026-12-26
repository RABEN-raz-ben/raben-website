// Prepare only elements still below the viewport. A late observer callback
// must never dim or move something that has already been painted in view.
window.bookEasyEntrances = function bookEasyEntrances(elements) {
  const motion = (window.bookEasyFullMotion || matchMedia('(prefers-reduced-motion: no-preference)'));
  if (!motion.matches || !('IntersectionObserver' in window)) return;

  const bottom = document.documentElement.clientHeight;
  const targets = Array.from(elements).filter(element => {
    const rect = element.getBoundingClientRect();
    return rect.height > 0 && rect.top >= bottom && !element.matches(':focus-within');
  });
  if (!targets.length) return;

  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting || !target.hasAttribute('data-be-pending')) continue;
      observer.unobserve(target);
      target.removeAttribute('data-be-pending');
      if (motion.matches && !target.matches(':focus-within')) {
        target.setAttribute('data-be-enter', '');
      }
    }
  }, {rootMargin: '0px 0px 24px'});

  function reset() {
    observer.disconnect();
    motion.removeEventListener('change', reset);
    for (const target of targets) {
      target.removeAttribute('data-be-pending');
      target.removeAttribute('data-be-enter');
    }
  }
  motion.addEventListener('change', reset);
  for (const target of targets) {
    target.setAttribute('data-be-pending', '');
    observer.observe(target);
  }
  return reset;
};
