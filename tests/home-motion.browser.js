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
          if (this.matches('#projects-room :is(.portfolio-preview img,[data-portfolio-motion])')) window.homeMotionCalls.push(this.currentSrc || this.id || 'copy');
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
      assert.equal(await book.locator('.bookeasy-actual-shots img').count(),2);
      assert.equal(await book.locator('figcaption').count(),0,'Do not repeat the pricing caption below the images');
      const shots = book.locator('.bookeasy-actual-shots a');
      assert.deepEqual(await shots.evaluateAll(a=>a.map(e=>e.getAttribute('href'))),['/bookeasy/','/bookeasy/#plans']);
      const a = await shots.first().boundingBox();
      const b = await shots.last().boundingBox();
      assert(Math.abs(b.y-a.y)<1 && b.x<a.x && Math.abs(a.width-b.width)<1,
        'The two raw screenshots must be equal-width and side by side on every viewport');
      assert.match(await book.locator('.bookeasy-site-heading strong').innerText(),/מקליק לתור/);
      assert.equal(await book.locator('.bookeasy-site-heading svg').count(),1);
      for (const img of await book.locator('.bookeasy-actual-shots img').all()) {
        await img.scrollIntoViewIfNeeded();
        assert(await img.evaluate(i=>i.decode().then(()=>i.naturalWidth>=780)));
      }
      assert.match(await page.locator('#website-services').innerText(),/להביא יותר לקוחות/);
      const plant = cards.first();
      await plant.locator('figure').scrollIntoViewIfNeeded();
      for (const img of await plant.locator('figure img').all()) assert(await img.evaluate(i=>i.decode().then(()=>i.naturalWidth>0)));
      await book.locator('[data-portfolio-motion]').scrollIntoViewIfNeeded();
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if (javaScriptEnabled) {
        const hasMotion = width < 681 && reducedMotion === 'no-preference';
        if (hasMotion) await page.waitForFunction(()=>window.homeMotionCalls.length===3);
        assert.equal(await page.evaluate(()=>window.homeMotionCalls.length),hasMotion ? 3 : 0);
        if (hasMotion) {
          await plant.locator('figure').scrollIntoViewIfNeeded();
          await book.locator('[data-portfolio-motion]').scrollIntoViewIfNeeded();
          assert.equal(await page.evaluate(()=>window.homeMotionCalls.length),3,'Each element should animate only once');
          await page.emulateMedia({reducedMotion:'reduce'});
          assert.equal(await page.locator('.hero-screen').evaluate(e=>getComputedStyle(e).animationName),'none');
        }
      }
      const barberDemo = '/assets/projects/bookeasy/demo/';
      for (const [entry, linkName, count] of [
        ['/', /נסו את דמו המספרה/, 1],
        ['/bookeasy/', /נסו (את דמו המספרה|בדמו המספרה)/, 2],
        ['/bookeasy/join/', /לדמו המספרה/, 1],
      ]) {
        await page.goto(new URL(entry, url).href);
        const links = page.getByRole('link', {name: linkName});
        assert.deepEqual(await links.evaluateAll(links => links.map(link => link.getAttribute('href'))),
          Array(count).fill(barberDemo));
        const navigations = [];
        const capture = request => {
          if (request.isNavigationRequest()) navigations.push(new URL(request.url()).pathname);
        };
        page.on('request', capture);
        await links.first().click();
        page.off('request', capture);
        assert.deepEqual(navigations, [barberDemo], 'The chooser must not load on the way to the barber demo');
        assert.equal(new URL(page.url()).pathname, barberDemo);
      }
      await page.goto(new URL('/bookeasy/', url).href);
      assert.equal(await page.getByRole('link', {name: 'לדמו Demo Wash'}).getAttribute('href'), '/bookeasy/wash/');
      if (javaScriptEnabled) {
        await page.goto(new URL('/bookeasy/join/?plan=premium', url).href);
        const wash = page.getByRole('link', {name: 'לדמו Demo Wash'});
        assert.equal(await wash.getAttribute('href'), '/bookeasy/wash/');
        const navigations = [];
        page.on('request', request => {
          if (request.isNavigationRequest()) navigations.push(new URL(request.url()).pathname);
        });
        await wash.click();
        assert.deepEqual(navigations, ['/bookeasy/wash/'], 'The chooser must not load on the way to Demo Wash');
      }
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  }
  return 'Home portfolio order, live links, image decode, one-time mobile movement, reduced motion, no JavaScript, desktop and overflow passed.';
}
