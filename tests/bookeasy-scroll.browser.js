// Sample every frame, including the first frames before IntersectionObserver fires.
async preview => {
  const assert = require('node:assert/strict');
  const {origin, hostname} = new URL(preview.url());
  if (!['localhost', '127.0.0.1'].includes(hostname)) throw Error('Local preview required');

  const routes = [
    ['/bookeasy/', '.sample, .plans .row, .plan, .agenda, .process li, .answers details'],
    ['/bookeasy/join/', '.join-business, .surface-preview, .join-contact'],
    ['/b/premium/gallery/', '[class*="premium_tiles__"] > button, [class*="premium_titleRow__"]'],
    ['/b/plus/', '[class*="landing_services__"] article, [class*="shop_showcase__"] > button'],
    ['/b/basic/', '.week-nav, [data-day], form label, form > div:first-child, [data-review]']
  ];
  for (const width of [390, 1440]) {
    const touch = width === 390;
    const page = await preview.context().browser().newPage({
      viewport: {width, height: touch ? 844 : 900}, isMobile: touch, hasTouch: touch,
      locale: 'he-IL', reducedMotion: 'no-preference'
    });
    try {
      await page.route('**/*', r => r.request().url().startsWith(origin + '/') &&
        r.request().method() === 'GET' ? r.continue() : r.abort());
      await page.addInitScript(routes => {
        const selector = routes.find(([path]) => path === location.pathname)?.[1];
        if (!selector) return;
        const previous = new WeakMap();
        const entered = new WeakSet();
        window.framesTested = 0;
        window.dips = [];
        window.rises = 0;
        document.addEventListener('animationstart', event => {
          if (event.animationName !== 'be-rise' || !event.target.matches(selector)) return;
          if (entered.has(event.target)) window.dips.push('replayed entrance');
          entered.add(event.target);
          window.rises++;
        });
        function sample() {
          for (const node of document.querySelectorAll(selector)) {
            const rect = node.getBoundingClientRect();
            const visible = rect.top < innerHeight && rect.bottom > 0 && rect.width > 0;
            const opacity = Number(getComputedStyle(node).opacity);
            const last = previous.get(node);
            if (visible && last?.visible && opacity < last.opacity - .03) {
              window.dips.push([node.tagName, node.className, last.opacity, opacity]);
            }
            previous.set(node, {visible, opacity});
            if (visible) window.framesTested++;
          }
          requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }, routes);

      for (const [path, selector] of routes) {
        await page.goto(origin + path);
        await page.locator(selector).first().waitFor({timeout: 4500});
        await page.evaluate(() => document.fonts.ready);
        if (path === '/b/basic/') {
          const choose = async locator => {
            if (touch) await locator.tap();
            else await locator.click();
            await page.waitForTimeout(1300);
          };
          await page.evaluate(() => scrollBy({top:280, behavior:'instant'}));
          await choose(page.locator('[data-service] button').first());
          await choose(page.locator('[data-staff] button').last());
          await choose(page.locator('[data-slot]:enabled').last());
          await page.locator('input[type=tel]').press('Enter');
        } else {
          // Slow entry, a quick swipe, then revisit the same elements in reverse.
          await page.evaluate(async () => {
            const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
            const bottom = document.documentElement.scrollHeight - innerHeight;
            for (let y = 0; y <= bottom; y += y < 600 ? 60 : 190) {
              scrollTo({top:y, behavior:'instant'});
              await frame();
              await frame();
            }
            scrollTo({top:bottom, behavior:'instant'});
            await frame();
            await frame();
            scrollTo({top:0, behavior:'instant'});
          });
        }
        await page.waitForTimeout(1300);
        const [samples, dips, rises] = await page.evaluate(() => [framesTested, dips, rises]);
        assert.ok(samples > 0, path + ' no visible samples');
        assert.deepEqual(dips, [], width + ' ' + path + ' content dimmed while visible');
        if (path === '/bookeasy/' || path.includes('gallery')) assert.ok(rises > 0, path + ' missing motion');
        await page.emulateMedia({reducedMotion:'reduce'});
        assert.equal(await page.locator('[data-be-pending]').count(), 0);
        await page.emulateMedia({reducedMotion:'no-preference'});
      }
    } finally {
      await page.close();
    }
  }
  return 'Scroll, reverse scroll and guided steps kept visible content stable on desktop and touch';
}
