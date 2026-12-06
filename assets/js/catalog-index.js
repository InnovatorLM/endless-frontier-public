(() => {
  const catalog = document.querySelector('.catalog-index');
  if (!catalog) return;

  const nav = catalog.querySelector('.catalog-nav');
  const links = [...nav.querySelectorAll('[data-catalog-link]')];
  const families = catalog.querySelectorAll('[data-catalog-family]');
  const total = catalog.querySelector('[data-catalog-total]');
  const all = links[0];

  function countText(packs, tasks) {
    return packs + ' 个样例包 · ' + tasks + ' 道任务';
  }

  function show(link) {
    const selection = link.hash.slice(1);
    let packCount = 0;
    let taskCount = 0;

    for (const family of families) {
      const includeFamily = link === all || selection === family.id;
      let packs = 0;
      let tasks = 0;
      for (const entry of family.querySelectorAll('[data-catalog-domain]')) {
        entry.hidden = !includeFamily && entry.dataset.catalogDomain !== selection;
        if (entry.hidden) continue;
        packs++;
        tasks += Number(entry.dataset.tasks);
      }
      family.hidden = packs === 0;
      family.querySelector('[data-catalog-subtotal]').textContent = countText(packs, tasks);
      packCount += packs;
      taskCount += tasks;
    }
    total.textContent = countText(packCount, taskCount);
    for (const item of links) {
      if (item === link) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    }
  }

  function restoreFromLocation() {
    show(links.find(link => link.hash === location.hash) || all);
  }

  nav.addEventListener('click', event => {
    const link = event.target.closest('[data-catalog-link]');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey) return;

    // Update the visible rows before following an anchor that might be hidden.
    show(link);
    if (location.hash !== link.hash) {
      try {
        history.pushState(null, '', link.hash);
      } catch {
        return; // A restricted browser can still follow the native anchor.
      }
    }
    event.preventDefault();
    if (catalog.querySelector('.catalog-heading').getBoundingClientRect().bottom < 64) {
      catalog.scrollIntoView({ behavior: 'instant' });
    }
  });

  window.addEventListener('hashchange', restoreFromLocation);
  restoreFromLocation();
})();
