// Use the static preview only. Even an accidental external request cannot leave this context.
async preview => {
  const assert = require('node:assert/strict');
  const {origin, hostname} = new URL(preview.url());
  if (!['127.0.0.1', 'localhost'].includes(hostname)) throw Error('Local preview required');
  const context = await preview.context().browser().newContext({locale:'he-IL', reducedMotion:'reduce'});
  const errors = [];
  try {
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin && !url.pathname.startsWith('/api/') && request.method() === 'GET') return route.continue();
      errors.push(request.url());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    page.on('pageerror', error => errors.push(error.message));
    const booking = page.locator('#booking');
    const date = booking.locator('input[type=date]');
    const service = booking.locator('[data-service] button');
    const time = booking.locator('[data-slot]:enabled').first();
    const name = booking.locator('form input').first(), phone = booking.locator('input[type=tel]');
    const confirm = booking.getByRole('button', {name:'אישור הזמנה'});
    const status = booking.getByRole('status');
    async function checkStep(hint, focus) {
      await status.getByText(hint, {exact:true}).waitFor();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      if (focus) assert.ok(await focus.evaluate(el => el === document.activeElement), hint);
      assert.ok(await status.evaluate(el => {
        const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
        const dialog = el.closest('dialog');
        const top = dialog ? dialog.firstElementChild.getBoundingClientRect().bottom : 0;
        const bottom = dialog ? dialog.getBoundingClientRect().bottom : innerHeight;
        return style.opacity === '1' && style.pointerEvents === 'none' && style.direction === 'rtl'
          && rect.left >= 0 && rect.right <= innerWidth && rect.top >= top && rect.bottom <= bottom
          && document.documentElement.scrollWidth <= innerWidth
          && ![...el.closest('#booking').querySelectorAll('button, input, textarea')].some(target => {
            const r = target.getBoundingClientRect();
            return rect.left < r.right && rect.right > r.left && rect.top < r.bottom && rect.bottom > r.top;
          });
      }), hint);
    }
    for (const [path,width,height] of [
      ['basic',320,568], ['plus',390,844], ['premium',1440,900],
      ['premium/about',720,1024], ['premium/gallery',412,915], ['premium/services',1024,768]
    ]) {
      await page.setViewportSize({width,height});
      await page.goto(origin+'/b/'+path+'/');
      if (path !== 'basic') await page.getByRole('button',{name:'קביעת תור',exact:true}).first().click();
      await booking.waitFor();
      await page.evaluate(() => document.fonts.ready);
      await checkStep('בחרו שירות');
      await service.first().press('Enter'); // includes choosing the preselected haircut
      await checkStep('בחרו תאריך', date);
      const sunday = new Date(await date.getAttribute('min')+'T12:00Z');
      sunday.setUTCDate(sunday.getUTCDate()+14-sunday.getUTCDay());
      await date.fill('');
      assert.equal(await booking.locator('[data-slot]').count(),0);
      await date.fill(new Date(+sunday-86400000).toISOString().slice(0,10));
      await checkStep('בחרו תאריך אחר', date);
      await date.fill(sunday.toISOString().slice(0,10));
      await checkStep('בחרו שעה פנויה', time);
      await page.keyboard.press('Enter');
      await checkStep('מלאו פרטים לדוגמה', booking.locator('form h2'));
      const monday = new Date(+sunday + 86400000).toISOString().slice(0,10);
      await date.fill(monday);
      await checkStep('בחרו שעה פנויה', time);
      assert.ok(await confirm.isDisabled());
      await time.click();
      await service.last().click();
      await checkStep('בחרו תאריך', date);
      assert.ok(await confirm.isDisabled());
      await time.click();
      await checkStep('מלאו פרטים לדוגמה', booking.locator('form h2'));
      await name.fill('   ');
      await confirm.click();
      assert.ok(await name.evaluate(el => !el.validity.valid && el === document.activeElement));
      await name.fill('שם לדוגמה');
      await name.press('Enter');
      assert.ok(await phone.evaluate(el => el === document.activeElement));
      await phone.fill('123');
      await phone.press('Enter');
      assert.ok(await phone.evaluate(el => !el.validity.valid && el === document.activeElement));
      await phone.fill('000-0000000');
      if (width === 390) await phone.blur();
      else await phone.press('Enter');
      await checkStep('בדקו ואשרו הזמנה', booking.locator('[data-review]'));
      assert.equal(await booking.getByText('התור נשמר בהדגמה').count(),0);
      await page.keyboard.press('Tab');
      assert.ok(await confirm.evaluate(el => el === document.activeElement));
      await confirm.press('Enter');
      await booking.getByRole('heading',{name:'התור נשמר בהדגמה'}).waitFor();
      assert.equal(await status.count(),0);
      assert.match(await booking.textContent(), /שום פרט לא נשלח לעסק/);
      assert.doesNotMatch(await page.evaluate(() => JSON.stringify(sessionStorage)), /שם לדוגמה|000-0000000/);
      if (path !== 'basic') await page.keyboard.press('Escape');
      await page.goto(origin+'/b/'+path+'/?manage=1');
      await page.getByRole('button',{name:'הזמנות',exact:true}).waitFor();
      assert.equal(await page.locator('.demo-guide').count(),0);
    }
    assert.deepEqual(errors,[]);
    return '6 booking entry points, RTL layout, availability, validation, keyboard and local-only confirmation';
  } finally {
    await context.close();
  }
}
