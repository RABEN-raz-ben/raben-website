(() => {
  const firstWeek = '2030-02-03';
  const times = ['09:00', '10:30', '14:00'];
  const bookings = new Map();
  const waiting = new Set();
  const released = new Set();
  const clients = ['נדב', 'רועי', 'עידן'];
  const dayNames = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const range = new Intl.DateTimeFormat('he-IL', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  });
  function shift(date, days) {
    const start = new Date(date + 'T00:00:00Z');
    start.setUTCDate(start.getUTCDate() + days);
    return start.toISOString().slice(0, 10);
  }
  function booked(date, time) {
    const confirmed = bookings.get(date + 'T' + time);
    if (confirmed) return confirmed;
    if (![1, 4].includes(new Date(date).getUTCDay())) return;
    if (released.has(date) && time === '10:30') return;
    return {client: clients[times.indexOf(time)], name:'תספורת גבר', durationMinutes:45, price:90};
  }
  document.addEventListener('studio:confirmed', ({ detail }) => {
    bookings.set(detail.date + 'T' + detail.startTime, detail);
  });

  // Measure the booking headings only after the first calendar is in the DOM.
  let prepared = false;
  function onCalendarMount(element) {
    if (!element || prepared) return;
    prepared = true;
    window.bookEasyEntrances?.(document.querySelectorAll('#booking h2, .bookeasy-request'));
  }

  // The customer and manager views share the same in-memory demo calendar.
  window.studioCalendar = {
    firstWeek, times, booked, waiting,
    Week({ createElement: h, useState, start, onWeek, selected, choose }) {
      const [, redraw] = useState(0);
      function waitPanel(date) {
        const joined = waiting.has(date);
        const canCancel = booked(date, '10:30')?.client;
        function action(text, change) {
          return h('button', {type:'button', onClick: () => {
            change();
            redraw(n => n + 1);
          }}, text);
        }
        return h('div', {className:'week-full', 'aria-live':'polite'},
          h('span', null, joined ? 'הצטרפת לרשימת ההמתנה' : 'הכול תפוס'),
          !joined ? action('לרשימת ההמתנה', () => { choose(null); waiting.add(date); }) :
          h('div', null,
            canCancel && action('הדמיית ביטול', () => {
              released.add(date);
              waiting.delete(date);
            }),
            action('יציאה מהרשימה', () => waiting.delete(date))
          )
        );
      }
      const days = Array.from({length: 7}, (_, index) => shift(start, index));
      const label = range.formatRange(new Date(start), new Date(days[6])).replace(/\s*[–−-]\s*/, ' עד ');
      function navigation(direction, title, arrow) {
        return h('button', {
          type: 'button', 'aria-label': title, title,
          disabled: direction < 0 ? start === firstWeek : start >= '9999-12-19',
          onClick: () => onWeek(shift(start, direction * 7))
        }, h('span', {'aria-hidden': true}, arrow));
      }
      return h('div', {className: 'studio-week', 'data-start': start, ref: onCalendarMount},
        h('div', {className: 'week-nav'},
          navigation(-1, 'השבוע הקודם', '→'),
          h('strong', {'aria-live':'polite'}, label),
          navigation(1, 'השבוע הבא', '←')),
        h('p', {className:'week-help'}, 'בחרו שעה פנויה באחד מימי השבוע'),
        days.map((date, index) => {
          const available = times.filter(time => !booked(date, time));
          const day = new Date(date);
          const shortDate = day.getUTCDate() + '/' + (day.getUTCMonth() + 1);
          const name = dayNames[index];
          return h('div', {key: date, className:'week-row', role:'group', 'aria-label': name + ' ' + shortDate},
            h('div', {className:'week-day'}, h('b', null, name), h('time', {dateTime:date,dir:'ltr'}, shortDate)),
            available.length ? available.map(time => h('button', {
              key: time, type:'button', dir:'ltr', 'aria-label': name + ' ' + shortDate + ' בשעה ' + time,
              'aria-pressed': selected?.date === date && selected.startTime === time,
              onClick: () => choose({date, startTime: time})
            }, time)) : waitPanel(date),
            released.has(date) && available.length > 0 &&
              h('span', {className:'week-released',role:'status'}, 'התפנה תור! לחצו על השעה לבחירה'));
        })
      );
    }
  };
})();
