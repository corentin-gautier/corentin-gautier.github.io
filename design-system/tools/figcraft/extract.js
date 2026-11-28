// Runs in the page: describes what is drawn (regions, rectangles, borders, images, svg paths, text blocks with styled runs)
() => {
  const px = (v) => parseFloat(v) || 0;
  const rgb = (c) => {
    const m = c && c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (a === 0) return null;
    const hex = '#' + [r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
    return { hex, a: +a.toFixed(3) };
  };
  const visible = (el) => {
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    if (el.closest('.visually-hidden, [hidden], dialog:not([open])')) return false;
    return true;
  };
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };

  // Regions: the header, each block of main, the footer
  const regions = [...document.querySelectorAll('body > header, main > *, body > footer')].filter(visible).map((el) => ({
    el, name: el.id ? el.id : (el.className && typeof el.className === 'string' ? el.className.split(' ')[0] : el.querySelector('svg.rule') ? 'rule' : el.tagName.toLowerCase()),
  }));
  const regionOf = (el) => regions.find((r) => r.el.contains(el));

  const items = new Map(regions.map((r) => [r, []]));
  const push = (el, item) => { const r = regionOf(el); if (r) items.get(r).push(item); };

  const all = [...document.body.querySelectorAll('*')].filter((el) => !el.closest('svg') || el.tagName === 'svg');

  // Backgrounds and borders
  for (const el of all) {
    if (!regionOf(el) || !visible(el) || el.tagName === 'svg' || el.tagName === 'IMG') continue;
    const cs = getComputedStyle(el), b = box(el);
    if (!b.w || !b.h) continue;
    const bg = rgb(cs.backgroundColor);
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map((s) => ({ s, w: px(cs[`border${s}Width`]), c: rgb(cs[`border${s}Color`]), st: cs[`border${s}Style`] }))
      .map((x) => ({ ...x, on: x.w > 0 && x.c && x.st !== 'none' }));
    const radius = px(cs.borderTopLeftRadius);
    const allSame = sides.every((x) => x.on && x.w === sides[0].w && x.c.hex === sides[0].c.hex);
    const name = (el.className && typeof el.className === 'string' && el.className.split(' ')[0]) || [...el.attributes].map((a) => a.name).find((n) => /^(mark|chip|band|grid)$/.test(n)) || el.tagName.toLowerCase();
    if (bg || allSame) push(el, { t: 'rect', name, ...b, fill: bg, stroke: allSame ? { ...sides[0].c, w: sides[0].w } : null, radius });
    if (!allSame) for (const x of sides.filter((x) => x.on)) {
      const r = { Top: { x: b.x, y: b.y, w: b.w, h: x.w }, Bottom: { x: b.x, y: b.y + b.h - x.w, w: b.w, h: x.w }, Left: { x: b.x, y: b.y, w: x.w, h: b.h }, Right: { x: b.x + b.w - x.w, y: b.y, w: x.w, h: b.h } }[x.s];
      push(el, { t: 'rect', name: `${name} border-${x.s.toLowerCase()}`, ...r, fill: x.c, stroke: null, radius: 0 });
    }
    // the header's live dot
    if (el.matches('.meter')) {
      const be = getComputedStyle(el, '::before');
      const w = px(be.width), h = px(be.height);
      push(el, { t: 'rect', name: 'meter dot', x: b.x, y: b.y + (b.h - h) / 2, w, h, fill: rgb(be.backgroundColor), radius: w / 2 });
    }
  }

  // Images
  for (const img of document.querySelectorAll('img')) {
    if (!regionOf(img) || !visible(img)) continue;
    push(img, { t: 'img', name: img.alt.slice(0, 40) || 'image', ...box(img), src: img.getAttribute('src') });
  }

  // SVG: every path and circle, with the matrix to page coordinates
  for (const svg of document.querySelectorAll('svg')) {
    if (!regionOf(svg) || !visible(svg)) continue;
    const paths = [];
    for (const p of svg.querySelectorAll('path, circle')) {
      const cs = getComputedStyle(p);
      const m = p.getScreenCTM();
      let d = p.getAttribute('d');
      if (p.tagName === 'circle') { const cx = +p.getAttribute('cx'), cy = +p.getAttribute('cy'), r = +p.getAttribute('r'); d = `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`; }
      if (!d) continue;
      const stroke = rgb(cs.stroke), fill = rgb(cs.fill);
      paths.push({ d, m: [m.a, m.b, m.c, m.d, m.e + scrollX, m.f + scrollY], stroke: stroke && cs.strokeWidth !== '0px' ? stroke : null, sw: px(cs.strokeWidth), so: +cs.strokeOpacity, fill, fo: +cs.fillOpacity, hi: p.classList.contains('hi') });
    }
    const kind = svg.dataset.sign || svg.dataset.waves || (svg.hasAttribute('data-waves') ? 'waves' : '') || (svg.hasAttribute('data-rule') ? 'rule' : '') || (svg.hasAttribute('data-rings') ? 'rings' : '') || 'icon';
    if (paths.length) push(svg, { t: 'svg', name: kind, ...box(svg), paths });
  }

  // Text blocks: a block-like element and the text it holds directly (inline children included, nested blocks excluded)
  const isContainer = (el) => {
    if (el.matches('[mark], br')) return false;
    const d = getComputedStyle(el).display;
    return d !== 'inline' && d !== 'contents' && d !== 'none';
  };
  const runStyle = (el) => {
    const cs = getComputedStyle(el);
    const fs = px(cs.fontSize);
    return {
      family: cs.fontFamily, weight: +cs.fontWeight, italic: cs.fontStyle === 'italic', size: fs,
      lh: cs.lineHeight === 'normal' ? Math.round(fs * 1.2 * 100) / 100 : px(cs.lineHeight), ls: cs.letterSpacing === 'normal' ? 0 : px(cs.letterSpacing),
      color: rgb(cs.color), underline: cs.textDecorationLine.includes('underline'), upper: cs.textTransform === 'uppercase',
    };
  };
  for (const el of all) {
    if (el.tagName === 'svg' || !regionOf(el) || !visible(el) || !isContainer(el)) continue;
    let text = '';
    const runs = [];
    const pre = /pre/.test(getComputedStyle(el).whiteSpace);
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === 3) {
          const parent = child.parentElement;
          if (!visible(parent)) continue;
          let t = child.data;
          if (!pre) { t = t.replace(/\s+/g, ' '); if ((text === '' || /[ \n]$/.test(text)) && t.startsWith(' ')) t = t.slice(1); }
          if (!t) continue;
          const st = runStyle(parent);
          if (st.upper) t = t.toUpperCase();
          runs.push({ s: text.length, e: text.length + t.length, st });
          text += t;
        } else if (child.nodeType === 1) {
          if (child.tagName === 'BR') { text += '\n'; continue; }
          if (child.tagName === 'svg' || isContainer(child) || !visible(child)) continue;
          walk(child);
        }
      }
    };
    walk(el);
    const trimmed = text.replace(/[ \n]+$/, '');
    if (!trimmed.trim()) continue;
    for (const r of runs) { r.e = Math.min(r.e, trimmed.length); }
    const cs = getComputedStyle(el), b = box(el);
    const left = b.x + px(cs.borderLeftWidth) + px(cs.paddingLeft), top = b.y + px(cs.borderTopWidth) + px(cs.paddingTop);
    const width = b.w - px(cs.borderLeftWidth) - px(cs.borderRightWidth) - px(cs.paddingLeft) - px(cs.paddingRight);
    // lines actually drawn, and the text's own left edge
    const range = document.createRange(); range.selectNodeContents(el);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0);
    const tops = new Set(rects.map((r) => Math.round(r.top)));
    const textLeft = rects.length ? Math.min(...rects.map((r) => r.left)) + scrollX : left;
    const name = (el.className && typeof el.className === 'string' && el.className.split(' ')[0]) || [...el.attributes].map((a) => a.name).find((n) => /^(display|title|section-title|subtitle|tag|muted|small|accent)$/.test(n)) || el.tagName.toLowerCase();
    push(el, { t: 'text', name, x: left, y: top, w: width, textLeft, text: trimmed, runs: runs.filter((r) => r.e > r.s), base: runStyle(el), align: cs.textAlign, lines: tops.size, role: [...el.attributes].map((a) => a.name).find((n) => /^(display|title|section-title|subtitle|tag)$/.test(n)) || (el.matches('.row__title') ? 'title' : el.matches('.card__title') ? 'card' : el.matches('.chips > *, [chip]') ? 'chip' : '') });
  }

  const order = { rect: 0, img: 1, svg: 2, text: 3 };
  return {
    width: document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
    bg: rgb(getComputedStyle(document.body).backgroundColor),
    regions: regions.map((r) => ({ name: r.name, ...box(r.el), items: items.get(r).sort((a, b) => order[a.t] - order[b.t] || (a.t === 'svg' && b.t === 'svg' ? (a.name === 'waves' || a.name === 'rings' ? -1 : 0) : 0)) })),
  };
};
