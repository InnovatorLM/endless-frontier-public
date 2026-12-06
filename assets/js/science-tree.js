(() => {
  const tree = document.querySelector('[data-science-tree]');
  if (!tree) return;

  const stage = tree.querySelector('.science-tree-stage');
  const graphic = tree.querySelector('.science-tree-graphic');
  const trail = tree.querySelector('.science-tree-trail');
  const panel = tree.querySelector('.science-tree-panel');
  const replay = tree.querySelector('.science-tree-replay');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 900px)');
  const palette = ['#ffc58e', '#8adfd0', '#f4a9ab', '#bad891', '#c7b5ff'];
  const nodes = [];
  const root = { name: tree.dataset.scienceTree, children: [] };

  function read(node, container) {
    for (const details of container.children) {
      if (!details.matches('[data-tree-node]')) continue;
      const child = {
        id: nodes.length,
        name: details.querySelector('summary').textContent.trim(),
        details,
        parent: node,
        color: node.color ?? palette[node.children.length % palette.length],
        available: Boolean(details.querySelector('[data-tree-sample]')),
        children: [],
      };
      nodes.push(child);
      node.children.push(child);
      const children = details.querySelector(':scope > [data-tree-children]');
      if (children) read(child, children);
    }
  }

  read(root, panel.querySelector('[data-tree-children]'));
  let focus = root;
  let selection = root;
  let paths = [];
  let markers = [];
  let pulses = [];
  let rootOrbit;
  let animations = [];
  let visible = false;

  function svg(tag, attrs, parent) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    parent.append(element);
    return element;
  }

  function stopGrowth() {
    for (const animation of animations) animation.cancel();
    animations = [];
  }

  function grow() {
    stopGrowth();
    if (!visible || document.hidden || reduced.matches || !graphic.animate) return;

    const stroke = [
      { strokeDasharray: '1 1', strokeDashoffset: '1', opacity: 0 },
      { opacity: 1, offset: .23 },
      { strokeDasharray: '1 1', strokeDashoffset: '0', opacity: 1 },
    ];
    animations.push(rootOrbit.animate([
      { opacity: 0, transform: 'scale(.6)' },
      { opacity: 1, transform: 'scale(1.7)', offset: .38 },
      { opacity: 1, transform: 'scale(1)' },
    ], { duration: 740, easing: 'ease-out' }));
    for (const { element, delay } of paths) {
      animations.push(element.animate(stroke, { duration: 610, delay, easing: 'cubic-bezier(.24,.64,.28,1)', fill: 'backwards' }));
    }
    for (const { element, delay } of markers) {
      animations.push(element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: delay + 360, fill: 'backwards' }));
    }
    for (const { element, delay } of pulses) {
      animations.push(element.animate([
        { strokeDashoffset: '1', opacity: 0 },
        { opacity: .95, offset: .27 },
        { strokeDashoffset: '0', opacity: 0 },
      ], { duration: 550, delay: delay + 180 }));
    }
  }

  function updateSelection() {
    for (const { element, node } of markers) {
      element.setAttribute('aria-pressed', String(node === selection));
    }
    const crumbs = [];
    for (let node = selection; node; node = node.parent) crumbs.unshift(node);
    trail.replaceChildren(...crumbs.map(node => {
      if (node === selection) {
        const label = document.createElement('span');
        label.textContent = node.name;
        label.setAttribute('aria-current', 'location');
        return label;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = node.name;
      button.dataset.treeTarget = node === root ? 'root' : node.id;
      return button;
    }));
  }

  function goTo(node, fromKeyboard) {
    const previousFocus = focus;
    selection.details?.removeAttribute('data-current-node');
    selection = node;
    node.details?.setAttribute('data-current-node', '');
    const ancestors = [];
    for (let branch = node; branch.details; branch = branch.parent) ancestors.unshift(branch.details);
    for (const details of ancestors) details.open = true;

    if (node.children.length) focus = node;
    if (focus !== previousFocus) {
      draw();
      grow();
    } else {
      updateSelection();
    }

    if (fromKeyboard && focus !== previousFocus) {
      (markers[0]?.element ?? replay).focus({ preventScroll: true });
    }
    if (!node.children.length) {
      const summary = node.details.querySelector('summary');
      if (fromKeyboard) summary.focus({ preventScroll: true });
      node.details.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }

  function draw() {
    stopGrowth();
    graphic.replaceChildren();
    paths = [];
    markers = [];
    pulses = [];
    const small = compact.matches;
    const width = small ? 490 : 860;
    const height = small ? 382 : 550;
    const radius = small ? 220 : 340;
    const center = { x: width / 2, y: height - 66, angle: -Math.PI / 2 };
    const firstAngle = -Math.PI * .86;
    const lastAngle = -Math.PI * .14;
    graphic.setAttribute('viewBox', '0 0 ' + width + ' ' + height);

    // Allocate each branch a sector based on the number of descendants in the current view.
    const limit = 3;
    const layout = [];
    let nextSlot = 0;
    let maxDepth = 0;
    function place(node, depth, parent, siblingIndex = 0) {
      const mark = { node, depth, parent, siblingIndex };
      layout.push(mark);
      maxDepth = Math.max(maxDepth, depth);
      const start = nextSlot;
      if (depth === limit || node.children.length === 0) {
        nextSlot++;
      } else {
        node.children.forEach((child, index) => place(child, depth + 1, mark, index));
      }
      mark.slot = (start + nextSlot - 1) / 2;
      return mark;
    }
    const origin = place(focus, 0, null);
    Object.assign(origin, center);

    const coord = (angle, distance) => ({
      x: center.x + distance * Math.cos(angle),
      y: center.y + distance * Math.sin(angle),
    });
    const at = ({ x, y }) => x.toFixed(1) + ' ' + y.toFixed(1);
    const rings = svg('g', { 'aria-hidden': 'true' }, graphic);
    const links = svg('g', { 'aria-hidden': 'true' }, graphic);
    const labels = svg('g', {}, graphic);

    const distanceAt = depth => radius * (maxDepth === 3 && depth === 1 ? .44 : depth / maxDepth);
    for (let depth = 1; depth <= maxDepth; depth++) {
      const distance = distanceAt(depth);
      svg('path', {
        class: 'science-tree-arc',
        d: 'M' + at(coord(firstAngle, distance)) + ' A' + distance + ' ' + distance + ' 0 0 1 ' +
          at(coord(lastAngle, distance)),
      }, rings);
    }

    const candidates = [];
    for (const mark of layout.slice(1)) {
      const { node, depth, parent, slot, siblingIndex } = mark;
      let fraction = (slot + .5) / nextSlot;
      if (focus === root && depth === 1) {
        fraction = .11 + .78 * siblingIndex / (root.children.length - 1);
      }
      mark.angle = firstAngle + (lastAngle - firstAngle) * fraction;
      Object.assign(mark, coord(mark.angle, distanceAt(depth)));
      const bend = { x: parent.x, y: mark.y + (parent.y - mark.y) * .44 };
      const handle = { x: mark.x, y: bend.y };
      const d = 'M' + at(parent) + ' C' + at(bend) + ' ' + at(handle) + ' ' + at(mark);
      const delay = (depth - 1) * 330 + Math.abs(fraction - .5) * 240;
      const connection = svg('path', { class: 'science-tree-link', pathLength: 1, d }, links);
      if (node.available) connection.setAttribute('data-available', '');
      connection.style.color = node.color;
      paths.push({ element: connection, delay });
      if (node.available && (depth === 1 || !node.children.length || depth === maxDepth)) {
        const glint = svg('path', { class: 'science-tree-glint', pathLength: 1, d }, links);
        glint.style.color = node.color;
        pulses.push({ element: glint, delay });
      }

      const element = svg('g', {
        class: 'science-tree-node',
        transform: 'translate(' + at(mark) + ')',
        'data-node-depth': depth,
        'data-tree-target': node.id,
        tabindex: 0,
        role: 'button',
        'aria-label': node.name,
      }, labels);
      element.style.color = node.color;
      if (node.available) element.setAttribute('data-available', '');
      svg('title', {}, element).textContent = node.name;
      svg('circle', { r: depth === 1 ? 17 : 11, fill: 'transparent' }, element);
      if (depth === 1) svg('circle', { class: 'node-halo', r: 13 }, element);
      svg('circle', { class: 'node-ring', r: depth === 1 ? 8 : depth === 2 ? 5.5 : 4 }, element);
      if (node.available) svg('circle', { class: 'node-dot', r: depth === 1 ? 3.2 : 2 }, element);

      // Keep deeper labels legible in dense views. The adjacent outline lists every node.
      if (depth === 1 || (!small && (depth === 2 || focus !== root))) {
        const rootBranch = depth === 1 && focus === root;
        const left = rootBranch ? siblingIndex === 0 : Math.cos(mark.angle) < -.25;
        const right = rootBranch ? siblingIndex === root.children.length - 1 : Math.cos(mark.angle) > .25;
        const centerLabel = (depth === 1 && !rootBranch) || (!left && !right);
        let labelY = depth === 1 ? 27 : centerLabel ? -11 : 4;
        if (rootBranch) labelY = centerLabel ? (siblingIndex === 2 ? -16 : 34) : 5;
        const text = svg('text', {
          x: centerLabel ? 0 : left ? -13 : 13,
          y: labelY,
          'text-anchor': centerLabel ? 'middle' : left ? 'end' : 'start',
        }, element);
        text.textContent = node.name;
        candidates.push({ text, mark });
      }
      markers.push({ node, element, delay });
    }

    const badge = svg('g', { class: 'science-tree-root', 'aria-hidden': 'true' }, labels);
    rootOrbit = svg('circle', { class: 'root-orbit', cx: center.x, cy: center.y, r: 25 }, badge);
    svg('circle', { class: 'root-bead', cx: center.x, cy: center.y, r: 18 }, badge);
    svg('circle', { class: 'root-core', cx: center.x, cy: center.y, r: 6 }, badge);
    svg('text', { x: center.x, y: center.y + 51 }, badge).textContent = focus.name;

    // Measure in SVG coordinates so labels can yield to earlier levels without clipping at the edges.
    const placed = [];
    for (const { text, mark } of candidates.sort((a, b) => a.mark.depth - b.mark.depth)) {
      const box = text.getBBox();
      const rect = { left: box.x + mark.x, right: box.x + mark.x + box.width,
        top: box.y + mark.y, bottom: box.y + mark.y + box.height };
      const overlaps = placed.some(other => rect.left < other.right + 4 && rect.right + 4 > other.left &&
        rect.top < other.bottom + 3 && rect.bottom + 3 > other.top);
      if (rect.left < 6 || rect.right > width - 6 || overlaps) text.remove();
      else placed.push(rect);
    }
    updateSelection();
  }

  function activate(event) {
    const target = event.target.closest('[data-tree-target]');
    if (!target) return;
    const node = target.dataset.treeTarget === 'root' ? root : nodes[Number(target.dataset.treeTarget)];
    goTo(node, event.type === 'keydown' || event.detail === 0);
  }

  graphic.addEventListener('click', activate);
  graphic.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    activate(event);
  });
  panel.addEventListener('click', event => {
    const summary = event.target.closest('summary');
    if (!summary || summary.parentElement.open || !graphic.firstChild) return;
    const node = nodes.find(item => item.details === summary.parentElement);
    event.preventDefault();
    goTo(node, false);
  });
  trail.addEventListener('click', activate);
  stage.hidden = false;
  replay.hidden = reduced.matches || !graphic.animate;
  replay.addEventListener('click', () => { if (rootOrbit) grow(); });
  compact.addEventListener('change', () => { if (graphic.firstChild) draw(); });
  reduced.addEventListener('change', () => {
    replay.hidden = reduced.matches || !graphic.animate;
    if (reduced.matches) stopGrowth();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopGrowth(); });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) stopGrowth();
      else if (!graphic.firstChild) {
        draw();
        grow();
      }
    }, { threshold: .08 }).observe(stage);
  } else {
    visible = true;
    draw();
  }
})();
