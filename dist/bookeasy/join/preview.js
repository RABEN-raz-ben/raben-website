(() => {
  'use strict';
  const form = document.getElementById('studio-contact');
  const businessName = document.getElementById('business-name');
  const businessType = document.getElementById('business-type');
  const previewName = document.getElementById('preview-business');
  const previewService = document.getElementById('preview-service');
  const message = form.elements.namedItem('message');
  const services = { barber: 'תספורת', beauty: 'טיפול טיפוח', clinic: 'פגישה ראשונה', other: 'בחירת שירות' };

  function updatePreview() {
    previewName.textContent = businessName.value.trim() || 'העסק שלכם';
    previewService.textContent = services[businessType.value] + ' · תצוגה לדוגמה';
  }

  businessName.addEventListener('input', updatePreview);
  businessType.addEventListener('change', updatePreview);
  form.addEventListener('reset', () => queueMicrotask(updatePreview));
  form.addEventListener('submit', () => {
    message.value = 'בקשת הצטרפות לבוק איזי עבור ' + businessName.value.trim() + ' (' + businessType.selectedOptions[0].textContent + ').';
  }, true);
  updatePreview();
})();
