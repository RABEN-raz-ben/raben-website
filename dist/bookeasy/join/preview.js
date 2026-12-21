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

  function showPlan() {
    document.body.dataset.plan = plan.value;
    const premium = plan.value === 'premium';
    document.getElementById('plan-name').textContent = premium ? 'BookEasy Premium' : 'BookEasy Basic';
    document.getElementById('basic-terms').hidden = premium;
    document.getElementById('premium-terms').hidden = !premium;
    title.innerHTML = premium ? 'נבנה לעסק שלכם <span class="highlight">אתר עם תורים</span>' : basic.title;
    intro.textContent = premium
      ? 'ספרו לנו מה תרצו להציג באתר ואיך הלקוחות מזמינים היום. צוות RABEN יחזור אליכם לאפיון ולהצעת מחיר אישית. התצוגה למטה מדגימה את רכיב ההזמנה בלבד.'
      : basic.intro;
    document.title = premium ? 'BookEasy Premium | הצעת מחיר אישית' : 'BookEasy Basic | בקשת הצטרפות';
    details.placeholder = premium ? 'למשל, גלריית עבודות, בחירת סוג רכב והמחשה של הטיפולים' : basic.hint;
    subject.value = premium ? 'הצעת מחיר לאתר עם BookEasy Premium' : 'בקשת הצטרפות ל־BookEasy Basic';
    submit.dataset.label = premium ? 'בקשו הצעת מחיר אישית' : 'שלחו בקשת הצטרפות';
    if (!submit.disabled) submit.textContent = submit.dataset.label;
    document.querySelectorAll('.top a').forEach(link => {
      link.href = '/bookeasy/#' + plan.value;
    });
    document.getElementById('plan-hint').textContent = premium
      ? 'הצעת מחיר אישית להקמה ולמנוי חודשי'
      : '29 ₪ לחודש לשנתיים מתחילת המנוי בתשלום';
    demo.href = premium ? '/bookeasy/wash/' : '/assets/projects/bookeasy/demo/';
    demo.textContent = premium ? 'לדמו Demo Wash' : 'לדמו המספרה';
    for (const option of plan.options) option.defaultSelected = option.value === plan.value;
  }

  plan.value = new URLSearchParams(location.search).get('plan') === 'premium' ? 'premium' : 'basic';
  plan.addEventListener('change', () => {
    showPlan();
    const url = new URL(location.href);
    url.searchParams.set('plan', plan.value);
    history.replaceState(history.state, '', url);
  });
  businessName.addEventListener('input', updatePreview);
  businessType.addEventListener('change', updatePreview);
  form.addEventListener('reset', () => queueMicrotask(() => { updatePreview(); showPlan(); }));
  form.addEventListener('submit', () => {
    const value = name => form.elements.namedItem(name).value.trim();
    message.value = [
      subject.value,
      'השירות המבוקש — ' + (plan.value === 'premium' ? 'אתר מותאם אישית עם מערכת תורים' : 'דף תורים לעסק'),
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
