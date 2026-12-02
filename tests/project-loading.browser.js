// Exercise a slow catalog, cancellation, direct links and recovery without an external service.
async preview => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const context = await preview.context().browser().newContext({reducedMotion:'reduce'});
  const assert = (condition, reason) => { if (!condition) throw new Error(reason); };
  try {
    const page = await context.newPage();
    const catalog = '**/assets/projects/catalog.json';
    await page.goto(new URL('#projects-room', base).href);
    const project = page.locator('.project-list [data-project="gearguard"]');
    let release, observe;
    const held = new Promise(resolve => { release = resolve; });
    const requested = new Promise(resolve => { observe = resolve; });
    await page.route(catalog, async route => { observe(); await held; await route.abort(); });
    await project.click();
    await requested;
    assert(await page.locator('#project-load').isVisible(), 'Slow project opened without feedback');
    await page.locator('#project-close').click();
    await page.locator('.studio-nav a[href="#contact-room"]').click();
    release();
    await page.unrouteAll({behavior:'wait'});
    assert(!await page.locator('#project-view').isVisible() && page.url().endsWith('#contact-room'), 'Canceled project reopened over contact');

    await page.clock.install();
    let timedOutRequest;
    const sent = new Promise(resolve => { timedOutRequest = resolve; });
    await page.route(catalog, () => { timedOutRequest(); });
    await project.click();
    await sent;
    await page.clock.fastForward(8100);
    await page.locator('#project-retry').waitFor();
    assert(await page.locator('#project-direct').getAttribute('href') === await project.evaluate(a => a.href), 'Missing standalone project fallback');
    await page.unroute(catalog);
    await page.locator('#project-retry').click();
    await page.frameLocator('#project-stage iframe').getByRole('button',{name:'מסך מלא',exact:true}).waitFor();
    await page.locator('#project-close').click();

    await page.reload();
    await page.route(catalog, route => route.fulfill({status:503,body:'Temporary error'}));
    await page.locator('#project-gallery-open').click();
    await page.locator('#project-gallery-retry').waitFor();
    assert(await page.locator('#project-gallery-grid a').count() === 6, 'Unavailable catalog hid the direct links');
    await page.unroute(catalog);
    await page.locator('#project-gallery-retry').click();
    await page.locator('#project-gallery-grid a[data-project]').first().waitFor();
    assert(await page.locator('#project-gallery-grid a[data-project]').count() === 6, 'Gallery retry failed');
    return 'Loading feedback, cancellation, eight-second timeout, direct links and retries passed.';
  } finally {
    await context.close();
  }
}
