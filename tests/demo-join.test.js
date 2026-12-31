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

test('The catalog and each demo show the same signup label and offer', () => {
  const read = route => readFileSync(join(__dirname,'..','dist',route,'index.html'),'utf8');
  const catalog = read('bookeasy');
  const offers = {Basic:'דף תורים ממותג', Plus:'דף נחיתה עם תורים', Premium:'הצעת מחיר אישית'};
  for (const [route,url] of Object.entries(routes)) {
    const demo = read(route);
    if (url.endsWith('#plans')) {
      assert.ok(demo.includes('href="'+url+'">לבחירת מסלול</a>'));
      continue;
    }
    const name = url.includes('premium') ? 'Premium' : url.includes('plus') ? 'Plus' : 'Basic';
    const expected = 'href="'+url+'"><span>להצטרפות ל־<bdi dir="ltr">'+name+'</bdi></span><small>'+offers[name]+'</small></a>';
    assert.ok(demo.includes('data-tier="'+name.toLowerCase()+'"'));
    assert.ok(demo.includes(expected), route);
    assert.ok(catalog.includes(expected), name);
  }
});

test('Catalog signup buttons share one style and demo banners match their demo links', () => {
  const css = path => readFileSync(join(__dirname,'..','dist','bookeasy',path),'utf8');
  const catalog = css('plans.css');
  const banner = css('demo/join.css');
  assert.doesNotMatch(catalog, /--signup/);
  assert.match(catalog, /\.plan-actions \.apply \{[^}]*background: #fff;[^}]*color: #152b40;/);
  for (const id of ['basic','plus','premium']) {
    const plan = catalog.split('#'+id+' {')[1].split('}')[0];
    const demo = banner.split('[data-tier="'+id+'"]{')[1].split('}')[0];
    const primary = id==='premium' ? catalog.split(':where(#premium) .plan-actions .primary {')[1].split('}')[0] : plan;
    const color = primary.match(/(?:--plan-color|background-color): (#[a-f0-9]+)/)[1];
    assert.ok(demo.includes('--signup:'+color+';'),id);
    assert.ok(demo.includes('--signup-hover:'+plan.match(/--demo-hover: (#[a-f0-9]+)/)[1]),id);
    if (id==='premium') assert.ok(demo.includes(primary.match(/linear-gradient\([^)]+\)/)[0]));
  }
});
