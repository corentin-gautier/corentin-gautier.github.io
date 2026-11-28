// Line drawings of the design system, computed in the page rather than downloaded.
// Mark an empty <svg> and load this module; it draws on import, and draw(root) redraws inside a new subtree.
//   <svg class="lines" data-waves></svg>        stacked waves, one in the accent (a hero's background)
//   <svg class="lines rule" data-rule></svg>    a wave that settles into a straight line (between sections)
//   <svg class="lines" data-rings></svg>        concentric arcs from the bottom edge, one in the accent
//   <svg class="lines" data-sign="leaf"></svg>  a small sign: rings rippling outward around a shape
// Signs: design, hexagon, phone, leaf, sun, ripple, triangle, diamond, wordpress (the official W, loaded on demand).
// Colours come from CSS (.lines path, .lines .hi in ds.css), so the drawings follow the site's theme.

const NS = 'http://www.w3.org/2000/svg';

const steps = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const line = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

const path = (svg, d, { hi = false, width = 1, opacity = 1 } = {}) => {
  const el = document.createElementNS(NS, 'path');
  el.setAttribute('d', d);
  el.setAttribute('stroke-width', width);
  if (hi) el.setAttribute('class', 'hi');
  else if (opacity < 1) el.setAttribute('stroke-opacity', opacity.toFixed(2));
  svg.append(el);
};

const frame = (svg, w, h, fit = 'none') => {
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('preserveAspectRatio', fit);
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('lines');
  svg.replaceChildren();
};

function waves(svg) {
  const w = 720, h = 500, n = 36, hi = 14;
  frame(svg, w, h);
  for (let k = 0; k < n; k++) {
    const m = k / n, y0 = h * 0.1 + m * h * 0.8;
    path(svg, line(steps(0, w, 4).map((x) => {
      const t = x / w;
      const v = (Math.sin(t * Math.PI * 2 + 1 + m * 2) * 0.8 + Math.sin(t * Math.PI * 5 + m * 4) * 0.35 * m + Math.sin(t * Math.PI * 11) * 0.1) * Math.sin(t * Math.PI) ** 0.7;
      return [x, y0 - v * h * 0.08];
    })), k === hi ? { hi: true, width: 3 } : { opacity: 0.08 + 0.06 * (1 - m) });
  }
}

function rule(svg) {
  frame(svg, 1240, 28);
  path(svg, line(steps(0, 1240, 3).map((x) => [x, 14 - Math.sin(x * 0.06) * 10 * Math.exp(-x / 160)])), { opacity: 0.5 });
}

function rings(svg) {
  frame(svg, 720, 500, 'xMidYMax meet');
  for (let i = 0; i < 13; i++) {
    const r = 50 + i * 28;
    path(svg, `M${360 - r} 500A${r} ${r} 0 0 1 ${360 + r} 500`, i === 4 ? { hi: true, width: 3 } : { opacity: 0.1 });
  }
}

// Signs: a base shape (nature, design or dev) drawn as rings that ripple more and more outward
const polar = (f) => (t) => { const r = f(t); return [Math.cos(t) * r, Math.sin(t) * r]; };
const polygon = (k) => polar((t) => Math.cos(Math.PI / k) / Math.cos(((t + Math.PI / 2) % (2 * Math.PI / k)) - Math.PI / k));
const turn = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

const SHAPES = {
  design: polar((t) => (Math.abs(Math.cos(t)) ** 4 + Math.abs(Math.sin(t)) ** 4) ** -0.25 * 0.85),
  hexagon: polygon(6),
  phone: (t) => { const q = (Math.abs(Math.cos(t)) ** 5 + Math.abs(Math.sin(t)) ** 5) ** -0.2; return [Math.cos(t) * q * 0.58, Math.sin(t) * q * 0.95]; },
  leaf: (t) => turn([Math.cos(t), 0.62 * Math.sin(t) * Math.abs(Math.sin(t))], -Math.PI / 4),
  sun: polar((t) => 0.8 + 0.22 * Math.abs(Math.sin(6 * t)) ** 4),
  ripple: polar((t) => 0.9 + 0.03 * Math.sin(14 * t)),
  triangle: (t) => polygon(3)(t + Math.PI),
  diamond: polar((t) => 1 / (Math.abs(Math.cos(t)) + Math.abs(Math.sin(t))) ** 1.1),
};

const ring = (j, m, hi) => (j === hi ? { hi: true, width: 1.5 } : { width: 0.75, opacity: 0.75 - m * 0.45 });

async function sign(svg, seed) {
  const name = svg.dataset.sign;
  frame(svg, 64, 64);
  if (name === 'wordpress') {
    // The official W and its offsets weigh 4.5 kB: only pages that show it download them
    const { WORDPRESS } = await import('./sign-wordpress.js');
    WORDPRESS.forEach((d, j) => path(svg, d, ring(j, j / 8, 0)));
    return;
  }
  const shape = SHAPES[name] || SHAPES.ripple;
  for (let j = 0; j < 9; j++) {
    const m = j / 8, scale = 9 + j * 2.6, amp = 0.005 + m * m * 0.1;
    path(svg, line(steps(0, Math.PI * 2, Math.PI / 90).map((t) => {
      const [x, y] = shape(t);
      const wobble = 1 + amp * (Math.sin(7 * t + seed + m * 2) * 0.7 + Math.sin(13 * t - seed * 2 + m * 3) * 0.3);
      return [32 + x * scale * wobble, 32 + y * scale * wobble];
    })) + 'Z', ring(j, m, 2));
  }
}

export function draw(root = document) {
  root.querySelectorAll('svg[data-waves]').forEach(waves);
  root.querySelectorAll('svg[data-rule]').forEach(rule);
  root.querySelectorAll('svg[data-rings]').forEach(rings);
  root.querySelectorAll('svg[data-sign]').forEach((svg, i) => sign(svg, i + 1));
}

draw();
