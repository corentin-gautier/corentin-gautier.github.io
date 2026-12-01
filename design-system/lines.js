// Line drawings of the design system, computed in the page rather than downloaded.
// Mark an empty <svg> and load this module; it draws on import, and draw(root) redraws inside a new subtree.
// A hero's <svg> that already holds its drawing (inlined by the build, tools/inline-lines.mjs) is left as is.
//   <svg class="lines" data-waves></svg>        a hero's background: stacked waves, or a theme (noise, cookie, blocks, slides)
//   <svg class="lines rule" data-rule></svg>    a wave that settles into a straight line (between sections)
//   <svg class="lines" data-rings></svg>        concentric arcs from the bottom edge, one in the accent
//   <svg class="lines" data-sign="leaf"></svg>  a small sign: rings rippling outward around a shape
// Signs: design, hexagon, phone, leaf, sun, ripple, triangle, diamond, wordpress (the official W, loaded on demand).
// Colours come from CSS (.lines path, .lines .hi in ds.css), so the drawings follow the site's theme.

const NS = 'http://www.w3.org/2000/svg';

const steps = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const line = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

const path = (svg, d, { hi = false, width = 1, opacity = 1, solid = false } = {}) => {
  const el = document.createElementNS(NS, 'path');
  el.setAttribute('d', d);
  el.setAttribute('stroke-width', width);
  if (hi || solid) el.setAttribute('class', [hi && 'hi', solid && 'solid'].filter(Boolean).join(' '));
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

// Hero drawings, 720 × 500: one family (fine strokes, one line in the accent), one theme per site.
// data-waves (or data-waves="waves"): calm stacked waves (the portfolio); "noise", "cookie", "blocks", "snap" (or "slides") for the tool sites.
const HEROES = {
  // Stacked waves
  waves(svg) {
    const w = 720, h = 500, n = 36, hi = 14;
    for (let k = 0; k < n; k++) {
      const m = k / n, y0 = h * 0.1 + m * h * 0.8;
      path(svg, line(steps(0, w, 4).map((x) => {
        const t = x / w;
        const v = (Math.sin(t * Math.PI * 2 + 1 + m * 2) * 0.8 + Math.sin(t * Math.PI * 5 + m * 4) * 0.35 * m + Math.sin(t * Math.PI * 11) * 0.1) * Math.sin(t * Math.PI) ** 0.7;
        return [x, y0 - v * h * 0.08];
      })), k === hi ? { hi: true, width: 3 } : { opacity: 0.08 + 0.06 * (1 - m) });
    }
  },

  // Noise turned down: restless on the left, settling into calm lines on the right
  noise(svg) {
    const w = 720, h = 500, n = 26, hi = 11;
    for (let k = 0; k < n; k++) {
      const m = k / n, y0 = h * 0.12 + m * h * 0.76;
      path(svg, line(steps(0, w, 4).map((x) => {
        const t = x / w, loud = (1 - t) ** 2.6;
        const jag = Math.sin(x * 0.31 + k * 7.1) * 0.6 + Math.sin(x * 0.13 - k * 3.7) * 0.4;
        return [x, y0 - (jag * loud * 0.045 + Math.sin(t * Math.PI * 2 + m * 3) * 0.01) * h];
      })), k === hi ? { hi: true, width: 3 } : { opacity: 0.07 + 0.06 * (1 - m) });
    }
  },

  // A bitten cookie, drawn as concentric outlines, a few chips inside
  cookie(svg) {
    const cx = 380, cy = 250, n = 14, hi = 3;
    const bite = (t) => { const d = Math.atan2(Math.sin(t + 0.75), Math.cos(t + 0.75)); return Math.max(0, 1 - (d / 0.5) ** 2) ** 0.7; };
    for (let k = 0; k < n; k++) {
      const m = k / (n - 1), r = 80 + k * 10;
      path(svg, line(steps(0, Math.PI * 2, Math.PI / 120).map((t) => {
        const rr = r * (1 + 0.02 * Math.sin(9 * t + k * 0.4) + 0.012 * Math.sin(23 * t)) * (1 - bite(t) * 0.4);
        return [cx + Math.cos(t) * rr, cy + Math.sin(t) * rr];
      })) + 'Z', k === hi ? { hi: true, width: 3 } : { opacity: k < hi ? 0.35 : 0.06 + 0.2 * (1 - m) });
    }
    [[-28, 10, 9], [18, 26, 8], [-6, -30, 7], [30, -6, 6], [-40, -14, 5]].forEach(([dx, dy, r], i) =>
      path(svg, line(steps(0, Math.PI * 2, Math.PI / 10).map((t) => [cx + dx + Math.cos(t) * r * (1 + 0.2 * Math.sin(3 * t + i)), cy + dy + Math.sin(t) * r])) + 'Z', { opacity: 0.55 }));
  },

  // Isometric blocks stacked in a small pyramid, faces filled so they hide what is behind, one in the accent
  blocks(svg) {
    const s = 50, ox = 360, oy = 235;
    const iso = (x, y, z) => [ox + (x - y) * s * 0.866, oy + (x + y) * s * 0.5 - z * s];
    const face = (pts, o) => path(svg, line([...pts, pts[0]]) + 'Z', o);
    const cube = (x, y, z, hi) => {
      const P = (a, b, c) => iso(x + a, y + b, z + c);
      const o = hi ? { hi: true, width: 2.5, solid: true } : { opacity: 0.55, solid: true };
      face([P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)], o);
      face([P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)], o);
      face([P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)], o);
    };
    for (let i = 0; i <= 4; i++) { path(svg, line([iso(i, 0, 0), iso(i, 4, 0)]), { opacity: 0.1 }); path(svg, line([iso(0, i, 0), iso(4, i, 0)]), { opacity: 0.1 }); }
    const cells = [];
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) for (let z = 0; z < 3 - Math.max(x, y) + (x === 0 && y === 0 ? 1 : 0); z++) cells.push([x, y, z]);
    cells.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]) || a[2] - b[2]).forEach(([x, y, z]) => cube(x, y, z, x === 1 && y === 0 && z === 1));
  },

  // Scroll snapping: stacked lines that hold still, then snap to the next point, light marks at the snap points
  snap(svg) {
    const w = 720, h = 500, n = 18, hi = 7, P = 120;
    const ease = (f) => (f < 0.62 ? 0 : ((t) => t * t * (3 - 2 * t))((f - 0.62) / 0.38));
    for (let x = P; x < w; x += P) path(svg, line([[x, h * 0.04], [x, h * 0.96]]), { opacity: 0.1 });
    for (let k = 0; k < n; k++) {
      const m = k / n, y0 = h * 0.2 + m * h * 0.66, shift = (k % 3) * 0.04;
      path(svg, line(steps(0, w, 3).map((x) => {
        const u = x / P + shift, f = u - Math.floor(u);
        return [x, y0 - (Math.floor(u) + ease(f) - w / P / 2) * h * 0.042];
      })), k === hi ? { hi: true, width: 3 } : { opacity: 0.08 + 0.07 * (1 - m) });
    }
  },

  // A row of slides receding on both sides, the snapped one in the accent, its dots below
  slides(svg) {
    const cx = 360, cy = 230;
    const rect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
    for (let i = -4; i <= 4; i++) {
      const sc = 1 / (1 + Math.abs(i) * 0.32), w = 190 * sc, h = 250 * sc;
      const x = cx + Math.sign(i) * (Math.abs(i) * 0 + [0, 160, 262, 330, 378][Math.abs(i)]) - w / 2;
      const o = i === 0 ? { hi: true, width: 2.5 } : { opacity: 0.4 * sc };
      path(svg, rect(x, cy - h / 2, w, h, 10 * sc), o);
      // a few lines of content in each slide
      [0.62, 0.72, 0.8].forEach((f, j) => path(svg, line([[x + w * 0.14, cy - h / 2 + h * f], [x + w * (j === 2 ? 0.55 : 0.86), cy - h / 2 + h * f]]), i === 0 ? { opacity: 0.6 } : { opacity: 0.22 * sc }));
      path(svg, rect(x + w * 0.14, cy - h / 2 + h * 0.12, w * 0.72, h * 0.4, 4 * sc), i === 0 ? { opacity: 0.6 } : { opacity: 0.2 * sc });
    }
    for (let i = -3; i <= 3; i++) path(svg, `M${cx + i * 22 - 5} 420a5 5 0 1 0 10 0a5 5 0 1 0 -10 0`, i === 0 ? { hi: true, width: 2 } : { opacity: 0.45 });
  },
};

function hero(svg) {
  frame(svg, 720, 500, svg.dataset.waves && svg.dataset.waves !== 'waves' ? 'xMidYMid meet' : 'none');
  (HEROES[svg.dataset.waves] || HEROES.waves)(svg);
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
  root.querySelectorAll('svg[data-waves]:empty').forEach(hero); // the build may have drawn them already
  root.querySelectorAll('svg[data-rule]').forEach(rule);
  root.querySelectorAll('svg[data-rings]').forEach(rings);
  root.querySelectorAll('svg[data-sign]').forEach((svg, i) => sign(svg, i + 1));
}

draw();
