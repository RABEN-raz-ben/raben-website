// Run against the local static site with Playwright CLI.
async preview => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const context = await preview.context().browser().newContext({
    viewport:{width:390,height:844}, reducedMotion:'reduce'
  });
  const assert = (condition, reason) => { if (!condition) throw new Error(reason); };
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const campaign = new URL('?utm_source=chatgpt&utm_medium=paid&utm_campaign=raben_first_launch', base);
    await page.goto(campaign.href);
    await page.evaluate(() => document.fonts.ready);
    assert(await page.locator('html[lang="he"][dir="rtl"]').count() === 1, 'The document must use Hebrew and RTL');
    assert(await page.getByRole('heading', {level:1}).count() === 1, 'Homepage must have a single H1');
    assert((await page.locator('#home').innerText()).includes('בניית אתרים לעסקים'), 'Website service is missing from the first screen');
    const analytics = page.locator('script[src^="https://static.cloudflareinsights.com/beacon.min.js"]');
    assert(await analytics.count() === 1, 'The homepage must include exactly one Cloudflare beacon');
    assert(!await page.evaluate(() => performance.getEntriesByType('resource').some(e => /three-160|photographic-studio/.test(e.name))), '3D loaded before opting in');
    assert(await page.locator('iframe').count() === 0, 'A demo iframe loaded before opting in');
    const viewports = [
      [320, 568], [390, 844], [472, 904], [600, 960], [680, 900], [681, 900],
      [768, 1024], [844, 390], [1024, 768], [1440, 900], [1920, 1080], [2560, 1440]
    ];
    for (const [width, height] of viewports) {
      await page.setViewportSize({width, height});
      if (width <= 390) {
        await page.evaluate(() => window.scrollTo(0, 0));
        const quoteBeforeImage = await page.evaluate(() => {
          const action = document.getElementById('home-contact').getBoundingClientRect();
          const artwork = document.querySelector('.hero-work').getBoundingClientRect();
          return action.top >= 0 && action.bottom < Math.min(artwork.top, innerHeight);
        });
        assert(quoteBeforeImage, 'Mobile quote action must appear before the hero image at ' + width);
      }
      const layout = await page.evaluate(() => {
        const sections = [...document.querySelectorAll('main > section')];
        const boxes = sections.map(section => section.getBoundingClientRect());
        const withinSection = sections.every((section, i) => {
          const heading = section.querySelector('h1, h2').getBoundingClientRect();
          return heading.width > 0 && heading.height > 0 &&
            heading.left >= 0 && heading.right <= innerWidth + 1 &&
            heading.top >= boxes[i].top && heading.bottom <= boxes[i].bottom;
        });
        const inOrder = boxes.every((box, i) => i === 0 || box.top >= boxes[i - 1].bottom - 1);
        const logo = document.querySelector('.studio-logo').getBoundingClientRect();
        const quote = document.querySelector('.header-quote').getBoundingClientRect();
        const heroCaption = document.querySelector('.hero-work figcaption').getBoundingClientRect();
        return {withinSection, inOrder, separatedHeader: quote.right <= logo.left, captionWidth: heroCaption.width};
      });
      assert(layout.withinSection && layout.inOrder, 'Main sections overlap or clip their headings at ' + width);
      assert(layout.separatedHeader, 'Header logo and quote action overlap at ' + width);
      assert(await page.locator('main > section').last().getAttribute('id') === 'contact-room',
        'The quote form must be the final section of the homepage');
      assert(await page.locator('#projects-room details#showroom:not([open])').count() === 1,
        'Optional demos must start collapsed within the portfolio');
      if (width >= 681 && width <= 740) {
        assert(layout.captionWidth >= 100, 'Hero caption is cramped at ' + width);
      }
      const footer = page.getByRole('contentinfo');
      await footer.scrollIntoViewIfNeeded();
      const reachable = await footer.locator('a').evaluateAll(links => links.length >= 3 && links.every(link => {
        const r = link.getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('a') === link;
      }));
      assert(reachable, 'Footer links overlapped at ' + width);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Page overflows at ' + width);
    }

    await page.setViewportSize({width:320,height:844});
    await page.evaluate(() => window.scrollTo(0, 0));
    const largeText = await page.addStyleTag({content:'html { font-size: 200%; }'});
    assert(await page.evaluate(() => {
      const logo = document.querySelector('.studio-logo').getBoundingClientRect();
      const quote = document.querySelector('.header-quote').getBoundingClientRect();
      return quote.right <= logo.left && document.documentElement.scrollWidth <= innerWidth;
    }), 'The header actions overlap or overflow at 320px with 200% text size');
    await page.setViewportSize({width:320,height:430});
    await page.locator('#contact-email').click();
    assert(await page.locator('#contact-email').evaluate(field => {
      const rect = field.getBoundingClientRect();
      return document.activeElement === field && rect.top >= 0 && rect.bottom <= innerHeight &&
        document.elementFromPoint(rect.left + 10, rect.top + 10) === field;
    }), 'The focused contact field is obstructed in a short mobile viewport');
    await largeText.evaluate(style => style.remove());

    await page.setViewportSize({width:390,height:844});
    await page.goto(campaign.href);
    const headerQuote = page.locator('.header-quote');
    await headerQuote.click();
    await page.mouse.move(0, 0);
    await page.waitForFunction(() => document.querySelector('.header-quote').hasAttribute('aria-current'));
    assert(await headerQuote.evaluate(e => getComputedStyle(e).textDecorationLine === 'none'),
      'The current section must not leave the quote link underlined after a click');
    assert(await page.locator('#contact-room').evaluate(e => getComputedStyle(e).outlineStyle === 'none'),
      'Clicking the quote link must not draw a frame around the contact section');
    await page.goto(campaign.href);
    // WebKit's default macOS keyboard navigation uses Option+Tab to include links.
    const tabToLink = context.browser().browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press(tabToLink);
    const skip = page.getByRole('link', {name:'דילוג לתוכן הראשי'});
    assert(await skip.evaluate(e => e === document.activeElement), 'The skip link must be first in keyboard navigation');
    await page.keyboard.press('Enter');
    assert(await page.locator('#home').evaluate(e => e === document.activeElement), 'Skip to content did not focus the hero');
    const quoteLinks = page.getByRole('link', {name:'בקשת הצעת מחיר', exact:true});
    assert(await quoteLinks.count() >= 2, 'Missing a quote action in the header or hero');
    for (const quote of await quoteLinks.all()) {
      await page.keyboard.press('Tab');
      await quote.focus();
      assert(await quote.evaluate(e => e.matches(':focus-visible') && getComputedStyle(e).outlineWidth === '3px'), 'Keyboard quote action has no focus-visible state');
      await quote.press('Enter');
      assert(new URL(page.url()).hash === '#contact-room', 'A quote action did not reach the contact anchor');
      assert(new URL(page.url()).search === campaign.search, 'A quote action lost campaign attribution');
      await page.waitForFunction(() => {
        const heading = document.querySelector('#contact-title').getBoundingClientRect();
        const header = document.querySelector('.studio-bar').getBoundingClientRect();
        return heading.top >= header.bottom - 1 && heading.top < innerHeight;
      }, null, {timeout:4000});
      await page.keyboard.press('Tab');
      assert(await page.locator('#contact-name').evaluate(e => e === document.activeElement),
        'The form name field must be next after keyboard activation of a quote link');
      await page.locator('a.studio-logo').click();
    }

    const moreProjects = page.locator('.projects-more');
    await moreProjects.locator('summary').click();
    const myshift = moreProjects.locator('[data-project="myshift"]');
    await myshift.click();
    await page.locator('#project-view').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#project-view').waitFor({state:'hidden'});
    assert(await myshift.evaluate(e => e === document.activeElement && getComputedStyle(e).outlineStyle === 'none'),
      'Closing MyShift must return focus without drawing a frame around the row');
    await page.keyboard.press('ArrowDown');
    assert(await myshift.locator('small').evaluate(e => getComputedStyle(e).textDecorationLine === 'underline'),
      'The project action must provide a visible keyboard focus cue');
    const featured = page.locator('.portfolio-grid .portfolio-card');
    assert((await featured.locator('h3').allTextContents()).join('|') === 'עץ ומלואו|BookEasy',
      'BookEasy must feature after Etz Umlo');
    const bookeasy = featured.nth(1);
    assert(await bookeasy.locator('img').count() === 2, 'BookEasy needs two real demo screens');
    assert((await bookeasy.innerText()).includes('קל יותר להפוך התעניינות לתור'), 'The card should explain the business benefit');
    assert(await bookeasy.locator('a[data-project="bookeasy"]').getAttribute('href') === '/bookeasy/',
      'BookEasy must link to the product page');
    const shuon = moreProjects.locator('a[data-project="shuon"]');
    assert(await page.locator('a[data-gallery-source][data-project="shuon"]').count() === 1,
      'Keep one Shuon entry in additional projects');
    await shuon.click();
    await page.locator('#project-case').waitFor();
    assert((await page.locator('#project-name').innerText()) === 'שועון', 'The wrong project opened');
    const caseLink = page.locator('#project-case-open');
    const mainAction = page.locator('#home-contact');
    const backgroundColor = e => getComputedStyle(e).backgroundColor;
    assert(await caseLink.evaluate(backgroundColor) === await mainAction.evaluate(backgroundColor),
      'The case study action must use the same primary button color as the homepage');
    const screens = page.locator('#project-case-picker button');
    await screens.last().click();
    assert(await screens.last().getAttribute('aria-pressed') === 'true', 'Selecting a project screen must show it as active');
    await page.keyboard.press('Escape');
    assert(await shuon.evaluate(e => e === document.activeElement), 'Closing Shuon must restore focus to the row');

    await page.goto(new URL('#showroom', base).href);
    const showroom = page.locator('details#showroom');
    assert(await showroom.evaluate(element => element.open), 'The old showroom link must reveal the demos');
    for (const demo of ['web', 'app', 'tool']) {
      const button = showroom.locator('[data-open-demo="' + demo + '"]');
      await button.click();
      assert(await page.locator('#panel-' + demo).isVisible(), 'Wrong demo opened for ' + demo);
      await page.keyboard.press('Escape');
      assert(await button.evaluate(element => element === document.activeElement), 'Demo focus was not restored');
    }

    await page.goto(new URL('#contact-room', base).href);
    await page.locator('#contact-message').fill('טיוטה קיימת');
    // Manual scroll leaves #contact-room in the address bar. A CTA to the same hash must also work.
    const demo = page.locator('#showroom [data-open-demo=web]');
    await demo.click();
    await page.keyboard.press('Escape');
    await page.locator('#display-dialog').waitFor({state:'hidden'});
    assert(await demo.evaluate(e => e === document.activeElement), 'Ceramics dialog did not return focus');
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

    await page.locator('#home a[href="#projects-room"]').click();
    await page.locator('.projects-more summary').click();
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
    assert(new URL(page.url()).hash === '#contact-room' && await page.locator('#studio-contact').isVisible(),
      'Project inquiry did not return to the quote form');
    assert(await analytics.count() === 1, 'Interaction unexpectedly added a second Cloudflare beacon');
    assert(errors.length === 0, errors.join('\n'));
    return 'Campaign quote CTAs, keyboard and focus, twelve viewports, 200% text, one analytics tag, ceramics and six projects with nested dialog checks passed.';
  } finally {
    await context.close();
  }
}
