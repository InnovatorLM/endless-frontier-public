/* FreeCAD STEP wireframe viewer for the ALE sample page.
   Data: assets/data/asmN.js — edge segments read from
   assembly_00N/solution/gold/machine.step (CARTESIAN_POINT -> VERTEX_POINT -> EDGE_CURVE),
   snapped to a 5 mm grid for public preview by _tools/cad_coarsen.py. */

(() => {
  const host = document.getElementById('cad');
  if (!host) return;

  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const readout = host.querySelector('[data-cad-readout]');
  const tabs = document.getElementById('cad-tabs');
  const caption = document.getElementById('cad-name');
  const base = host.dataset.base || '../assets/data/';
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const spinButton = host.querySelector('[data-cad-view="spin"]');

  const HOME = { yaw: -0.72, elev: 0.66, zoom: 1 };
  const cache = new Map();
  let geo = null;
  let W = 0, H = 0, dpr = 1;
  let yaw = HOME.yaw, elev = HOME.elev, zoom = HOME.zoom;
  let drag = null;
  let spin = false;
  let visible = true;
  let raf = 0;
  let token = 0;

  const fmt = (n) => Number(n).toLocaleString('en-US');

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = r.width;
    H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (!geo || !W) return;

    const [bx, by, bz] = geo.bbox;
    const cx = bx / 2, cy = by / 2, cz = bz / 2;
    const ce = Math.cos(elev), se = Math.sin(elev);
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const diag = Math.hypot(bx, by);
    const pad = 34;
    const s = Math.min((W - pad * 2) / diag, (H - pad * 2) / (diag * se + bz * ce)) * zoom;
    const ox = W / 2, oy = H / 2;

    const px = (x, y) => ox + ((x - cx) * ca - (y - cy) * sa) * s;
    const py = (x, y, z) => oy - (((x - cx) * sa + (y - cy) * ca) * se + (z - cz) * ce) * s;

    /* floor grid under the machine footprint */
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(148,166,187,.19)';
    ctx.beginPath();
    const div = 10;
    for (let k = 0; k <= div; k++) {
      const gx = (bx * k) / div, gy = (by * k) / div;
      ctx.moveTo(px(gx, 0), py(gx, 0, 0));
      ctx.lineTo(px(gx, by), py(gx, by, 0));
      ctx.moveTo(px(0, gy), py(0, gy, 0));
      ctx.lineTo(px(bx, gy), py(bx, gy, 0));
    }
    ctx.stroke();

    /* machine edges */
    const c = geo.coords;
    ctx.strokeStyle = 'rgba(244,172,115,.73)';
    ctx.beginPath();
    for (let i = 0; i < c.length; i += 6) {
      ctx.moveTo(px(c[i], c[i + 1]), py(c[i], c[i + 1], c[i + 2]));
      ctx.lineTo(px(c[i + 3], c[i + 4]), py(c[i + 3], c[i + 4], c[i + 5]));
    }
    ctx.stroke();
  }

  function geometryFor(n) {
    if (cache.has(n)) return cache.get(n);
    // Directly opened HTML cannot fetch a local JSON file. Its equivalent script
    // assigns the geometry to the individual script element, avoiding global state.
    const data = location.protocol === 'file:' ? new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = base + 'asm' + n + '.js';
      script.onload = () => { resolve(script.geometry); script.remove(); };
      script.onerror = () => { reject(new Error('Model file unavailable')); script.remove(); };
      document.head.appendChild(script);
    }) : fetch(base + 'asm' + n + '.json').then(response => {
      if (!response.ok) throw new Error('Model file unavailable');
      return response.json();
    });
    const request = data.then(model => {
      if (!Array.isArray(model?.coords) || !Array.isArray(model.bbox)) throw new Error('Invalid model data');
      const divisor = model.unit === '0.1mm' ? 10 : 1;
      const {coords, ...meta} = model;
      return {coords: Float32Array.from(coords, v => v / divisor), bbox: meta.bbox, meta};
    }).catch(error => {
      cache.delete(n);
      throw error;
    });
    cache.set(n, request);
    return request;
  }

  async function load(n) {
    const my = ++token;
    if (readout) readout.textContent = '读取模型中…';
    const d = await geometryFor(n);
    if (my !== token) return;
    geo = d;
    const m = d.meta;
    if (readout) {
      readout.textContent =
        'STEP 原始 ' + fmt(m.src_edges != null ? m.src_edges : m.edges) + ' 条边 · ' +
        fmt(m.src_verts != null ? m.src_verts : m.verts) + ' 个顶点 · ' +
        d.bbox.map((v) => Math.round(v)).join(' × ') + ' mm' +
        (m.grid ? ' · 预览精度 ' + m.grid + ' mm' : '');
    }
    draw();
  }

  function select(n, push) {
    geo = null;
    draw();
    if (tabs) {
      tabs.querySelectorAll('button[data-idx]').forEach((b) => {
        const active = b.dataset.idx === String(n);
        b.setAttribute('aria-selected', String(active));
        b.tabIndex = active ? 0 : -1;
      });
      const btn = tabs.querySelector('button[data-idx="' + n + '"]');
      if (btn) host.setAttribute('aria-labelledby', btn.id);
      if (caption && btn && btn.dataset.name) caption.textContent = btn.dataset.name;
    }
    const pending = load(String(n));
    const selectedToken = token;
    pending.catch(() => {
      if (!readout || selectedToken !== token) return;
      readout.textContent = '模型文件读取失败，请再次选择此模型重试。';
    });
    if (push) {
      const u = new URL(location.href);
      u.searchParams.set('m', n);
      try { history.replaceState(null, '', u); } catch { /* Some browsers restrict file URLs. */ }
    }
  }

  function tick() {
    raf = 0;
    if (!spin || !visible) return;
    if (!drag) {
      yaw += 0.0024;
      draw();
    }
    raf = requestAnimationFrame(tick);
  }

  function kick() {
    if (!raf && spin && visible) raf = requestAnimationFrame(tick);
  }

  function setSpin(on) {
    spin = on;
    spinButton.setAttribute('aria-pressed', String(on));
    if (on) kick();
  }

  motionPreference.addEventListener('change', e => { if (e.matches) setSpin(false); });
  function adjust(view) {
    if (view === 'spin') return setSpin(!spin);
    setSpin(false);
    if (view === 'left' || view === 'right') yaw += view === 'left' ? -.2 : .2;
    if (view === 'up' || view === 'down') elev = Math.max(.05, Math.min(1.5, elev + (view === 'up' ? .15 : -.15)));
    if (view === 'in' || view === 'out') zoom = Math.max(.6, Math.min(4, zoom * (view === 'in' ? 1.2 : 1/1.2)));
    if (view === 'reset') { yaw = HOME.yaw; elev = HOME.elev; zoom = HOME.zoom; }
    draw();
  }

  host.addEventListener('click', e => {
    const button = e.target.closest('[data-cad-view]');
    if (button) adjust(button.dataset.cadView);
  });

  /* interaction: drag to orbit, ctrl/⌘ + wheel (or pinch) to zoom, double-click to reset.
     Plain wheel scrolls the page as usual. */
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, yaw, elev };
    setSpin(false);
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.008;
    elev = Math.max(0.05, Math.min(1.5, drag.elev + (e.clientY - drag.y) * 0.006));
    draw();
  });
  const end = () => {
    drag = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoom = Math.max(0.6, Math.min(4, zoom * (e.deltaY > 0 ? 0.9 : 1.1)));
      draw();
    },
    { passive: false }
  );
  canvas.addEventListener('dblclick', () => adjust('reset'));

  if (tabs) {
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-idx]');
      if (b) select(b.dataset.idx, true);
    });
    const choices = [...tabs.querySelectorAll('[role=tab]')];
    tabs.addEventListener('keydown', e => {
      let next = choices.indexOf(e.target);
      if (next < 0) return;
      switch (e.key) {
        case 'ArrowLeft': next = (next - 1 + choices.length) % choices.length; break;
        case 'ArrowRight': next = (next + 1) % choices.length; break;
        case 'Home': next = 0; break;
        case 'End': next = choices.length - 1; break;
        default: return;
      }
      e.preventDefault();
      choices[next].focus();
      select(choices[next].dataset.idx, true);
    });
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      kick();
    }).observe(host);
  }

  let rt = 0;
  addEventListener(
    'resize',
    () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        size();
        draw();
      }, 120);
    },
    { passive: true }
  );

  size();
  const q = new URLSearchParams(location.search).get('m');
  select(/^[5-9]$/.test(q || '') ? q : '5', false);
  kick();
})();
