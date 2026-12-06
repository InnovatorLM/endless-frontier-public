(() => {
  const mast = document.querySelector('.frontier-mast');
  const menu = mast.querySelector('.mast-menu');
  const nav = mast.querySelector('.mast-links');
  const small = matchMedia('(max-width: 760px)');
  const sections = [...nav.querySelectorAll('a')].map(link => ({
    link, section: document.getElementById(link.hash.slice(1))
  }));

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.textContent = open ? '收起' : '菜单';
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
    for (const {link} of sections) {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(reflectSection);
  }
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', schedule, {passive: true});
  document.addEventListener('toggle', schedule, true);
  window.addEventListener('pageshow', schedule);
  window.addEventListener('frontier-entry-end', schedule);
  const scores = [...document.querySelectorAll('#score-table tbody tr')];
  const controls = document.querySelector('.score-tools');
  const toggleScores = controls.querySelector('button');
  function setScores(expanded) {
    let shown = 0;
    for (const row of scores) {
      row.hidden = !expanded && !row.hasAttribute('data-score-preview');
      if (!row.hidden) shown++;
    }
    controls.querySelector('.score-scope').textContent = '显示 ' + shown + ' / ' + scores.length + ' 项任务成绩';
    toggleScores.setAttribute('aria-expanded', String(expanded));
    toggleScores.textContent = expanded ? '收起成绩表' : '展开全部成绩';
  }
  setScores(false);
  controls.hidden = false;
  toggleScores.addEventListener('click', () => setScores(toggleScores.getAttribute('aria-expanded') !== 'true'));
  reflectSection();
})();
