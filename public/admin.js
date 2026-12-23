'use strict';
const SIZES = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const QUICK_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = (paise) => (paise < 0 ? '−₹' : '₹') + (Math.abs(paise) / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const rupees = (n) => rs(Math.round(Number(n || 0) * 100));
const dayIST = (back = 0) => new Date(Date.now() + 5.5 * 3600e3 - back * 86400e3).toISOString().slice(0, 10);

const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>',
  layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 12-8.6 3.91a2 2 0 0 1-1.66 0L3 12"/><path d="m22 17-8.6 3.91a2 2 0 0 1-1.66 0L3 17"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>',
  cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
  receipt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8M16 13H8M16 17H8"/></svg>',
  sync: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>',
};

let me = null, maxDiscount = 20, lowStock = 3, view = '', timer = null, cart = [];
let range = { from: dayIST(30), to: dayIST() };
let cachedProducts = [];
let pState = { search: '', category: '', status: '', mode: 'list', page: 1, pageSize: 5, selected: new Set() };

function toast(msg) {
  $('adminToast').textContent = msg;
  $('adminToast').classList.add('show');
  clearTimeout(window.tTimer);
  window.tTimer = setTimeout(() => $('adminToast').classList.remove('show'), 2800);
}

async function api(path, method = 'GET', body) {
  const res = await fetch('/api/' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== 'auth/login') { showLogin(); throw new Error('Please sign in again.'); }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
const safe = (fn) => async (...args) => { try { await fn(...args); } catch (e) { toast(e.message); } };

const field = (label, input, cls = '') => `<label class="field ${cls}">${label}${input}</label>`;
const panel = (title, inner, note = '') => `<section class="inventory-panel">${title ? `<h2>${title}</h2>` : ''}${note ? `<p>${note}</p>` : ''}${inner}</section>`;
const table = (heads, rows, empty = 'Nothing here yet.') => rows.length
  ? `<div class="table-wrap"><table class="compact"><thead><tr>${heads.map((h) => `<th${h.startsWith('#') ? ' class="num"' : ''}>${h.replace('#', '')}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : `<div class="empty">${empty}</div>`;
const card = (label, value, small = '', cls = '', icon = '') => `
  <article class="stat-card ${cls}">
    ${icon ? `<div class="kpi-icon">${ICONS[icon] || ''}</div>` : ''}
    <span>${label}</span>
    <strong>${value}</strong>
    <small class="${cls === 'good' ? 'up' : cls === 'bad' ? 'warn-txt' : ''}">${small}</small>
  </article>`;
const bars = (items, fmt) => {
  const max = Math.max(1, ...items.map((i) => i.value));
  return items.length
    ? items.map((i) => `<div class="bar"><span>${esc(i.label)}</span><span><i style="width:${Math.max(0, i.value / max * 100)}%"></i></span><b>${fmt(i.value)}</b></div>`).join('')
    : '<div class="empty">No data for these dates.</div>';
};
const thumb = (p) => `<span class="product-cell"><img class="thumb" src="${esc(p.image)}" alt=""><span><b>${esc(p.name)}</b><small>${p.sku ? 'SKU: ' + esc(p.sku) : ''}</small></span></span>`;
const productOptions = (list) => list.map((p) => `<option value="${p.id}">${esc(p.name)} (${esc(p.sku)})</option>`).join('');
const sizeOptions = (sel = 'L') => SIZES.map((s) => `<option${s === sel ? ' selected' : ''}>${s}</option>`).join('');
const getReport = () => api(`admin/report?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`);
function dateBar(reload) {
  $('viewActions').innerHTML = `<label class="date-label">From <input class="date-input" type="date" id="from" value="${esc(range.from)}"></label><label class="date-label">To <input class="date-input" type="date" id="to" value="${esc(range.to)}"></label>`;
  for (const k of ['from', 'to']) $(k).onchange = () => { range[k] = $(k).value || range[k]; reload(); };
}

function openModal(html) { $('modalBody').innerHTML = html; $('modal').classList.remove('hidden'); }
function closeModal() { $('modal').classList.add('hidden'); $('modalBody').innerHTML = ''; }

function download(name, rows) {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s) && Number.isNaN(Number(s))) s = "'" + s;
    return `"${s.replaceAll('"', '""')}"`;
  };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------------- metrics & charts ---------------- */

function computeStockMetrics(products) {
  let totalUnits = 0, inStock = 0, low = 0, out = 0, lowProducts = 0;
  for (const p of products) {
    let pHasLow = false;
    for (const s of SIZES) {
      const q = Number(p.stock?.[s] || 0);
      totalUnits += q;
      if (q === 0) out++;
      else if (q <= lowStock) { low++; pHasLow = true; }
      else inStock++;
    }
    if (pHasLow) lowProducts++;
  }
  return { totalProducts: products.length, totalUnits, inStock, low, out, lowProducts };
}

function updateBadges(products) {
  const m = computeStockMetrics(products);
  const badge = $('nav')?.querySelector('[data-badge="lowstock"]');
  if (badge) {
    badge.textContent = m.low + m.out;
    badge.classList.toggle('hidden', m.low + m.out === 0);
  }
  const dot = $('notifDot');
  if (dot) dot.classList.toggle('hidden', m.low + m.out === 0);
}

function renderDonut(m) {
  const reserved = 0;
  const total = Math.max(1, m.inStock + m.low + m.out + reserved);
  const r = 64, circ = 2 * Math.PI * r;
  const segments = [
    { label: 'In Stock', count: m.inStock, color: '#8A735B' },
    { label: 'Low Stock', count: m.low, color: '#DFD5C8' },
    { label: 'Out of Stock', count: m.out, color: '#C9B9A6' },
    { label: 'Reserved', count: reserved, color: '#EFEAE3' },
  ];
  let offset = 0;
  const circles = segments.map((s) => {
    const frac = s.count / total;
    const dash = frac * circ;
    const el = `<circle cx="84" cy="84" r="${r}" fill="none" stroke="${s.color}" stroke-width="24" stroke-dasharray="${dash.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" />`;
    offset += dash;
    return el;
  }).join('');

  return `
    <div class="donut-wrap">
      <div class="donut-box">
        <svg viewBox="0 0 168 168" aria-label="Stock status breakdown">
          <circle cx="84" cy="84" r="${r}" fill="none" stroke="#F3EFE9" stroke-width="24" />
          ${circles}
        </svg>
        <div class="donut-center">
          <strong>${m.totalUnits.toLocaleString('en-IN')}</strong>
          <span>Total Units</span>
        </div>
      </div>
      <div class="donut-legend">
        ${segments.map((s) => {
          const pct = Math.round((s.count / total) * 100);
          return `<div class="legend-row">
            <span class="legend-dot" style="background:${s.color}"></span>
            <span>${s.label}</span>
            <span class="pct">${pct}%</span>
            <b>${s.count}</b>
          </div>`;
        }).join('')}
      </div>
    </div>`;
}

function renderTrendChart(daily, totalUnits) {
  const W = 520, H = 175, padL = 44, padR = 20, padT = 26, padB = 28;
  const ptsData = daily.length ? daily : [{ day: dayIST(6), sales: 0 }, { day: dayIST(3), sales: 0 }, { day: dayIST(), sales: 0 }];
  const vals = ptsData.map((d) => d.sales / 100);
  const maxVal = Math.max(100, ...vals);
  const xAt = (i) => padL + (ptsData.length === 1 ? (W - padL - padR) / 2 : (i / (ptsData.length - 1)) * (W - padL - padR));
  const yAt = (v) => padT + (1 - v / (maxVal * 1.15)) * (H - padT - padB);

  const points = vals.map((v, i) => [xAt(i), yAt(v)]);
  let pathD = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const cx = ((x0 + x1) / 2).toFixed(1);
    pathD += ` C ${cx} ${y0.toFixed(1)}, ${cx} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  const areaD = `${pathD} L ${points.at(-1)[0].toFixed(1)} ${(H - padB).toFixed(1)} L ${points[0][0].toFixed(1)} ${(H - padB).toFixed(1)} Z`;

  const gridLines = [0, 0.33, 0.66, 1].map((f) => {
    const y = padT + (1 - f) * (H - padT - padB);
    const label = Math.round(maxVal * 1.15 * f);
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#EFEAE3" stroke-width="1" />
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#847D74">₹${label >= 1000 ? (label / 1000).toFixed(1) + 'k' : label}</text>`;
  }).join('');

  const step = Math.max(1, Math.floor(ptsData.length / 5));
  const xLabels = ptsData.map((d, i) => (i % step === 0 || i === ptsData.length - 1)
    ? `<text x="${xAt(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="#847D74">${d.day.slice(5)}</text>`
    : '').join('');

  const last = points.at(-1);
  const badgeText = `${totalUnits} units`;
  const bx = Math.min(W - 76, Math.max(padL, last[0] - 32));
  const by = Math.max(2, last[1] - 30);

  return `
    <div class="trend-box">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#8A735B" stop-opacity="0.22" />
            <stop offset="100%" stop-color="#8A735B" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridLines}
        <path d="${areaD}" fill="url(#trendGrad)" />
        <path d="${pathD}" fill="none" stroke="#8A735B" stroke-width="2.4" stroke-linecap="round" />
        <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4.5" fill="#8A735B" stroke="#fff" stroke-width="2" />
        <rect x="${bx}" y="${by}" width="66" height="22" rx="6" fill="#6E5A45" />
        <text x="${bx + 33}" y="${by + 14.5}" text-anchor="middle" class="trend-tooltip">${badgeText}</text>
        ${xLabels}
      </svg>
    </div>`;
}

/* ---------------- shared quick-stock product table ---------------- */

function productStatus(p) {
  const vals = SIZES.map((s) => Number(p.stock?.[s] || 0));
  if (vals.every((q) => q === 0)) return 'out';
  if (vals.some((q) => q > 0 && q <= lowStock)) return 'low';
  return 'in';
}

function renderProductsBlock(products, opts = {}) {
  const title = opts.title ?? 'Products & Quick Stock';
  const subtitle = opts.subtitle ?? 'View, manage, and update product quantities.';
  const cats = [...new Set(products.map((p) => p.category).filter(Boolean))];
  const q = pState.search.trim().toLowerCase();

  let list = products.filter((p) => {
    if (pState.category && p.category !== pState.category) return false;
    if (pState.status && productStatus(p) !== pState.status) return false;
    if (q && !`${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(list.length / pState.pageSize));
  if (pState.page > totalPages) pState.page = totalPages;
  const start = (pState.page - 1) * pState.pageSize;
  const pageItems = list.slice(start, start + pState.pageSize);
  const allChecked = pageItems.length > 0 && pageItems.every((p) => pState.selected.has(p.id));

  const bulkHtml = pState.selected.size ? `
    <div class="bulk-bar">
      <span><b>${pState.selected.size}</b> product(s) selected</span>
      <div class="bulk-actions">
        <button type="button" class="mini-btn" id="bulkShow">Show on store</button>
        <button type="button" class="mini-btn" id="bulkHide">Hide from store</button>
        ${me.role === 'admin' ? '<button type="button" class="mini-btn danger" id="bulkDelete">Delete selected</button>' : ''}
        <button type="button" class="mini-btn" id="bulkClear">Clear</button>
      </div>
    </div>` : '';

  const bodyHtml = !pageItems.length
    ? '<div class="empty">No products match your filter.</div>'
    : pState.mode === 'grid'
      ? `<div class="prod-grid">${pageItems.map((p) => {
          const total = SIZES.reduce((a, s) => a + Number(p.stock?.[s] || 0), 0);
          return `<article class="prod-card">
            <img src="${esc(p.image)}" alt="${esc(p.name)}">
            <b>${esc(p.name)}</b>
            <div class="price">${rupees(p.price)} <span class="cat-pill" style="margin-left:6px">${esc(p.category)}</span></div>
            <div style="display:flex;flex-wrap:wrap;gap:4px">${QUICK_SIZES.map((s) => `<span class="chip ${p.stock[s] === 0 ? 'red' : p.stock[s] <= lowStock ? 'low' : ''}">${s} ${p.stock[s]}</span>`).join('')}</div>
            <div class="row-actions" style="margin-top:auto;justify-content:space-between;padding-top:6px">
              <small style="color:var(--muted)">Total: ${total}</small>
              <span class="row-actions"><button class="mini-btn" data-edit="${p.id}">Edit</button>${me.role === 'admin' ? `<button class="mini-btn danger" data-del="${p.id}">Delete</button>` : ''}</span>
            </div>
          </article>`;
        }).join('')}</div>`
      : `<div class="table-wrap"><table>
          <thead><tr>
            <th style="width:34px"><input type="checkbox" class="chk" id="chkAll" ${allChecked ? 'checked' : ''} aria-label="Select all"></th>
            <th>Product</th>
            <th>Category</th>
            <th>Price</th>
            <th>Size-wise quick stock</th>
            <th class="num">Total</th>
            <th class="num sticky-actions">Actions</th>
          </tr></thead>
          <tbody>
            ${pageItems.map((p) => {
              const total = SIZES.reduce((a, s) => a + Number(p.stock?.[s] || 0), 0);
              return `<tr>
                <td><input type="checkbox" class="chk" data-chk="${p.id}" ${pState.selected.has(p.id) ? 'checked' : ''} aria-label="Select ${esc(p.name)}"></td>
                <td>${thumb(p)}${p.active ? '' : ' <span class="chip">Hidden</span>'}</td>
                <td><span class="cat-pill">${esc(p.category)}</span></td>
                <td><b>${rupees(p.price)}</b></td>
                <td><div class="size-chips">
                  ${QUICK_SIZES.map((s) => {
                    const qty = Number(p.stock?.[s] || 0);
                    const cls = qty === 0 ? 'zero' : qty <= lowStock ? 'low' : '';
                    return `<span class="size-ctrl ${cls}">
                      <button type="button" data-step="${p.id}:${s}:-1" title="Decrease ${s}">−</button>
                      <span class="sz-lbl">${s}</span>
                      <span class="sz-val">${qty}</span>
                      <button type="button" data-step="${p.id}:${s}:1" title="Increase ${s}">+</button>
                    </span>`;
                  }).join('')}
                </div></td>
                <td class="num"><b>${total}</b></td>
                <td class="num sticky-actions"><div class="row-actions">
                  <button class="mini-btn" data-edit="${p.id}">Edit</button>
                  ${me.role === 'admin' ? `<button class="mini-btn danger" data-del="${p.id}">Delete</button>` : ''}
                </div></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table></div>`;

  const nums = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - pState.page) <= 1) nums.push(i);
    else if (nums.at(-1) !== '…') nums.push('…');
  }

  return `<section class="inventory-panel" id="productsPanel">
    <div class="panel-toolbar">
      <div><h2>${title}</h2><p>${subtitle}</p></div>
      <div class="toolbar-controls">
        <input type="search" id="pSearch" placeholder="Filter name or SKU..." value="${esc(pState.search)}">
        <select id="pCat">
          <option value="">All Categories</option>
          ${cats.map((c) => `<option value="${esc(c)}"${pState.category === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
        <select id="pStatus">
          <option value="">All Stock Status</option>
          <option value="in"${pState.status === 'in' ? ' selected' : ''}>In Stock</option>
          <option value="low"${pState.status === 'low' ? ' selected' : ''}>Low Stock</option>
          <option value="out"${pState.status === 'out' ? ' selected' : ''}>Out of Stock</option>
        </select>
        <div class="view-toggle" role="group" aria-label="View mode">
          <button type="button" id="modeList" class="${pState.mode === 'list' ? 'active' : ''}" title="List view">${ICONS.list}</button>
          <button type="button" id="modeGrid" class="${pState.mode === 'grid' ? 'active' : ''}" title="Grid view">${ICONS.grid}</button>
        </div>
      </div>
    </div>
    ${bulkHtml}
    ${bodyHtml}
    <div class="pagination">
      <span>Showing ${list.length ? start + 1 : 0}–${Math.min(start + pState.pageSize, list.length)} of ${list.length} products</span>
      <div class="page-btns">
        <button type="button" class="page-btn" data-page="${pState.page - 1}" ${pState.page <= 1 ? 'disabled' : ''}>‹</button>
        ${nums.map((n) => n === '…'
          ? '<span style="padding:0 4px;color:var(--muted)">…</span>'
          : `<button type="button" class="page-btn ${n === pState.page ? 'active' : ''}" data-page="${n}">${n}</button>`).join('')}
        <button type="button" class="page-btn" data-page="${pState.page + 1}" ${pState.page >= totalPages ? 'disabled' : ''}>›</button>
      </div>
    </div>
  </section>`;
}

function bindProductsBlock(products, rerender) {
  const root = $('productsPanel');
  if (!root) return;

  const sInput = $('pSearch');
  if (sInput) sInput.oninput = () => {
    const pos = sInput.selectionStart ?? sInput.value.length;
    pState.search = sInput.value;
    pState.page = 1;
    rerender();
    const nextInput = $('pSearch');
    if (nextInput) { nextInput.focus(); nextInput.setSelectionRange(pos, pos); }
  };
  if ($('pCat')) $('pCat').onchange = () => { pState.category = $('pCat').value; pState.page = 1; rerender(); };
  if ($('pStatus')) $('pStatus').onchange = () => { pState.status = $('pStatus').value; pState.page = 1; rerender(); };
  if ($('modeList')) $('modeList').onclick = () => { pState.mode = 'list'; rerender(); };
  if ($('modeGrid')) $('modeGrid').onclick = () => { pState.mode = 'grid'; rerender(); };

  root.querySelectorAll('[data-page]').forEach((b) => {
    b.onclick = () => { pState.page = Number(b.dataset.page); rerender(); };
  });

  if ($('chkAll')) {
    $('chkAll').onchange = () => {
      const checked = $('chkAll').checked;
      root.querySelectorAll('[data-chk]').forEach((c) => {
        const id = Number(c.dataset.chk);
        if (checked) pState.selected.add(id); else pState.selected.delete(id);
      });
      rerender();
    };
  }
  root.querySelectorAll('[data-chk]').forEach((c) => {
    c.onchange = () => {
      const id = Number(c.dataset.chk);
      if (c.checked) pState.selected.add(id); else pState.selected.delete(id);
      rerender();
    };
  });
  if ($('bulkClear')) $('bulkClear').onclick = () => { pState.selected.clear(); rerender(); };
  if ($('bulkHide')) $('bulkHide').onclick = safe(async () => {
    for (const id of pState.selected) await api(`products/${id}`, 'PATCH', { active: false });
    pState.selected.clear(); toast('Selected products hidden'); await show(view);
  });
  if ($('bulkShow')) $('bulkShow').onclick = safe(async () => {
    for (const id of pState.selected) await api(`products/${id}`, 'PATCH', { active: true });
    pState.selected.clear(); toast('Selected products shown'); await show(view);
  });
  if ($('bulkDelete')) $('bulkDelete').onclick = safe(async () => {
    const count = pState.selected.size;
    if (!confirm(`Delete ${count} selected product(s)? Products with sales history are hidden instead.`)) return;
    let deleted = 0, hidden = 0;
    for (const id of [...pState.selected]) {
      const r = await api(`products/${id}`, 'DELETE');
      if (r.hidden) hidden++; else deleted++;
    }
    pState.selected.clear();
    toast(hidden ? `${deleted} deleted, ${hidden} hidden (has history)` : `${deleted} product(s) deleted`);
    await show(view);
  });

  root.querySelectorAll('[data-step]').forEach((b) => {
    b.onclick = safe(async () => {
      const [idStr, size, deltaStr] = b.dataset.step.split(':');
      const id = Number(idStr), delta = Number(deltaStr);
      const p = products.find((x) => x.id === id);
      if (!p) return;
      const next = Math.max(0, Number(p.stock?.[size] || 0) + delta);
      if (next === p.stock[size]) return;
      b.disabled = true;
      await api(`products/${id}`, 'PATCH', { stock: { [size]: next } });
      p.stock[size] = next;
      updateBadges(products);
      toast(`${p.name} (${size}) updated to ${next}`);
      rerender();
    });
  });

  root.querySelectorAll('[data-edit]').forEach((b) => {
    b.onclick = () => editor(products.find((p) => p.id === Number(b.dataset.edit)));
  });
  root.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = safe(async () => {
      const id = Number(b.dataset.del);
      if (!confirm('Delete this product? Products with sales history are hidden instead.')) return;
      const r = await api(`products/${id}`, 'DELETE');
      pState.selected.delete(id);
      toast(r.hidden ? 'Hidden from the store (it has history)' : 'Deleted');
      await show(view);
    });
  });
}

/* ---------------- views ---------------- */

function renderDemandBlock(demand, { limit = 10, compact = false } = {}) {
  const rows = (demand || []).slice(0, limit);
  const maxLikes = Math.max(1, ...rows.map((p) => Number(p.likes || 0)));
  const totalLikes = (demand || []).reduce((sum, p) => sum + Number(p.likes || 0), 0);
  const head = compact
    ? `<div class="panel-toolbar" style="margin-bottom:12px">
        <div><h2>Most Demanded</h2><p>${totalLikes} total like${totalLikes === 1 ? '' : 's'} across ${(demand || []).length} product${(demand || []).length === 1 ? '' : 's'} · updates live</p></div>
        <button type="button" class="secondary-btn" id="viewAllDemand" style="height:34px;font-size:12px">View all</button>
      </div>`
    : `<div class="panel-toolbar" style="margin-bottom:12px">
        <div><h2>Ranked by customer likes</h2><p>${totalLikes} total like${totalLikes === 1 ? '' : 's'} across ${(demand || []).length} product${(demand || []).length === 1 ? '' : 's'} · highest count first · updates live</p></div>
      </div>`;

  const body = table(
    compact
      ? ['Rank', 'Product', '#Likes', 'Liked sizes', '#In stock', 'Status']
      : ['Rank', 'Product', '#Likes', '#This week', 'Liked in sizes', '#Sold 30 days', '#In stock', 'Action'],
    rows.map((p, i) => {
      const pct = Math.max(8, Math.round((Number(p.likes || 0) / maxLikes) * 100));
      const likesCell = `<td class="num"><div class="like-cell"><span class="like-pill">♥ ${p.likes}</span><span class="like-bar"><i style="width:${pct}%"></i></span></div></td>`;
      const sizesCell = `<td>${Object.entries(p.wanted || {}).map(([s, n]) => `<span class="chip ${p.stock[s] ? '' : 'red'}">${s} × ${n}</span>`).join('') || '—'}</td>`;
      const statusHtml = p.missing.length
        ? `<span class="chip red">Restock ${p.missing.join(', ')}</span>`
        : p.units <= lowStock * 2
          ? '<span class="chip low">Running low</span>'
          : p.sold30 === 0
            ? '<span class="chip">Liked, not bought</span>'
            : '<span class="chip">OK</span>';
      return compact
        ? `<tr>
            <td><span class="rank-badge ${i < 3 ? 'top' : ''}">#${i + 1}</span></td>
            <td>${thumb(p)}</td>
            ${likesCell}
            ${sizesCell}
            <td class="num"><b>${p.units}</b></td>
            <td>${statusHtml}</td>
          </tr>`
        : `<tr>
            <td><span class="rank-badge ${i < 3 ? 'top' : ''}">#${i + 1}</span></td>
            <td>${thumb(p)}</td>
            ${likesCell}
            <td class="num">${p.likesWeek || 0}</td>
            ${sizesCell}
            <td class="num">${p.sold30 || 0}</td>
            <td class="num"><b>${p.units}</b></td>
            <td>${statusHtml}</td>
          </tr>`;
    }),
    'No likes yet. When a customer taps the heart on the store, it appears here ranked by count.'
  );
  return `<section class="inventory-panel" id="${compact ? 'overviewDemand' : 'demandPanel'}">${head}${body}</section>`;
}

const VIEWS = {
  overview: {
    title: 'Inventory Overview',
    subtitle: 'Manage your products, stock, and inventory across all stores.',
    greeting: true,
    icon: 'home',
    label: 'Dashboard',
    admin: true,
    live: true,
    async render() {
      const [r, waiting, prodRes] = await Promise.all([getReport(), api('admin/unmatched'), api('products')]);
      cachedProducts = prodRes.products || [];
      updateBadges(cachedProducts);
      const m = computeStockMetrics(cachedProducts);
      const t = r.totals;
      VIEWS.overview.report = r;

      $('viewActions').innerHTML = `
        <span class="store-chip-btn">${ICONS.store} Main Store · Manjeri</span>
        <button class="primary-btn" id="addProductTop">＋ Add Product</button>`;
      $('addProductTop').onclick = () => editor();

      return `
        ${waiting.length ? `<div class="warn">${waiting.length} item code(s) from your billing software are not matched yet. Open <b>Billing sync</b>.</div>` : ''}
        <div class="stats">
          ${card('Total Products', m.totalProducts, 'Active across all collections', 'good', 'box')}
          ${card('Total Units in Stock', m.totalUnits.toLocaleString('en-IN'), 'All sizes combined', 'good', 'layers')}
          ${card('Low Stock Products', m.low, `1–${lowStock} units remaining`, 'bad', 'alert')}
          ${card('Out of Stock', m.out, 'Hidden from customer store', 'bad', 'bag')}
        </div>
        <div class="analytics-grid">
          <div class="card">
            <div class="card-head"><div><h2>Stock Status</h2><p>Current variant distribution</p></div></div>
            ${renderDonut(m)}
          </div>
          <div class="card">
            <div class="card-head">
              <div><h2>Inventory Trend</h2><p>Daily sales activity</p></div>
              <select class="pill-select" id="trendRange" aria-label="Date range">
                <option value="7"${range.from === dayIST(7) ? ' selected' : ''}>Last 7 Days</option>
                <option value="30"${range.from === dayIST(30) ? ' selected' : ''}>Last 30 Days</option>
                <option value="90"${range.from === dayIST(90) ? ' selected' : ''}>Last 90 Days</option>
              </select>
            </div>
            ${renderTrendChart(r.daily, m.totalUnits)}
          </div>
        </div>
        <div id="overviewDemandWrap">${renderDemandBlock(r.demand, { limit: 5, compact: true })}</div>
        <div id="overviewProducts">${renderProductsBlock(cachedProducts)}</div>
        <div class="stats compact-stats">
          ${card('Sales today', rs(r.today.sales), `${r.today.bills} bills · ${r.today.units} pieces`)}
          ${card('Gross profit today', rs(r.today.gross), 'After GST and item cost')}
          ${card('Sales in period', rs(t.sales), `${t.bills} bills · ${t.units} pieces`)}
          ${card(t.net < 0 ? 'Net loss' : 'Net profit', rs(Math.abs(t.net)), 'Gross profit minus expenses', t.net < 0 ? 'bad' : 'good')}
        </div>`;
    },
    bind() {
      const bindRange = () => {
        if ($('trendRange')) $('trendRange').onchange = safe(async () => {
          range.from = dayIST(Number($('trendRange').value));
          range.to = dayIST();
          await show('overview');
        });
      };
      const bindDemandLink = () => {
        if ($('viewAllDemand')) $('viewAllDemand').onclick = () => show('demand');
      };
      const rerender = () => {
        $('overviewProducts').innerHTML = renderProductsBlock(cachedProducts);
        bindProductsBlock(cachedProducts, rerender);
      };
      bindRange();
      bindDemandLink();
      bindProductsBlock(cachedProducts, rerender);
    },
    async refreshLive() {
      const r = await getReport();
      const wrap = $('overviewDemandWrap');
      if (wrap && view === 'overview') {
        wrap.innerHTML = renderDemandBlock(r.demand, { limit: 5, compact: true });
        if ($('viewAllDemand')) $('viewAllDemand').onclick = () => show('demand');
      }
    },
  },

  products: {
    title: 'Products',
    subtitle: 'Add, edit, filter, and update size-wise stock quantities.',
    icon: 'box',
    label: 'Products',
    async render() {
      const { products } = await api('products');
      cachedProducts = products || [];
      updateBadges(cachedProducts);
      $('viewActions').innerHTML = '<button class="primary-btn" id="addProduct">＋ Add Product</button>';
      $('addProduct').onclick = () => editor();
      return `<div id="pBlock">${renderProductsBlock(cachedProducts, { title: 'Products & Quick Stock', subtitle: 'All catalog items synced directly with your storefront.' })}</div>`;
    },
    bind() {
      const rerender = () => {
        $('pBlock').innerHTML = renderProductsBlock(cachedProducts, { title: 'Products & Quick Stock', subtitle: 'All catalog items synced directly with your storefront.' });
        bindProductsBlock(cachedProducts, rerender);
      };
      bindProductsBlock(cachedProducts, rerender);
    },
  },

  lowstock: {
    title: 'Low Stock',
    subtitle: 'Variants running low or sold out that need restocking.',
    icon: 'alert',
    label: 'Low Stock',
    badge: true,
    async render() {
      const { products } = await api('products');
      cachedProducts = products || [];
      updateBadges(cachedProducts);
      const flagged = [];
      for (const p of cachedProducts) {
        for (const s of SIZES) {
          const q = Number(p.stock?.[s] || 0);
          if (q <= lowStock) flagged.push({ p, s, q });
        }
      }
      flagged.sort((a, b) => a.q - b.q);
      VIEWS.lowstock.flagged = flagged;
      return panel(`Attention needed (${flagged.length} variants)`, table(
        ['Product', 'Size', '#Current Stock', 'Status', '#Quick Restock'],
        flagged.map((x) => `<tr>
          <td>${thumb(x.p)}</td>
          <td><b>${x.s}</b></td>
          <td class="num"><b>${x.q}</b></td>
          <td><span class="chip ${x.q === 0 ? 'red' : 'low'}">${x.q === 0 ? 'Out of stock' : 'Low stock'}</span></td>
          <td class="num"><button class="mini-btn" data-restock="${x.p.id}:${x.s}:5">+5 units</button></td>
        </tr>`),
        'All variants have healthy stock!'
      ));
    },
    bind() {
      $('view').querySelectorAll('[data-restock]').forEach((b) => {
        b.onclick = safe(async () => {
          const [idStr, size, addStr] = b.dataset.restock.split(':');
          const p = cachedProducts.find((x) => x.id === Number(idStr));
          if (!p) return;
          const next = Number(p.stock?.[size] || 0) + Number(addStr);
          await api(`products/${p.id}`, 'PATCH', { stock: { [size]: next } });
          toast(`Added ${addStr} units to ${p.name} (${size})`);
          await show('lowstock');
        });
      });
    },
  },

  history: {
    title: 'Stock History',
    subtitle: 'Recent inventory adjustments and sales movements.',
    icon: 'clock',
    label: 'Stock History',
    async render() {
      const rows = await api('movements');
      return panel('Movement log', table(
        ['When', 'Product', 'Size', '#Change', 'Reason', 'By'],
        rows.map((m) => `<tr><td>${new Date(m.at).toLocaleString('en-IN')}</td><td><b>${esc(m.name)}</b></td><td>${m.size}</td><td class="num" style="color:${m.change > 0 ? 'var(--positive)' : 'var(--danger)'}"><b>${m.change > 0 ? '+' : ''}${m.change}</b></td><td>${esc(m.reason)}</td><td>${esc(m.user)}</td></tr>`)
      ), 'The last 100 stock changes, with who made them.');
    },
  },

  sell: {
    title: 'Sell & Returns',
    subtitle: 'Record counter sales and returns directly.',
    icon: 'cart',
    label: 'Orders',
    async render() {
      const [{ products }, sales] = await Promise.all([api('products'), api('sales')]);
      VIEWS.sell.products = products.filter((p) => p.active);
      return `${panel('New bill', `
        <div class="row">${field('Product', `<select id="sProduct">${productOptions(VIEWS.sell.products)}</select>`, 'grow')}${field('Size', `<select id="sSize">${sizeOptions()}</select>`)}${field('Qty', '<input id="sQty" type="number" min="1" value="1">')}${field('Price each ₹', '<input id="sPrice" type="number" min="0">')}<button class="secondary-btn" id="sAdd">Add to bill</button></div>
        <p class="note" id="sStock"></p><div id="cart"></div>
        <div class="row">${field('Type', '<select id="sKind"><option value="sale">Sale</option><option value="return">Return (stock comes back)</option></select>')}${field('Paid by', '<select id="sPay"><option>Cash</option><option>UPI</option><option>Card</option></select>')}<button class="primary-btn" id="sSave">Save bill</button></div>`,
        `Use this only if you do not bill in Tally, Zoho or other software. ${me.role === 'admin' ? '' : `Your discount limit is ${maxDiscount}%.`}`)}
      ${panel(me.role === 'admin' ? 'Recent bills' : "Today's bills", table(['Bill', 'Date', 'Source', 'By', '#Pieces', '#Amount', ''], sales.map((s) => `<tr><td><b>${esc(s.ref)}</b>${s.kind === 'return' ? ' <span class="chip red">Return</span>' : ''}</td><td>${s.day}</td><td>${esc(s.source === 'counter' ? s.payment : s.source)}</td><td>${esc(s.user)}</td><td class="num">${s.pieces}</td><td class="num"><b>${rs(s.total)}</b></td><td class="num">${me.role === 'admin' ? `<button class="mini-btn danger" data-cancel="${s.id}">Cancel</button>` : ''}</td></tr>`)))}`;
    },
    bind() {
      const list = VIEWS.sell.products;
      const chosen = () => list.find((p) => p.id === Number($('sProduct').value));
      const info = () => { const p = chosen(); if (p) $('sStock').textContent = `${p.stock[$('sSize').value]} in stock · list price ${rupees(p.price)}`; };
      const pick = () => { $('sPrice').value = chosen()?.price ?? ''; info(); };
      const draw = () => {
        $('cart').innerHTML = table(['Item', 'Size', '#Qty', '#Price', '#Total', ''], cart.map((c, i) => `<tr><td>${esc(c.name)}</td><td>${c.size}</td><td class="num">${c.qty}</td><td class="num">${rupees(c.price)}</td><td class="num">${rupees(c.price * c.qty)}</td><td class="num"><button class="mini-btn" data-drop="${i}">Remove</button></td></tr>`), 'Bill is empty.')
          + (cart.length ? `<h2 style="margin-top:12px">Total ${rupees(cart.reduce((a, c) => a + c.price * c.qty, 0))}</h2>` : '');
        $('cart').querySelectorAll('[data-drop]').forEach((b) => { b.onclick = () => { cart.splice(Number(b.dataset.drop), 1); draw(); }; });
      };
      $('sProduct').onchange = pick; $('sSize').onchange = info; pick(); draw();
      $('sAdd').onclick = () => {
        const p = chosen(), size = $('sSize').value, qty = Number($('sQty').value);
        if (!p || !Number.isInteger(qty) || qty < 1) return toast('Enter a quantity of 1 or more.');
        const same = cart.find((c) => c.productId === p.id && c.size === size);
        if (same) same.qty += qty; else cart.push({ productId: p.id, name: p.name, size, qty, price: Number($('sPrice').value) });
        draw();
      };
      $('sSave').onclick = safe(async () => {
        if (!cart.length) return toast('Add an item first.');
        $('sSave').disabled = true;
        try {
          const r = await api('sales', 'POST', { kind: $('sKind').value, payment: $('sPay').value, items: cart });
          cart = []; toast(`Saved ${r.ref}. Stock updated.`); await show('sell');
        } finally { if ($('sSave')) $('sSave').disabled = false; }
      });
      $('view').querySelectorAll('[data-cancel]').forEach((b) => { b.onclick = safe(async () => {
        if (!confirm('Cancel this bill and put the stock back?')) return;
        await api(`sales/${b.dataset.cancel}/cancel`, 'POST', {}); toast('Bill cancelled'); await show('sell');
      }); });
    },
  },

  demand: {
    title: 'Most Demanded',
    subtitle: 'Ranked by customer likes (highest count first) and requested sizes.',
    icon: 'heart',
    label: 'Most Demanded',
    admin: true,
    live: true,
    dates: true,
    async render() {
      const r = await getReport();
      return renderDemandBlock(r.demand, { limit: 100, compact: false });
    },
  },

  insights: {
    title: 'Reports & Insights',
    subtitle: 'Reorder alerts, size demand, and slow-moving stock.',
    icon: 'file',
    label: 'Reports',
    admin: true,
    dates: true,
    async render() {
      const r = await getReport();
      const sizeData = SIZES.map((s) => ({ label: s, value: r.sizesSold.find((x) => x.size === s)?.units || 0 }));
      const stockData = SIZES.map((s) => ({ label: s, value: r.products.reduce((a, p) => a + p.stock[s], 0) }));
      return `${panel('Reorder now', table(['Product', '#Sold 30 days', '#Likes', '#In stock', '#Days left', 'Sold-out sizes people want'], r.reorder.sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999)).map((p) => `<tr><td>${thumb(p)}</td><td class="num">${p.sold30}</td><td class="num">${p.likes}</td><td class="num">${p.units}</td><td class="num">${p.daysLeft ?? '—'}</td><td>${p.missing.join(', ') || '—'}</td></tr>`), 'Nothing needs reordering right now.'))}
      <div class="two-col">${panel('Sizes sold (selected dates)', bars(sizeData, String))}${panel('Sizes in stock now', bars(stockData, String))}</div>
      ${panel(`Dead stock: no sale in ${r.settings.dead_days} days`, table(['Product', '#Pieces', '#Money locked (cost)', 'Last sold'], r.dead.map((p) => `<tr><td>${thumb(p)}</td><td class="num">${p.units}</td><td class="num">${rs(p.units * p.cost)}</td><td>${p.lastSold || 'Never'}</td></tr>`), 'No dead stock.'))}`;
    },
  },

  purchases: {
    title: 'Purchases',
    subtitle: 'Record supplier invoices to add stock and update average cost.',
    icon: 'truck',
    label: 'Purchases',
    admin: true,
    async render() {
      const [{ products }, list] = await Promise.all([api('products'), api('admin/purchases')]);
      VIEWS.purchases.products = products;
      return `${panel('Record a purchase', `<div class="row">${field('Supplier', '<input id="buySupplier">', 'grow')}${field('Invoice no.', '<input id="buyInvoice">')}${field('Date', `<input id="buyDay" type="date" value="${dayIST()}">`)}</div>
        <div class="row">${field('Product', `<select id="buyProduct">${productOptions(products)}</select>`, 'grow')}${field('Size', `<select id="buySize">${sizeOptions()}</select>`)}${field('Pieces', '<input id="buyQty" type="number" min="1">')}${field('Cost per piece ₹', '<input id="buyCost" type="number" min="0">')}<button class="secondary-btn" id="buyAdd">Add line</button></div>
        <div id="buyLines"></div><button class="primary-btn" id="buySave">Save purchase & add stock</button>`)}
      ${panel('Recent purchases', table(['Date', 'Supplier', 'Invoice', '#Pieces', '#Amount'], list.map((p) => `<tr><td>${p.day}</td><td>${esc(p.supplier)}</td><td>${esc(p.invoice)}</td><td class="num">${p.pieces}</td><td class="num"><b>${rs(p.total)}</b></td></tr>`)))}`;
    },
    bind() {
      let lines = [];
      const draw = () => {
        $('buyLines').innerHTML = lines.length ? table(['Item', 'Size', '#Pieces', '#Cost', '#Total'], lines.map((l) => `<tr><td>${esc(l.name)}</td><td>${l.size}</td><td class="num">${l.qty}</td><td class="num">${rupees(l.unitCost)}</td><td class="num">${rupees(l.qty * l.unitCost)}</td></tr>`)) : '';
      };
      $('buyAdd').onclick = () => {
        const p = VIEWS.purchases.products.find((x) => x.id === Number($('buyProduct').value));
        const qty = Number($('buyQty').value), unitCost = Number($('buyCost').value);
        if (!p || !Number.isInteger(qty) || qty < 1 || !(unitCost > 0)) return toast('Enter pieces and cost per piece.');
        lines.push({ productId: p.id, name: p.name, size: $('buySize').value, qty, unitCost }); draw();
      };
      $('buySave').onclick = safe(async () => {
        if (!lines.length) return toast('Add at least one line.');
        $('buySave').disabled = true;
        try { await api('admin/purchases', 'POST', { supplier: $('buySupplier').value, invoice: $('buyInvoice').value, day: $('buyDay').value, items: lines }); toast('Purchase saved'); await show('purchases'); }
        finally { if ($('buySave')) $('buySave').disabled = false; }
      });
    },
  },

  expenses: {
    title: 'Expenses',
    subtitle: 'Track rent, salaries, utilities, and operating costs.',
    icon: 'receipt',
    label: 'Expenses',
    admin: true,
    async render() {
      const list = await api('admin/expenses');
      return `${panel('Add expense', `<div class="row">${field('Date', `<input id="eDay" type="date" value="${dayIST()}">`)}${field('Category', `<select id="eCat">${['Rent', 'Salary', 'Electricity', 'Transport', 'Marketing', 'Packaging', 'Maintenance', 'Bank & UPI charges', 'Other'].map((c) => `<option>${esc(c)}</option>`).join('')}</select>`)}${field('Amount ₹', '<input id="eAmount" type="number" min="1">')}${field('Note', '<input id="eNote">', 'grow')}<button class="primary-btn" id="eSave">Add</button></div>`)}
      ${panel('Recent expenses', table(['Date', 'Category', 'Note', '#Amount', ''], list.map((e) => `<tr><td>${e.day}</td><td>${esc(e.category)}</td><td>${esc(e.note)}</td><td class="num"><b>${rs(e.amount)}</b></td><td class="num"><button class="mini-btn danger" data-x="${e.id}">Delete</button></td></tr>`)))}`;
    },
    bind() {
      $('eSave').onclick = safe(async () => { await api('admin/expenses', 'POST', { day: $('eDay').value, category: $('eCat').value, amount: $('eAmount').value, note: $('eNote').value }); toast('Expense added'); await show('expenses'); });
      $('view').querySelectorAll('[data-x]').forEach((b) => { b.onclick = safe(async () => { if (!confirm('Delete this expense?')) return; await api(`admin/expenses/${b.dataset.x}`, 'DELETE'); await show('expenses'); }); });
    },
  },

  money: {
    title: 'Profit & Loss',
    subtitle: 'Revenue, GST, item costs, and margins.',
    icon: 'chart',
    label: 'Profit & Loss',
    admin: true,
    dates: true,
    async render() {
      const r = await getReport(), t = r.totals;
      VIEWS.money.data = r;
      const line = (a, b, strong) => `<tr><td>${strong ? `<b>${a}</b>` : a}</td><td class="num">${strong ? `<b>${b}</b>` : b}</td></tr>`;
      const sold = r.products.filter((p) => p.soldUnits > 0).sort((a, b) => b.profit - a.profit);
      return `<div class="two-col">
        ${panel('Profit & loss statement', table(['', '#Amount'], [
          line('Sales including GST', rs(t.sales)), line('Less: GST', rs(-t.tax)), line('Revenue', rs(t.revenue), true), line('Less: cost of items sold', rs(-t.cogs)), line('Gross profit', rs(t.gross), true),
          ...r.expenses.map((e) => line('Less: ' + esc(e.category), rs(-e.amount))), line(t.net < 0 ? 'Net loss' : 'Net profit', rs(t.net), true), line('Discounts given', rs(t.discount)),
        ]) + '<div style="margin-top:12px"><button class="secondary-btn" id="exportPL">Download CSV for accountant</button></div>')}
        <div>${panel('Where the money went', bars(r.expenses.map((e) => ({ label: e.category, value: e.amount })), rs))}
        ${panel('Money received by', bars(r.payments.map((p) => ({ label: p.method, value: p.amount })), rs))}</div>
      </div>
      ${panel('Cost analysis by product', table(['Product', '#Cost', '#Price', '#Margin', '#Sold', '#Sales', '#Profit'], sold.map((p) => `<tr><td>${thumb(p)}</td><td class="num">${p.cost ? rs(p.cost) : '—'}</td><td class="num">${rs(p.price)}</td><td class="num">${p.cost && p.price ? Math.round((p.price - p.cost) / p.price * 100) + '%' : '—'}</td><td class="num">${p.soldUnits}</td><td class="num">${rs(p.sales)}</td><td class="num ${p.profit < 0 ? 'danger' : ''}">${rs(p.profit)}</td></tr>`), 'No sales in these dates.'))}`;
    },
    bind() {
      $('exportPL').onclick = () => {
        const r = VIEWS.money.data, t = r.totals, n = (v) => (v / 100).toFixed(2);
        download(`profit-loss-${r.from}-to-${r.to}.csv`, [['Item', 'Amount (INR)'], ['Sales incl. GST', n(t.sales)], ['GST', n(t.tax)], ['Revenue', n(t.revenue)], ['Cost of items sold', n(t.cogs)], ['Gross profit', n(t.gross)], ...r.expenses.map((e) => [`Expense: ${e.category}`, n(e.amount)]), ['Net profit / loss', n(t.net)]]);
      };
    },
  },

  sync: {
    title: 'Billing Sync',
    subtitle: 'Connect TallyPrime, Zoho Books, or CSV imports.',
    icon: 'sync',
    label: 'Billing Sync',
    admin: true,
    async render() {
      const [cfg, waiting, { products }] = await Promise.all([api('admin/settings'), api('admin/unmatched'), api('products')]);
      VIEWS.sync.data = { waiting, products };
      const origin = location.origin;
      return `${panel('1. API key', `<p class="note">${cfg.has_api_key ? 'A key exists. Creating a new one stops the old one working.' : 'No key yet. Create one to connect your billing software.'}</p><button class="primary-btn" id="newKey">Create new API key</button><pre id="keyOut" class="hidden" style="margin-top:12px"></pre>`)}
      ${panel('2. Items waiting to be matched', table(['Code', 'From', '#Pieces', 'Product', 'Size', ''], waiting.map((w, i) => `<tr><td><b>${esc(w.code)}</b></td><td>${esc(w.source)}</td><td class="num">${w.qty}</td><td><select class="cell-input" id="mp${i}">${productOptions(products)}</select></td><td><select class="cell-input" id="ms${i}">${sizeOptions()}</select></td><td class="num"><button class="mini-btn" data-match="${i}">Match</button></td></tr>`), 'Everything is matched.'))}
      ${panel('TallyPrime / Zoho / CSV', `<p class="note">Zoho webhook: <code>${esc(origin)}/api/integrations/zoho</code> (header <b>X-API-Key</b>)</p>
        <div class="row">${field('Zoho webhook secret (optional)', `<input id="zSecret" placeholder="${cfg.has_zoho_secret ? 'saved — type to replace' : '12–50 letters and numbers'}">`, 'grow')}<button class="secondary-btn" id="zSave">Save secret</button></div>
        <p class="note">TallyPrime connector (run from the <b>integrations</b> folder):</p><pre>set UT_URL=${esc(origin)}\nset UT_API_KEY=your-key\npython tally_sync.py --from ${dayIST()}</pre>
        <p class="note">CSV import columns: <b>invoice_no, date, sku, qty, price</b></p><input type="file" id="csv" accept=".csv,text/csv">`)}`;
    },
    bind() {
      const { waiting } = VIEWS.sync.data;
      $('newKey').onclick = safe(async () => {
        const { key } = await api('admin/api-key', 'POST', {});
        $('keyOut').textContent = `${key}\n\nCopy it now. It is shown only once.`; $('keyOut').classList.remove('hidden');
      });
      if ($('zSave')) $('zSave').onclick = safe(async () => { await api('admin/settings', 'PATCH', { zoho_secret: $('zSecret').value }); toast('Zoho secret saved'); await show('sync'); });
      $('view').querySelectorAll('[data-match]').forEach((b) => { b.onclick = safe(async () => {
        const i = Number(b.dataset.match);
        const r = await api('admin/unmatched', 'POST', { code: waiting[i].code, productId: Number($(`mp${i}`).value), size: $(`ms${i}`).value });
        toast(`Matched. ${r.applied} waiting line(s) applied.`); await show('sync');
      }); });
      $('csv').onchange = safe(async () => {
        const file = $('csv').files[0]; if (!file) return;
        const [head, ...rows] = parseCsv(await file.text());
        const col = (n) => head.findIndex((h) => h.trim().toLowerCase() === n);
        const idx = ['invoice_no', 'date', 'sku', 'qty', 'price'].map(col);
        if (idx.includes(-1)) throw new Error('CSV needs columns: invoice_no, date, sku, qty, price');
        const invoices = new Map();
        for (const [n, row] of rows.entries()) {
          const [invoice_no, date, sku, qty, price] = idx.map((i) => (row[i] || '').trim());
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Row ${n + 2}: date must be YYYY-MM-DD.`);
          if (!invoices.has(invoice_no)) invoices.set(invoice_no, { invoice_no, date, items: [] });
          invoices.get(invoice_no).items.push({ sku, qty, price });
        }
        const all = [...invoices.values()];
        for (let i = 0; i < all.length; i += 20) await api('admin/import', 'POST', { invoices: all.slice(i, i + 20) });
        toast(`Imported ${all.length} invoice(s)`); await show('sync');
      });
    },
  },

  settings: {
    title: 'Settings',
    subtitle: 'Staff accounts, shop rules, and storefront QR code.',
    icon: 'settings',
    label: 'Settings',
    bottom: true,
    admin: true,
    async render() {
      const [users, cfg] = await Promise.all([api('admin/users'), api('admin/settings')]);
      return `${panel('Staff accounts', table(['Name', 'Username', 'Role', 'Status', ''], users.map((u) => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.username)}</td><td>${u.role}</td><td><span class="chip">${u.active ? 'Active' : 'Disabled'}</span></td><td class="num"><div class="row-actions"><button class="mini-btn" data-reset="${u.id}">Reset password</button><button class="mini-btn ${u.active ? 'danger' : ''}" data-toggle="${u.id}" data-on="${u.active}">${u.active ? 'Disable' : 'Enable'}</button></div></td></tr>`))
        + `<div class="row" style="margin-top:16px">${field('Name', '<input id="uName">')}${field('Username', '<input id="uUser" autocomplete="off">')}${field('Password (8+)', '<input id="uPass" type="password" autocomplete="new-password">')}${field('Role', '<select id="uRole"><option value="employee">Employee</option><option value="admin">Admin</option></select>')}<button class="primary-btn" id="uAdd">Add account</button></div>`)}
      ${panel('Shop rules', `<div class="row">${field('GST registered', `<select id="gst"><option value="1"${cfg.gst_registered ? ' selected' : ''}>Yes (5% / 18%)</option><option value="0"${cfg.gst_registered ? '' : ' selected'}>No</option></select>`, 'grow')}${field('Low stock ≤', `<input id="low" type="number" value="${cfg.low_stock}">`)}${field('Max discount %', `<input id="disc" type="number" value="${cfg.max_discount}">`)}${field('Dead stock days', `<input id="dead" type="number" value="${cfg.dead_days}">`)}<button class="primary-btn" id="cfgSave">Save</button></div>`)}
      ${panel('Store QR code', `<p class="note">Print this for your store. Scanning opens <b>${esc(location.origin)}</b></p><img alt="Store QR code" width="180" height="180" style="background:#fff;padding:10px;border-radius:14px;border:1px solid var(--border)" src="https://api.qrserver.com/v1/create-qr-code/?size=360x360&data=${encodeURIComponent(location.origin)}">`)}`;
    },
    bind() {
      $('uAdd').onclick = safe(async () => { await api('admin/users', 'POST', { name: $('uName').value, username: $('uUser').value, password: $('uPass').value, role: $('uRole').value }); toast('Account added'); await show('settings'); });
      $('cfgSave').onclick = safe(async () => { await api('admin/settings', 'PATCH', { gst_registered: $('gst').value === '1', low_stock: $('low').value, max_discount: $('disc').value, dead_days: $('dead').value }); lowStock = Number($('low').value); updateBadges(cachedProducts); toast('Saved'); });
      $('view').querySelectorAll('[data-toggle]').forEach((b) => { b.onclick = safe(async () => { await api(`admin/users/${b.dataset.toggle}`, 'PATCH', { active: b.dataset.on !== '1' }); await show('settings'); }); });
      $('view').querySelectorAll('[data-reset]').forEach((b) => { b.onclick = () => {
        openModal(`<h2>Reset password</h2>${field('New password (8+ characters)', '<input id="newPass" type="password" autocomplete="new-password">')}<div class="form-actions"><button class="primary-btn" id="newPassSave">Save</button></div>`);
        $('newPassSave').onclick = safe(async () => { await api(`admin/users/${b.dataset.reset}`, 'PATCH', { password: $('newPass').value }); closeModal(); toast('Password changed'); });
      }; });
    },
  },

  account: {
    title: 'My Password',
    subtitle: 'Update your account password.',
    icon: 'lock',
    label: 'My Password',
    bottom: true,
    async render() {
      return panel('', `<div class="row">${field('Current password', '<input id="cur" type="password" autocomplete="current-password">')}${field('New password (8+)', '<input id="next" type="password" autocomplete="new-password">')}<button class="primary-btn" id="passSave">Change password</button></div>`);
    },
    bind() {
      $('passSave').onclick = safe(async () => { await api('auth/password', 'POST', { current: $('cur').value, password: $('next').value }); toast('Password changed'); $('cur').value = $('next').value = ''; });
    },
  },
};

function parseCsv(s) {
  const rows = [[]]; let cell = '', quoted = false;
  s = s.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else cell += c;
  }
  rows.at(-1).push(cell);
  return rows.filter((r) => r.some((v) => v.trim()));
}

/* ---------------- product editor ---------------- */

async function uploadPhoto(file) {
  const img = await createImageBitmap(file);
  const encode = (maxDim, mime, quality, bg) => {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    const ctx = c.getContext('2d');
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(mime, quality);
  };
  let dataUrl = encode(900, 'image/webp', 0.82);
  // Some browsers fall back to huge PNGs for webp; re-encode as compact JPEG if still large.
  if (dataUrl.length > 500000) {
    for (const [dim, q] of [[900, 0.82], [900, 0.7], [760, 0.65], [640, 0.58]]) {
      dataUrl = encode(dim, 'image/jpeg', q, '#ffffff');
      if (dataUrl.length <= 500000) break;
    }
  }
  return (await api('images', 'POST', { dataUrl })).url;
}

function editor(p) {
  openModal(`<p class="eyebrow">PRODUCT</p><h2>${p ? 'Edit product' : 'Add product'}</h2>
    <div class="row">${field('Name', `<input id="fName" value="${esc(p?.name)}">`, 'grow')}${field('SKU', `<input id="fSku" value="${esc(p?.sku)}" placeholder="auto">`)}</div>
    <div class="row">${field('Category', `<input id="fCat" list="cats" value="${esc(p?.category || 'Shirts')}"><datalist id="cats"><option>Shirts</option><option>Pants</option><option>T-shirts</option><option>Hoodies</option><option>Jackets</option><option>Accessories</option></datalist>`)}${field('Selling price ₹', `<input id="fPrice" type="number" min="0" value="${p?.price ?? ''}">`)}${me.role === 'admin' ? field('Cost price ₹', `<input id="fCost" type="number" min="0" value="${p?.cost ?? ''}">`) : ''}</div>
    <div class="row">${field('Colour', `<input id="fColor" value="${esc(p?.color)}">`)}${field('On the store', `<select id="fActive"><option value="1">Shown</option><option value="0"${p && !p.active ? ' selected' : ''}>Hidden</option></select>`)}</div>
    <div class="row">${field('Description', `<input id="fDesc" value="${esc(p?.description)}">`, 'grow')}</div>
    <div class="row">${field('Photo', '<input id="fFile" type="file" accept="image/*">', 'grow')}${p?.image ? `<img class="thumb" src="${esc(p.image)}" alt="">` : ''}</div>
    <h3>Pieces in stock</h3><div class="stock-inputs">${SIZES.map((s) => `<label>${s}<input id="q${s}" type="number" min="0" value="${p?.stock[s] ?? 0}"></label>`).join('')}</div>
    <div class="form-actions modal-footer">
      ${p && me.role === 'admin' ? '<button type="button" class="mini-btn danger modal-del-btn" id="fDelete">Delete product</button>' : '<span></span>'}
      <div class="row-actions"><button type="button" class="secondary-btn" id="fCancel">Cancel</button><button class="primary-btn" id="fSave">Save product</button></div>
    </div>`);
  $('fCancel').onclick = closeModal;
  if ($('fDelete')) $('fDelete').onclick = safe(async () => {
    if (!confirm(`Delete "${p.name}"? Products with sales history are hidden instead.`)) return;
    $('fDelete').disabled = true;
    try {
      const r = await api(`products/${p.id}`, 'DELETE');
      pState.selected.delete(p.id);
      closeModal();
      toast(r.hidden ? 'Hidden from the store (it has history)' : 'Product deleted');
      await show(view === 'overview' ? 'overview' : 'products');
    } finally { if ($('fDelete')) $('fDelete').disabled = false; }
  });
  $('fSave').onclick = safe(async () => {
    $('fSave').disabled = true;
    try {
      const body = { name: $('fName').value, category: $('fCat').value, price: $('fPrice').value, color: $('fColor').value, description: $('fDesc').value, active: $('fActive').value === '1' };
      if ($('fSku').value.trim()) body.sku = $('fSku').value;
      if (me.role === 'admin' && $('fCost').value !== '') body.cost = $('fCost').value;
      if ($('fFile').files[0]) body.image = await uploadPhoto($('fFile').files[0]);
      body.stock = Object.fromEntries(SIZES.filter((s) => !p || Number($(`q${s}`).value) !== p.stock[s]).map((s) => [s, Number($(`q${s}`).value)]));
      await api(p ? `products/${p.id}` : 'products', p ? 'PATCH' : 'POST', body);
      closeModal(); toast('Product saved'); await show(view === 'overview' ? 'overview' : 'products');
    } finally { if ($('fSave')) $('fSave').disabled = false; }
  });
}

/* ---------------- shell & navigation ---------------- */

function closeDrawer() {
  $('sidebar').classList.remove('open');
  $('sidebarScrim').classList.add('hidden');
}

async function show(name) {
  const v = VIEWS[name];
  if (!v || (v.admin && me.role !== 'admin')) return;
  view = name;
  clearInterval(timer);
  closeDrawer();

  $('viewTitle').textContent = v.title;
  $('viewSubtitle').textContent = v.subtitle || '';
  $('pageGreeting').classList.toggle('hidden', !v.greeting);
  if (v.greeting) {
    const h = new Date().getHours();
    $('pageGreeting').textContent = h < 12 ? 'Good morning,' : h < 17 ? 'Good afternoon,' : 'Good evening,';
  }
  $('viewActions').innerHTML = '';
  if (v.dates) dateBar(safe(() => show(name)));

  document.querySelectorAll('.side-nav .side-link').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
  $('view').innerHTML = '<section class="inventory-panel"><div class="empty">Loading…</div></section>';
  try {
    const html = await v.render();
    if (view !== name) return;
    $('view').innerHTML = html;
    v.bind?.();
    if (v.live) {
      timer = setInterval(async () => {
        if (document.hidden || document.activeElement?.tagName === 'INPUT') return;
        try {
          if (v.refreshLive) await v.refreshLive();
          else {
            const next = await v.render();
            if (view === name) { $('view').innerHTML = next; v.bind?.(); }
          }
        } catch {}
      }, 10000);
    }
  } catch (err) {
    if (view !== name) return;
    $('view').innerHTML = `<section class="inventory-panel"><div class="empty"><p class="danger" style="margin:0 0 12px">${esc(err.message || 'Could not load this section.')}</p><button type="button" class="secondary-btn" id="retryViewBtn">Retry</button></div></section>`;
    if ($('retryViewBtn')) $('retryViewBtn').onclick = () => show(name);
    toast(err.message || 'Failed to load section.');
  }
}

function showLogin() {
  me = null; cart = []; clearInterval(timer); closeModal();
  $('app').classList.add('hidden');
  $('view').innerHTML = '';
  $('loginForm').classList.remove('hidden');
}

async function start() {
  let data;
  try { data = await api('auth/me'); }
  catch { showLogin(); return; }
  me = data.user; maxDiscount = data.maxDiscount; lowStock = data.lowStock;
  $('loginForm').classList.add('hidden');
  $('app').classList.remove('hidden');

  const initials = (me.name || 'UT').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  $('avatarInitials').textContent = initials;
  $('whoami').textContent = me.name;
  $('whoamiRole').textContent = me.role;
  $('roleLabel').textContent = me.role === 'admin' ? 'Manjeri · Admin' : 'Manjeri · Staff';

  const makeBtn = ([k, v]) => `<button type="button" class="side-link" data-view="${k}">
    ${ICONS[v.icon] || ''}
    <span>${v.label || v.title}</span>
    ${v.badge ? `<b class="nav-badge hidden" data-badge="${k}">0</b>` : ''}
  </button>`;

  const allowed = Object.entries(VIEWS).filter(([, v]) => !v.admin || me.role === 'admin');
  $('nav').innerHTML = allowed.filter(([, v]) => !v.bottom).map(makeBtn).join('');
  $('navBottom').innerHTML = allowed.filter(([, v]) => v.bottom).map(makeBtn).join('');
  document.querySelectorAll('.side-nav .side-link').forEach((b) => { b.onclick = safe(() => show(b.dataset.view)); });

  await show(me.role === 'admin' ? 'overview' : 'products');
}

$('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  $('loginError').textContent = '';
  const f = new FormData(e.target);
  try { await api('auth/login', 'POST', { username: f.get('username'), password: f.get('password') }); e.target.reset(); await start(); }
  catch (err) { $('loginError').textContent = err.message; }
};

$('logoutBtn').onclick = safe(async () => { $('profileMenu').classList.add('hidden'); await api('auth/logout', 'POST', {}); showLogin(); });
$('menuAccount').onclick = () => { $('profileMenu').classList.add('hidden'); show('account'); };
$('notifBtn').onclick = () => show('lowstock');
$('profileBtn').onclick = (e) => { e.stopPropagation(); $('profileMenu').classList.toggle('hidden'); };
document.addEventListener('click', () => $('profileMenu').classList.add('hidden'));

$('mobileMenuBtn').onclick = () => { $('sidebar').classList.add('open'); $('sidebarScrim').classList.remove('hidden'); };
$('sidebarScrim').onclick = closeDrawer;

$('globalSearch').onkeydown = (e) => {
  if (e.key === 'Enter') {
    pState.search = $('globalSearch').value;
    pState.page = 1;
    show('products');
  }
};
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('globalSearch')?.focus();
  }
});

$('closeModal').onclick = closeModal;
$('modal').onclick = (e) => { if (e.target === $('modal')) closeModal(); };
start().catch(showLogin);
