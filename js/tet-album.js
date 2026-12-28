(() => {
  const frame = document.querySelector('.tet-frame');
  const dialog = document.querySelector('.tet-viewer');
  const photos = [...frame.querySelectorAll('img')];
  const enlarged = dialog.querySelector('img');
  const caption = dialog.querySelector('.tet-navigation span');
  const [back, next] = dialog.querySelectorAll('.tet-navigation button');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let timer;

  function show(index) {
    current = (index + photos.length) % photos.length;
    photos.forEach((img, i) => img.classList.toggle('is-current', i === current));
    if (!dialog.open) return;
    const photo = photos[current];
    enlarged.src = photo.src;
    enlarged.alt = photo.alt;
    caption.textContent = `${current + 1} / ${photos.length} · ${photo.alt}`;
  }

  function schedule() {
    clearTimeout(timer);
    if (document.body.classList.contains('is-authenticated') || document.hidden || reduced.matches || dialog.open ||
        (matchMedia('(hover: hover)').matches && frame.matches(':hover'))) return;
    timer = setTimeout(() => {
      show(current + 1);
      schedule();
    }, 6000);
  }

  new MutationObserver(schedule).observe(document.body, {attributes: true, attributeFilter: ['class']});
  schedule();
  reduced.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', schedule);
  for (const event of ['mouseenter', 'mouseleave']) {
    frame.addEventListener(event, schedule);
  }

  frame.addEventListener('click', () => {
    dialog.showModal();
    show(current);
    schedule();
  });
  dialog.addEventListener('close', schedule);
  dialog.querySelector('.tet-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  back.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });
  let startX;
  enlarged.addEventListener('touchstart', event => {
    startX = event.touches.length === 1 ? event.touches[0].clientX : null;
  });
  enlarged.addEventListener('touchend', event => {
    if (startX == null) return;
    const dx = event.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 45) show(current - Math.sign(dx));
    startX = null;
  });
})();
