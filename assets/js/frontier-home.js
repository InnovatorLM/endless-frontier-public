(() => {
  const mast = document.querySelector('.frontier-mast');
  const menu = mast.querySelector('.mast-menu');
  const nav = mast.querySelector('.mast-links');
  const small = matchMedia('(max-width: 840px)');
  const sections = [...nav.querySelectorAll('a[href^="#"]')].map(link => ({
    link, section: document.getElementById(link.hash.slice(1))
  })).filter(({section}) => section);
  const english = document.documentElement.lang === 'en';

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.textContent = english ? (open ? 'Close' : 'Menu') : (open ? '收起' : '菜单');
  }

  function sizeMenu() {
    menu.hidden = !small.matches;
    setMenu(false);
  }

  mast.dataset.menuReady = '';
  sizeMenu();
  small.addEventListener('change', sizeMenu);
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  mast.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('click', event => {
    if (!mast.contains(event.target) && nav.classList.contains('is-open')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setMenu(false);
      menu.focus();
    }
  });

  let frame = 0;
  let current;
  function reflectSection() {
    frame = 0;
    const line = mast.offsetHeight + 35;
    let active;
    for (const entry of sections) {
      const bounds = entry.section.getBoundingClientRect();
      if (bounds.top <= line && bounds.bottom > line) active = entry.link;
    }
    const height = document.documentElement.scrollHeight;
    if (height > window.innerHeight + 2 && Math.ceil(window.scrollY + window.innerHeight) >= height - 2) {
      active = sections[sections.length - 1].link;
    }
    if (active === current) return;
    current?.removeAttribute('aria-current');
    active?.setAttribute('aria-current', 'location');
    current = active;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(reflectSection);
  }
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', schedule, {passive: true});
  document.addEventListener('toggle', schedule, true);
  window.addEventListener('pageshow', schedule);
  reflectSection();
})();

(() => {
  const sky = document.getElementById('entry-sky');
  const field = sky.parentElement;
  const poster = field.querySelector('.field-poster');
  const toggle = document.querySelector('.field-motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = performance.getEntriesByType('navigation')[0]?.type;
  if (reduced.matches || navigator.connection?.saveData || navigation === 'back_forward') return;
  const directory = new URL('.', document.currentScript.src);

  function script(name) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = new URL(name, directory).href;
      tag.fetchPriority = 'low';
      tag.onload = resolve;
      tag.onerror = reject;
      document.head.append(tag);
    });
  }

  function canStart() {
    const {top, bottom} = field.getBoundingClientRect();
    return !document.hidden && !reduced.matches && !toggle.classList.contains('is-paused') &&
      (!location.hash || location.hash === '#top') && bottom > 0 && top < innerHeight;
  }

  async function start() {
    if (!canStart()) return;
    try {
      await Promise.all([script('meteor.js?v=20261207-perf'), script('field-arrival.js?v=20261207-perf')]);
    } catch {
      return;
    }
    if (canStart()) sky.dispatchEvent(new Event('frontier-entry-start'));
  }

  function startWhenIdle() {
    if ('requestIdleCallback' in window) requestIdleCallback(start, {timeout: 1200});
    else setTimeout(start, 0);
  }

  poster.decode().then(startWhenIdle, startWhenIdle);
})();
