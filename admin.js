const SIZES = window.UT_SIZES || ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const KEY = 'urban-threads-inventory-v1';
const HISTORY_KEY = 'urban-threads-history-v1';
const THRESHOLD_KEY = 'urban-threads-low-threshold';

const $ = id => document.getElementById(id);
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');

function clone(v) { return JSON.parse(JSON.stringify(v)); }
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : clone(window.UT_SEED_PRODUCTS || []);
  } catch (e) {
    return clone(window.UT_SEED_PRODUCTS || []);
  }
}
function save() { localStorage.setItem(KEY, JSON.stringify(products)); }

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}
function saveHistory(list) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 100)));
}

let lowThreshold = Number(localStorage.getItem(THRESHOLD_KEY) || 5);
let products = load();
if (!localStorage.getItem(KEY)) save();
let history = loadHistory();

function total(p) {
  return SIZES.reduce((n, s) => n + Math.max(0, Number(p.stock?.[s] || 0)), 0);
}

function status(p) {
  const n = total(p);
  if (!n) return ['Out of stock', 'out'];
  if (SIZES.some(s => Number(p.stock?.[s] || 0) > 0 && Number(p.stock?.[s] || 0) <= lowThreshold)) {
    return ['Low stock', 'low'];
  }
  return ['In stock', 'in'];
}

function image(id) {
  if (!id) return 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=120&q=70';
  if (/^(https?:\/\/|data:|\/)/i.test(id)) return id;
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=120&q=70`;
}

function toast(msg) {
  $('adminToast').textContent = msg;
  $('adminToast').classList.add('show');
  clearTimeout(window.tTimer);
  window.tTimer = setTimeout(() => $('adminToast').classList.remove('show'), 2100);
}

function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function recordMovement(product, size, prevQty, newQty, reason = 'Manual adjustment') {
  if (prevQty === newQty) return;
  history.unshift({
    id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleString('en-IN'),
    productName: product.name,
    size,
    color: product.color || 'Default',
    prevQty,
    newQty,
    change: newQty - prevQty,
    reason,
    updatedBy: 'Shopkeeper'
  });
  saveHistory(history);
}

function stats() {
  let units = 0, low = 0, out = 0, inStockProds = 0;
  products.forEach(p => {
    const st = status(p)[1];
    if (st === 'in') inStockProds++;
    SIZES.forEach(s => {
      const q = Number(p.stock?.[s] || 0);
      units += q;
      if (q === 0) out++;
      else if (q <= lowThreshold) low++;
    });
  });
  $('totalProducts').textContent = products.length;
  $('totalUnits').textContent = units;
  if ($('inStockProducts')) $('inStockProducts').textContent = inStockProds;
  $('lowVariants').textContent = low;
  $('outVariants').textContent = out;
  $('lowNavCount').textContent = low + out;
  if ($('lowThresholdNote')) $('lowThresholdNote').textContent = `1–${lowThreshold} units remaining`;
}

function renderHistory() {
  const tbody = $('historyRows');
  if (!tbody) return;
  if (!history.length) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;opacity:.65;">No stock movements recorded yet.</td></tr>';
    return;
  }
  tbody.innerHTML = history.slice(0, 30).map(h => `
    <tr>
      <td>${escapeHtml(h.timestamp)}</td>
      <td><b>${escapeHtml(h.productName)}</b></td>
      <td>${escapeHtml(h.size)} · ${escapeHtml(h.color)}</td>
      <td>${h.prevQty}</td>
      <td>${h.newQty}</td>
      <td style="color:${h.change > 0 ? '#7ee787' : '#ff9c9c'}">${h.change > 0 ? '+' : ''}${h.change}</td>
      <td>${escapeHtml(h.reason)}</td>
      <td>${escapeHtml(h.updatedBy)}</td>
    </tr>
  `).join('');
}

function render() {
  products = load();
  stats();
  const q = $('adminSearch').value.trim().toLowerCase();
  const cat = $('adminCategory').value;
  const filter = $('stockFilter').value;

  const list = products
    .filter(p => (cat === 'All' || p.category === cat) && (`${p.name} ${p.id}`).toLowerCase().includes(q))
    .filter(p => {
      const st = status(p)[1];
      return filter === 'all' || (filter === 'low' && st === 'low') || (filter === 'out' && st === 'out') || (filter === 'available' && st !== 'out');
    });

  $('inventoryRows').innerHTML = '';
  list.forEach(p => {
    const tr = document.createElement('tr');
    const st = status(p);
    const sizeHtml = SIZES.map(s => {
      const n = Number(p.stock?.[s] || 0);
      return `
        <div class="qty-box ${n === 0 ? 'zero' : n <= lowThreshold ? 'low' : ''}">
          <small>${s}</small>
          <div class="qty-ctrl">
            <button type="button" data-dec="${p.id}" data-size="${s}" title="Decrease ${s}">−</button>
            <input type="number" min="0" value="${n}" data-exact="${p.id}" data-size="${s}" aria-label="${p.name} ${s} stock">
            <button type="button" data-inc="${p.id}" data-size="${s}" title="Increase ${s}">＋</button>
          </div>
        </div>
      `;
    }).join('');

    tr.innerHTML = `
      <td>
        <div class="product-cell">
          <img src="${image(p.image)}" alt="">
          <span><b>${escapeHtml(p.name)}${p.is_active === false ? '<span class="badge-inactive">INACTIVE</span>' : ''}</b><small>${escapeHtml(p.id)}${p.color ? ' · ' + escapeHtml(p.color) : ''}</small></span>
        </div>
      </td>
      <td class="category-tag">${escapeHtml(p.category)}</td>
      <td>${money(p.price)}</td>
      <td><div class="size-stock">${sizeHtml}</div></td>
      <td class="total-cell">${total(p)}</td>
      <td><span class="status-pill ${st[1]}">${st[0]}</span></td>
      <td>
        <div class="row-actions">
          <button class="mini-btn" data-edit="${p.id}">Edit</button>
          <button class="mini-btn danger" data-delete="${p.id}">Delete</button>
        </div>
      </td>
    `;
    $('inventoryRows').appendChild(tr);
  });

  $('showingCount').textContent = `Showing ${list.length} of ${products.length} products`;

  const attention = [];
  products.forEach(p => SIZES.forEach(s => {
    const n = Number(p.stock?.[s] || 0);
    if (n <= lowThreshold) attention.push({ p, s, n });
  }));
  $('attentionList').innerHTML = attention.length
    ? attention.sort((a, b) => a.n - b.n).slice(0, 12).map(x => `<div class="attention-item"><span>${escapeHtml(x.p.name)}<small>Size ${x.s}</small></span><b>${x.n === 0 ? 'SOLD OUT' : x.n + ' LEFT'}</b></div>`).join('')
    : '<div class="attention-item">All variants have healthy stock.</div>';

  renderHistory();
}

function updateStock(id, size, newQty, reason = 'Quick stock update') {
  const p = products.find(x => x.id === id);
  if (!p) return;
  const qty = Math.max(0, Math.floor(Number(newQty)));
  if (!Number.isFinite(qty) || qty < 0) {
    toast('Stock cannot be negative.');
    return;
  }
  const prev = Number(p.stock?.[size] || 0);
  if (prev === qty) return;
  p.stock[size] = qty;
  recordMovement(p, size, prev, qty, reason);
  save();
  render();
  toast(`${p.name} (${size}) updated: ${prev} → ${qty}`);
}

function editor(p) {
  $('productEditor').classList.remove('hidden');
  $('editorTitle').textContent = p ? 'Edit product' : 'Add product';
  $('editId').value = p?.id || '';
  $('productName').value = p?.name || '';
  $('productCategory').value = p?.category || 'Shirts';
  $('productPrice').value = p?.price ?? '';
  if ($('productColor')) $('productColor').value = p?.color || 'Black';
  if ($('productActive')) $('productActive').value = p?.is_active === false ? 'false' : 'true';
  if ($('productDescription')) $('productDescription').value = p?.description || '';
  $('productImage').value = p?.image || '';
  if ($('productImageFile')) $('productImageFile').value = '';
  $('stockInputs').innerHTML = SIZES.map(s => `<label>${s}<input type="number" min="0" step="1" id="qty-${s}" value="${Number(p?.stock?.[s] || 0)}" required></label>`).join('');
}

function closeEditor() { $('productEditor').classList.add('hidden'); }

$('inventoryRows').addEventListener('click', e => {
  const edit = e.target.closest('[data-edit]');
  const del = e.target.closest('[data-delete]');
  const inc = e.target.closest('[data-inc]');
  const dec = e.target.closest('[data-dec]');

  if (edit) {
    const p = products.find(x => x.id === edit.dataset.edit);
    if (p) editor(p);
  } else if (del) {
    const p = products.find(x => x.id === del.dataset.delete);
    if (p && confirm(`Delete "${p.name}"? This cannot be undone.`)) {
      products = products.filter(x => x.id !== p.id);
      save();
      render();
      toast(`Deleted ${p.name}`);
    }
  } else if (inc) {
    const p = products.find(x => x.id === inc.dataset.inc);
    const s = inc.dataset.size;
    if (p) updateStock(p.id, s, Number(p.stock?.[s] || 0) + 1, 'Quick increment');
  } else if (dec) {
    const p = products.find(x => x.id === dec.dataset.dec);
    const s = dec.dataset.size;
    if (p) {
      const cur = Number(p.stock?.[s] || 0);
      if (cur <= 0) { toast('Stock is already 0'); return; }
      updateStock(p.id, s, cur - 1, 'Quick decrement');
    }
  }
});

$('inventoryRows').addEventListener('change', e => {
  const exact = e.target.closest('[data-exact]');
  if (exact) {
    const val = Number(exact.value);
    if (!Number.isInteger(val) || val < 0) {
      toast('Enter a whole number of 0 or more.');
      render();
      return;
    }
    updateStock(exact.dataset.exact, exact.dataset.size, val, 'Exact quantity edit');
  }
});

if ($('productImageFile')) {
  $('productImageFile').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { $('productImage').value = reader.result; };
    reader.readAsDataURL(file);
  });
}

$('addProduct').addEventListener('click', () => editor());
$('addProductTop').addEventListener('click', () => editor());
$('closeEditor').addEventListener('click', closeEditor);
$('cancelEditor').addEventListener('click', closeEditor);
$('productEditor').addEventListener('click', e => { if (e.target === $('productEditor')) closeEditor(); });

$('productForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('editId').value || `custom-${Date.now()}`;
  const existing = products.find(p => p.id === id);
  const stock = {};
  SIZES.forEach(s => {
    const newQty = Math.max(0, Math.floor(Number($(`qty-${s}`).value || 0)));
    stock[s] = newQty;
    if (existing) {
      const prevQty = Number(existing.stock?.[s] || 0);
      if (prevQty !== newQty) recordMovement(existing, s, prevQty, newQty, 'Product editor update');
    }
  });
  const p = {
    id,
    name: $('productName').value.trim(),
    category: $('productCategory').value,
    price: Number($('productPrice').value),
    color: $('productColor') ? $('productColor').value.trim() : 'Black',
    is_active: $('productActive') ? $('productActive').value === 'true' : true,
    description: $('productDescription') ? $('productDescription').value.trim() : '',
    image: $('productImage').value.trim() || 'photo-1598033129183-c4f50c736f10',
    stock,
    popular: existing?.popular ?? 0
  };
  if (existing) products = products.map(x => x.id === id ? p : x);
  else products.unshift(p);
  save();
  closeEditor();
  render();
  toast(existing ? 'Product updated' : 'Product added');
});

if ($('lowThreshold')) {
  $('lowThreshold').value = lowThreshold;
  $('lowThreshold').addEventListener('change', e => {
    lowThreshold = Math.max(1, Math.min(50, Number(e.target.value) || 5));
    localStorage.setItem(THRESHOLD_KEY, String(lowThreshold));
    render();
  });
}

// Simple deterministic QR-style matrix for demo mode (real QR generated by Django backend in production)
function drawDemoQr() {
  const canvas = $('qrCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const url = `${window.location.origin}/s/urban-threads`;
  if ($('storeUrlDisplay')) $('storeUrlDisplay').textContent = url;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#111214';
  const size = 21, cell = Math.floor(canvas.width / size);
  let seed = 0;
  for (let i = 0; i < url.length; i++) seed = (seed * 31 + url.charCodeAt(i)) >>> 0;
  const drawFinder = (ox, oy) => {
    ctx.fillRect(ox * cell, oy * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect((ox + 1) * cell, (oy + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#111214';
    ctx.fillRect((ox + 2) * cell, (oy + 2) * cell, 3 * cell, 3 * cell);
  };
  drawFinder(0, 0); drawFinder(size - 7, 0); drawFinder(0, size - 7);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8)) continue;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      if ((seed >>> 28) % 2 === 0) ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
}

if ($('downloadQrBtn')) {
  $('downloadQrBtn').addEventListener('click', () => {
    const canvas = $('qrCanvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'urban-threads-qr.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast('QR code downloaded');
  });
}

['adminSearch', 'adminCategory', 'stockFilter'].forEach(id => $(id).addEventListener(id === 'adminSearch' ? 'input' : 'change', render));
window.addEventListener('storage', e => { if (e.key === KEY || e.key === HISTORY_KEY) render(); });
drawDemoQr();
render();
