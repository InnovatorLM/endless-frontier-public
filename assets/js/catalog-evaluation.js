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
})();
