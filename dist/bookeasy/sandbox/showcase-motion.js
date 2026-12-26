// Observe the storefront once React mounts it. Never delay the booking flow.
(() => {
  const app = document.querySelector('#app');
  const allowed = window.bookEasyFullMotion || matchMedia('(prefers-reduced-motion: no-preference)');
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
    window.bookEasyEntrances?.(app.querySelectorAll(highlights));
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
      // Let the browser keep the old pixels until the replacement has loaded.
      // Keep the image fully opaque even during rapid previous/next taps.
      photoTransition = target.animate({scale: [1, 1.012, 1]}, {
        duration: parseFloat(style.getPropertyValue('--be-change')),
        easing: style.getPropertyValue('--be-ease')
      });
    }
    seen.add(target);
  }, true);
})();
