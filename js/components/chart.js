// Single-series bar charts in SVG, with a tooltip and a table view.
import { el } from '../utils/safe-dom.js';

const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, text) {
  const node = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  if (text !== undefined) node.textContent = text;
  return node;
}

// bar with a rounded data end and a square baseline
const column = (x, y, w, h) => {
  const r = Math.min(4, h, w / 2);
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
};

function wrap(root, chart, columns, rows) {
  const tip = el('div', { className: 'tooltip', hidden: true });
  chart.addEventListener('pointerover', (e) => show(e.target));
  chart.addEventListener('focusin', (e) => show(e.target));
  chart.addEventListener('pointerleave', () => { tip.hidden = true; });
  chart.addEventListener('focusout', () => { tip.hidden = true; });
  function show(target) {
    const text = target.getAttribute('data-tip');
    if (!text) { tip.hidden = true; return; }
    tip.textContent = text;
    tip.hidden = false;
    const box = root.getBoundingClientRect();
    const mark = target.getBoundingClientRect();
    const left = mark.left - box.left + mark.width / 2 - tip.offsetWidth / 2;
    tip.style.left = `${Math.max(0, Math.min(left, box.width - tip.offsetWidth))}px`;
    tip.style.top = `${mark.top - box.top - tip.offsetHeight - 4}px`;
  }
  root.append(chart, tip, el('details', {},
    el('summary', { textContent: 'Show as table' }),
    el('table', {},
      el('thead', {}, el('tr', {}, ...columns.map((c) => el('th', { textContent: c, scope: 'col' })))),
      el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((c) => el('td', { textContent: c }))))))));
  return root;
}

export function columnChart({ label, data, format, columns }) {
  const W = 440, H = 200, left = 36, bottom = 24, top = 18;
  const peak = Math.max(...data.map((d) => d.value));
  const unit = peak > 120 ? 60 : 1;            // axis in hours once days pass 2 h
  const max = Math.max(Math.ceil(peak / unit / 2) * 2 * unit, 2 * unit);
  const y = (v) => top + (H - top - bottom) * (1 - v / max);
  const slot = (W - left - 10) / data.length;
  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label });
  [0, max / 2, max].forEach((v) => {
    chart.append(svg('line', { x1: left, x2: W, y1: y(v), y2: y(v), class: v ? 'grid' : 'axis' }),
      svg('text', { x: left - 6, y: y(v) + 4, 'text-anchor': 'end' }, unit === 60 ? `${v / 60}h` : `${v}m`));
  });
  data.forEach((d, i) => {
    const x = left + i * slot, w = Math.min(24, slot - 6);
    if (d.value) chart.append(svg('path', { d: column(x + (slot - w) / 2, y(d.value), w, y(0) - y(d.value)), class: 'bar' }));
    if (d.value && d.value === peak) {
      chart.append(svg('text', { x: x + slot / 2, y: y(d.value) - 5, 'text-anchor': 'middle', class: 'value' }, format(d.value)));
    }
    if ((data.length - 1 - i) % 3 === 0) {
      chart.append(svg('text', { x: x + slot / 2, y: H - 6, 'text-anchor': 'middle' }, d.label));
    }
    chart.append(svg('rect', { x, y: top, width: slot, height: H - top - bottom, class: 'hit',
      tabindex: 0, 'data-tip': `${d.label}: ${format(d.value)}` }));
  });
  return wrap(el('div', { className: 'chart-box' }), chart, columns, data.map((d) => [d.label, format(d.value)]));
}

export function barList({ label, data, columns }) {
  const W = 440, row = 30, left = 90, H = data.length * row;
  const max = Math.max(1, ...data.map((d) => d.value));
  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': label });
  data.forEach((d, i) => {
    const y = i * row + 6, w = (W - left - 40) * d.value / max, r = Math.min(4, w);
    chart.append(svg('text', { x: left - 8, y: y + 13, 'text-anchor': 'end' }, d.label));
    if (w) chart.append(svg('path', { class: 'bar',
      d: `M${left} ${y}H${left + w - r}Q${left + w} ${y} ${left + w} ${y + r}V${y + 18 - r}Q${left + w} ${y + 18} ${left + w - r} ${y + 18}H${left}Z` }));
    chart.append(svg('text', { x: left + w + 6, y: y + 13, class: 'value' }, String(d.value)),
      svg('rect', { x: 0, y: i * row, width: W, height: row, class: 'hit', tabindex: 0, 'data-tip': `${d.label}: ${d.value}` }));
  });
  chart.append(svg('line', { x1: left, x2: left, y1: 0, y2: H, class: 'axis' }));
  return wrap(el('div', { className: 'chart-box' }), chart, columns, data.map((d) => [d.label, String(d.value)]));
}
