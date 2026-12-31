const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');
const read = path => readFileSync(join(__dirname,'..','dist',path),'utf8');
const landing = read('bookeasy/index.html');
const bundle = read('bookeasy/sandbox/demo.js');
test('generic calls to action and navigation lead to comparison; each plan still has its own form', () => {
 const header = landing.split('<header class="bar">')[1].split('</header>')[0];
 const footer = landing.split('<section class="invitation">')[1].split('</section>')[0];
 assert.match(header, /class="primary" href="#plans">הצטרפו אלינו/);
 assert.match(footer, /class="primary" href="#plans"/);
 assert.doesNotMatch(header+footer, /bookeasy\/join|data-default-plan/);
 for (const target of ['how','plans','faq']) assert.match(header,new RegExp('href="#'+target+'"'));
 assert.ok(landing.includes('class="apply" href="https://bookeasy-intake.workspace-559234.chatgpt.site/"'));
 for (const plan of ['plus','premium']) assert.match(landing,new RegExp('class="apply" href="/bookeasy/join/\\?plan='+plan+'"'));
});
test('staff price updates preserve selected plan and do not redirect header or footer', () => {
 const plans=['basic','plus','premium'].map(id=>({id,price:{},link:{},querySelector(s){return s==='.apply'?this.link:this.price}}));
 const link = {href:'#plans'};
 const note={classList:{toggle(){}},textContent:''};
 const counter={checkValidity:()=>true};
 const team={cost:id=>({n:3,amount:({basic:49,plus:89,premium:99}[id]+40)}),bind(fn){fn()}};
 const menu={closest:()=>({querySelector:()=>({addEventListener(){}}),addEventListener(){},contains:()=>true}),getAttribute:()=>null,addEventListener(){}};
 const document={querySelectorAll:s=>s==='.plan'?plans:s==='a[data-default-plan]'?[link]:[],getElementById:id=>id==='cost-note'?note:counter,querySelector:s=>s==='.menu-toggle'?menu:{complete:true},addEventListener(){}};
 vm.runInNewContext(read('bookeasy/catalog.js'), {window:{BookEasyTeam:team},document,matchMedia:()=>({addEventListener(){}})});
 assert.equal(link.href,'#plans');
 for (const p of plans){assert.equal(p.link.href,p.id==='basic'?'https://bookeasy-intake.workspace-559234.chatgpt.site/?staff=3':'/bookeasy/join/?plan='+p.id+'&staff=3');assert.equal(+p.price.textContent,{basic:89,plus:129,premium:139}[p.id])}
});
test('all hosted barber variants use shared demo-only brand note and comparison exits', () => {
 assert.equal((bundle.match(/className:"demo-brand-note"/g)||[]).length,3);
 assert.equal((bundle.match(/className:"booking-brand-note"/g)||[]).length,1);
 assert.equal((bundle.match(/href:[du]\+"\/bookeasy\/#plans",children:"השוואת מסלולים"/g)||[]).length,3);
 assert.doesNotMatch(bundle,/bookeasy\/join\/\?plan=(basic|plus|premium)/);
 assert.match(bundle,/t&&\(0,Ma.jsxs\)\("div",\{className:"booking-brand-note"/);
 for (const route of ['basic','plus','premium','premium/about','premium/gallery','premium/services']) {
  const page=read('b/'+route+'/index.html');
  assert.match(page,/sandbox\/demo\.js\?v=13/);
  assert.match(page,/sandbox\/styles\.css\?v=7/);
  assert.match(page,/connect-src 'none'/);
 }
 assert.equal((read('bookeasy/wash/index.html').match(/class="wash-brand-note"/g)||[]).length,2);
 assert.match(read('assets/projects/bookeasy/demo/index.html'),/class="container-shell studio-brand-note"/);
});
test('the response-time promise appears after provider-confirmed submission', () => {
 for (const path of ['contact.js','bookeasy/contact.js']) {
  const s=read(path);
  const confirmed=s.indexOf('if (!response.ok || result?.ok !== true) throw');
  const success=s.indexOf('תודה שפניתם אלינו!');
  assert.ok(confirmed>=0&&success>confirmed);
  assert.match(s.slice(success,success+300),/24–48 שעות/);
  assert.doesNotMatch(s.slice(0,confirmed),/24–48 שעות/);
 }
 assert.match(read('thank-you/index.html'),/24–48 שעות/);
});
