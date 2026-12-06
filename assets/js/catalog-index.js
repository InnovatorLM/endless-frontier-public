(() => {
  const catalog = document.querySelector('.catalog-index');
  if (!catalog) return;

  const nav = catalog.querySelector('.catalog-nav');
  const links = [...nav.querySelectorAll('[data-catalog-link]')];
  const all = links[0];
  const allResults = catalog.querySelector('[data-catalog-all]');
  const allEntries = allResults.querySelector('.catalog-entries');
  const total = catalog.querySelector('[data-catalog-total]');
  const english = document.documentElement.lang === 'en';

  function astraRank(entry) {
    let passes = 0;
    let attempts = 0;
    for (const score of entry.querySelectorAll('.catalog-scores > li')) {
      if (score.querySelector('span').textContent.trim() !== 'Astra 6.2') continue;
      const [passed, tried] = score.querySelector('strong').textContent.split('/').map(Number);
      passes += passed;
      attempts += tried;
    }
    if (!attempts) return 4;
    if (passes === attempts) return 3;
    if (passes === 0) return 2;
    return passes === 1 ? 0 : 1;
  }

  const families = [...catalog.querySelectorAll('[data-catalog-family]')].map(section => {
    const list = section.querySelector('.catalog-entries');
    const entries = [...list.querySelectorAll('[data-catalog-domain]')]
      .map(item => ({ item, rank: astraRank(item) }))
      .sort((a, b) => a.rank - b.rank);
    return { section, list, entries };
  });
  const rankedEntries = families.flatMap(family => family.entries)
    .sort((a, b) => a.rank - b.rank);
  let showingAll;

  function countText(packs, tasks) {
    if (!english) return packs + ' 个样例包 · ' + tasks + ' 道任务';
    return packs + (packs === 1 ? ' sample pack' : ' sample packs') + ' · ' +
      tasks + (tasks === 1 ? ' task' : ' tasks');
  }

  function show(link) {
    const selection = link.hash.slice(1);
    const showAll = link === all;
    if (showAll !== showingAll) {
      allResults.hidden = !showAll;
      if (showAll) {
        allEntries.append(...rankedEntries.map(({item}) => item));
      } else {
        for (const { list, entries } of families) {
          list.append(...entries.map(({item}) => item));
        }
      }
      showingAll = showAll;
    }
    let showOnlyRoadmap = false;
    let packCount = 0;
    let taskCount = 0;

    for (const { section, list, entries } of families) {
      const includeFamily = showAll || selection === section.id;
      const roadmap = section.querySelector('[data-catalog-roadmap]');
      const selectedRoadmap = Boolean(roadmap && roadmap.id === selection);
      if (roadmap) roadmap.hidden = !includeFamily && !selectedRoadmap;
      if (selectedRoadmap) showOnlyRoadmap = true;
      let packs = 0;
      let tasks = 0;
      for (const { item } of entries) {
        item.hidden = !includeFamily && item.dataset.catalogDomain !== selection;
        if (item.hidden) continue;
        packs++;
        tasks += Number(item.dataset.tasks);
      }
      section.hidden = packs === 0 && !selectedRoadmap;
      section.querySelector('.catalog-column-heads').hidden = showAll || selectedRoadmap;
      list.hidden = showAll || selectedRoadmap;
      const subtotal = section.querySelector('[data-catalog-subtotal]');
      subtotal.hidden = showAll;
      subtotal.textContent =
        selectedRoadmap ? (english ? 'Coming soon' : '即将推出') : countText(packs, tasks);
      packCount += packs;
      taskCount += tasks;
    }
    total.textContent = showOnlyRoadmap
      ? (english ? 'Antibody design · In development' : '抗体设计 · 筹备中')
      : countText(packCount, taskCount);
    for (const item of links) {
      if (item === link) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    }
  }

  function restoreFromLocation() {
    const link = links.find(item => item.hash === location.hash);
    if (link || showingAll === undefined || !location.hash || location.hash === '#datasets') {
      show(link || all);
    }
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

  for (const shortcut of document.querySelectorAll('[data-catalog-shortcut]')) {
    const link = links.find(item => item.hash === shortcut.hash);
    shortcut.addEventListener('click', event => {
      if (!link || event.button !== 0 || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey) return;
      event.preventDefault();
      link.click();
    });
  }

  window.addEventListener('hashchange', restoreFromLocation);
  restoreFromLocation();
})();
