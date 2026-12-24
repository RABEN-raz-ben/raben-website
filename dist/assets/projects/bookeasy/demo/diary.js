(() => {
  const dialog = document.querySelector('#studio-diary');
  const date = dialog.querySelector('input');
  const list = dialog.querySelector('tbody');
  const filters = dialog.querySelectorAll('[data-filter]');
  let filter = '';
  const summary = dialog.querySelector('output');
  const recent = dialog.querySelector('[data-recent]');
  dialog.querySelector('header button').addEventListener('click', () => dialog.close());
  let booking;
  const examples = [
    ['08:00', 'איתי', 'תספורת גבר', 45, 90],
    ['11:30', 'הפסקה', '', 0, 0],
    ['12:00', 'דניאל', 'תספורת ועיצוב זקן', 60, 135],
    ['15:15', 'יובל', 'תספורת גבר', 45, 90],
    ['16:30', 'אורי', 'תספורת ועיצוב זקן', 60, 135]
  ];
  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function render() {
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
    dialog.querySelector('[data-step="1"]').disabled = date.value === date.max;
    const active = booking && booking.date === date.value;
    const offset = Math.floor(date.valueAsNumber / 86400000) % 4;
    const names = examples.filter(row => row[4]).map(row => row[1]);
    let index = 0;
    const slots = examples.map(([time, client, ...rest]) =>
      [time, rest[2] ? names[(index++ + offset) % names.length] : client, ...rest]);
    for (const time of window.studioCalendar.times) {
      const entry = window.studioCalendar.booked(date.value, time);
      slots.push(entry
        ? [time, entry.client || 'התור שלך', entry.name, entry.durationMinutes, entry.price, !entry.client]
        : [time, 'שעה פנויה']);
    }
    const taken = slots.filter(row => row[4]);
    const amount = taken.reduce((sum, row) => sum + row[4], 0);
    summary.replaceChildren();
    const hasWait = window.studioCalendar.waiting.has(date.value);
    dialog.querySelector('[data-waiting]').hidden = !hasWait;
    for (const [label, value] of [['תורים', taken.length], ['שעות פנויות', slots.filter(row => row.length === 2).length], ['שווי התורים', amount + ' ₪']]) {
      const item = element('span', label);
      item.append(element('b', value));
      summary.append(item);
    }
    dialog.querySelector('[data-day]').textContent = new Date(date.value + 'T12:00:00').toLocaleDateString('he-IL', {weekday:'long',day:'numeric',month:'long',year:'numeric'});
    dialog.querySelector('[data-step="-1"]').disabled = date.value === date.min;
    recent.hidden = !booking || (active && !filter);
    list.replaceChildren();
    if (filter === 'free' && !slots.some(row => row.length === 2)) {
      const cell = list.insertRow().insertCell();
      cell.colSpan = 5;
      cell.textContent = 'אין שעות פנויות ביום זה';
    }
    for (const [time, client, service, minutes, price, mine] of slots.sort(([a],[b]) => a.localeCompare(b))) {
      if ((filter === 'free' && minutes !== undefined) || (filter === 'booked' && !price)) continue;
      const row = list.insertRow();
      row.className = mine ? 'mine' : price ? 'reserved' : 'gap';
      const hour = element('time', time);
      hour.dir = 'ltr';
      hour.dateTime = date.value + 'T' + time;
      row.insertCell().append(hour);
      const name = row.insertCell();
      name.textContent = minutes === 0 ? 'הפסקה · 30 דק׳' : client;
      if (service) name.append(element('small', service + ' · ' + minutes + ' דק׳'));
      row.insertCell().textContent = service || '';
      row.insertCell().textContent = minutes ? minutes + ' דקות' : '';
      row.insertCell().textContent = price ? price + ' ₪' : '—';
    }
  }
  function show() {
    date.value = booking?.date || document.querySelector('.studio-week')?.dataset.start || date.min;
    filter = '';
    render();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (booking) list.querySelector('time[datetime="' + booking.date + 'T' + booking.startTime + '"]')?.closest('tr')?.scrollIntoView({block:'nearest'});
  }
  document.querySelector('#open-diary').addEventListener('click', show);
  document.addEventListener('studio:confirmed', event => { booking = event.detail; });
  document.addEventListener('studio:diary', show);
  recent.addEventListener('click', () => {
    show();
    date.focus();
  });
  dialog.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => {
    if (!date.value || !date.validity.valid) date.value = date.min;
    if (date.value === date.max && button.dataset.step === '1') return;
    const next = new Date(date.value + 'T00:00:00Z');
    next.setUTCDate(next.getUTCDate() + Number(button.dataset.step));
    const day = next.toISOString().slice(0, 10);
    date.value = day >= date.min ? day : date.min;
    render();
    if (button.disabled) date.focus();
  }));
  date.addEventListener('change', () => {
    if (!date.value || !date.validity.valid) date.value = date.min;
    render();
  });
  filters.forEach(button => button.addEventListener('click', () => {
    filter = button.dataset.filter;
    render();
  }));
  date.addEventListener('click', () => {
    if (date.showPicker && navigator.userActivation?.isActive) date.showPicker();
  });
})();
