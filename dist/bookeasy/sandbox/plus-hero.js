// Observe before React mounts so there is no fully painted frame to rewind.
// Only the portrait waits for decoding. Navigation and booking work immediately.
(() => {
  const motion = (window.bookEasyFullMotion || matchMedia('(prefers-reduced-motion: no-preference)'));
  if (!motion.matches || new URLSearchParams(location.search).has('manage')) return;

  const app = document.getElementById('app');
  const mount = new MutationObserver(() => {
    const main = app.querySelector('main');
    if (!main) return;
    mount.disconnect();
    const hero = main.querySelector('[class*="landing_hero__"]');
    const portrait = hero?.querySelector('img');
    if (!portrait || !motion.matches || !portrait.decode) return;

    hero.dataset.plusIntro = 'loading';
    motion.addEventListener?.('change', () => hero.removeAttribute('data-plus-intro'), {once: true});
    // Finish once for early keyboard or pointer input. Removing and restoring
    // the CSS animation on blur would run the entrance a second time.
    const actions = hero.querySelector('[class*="landing_actions__"]');
    actions?.addEventListener('focusin', () => {
      actions.getAnimations?.().forEach(animation => animation.finish());
    }, {once: true});
    portrait.decode().then(() => {
      if (hero.hasAttribute('data-plus-intro')) hero.dataset.plusIntro = 'ready';
    }).catch(() => {
      // A failed image must not interrupt the copy or prevent a later paint.
      if (hero.hasAttribute('data-plus-intro')) hero.dataset.plusIntro = 'fallback';
    });
  });
  mount.observe(app, {childList: true, subtree: true});
})();
