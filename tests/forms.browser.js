// Both forms use the real page handlers and a local interception of the provider.
async preview => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const context = await preview.context().browser().newContext({
    reducedMotion: 'reduce', viewport: {width: 390, height: 844}
  });
  const assert = (condition, reason) => { if (!condition) throw new Error(reason); };
  try {
    for (const path of ['/#contact-room', '/bookeasy/join/']) {
      const page = await context.newPage();
      const join = path.includes('join');
      let response = 'delay', received = 0, finish, observe;
      const requestSeen = new Promise(resolve => { observe = resolve; });
      const delayed = new Promise(resolve => { finish = resolve; });
      let content = '';
      await page.route('https://formspree.io/**', async route => {
        received++;
        content = route.request().postData() || '';
        if (response === 'delay') {
          observe();
          await delayed;
        }
        if (response === 'offline') return route.abort('internetdisconnected');
        await route.fulfill({json: {ok: true}});
      });
      await page.goto(new URL(path, base).href);
      const form = page.locator('#studio-contact');
      const submit = form.locator('button[type=submit]');
      const label = await submit.innerText();
      const name = form.locator('#contact-name');
      const message = form.locator(join ? '#business-details' : '#contact-message');
      await name.fill('בדיקה מקומית');
      await form.locator('#contact-email').fill('qa@example.invalid');
      if (join) {
        await form.locator('#business-name').fill('   ');
        await submit.click();
        assert(await form.locator('#business-name').evaluate(e => !e.validity.valid) && !received, 'Blank business name accepted');
        await form.locator('#business-name').fill('סטודיו לבדיקה');
        assert((await page.locator('#preview-business').innerText()).includes('סטודיו לבדיקה'), 'Preview does not reflect the name');
        const previewBottom = await page.locator('.surface-preview').evaluate(e => e.getBoundingClientRect().bottom);
        assert(previewBottom <= (await name.boundingBox()).y, 'Mobile preview appears after the contact fields');
      }
      await message.fill('Original draft');
      const [privacy] = await Promise.all([
        page.waitForEvent('popup'),
        form.locator('.form-privacy a').click()
      ]);
      await privacy.waitForLoadState('domcontentloaded');
      assert(new URL(privacy.url()).pathname === '/privacy/', 'Privacy link did not reach the policy');
      await privacy.close();
      assert(await message.inputValue() === 'Original draft', 'Opening the privacy policy lost the draft');
      await submit.click();
      await requestSeen;
      await form.evaluate(e => e.requestSubmit());
      await message.fill('Edited while sending');
      finish();
      await page.locator('#mail-status[data-state=success]').waitFor();
      assert(received === 1 && content.includes('Original draft') && !content.includes('Edited while sending'), 'Duplicate or mutated submission');
      assert(await message.inputValue() === 'Edited while sending', 'Edits were erased by a late response');
      response = 'offline';
      await submit.click();
      await page.locator('#mail-status[data-state=error]').waitFor();
      assert(await message.inputValue() === 'Edited while sending', 'Offline error discarded the draft');
      assert(await form.locator('a[href*="instagram.com"]').isVisible(), 'Missing recovery channel');
      response = 'success';
      await submit.click();
      await page.locator('#mail-status[data-state=success]').waitFor();
      assert(received === 3 && await message.inputValue() === '' && await submit.innerText() === label, 'Retry or reset failed');
      await page.close();
    }
    return 'Studio and BookEasy passed delayed acceptance, duplicate submit, offline recovery and retry.';
  } finally {
    await context.close();
  }
}
