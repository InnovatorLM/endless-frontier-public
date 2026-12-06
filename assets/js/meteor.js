/* The entry controller supplies time and the current particle-field origin. */
(() => {
  'use strict';
  const canvas = document.getElementById('entry-sky');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const defaultImpact = 650;
  const tau = Math.PI * 2;
  const clamp = t => Math.max(0, Math.min(1, t));
  const ease = t => { const v = clamp(t); return v * v * (3 - 2 * v); };
  let width = 0, height = 0, density = 0;
  let wake, bloom, stars, fragments;

  function makeWake() {
    // One texture for the flight and the vapour that lingers at impact.
    // Its origin is the joined tip of the two filaments, pointing along +x.
    const sheet = document.createElement('canvas');
    sheet.width = 600;
    sheet.height = 128;
    const p = sheet.getContext('2d');
    if (!p) return null;
    p.translate(8, 46);
    function ribbon(length, bend, spread, color, opacity) {
      const shade = p.createLinearGradient(0, 0, length, 0);
      shade.addColorStop(0, 'rgba(' + color + ',' + opacity + ')');
      shade.addColorStop(.18, 'rgba(' + color + ',' + opacity * .84 + ')');
      shade.addColorStop(.62, 'rgba(' + color + ',' + opacity * .55 + ')');
      shade.addColorStop(1, 'rgba(' + color + ',0)');
      p.fillStyle = shade;
      p.beginPath();
      p.moveTo(0, 0);
      p.bezierCurveTo(length * .20, -spread, length * .64, bend * .36 - spread, length, bend);
      p.bezierCurveTo(length * .64, bend * .36 + spread, length * .18, spread, 0, 0);
      p.fill();
    }
    // A wide, low-contrast amber sheath, with two sharper, separate coloured cores.
    ribbon(585, -19, 11, '237,145,81', .15);
    ribbon(482, 29, 9, '244,174,126', .13);
    ribbon(578, -22, 3.8, '255,189,127', .90);
    ribbon(466, 27, 2.8, '255,215,178', .83);
    ribbon(460, -14, 1.55, '255,246,218', .98);
    ribbon(371, 17, 1.12, '255,242,222', .93);
    ribbon(310, -4, 2.45, '255,228,178', .72);
    return sheet;
  }

  function makeBloom() {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 144;
    const p = sheet.getContext('2d');
    if (!p) return null;
    const g = p.createRadialGradient(72, 72, 0, 72, 72, 71);
    g.addColorStop(0, 'rgba(255,255,239,1)');
    g.addColorStop(.055, 'rgba(255,246,214,.98)');
    g.addColorStop(.16, 'rgba(255,207,142,.80)');
    g.addColorStop(.34, 'rgba(255,163,95,.35)');
    g.addColorStop(.65, 'rgba(220,113,63,.095)');
    g.addColorStop(1, 'rgba(192,92,49,0)');
    p.fillStyle = g;
    p.fillRect(0, 0, 144, 144);
    return sheet;
  }

  function prepare() {
    wake = makeWake();
    bloom = makeBloom();
    let seed = 239027;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    stars = Array.from({length: 64}, () => ({
      x: random(), y: random(), radius: .3 + random() ** 3 * .8, alpha: .20 + random() * .36
    }));
    const colors = ['#ffe9bd', '#fff4d7', '#f9c187', '#e49c65', '#bb7f59', '#aaccca'];
    fragments = Array.from({length: 91}, (_, i) => {
      const angle = i * 2.39996 + (random() - .5) * .48;
      const speed = 60 + random() ** 1.15 * 290;
      return {
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * .82,
        drag: 1.8 + random() * 2.2, gravity: 18 + random() * 44,
        delay: random() ** 2 * .10, life: .28 + random() * .54,
        trail: .030 + random() ** 2 * .105, size: .55 + random() ** 2 * 1.25,
        color: colors[i % 17 === 0 ? 5 : Math.floor(random() * 5)]
      };
    });
  }

  function halo(x, y, rx, ry, alpha) {
    if (!bloom || alpha < .002) return;
    ctx.globalAlpha = clamp(alpha);
    ctx.drawImage(bloom, x - rx, y - ry, rx * 2, ry * 2);
  }

  function burst(x, y, age, unit) {
    const flash = Math.exp(-age * 9);
    const reach = (31 + 59 * (1 - Math.exp(-age * 17))) * unit;
    halo(x, y, reach, reach * .84, flash * .92);
    for (const p of fragments) {
      const t = age - p.delay;
      if (t <= 0 || t >= p.life) continue;
      const tail = Math.max(0, t - p.trail * (1 - t / p.life * .48));
      const front = (1 - Math.exp(-p.drag * t)) / p.drag;
      const back = (1 - Math.exp(-p.drag * tail)) / p.drag;
      const trailX = x + p.vx * back * unit, leadX = x + p.vx * front * unit;
      const trailY = y + (p.vy * back + p.gravity * tail * tail) * unit;
      const leadY = y + (p.vy * front + p.gravity * t * t) * unit;
      const alpha = (1 - ease(t / p.life)) * .94;
      ctx.globalAlpha = alpha * .66;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * unit * .68;
      ctx.beginPath();
      ctx.moveTo(trailX, trailY);
      ctx.lineTo(leadX, leadY);
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const size = Math.max(.65, p.size * unit);
      ctx.fillRect(leadX - size / 2, leadY - size / 2, size, size);
    }
    halo(x, y, (4 + 13 * flash) * unit, (4 + 10 * flash) * unit, flash);
  }

  function paint(elapsed, impactTime, x, y) {
    const bounds = canvas.parentElement;
    const w = bounds.clientWidth, h = bounds.clientHeight;
    if (!w || !h) return;
    const d = Math.min(1, devicePixelRatio || 1, Math.sqrt(450_000 / (w * h)));
    if (w !== width || h !== height || d !== density) {
      width = w; height = h; density = d;
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    if (!stars) prepare();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const age = Math.max(0, (elapsed - impactTime) / 1000);
    const starLight = 1 - ease((elapsed - impactTime + 670) / 980);
    ctx.fillStyle = '#c9d5df';
    if (starLight > 0) for (const star of stars) {
      ctx.globalAlpha = star.alpha * starLight;
      ctx.fillRect(w * star.x, h * star.y, star.radius, star.radius);
    }

    const unit = Math.max(.7, Math.min(1.4, Math.min(w, h) / 590));
    const dx = Math.max(w * .11, w * .968 - x);
    const dy = -Math.max(h * .20, y - h * .095);
    const distance = Math.hypot(dx, dy);
    const nx = -dy / distance, ny = dx / distance, bow = distance * .061;
    const t = clamp(elapsed / impactTime);
    const u = 1 - (.78 * t + .22 * t * t);
    const hx = x + dx * u + nx * bow * u * (1 - u);
    const hy = y + dy * u + ny * bow * u * (1 - u);
    const angle = Math.atan2(dy + ny * bow * (1 - 2 * u), dx + nx * bow * (1 - 2 * u));
    const length = Math.min(distance * .73, Math.max(140, Math.min(425, w * .22 + h * .12)))
      * (.6 + .4 * ease(t / .75));
    const smoke = 1 - ease(age / .52);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    if (wake && smoke > 0) {
      const sx = length / 578;
      const sy = Math.max(.52, sx * 1.05) * (1 + age * .7);
      ctx.globalAlpha = smoke * (.72 + .28 * ease(t / .22));
      ctx.drawImage(wake, -8 * sx, -46 * sy, wake.width * sx, wake.height * sy);
    }
    if (elapsed < impactTime) {
      const head = .64 + t * .36;
      halo(0, 0, 16 * unit, 8.4 * unit, head);
      halo(0, 0, 6.5 * unit, 3.4 * unit, .94);
      ctx.globalAlpha = .97;
      ctx.fillStyle = '#fff6dc';
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.8 * unit, 1.15 * unit, 0, 0, tau);
      ctx.fill();
    }
    ctx.restore();
    if (elapsed >= impactTime) burst(x, y, age, unit);
    ctx.globalAlpha = 1;
  }

  canvas.addEventListener('meteor-frame', ({detail}) => {
    const impactTime = Number.isFinite(detail?.impactAt) && detail.impactAt > 0 ? detail.impactAt : defaultImpact;
    if (detail === null || (detail && detail.elapsed >= impactTime + 900)) {
      if (width || height) {
        canvas.width = canvas.height = 1;
        width = height = density = 0;
      }
      return;
    }
    if (!detail || !Number.isFinite(detail.elapsed) || !Number.isFinite(detail.x) || !Number.isFinite(detail.y)) return;
    paint(Math.max(0, detail.elapsed), impactTime, detail.x, detail.y);
  });
  canvas.dataset.meteorReady = '';
})();
