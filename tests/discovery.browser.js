// Local QA only. Do not send analytics events or contact a real form provider.
async preview => {
  const base = new URL(preview.url()).origin;
  if (!['localhost','127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local preview required');
  const assert = require('node:assert/strict');
  const paths = ['/websites/','/website-cost/','/business-apps/'];
  const context = await preview.context().browser().newContext({reducedMotion:'reduce'});
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:800});
      for (const path of [...paths, '/projects/', '/assets/projects/gearguard/', '/bookeasy/', '/']) {
        await page.goto(base+path);
        await page.evaluate(() => document.fonts.ready);
        const checks = await page.evaluate(() => [
          document.documentElement.scrollWidth <= innerWidth,
          document.querySelectorAll('h1').length === 1,
          document.querySelectorAll('script[data-cf-beacon]').length === 1,
          !document.querySelector('script[src*="googletagmanager.com"]'),
          ![...document.querySelectorAll('main img')].some(img => img.complete && !img.naturalWidth)
        ]);
        assert.ok(checks.every(Boolean), path+' at '+width+' failed '+checks);
        if (paths.includes(path)) {
          const contact = page.locator('.portfolio-contact a');
          await contact.scrollIntoViewIfNeeded();
          assert.ok(await contact.evaluate(el => {
            const r=el.getBoundingClientRect();
            return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('a')===el;
          }), 'Unreachable quote action at '+path+' width '+width);
          await contact.click();
          await page.waitForURL(base+'/#contact-room');
          assert.ok(await page.locator('#studio-contact').isVisible());
        }
      }
    }
    assert.deepEqual(errors, []);
    return 'Checked overflow, images, consent defaults, Cloudflare, heading and contact navigation at four widths.';
  } finally { await context.close(); }
}
