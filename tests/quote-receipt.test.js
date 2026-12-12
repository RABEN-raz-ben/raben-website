const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../dist/thank-you/receipt.js'), 'utf8');

// Supply an inert test destination and intercept script appends inside the VM.
function visit({ hash = '#receipt', type = 'navigate', stored = 'receipt', enabled = true } = {}) {
  const scripts = [];
  const window = {};
  const urls = [];
  const context = {
    window, location: {hash, search: '?email=private', origin: 'https://example.invalid'},
    performance: {getEntriesByType: () => [{type}]},
    history: {replaceState: (_, __, url) => urls.push(url)},
    sessionStorage: {getItem: () => stored, removeItem: () => { stored = null; }},
    document: {createElement: () => ({}), head: {append: tag => scripts.push(tag)}}
  };
  vm.runInNewContext(enabled ? source.replace('const adsId = "";', 'const adsId = "test-only";') : source, context);
  return {stored, scripts, urls, events: window.dataLayer || []};
}
test('only a matching, fresh navigation can configure one page view', () => {
  const accepted = visit();
  assert.equal(accepted.stored, null);
  assert.equal(accepted.scripts.length, 1);
  assert.deepEqual(accepted.urls, ['/thank-you/']);
  const configs = accepted.events.filter(event => event[0] === 'config');
  assert.equal(configs.length, 1);
  assert.equal(configs[0][2].page_location, 'https://example.invalid/thank-you/');
  assert.equal(configs[0][2].page_referrer, '');
  assert.ok(!JSON.stringify(accepted.events).includes('private'));
  for (const opts of [{hash:''}, {stored:null}, {hash:'#other'}, {type:'reload'}, {type:'back_forward'}, {enabled:false}]) {
    assert.equal(visit(opts).scripts.length, 0);
  }
});
