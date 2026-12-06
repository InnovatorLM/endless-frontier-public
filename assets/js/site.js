/* Navigation, table scrolling and the in-page contents on the research archive. */

(() => {
  const english = document.documentElement.lang === 'en';
  const head = document.querySelector('.site-head');
  if (head) {
    const onScroll = () => {
      head.classList.toggle('is-stuck', scrollY > 12);
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
  }

  // Give each detail page the same compact navigation as the catalogue homepage.
  if (head && !document.body.classList.contains('home')) {
    const nav = head.querySelector('.nav');

    const menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'detail-menu';
    menu.textContent = english ? 'Menu' : '菜单';
    nav.id = 'detail-navigation';
    menu.setAttribute('aria-controls', nav.id);
    menu.setAttribute('aria-expanded', 'false');
    nav.before(menu);
    nav.after(nav.querySelector('.nav-cta'));
    head.classList.add('detail-nav-ready');

    function setMenu(open) {
      menu.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    }
    menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
    document.addEventListener('pointerdown', event => {
      if (!head.contains(event.target)) setMenu(false);
    });
    head.addEventListener('focusout', event => {
      if (event.relatedTarget && !head.contains(event.relatedTarget)) setMenu(false);
    });
    matchMedia('(min-width: 761px)').addEventListener('change', event => {
      if (event.matches) setMenu(false);
    });
    head.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menu.focus();
      }
    });
  }

  const tableRegions = document.querySelectorAll('.score-scroll');
  for (const region of tableRegions) {
    const table = region.querySelector('table');
    const hint = document.createElement('p');
    hint.className = 'table-hint';
    hint.textContent = english ? 'Scroll horizontally to see the full table' : '左右滚动可查看完整表格';
    hint.hidden = true;
    region.before(hint);
    const update = () => {
      const overflow = region.scrollWidth > region.clientWidth + 1;
      hint.hidden = !overflow;
      if (overflow) {
        region.tabIndex = 0;
        region.setAttribute('role', 'region');
        region.setAttribute('aria-label', english ? 'Horizontally scrollable data table' : '可横向滚动的数据表格');
      } else {
        for (const attr of ['tabindex', 'role', 'aria-label']) region.removeAttribute(attr);
      }
    };
    update();
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(update);
      observer.observe(region);
      observer.observe(table);
    } else {
      addEventListener('resize', update, { passive: true });
    }
  }

  const indexLinks = [...document.querySelectorAll('.detail-index a[href^="#"]')];
  if (indexLinks.length) {
    const sections = indexLinks.map(link => document.getElementById(link.hash.slice(1)));
    let previous = -1;
    let scheduled = false;
    const update = () => {
      scheduled = false;
      const top = (head?.offsetHeight || 0) + 48;
      let current = 0;
      sections.forEach((section, i) => {
        if (section && section.getBoundingClientRect().top <= top) current = i;
      });
      if (current === previous) return;
      if (previous >= 0) indexLinks[previous].removeAttribute('aria-current');
      indexLinks[current].setAttribute('aria-current', 'location');
      previous = current;
    };
    update();
    addEventListener('scroll', () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(update);
    }, { passive: true });
  }

})();
