/* Scroll-driven trace for #trace.
   Each .step is one recorded event of trajectory 1; data-calls gives the
   1-based tool-call range it covers. The .callstrip in the sticky aside holds
   one cell per tool call (46) and lights up as the steps scroll past. */

(() => {
  const root = document.getElementById('trace');
  if (!root) return;

  const steps = [...root.querySelectorAll('.step')];
  if (!steps.length) return;

  const strip = root.querySelector('.callstrip');
  const now = root.querySelector('[data-trace-now]');
  const total = root.querySelector('[data-trace-total]');

  const cells = [];
  if (strip) {
    const seq = strip.dataset.seq || '';
    strip.style.setProperty('--n', String(seq.length));
    const frag = document.createDocumentFragment();
    for (const c of seq) {
      const i = document.createElement('i');
      i.dataset.c = c;
      frag.appendChild(i);
      cells.push(i);
    }
    strip.appendChild(frag);
    if (total) total.textContent = String(seq.length);
  }

  const range = (s) => {
    const raw = s.dataset.calls;
    if (!raw) return null;
    const [a, b] = raw.split('-').map(Number);
    return [a, b || a];
  };

  let ticking = false;
  const disclosure = root.querySelector('.replay-details');

  function update() {
    ticking = false;
    if (disclosure && !disclosure.open) return;
    const line = innerHeight * 0.6;
    let cur = null;
    let hi = 0;
    for (const s of steps) {
      const on = s.getBoundingClientRect().top < line;
      s.classList.toggle('is-on', on);
      if (on) {
        cur = s;
        const r = range(s);
        if (r) hi = Math.max(hi, r[1]);
      }
    }
    const cr = cur ? range(cur) : null;
    for (let k = 0; k < cells.length; k++) {
      const n = k + 1;
      cells[k].classList.toggle('is-lit', n <= hi);
      cells[k].classList.toggle('is-cur', !!cr && n >= cr[0] && n <= cr[1]);
    }
    if (now) now.textContent = String(hi).padStart(2, '0');
  }

  const req = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };

  addEventListener('scroll', req, { passive: true });
  addEventListener('resize', req, { passive: true });
  disclosure?.addEventListener('toggle', req);
  update();
})();
