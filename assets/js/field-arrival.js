/* Keep both effects on a shared timeline within the hero artwork. */
(() => {
  const sky = document.getElementById('entry-sky');
  const ring = document.getElementById('frontier-field-canvas');
  const field = ring.parentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const impactAt = 650;
  const settleAt = 1550;
  let frame = 0;
  let start;
  let lastPaint;

  function send(canvas, name, detail) {
    canvas.dispatchEvent(new CustomEvent(name, {detail}));
  }

  function finish() {
    if (sky.hidden) return;
    cancelAnimationFrame(frame);
    send(sky, 'meteor-frame', null);
    send(ring, 'frontier-entry-frame', null);
    sky.hidden = true;
  }

  function paint(now) {
    if (start === undefined) start = now;
    const elapsed = now - start;
    if (elapsed >= settleAt) {
      finish();
      return;
    }
    if (lastPaint === undefined || now - lastPaint >= 40) {
      lastPaint = now;
      const x = field.clientWidth * .5;
      const y = field.clientHeight * .53;
      send(sky, 'meteor-frame', {elapsed, impactAt, x, y});
      if (elapsed >= impactAt) {
        send(ring, 'frontier-entry-frame', (elapsed - impactAt) / (settleAt - impactAt));
      }
    }
    frame = requestAnimationFrame(paint);
  }

  sky.addEventListener('frontier-entry-start', () => {
    if (document.hidden || motion.matches || !sky.hasAttribute('data-meteor-ready')) return;
    sky.hidden = false;
    start = lastPaint = undefined;
    send(ring, 'frontier-entry-frame', 0);
    frame = requestAnimationFrame(paint);
  }, {once: true});
  field.addEventListener('field-exit', finish);
  field.addEventListener('field-pause', finish);
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
  motion.addEventListener('change', () => { if (motion.matches) finish(); });
  window.addEventListener('pagehide', finish);
})();
