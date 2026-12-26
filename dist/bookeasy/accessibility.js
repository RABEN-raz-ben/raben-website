// Shared by the public BookEasy pages, the signup form and the isolated demos.
(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'bookeasy.access.v1';
  const colors = {original:'רגיל', dark:'כהה', light:'בהיר', strong:'מוגבר', gray:'מונוכרום'};
  const switches = {keyboard:'ניווט מקלדת מודגש', links:'הדגשת קישורים', font:'גופן קריא', spacing:'ריווח טקסט', motion:'הפחתת תנועה'};
  const scales = {text:[90,100,110,125,150,175,200], zoom:[90,100,110,125,150]};
  const defaults = {color:'original', text:100, zoom:100};
  let settings = {...defaults};
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (Object.keys(colors).includes(data?.color)) settings.color = data.color;
    for (const prop of Object.keys(scales)) if (scales[prop].includes(data?.[prop])) settings[prop] = data[prop];
    for (const prop of Object.keys(switches)) settings[prop] = data?.[prop] === true;
  } catch { /* A private window can still use all the controls for this page. */ }

  // Use the same preference for CSS, JS scroll effects and the vehicle viewer.
  // An OS request for reduced motion always wins, even after a reset.
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = window.bookEasyMotion = new EventTarget();
  const full = window.bookEasyFullMotion = new EventTarget();
  function updateMotion() {
    const value = system.matches || !!settings.motion;
    if (value === reduced.matches) return;
    root.toggleAttribute('data-be-still', value);
    reduced.matches = value;
    full.matches = !value;
    for (const preference of [reduced,full]) preference.dispatchEvent(new Event('change'));
  }
  system.addEventListener('change', () => { updateMotion(); refresh(); });

  // Scale the site's declared sizes once, including responsive and React-rendered
  // content. Relative sizes (em, %) inherit the change and must not be scaled twice.
  let prepared = false;
  function prepareText() {
    function adjust(rules) {
      for (const rule of rules) {
        if (rule.cssRules) adjust(rule.cssRules);
        if (!(rule instanceof CSSStyleRule)) continue;
        for (const prop of ['font-size','line-height']) {
          const value = rule.style.getPropertyValue(prop);
          if (!/\d(?:px|rem|vw)\b/.test(value) && !/^var\(--text-\w+\)$/.test(value)) continue;
          rule.style.setProperty(prop, 'calc((' + value + ') * var(--be-type, 1))', rule.style.getPropertyPriority(prop));
        }
      }
    }
    for (const sheet of document.styleSheets) {
      if (!sheet.href || new URL(sheet.href).origin !== location.origin || sheet.href.includes('/accessibility.css')) continue;
      try { adjust(sheet.cssRules); } catch { /* Unavailable stylesheet */ }
    }
    prepared = true;
  }
  function apply() {
    if (settings.text !== 100 && !prepared) prepareText();
    root.style.setProperty('--be-type', settings.text / 100);
    root.style.setProperty('--be-zoom', settings.zoom / 100);
    root.toggleAttribute('data-be-sized', settings.text > 100 || settings.zoom > 100);
    root.toggleAttribute('data-be-large', settings.text * settings.zoom >= 14500);
    root.dataset.beColor = settings.color;
    for (const prop of Object.keys(switches)) root.toggleAttribute('data-be-' + prop, !!settings[prop]);
    updateMotion();
  }
  apply();

  const icon = (body,size=21) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const access = icon('<circle cx="12" cy="4" r="2.05" fill="currentColor" stroke="none"/><path d="m3.5 7 8.5 1.5L20.5 7M12 9v5m-5 7 5-7 5 7" stroke-width="2.35"/>',28);
  const symbols = {
    keyboard:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8"/>',
    links:'<path d="m10 13 4-4m-4.5-.5 3-3a4.2 4.2 0 1 1 6 6l-3 3m-1-1-3 3a4.2 4.2 0 1 1-6-6l3-3"/>',
    font:'<path d="M3 19 9 5l6 14M5 15h8m8-3v7m0-4a3.5 3.5 0 1 0 0 .5"/>',
    spacing:'<path d="M3 5h18M3 19h18M12 8v8m-3-5 3-3 3 3m-6 2 3 3 3-3"/>',
    motion:'<circle cx="12" cy="12" r="9"/><path d="M10 9v6m4-6v6"/>',
    voice:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
    reset:'<path d="M3 4v6h6M4 10a8.4 8.4 0 1 1 1 7"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',
    zoom:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
    text:'<path d="M3 7V5h12v2M9 5v14m-3 0h6m2-8h7m-3.5 0v8M16 19h3"/>'
  };
  const skip = document.createElement('a');
  skip.id = 'be-skip';
  skip.textContent = 'דילוג לתוכן המרכזי';
  const landing = document.querySelector('main') || document.getElementById('app');
  if (landing && !landing.id) landing.id = 'be-main';
  skip.href = '#' + (landing?.id || 'be-main');
  skip.addEventListener('click', event => {
    const target = document.querySelector('main') || document.getElementById('app');
    if (!target) return;
    event.preventDefault();
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start',behavior:'instant'});
  });
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = 'be-access-toggle';
  trigger.title = 'הגדרות נגישות';
  trigger.setAttribute('aria-label', trigger.title);
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-expanded','false');
  trigger.innerHTML = access;
  document.body.prepend(skip,trigger);

  const panel = document.createElement('dialog');
  panel.id = 'be-access-panel';
  panel.dir = 'rtl';
  panel.setAttribute('aria-labelledby','be-access-title');
  const stepper = (prop,label) => `<div class="be-step" role="group" aria-label="${label}">
    ${icon(symbols[prop])}<span>${label}</span>
    <div dir="ltr"><button type="button" data-scale="${prop}" data-step="-1" aria-label="הקטנת ${label}">−</button>
      <output id="be-${prop}" aria-atomic="true"></output>
      <button type="button" data-scale="${prop}" data-step="1" aria-label="הגדלת ${label}">+</button></div></div>`;
  panel.innerHTML = `
    <div class="be-top"><span>${access}</span><h2 id="be-access-title">הגדרות נגישות</h2>
      <button type="button" id="be-close" aria-label="סגירת הגדרות נגישות" autofocus>${icon(symbols.close,24)}</button></div>
    <div class="be-body">
      <div id="be-options">
        ${stepper('text','טקסט')}${stepper('zoom','תצוגה')}
        <fieldset><legend>צבע וניגודיות</legend>
          <div class="be-palette">${Object.entries(colors).map(([id,label]) =>
            `<label><input name="be-color" type="radio" value="${id}"><b dir="ltr" aria-hidden="true">Aa</b>${label}</label>`).join('')}</div>
        </fieldset>
        <div class="be-switches">${Object.entries(switches).map(([id,label]) =>
          `<button type="button" data-option="${id}">${icon(symbols[id])}<span>${label}</span><i aria-hidden="true"></i></button>`).join('')}
          <button type="button" id="be-reader">${icon(symbols.voice)}<span>הקראת טקסט</span>${icon('<path d="m15 6-6 6 6 6"/>',18)}</button>
        </div>
        <details><summary>איך מנווטים במקלדת?</summary>
          <p>הניווט פעיל תמיד. עברו קדימה עם <bdi>Tab</bdi> ואחורה עם <bdi>Shift + Tab</bdi>. בחרו עם <bdi>Enter</bdi> או רווח וסגרו חלון עם <bdi>Esc</bdi>. בתחילת העמוד אפשר לדלג ישר לתוכן.</p>
        </details>
        <p id="be-local" hidden>הדפדפן חוסם שמירה. הבחירות תקפות לעמוד הזה בלבד.</p>
      </div>
      <div id="be-reading" hidden>
        <button type="button" id="be-back">חזרה להגדרות</button>
        <p id="be-voice-info" role="status"></p>
        <button type="button" id="be-speak">התחלת הקראה</button>
        <div id="be-copy" tabindex="0" role="region" aria-label="טקסט לקריאה מוגדלת"></div>
      </div>
    </div>
    <div class="be-foot"><button type="button" id="be-reset">${icon(symbols.reset,18)}איפוס הגדרות</button>
      <a href="/bookeasy/accessibility/">הצהרת נגישות</a></div>`;
  const el = selector => panel.querySelector(selector);
  const speak = el('#be-speak');
  const speech = window.speechSynthesis;
  let voice, currentUtterance, reading = false, selected = '';
  function refresh() {
    for (const prop of Object.keys(scales)) el('#be-'+prop).value = settings[prop]+'%';
    for (const button of panel.querySelectorAll('[data-scale]')) {
      const {scale,step} = button.dataset;
      const values = scales[scale];
      button.setAttribute('aria-disabled', String(!values[values.indexOf(settings[scale]) + Number(step)]));
    }
    for (const radio of panel.querySelectorAll('input')) radio.checked = radio.value === settings.color;
    for (const button of panel.querySelectorAll('[data-option]')) {
      const name = button.dataset.option;
      const forced = name === 'motion' && system.matches;
      button.setAttribute('aria-pressed', String(forced || !!settings[name]));
      if (name === 'motion') {
        button.setAttribute('aria-disabled',String(forced));
        button.querySelector('span').textContent = forced ? 'הפחתת תנועה לפי המכשיר' : switches.motion;
      }
    }
  }
  function save(reset=false) {
    apply();
    refresh();
    try {
      if (reset) localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify(settings));
    } catch { el('#be-local').hidden = false; }
  }

  // Only use an installed Hebrew voice. Never send text or form values to a TTS service.
  function voices() {
    voice = speech?.getVoices().find(v => v.localService && /^(he|iw)(-|$)/i.test(v.lang));
    speak.hidden = !voice;
    el('#be-voice-info').textContent = voice ?
      'אפשר לסמן קטע באתר לפני פתיחת התפריט כדי להקריא רק אותו.' :
      'לא נמצא קול עברי מקומי. אפשר לקרוא כאן בהגדלה או להתקין קול בעברית בהגדרות המכשיר.';
  }
  function stop() {
    currentUtterance = null;
    if (reading) speech.cancel();
    reading = false;
    speak.textContent = 'התחלת הקראה';
    el('#be-copy').querySelector('[aria-current]')?.removeAttribute('aria-current');
  }
  function read() {
    if (reading) return stop();
    if (!voice) return;
    const parts = Array.from(el('#be-copy').children);
    let index = 0;
    function next() {
      if (!reading || index >= parts.length) return stop();
      const part = parts[index++];
      const utterance = new SpeechSynthesisUtterance(part.textContent);
      currentUtterance = utterance;
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onend = () => {
        if (currentUtterance !== utterance) return;
        part.removeAttribute('aria-current');
        if (reading) next();
      };
      utterance.onerror = () => {
        if (currentUtterance !== utterance) return;
        stop();
        el('#be-voice-info').textContent = 'ההקראה לא הצליחה. בדקו את הגדרות הקול במכשיר.';
      };
      part.setAttribute('aria-current','true');
      part.scrollIntoView({block:'nearest'});
      speech.speak(utterance);
    }
    reading = true;
    speak.textContent = 'עצירת הקראה';
    next();
  }
  function reader(show) {
    stop();
    el('#be-reading').hidden = !show;
    el('#be-options').hidden = show;
    el('#be-access-title').textContent = show ? 'קריאה והקראה' : 'הגדרות נגישות';
    el('.be-body').scrollTop = 0;
    if (show) {
      const text = selected || (document.querySelector('dialog[open]:not(#be-access-panel)') || document.querySelector('main'))?.innerText || '';
      const parts = text.trim().match(/[^\n]{1,170}(?:\s|$)|[^\n]{1,170}/g) || [];
      el('#be-copy').replaceChildren(...parts.filter(s=>s.trim()).map(s => {
        const p = document.createElement('p');
        p.textContent = s.trim();
        return p;
      }));
      voices();
      el('#be-back').focus();
    } else if (panel.open) el('#be-reader').focus();
  }
  window.addEventListener('pagehide',stop);
  speech?.addEventListener('voiceschanged', () => { if (panel.open && !el('#be-reading').hidden) voices(); });
  panel.addEventListener('change', e => {
    if (e.target.name === 'be-color') {
      settings.color = e.target.value;
      save();
    }
  });
  panel.addEventListener('click', event => {
    if (event.target === panel) {
      const rect = panel.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
      return;
    }
    const button = event.target.closest('button');
    if (!button || button.getAttribute('aria-disabled') === 'true') return;
    const {option,scale,step} = button.dataset;
    if (option) settings[option] = !settings[option];
    else if (scale) settings[scale] = scales[scale][scales[scale].indexOf(settings[scale]) + Number(step)];
    else if (button.id === 'be-close') return panel.close();
    else if (button.id === 'be-reader') return reader(true);
    else if (button.id === 'be-back') return reader(false);
    else if (button.id === 'be-speak') return read();
    else if (button.id === 'be-reset') {
      settings = {...defaults};
      if (!el('#be-reading').hidden) reader(false);
      return save(true);
    } else return;
    save();
  });

  trigger.addEventListener('pointerdown', () => { selected = window.getSelection()?.toString().trim() || ''; });
  trigger.addEventListener('click', event => {
    if (!event.detail) selected = window.getSelection()?.toString().trim() || '';
    document.body.append(panel);
    trigger.setAttribute('aria-expanded','true');
    refresh();
    panel.showModal();
    el('.be-body').scrollTop = 0;
  });
  panel.addEventListener('close', () => {
    reader(false);
    selected = '';
    el('#be-copy').replaceChildren();
    panel.remove();
    trigger.setAttribute('aria-expanded','false');
    trigger.focus({preventScroll:true});
    place();
  });

  // A native booking dialog makes everything outside it inert. Move the same
  // launcher into the active dialog and return it when the booking closes.
  const activeDialog = () => document.querySelector('dialog[open]:not(#be-access-panel)');
  function mount() {
    if (panel.open) return;
    const host = activeDialog();
    if (host && trigger.parentElement !== host) host.append(trigger);
    else if (!host && trigger.previousElementSibling !== skip) skip.after(trigger);
    place();
  }
  const observer = new MutationObserver(records => {
    if (records.some(r => r.target.tagName === 'DIALOG' || [...r.addedNodes,...r.removedNodes].some(n => n.nodeType === 1 &&
        (n.tagName === 'DIALOG' || n.contains(trigger) || n.querySelector('dialog[open]'))))) mount();
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});

  // Choose a clear patch of the left edge after scrolling, never over a control.
  let timer;
  function place() {
    if (panel.open || !trigger.isConnected) return;
    const height = document.documentElement.clientHeight;
    const rect = trigger.getBoundingClientRect();
    const maxTop = Math.max(4,height - rect.height - 18);
    const start = Math.round(Math.min(maxTop,height * .64));
    const controls = 'a,button,input,select,textarea,label,summary,[tabindex="0"],[role="button"],.demo-guide';
    const protectedRects = [...document.querySelectorAll('.demo-guide,:focus:not(body,main,#be-access-toggle)')]
      .map(element => element.getBoundingClientRect()).filter(r => r.width && r.height && r.left < rect.right);
    // A Range gives the bounds of the actual text lines, not their full-width containers.
    const range = document.createRange();
    const textAreas = new Map();
    function overlapsText(node, y) {
      if (!textAreas.has(node)) {
        const lines = [];
        for (const child of node.childNodes) {
          if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim()) continue;
          range.selectNodeContents(child);
          lines.push(...range.getClientRects());
        }
        textAreas.set(node, lines);
      }
      return textAreas.get(node).some(line => line.left < rect.right && line.bottom > y && line.top < y + rect.height);
    }
    const left = Math.max(0,rect.left);
    let top = start;
    for (let i = 0; i < height / 22; i++) {
      const y = start + (i%2 ? -1 : 1) * Math.ceil(i/2) * 44;
      if (y < 8 || y > maxTop) continue;
      if (protectedRects.some(r => r.top < y+rect.height && r.bottom > y)) continue;
      const blocked = [left+5,left+rect.width-4].some(x =>
        [y+4,y+rect.height/2,y+rect.height-4].some(row =>
          document.elementsFromPoint(x,row).some(node => {
            const hit = node.closest(controls);
            return hit ? hit !== trigger : overlapsText(node,y);
          })));
      if (!blocked) { top = y; break; }
    }
    trigger.style.top = top+'px';
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(place,130); }
  document.addEventListener('scroll',schedule,{capture:true,passive:true});
  document.addEventListener('focusin',schedule);
  window.addEventListener('resize',schedule);
  window.addEventListener('load',schedule);
  mount();
})();
