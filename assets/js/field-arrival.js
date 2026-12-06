/* The meteor flies across the viewport, then the live hero ring forms around
   the same impact point. Both renderers follow this single playback clock. */
(() => {
  const page = document.documentElement;
  const curtain = document.querySelector('.entry-curtain');
  const sky = curtain?.querySelector('#entry-sky');
  const ring = document.getElementById('frontier-field-canvas');
  const field = ring?.parentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!sky?.hasAttribute('data-meteor-ready') || !field) {
    page.classList.remove('intro-cover');
    delete page.dataset.entryPending;
    return;
  }

  const impactAt = 1250;
  const settleAt = 3050;
  let run = null;
  let frame = 0;
  let elapsed = 0;
  let previous;
  let lastFormation;

  function send(canvas, name, detail) {
    canvas.dispatchEvent(new CustomEvent(name, {detail}));
  }

  function finish(event) {
    if (!run) return;
    run.abort();
    run = null;
    cancelAnimationFrame(frame);
    send(ring, 'frontier-entry-frame', null);
    send(sky, 'meteor-frame', null);
    page.classList.remove('intro-cover', 'intro-arrival');
    curtain.style.removeProperty('--entry-shade');
    if (event?.type !== 'pagehide' && event?.type !== 'hashchange') {
      window.scrollTo({top: 0, behavior: 'instant'});
    }
    window.dispatchEvent(new Event('frontier-entry-end'));
  }

  function paint(now) {
    if (!run || document.hidden) return;
    if (previous !== undefined && now - previous < 27) {
      frame = requestAnimationFrame(paint);
      return;
    }
    if (previous !== undefined) elapsed += Math.min(100, Math.max(0, now - previous));
    previous = now;

    const target = field.getBoundingClientRect();
    const x = target.left + target.width * .5;
    // In a short viewport the ring may sit below the fold. Keep the meteor visible.
    const y = Math.min(curtain.clientHeight - 24, Math.max(24, target.top + target.height * .53));
    const fade = Math.min(1, Math.max(0, (elapsed - impactAt + 270) / 780));
    curtain.style.setProperty('--entry-shade', String(1 - fade * fade * (3 - 2 * fade)));
    send(sky, 'meteor-frame', {elapsed, impactAt, x, y});
    const formation = Math.min(1, Math.max(0, (elapsed - impactAt) / (settleAt - impactAt)));
    if (formation !== lastFormation) {
      send(ring, 'frontier-entry-frame', formation);
      lastFormation = formation;
    }
    if (formation === 1) finish();
    else frame = requestAnimationFrame(paint);
  }

  function resumeWhenVisible() {
    cancelAnimationFrame(frame);
    previous = undefined;
    if (!document.hidden) frame = requestAnimationFrame(paint);
  }

  function startIfPending() {
    const pending = page.hasAttribute('data-entry-pending');
    delete page.dataset.entryPending;
    page.classList.remove('intro-cover');
    if (!pending || motion.matches || document.querySelector('.field-motion.is-paused')) return;
    run = new AbortController();
    const {signal} = run;
    lastFormation = 0;
    page.classList.add('intro-cover', 'intro-arrival');
    // An intro can start with a section fragment only on reload. Replace that
    // destination so the browser lands on the hero when the viewport unlocks.
    if (location.hash && location.hash !== '#top') location.replace('#top');

    for (const type of ['wheel', 'touchmove', 'pointerdown', 'pagehide']) {
      window.addEventListener(type, finish, {signal, passive: true});
    }
    window.addEventListener('keydown', event => {
      if (['Escape', 'Tab', 'Enter', ' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(event.key)) finish();
    }, {signal});
    window.addEventListener('hashchange', event => { if (location.hash !== '#top') finish(event); }, {signal});
    field.addEventListener('field-pause', finish, {signal});
    motion.addEventListener('change', () => { if (motion.matches) finish(); }, {signal});
    document.addEventListener('visibilitychange', resumeWhenVisible, {signal});
    send(ring, 'frontier-entry-frame', 0);
    resumeWhenVisible();
  }

  if (field.classList.contains('field-ready')) startIfPending();
  else {
    page.classList.remove('intro-cover');
    field.addEventListener('frontier-field-ready', startIfPending, {once: true});
  }
})();
