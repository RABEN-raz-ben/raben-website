const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const read = path => readFileSync(join(__dirname, '..', 'dist', path), 'utf8');
const landing = read('bookeasy/index.html');
const joinPage = read('bookeasy/join/index.html');
const calculator = read('bookeasy/team.js');
for (const [id, monthly, setup] of [['basic',49,'570 ₪'],['plus',89,'1,690 ₪'],['premium',99,'החל מ־1,990 ₪']]) {
  test(id+' pricing, demo and join links', () => {
    const card = landing.split('id="'+id+'"')[1].split('</article>')[0];
    assert.ok(card.includes('data-monthly>'+monthly+'</span> ₪') && card.includes('הקמה '+setup));
    assert.ok(card.includes('href="/b/'+id+'"') && card.includes(id==='basic' ? 'href="https://bookeasy-intake.workspace-559234.chatgpt.site/"' : '/bookeasy/join/?plan='+id));
    assert.ok(joinPage.split('id="'+id+'-terms"')[1].split('</div>')[0].includes(monthly+' ₪ לחודש · הקמה '+setup));
    assert.ok(calculator.includes(id+": ["+monthly+", '"+setup+"']"));
    assert.ok(read('b/'+id+'/index.html').includes("connect-src 'none'"));
  });
}
test('worker rate applies to all plans', () => {
  for (const html of [landing, joinPage, read('assets/projects/bookeasy/demo/index.html')]) {
    assert.ok(html.includes('כולל עובד אחד. כל עובד נוסף: 20 ₪ לחודש, בכפוף להתאמת המערכת.'));
  }
  assert.ok(calculator.includes('base + (n - 1) * 20'));
});
