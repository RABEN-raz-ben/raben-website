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

    async function exercise(path, width, height) {
      // Each entry point gets a fresh session. Reload below must keep that session.
      const page = await context.newPage();
      page.setDefaultTimeout(4000);
      page.on('pageerror', error => errors.push(error.message));
      await page.setViewportSize({width,height});
      const booking = page.locator('#booking');
      const service = booking.locator('[data-service] button');
      const calendar = booking.locator('[data-date]');
      const staff = booking.locator('[data-staff] button');
      const checkStaff = () => checkStep('בחרו ספר', booking.locator('[data-staff] h2'));
      const days = calendar.locator('[data-week] [data-day]');
      const next = calendar.locator('[data-next-week]'), prev = calendar.locator('[data-prev-week]');
      const slot = days.locator('[data-slot]:enabled').first();
      const name = booking.locator('form input').first(), phone = booking.locator('input[type=tel]');
      const confirm = booking.getByRole('button', {name:'אישור הזמנה'});
      const status = booking.locator('.demo-guide[role=status]');

      async function openBooking() {
        if (path !== 'basic') await page.getByRole('button',{name:'קביעת תור',exact:true}).first().click();
        await booking.waitFor();
        await page.evaluate(() => document.fonts.ready);
        await checkStep('מלאו פרטים לדוגמה');
        assert.equal(await service.count(),0);
        const proceed = booking.locator('.be-continue');
        await proceed.click();
        assert.ok(await name.evaluate(el => el === document.activeElement && el.getAttribute('aria-invalid') === 'true'));
        await name.fill('שם לדוגמה');
        await phone.fill('123');
        await proceed.click();
        assert.ok(await phone.evaluate(el => el === document.activeElement && el.getAttribute('aria-invalid') === 'true'));
        await booking.locator('.be-example').click();
        await proceed.click();
      }
      async function checkStep(hint, focus) {
        await status.getByText(hint, {exact:true}).waitFor();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        if (focus) assert.ok(await focus.evaluate(el => el === document.activeElement), path + ' ' + hint);
        assert.ok(await status.evaluate(el => {
          const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
          const dialog = el.closest('dialog');
          const top = dialog ? dialog.firstElementChild.getBoundingClientRect().bottom : 0;
          const bottom = dialog ? dialog.getBoundingClientRect().bottom : innerHeight;
          const box = el.closest('#booking');
          return style.opacity === '1' && style.pointerEvents === 'none' && style.direction === 'rtl'
            && rect.left >= 0 && rect.right <= innerWidth && rect.top >= top && rect.bottom <= bottom
            && document.documentElement.scrollWidth <= innerWidth
            && !box.getAnimations({subtree:true}).length
            && ![...box.querySelectorAll('button, input, textarea')].some(target => {
              const r = target.getBoundingClientRect();
              return rect.left < r.right && rect.right > r.left && rect.top < r.bottom && rect.bottom > r.top;
            });
        }), path + ' ' + hint);
      }
      const checkCalendar = () => checkStep('בחרו יום ושעה', calendar.locator('h2[tabindex="-1"]'));
      const checkDetails = () => checkStep('בדקו ואשרו הזמנה', booking.locator('[data-review]'));
      async function checkCleared() {
        assert.ok(await confirm.isDisabled());
        assert.equal(await booking.locator('[data-review]').count(), 0);
        assert.ok(await booking.locator('.be-edit').isVisible());
      }

      await page.goto(origin+'/b/'+path+'/');
      await openBooking();
      await checkStep('בחרו שירות');
      await service.first().press('Enter');
      await checkStaff();
      assert.equal(await staff.count(), 2);
      await staff.first().press('Enter');
      await checkCalendar();
      assert.ok(await prev.isDisabled());
      await slot.waitFor();
      const firstDate = await days.first().getAttribute('data-day');
      await slot.press('Enter');
      await checkDetails();

      // Inspect a complete future week, independent of today's remaining hours.
      await next.click();
      await checkCleared();
      await calendar.locator('[data-week][aria-busy=false]').waitFor();
      const dates = await days.evaluateAll(rows => rows.map(row => row.dataset.day));
      const offset = n => new Date(Date.parse(firstDate) + n * 86400000).toISOString().slice(0,10);
      assert.deepEqual(dates, Array.from({length:7}, (_,i) => offset(i+7)));
      const full = calendar.locator('[data-day][data-state=full]');
      const closed = calendar.locator('[data-day][data-state=closed]');
      assert.deepEqual(await full.evaluateAll(rows => rows.map(row => new Date(row.dataset.day).getUTCDay()).sort()), [1,4]);
      assert.equal(new Date(await closed.getAttribute('data-day')).getUTCDay(), 6);
      assert.equal(await closed.locator('[data-wait], [data-slot]').count(), 0);
      assert.equal(await full.locator('[data-slot]').count(), 0);

      const waitDay = await full.first().getAttribute('data-day');
      const row = calendar.locator('[data-day="'+waitDay+'"]');
      await slot.click();
      await checkDetails();
      await row.locator('[data-wait]').press('Enter');
      await checkCleared();
      await row.locator('[data-leave]').click();
      await row.locator('[data-wait]').click();
      assert.equal(await full.last().locator('[data-wait]').count(), 1);
      await prev.click();
      assert.equal(await days.first().getAttribute('data-day'), firstDate);
      await next.click();
      await row.locator('[data-release]').click();
      await row.locator('[data-slot]:enabled').first().press('Enter');
      await checkDetails();

      // A service change discards the old slot. Book an ordinary slot and verify
      // that the same hour cannot be reserved twice in this tab.
      await service.last().click();
      await checkStaff();
      await staff.first().click();
      await checkCalendar();
      await checkCleared();
      if (await prev.isDisabled()) await next.click();
      await row.locator('[data-wait]').waitFor();
      const bookedDay = await slot.evaluate(el => el.closest('[data-day]').dataset.day);
      const bookedTime = await slot.innerText();
      await slot.click();
      await checkDetails();
      await booking.locator('.be-edit').click();
      assert.equal(await phone.inputValue(), '050-1234567');
      assert.ok(!await service.first().isVisible());
      await booking.locator('.be-continue').click();
      assert.ok((await booking.locator('[data-review]').innerText()).includes(bookedTime));
      await slot.click();
      await checkStep('בדקו ואשרו הזמנה', booking.locator('[data-review]'));
      assert.ok((await booking.locator('[data-review]').innerText()).includes(bookedTime));
      assert.match(await booking.locator('[data-review]').innerText(), /דניאל/);
      assert.equal(await booking.getByText('התור נשמר בהדגמה').count(),0);
      await page.keyboard.press('Tab');
      assert.ok(await confirm.evaluate(el => el === document.activeElement));
      await confirm.press('Enter');
      await booking.getByRole('heading',{name:'התור נשמר בהדגמה'}).waitFor();
      assert.equal(await status.count(),0);
      assert.match(await booking.textContent(), /שום פרט לא נשלח לעסק/);
      assert.doesNotMatch(await page.evaluate(() => JSON.stringify(sessionStorage)), /שם לדוגמה|000-0000000/);

      await page.reload();
      await openBooking();
      await service.last().click();
      await checkStaff();
      await staff.first().click();
      await checkCalendar();
      await next.click();
      const reloadedDay = calendar.locator('[data-day="'+bookedDay+'"]');
      await reloadedDay.waitFor();
      const more = reloadedDay.locator('[data-more]');
      if (await more.isVisible()) await more.click();
      const remaining = await reloadedDay.locator('[data-slot]').allInnerTexts();
      assert.ok(!remaining.includes(bookedTime), path + ' reserved hour reappeared');
      // A reservation is exclusive to the selected person, not the entire shop.
      await staff.last().click();
      await checkCalendar();
      await next.click();
      const secondDay = calendar.locator('[data-day="'+bookedDay+'"]');
      await secondDay.waitFor();
      if (await secondDay.locator('[data-more]').isVisible()) await secondDay.locator('[data-more]').click();
      assert.ok((await secondDay.locator('[data-slot]:enabled').allInnerTexts()).includes(bookedTime));
      await secondDay.locator('[data-slot]:enabled').filter({hasText:bookedTime}).click();
      await checkDetails();
      assert.match(await booking.locator('[data-review]').innerText(), /נועם/);
      await staff.first().click();
      await checkCalendar();
      await checkCleared();
      if (path !== 'basic') await page.keyboard.press('Escape');
      await page.goto(origin+'/b/'+path+'/?manage=1');
      await page.getByRole('button',{name:'הזמנות',exact:true}).waitFor();
      assert.equal(await page.locator('.demo-guide').count(),0);
      await page.close();
    }

    for (const args of [
      ['basic',320,568], ['plus',390,844], ['premium',1440,900],
      ['premium/about',720,1024], ['premium/gallery',412,915], ['premium/services',1024,768]
    ]) await exercise(...args);

    // Israel's local day can differ from UTC. Check a release during the day,
    // the last evening of the year, and a week starting on leap day.
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    for (const [time, first, last] of [
      ['2026-12-28T14:23:00+02:00', '2026-12-28', '2027-01-03'],
      ['2026-12-31T23:45:00+02:00', '2027-01-01', '2027-01-07'],
      ['2028-02-29T00:05:00+02:00', '2028-02-29', '2028-03-06']
    ]) {
      await page.clock.setFixedTime(new Date(time));
      await page.goto(origin + '/b/basic/');
      await page.locator('.be-example').click();
      await page.locator('.be-continue').click();
      await page.locator('[data-day="' + last + '"]').waitFor();
      const days = page.locator('[data-day]');
      assert.equal(await days.first().getAttribute('data-day'), first);
      assert.equal(await days.last().getAttribute('data-day'), last);
      assert.equal(await days.locator('[data-wait]').count(), 2);
      if (first === '2026-12-28') {
        await days.first().locator('[data-wait]').click();
        await days.first().locator('[data-release]').click();
        assert.ok(await days.first().locator('[data-slot]').innerText() > '14:23');
      }
    }
    await page.close();
    assert.deepEqual(errors,[]);
    return '6 reduced-motion flows, RTL, weekly availability, waitlist, keyboard, validation and local reservations';
  } finally {
    await context.close();
  }
}
