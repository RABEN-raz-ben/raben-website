(() => {
  const plans = {
    basic: [49, '570 ₪'], plus: [89, '1,690 ₪'], premium: [99, 'החל מ־1,990 ₪']
  };
  const error = 'יש להזין מספר עובדים שלם וחיובי.';
  const field = document.getElementById('staff-count');
  const valid = n => Number.isSafeInteger(n) && n >= 1 && Number.isSafeInteger((n - 1) * 20 + 99);
  function cost(id) {
    const n = field.valueAsNumber;
    if (!valid(n)) return null;
    const [base, setup] = plans[id];
    const amount = (base + (n - 1) * 20).toLocaleString('he-IL');
    return {n,amount,label:'סה״כ ' + amount + ' ₪ לחודש · הקמה ' + setup};
  }
  function bind(update) {
    const initial = new URLSearchParams(location.search).get('staff');
    if (initial && /^\d+$/.test(initial) && valid(Number(initial))) {
      field.defaultValue = field.value = String(Number(initial));
    }
    const buttons = document.querySelectorAll('.team-counter [data-delta]');
    function refresh() {
      const n = field.valueAsNumber;
      field.setCustomValidity(valid(n) ? '' : error);
      buttons.forEach(btn=>{btn.disabled = (valid(n) && !valid(n+Number(btn.dataset.delta)))});
      update();
    }
    buttons.forEach(btn=>btn.addEventListener('click',()=>{
      const n = field.valueAsNumber;
      field.value = String(valid(n) ? n+Number(btn.dataset.delta) : 1);
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }));
    field.addEventListener('input',refresh);
    field.form?.addEventListener('reset',()=>queueMicrotask(refresh));
    window.addEventListener('pageshow',refresh);
    refresh();
  }
  window.BookEasyTeam = {cost,bind,error};
})();
