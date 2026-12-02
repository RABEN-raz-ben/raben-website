// Run against the local static preview with playwright-cli run-code --filename=tests/orientation.browser.js.
async preview => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const context = await preview.context().browser().newContext({viewport:{width:390,height:844}});
  try {
    // Keep this a local-only check, including when analytics is enabled.
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const officeRequests = [];
    page.on('request', request => { if (/\/assets\/office\//.test(request.url())) officeRequests.push(request.url()); });
    await page.goto(base.href);
    const projects = await page.locator('.project-list a[data-project]').evaluateAll(links => links.map(link => link.dataset.project));
    assert(projects.length > 0, 'No project destinations on the homepage');
    assert((await page.locator('#home').innerText()).includes('רז ובן') &&
      (await page.locator('#contact-room').innerText()).includes('רז ובן'), 'The team is missing from the introduction or contact section');
    assert(await page.locator('#home a[href="#contact-room"]').isVisible(), 'Homepage contact action is missing');

    const footer = page.getByRole('contentinfo');
    assert(await footer.getByRole('link', {name: /RABEN/}).getAttribute('href') === '#home', 'Footer brand must identify the studio');
    assert(!/BookEasy/i.test(await footer.innerText()), 'The studio footer advertises a portfolio product');

    async function current(hash) {
      await page.waitForFunction(target => location.hash === target &&
        document.querySelector('.studio-nav a[aria-current="location"]')?.hash === target, hash, {timeout:4000});
    }
    for (const width of [390, 1440]) {
      await page.setViewportSize({width,height:844});
      await page.goto(base.href);
      await page.locator('#home a[href="#projects-room"]').click();
      await current('#projects-room');
      await page.locator('.studio-nav a[href="#contact-room"]').click();
      await current('#contact-room');
      assert(await page.locator('#studio-contact').isVisible(), 'Contact navigation did not reach the form');
      await page.locator('.contact-process summary').click();
      assert(await page.locator('.contact-process[open] p').isVisible(), 'The first conversation disclosure did not open');
      await page.locator('.contact-process summary').click();
      assert(await page.locator('#contact-room a[href="https://www.instagram.com/raben10studio/"]:visible').count() > 0,
        'No direct Instagram contact path');
      assert(await page.locator('#contact-email').evaluate(field => getComputedStyle(field).direction === 'ltr'),
        'Email input needs left-to-right entry');
      await page.goBack();
      await current('#projects-room');
    }
    await page.locator('.project-list a[data-project="bookeasy"]').click();
    assert(new URL(page.url()).pathname === '/bookeasy/', 'BookEasy did not open its product page');
    await page.locator('main a[href="/bookeasy/join/"]').first().click();
    assert(await page.locator('#business-name').isVisible(), 'BookEasy join link did not open its business preview');

    const publicPages = ['/', '/bookeasy/', '/bookeasy/join/', '/privacy/', '/accessibility/',
      ...projects.map(id => '/assets/projects/' + id + '/index.html')];
    for (const path of publicPages) {
      const response = await page.goto(new URL(path, base).href);
      assert(response?.ok(), 'Missing public page ' + path);
      const checks = await page.evaluate(async () => {
        const content = [document.title, document.body.innerText];
        const attrs = ['alt', 'aria-label', 'title', 'placeholder'];
        for (const node of document.querySelectorAll('[alt],[aria-label],[title],[placeholder]')) {
          for (const attr of attrs) content.push(node.getAttribute(attr) || '');
        }
        for (const meta of document.querySelectorAll('meta[name="description"],meta[property^="og:"]')) content.push(meta.content);
        await document.fonts.ready;
        const heading = document.querySelector('h1');
        return {
          rtl: document.documentElement.lang === 'he' && document.documentElement.dir === 'rtl',
          font: heading && getComputedStyle(heading).fontFamily.includes('Assistant') &&
            [...document.fonts].some(face => face.family.includes('Assistant') && face.status === 'loaded'),
          brand: !/ראבן|רייבן/.test(content.join(' ')),
          photos: !document.querySelector('img[src*="/office/"],source[srcset*="/office/"],meta[content*="/assets/office/"]'),
          tour: !document.querySelector('#office-tour,#tour-toggle,#help-open,.look-dial,#scene-surface,#look,use[href="#look"]') &&
            !/סיור במשרד|סיור וירטואלי/.test(content.join(' '))
        };
      });
      for (const [check, passed] of Object.entries(checks)) assert(passed, path + ' failed ' + check);
    }
    assert(!officeRequests.length, 'Office photography still requested: ' + officeRequests.join(', '));
    return 'Passed mobile and desktop navigation, Back, contact and product destinations, and ' +
      publicPages.length + ' public RTL pages with local Assistant and RABEN branding.';
  } finally {
    await context.close();
  }
}
