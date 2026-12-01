// Draws the heroes' waves (design-system/lines.js) into the built HTML, as compact Bézier paths,
// so the first screen shows them without waiting for the script. lines.js skips an <svg> that is not empty.
//   inlineLines(html) → html with every empty <svg ... data-waves ...></svg> filled
import { pathToFileURL } from 'node:url';

const TOLERANCE = 0.8; // max deviation from the original polyline, in viewBox units (720 × 500)
const DECIMALS = 1;

// A minimal DOM, enough for lines.js to draw into
class Node {
  constructor() { this.attrs = {}; this.children = []; this.dataset = {}; this.classList = { add: (c) => this.addClass(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  addClass(c) { this.attrs.class = [this.attrs.class, c].filter(Boolean).join(' '); }
  append(el) { this.children.push(el); }
  replaceChildren() { this.children = []; }
}

let pending = [];
globalThis.document ??= { createElementNS: () => new Node(), querySelectorAll: (q) => (q.startsWith('svg[data-waves]') ? pending.splice(0) : []) };
const { draw } = await import(pathToFileURL(new URL('../design-system/lines.js', import.meta.url).pathname).href);

// --- Polyline → cubic Béziers -------------------------------------------------------------------
// Keeps a few of the dense samples, with tangents read on the polyline itself (one-sided where it turns sharply),
// and inserts the sample of worst deviation until every segment, rounded, stays under the tolerance.

const parse = (d) => (/^M[-\d.]+ [-\d.]+(L[-\d.]+ [-\d.]+)+Z?$/.test(d)
  ? { pts: [...d.matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)].map((m) => [+m[1], +m[2]]), closed: d.endsWith('Z') }
  : null);

const bez = (s, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * s[0][k] + 3 * u * u * t * s[1][k] + 3 * u * t * t * s[2][k] + t * t * t * s[3][k]); };
const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};

function fit(pts, closed) {
  let n = pts.length;
  if (closed && Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-6) n--;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const q = 10 ** DECIMALS, round = (p) => p.map((v) => Math.round(v * q) / q);
  const back = (i) => { const a = at(i - 1), b = at(i); return [b[0] - a[0], b[1] - a[1]]; };
  const ahead = (i) => { const a = at(i), b = at(i + 1); return [b[0] - a[0], b[1] - a[1]]; };
  const smooth = (i) => {
    const u = back(i), v = ahead(i), cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
    return cos > 0.9 ? [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2] : null;
  };
  const inner = (i) => closed || (i > 0 && i < n - 1);
  const segment = (a, b) => {
    const h = (b - a) / 3, A = at(a), B = at(b);
    const ma = (inner(a) && smooth(a)) || ahead(a), mb = (inner(b % n) && smooth(b % n)) || back(b % n);
    return [A, [A[0] + ma[0] * h, A[1] + ma[1] * h], [B[0] - mb[0] * h, B[1] - mb[1] * h], B].map(round);
  };
  const deviation = (a, b, s) => {
    const curve = Array.from({ length: 17 }, (_, k) => bez(s, k / 16));
    let worst = 0, where = Math.round((a + b) / 2);
    for (let i = a; i <= b; i++) {
      let d = Infinity;
      for (let k = 0; k < 16; k++) d = Math.min(d, segDist(at(i), curve[k], curve[k + 1]));
      if (d > worst) { worst = d; where = i; }
    }
    for (const p of curve) { // overshoot between samples
      let d = Infinity;
      for (let i = a; i < b; i++) d = Math.min(d, segDist(p, at(i), at(i + 1)));
      worst = Math.max(worst, d);
    }
    return [worst, where];
  };
  const spans = (keys) => keys.slice(0, closed ? keys.length : -1).map((a, j) => [a, closed && j === keys.length - 1 ? keys[0] + n : keys[j + 1]]);

  const start = closed ? 4 : 2;
  let keys = Array.from({ length: start }, (_, i) => Math.round((i * (closed ? n : n - 1)) / (closed ? start : start - 1)));
  for (;;) {
    let worst = TOLERANCE, insert = -1;
    for (const [a, b] of spans(keys)) {
      if (b - a < 2) continue;
      const [d, i] = deviation(a, b, segment(a, b));
      if (d > worst) { worst = d; insert = i > a && i < b ? i : Math.round((a + b) / 2); }
    }
    if (insert < 0) break;
    keys = [...new Set([...keys, insert % n])].sort((x, y) => x - y);
  }
  return spans(keys).map(([a, b]) => segment(a, b));
}

// Relative commands, "s" when the control point mirrors the previous one, shortest number spelling
const num = (v) => { const s = String(+v.toFixed(DECIMALS)); return s === '-0' ? '0' : s.replace(/^(-?)0\./, '$1.'); };
const nums = (list) => list.reduce((out, s) => {
  const last = out.match(/[-\d.]+$/)?.[0] ?? '';
  return out + (out && !s.startsWith('-') && !(s.startsWith('.') && last.includes('.')) ? ' ' : '') + s;
}, '');

function toPath(segs, closed) {
  let cur = segs[0][0], prev = null, d = `M${nums(cur.map(num))}`;
  for (const s of segs) {
    const mirrored = prev && Math.abs(2 * cur[0] - prev[0] - s[1][0]) < 1e-9 && Math.abs(2 * cur[1] - prev[1] - s[1][1]) < 1e-9;
    const pts = mirrored ? [s[2], s[3]] : [s[1], s[2], s[3]];
    d += (mirrored ? 's' : 'c') + nums(pts.flatMap((p) => [p[0] - cur[0], p[1] - cur[1]]).map(num));
    prev = s[2]; cur = s[3];
  }
  return d + (closed ? 'z' : '');
}

const compact = (d) => { const p = parse(d); if (!p) return d; const c = toPath(fit(p.pts, p.closed), p.closed); return c.length < d.length ? c : d; };

// --- HTML ---------------------------------------------------------------------------------------

const attr = ([k, v]) => ` ${k}="${v.replace(/^0\./, '.')}"`;

export function inlineLines(html) {
  return html.replace(/<svg([^>]*?)\sdata-waves(?:="([^"]*)")?([^>]*)><\/svg>/g, (_, before, theme = '', after) => {
    const svg = new Node();
    svg.dataset.waves = theme;
    pending = [svg];
    draw();
    const { class: cls, ...frame } = svg.attrs;
    const ownClass = (before + after).match(/\sclass="([^"]*)"/)?.[1];
    const rest = (before + after).replace(/\sclass="[^"]*"/, '');
    const paths = svg.children.map((p) => {
      const { d, ...a } = p.attrs;
      if (a['stroke-width'] === '1') delete a['stroke-width'];
      return `<path d="${compact(d)}"${Object.entries(a).map(attr).join('')}/>`;
    }).join('');
    return `<svg class="${[ownClass, cls].filter(Boolean).join(' ')}"${rest} data-waves${theme ? `="${theme}"` : ''}${Object.entries(frame).map(attr).join('')}>${paths}</svg>`;
  });
}
