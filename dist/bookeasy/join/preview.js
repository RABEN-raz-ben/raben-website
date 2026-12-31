(() => {
  'use strict';
  const form = document.getElementById('studio-contact');
  const businessName = document.getElementById('business-name');
  const businessType = document.getElementById('business-type');
  const previewName = document.getElementById('preview-business');
  const previewService = document.getElementById('preview-service');
  const subject = form.elements.namedItem('subject');
  const message = form.elements.namedItem('message');
  const services = { barber: 'תספורת', beauty: 'טיפול טיפוח', clinic: 'פגישה ראשונה', wash: 'שטיפת רכב', other: 'בחירת שירות' };

  function updatePreview() {
    previewName.textContent = businessName.value.trim() || 'העסק שלכם';
    previewService.textContent = services[businessType.value] + ' · תצוגה לדוגמה';
  }

  const plan = form.elements.namedItem('plan');
  const title = document.getElementById('join-title');
  const intro = document.querySelector('.join-head .lede');
  const details = form.elements.namedItem('business_details');
  const submit = form.querySelector('button[type=submit]');
  const demo = document.getElementById('plan-demo');
  const basic = { title: title.innerHTML, intro: intro.textContent, hint: details.placeholder };

  const staff = document.getElementById('staff-count');
  const hint = document.getElementById('plan-hint');
  const basicIntake = document.getElementById('basic-intake');
  const intakeUrl = () => 'https://bookeasy-intake.workspace-559234.chatgpt.site/' + (staff.validity.valid && staff.valueAsNumber>1 ? '?staff='+staff.valueAsNumber : '');
  function updateCost() {
    basicIntake.href = intakeUrl();
    const total = window.BookEasyTeam.cost(plan.value);
    hint.textContent = total ? total.label : window.BookEasyTeam.error;
    const headline = document.querySelector('#'+plan.value+'-terms strong');
    headline.textContent = total ? total.label.replace('סה״כ ','') : 'בחרו מספר עובדים לחישוב המחיר';
    document.querySelectorAll('.top a').forEach(link=>{
      link.href = '/bookeasy/' + (total && total.n>1 ? '?staff='+total.n : '')+'#'+plan.value;
    });
  }
  window.BookEasyTeam.bind(updateCost);
  function showPlan() {
    document.body.dataset.plan = plan.value;
    const premium = plan.value === 'premium';
    document.getElementById('plan-name').textContent = premium ? 'BookEasy Premium' : 'BookEasy Basic';
    document.getElementById('basic-terms').hidden = plan.value !== 'basic';
    document.getElementById('premium-terms').hidden = !premium;
    title.innerHTML = premium ? 'נבנה לעסק שלכם <span class="highlight">אתר עם תורים</span>' : basic.title;
    intro.textContent = premium
      ? 'ספרו לנו מה תרצו להציג באתר. נחזור אליכם לאפיון ולהצעת מחיר אישית.'
      : basic.intro;
    document.title = premium ? 'BookEasy Premium | הצעת מחיר אישית' : 'BookEasy Basic | בקשת הצטרפות';
    details.placeholder = premium ? 'למשל, עמוד אודות, גלריית עבודות והמלצות לקוחות' : basic.hint;
    subject.value = premium ? 'הצעת מחיר לאתר עם BookEasy Premium' : 'בקשת הצטרפות ל־BookEasy Basic';
    submit.dataset.label = premium ? 'בקשו הצעת מחיר אישית' : 'שלחו בקשת הצטרפות';
    if (!submit.disabled) submit.textContent = submit.dataset.label;

    const plus = plan.value === 'plus';
    document.getElementById('plus-terms').hidden = !plus;
    if (plus) {
      document.getElementById('plan-name').textContent = 'BookEasy Plus';
      title.textContent = 'דף נחיתה עם מערכת תורים';
      intro.textContent = 'ספרו לנו על העסק והשירותים שתרצו להציג. למטה תוכלו לראות דוגמה לרכיב התורים.';
      document.title = subject.value = 'בקשת הצטרפות ל־BookEasy Plus';
    }
    updateCost();
    demo.href = '/b/'+plan.value;
    demo.textContent = 'להדגמה של '+document.getElementById('plan-name').textContent;
    for (const option of plan.options) option.defaultSelected = option.value === plan.value;
  }

  const requested = new URLSearchParams(location.search).get('plan');
  if (!['plus','premium'].includes(requested) && !form.hasAttribute('data-preview')) {
    location.replace(intakeUrl());
    return;
  }
  if (!form.hasAttribute('data-preview')) plan.querySelector('[value="basic"]').remove();
  plan.value = ['plus','premium'].includes(requested) ? requested : 'basic';
  plan.addEventListener('change', () => {
    showPlan();
    const url = new URL(location.href);
    url.searchParams.set('plan', plan.value);
    if (staff.validity.valid) url.searchParams.set('staff', staff.value);
    history.replaceState(history.state, '', url);
  });
  staff.addEventListener('input', () => {
    if (!staff.validity.valid) return;
    const url = new URL(location.href);
    url.searchParams.set('staff',staff.value);
    history.replaceState(history.state,'',url);
  });
  businessName.addEventListener('input', updatePreview);
  businessType.addEventListener('change', updatePreview);
  form.addEventListener('reset', () => queueMicrotask(() => { updatePreview(); showPlan(); }));
  form.addEventListener('submit', () => {
    const value = name => form.elements.namedItem(name).value.trim();
    message.value = [
      subject.value,
      'מספר עובדים כולל — '+staff.value, hint.textContent,
      'השירות המבוקש — ' + (plan.value === 'premium' ? 'אתר מותאם אישית עם מערכת תורים' : plan.value === 'plus' ? 'דף נחיתה עם תורים' : 'דף תורים לעסק'),
      'שם העסק — ' + businessName.value.trim(),
      'סוג העסק — ' + businessType.selectedOptions[0].textContent,
      'איש קשר — ' + value('name'),
      'מייל לחזרה — ' + value('email'),
      'טלפון — ' + (value('phone') || 'לא נמסר'),
      '',
      'פירוט הבקשה',
      details.value.trim() || 'לא נמסרו פרטים נוספים'
    ].join('\n');
  }, true);
  showPlan();
  updatePreview();
})();
