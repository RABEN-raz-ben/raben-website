// Run against the local static preview with playwright-cli run-code --filename=tests/image-clarity.browser.js.
async preview => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const problems = [];
  let checked = 0;

  // Runs in the page. CSS pixels and img.naturalWidth can both be density-corrected.
  async function checkPreview(element) {
    const style = getComputedStyle(element);
    for (let node = element; node; node = node.parentElement) {
      if (/blur\((?!0(?:px)?\))/.test(getComputedStyle(node).filter)) return 'blur filter on ' + node.tagName;
    }
    const isImage = element instanceof HTMLImageElement;
    if (isImage) {
      // Scrolling into view can start a lazy request after the next frame.
      await new Promise(requestAnimationFrame);
      if (!element.complete || !element.currentSrc) {
        await new Promise(resolve => {
          const timeout = setTimeout(settled, 5000);
          function settled() {
            clearTimeout(timeout);
            element.removeEventListener('load', settled);
            element.removeEventListener('error', settled);
            resolve();
          }
          element.addEventListener('load', settled);
          element.addEventListener('error', settled);
        });
      }
      if (!element.naturalWidth) return 'image did not load ' + (element.currentSrc || element.src);
    }
    let src = isImage ? element.currentSrc : style.backgroundImage.match(/^url\("(.*)"\)$/)?.[1];
    if (!isImage && style.backgroundImage.startsWith('image-set(')) {
      const choices = Array.from(style.backgroundImage.matchAll(/url\("([^"]+)"\) ([\d.]+)dppx/g));
      choices.sort((a, b) => Number(a[2]) - Number(b[2]));
      src = (choices.find(choice => Number(choice[2]) >= devicePixelRatio) || choices.at(-1))?.[1];
      if (!src || !performance.getEntriesByName(src).length) return 'responsive background did not load ' + src;
    }
    if (!src) {
      const live = element.querySelector('img, svg path, svg rect') || element.innerText.trim();
      return live ? '' : 'empty preview or unsupported background ' + style.backgroundImage;
    }
    const response = await fetch(src);
    if (!response.ok) return 'failed to fetch ' + src;
    const blob = await response.blob();
    if (blob.type === 'image/svg+xml') return ''; // Vector paths and text scale with the viewport.
    const bitmap = await createImageBitmap(blob);
    const {width, height} = bitmap;
    bitmap.close();
    const box = element.getBoundingClientRect();
    const px = name => parseFloat(style[name]) || 0;
    let w = box.width - px('borderLeftWidth') - px('borderRightWidth');
    let h = box.height - px('borderTopWidth') - px('borderBottomWidth');
    if (isImage) {
      w -= px('paddingLeft') + px('paddingRight');
      h -= px('paddingTop') + px('paddingBottom');
    }
    const fit = isImage ? style.objectFit : style.backgroundSize;
    const sx = w / width, sy = h / height;
    let scale;
    if (fit === 'contain') scale = Math.min(sx, sy);
    else if (fit === 'cover' || fit === 'fill') scale = Math.max(sx, sy);
    else if (/^min\(100%, [\d.]+px\) auto$/.test(fit)) scale = Math.min(w, parseFloat(fit.split(',')[1])) / width;
    else if (/^[\d.]+% auto$/.test(fit)) scale = sx * parseFloat(fit) / 100;
    else return 'unsupported fit ' + fit;
    const needed = scale * devicePixelRatio;
    // Allow one physical pixel of layout/rounding error on the limiting source axis.
    if (needed > 1 + 1 / Math.min(width, height)) {
      return new URL(src).pathname + ' (' + width + '×' + height + ', ' + fit +
        ', ' + Math.round(w) + '×' + Math.round(h) + ' CSS px, ' + needed.toFixed(2) + '× pixel enlargement)';
    }
    return '';
  }

  for (const [width, height, dpr] of [[1440, 900, 2], [390, 844, 3]]) {
    const context = await preview.context().browser().newContext({
      viewport: {width, height}, deviceScaleFactor: dpr, reducedMotion: 'reduce'
    });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
      const page = await context.newPage();
      async function check(selector) {
        const previews = page.locator(selector).filter({visible: true});
        if (!await previews.count()) throw new Error(page.url() + ' has no ' + selector);
        for (const item of await previews.all()) {
          await item.scrollIntoViewIfNeeded();
          const failure = await item.evaluate(checkPreview);
          if (failure) problems.push(width + ' @' + dpr + ' ' + new URL(page.url()).pathname + ' ' + failure);
          checked++;
        }
      }
      await page.goto(base.href);
      const heroText = await page.locator('#home-title').innerText();
      if (!/בניית אתרים\s+לעסקים/.test(heroText)) throw new Error('The service name must be live text');
      await check('.hero-screen img');
      await check('.portfolio-preview img');
      await page.locator('#showroom summary').click();
      await page.locator('#showroom [data-open-demo="web"]').click();
      await check('#ceramic-photo');
      const cup = await page.locator('#ceramic-photo').evaluate(img => img.currentSrc);
      await page.locator('[data-ceramic="vase"]').click();
      await check('#ceramic-photo');
      if (await page.locator('#ceramic-photo').evaluate(img => img.currentSrc) === cup) throw new Error('Vase still shows the cup');
      await page.locator('#display-close').click();
      const cases = await page.locator('a[data-gallery-source]').evaluateAll(links => links.map(link => link.dataset.project));
      if (!cases.length) throw new Error('No portfolio cases found');
      await page.locator('.projects-more summary').click();
      await check('.work-thumb');
      await page.locator('#project-gallery-open').click();
      await page.locator('.project-gallery-image img').first().waitFor();
      await check('.project-gallery-image img');
      await page.locator('#project-gallery-close').click();
      // BookEasy opens its product page directly; the remaining projects open dialogs.
      for (const id of cases.filter(id => id !== 'bookeasy')) {
        await page.locator('a[data-gallery-source][data-project="' + id + '"]').click();
        await page.locator('#project-load').waitFor({state: 'hidden'});
        if (['etz-umlo', 'shuon', 'sayback'].includes(id)) {
          await page.locator('#project-case').waitFor();
          const tabs = page.locator('#project-case-picker button');
          if (await tabs.count() < 2) throw new Error('Missing case study screens');
          const sources = new Set();
          for (const tab of await tabs.all()) {
            await tab.click();
            await check('#project-case img');
            sources.add(await page.locator('#project-case-image').evaluate(img => img.currentSrc));
          }
          if (sources.size !== await tabs.count()) throw new Error('Case study tabs repeat the same screenshot');
        } else {
          await page.locator('[data-view="about"]').click();
          await check('#project-image');
        }
        await page.locator('#project-close').click();
      }
      for (const id of cases) {
        const response = await page.goto(new URL('assets/projects/' + id + '/index.html', base).href);
        if (!response.ok() || !await page.getByRole('heading', {level: 1}).isVisible()) throw new Error('Missing case page ' + id);
        await check('main figure img');
      }
    } finally {
      await context.close();
    }
  }
  if (problems.length) throw new Error(problems.join('\n'));
  return 'Checked ' + checked + ' product previews at desktop 2× and mobile 3×.';
}
