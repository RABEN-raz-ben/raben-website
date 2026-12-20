(() => {
  if (!document.body.classList.contains('bookeasy-landing') ||
      !('IntersectionObserver' in window) ||
      !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

  const observer = new IntersectionObserver((changes) => {
    for (const {target, isIntersecting} of changes) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      target.classList.add('bookeasy-arrived');
    }
  }, {threshold: .18});

  document.querySelectorAll('.hero .surface-preview, .plan, .plan-intro, .plan-shortcuts, .steps li, .common details, .footer')
    .forEach((element) => observer.observe(element));
})();
