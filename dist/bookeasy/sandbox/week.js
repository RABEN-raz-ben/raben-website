// The sandbox supplies its own React instance and its existing availability reader.
// Only the two demo holds and waitlist state live here, outside the booking store.
(() => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const weekdays = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const month = new Intl.DateTimeFormat('he-IL', {month: 'long', timeZone: 'UTC'});
  const memory = new Map();

  function localClock() {
    const parts = Object.fromEntries(formatter.formatToParts(new Date()).map(p => [p.type, p.value]));
    return {date: [parts.year, parts.month, parts.day].join('-'), time: parts.hour + ':' + parts.minute};
  }
  function shift(date, number) {
    const day = new Date(date + 'T12:00:00Z');
    day.setUTCDate(day.getUTCDate() + number);
    return day.toISOString().slice(0, 10);
  }
  function range(dates) {
    const first = new Date(dates[0]), last = new Date(dates[6]);
    const from = first.getUTCDate(), to = last.getUTCDate();
    return first.getUTCMonth() === last.getUTCMonth()
      ? from + ' עד ' + to + ' ב' + month.format(last)
      : from + ' ב' + month.format(first) + ' עד ' + to + ' ב' + month.format(last);
  }
  function membership(key) {
    if (memory.has(key)) return memory.get(key);
    try { return sessionStorage.getItem(key); } catch { return null; }
  }
  function remember(key, value) {
    memory.set(key, value);
    try {
      if (value) sessionStorage.setItem(key, value);
      else sessionStorage.removeItem(key);
    } catch { /* Private browsing can limit storage. Keep this view usable. */ }
  }

  // Use three real openings spread over the working day. A confirmed slot or
  // elapsed time can never reappear through "more" or a simulated cancellation.
  function dayModel(date, slots, scope, now) {
    const day = new Date(date);
    const weekday = day.getUTCDay();
    const key = scope + date;
    const joined = membership(key);
    const future = slots.filter(slot => date > now.date || (date === now.date && slot.startTime > now.time));
    const available = future.filter(slot => slot.available);
    const demoFull = weekday === 1 || weekday === 4;
    const released = demoFull && available.find(slot => slot.startTime === joined);
    const visible = demoFull ? (released ? [released] : []) : available;
    const state = !future.length ? 'closed' : visible.length ? 'open' : 'full';
    // Vary the suggestions across weekdays while keeping the next opening
    // first and every other available time accessible in chronological order.
    const middle = Math.floor(visible.length / 2);
    const featured = visible.length <= 3 ? visible : [
      visible[0],
      visible[Math.max(1, middle - (weekday % 3))],
      visible[Math.max(middle + 1, visible.length - 1 - (weekday % 2))]
    ];
    return {
      date, key, state, featured, released,
      waiting: joined === 'waiting',
      candidate: demoFull && (available.find(s => s.startTime === '10:30') || available[0]),
      more: visible.filter(slot => !featured.includes(slot)),
      name: weekdays[weekday], short: day.getUTCDate() + '/' + (day.getUTCMonth() + 1),
      today: date === now.date, ended: slots.length && !future.length
    };
  }

  window.BookEasyWeek = function BookEasyWeek({React, business, service, staffId, load, selected, clear, choose}) {
    const {createElement: h, useState, useEffect, useMemo, useRef} = React;
    const [now, setNow] = useState(localClock);
    const [ended, setEnded] = useState(null);
    const [offset, setOffset] = useState(0);
    const [expanded, expand] = useState(null);
    const [schedule, setSchedule] = useState(null);
    const [announcement, announce] = useState('');
    const focusAfter = useRef(null);
    const shell = useRef(null);
    const scope = 'bookeasy:wait:' + business.id + ':' + (staffId || 'default') + ':' + service.id + ':';
    const first = ended === scope + now.date ? shift(now.date, 1) : now.date;
    const dates = useMemo(() => Array.from({length: 7}, (_, n) => shift(first, offset + n)), [first, offset]);
    const current = schedule?.dates === dates && schedule.service === service.id;

    useEffect(() => {
      const refresh = () => setNow(localClock());
      const timer = setInterval(refresh, 60000);
      document.addEventListener('visibilitychange', refresh);
      return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', refresh);
      };
    }, []);
    useEffect(() => {
      let active = true;
      expand(null);
      announce('');
      load(business.id, service, dates).then(rows => {
        if (active) setSchedule({service: service.id, dates, rows});
      }).catch(() => {
        if (active) setSchedule({service: service.id, dates, error: true});
      });
      return () => { active = false; };
    }, [business.id, service, dates, load]);

    // Once today's last possible start has passed, don't offer a waitlist
    // for a day that has already ended. Keep regular closed days in view.
    useEffect(() => {
      const today = current && dates[0] === now.date && schedule.rows?.[0];
      if (today?.length && today.every(slot => slot.startTime <= now.time)) setEnded(scope + now.date);
    }, [current, dates, now, schedule, scope]);

    React.useLayoutEffect(() => {
      if (!current) return;
      return window.bookEasyEntrances?.(shell.current.querySelectorAll('[data-day]'));
    }, [current, schedule]);

    React.useLayoutEffect(() => {
      if (!focusAfter.current) return;
      shell.current.querySelector(focusAfter.current)?.focus({preventScroll: true});
      focusAfter.current = null;
    });

    function move(amount) {
      clear();
      if (offset + amount === 0) focusAfter.current = '[data-next-week]';
      setOffset(offset + amount);
    }
    function change(day, value, message, next) {
      clear();
      remember(day.key, value);
      focusAfter.current = '[data-day="' + day.date + '"] ' + next;
      announce(day.name + ' ' + day.short + '. ' + message);
    }
    function icon(name) {
      const paths = {
        back: 'M9 5l7 7-7 7', next: 'M15 5l-7 7 7 7', more: 'M5 9l7 7 7-7',
        check: 'M4 12l5 5L20 6',
        bell: 'M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 20q2 3 4 0'
      };
      return h('svg', {'aria-hidden':true, width:18, height:18, viewBox:'0 0 24 24',
        stroke:'currentColor', strokeWidth:1.9, strokeLinecap:'round', strokeLinejoin:'round', fill:'none'},
        h('path', {d:paths[name]}));
    }
    function button(props, ...children) {
      return h('button', {type:'button', ...props}, ...children);
    }
    function fullDay(day, label) {
      if (!day.waiting) return h('div', {className:'week-wait'},
        h('span', null, 'הכול תפוס'),
        button({'data-wait':'', 'aria-label':'רשימת המתנה ליום ' + label,
          onClick:() => change(day, 'waiting', 'הצטרפתם לרשימת ההמתנה', '[data-leave]')},
          icon('bell'), 'רשימת המתנה'));
      return h('div', {className:'week-joined'},
        h('strong', null, icon('check'), 'הצטרפתם לרשימת ההמתנה'),
        h('div', null,
          day.candidate && button({'data-release':'', 'aria-label':'הדמיית ביטול ביום ' + label, onClick:() =>
            change(day, day.candidate.startTime, 'התפנה תור בשעה ' + day.candidate.startTime, '[data-slot]')}, 'הדמיית ביטול'),
          button({'data-leave':'', 'aria-label':'יציאה מהרשימה ליום ' + label,
            onClick:() => change(day, null, 'יצאתם מרשימת ההמתנה', '[data-wait]')}, 'יציאה מהרשימה')));
    }
    function row(date, index) {
      const day = dayModel(date, schedule.rows[index], scope, now);
      const open = expanded === date;
      const label = day.name + ' ' + day.short;
      const slotButton = (slot, disabled = false) => button({
        disabled,
        key:slot.startTime, dir:'ltr', 'data-slot':'', 'aria-label':label + ' בשעה ' + slot.startTime,
        'aria-pressed':selected?.date === date && selected.startTime === slot.startTime,
        onClick:() => choose(slot)
      }, slot.startTime);
      const id = 'more-' + date;
      return h('div', {
        key:date, role:'group', 'aria-label':label, 'data-day':date, 'data-state':day.state,
        'data-selected':selected?.date === date || undefined,
        style:{'--row':index}
      },
        h('div', {className:'week-day'},
          h('strong', null, day.today ? 'היום' : day.name), h('time', {dateTime:date, dir:'ltr'}, day.short)),
        day.state === 'closed' ? h('div', {className:'week-closed'}, day.ended ? 'שעות הפעילות הסתיימו' : 'סגור') :
        day.state === 'full' ? fullDay(day, label) :
        h('div', {className:'week-hours'},
          ...day.featured.map(slot => slotButton(slot)),
          day.released && h('strong', {className:'week-released'}, 'התפנה תור'),
          day.more.length > 0 && button({
            'data-more':'', 'aria-expanded':open, 'aria-controls':id,
            'aria-label':open ? 'פחות שעות ליום ' + label : '+' + day.more.length + ' שעות נוספות ליום ' + label,
            onClick:() => expand(open ? null : date)
          }, h('bdi', {dir:'ltr'}, open ? 'פחות' : '+' + day.more.length), icon('more'))),
        day.more.length > 0 && h('div', {id, className:'week-extra', inert:!open, 'aria-hidden':!open},
          h('div', null, day.more.map(slot => slotButton(slot, !open)))));
    }
    return h('div', {ref:shell, 'data-week-shell':''},
      h('div', {className:'week-nav'},
        button({'data-prev-week':'','aria-label':'השבוע הקודם',disabled:offset === 0,onClick:() => move(-7)}, icon('back')),
        h('strong', {'aria-live':'polite', 'aria-atomic':true}, range(dates)),
        button({'data-next-week':'','aria-label':'השבוע הבא',onClick:() => move(7)}, icon('next'))),
      h('div', {key:dates[0], 'data-week':'', 'aria-busy':!current},
        !current ? null : schedule.error ? h('p', {role:'alert'}, 'לא הצלחנו לטעון שעות פנויות כרגע') : dates.map(row)),
      h('span', {className:'week-announcement', 'aria-live':'polite'}, announcement));
  };
})();
