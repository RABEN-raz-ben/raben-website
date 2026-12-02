// Run with playwright-cli run-code --filename=tests/room-tour.browser.js against the local preview.
async preview => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const assert = (condition, reason) => { if (!condition) throw new Error(reason); };
  const browser = preview.context().browser();
  const rooms = ['home', 'showroom', 'projects-room', 'contact-room'];
  const photoNames = ['entry', 'showroom', 'projects', 'contact'];

  async function waitForRoom(page, index) {
    await page.waitForFunction(({room, photo}) => {
      const image = document.querySelector('#tour-photo img');
      const link = document.querySelector('#tour-content');
      return image?.complete && image.naturalWidth > 0 && image.currentSrc.includes('/' + photo + '-studio')
        && link?.hash === '#' + room && !link.hidden && document.querySelector('#tour-room-title').textContent.trim();
    }, {room: rooms[index], photo: photoNames[index]});
  }

  // Check every painted frame, including the moment the second image replaces the first.
  async function startFrameCheck(page) {
    await page.evaluate(() => {
      const frame = document.getElementById('tour-photo');
      const trace = window.roomTourFrames = {count: 0, errors: [], running: true};
      function check() {
        if (!trace.running) return;
        const images = frame.querySelectorAll('img');
        const image = images[0];
        if (images.length !== 1 || !image?.complete || !image.naturalWidth) {
          trace.errors.push('Empty, stacked or undecoded photo');
        } else {
          for (let node = image; node && node.id !== 'office-tour'; node = node.parentElement) {
            const style = getComputedStyle(node);
            if (style.transform !== 'none' || /blur\(/.test(style.filter) || Number(style.opacity) !== 1) {
              trace.errors.push('Transform, blur or partial opacity on ' + node.tagName);
              break;
            }
          }
          if (image.getBoundingClientRect().width <= 0) trace.errors.push('Active image collapsed');
          if (getComputedStyle(frame).backgroundImage.includes('url(')) trace.errors.push('Second photo in frame background');
        }
        trace.count++;
        requestAnimationFrame(check);
      }
      check();
    });
  }

  const desktop = await browser.newContext({viewport:{width:1280,height:850}, reducedMotion:'no-preference'});
  try {
    const page = await desktop.newPage();
    await page.bringToFront();
    const forbiddenRequests = [];
    page.on('request', request => {
      if (/(?:\/three(?:[-.][^/]*)?\.js|\/photographic-studio\.js)(?:[?#]|$)/i.test(request.url())) {
        forbiddenRequests.push(request.url());
      }
    });
    await page.route('https://static.cloudflareinsights.com/**', route => route.abort());
    // Install gates before navigation: the inline room pictures may request the same files.
    const release = {};
    for (const photo of ['showroom', 'projects']) {
      const gate = new Promise(resolve => { release[photo] = resolve; });
      await page.route('**/assets/office/' + photo + '-studio.webp*', async route => {
        await gate;
        await route.continue();
      });
    }
    await page.goto(base.href, {waitUntil:'domcontentloaded'});
    const open = page.locator('#tour-toggle');
    const next = page.locator('#tour-next');
    const previous = page.locator('#tour-prev');
    await open.click();
    await waitForRoom(page, 0);
    assert(await previous.isDisabled(), 'Previous was enabled in the first room');
    assert(!await page.locator('#office-tour canvas, .look-dial, #look-left, #look-right, #scene-surface canvas, #tour-toggle use[href="#look"]').count(), 'Camera or eye control remains');
    await startFrameCheck(page);
    const image = page.locator('#tour-photo img');
    const entrySource = await image.evaluate(element => element.currentSrc);
    const box = await image.boundingBox();
    await page.mouse.move(box.x + box.width * .3, box.y + box.height * .5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .7, box.y + box.height * .5, {steps:6});
    await page.mouse.up();
    assert(await image.evaluate(element => element.currentSrc) === entrySource, 'Dragging changed the room photo');

    await next.click();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert(await image.evaluate(element => element.currentSrc) === entrySource, 'Delayed second photo replaced the entry too soon');
    assert(await page.locator('#tour-content').getAttribute('href') === '#home', 'Room link changed before the photo');
    release.showroom();
    await waitForRoom(page, 1);

    // Cancel the pending third photo, then let the genuine response arrive out of order.
    const projectURL = new URL('assets/office/projects-studio.webp', base).href;
    await next.click();
    await previous.click();
    release.projects();
    await page.evaluate(async src => {
      const photo = new Image();
      photo.src = src;
      await photo.decode();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, projectURL);
    await waitForRoom(page, 1);
    await next.click();
    await waitForRoom(page, 2);
    await next.click();
    await waitForRoom(page, 3);
    assert(await next.isDisabled(), 'Next was enabled in the last room');
    await previous.click();
    await waitForRoom(page, 2);
    assert(new URL(page.url()).hash === '', 'Changing photos modified page history');
    const trace = await page.evaluate(() => {
      window.roomTourFrames.running = false;
      return window.roomTourFrames;
    });
    assert(trace.count >= 3 && !trace.errors.length, 'Room frame rendering: ' + JSON.stringify(trace));
    await page.keyboard.press('Escape');
    await page.locator('#office-tour').waitFor({state:'hidden'});
    assert(await open.evaluate(element => document.activeElement === element), 'Escape did not restore trigger focus');
    assert(!forbiddenRequests.length, 'Camera scripts requested: ' + forbiddenRequests.join(', '));
  } finally {
    await desktop.close();
  }

  const mobile = await browser.newContext({viewport:{width:390,height:844}, reducedMotion:'reduce'});
  try {
    const page = await mobile.newPage();
    await page.route('https://static.cloudflareinsights.com/**', route => route.abort());
    await page.goto(base.href);
    await page.locator('#tour-toggle').click();
    await waitForRoom(page, 0);
    await page.locator('#tour-next').click();
    await waitForRoom(page, 1);
    assert(await page.locator('#tour-photo img').evaluate(img => /-mobile\.webp$/.test(new URL(img.currentSrc).pathname)), 'Compact showroom photo missing');
    await page.locator('#tour-content').click();
    await page.locator('#office-tour').waitFor({state:'hidden'});
    await page.waitForURL(new URL('#showroom', base).href);
    assert(await page.locator('#showroom').evaluate(node => {
      const rect = node.getBoundingClientRect();
      return rect.top < innerHeight && rect.bottom > 0;
    }), 'Room link did not navigate to the showroom');
    await page.locator('#help-open').click();
    await page.locator('#help-tour').click();
    await waitForRoom(page, 1);
    await page.keyboard.press('Escape');
    await page.locator('#office-tour').waitFor({state:'hidden'});
    assert(await page.locator('#help-tour').evaluate(button => document.activeElement === button), 'Escape bypassed the help opener');
    return 'Four decoded photos, unmixed frames, delayed/canceled swaps, direct room navigation, reduced motion and keyboard focus passed.';
  } finally {
    await mobile.close();
  }
}
