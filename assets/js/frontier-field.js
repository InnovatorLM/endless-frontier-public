/* A tilted accretion disk made of individually moving grains of light. */
(() => {
  const canvas = document.getElementById('frontier-field-canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const field = canvas.parentElement;
  const poster = field.querySelector('.field-poster');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const english = document.documentElement.lang === 'en';
  const tau = Math.PI * 2;
  const resolution = 128;
  const curveMask = resolution - 1;
  const roll = -.69, cosRoll = Math.cos(roll), sinRoll = Math.sin(roll);
  const palette = ['#815044', '#be7248', '#e39b61', '#ffc78c', '#ffe2ad', '#fff3d6', '#537f87', '#81b7b7', '#c2e0d9'];
  const batches = [];
  const pointer = { active: false, x: 0, y: 0 };
  const compactWidth = 520;
  const interactiveFrameInterval = 40;
  const idleFrameInterval = 66;
  const minimumVisibleFraction = .05;
  let width = 0, height = 0, density = 1, scale = 1;
  let entry = null, frame = 0, previous = 0, visible = false;
  let idle = null;
  let painted = false;
  let yaw = 0, pitch = 0;
  let seed;
  let paused = navigator.connection?.saveData === true;
  const glow = document.createElement('canvas');
  const glowCtx = glow.getContext('2d');

  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function scatter() {
    return random() + random() + random() - 1.5;
  }

  function smooth(t) {
    t = Math.min(1, Math.max(0, t));
    return t * t * (3 - 2 * t);
  }

  // Neighbouring paths share the same folds. The inner far side rises in an
  // arc above the dark centre; the near side crosses in front of it.
  function makePath(radius, arch, lane) {
    const x = new Float32Array(resolution), y = new Float32Array(resolution);
    const visibility = new Float32Array(resolution);
    for (let i = 0; i < resolution; i++) {
      const a = tau * i / resolution, c = Math.cos(a), s = Math.sin(a);
      let px, py;
      if (arch) {
        const lift = Math.max(0, -s);
        const r = radius + .006 * Math.sin(5 * a + lane * .26);
        px = r * c * (1 + .08 * lift) + .024 * lift;
        py = r * s * (s < 0 ? 1.05 : .49) - .014 + .009 * Math.sin(3 * a + radius * 23);
        visibility[i] = 1;
      } else {
        const r = radius * (1 + .037 * Math.sin(2 * a + 4 * radius))
          + .012 * Math.sin(4 * a - 16 * radius);
        px = r * c;
        py = r * s * .40 - .045 * Math.sin(2 * a + 3 * radius)
          - .023 * radius * Math.sin(3 * a - 10 * radius) + .012 * Math.sin(2 * a + radius * 17);
        const shadow = (px / .344) ** 2 + ((py + .035) / .34) ** 2;
        visibility[i] = s < 0 ? smooth((shadow - .85) / .35) : 1;
      }
      x[i] = px * cosRoll - py * sinRoll;
      y[i] = px * sinRoll + py * cosRoll;
    }
    return { x, y, visibility };
  }

  function buildCloud(compact) {
    seed = 68113;
    batches.length = 0;
    // Three opacity levels per hue let the canvas paint many grains per fill.
    for (const color of palette) {
      for (const alpha of [.25, .54, .90]) batches.push({color, alpha, grains: []});
    }
    const groups = [
      { lanes: 82, count: compact ? 12 : 26, type: 'disk' },
      { lanes: 23, count: compact ? 12 : 22, type: 'filament' },
      { lanes: 42, count: compact ? 16 : 32, type: 'arch' },
      { lanes: 9, count: compact ? 18 : 36, type: 'rim' },
      { lanes: 9, count: compact ? 16 : 30, type: 'crest' },
      { lanes: 32, count: compact ? 6 : 14, type: 'dust' }
    ];
    for (const {lanes, count, type} of groups) {
      const rim = type === 'rim', crest = type === 'crest', hot = rim || crest;
      const arch = type === 'arch' || rim, dust = type === 'dust', filament = type === 'filament' || crest;
      for (let lane = 0; lane < lanes; lane++) {
        const band = (lane + random()) / lanes;
        let radius = .335 + .645 * band;
        if (arch) radius = .315 + .195 * band ** 1.6;
        if (filament) radius = .388 + (lane % 5) * .045 + random() * .012;
        if (rim) radius = .354 + band * .025;
        if (crest) radius = .399 + (lane % 3) * .055 + random() * .009;
        if (dust) radius = .52 + .48 * band;
        const path = makePath(radius, arch, lane);
        const spread = hot ? .009 : dust ? .11 : arch ? .012 + band * .009 : filament ? .007 : .013 + .040 * band ** 2;
        const peak = arch ? Math.exp(-((band - .45) ** 2) / .038)
          : Math.exp(-((band - .25) ** 2) / .065);
        for (let n = 0; n < count; n++) {
          const phase = (n + random()) / count;
          // Most hot arc grains belong to the raised side, not a second full ring.
          const partialArc = arch && n % 5 !== 0;
          const start = partialArc ? .47 : filament ? -.07 : 0;
          const span = partialArc ? .57 : filament ? .64 : 1;
          const u = (start + phase * span + 1) % 1;
          const a = u * tau;
          const side = .5 + .5 * Math.cos(a + (arch ? -.38 : .64 + band * 2));
          const cool = Math.cos(a - .25) < -.43 && random() < (arch ? .20 : .12 + band * .35);
          const energy = .62 * peak + .68 * side + random() * .85 + (hot ? 1.22 : filament ? .52 : .09);
          const color = cool ? 6 + Math.min(2, Math.floor(energy * 1.35))
            : Math.min(5, Math.max(0, Math.floor(energy * 2.38) - (dust ? 1 : 0)));
          const light = random() + peak * .46 + (hot ? .81 : filament ? .46 : 0) - (dust ? .34 : 0);
          const level = light > .98 ? 2 : light > .46 ? 1 : 0;
          const grain = {path, phase, start, span, speed: (.0045 + .007 * (1 - band) + random() * .003) / span,
            jx: scatter() * spread, jy: scatter() * spread * 1.14,
            size: .55 + random() ** 2 * (dust ? 1.72 : 1.38) + (level === 2 ? .23 : 0),
            kick: .58 + random() * .89, delay: random() * .15, spin: 1.2 + random() * 2.5,
            dx: 0, dy: 0, vx: 0, vy: 0};
          batches[color * 3 + level].grains.push(grain);
        }
      }
    }
  }

  function draw(dt = 0) {
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!width || !height || entry === 0) return;
    const forming = entry !== null && entry < 1;
    const strength = forming ? smooth(entry / .075) : 1;
    const ox = width * .5, oy = height * .53;
    const radius = Math.min(116, Math.max(43, scale * .34));
    const radius2 = radius * radius;
    const damp = Math.exp(-12 * dt);
    const pixelScale = Math.max(.76, Math.min(1.38, scale / 270));
    for (const batch of batches) {
      ctx.fillStyle = batch.color;
      ctx.globalAlpha = batch.alpha * strength;
      for (const p of batch.grains) {
        p.phase += dt * p.speed;
        if (p.phase >= 1) p.phase -= 1;
        const u = (p.start + p.phase * p.span + 1) * resolution;
        const index = Math.floor(u), i = index & curveMask, next = (i + 1) & curveMask, f = u - index;
        const path = p.path;
        const edge = p.span === 1 ? 1 : Math.min(1, p.phase * 40, (1 - p.phase) * 40);
        const opacity = edge * (path.visibility[i] + f * (path.visibility[next] - path.visibility[i]));
        if (opacity < .04) continue;
        let x = (path.x[i] + f * (path.x[next] - path.x[i]) + p.jx) * scale;
        let y = (path.y[i] + f * (path.y[next] - path.y[i]) + p.jy) * scale;
        if (forming) {
          const delay = p.delay * .48;
          if (entry <= delay) continue;
          const t = (entry - delay) / (1 - delay);
          const rest = 1 - t;
          // Fast ejecta overshoot their orbits, then settle at the original coordinates.
          const travel = 1 - rest ** 3 + 4.2 * (p.kick - .35) * t * rest * rest;
          const angle = (p.spin - 1.95) * rest * rest;
          const c = Math.cos(angle), s = Math.sin(angle);
          const rx = (x * c - y * s) * travel;
          y = (x * s + y * c) * travel;
          x = rx;
        } else if (dt && (pointer.active || p.dx || p.dy)) {
          let tx = 0, ty = 0;
          const dx = ox + x - pointer.x, dy = oy + y - pointer.y;
          const dist2 = dx * dx + dy * dy;
          if (pointer.active && dist2 < radius2) {
            const distance = Math.sqrt(dist2);
            const push = (1 - distance / radius) ** 2 * p.kick * radius * .57 / Math.max(1, distance);
            tx = (dx - dy * .52) * push;
            ty = (dy + dx * .52) * push;
          }
          p.vx = (p.vx + (tx - p.dx) * 172 * dt) * damp;
          p.vy = (p.vy + (ty - p.dy) * 172 * dt) * damp;
          p.dx += p.vx * dt;
          p.dy += p.vy * dt;
          if (!pointer.active && Math.abs(p.dx) + Math.abs(p.dy) + Math.abs(p.vx) + Math.abs(p.vy) < .04) {
            p.dx = p.dy = p.vx = p.vy = 0;
          }
        }
        const size = p.size * pixelScale * Math.sqrt(opacity);
        ctx.fillRect(ox + x + p.dx - size * .5, oy + y + p.dy - size * .5, size, size);
      }
    }
    ctx.globalAlpha = 1;
    if (glowCtx) {
      // Only this frame's displaced grains emit light, including during recoil.
      glowCtx.clearRect(0, 0, glow.width, glow.height);
      glowCtx.drawImage(canvas, 0, 0, glow.width, glow.height);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.globalAlpha = .48;
      ctx.drawImage(glow, 0, 0, width, height);
      ctx.restore();
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = previous = 0;
  }

  function tilt(dt) {
    const targetYaw = pointer.active ? (pointer.x / width - .5) * 5 : 0;
    const targetPitch = pointer.active ? (.5 - pointer.y / height) * 5 : 0;
    if (!targetYaw && !targetPitch && !yaw && !pitch) return;
    const follow = 1 - Math.exp(-12 * dt);
    yaw += (targetYaw - yaw) * follow;
    pitch += (targetPitch - pitch) * follow;
    if (!pointer.active && Math.abs(yaw) + Math.abs(pitch) < .012) {
      yaw = pitch = 0;
      canvas.style.removeProperty('transform');
    } else {
      canvas.style.transform = 'perspective(850px) rotateY(' + yaw.toFixed(2) + 'deg) rotateX(' + pitch.toFixed(2) + 'deg)';
    }
  }

  function animate(now) {
    frame = 0;
    if (entry !== null || !canAnimate()) return;
    const interval = pointer.active || yaw || pitch ? interactiveFrameInterval : idleFrameInterval;
    const delta = previous ? now - previous : interval;
    if (delta >= interval) {
      const dt = Math.min(delta * .001, .08);
      tilt(dt);
      draw(dt);
      previous = now;
    }
    frame = requestAnimationFrame(animate);
  }

  function canAnimate() {
    return !paused && visible && !document.hidden && !reduced.matches;
  }

  function sync() {
    stop();
    if (!canAnimate()) {
      pointer.active = false;
      if (reduced.matches) field.classList.remove('field-ready');
      return;
    }
    if (entry !== null) return;
    if (field.classList.contains('field-ready')) {
      frame = requestAnimationFrame(animate);
    } else if (painted && idle === null) {
      const initialize = () => {
        idle = null;
        if (canAnimate()) resize();
      };
      idle = 'requestIdleCallback' in window
        ? requestIdleCallback(initialize, {timeout: 1500})
        : setTimeout(initialize, 80);
    }
  }

  function resize() {
    const box = field.getBoundingClientRect();
    const w = Math.round(box.width), h = Math.round(box.height);
    if (!w || !h) return;
    const compact = w < compactWidth;
    const pixelBudget = compact ? 240_000 : 520_000;
    const d = Math.min(1, devicePixelRatio || 1, Math.sqrt(pixelBudget / (w * h)));
    if (w === width && h === height && d === density) return;
    const rebuild = !batches.length || compact !== (width < compactWidth);
    width = w; height = h; density = d;
    pointer.active = false;
    scale = Math.min(width * .54, height * .68);
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    glow.width = Math.max(1, Math.round(w / 5));
    glow.height = Math.max(1, Math.round(h / 5));
    if (rebuild) buildCloud(compact);
    draw();
    field.classList.add('field-ready');
    sync();
  }

  canvas.addEventListener('frontier-entry-frame', ({detail}) => {
    if (detail !== null && !Number.isFinite(detail)) return;
    stop();
    pointer.active = false;
    if (detail === 0) {
      entry = 0;
      resize();
      yaw = pitch = 0;
      canvas.style.removeProperty('transform');
      for (const batch of batches) {
        for (const p of batch.grains) p.dx = p.dy = p.vx = p.vy = 0;
      }
    }
    entry = detail === null ? null : Math.min(1, Math.max(0, detail));
    draw();
    if (entry === null) sync();
  });

  function follow(event) {
    if (event.isPrimary === false || entry !== null || !canAnimate() || !width) return;
    if (event.pointerType === 'touch' && event.type !== 'pointerdown' && !event.buttons) return;
    const box = field.getBoundingClientRect();
    if (!box.width || !box.height) return;
    pointer.x = (event.clientX - box.left) * width / box.width;
    pointer.y = (event.clientY - box.top) * height / box.height;
    pointer.active = true;
  }

  const release = () => { pointer.active = false; };
  for (const type of ['pointerenter', 'pointermove', 'pointerdown']) field.addEventListener(type, follow, {passive:true});
  for (const type of ['pointerleave', 'pointercancel', 'lostpointercapture']) field.addEventListener(type, release, {passive:true});
  field.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') release(); }, {passive:true});
  window.addEventListener('blur', release);
  window.addEventListener('scroll', release, {passive:true});
  const toggle = document.querySelector('.field-motion');
  function syncControl() {
    if (!toggle) return;
    toggle.hidden = reduced.matches;
    const label = english
      ? (paused ? 'Play particle animation' : 'Pause particle animation')
      : (paused ? '播放粒子动画' : '暂停粒子动画');
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.classList.toggle('is-paused', paused);
  }
  toggle?.addEventListener('click', () => {
    paused = !paused;
    if (paused) field.dispatchEvent(new Event('field-pause'));
    else if (field.classList.contains('field-ready')) resize();
    syncControl();
    sync();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) width = 0;
    syncControl();
    sync();
  });
  syncControl();
  document.addEventListener('visibilitychange', sync);
  if ('IntersectionObserver' in window) new IntersectionObserver(([record]) => {
    visible = record.intersectionRatio >= minimumVisibleFraction;
    if (!visible) field.dispatchEvent(new Event('field-exit'));
    sync();
  }, {threshold: minimumVisibleFraction}).observe(field);
  else visible = true;
  function resizeLive() {
    if (field.classList.contains('field-ready') && (canAnimate() || entry !== null)) resize();
  }
  if ('ResizeObserver' in window) new ResizeObserver(resizeLive).observe(field);
  else window.addEventListener('resize', resizeLive, {passive:true});
  function posterReady() {
    painted = true;
    sync();
  }
  poster.decode().then(posterReady, posterReady);
})();
