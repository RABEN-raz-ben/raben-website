const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const source = readFileSync(require.resolve('../dist/ads.js'), 'utf8');
function launch({ settings = false, stored = null, lang = 'he', search = '?gclid=synthetic' } = {}) {
  function element(tagName) {
    return {
      tagName, children: [], attributes: {}, classList: { add() {} },
      append(...children) { this.children.push(...children); },
      setAttribute(key, value) { this.attributes[key] = value; },
      querySelectorAll(tag) { return flatten(this).filter(node => node.tagName === tag); },
      addEventListener(name, listener) { this[name] = listener; },
      focus() {}, showModal() { this.open = true; }, close() { this.open = false; },
      remove() { this.removed = true; }
    };
  }
  function flatten(el) {
    return [el, ...(el.children || []).flatMap(node => typeof node === 'object' ? flatten(node) : [])];
  }
  let reloads = 0;
  const document = {
    head: element('head'), body: element('body'), documentElement: { lang },
    getElementById: () => settings ? document.body : null, createElement: element, querySelector: () => null
  };
  const window = { addEventListener() {} };
  vm.runInNewContext(source, {
    document, window, URLSearchParams, localStorage: {
      getItem: () => stored, setItem: (_, value) => { stored = value; }
    }, location: { search, reload: () => { reloads++; } }
  });
  return { window, document, buttons: document.body.querySelectorAll('button'),
    stored: () => stored, scripts: () => document.head.querySelectorAll('script').length,
    reloads: () => reloads };
}
test('first-visit ad dialog presents an explicit choice; declining never loads measurement', () => {
  for (const lang of ['he', 'en']) {
    const page = launch({ lang });
    const [grant, close] = page.buttons;
    assert.equal(page.buttons.length, 2);
    assert.match(grant.textContent, /לאפשר מדידה|Allow ad measurement/);
    assert.match(close.textContent, /להמשיך בלי מדידה|Continue without measurement/);
    assert.equal(page.document.body.querySelectorAll('a')[0].href, '/privacy/#ads-settings');
    page.window.rabenAds.confirmed('synthetic');
    close.onclick();
    assert.equal(page.stored(), 'denied');
    assert.equal(page.scripts(), 0);
    assert.equal(page.document.body.children[0].removed, true);
    assert.equal(page.window.dataLayer.some(row => row.event === 'raben_quote_confirmed'), false);
    assert.equal(launch({ stored: 'denied', lang }).buttons.length, 0);
  }
});
test('settings retain explicit grant and withdrawal', () => {
  const page = launch({ settings: true, stored: 'denied' });
  const [grant, deny] = page.buttons;
  assert.equal(page.scripts(), 0);
  grant.onclick();
  const receipt = JSON.parse(page.stored());
  assert.equal(receipt.choice, 'granted');
  assert.equal(receipt.language, 'he');
  assert.equal(receipt.version, 'ads-measurement-2026-12-14');
  assert.ok(Number.isFinite(Date.parse(receipt.at)));
  assert.equal(receipt.presented.length, 4);
  assert.equal(launch({ stored: page.stored() }).scripts(), 1);
  assert.equal(page.scripts(), 1);
  page.window.rabenAds.confirmed('synthetic');
  deny.onclick();
  assert.equal(page.stored(), 'denied');
  assert.equal(page.reloads(), 1);
  assert.equal(page.window.dataLayer.filter(row => row.event === 'raben_quote_confirmed').length, 1);
});

test('legacy grants without a dated receipt cannot start measurement', () => {
  for (const stored of ['granted', '{"choice":"granted","at":"invalid"}']) {
    const page = launch({ stored });
    assert.equal(page.scripts(), 0);
    assert.equal(page.buttons.length, 2);
  }
});

test('grant from ad dialog records the choices actually displayed, then loads the tag once', () => {
  const page = launch();
  assert.equal(page.scripts(), 0);
  page.buttons[0].onclick();
  const receipt = JSON.parse(page.stored());
  assert.match(receipt.presented[0], /לעקוב אחרי ביצועי המודעות שלנו/);
  assert.equal(receipt.presented[1], 'מה נמדד ואיך משנים את הבחירה?');
  assert.deepEqual(receipt.presented.slice(2), ['לאפשר מדידה', 'להמשיך בלי מדידה']);
  assert.equal(page.scripts(), 1);
});

test('untagged and ordinary inbound visits do not see a dialog or load measurement', () => {
  for (const search of ['', '?utm_source=instagram', '?utm_source=google&utm_medium=organic', '?gclid=', '?gclid=%20']) {
    const page = launch({search});
    assert.equal(page.buttons.length, 0);
    assert.equal(page.scripts(), 0);
    assert.equal(page.stored(), null);
  }
  assert.equal(launch({settings:true, search:''}).buttons.length, 2);
});
test('eligible Google click parameters do not load measurement and Escape declines', () => {
  for (const search of ['?gclid=fixture', '?gbraid=fixture', '?wbraid=fixture']) {
    const page = launch({search});
    const dialog = page.document.body.children[0];
    assert.equal(dialog.tagName, 'dialog');
    assert.equal(dialog.open, true);
    assert.equal(page.scripts(), 0);
    dialog.cancel({preventDefault() {}});
    assert.equal(page.stored(), 'denied');
    assert.equal(page.scripts(), 0);
    assert.equal(dialog.open, false);
  }
});
