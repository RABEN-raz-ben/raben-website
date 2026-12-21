// Run against the local static preview with playwright-cli run-code --filename=tests/orientation.browser.js.
async preview => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const context = await preview.context().browser().newContext({viewport:{width:390,height:844}, reducedMotion:'reduce'});
  try {
    // Keep this a local-only check, including when analytics is enabled.
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const officeRequests = [];
    page.on('request', request => { if (/\/assets\/office\//.test(request.url())) officeRequests.push(request.url()); });
    await page.goto(base.href);
    const brandDomain = 'https://www.raben.co.il/';
    const projects = await page.locator('a[data-gallery-source]').evaluateAll(links => links.map(link => link.dataset.project));
    assert(projects.length === 6, 'The homepage must link to all six projects');
    assert(await page.locator('a[data-gallery-source][href^="https://"]').evaluateAll(links => links.length === 1 && links.every(link => (
      link.target === '_blank' && link.relList.contains('noopener') && link.relList.contains('noreferrer')
    ))), 'The featured external storefront must open safely');
    const metadata = await page.evaluate(async domain => {
      const canonical = document.querySelector('link[rel="canonical"]')?.href;
      const field = property => document.querySelector('meta[property="' + property + '"]')?.content;
      const share = new URL(field('og:image'));
      const image = new Image();
      image.src = share.pathname;
      const [sitemapText, robots] = await Promise.all(['/sitemap.xml','/robots.txt'].map(async path => {
        const response = await fetch(path);
        if (!response.ok) throw new Error('Missing ' + path);
        return response.text();
      }));
      await image.decode();
      const sitemap = new DOMParser().parseFromString(sitemapText, 'application/xml');
      const urls = [...sitemap.querySelectorAll('loc')].map(loc => loc.textContent);
      return {
        canonical: canonical === domain && field('og:url') === domain,
        campaignTitle: document.title.includes('בניית אתרים לעסקים') && field('og:title') === document.title,
        description: document.querySelector('meta[name="description"]')?.content.includes('אתרים לעסקים') &&
          !!field('og:description') && !!field('og:image:alt'),
        share: share.origin === new URL(domain).origin && field('og:image:width') === '1200' &&
          field('og:image:height') === '630' && image.naturalWidth === 1200 && image.naturalHeight === 630,
        sitemap: urls.includes(domain) && urls.includes(new URL('bookeasy/', domain).href) &&
          urls.every(url => url.startsWith(domain)) && robots.includes('Sitemap: ' + domain + 'sitemap.xml')
      };
    }, brandDomain);
    for (const [check, passed] of Object.entries(metadata)) assert(passed, 'Homepage metadata failed ' + check);
    assert((await page.locator('#home').innerText()).includes('רז ובן') &&
      (await page.locator('#contact-room').innerText()).includes('רז ובן'), 'The team is missing from the introduction or contact section');
    assert(await page.locator('#home a[href="#contact-room"]').isVisible(), 'Homepage contact action is missing');

    const footer = page.getByRole('contentinfo');
    assert(await footer.getByRole('link', {name: /RABEN/}).getAttribute('href') === '#home', 'Footer brand must identify the studio');
    assert(!/BookEasy/i.test(await footer.innerText()), 'The studio footer advertises a portfolio product');
    assert(await footer.getByRole('link', {name:'פרטיות'}).getAttribute('href') === '/privacy/', 'Footer privacy link is missing');
    assert(await footer.getByRole('link', {name:'נגישות'}).getAttribute('href') === '/accessibility/', 'Footer accessibility link is missing');

    async function current(hash) {
      await page.waitForFunction(target => location.hash === target &&
        document.querySelector('.studio-bar a[aria-current="location"]')?.hash === target, hash, {timeout:4000});
    }
    for (const width of [390, 1440]) {
      await page.setViewportSize({width,height:844});
      await page.goto(base.href);
      await page.locator('#home a[href="#projects-room"]').click();
      await current('#projects-room');
      await page.locator('.header-quote').click();
      await current('#contact-room');
      assert(await page.locator('#studio-contact').isVisible(), 'Contact navigation did not reach the form');
      const price = page.getByText('איך נקבע המחיר?', {exact:true});
      await price.click();
      assert(await price.locator('..').evaluate(e => e.open && e.innerText.includes('הצעת מחיר')), 'The FAQ did not reveal the price answer');
      await price.click();
      assert(await page.locator('#contact-room a[href="https://www.instagram.com/raben10studio/"]:visible').count() > 0,
        'No direct Instagram contact path');
      assert(await page.locator('#contact-email').evaluate(field => getComputedStyle(field).direction === 'ltr'),
        'Email input needs left-to-right entry');
      await page.goBack();
      // Browsers can restore the position where the visitor clicked the header, above the projects.
      assert(new URL(page.url()).hash === '#projects-room', 'Back did not restore the previous project anchor');
      await page.locator('.studio-nav a[href="#process"]').click();
      await current('#process');
      await page.locator('.studio-nav a[href="#faq"]').click();
      await current('#faq');
    }
    for (const [path, target] of [
      ['/#home', '#home'], ['/#lobby', '#home'], ['/#showroom', '#projects-room'],
      ['/#projects-room', '#projects-room'], ['/#control-room', '#projects-room'], ['/#contact-room', '#contact-room']
    ]) {
      await page.goto(new URL(path, base).href);
      await page.waitForFunction(hash => location.hash === hash && !!document.querySelector(hash), target);
      await page.waitForFunction(hash => {
        const target = document.querySelector(hash).getBoundingClientRect();
        const header = document.querySelector('.studio-bar').getBoundingClientRect();
        return target.top >= header.bottom - 1 && target.top < innerHeight;
      }, target, {timeout:4000});
    }

    await page.goto(new URL('?product=bookeasy#contact-room', base).href);
    assert((await page.locator('#contact-message').inputValue()).includes('בוק איזי'), 'Legacy BookEasy inquiry lost its prefill');
    assert((await page.locator('#contact-room').innerText()).includes('בוק איזי'), 'Legacy BookEasy inquiry is not identified');
    await page.locator('.portfolio-grid a[data-project="bookeasy"]').click();
    assert(new URL(page.url()).pathname === '/bookeasy/', 'BookEasy did not open its product page');
    await page.locator('main a[href="/bookeasy/join/"]').first().click();
    assert(await page.locator('#business-name').isVisible(), 'BookEasy join link did not open its business preview');

    const publicPages = ['/', '/bookeasy/', '/bookeasy/join/', '/privacy/', '/accessibility/', '/projects/',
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
        const font = ['/bookeasy/', '/bookeasy/join/'].includes(location.pathname) ? 'Heebo' : 'Assistant';
        return {
          rtl: document.documentElement.lang === 'he' && document.documentElement.dir === 'rtl',
          font: heading && getComputedStyle(heading).fontFamily.includes(font) &&
            [...document.fonts].some(face => face.family.includes(font) && face.status === 'loaded'),
          brand: /RABEN/.test(content.join(' ')) && !/ראבאן|רייבן/.test(content.join(' ')) &&
            (location.pathname !== '/' || /ראבן/.test(document.querySelector('.about-inner').innerText)),
          photos: !document.querySelector('img[src*="/office/"],source[srcset*="/office/"],meta[content*="/assets/office/"]'),
          analytics: document.querySelectorAll('script[src^="https://static.cloudflareinsights.com/beacon.min.js"]').length === 1,
          tour: !document.querySelector('#office-tour,#tour-toggle,#help-open,.look-dial,#scene-surface,#look,use[href="#look"]') &&
            !/סיור במשרד|סיור וירטואלי/.test(content.join(' '))
        };
      });
      for (const [check, passed] of Object.entries(checks)) assert(passed, path + ' failed ' + check);
    }
    assert(!officeRequests.length, 'Office photography still requested: ' + officeRequests.join(', '));
    return 'Passed desktop/mobile anchors and Back, BookEasy compatibility, homepage metadata and ' +
      publicPages.length + ' public RTL pages with local Assistant and one Cloudflare beacon each.';
  } finally {
    await context.close();
  }
}
