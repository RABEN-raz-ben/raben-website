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
     plan.querySelector('.apply').href='/bookeasy/join/?plan='+plan.id+(total&&total.n>1?'&staff='+total.n:'');
   });
   document.querySelectorAll('a[data-default-plan]').forEach(a=>a.href='/bookeasy/join/'+(cost&&cost.n>1?'?staff='+cost.n:''));
 });
 document.querySelectorAll('.apply,[data-default-plan]').forEach(a=>a.addEventListener('click',e=>{
   if(!counter.checkValidity()){e.preventDefault();counter.reportValidity();counter.focus()}
 }));
 const times=document.querySelectorAll('.times button');
 times.forEach(btn=>btn.addEventListener('click',()=>{
   times.forEach(other=>other.setAttribute('aria-pressed',String(other===btn)));
   document.getElementById('chosen').textContent='בחרתם בשעה '+btn.textContent;
 }));
})();
