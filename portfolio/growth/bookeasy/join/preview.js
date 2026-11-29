(() => {
  'use strict';
  const form = document.getElementById('studio-contact');
  const name = document.getElementById('business-name');
  const type = document.getElementById('business-type');
  const previewName = document.getElementById('preview-business');
  const inline = document.getElementById('preview-inline');
  const previewService = document.getElementById('preview-service');
  const message = form?.elements.namedItem('message');
  const button = form?.querySelector('[type="submit"]');
  if (!form || !name || !type || !previewName || !previewService || !message || !button) return;
  const services = {barber:'תספורת',beauty:'טיפול טיפוח',clinic:'פגישה ראשונה',other:'בחירת שירות'};
  function preview(){
    previewName.textContent = name.value.trim().slice(0,70) || 'העסק שלכם';
    const service = services[type.value] || services.other;
    previewService.textContent = service + ' · תצוגה לדוגמה';
    if (inline) inline.textContent = 'תצוגה לדוגמה: ' + previewName.textContent + ' · ' + service;
  }
  name.addEventListener('input',preview);
  type.addEventListener('change',preview);
  form.addEventListener('reset',()=>setTimeout(preview));
  form.addEventListener('submit',()=>{
    message.value = 'בקשת הצטרפות לבוק איזי עבור ' + name.value.trim() + ' (' + type.selectedOptions[0].textContent + ').';
  },true);
  new MutationObserver(()=>{
    if (!button.disabled && button.textContent === 'שלחו פנייה') button.textContent = 'שלחו בקשת הצטרפות';
  }).observe(button,{childList:true});
  preview();
})();
