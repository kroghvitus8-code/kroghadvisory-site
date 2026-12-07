// Artikelsider: årstal, læselinje, header ved scroll og "Til toppen".
(() => {
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
  const progress = document.querySelector('.reading-progress');
  const header = document.querySelector('.site-header');
  let frame = 0;
  const update = () => {
    const top = window.scrollY;
    const range = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.transform = `scaleX(${range > 0 ? Math.min(1, Math.max(0, top / range)) : 0})`;
    if (header) header.classList.toggle('is-scrolled', top > 12);
    frame = 0;
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  update();
  const backTop = document.querySelector('.back-top');
  if (backTop) backTop.addEventListener('click', event => {
    event.preventDefault();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' });
    const heading = document.querySelector('h1');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
  });
})();
