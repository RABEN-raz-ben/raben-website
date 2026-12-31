(() => {
 const team = window.BookEasyTeam;
 const note = document.getElementById('cost-note');
 const plans = document.querySelectorAll('.plan');
 const counter = document.getElementById('staff-count');
 team.bind(()=>{
   const cost = team.cost('basic');
   note.textContent = !cost ? team.error : cost.n > 1 ? 'המחירים כוללים תוספת של '+ ((cost.n-1)*20).toLocaleString('he-IL')+' ₪ לחודש עבור '+(cost.n-1===1?'עובד נוסף':(cost.n-1)+' עובדים נוספים')+'.' : '';
   note.classList.toggle('invalid',!cost);
   plans.forEach(plan=>{
     const total = team.cost(plan.id);
     plan.querySelector('[data-monthly]').textContent = total ? total.amount : '—';
     const staff = total && total.n>1 ? String(total.n) : '';
     plan.querySelector('.apply').href = plan.id === 'basic'
       ? 'https://bookeasy-intake.workspace-559234.chatgpt.site/' + (staff ? '?staff='+staff : '')
       : '/bookeasy/join/?plan='+plan.id+(staff ? '&staff='+staff : '');
   });
 });
 document.querySelectorAll('.apply').forEach(a=>a.addEventListener('click',e=>{
   if(!counter.checkValidity()){e.preventDefault();counter.reportValidity();counter.focus()}
 }));
 const times=document.querySelectorAll('.times button');
 times.forEach(btn=>btn.addEventListener('click',()=>{
   times.forEach(other=>other.setAttribute('aria-pressed',String(other===btn)));
   document.getElementById('chosen').textContent='בחרתם בשעה '+btn.textContent;
 }));
})();

// Reuse the desktop links so anchor navigation and Back work on every screen.
(() => {
  const toggle = document.querySelector('.menu-toggle');
  const header = toggle.closest('header');
  const mobile = matchMedia('(max-width: 800px)');
  const expanded = () => toggle.getAttribute('aria-expanded') === 'true';
  function close() {
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(!expanded())));
  header.querySelector('nav').addEventListener('click', close);
  document.addEventListener('pointerdown', e => { if (expanded() && !header.contains(e.target)) close(); });
  header.addEventListener('focusout', e => { if (expanded() && e.relatedTarget && !header.contains(e.relatedTarget)) close(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && expanded()) {
      close();
      toggle.focus();
    }
  });
  mobile.addEventListener('change', close);
})();

// Leave an already-painted photo undisturbed on a warm load.
const portrait = document.querySelector('.scene img');
if (!portrait.complete && portrait.decode && (window.bookEasyFullMotion || matchMedia('(prefers-reduced-motion: no-preference)')).matches) {
  portrait.setAttribute('data-loading', '');
  portrait.decode().then(() => {
    portrait.setAttribute('data-loaded', '');
    portrait.removeAttribute('data-loading');
  }).catch(() => portrait.removeAttribute('data-loading'));
}
