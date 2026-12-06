(() => {
  const tree = document.querySelector('[data-science-tree]');
  if (!tree) return;

  const stage = tree.querySelector('.science-tree-stage');
  const graphic = tree.querySelector('.science-tree-graphic');
  const replay = tree.querySelector('.science-tree-replay');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 900px)');
  const branches = [...tree.querySelectorAll('[data-tree-branch]')].map(details => ({
    details,
    name: details.querySelector('summary').textContent.trim(),
    fields: [...details.querySelectorAll('[data-tree-field]')].map(item => ({
      item,
      name: item.querySelector('h3').textContent.trim(),
      available: Boolean(item.querySelector('[data-tree-sample]')),
    })),
  }));
  const radians = degrees => degrees * Math.PI / 180;
  const firstAngle = radians(-157);
  const lastAngle = radians(-23);
  let animations = [];
  let nodes = [];
  let paths = [];
  let glints = [];
  let selectedField;
  let drawn = false;

  function svg(tag, attrs, parent) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    parent.append(element);
    return element;
  }

  function stopGrowth() {
    for (const animation of animations) animation.cancel();
    animations = [];
  }

  function grow() {
    stopGrowth();
    if (reduced.matches || document.hidden || !graphic.animate) return;

    animations = paths.map(({ element, delay }) => element.animate([
      { strokeDasharray: '1 1', strokeDashoffset: '1' },
      { strokeDasharray: '1 1', strokeDashoffset: '0' },
    ], { duration: 520, delay, easing: 'cubic-bezier(.18,.68,.26,1)', fill: 'backwards' }));
    for (const { element, delay } of nodes) {
      animations.push(element.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 230, delay: delay + 335, fill: 'backwards',
      }));
    }
    for (const { element, delay } of glints) {
      animations.push(element.animate([
        { strokeDashoffset: '1', opacity: 0 },
        { opacity: .8, offset: .3 },
        { strokeDashoffset: '0', opacity: 0 },
      ], { duration: 430, delay: delay + 200 }));
    }
  }

  function updateSelection() {
    for (const { branch, field, element } of nodes) {
      const selected = branch.details.open && (field ? field === selectedField : !selectedField);
      element.setAttribute('aria-pressed', String(selected));
    }
  }

  function select(branch, field) {
    selectedField?.item.removeAttribute('data-current-field');
    selectedField = field;
    branch.details.open = true;
    if (field) {
      field.item.setAttribute('data-current-field', '');
      field.item.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    } else if (compact.matches) {
      branch.details.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    updateSelection();
  }

  function draw() {
    stopGrowth();
    graphic.replaceChildren();
    paths = [];
    nodes = [];
    glints = [];
    const small = compact.matches;
    const width = small ? 490 : 860;
    const height = small ? 348 : 500;
    const leafRadius = small ? 197 : 322;
    const branchRadius = small ? 113 : 168;
    const root = { x: width / 2, y: height - (small ? 58 : 70), angle: radians(-90) };
    const coord = (angle, radius) => ({
      x: root.x + radius * Math.cos(angle), y: root.y + radius * Math.sin(angle), angle,
    });
    const point = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    const at = ({ x, y }) => point(x, y);
    graphic.setAttribute('viewBox', `0 0 ${width} ${height}`);

    for (const radius of [branchRadius, leafRadius]) {
      svg('path', {
        class: 'science-tree-arc',
        d: `M${at(coord(firstAngle, radius))} A${radius} ${radius} 0 0 1 ${at(coord(lastAngle, radius))}`,
        'aria-hidden': 'true',
      }, graphic);
    }

    const links = svg('g', { 'aria-hidden': 'true' }, graphic);
    const labels = svg('g', {}, graphic);

    // The archive's radial layout places leaves along an arc and averages their angles for each branch.
    const gap = .46;
    const segments = branches.reduce((count, branch) => count + branch.fields.length, 0);
    const steps = segments - 1 + gap * (branches.length - 1);
    const step = (lastAngle - firstAngle) / steps;
    let cursor = firstAngle;

    function connect(parent, node, available, stem, delay) {
      // Aim the Bézier handles along the parent branch and the leaf's radial direction.
      const dx = node.x - parent.x;
      const dy = node.y - parent.y;
      const reach = Math.hypot(dx, dy) * .5;
      const start = stem
        ? point(parent.x + dx * .3, parent.y + dy * .3)
        : point(parent.x + Math.cos(parent.angle) * reach, parent.y + Math.sin(parent.angle) * reach);
      const end = point(node.x - Math.cos(node.angle) * reach, node.y - Math.sin(node.angle) * reach);
      const d = `M${at(parent)} C${start} ${end} ${at(node)}`;
      const element = svg('path', {
        class: stem ? 'science-tree-link science-tree-stem' : 'science-tree-link',
        pathLength: 1,
        d,
      }, links);
      if (available) element.setAttribute('data-available', '');
      paths.push({ element, delay });
      if (available && !stem) {
        const glint = svg('path', { class: 'science-tree-glint', d, pathLength: 1, 'stroke-dasharray': '.09 .91' }, links);
        glints.push({ element: glint, delay });
      }
    }

    function addNode(branch, field, position, delay) {
      const name = field?.name ?? branch.name;
      const available = field ? field.available : branch.fields.some(item => item.available);
      const element = svg('g', {
        class: 'science-tree-node',
        tabindex: '0',
        role: 'button',
        'aria-label': name,
        transform: `translate(${at(position)})`,
      }, labels);
      element.setAttribute(field ? 'data-field' : 'data-branch', '');
      if (available) element.setAttribute('data-available', '');
      svg('title', {}, element).textContent = name;
      svg('circle', { r: field ? 13 : 19, fill: 'transparent' }, element);
      svg('circle', { class: 'node-ring', r: field ? 4.5 : 8 }, element);
      if (available) svg('circle', { class: 'node-dot', r: field ? 1.7 : 3 }, element);
      const direction = Math.cos(position.angle);
      const center = !field || Math.abs(direction) < .37;
      const leafLabelY = center ? (direction > .08 ? -25 : -11) : 4;
      const branchLabelY = Math.abs(direction) < .14 ? 20 : (small ? 24 : 27);
      const text = svg('text', {
        x: center ? 0 : direction < 0 ? -10 : 10,
        y: field ? leafLabelY : branchLabelY,
        'text-anchor': center ? 'middle' : direction < 0 ? 'end' : 'start',
      }, element);
      text.textContent = field?.item.dataset.treeLabel ?? name;
      element.addEventListener('click', () => select(branch, field));
      element.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        select(branch, field);
      });
      nodes.push({ branch, field, element, delay });
    }

    for (const branch of branches) {
      const angle = cursor + (branch.fields.length - 1) * step / 2;
      const position = coord(angle, branchRadius);
      const delay = 80 + Math.abs(angle - root.angle) * 130;
      connect(root, position, branch.fields.some(field => field.available), true, delay);
      addNode(branch, null, position, delay);
      for (const field of branch.fields) {
        const leaf = coord(cursor, leafRadius);
        const leafDelay = delay + 420 + Math.abs(cursor - angle) * 170;
        connect(position, leaf, field.available, false, leafDelay);
        addNode(branch, field, leaf, leafDelay);
        cursor += step;
      }
      cursor += gap * step;
    }

    const badge = svg('g', { class: 'science-tree-root', 'aria-hidden': 'true' }, labels);
    svg('circle', { cx: root.x, cy: root.y, r: 12 }, badge);
    svg('circle', { cx: root.x, cy: root.y, r: 4 }, badge);
    svg('text', { x: root.x, y: root.y + 37 }, badge).textContent = tree.dataset.scienceTree;
    drawn = true;
    updateSelection();
  }

  for (const branch of branches) {
    branch.details.querySelector('summary').addEventListener('click', () => {
      selectedField?.item.removeAttribute('data-current-field');
      selectedField = null;
    });
    branch.details.addEventListener('toggle', updateSelection);
  }

  stage.hidden = false;
  replay.hidden = reduced.matches || !graphic.animate;
  replay.addEventListener('click', grow);
  compact.addEventListener('change', () => { if (drawn) draw(); });
  reduced.addEventListener('change', () => {
    replay.hidden = reduced.matches || !graphic.animate;
    if (reduced.matches) stopGrowth();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopGrowth(); });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !drawn) {
        draw();
        grow();
      } else if (!entry.isIntersecting) {
        stopGrowth();
      }
    }, { threshold: .08 }).observe(stage);
  } else {
    draw();
  }
})();
