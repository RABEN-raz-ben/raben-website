// Exercise a slow catalog, cancellation, direct links and recovery without an external service.
async preview => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const context = await preview.context().browser().newContext({reducedMotion:'reduce'});
  const assert = (condition, reason) => { if (!condition) throw new Error(reason); };
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const catalog = '**/assets/projects/catalog.json';
    await page.goto(new URL('#projects-room', base).href);
    const more = page.locator('.projects-more');
    const galleryOpen = page.locator('#project-gallery-open');
    const project = page.locator('.project-list [data-project="gearguard"]');
    await more.locator('summary').click();
    let release, observe;
    const held = new Promise(resolve => { release = resolve; });
    const requested = new Promise(resolve => { observe = resolve; });
    await page.route(catalog, async route => { observe(); await held; await route.abort(); });
    await project.click();
    await requested;
    assert(await page.locator('#project-load').isVisible(), 'Slow project opened without feedback');
    await page.locator('#project-close').click();
    assert(await project.evaluate(link => link === document.activeElement), 'Closed project lost trigger focus');
    await page.locator('.header-quote[href="#contact-room"]').click();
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
    await more.locator('summary').click();
    await page.route(catalog, route => route.fulfill({status:503,body:'Temporary error'}));
    await galleryOpen.click();
    await page.locator('#project-gallery-retry').waitFor();
    assert(await page.locator('#project-gallery-grid a').count() === 6, 'Unavailable catalog hid the direct links');
    const directPlant = page.locator('#project-gallery-grid a[href^="https://etz-umlo-online"]');
    assert(await directPlant.getAttribute('target') === '_blank' &&
      (await directPlant.getAttribute('rel')).includes('noopener') &&
      (await directPlant.innerText()).includes('בלשונית חדשה'), 'External fallback is unlabeled or unsafe');
    await page.unroute(catalog);
    await page.locator('#project-gallery-retry').click();
    await page.locator('#project-gallery-grid a[data-project]').first().waitFor();
    assert(await page.locator('#project-gallery-grid a[data-project]').count() === 6, 'Gallery retry failed');
    const boardPlant = page.locator('#project-gallery-grid [data-project="etz-umlo"]');
    await boardPlant.click();
    await page.locator('#project-case').waitFor();
    await page.keyboard.press('Escape');
    assert(await boardPlant.evaluate(link => link === document.activeElement), 'Escape did not restore nested trigger focus');
    await page.keyboard.press('Escape');
    assert(await galleryOpen.evaluate(button => button === document.activeElement), 'Escape did not restore gallery trigger focus');

    await page.setViewportSize({width:320,height:660});
    await page.locator('#showroom summary').click();
    const ceramic = page.locator('#showroom [data-open-demo="web"]');
    await ceramic.click();
    assert(await page.locator('#panel-web').isVisible(), 'Ceramics example did not open');
    await page.keyboard.press('Escape');
    assert(await ceramic.evaluate(button => button === document.activeElement), 'Escape did not restore ceramics trigger focus');
    await ceramic.click();
    await page.locator('#showroom-inquiry').click();
    assert(new URL(page.url()).hash === '#contact-room' && !await page.locator('dialog[open]').count(),
      'Ceramics inquiry did not close the example and reach contact');
    assert((await page.locator('#inquiry-topic').inputValue()).includes('קטלוג'), 'Ceramics inquiry lost its topic');

    await galleryOpen.click();
    await boardPlant.click();
    await page.locator('#project-case').waitFor();
    const external = page.locator('#project-case-open');
    assert(await external.getAttribute('target') === '_blank' &&
      (await external.getAttribute('rel')).includes('noopener') &&
      (await external.innerText()).includes('בכרטיסייה חדשה'), 'Live project link is unlabeled or unsafe');
    await page.locator('#project-inquiry').click();
    assert(new URL(page.url()).hash === '#contact-room' && !await page.locator('dialog[open]').count(),
      'Project inquiry did not close both dialogs and reach contact');
    assert((await page.locator('#inquiry-topic').inputValue()).includes('עץ ומלואו'), 'Project inquiry lost its topic');
    return 'Loading, cancellation, timeout, retries, direct links, focus restoration and nested contact actions passed.';
  } finally {
    await context.close();
  }
}
