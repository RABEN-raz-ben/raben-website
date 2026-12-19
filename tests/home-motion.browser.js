// Run against the local static site with Playwright CLI.
async preview => {
  const assert = require('node:assert/strict');
  const url = new URL('/', preview.url());
  if (!['localhost','127.0.0.1'].includes(url.hostname)) throw Error('Local preview required');
  const browser = preview.context().browser();
  for (const [width, reducedMotion, javaScriptEnabled] of [
    [390,'no-preference',true], [320,'reduce',true], [390,'no-preference',false], [1280,'no-preference',true]
  ]) {
    const context = await browser.newContext({viewport:{width,height:844},reducedMotion,javaScriptEnabled,
      hasTouch:width < 681, isMobile:width < 681});
    try {
      await context.route('**/*',route => new URL(route.request().url()).origin === url.origin && route.request().method() === 'GET' ? route.continue() : route.abort());
      // Observe calls without changing animation behavior.
      if (javaScriptEnabled) await context.addInitScript(() => {
        window.homeMotionCalls = [];
        const original = Element.prototype.animate;
        Element.prototype.animate = function (...args) {
          if (this.matches('#projects-room .portfolio-preview img')) window.homeMotionCalls.push(this.currentSrc || this.src);
          return original.apply(this,args);
        };
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror',e => errors.push(e.message));
      await page.goto(url.href);
      const cards = page.locator('.portfolio-grid article');
      assert.deepEqual(await cards.locator('h3').allTextContents(),['עץ ומלואו','BookEasy']);
      const book = cards.nth(1);
      assert.match(await book.innerText(),/קל יותר להפוך התעניינות לתור/);
      for (const card of await cards.all()) {
        await card.locator('figure').scrollIntoViewIfNeeded();
        for (const img of await card.locator('figure img').all()) assert(await img.evaluate(i=>i.decode().then(()=>i.naturalWidth>0)));
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if (javaScriptEnabled) {
        const hasMotion = width < 681 && reducedMotion === 'no-preference';
        if (hasMotion) await page.waitForFunction(()=>window.homeMotionCalls.length===4);
        assert.equal(await page.evaluate(()=>window.homeMotionCalls.length),hasMotion ? 4 : 0);
        if (hasMotion) {
          for (const card of (await cards.all()).reverse()) await card.locator('figure').scrollIntoViewIfNeeded();
          assert.equal(await page.evaluate(()=>window.homeMotionCalls.length),4,'Each image should animate only once');
          await page.emulateMedia({reducedMotion:'reduce'});
          assert.equal(await page.locator('.hero-screen').evaluate(e=>getComputedStyle(e).animationName),'none');
        }
      }
      await book.getByRole('link',{name:'נסו את דמו המספרה'}).click();
      assert(new URL(page.url()).pathname.startsWith('/bookeasy/demo/') || new URL(page.url()).pathname.startsWith('/assets/projects/bookeasy/demo/'));
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  }
  return 'Home portfolio order, live links, image decode, one-time mobile movement, reduced motion, no JavaScript, desktop and overflow passed.';
}
