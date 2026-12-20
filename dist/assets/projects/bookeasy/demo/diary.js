(() => {
  const dialog = document.querySelector('#studio-diary');
  const date = dialog.querySelector('input');
  const list = dialog.querySelector('ol');
  const filter = dialog.querySelector('select');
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
    const active = booking && booking.date === date.value;
    const offset = Math.floor(date.valueAsNumber / 86400000) % 4;
    const names = examples.filter(row => row[4]).map(row => row[1]);
    let index = 0;
    const slots = examples.map(([time, client, ...rest]) =>
      [time, rest[2] ? names[(index++ + offset) % names.length] : client, ...rest]);
    for (const time of ['09:00', '10:30', '14:00']) {
      slots.push(active && booking.startTime === time
        ? [time, 'התור שלך', booking.name, booking.durationMinutes, booking.price, true]
        : [time, 'שעה פנויה']);
    }
    const taken = slots.filter(row => row[4]);
    const amount = taken.reduce((sum, row) => sum + row[4], 0);
    summary.replaceChildren();
    for (const [label, value] of [['תורים', taken.length], ['שעות פנויות', slots.filter(row => row.length === 2).length], ['שווי התורים', amount + ' ₪']]) {
      const item = element('span', label);
      item.append(element('b', value));
      summary.append(item);
    }
    dialog.querySelector('[data-day]').textContent = new Date(date.value + 'T12:00:00').toLocaleDateString('he-IL', {weekday:'long',day:'numeric',month:'long'});
    dialog.querySelector('[data-step="-1"]').disabled = date.value === date.min;
    recent.hidden = !booking || (active && !filter.value);
    list.replaceChildren();
    for (const [time, client, service, minutes, price, mine] of slots.sort(([a],[b]) => a.localeCompare(b))) {
      if ((filter.value === 'free' && minutes !== undefined) || (filter.value === 'booked' && !price)) continue;
      const row = document.createElement('li');
      row.className = mine ? 'mine' : price ? 'reserved' : 'gap';
      const detail = element('div', client);
      if (service) detail.append(element('small', service + ' · ' + minutes + ' דקות'));
      const hour = element('time', time);
      hour.dir = 'ltr';
      row.append(hour, detail, element('strong', price ? price + ' ₪' : minutes === 0 ? '30 דקות' : 'פנוי'));
      list.append(row);
    }
  }
  function show() {
    date.value = booking?.date || document.querySelector('#booking input[type=date]')?.value || date.min;
    filter.value = '';
    render();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (booking) list.querySelector('.mine')?.scrollIntoView({block:'nearest'});
  }
  document.querySelector('#open-diary').addEventListener('click', show);
  document.addEventListener('studio:confirmed', event => { booking = event.detail; });
  document.addEventListener('studio:diary', show);
  recent.addEventListener('click', show);
  dialog.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => {
    if (!date.value || !date.validity.valid) date.value = date.min;
    const next = new Date(date.value + 'T00:00:00Z');
    next.setUTCDate(next.getUTCDate() + Number(button.dataset.step));
    const day = next.toISOString().slice(0, 10);
    date.value = day >= date.min ? day : date.min;
    render();
  }));
  date.addEventListener('change', () => {
    if (!date.value || !date.validity.valid) date.value = date.min;
    render();
  });
  filter.addEventListener('change', render);
})();
