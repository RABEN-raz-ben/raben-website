// Observe the storefront once React mounts it. Never delay the booking flow.
(() => {
  const app = document.querySelector('#app');
  const allowed = matchMedia('(prefers-reduced-motion: no-preference)');
  const highlights = [
    'main[data-plan] > footer', '[class*="landing_about__"] > div',
    '[class*="landing_heading__"]', '[class*="landing_services__"] article',
    '[class*="shop_showcase__"] > button', '[class*="premium_quotes__"] > div',
    '[class*="premium_titleRow__"]', '[class*="premium_tiles__"] > button',
    '[class*="premium_menu__"] > article', '[class*="premium_faq__"]',
    'main:not([data-plan]) .quiet-card'
  ].join(',');

  function observePage() {
    if (!app.querySelector('main')) return;
    mount.disconnect();
    if (!allowed.matches || !('IntersectionObserver' in window)) return;
    const arrivals = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        arrivals.unobserve(target);
        if (!target.matches(':focus-within')) target.classList.add('be-arrived');
      }
    }, {rootMargin: '0px 0px -24px'});
    app.querySelectorAll(highlights).forEach(el => arrivals.observe(el));
    allowed.addEventListener?.('change', () => arrivals.disconnect(), {once: true});
  }

  const mount = new MutationObserver(observePage);
  mount.observe(app, {childList: true});
  observePage();

  // Photo changes in the carousel and the enlarged gallery reuse the same img.
  // Wait for its new pixels so there is no blank frame on a slow connection.
  const seen = new WeakSet();
  let photoTransition;
  allowed.addEventListener?.('change', () => photoTransition?.cancel());
  app.addEventListener('load', ({target}) => {
    if (!target.matches('[class*="premium_photo__"] > img, dialog[open] > img')) return;
    if (seen.has(target) && allowed.matches && target.animate) {
      photoTransition?.cancel();
      const style = getComputedStyle(target);
      photoTransition = target.animate({opacity: [.55, 1]}, {
        duration: parseFloat(style.getPropertyValue('--be-change')),
        easing: style.getPropertyValue('--be-ease')
      });
    }
    seen.add(target);
  }, true);
})();
