(() => {
  'use strict';

  // On a narrow screen the same subjects are available in a native picker.
  // The original links own filtering and history in both layouts.
  const navigation = document.querySelector('#datasets .catalog-nav');
  const links = [...navigation.querySelectorAll('[data-catalog-link]')];
  const picker = document.createElement('select');
  const label = document.createElement('label');
  label.className = 'catalog-picker';
  label.append(navigation.getAttribute('aria-label'), picker);
  function option(link) {
    return new Option(link.firstChild.textContent.trim() + ' · ' + link.querySelector('span').textContent, link.hash);
  }
  picker.add(option(links[0]));
  for (const section of navigation.querySelectorAll('.catalog-nav-group')) {
    const family = section.querySelector('.catalog-nav-family');
    const group = document.createElement('optgroup');
    group.label = family.firstChild.textContent.trim();
    group.append(option(family));
    for (const domain of section.querySelectorAll('.catalog-nav-options a')) group.append(option(domain));
    picker.append(group);
  }
  navigation.append(label);
  navigation.classList.add('has-picker');
  function syncSelection() {
    picker.value = navigation.querySelector('[aria-current="true"]').hash;
  }
  picker.addEventListener('change', () => links.find(link => link.hash === picker.value).click());
  navigation.addEventListener('click', syncSelection);
  window.addEventListener('hashchange', syncSelection);
  syncSelection();

  const replay = document.querySelector('.evaluation-replay');
  function revealReplay() {
    if (location.hash === '#trace') replay.open = true;
  }
  document.querySelector('a[href="#trace"]').addEventListener('click', () => { replay.open = true; });
  window.addEventListener('hashchange', revealReplay);
  revealReplay();

  // Keep model columns usable with a pointer, touch, or the keyboard when
  // the full comparison does not fit. Only overflow gets scroll controls.
  const frame = document.querySelector('#evaluation .table-frame');
  const bar = document.createElement('span');
  bar.className = 'score-scroll';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function scrollButton(direction, name) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = direction < 0 ? '←' : '→';
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-controls', 'score-table');
    button.addEventListener('click', () => {
      frame.scrollBy({left: Math.round(frame.clientWidth * .75) * direction, behavior: motion.matches ? 'instant' : 'smooth'});
    });
    bar.append(button);
    return button;
  }
  const previous = scrollButton(-1, '查看成绩表左侧列');
  const next = scrollButton(1, '查看成绩表右侧列');
  document.querySelector('#evaluation .score-tools').append(bar);
  function reflectOverflow() {
    const remaining = frame.scrollWidth - frame.clientWidth;
    bar.hidden = remaining <= 1;
    previous.disabled = frame.scrollLeft <= 1;
    next.disabled = frame.scrollLeft >= remaining - 1;
  }
  frame.addEventListener('scroll', reflectOverflow, {passive: true});
  if ('ResizeObserver' in window) new ResizeObserver(reflectOverflow).observe(frame);
  else window.addEventListener('resize', reflectOverflow, {passive: true});
  reflectOverflow();
})();
