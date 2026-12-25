const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const copy = 'כולל עובד אחד. כל עובד נוסף: 20 ₪ לחודש, בכפוף להתאמת המערכת.';
const read = path => readFileSync(join(__dirname, '..', 'dist', path), 'utf8');
test('Basic worker pricing is consistent across landing, joining and demo', () => {
  const landing = read('bookeasy/index.html');
  assert.equal(landing.split(copy).length - 1, 2);
  assert.match(landing, /49 ₪ לחודש/);
  const joinPage = read('bookeasy/join/index.html');
  const basic = joinPage.split('id="basic-terms"')[1].split('id="premium-terms"')[0];
  assert.ok(basic.includes('49 ₪ לחודש') && basic.includes(copy));
  const premium = joinPage.split('id="premium-terms"')[1].split('</section>')[0];
  assert.ok(premium.includes('הצעת מחיר אישית') && !premium.includes(copy));
  const demo = read('assets/projects/bookeasy/demo/index.html');
  assert.ok(demo.includes('49 ₪ לחודש') && demo.includes(copy));
  assert.ok(read('bookeasy/join/preview.js').includes('49 ₪ לחודש לעובד אחד'));
});
