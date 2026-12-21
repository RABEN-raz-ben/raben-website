// Both forms use the real page handlers and a local interception of the provider.
async (preview, viewport = {width: 390, height: 844}) => {
  const base = new URL('/', preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Open the local preview first');
  const context = await preview.context().browser().newContext({
    reducedMotion: 'reduce', viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600
  });
  const assert = (condition, reason) => { if (!condition) throw new Error(reason); };
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === base.origin
      ? route.continue() : route.abort());
    const campaign = new URLSearchParams({
      utm_source: ' chatgpt ', utm_medium: 'paid', utm_campaign: 'raben_first_launch',
      utm_content: '<example>מודעה</example>', utm_term: 'א'.repeat(135),
      email: 'unused@example.invalid', message: 'not from the visitor', unexpected: 'ignored'
    });
    for (const path of ['/#contact-room', '/bookeasy/join/', '/bookeasy/join/?plan=premium']) {
      const page = await context.newPage();
      const join = path.includes('join');
      let response = 'delay', received = 0, finish, observe;
      const requestSeen = new Promise(resolve => { observe = resolve; });
      const delayed = new Promise(resolve => { finish = resolve; });
      let content = '';
      let timedOutRoute;
      await page.route('https://formspree.io/**', async route => {
        received++;
        content = route.request().postData() || '';
        if (response === 'delay') {
          observe();
          await delayed;
        }
        if (response === 'offline') return route.abort('internetdisconnected');
        if (response === 'unconfirmed') return route.fulfill({json: {ok: false}});
        if (response === 'timeout') {
          timedOutRoute = route;
          return;
        }
        await route.fulfill({json: {ok: true}});
      });
      const url = new URL(path, base);
      if (!join) {
        await page.addInitScript(() => {
          for (const property of ['sessionStorage', 'localStorage']) {
            Object.defineProperty(window, property, {get() { throw new Error('Storage is unavailable'); }});
          }
        });
        url.search = campaign;
        url.hash = '';
      }
      await page.goto(url.href);
      if (!join) {
        await page.locator('#home-contact').click();
        await page.waitForURL(new URL(`/?${campaign}#contact-room`, base).href);
      }
      const form = page.locator('#studio-contact');
      const submit = form.locator('button[type=submit]');
      const label = await submit.innerText();
      const name = form.locator('#contact-name');
      const email = form.locator('#contact-email');
      const message = form.locator(join ? '#business-details' : '#contact-message');
      const expectedAttribution = {
        utm_source: 'chatgpt', utm_medium: 'paid', utm_campaign: 'raben_first_launch',
        utm_content: '<example>מודעה</example>', utm_term: 'א'.repeat(120)
      };
      if (!join) {
        const actual = await form.locator('input[type=hidden][name^="utm_"]').evaluateAll(
          fields => Object.fromEntries(fields.map(field => [field.name, field.value]))
        );
        assert(Object.keys(actual).length === 5 && Object.entries(expectedAttribution).every(([key, value]) => actual[key] === value), 'Campaign fields were not safely limited and populated without storage');
        assert(await email.inputValue() === '' && await message.inputValue() === '', 'URL parameters populated personal form fields');
        assert(!await message.evaluate(e => e.required), 'The website description should be optional');
        await email.fill('not-an-email');
        await name.fill('בדיקה מקומית');
        await submit.click();
        assert(await email.evaluate(e => e.validity.typeMismatch) && !received, 'An invalid email passed validation');
      }
      await email.fill('qa@example.invalid');
      await name.fill('   ');
      if (!join) {
        await submit.click();
        assert(await name.evaluate(e => e.validity.customError) && !received, 'A whitespace-only name passed validation');
      }
      await name.fill('בדיקה מקומית');
      if (join) {
        await form.locator('#business-name').fill('   ');
        await submit.click();
        assert(await form.locator('#business-name').evaluate(e => !e.validity.valid) && !received, 'Blank business name accepted');
        await form.locator('#business-name').fill('סטודיו לבדיקה');
        assert((await page.locator('#preview-business').innerText()).includes('סטודיו לבדיקה'), 'Preview does not reflect the name');
        const previewBottom = await page.locator('.surface-preview').evaluate(e => e.getBoundingClientRect().bottom);
        assert(viewport.width >= 600 || previewBottom <= (await name.boundingBox()).y, 'Mobile preview appears after the contact fields');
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
      await page.locator('#mail-status[data-state=pending]').waitFor();
      assert(await submit.isDisabled(), 'The submit button is enabled while the request is pending');
      await form.evaluate(e => e.requestSubmit());
      if (join) {
        const summary = content.split('name="message"\r\n\r\n')[1]?.split('\r\n--')[0] || '';
        const planName = path.includes('premium') ? 'Premium' : 'Basic';
        const subject = content.split('name="subject"\r\n\r\n')[1]?.split('\r\n')[0] || '';
        assert(subject.includes(planName), 'Missing plan in subject');
        for (const part of [subject, 'סטודיו לבדיקה', 'בדיקה מקומית', 'qa@example.invalid', 'Original draft']) {
          assert(summary.includes(part), 'Missing in email summary: ' + part);
        }
      } else {
        for (const [key, value] of Object.entries(expectedAttribution)) {
          assert(content.includes(`name="${key}"\r\n\r\n${value}\r\n`), `Incorrect campaign value in the request: ${key}`);
        }
        assert(!content.includes('unused@example.invalid') && !content.includes('not from the visitor') && !content.includes('name="unexpected"'), 'Unrelated query data reached the provider');
      }
      await message.fill('Edited while sending');
      finish();
      if (join) {
        await page.locator('#mail-status[data-state=success]').waitFor();
      } else {
        await page.waitForURL(new URL('/thank-you/', base).href);
        await page.goBack();
        await message.waitFor();
      }
      assert(received === 1 && content.includes('Original draft') && !content.includes('Edited while sending'), 'Duplicate or mutated submission');
      assert(await message.inputValue() === 'Edited while sending', 'Edits were erased by a late response');
      response = 'offline';
      await submit.click();
      await page.locator('#mail-status[data-state=error]').waitFor();
      assert(await message.inputValue() === 'Edited while sending', 'Offline error discarded the draft');
      assert(await form.locator('a[href*="instagram.com"]').isVisible(), 'Missing recovery channel');

      if (!join) {
        for (const failure of ['unconfirmed', 'timeout']) {
          response = failure;
          if (failure === 'timeout') await page.clock.install();
          const request = page.waitForRequest('https://formspree.io/**');
          await submit.click();
          await request;
          if (failure === 'timeout') {
            await page.locator('#mail-status[data-state=pending]').waitFor();
            await page.clock.fastForward(15001);
          }
          const error = page.locator('#mail-status[data-state=error]');
          await error.waitFor();
          assert(await message.inputValue() === 'Edited while sending' && await submit.isEnabled(), `Cannot recover after ${failure}`);
          if (failure === 'timeout') assert((await error.innerText()).includes('בזמן'), 'The timeout is not explained');
          if (timedOutRoute) await timedOutRoute.abort().catch(() => {});
        }
        await message.clear();
      }

      response = 'success';
      await submit.click();
      const accepted = page.locator('#mail-status[data-state=success]');
      if (!join) {
        await page.waitForURL(new URL('/thank-you/', base).href);
        assert(received === 5, 'Unexpected number of quote requests');
        await page.close();
        continue;
      }
      await accepted.waitFor();
      assert((await accepted.innerText()).includes('שירות הטפסים קיבל'), 'The success message does not identify provider acceptance');
      assert(received === (join ? 3 : 5) && await message.inputValue() === '' && await submit.innerText() === label, 'Retry or reset failed');
      await page.close();
    }

    const legacy = await context.newPage();
    await legacy.goto(new URL('/?product=bookeasy#contact-room', base).href);
    const oldForm = legacy.locator('#studio-contact');
    assert((await oldForm.locator('#contact-message').inputValue()).includes('בוק איזי'), 'The old BookEasy link did not fill in the message');
    assert((await oldForm.locator('input[name="_subject"]').inputValue()).includes('בוק איזי'), 'The old BookEasy link did not set its subject');
    assert((await legacy.locator('#contact-room .purpose').innerText()).includes('בוק איזי'), 'The old BookEasy link did not contextualize the contact form');
    assert(await oldForm.locator('input[name="utm_source"]').inputValue() === '', 'The legacy link was given a source it did not specify');
    return 'Studio and BookEasy passed mocked provider acceptance, duplicate submit, retained edits, offline recovery and retry. Studio also passed validation, unconfirmed response, timeout, UTM and legacy BookEasy referral.';
  } finally {
    await context.close();
  }
}
