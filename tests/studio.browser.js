// Run against the local static site with Playwright CLI.
async preview => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const context = await preview.context().browser().newContext({viewport:{width:390,height:844}});
  const assert = (condition, reason) => { if (!condition) throw new Error(reason); };
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base.href);
    await page.evaluate(() => document.fonts.ready);
    assert(await page.locator('html').getAttribute('dir') === 'rtl', 'The document must use RTL');
    assert(!await page.evaluate(() => performance.getEntriesByType('resource').some(e => /three-160|photographic-studio/.test(e.name))), '3D loaded before opting in');
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({width, height:844});
      const footer = page.getByRole('contentinfo');
      await footer.scrollIntoViewIfNeeded();
      const reachable = await footer.locator('a').evaluateAll(links => links.length >= 3 && links.every(link => {
        const r = link.getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('a') === link;
      }));
      assert(reachable, 'Footer links overlapped at ' + width);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Page overflows at ' + width);
    }

    await page.setViewportSize({width:390,height:844});
    await page.goto(new URL('#contact-room', base).href);
    await page.locator('#contact-message').fill('טיוטה קיימת');
    // Manual scroll leaves #contact-room in the address bar. A CTA to the same hash must also work.
    const demo = page.locator('[data-open-demo=web]:visible').first();
    await demo.click();
    await page.locator('#tab-web').press('ArrowLeft');
    assert(await page.locator('#tab-app').getAttribute('aria-selected') === 'true', 'RTL tab navigation failed');
    await page.locator('#tab-tool').click();
    await page.locator('[data-batch-units="24"]').click();
    assert(await page.locator('#batch-units').inputValue() === '24', 'Calculator preset failed');
    await page.locator('#showroom-inquiry').click();
    await page.locator('#display-dialog').waitFor({state:'hidden'});
    assert(await page.locator('#inquiry-topic').inputValue(), 'Missing editable demo topic');
    assert(await page.locator('#contact-message').inputValue() === 'טיוטה קיימת', 'Inquiry overwrote message');

    await page.locator('.studio-nav a[href="#projects-room"]').click();
    await page.locator('#project-gallery-open').click();
    const cards = page.locator('#project-gallery-grid a[data-project]');
    await cards.first().waitFor();
    assert(await cards.count() === 6, 'A published project is missing');
    assert((await cards.filter({hasText:'BookEasy'}).innerText()).includes('לפרטים ולהדגמה'), 'BookEasy destination is unclear');
    const gear = page.locator('#project-gallery-grid [data-project=gearguard]');
    await gear.scrollIntoViewIfNeeded();
    const galleryPosition = () => page.locator('#project-gallery-scroll').evaluate(e => e.scrollTop);
    const priorScroll = await galleryPosition();
    await gear.click();
    const frame = page.frameLocator('#project-stage iframe');
    await frame.getByRole('button',{name:'מסך מלא',exact:true}).click();
    const overlay = frame.getByRole('dialog');
    await overlay.waitFor();
    assert(await overlay.evaluate(e => e.contains(e.ownerDocument.activeElement)), 'Nested dialog did not receive focus');
    await page.keyboard.press('Escape');
    await overlay.waitFor({state:'hidden'});
    assert(await page.locator('#project-view').isVisible(), 'Escape closed the outer project');
    await page.keyboard.press('Escape');
    await page.locator('#project-view').waitFor({state:'hidden'});
    assert(await gear.evaluate(e => e === document.activeElement), 'Project card focus was lost');
    assert(Math.abs(await galleryPosition() - priorScroll) < 2, 'Project board scroll was lost');
    await gear.click();
    await page.locator('#project-inquiry').click();
    await page.locator('#project-gallery').waitFor({state:'hidden'});
    assert((await page.locator('#inquiry-topic').inputValue()).includes('GearGuard'), 'Missing project name in contact form');
    assert(await page.locator('#contact-message').inputValue() === 'טיוטה קיימת', 'Second topic erased message');
    assert(errors.length === 0, errors.join('\n'));
    return 'Viewport, footer, RTL keyboard, inquiry, six projects and nested dialog checks passed.';
  } finally {
    await context.close();
  }
}
