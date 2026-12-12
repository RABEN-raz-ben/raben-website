const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../dist/thank-you/receipt.js'), 'utf8');

test('only a fresh matching receipt is consumed and reported once', () => {
  for (const [hash, stored, type, accepted] of [
    ['#receipt', 'receipt', 'navigate', true], ['', null, 'navigate', false],
    ['#other', 'receipt', 'navigate', false], ['#receipt', null, 'navigate', false],
    ['#receipt', 'receipt', 'reload', false], ['#receipt', 'receipt', 'back_forward', false]
  ]) {
    const events = [], urls = [];
    let state = stored;
    const context = {
      window: {rabenAds: {confirmed: id => events.push(id)}},
      location: {hash, search: '?email=private'},
      performance: {getEntriesByType: () => [{type}]},
      history: {replaceState: (_, __, url) => urls.push(url)},
      sessionStorage: {getItem: () => state, removeItem: () => { state = null; }},
      document: {addEventListener: (_, fn) => fn()}
    };
    vm.runInNewContext(source, context);
    vm.runInNewContext(source, context);
    assert.deepEqual(events, accepted ? ['receipt'] : []);
    assert.ok(urls.every(url => url === '/thank-you/'));
  }
});
