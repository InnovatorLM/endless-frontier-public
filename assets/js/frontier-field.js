/* The hero plays pre-rendered clips and keeps its cover until playback starts. */
(() => {
  const loop = document.getElementById('frontier-field-video');
  const intro = document.getElementById('frontier-field-intro');
  const field = loop.parentElement;
  const toggle = document.querySelector('.field-motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 760px)');
  const english = document.documentElement.lang === 'en';
  const navigation = performance.getEntriesByType('navigation')[0]?.type;
  const minimumVisibleFraction = .05;
  let paused = navigator.connection?.saveData === true;
  let visible = !('IntersectionObserver' in window);
  let loaded = document.readyState === 'complete';
  let active = !paused && !reduced.matches && navigation !== 'back_forward' &&
    (!location.hash || location.hash === '#top') ? intro : loop;

  function canPlay() {
    return loaded && visible && !document.hidden && !paused && !reduced.matches && !active.error;
  }

  function updateControl() {
    const label = english
      ? (paused ? 'Play particle animation' : 'Pause particle animation')
      : (paused ? '播放粒子动画' : '暂停粒子动画');
    toggle.hidden = reduced.matches || (active === loop && Boolean(loop.error));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.classList.toggle('is-paused', paused);
  }

  function show(video) {
    intro.classList.toggle('is-showing', video === intro);
    loop.classList.toggle('is-showing', video === loop);
    field.classList.toggle('field-ready', Boolean(video));
  }

  function startLoop() {
    if (active !== intro) return;
    active = loop;
    if (loop.error) show(null);
    updateControl();
    sync();
  }

  function loadSource(video) {
    video.src = compact.matches ? video.dataset.srcCompact : video.dataset.src;
  }

  function sync() {
    const video = active;
    if (!canPlay()) {
      intro.pause();
      loop.pause();
      return;
    }
    if (!video.hasAttribute('src')) loadSource(video);
    if (!video.paused) return;
    video.play().catch(error => {
      if (active !== video || !canPlay() || error.name !== 'NotAllowedError') return;
      paused = true;
      updateControl();
    });
  }

  intro.addEventListener('playing', () => {
    if (active !== intro || !canPlay()) return;
    show(intro);
    if (!loop.hasAttribute('src')) {
      loop.preload = 'auto';
      loadSource(loop);
    }
  });
  intro.addEventListener('ended', startLoop);
  intro.addEventListener('error', startLoop);
  loop.addEventListener('playing', () => { if (canPlay()) show(loop); });
  loop.addEventListener('error', () => {
    if (active === loop) show(null);
    updateControl();
  });

  toggle.addEventListener('click', () => {
    paused = !paused;
    updateControl();
    sync();
  });
  reduced.addEventListener('change', () => {
    updateControl();
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => active.pause());
  window.addEventListener('pageshow', sync);
  window.addEventListener('load', () => {
    loaded = true;
    sync();
  }, {once: true});
  if ('IntersectionObserver' in window) new IntersectionObserver(([record]) => {
    visible = record.intersectionRatio >= minimumVisibleFraction;
    sync();
  }, {threshold: minimumVisibleFraction}).observe(field);
  updateControl();
  sync();
})();
