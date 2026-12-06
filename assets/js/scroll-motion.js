/* The HTML always contains the finished page and the exact numeric values. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !window.IntersectionObserver || !Element.prototype.animate) return;

  const pending = new Set(document.querySelectorAll('[data-reveal]'));
  const playing = new Map();
  const observer = new IntersectionObserver(enterViewport, {threshold: [0, .4]});

  function settle(target) {
    if (!target) return;
    observer.unobserve(target);
    pending.delete(target);
    target.removeAttribute('data-count-pending');
    const state = playing.get(target);
    if (!state) return;
    state.motion.cancel();
    cancelAnimationFrame(state.frame);
    if (state.count) state.count.replaceChildren(state.value);
    playing.delete(target);
  }

  function play(target, delay) {
    settle(target);
    const motion = target.animate([
      {opacity: 0, transform: 'translateY(18px)'},
      {opacity: 1, transform: 'translateY(0)'}
    ], {duration: 520, delay, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'backwards'});
    const count = target.querySelector('[data-count]');
    const state = {motion, count};
    playing.set(target, state);
    if (!count) {
      motion.onfinish = () => settle(target);
      return;
    }

    state.value = count.textContent;
    const total = Number(state.value);
    const original = document.createElement('span');
    original.className = 'count-final';
    original.textContent = state.value;
    const display = document.createElement('span');
    display.className = 'count-frame';
    display.setAttribute('aria-hidden', 'true');
    display.textContent = '0';
    count.replaceChildren(original, display);
    const start = performance.now() + delay;
    function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - start) / 1000));
      if (progress === 1) {
        settle(target);
        return;
      }
      const value = String(Math.round(total * (1 - (1 - progress) ** 3)));
      if (value !== display.textContent) display.textContent = value;
      state.frame = requestAnimationFrame(tick);
    }
    state.frame = requestAnimationFrame(tick);
  }

  function enterViewport(entries) {
    const siblings = new Map();
    for (const entry of entries) {
      const target = entry.target;
      if (!pending.has(target) || !entry.isIntersecting || !entry.boundingClientRect.height) continue;
      const fits = entry.boundingClientRect.height <= innerHeight;
      if (fits && target.hasAttribute('data-count-pending') && entry.intersectionRatio < .4) continue;
      if (reduced.matches || target.matches(':focus-within')) {
        settle(target);
        continue;
      }
      const group = target.parentElement;
      const order = group.hasAttribute('data-stagger') ? siblings.get(group) || 0 : 0;
      siblings.set(group, order + 1);
      play(target, Math.min(order, 2) * 100);
    }
  }

  // Reading via an anchor, a filter or the keyboard takes priority over an entrance.
  function showDestination() {
    const destination = document.getElementById(location.hash.slice(1));
    if (destination) settle(destination.closest('[data-reveal]') || destination.querySelector('[data-reveal]'));
  }
  function showVisible(scope) {
    for (const target of scope.querySelectorAll('[data-reveal]')) {
      const box = target.getBoundingClientRect();
      if (box.height && box.top < innerHeight && box.bottom > 0) settle(target);
    }
  }
  function start() {
    if (reduced.matches) return;
    for (const target of pending) {
      if (target.querySelector('[data-count]')) target.setAttribute('data-count-pending', '');
      observer.observe(target);
    }
    showDestination();
    if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') showVisible(document);
  }
  document.addEventListener('focusin', event => settle(event.target.closest('[data-reveal]')));
  document.querySelector('.catalog-nav')?.addEventListener('click', event => {
    if (event.target.closest('[data-catalog-link]')) showVisible(document.querySelector('.catalog-index'));
  });
  window.addEventListener('hashchange', showDestination);
  window.addEventListener('pageshow', event => { if (event.persisted) showVisible(document); });
  function finishPlaying() {
    for (const target of playing.keys()) settle(target);
  }
  window.addEventListener('beforeprint', finishPlaying);
  reduced.addEventListener('change', event => {
    if (event.matches) {
      observer.disconnect();
      for (const target of pending) settle(target);
      finishPlaying();
    }
  });

  if (document.documentElement.classList.contains('intro-arrival')) {
    window.addEventListener('frontier-entry-end', start, {once: true});
  } else {
    start();
  }
})();
