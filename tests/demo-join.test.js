const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');

const routes = {
  'b/basic': 'https://bookeasy-intake.workspace-559234.chatgpt.site/',
  'assets/projects/bookeasy/demo': 'https://bookeasy-intake.workspace-559234.chatgpt.site/',
  'b/plus': '/bookeasy/join/?plan=plus',
  'bookeasy/demo': '/bookeasy/#plans',
  ...Object.fromEntries(['b/premium','b/premium/services','b/premium/gallery','b/premium/about','bookeasy/wash'].map(p=>[p,'/bookeasy/join/?plan=premium']))
};
for (const [route, url] of Object.entries(routes)) {
  test('Signup is present and plan-specific at /'+route,()=>{
    const html=readFileSync(join(__dirname,'..','dist',route,'index.html'),'utf8');
    assert.equal(html.match(/class="be-action"/g)?.length,1);
    assert.ok(html.includes('class="be-action" href="'+url+'"'));
    assert.ok(html.includes('הלוגו והצבעים <span>שלכם</span>'));
    for(const extension of ['css','js']) assert.ok(html.includes('/bookeasy/demo/join.'+extension));
  });
}
