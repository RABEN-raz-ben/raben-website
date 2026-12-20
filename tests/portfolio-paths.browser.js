// Emulate Render serving the same index.html with and without a trailing slash.
async preview => {
  const origin = new URL(preview.url()).origin;
  if (!['127.0.0.1','localhost'].includes(new URL(origin).hostname)) throw Error('Local preview required');
  const assert = require('node:assert/strict');
  const context = await preview.context().browser().newContext({reducedMotion:'reduce',deviceScaleFactor:2});
  try {
    const page = await context.newPage();
    const errors = [];
    const demos = ['bookeasy','myshift','gearguard'];
    const project = name => '/assets/projects/' + name;
    const entries = [...demos,'etz-umlo','sayback','shuon'].map(project);
    const routes = [...entries,...demos.map(name => project(name)+'/demo'),'/bookeasy/join','/bookeasy/wash'];
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
      if (route.request().isNavigationRequest() && routes.includes(url.pathname)) {
        const response = await route.fetch({url:origin + url.pathname + '/index.html', maxRedirects:0});
        return route.fulfill({response});
      }
      return route.continue();
    });
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status()+' '+r.url()); });
    for (const path of routes) {
      for (const suffix of ['','/']) {
        const url = origin + path + suffix;
        assert.equal((await page.goto(url)).status(), 200);
        assert.equal(page.url(), url);
        if (entries.includes(path)) {
          const img = page.locator('figure img').first();
          await img.evaluate(el => el.decode());
          assert.ok((await img.evaluate(el => el.currentSrc)).startsWith(origin+path+'/'), path);
          if (demos.some(name => path === project(name))) {
            assert.equal(await page.locator('a.open').evaluate(el => el.href), origin+path+'/demo/index.html');
          }
        } else if (path === '/bookeasy/wash') {
          await page.locator('#services .service').first().click({timeout:5000});
          await page.locator('.brand img').evaluate(img => img.decode(), null, {timeout:5000});
          await page.locator('#order-car').evaluate(img => img.decode(), null, {timeout:5000});
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
        } else if (path === '/bookeasy/join') {
          await page.locator('#business-name').fill('בדיקה מקומית');
          assert.equal(await page.locator('#preview-business').textContent(), 'בדיקה מקומית');
        } else {
          await page.locator('#demo > *, #root > *').first().waitFor({state:'attached',timeout:5000});
          assert.ok((await page.locator('#demo, #root').first().innerText()).trim(), path);
        }
      }
    }
    assert.deepEqual(errors, []);
    return '22 paths checked including high-density screenshots, demo apps and signup preview.';
  } finally {
    await context.close();
  }
};
