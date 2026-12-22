const sizes = window.UT_SIZES || ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const PAGE_SIZE = 16; // 4 columns x 4 rows on desktop

function getStoreSlug() {
  const match = window.location.pathname.match(/\/s\/([a-z0-9-]+)/i);
  if (match) return match[1].toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return (params.get('store') || 'urban-threads').toLowerCase();
}

const storeSlug = getStoreSlug();
const FAV_KEY = `ut-favs-${storeSlug}`;
const SIZE_KEY = `ut-size-${storeSlug}`;
const VISITOR_KEY = 'ut-visitor';

// Anonymous id so one phone counts as one like per product. No personal data.
function visitorId() {
  let id = '';
  try { id = localStorage.getItem(VISITOR_KEY) || ''; } catch (e) {}
  if (!id) {
    id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(VISITOR_KEY, id); } catch (e) {}
  }
  return id;
}
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch (e) {
    return new Set();
  }
}

function saveFavorites() {
  try { localStorage.setItem(FAV_KEY, JSON.stringify([...favorites])); } catch (e) {}
}

let products = [];
const seedProducts = () => (window.UT_SEED_PRODUCTS || []).map(p => ({ ...p, id: String(p.id) }));
let selectedSize = sessionStorage.getItem(SIZE_KEY) || sessionStorage.getItem('ut-size') || '';
let activeCategory = 'All Collections';
let searchTerm = '';
let favorites = loadFavorites();
let bag = 0;
let currentProduct = null;
let modalSize = '';
let showFavorites = false;
let visibleLimit = PAGE_SIZE;
let usingLiveApi = false;

const $ = id => document.getElementById(id);

function imgUrl(src) {
  return src || '/assets/products/shirt-stripe-oxford.webp';
}

function hasStock(p, size = selectedSize) {
  if (!p || !p.stock) return false;
  return size ? Number(p.stock[size] || 0) > 0 : sizes.some(s => Number(p.stock[s] || 0) > 0);
}

function pStock(p, s) {
  return Number((p && p.stock && p.stock[s]) || 0);
}

function chooseSize(size, container) {
  container.querySelectorAll('button').forEach(b => b.classList.toggle('selected', b.textContent.trim() === size));
}

function setupGate() {
  const gate = $('gateSizes');
  gate.querySelectorAll('button').forEach(b => {
    b.addEventListener('click', () => chooseSize(b.textContent.trim(), gate));
  });
  if (selectedSize) chooseSize(selectedSize, gate);
}

async function fetchStoreProducts({ quiet = false } = {}) {
  if (!quiet) $('loadingState').classList.remove('hidden');
  try {
    const res = await fetch('/api/catalog', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    products = data.products.map(p => ({ ...p, id: String(p.id) }));
    usingLiveApi = true;
  } catch (err) {
    // No server (plain static preview): show the starting catalogue.
    if (!usingLiveApi) products = seedProducts();
  } finally {
    $('loadingState').classList.add('hidden');
  }
}

async function startCollection() {
  const chosen = $('gateSizes').querySelector('.selected');
  if (!chosen) {
    toast('Please select your size first.');
    return;
  }
  selectedSize = chosen.textContent.trim();
  sessionStorage.setItem(SIZE_KEY, selectedSize);
  sessionStorage.setItem('ut-size', selectedSize);
  $('sizeGate').classList.add('hidden');
  $('catalogue').classList.remove('hidden');
  visibleLimit = PAGE_SIZE;
  await fetchStoreProducts();
  render();
}

function syncNavButtons() {
  document.querySelectorAll('.main-nav button, .mobile-nav button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.category === activeCategory && !showFavorites);
  });
}

function render() {
  let list = products
    .filter(p => p.is_active !== false)
    .filter(p => activeCategory === 'All Collections' || p.category === activeCategory)
    .filter(p => hasStock(p))
    .filter(p => !showFavorites || favorites.has(String(p.id)))
    .filter(p => `${p.name} ${p.category} ${p.color || ''}`.toLowerCase().includes(searchTerm));

  const sort = $('sortSelect').value;
  if (sort === 'price-low') list.sort((a, b) => a.price - b.price);
  else if (sort === 'price-high') list.sort((a, b) => b.price - a.price);
  else if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  else list.sort((a, b) => (a.popular || 0) - (b.popular || 0));

  $('pageTitle').textContent = showFavorites ? 'Favourites' : activeCategory;
  $('stockCount').textContent = `${list.length} ITEM${list.length === 1 ? '' : 'S'} IN STOCK · SIZE ${selectedSize}`;
  $('resultNote').textContent = usingLiveApi ? '' : 'Preview mode: not connected to the store server.';

  const grid = $('productGrid');
  grid.innerHTML = '';
  $('emptyState').classList.toggle('hidden', list.length !== 0);

  const sliced = list.slice(0, visibleLimit);
  const loadMoreWrap = $('loadMoreWrap');
  if (loadMoreWrap) {
    loadMoreWrap.classList.toggle('hidden', list.length <= visibleLimit);
  }

  sliced.forEach(p => {
    const card = document.createElement('article');
    card.className = 'product-card';
    const shownSizes = sizes.filter(s => s !== 'XXXL' || pStock(p, s) > 0 || selectedSize === 'XXXL');
    const liked = favorites.has(String(p.id));
    card.innerHTML = `
      <button class="heart ${liked ? 'active' : ''}" aria-pressed="${liked}" aria-label="Like ${esc(p.name)}"><svg viewBox="0 0 24 24"><path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.6Z"/></svg></button>
      <div class="product-image-wrap"><img class="product-image" src="${esc(imgUrl(p.image))}" alt="${esc(p.name)}" loading="lazy"></div>
      <h3 class="product-name">${esc(p.name)}</h3>
      <p class="product-price">₹${Number(p.price).toLocaleString('en-IN')}</p>
      <div class="card-sizes">${shownSizes.map(s => `<span class="${pStock(p, s) === 0 ? 'soldout' : s === selectedSize ? 'available' : ''}">${s}</span>`).join('')}</div>
    `;
    card.addEventListener('click', e => {
      if (e.target.closest('.heart')) {
        e.stopPropagation();
        toggleFavorite(String(p.id));
        return;
      }
      openProduct(p);
    });
    grid.appendChild(card);
  });

  $('catalogueSizes').innerHTML = sizes
    .map(s => `<button class="${s === selectedSize ? 'selected' : ''}" data-size="${s}">${s}</button>`)
    .join('');
  $('catalogueSizes').querySelectorAll('button').forEach(b =>
    b.addEventListener('click', async () => {
      selectedSize = b.dataset.size;
      sessionStorage.setItem(SIZE_KEY, selectedSize);
      sessionStorage.setItem('ut-size', selectedSize);
      visibleLimit = PAGE_SIZE;
      render();
    })
  );
  $('categorySelect').value = activeCategory;
  $('bagCount').textContent = bag;
  syncNavButtons();
}

async function sendLike(id, liked) {
  const res = await fetch('/api/likes', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: Number(id), liked, visitor: visitorId(), size: selectedSize })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

function toggleFavorite(id) {
  const liked = !favorites.has(id);
  if (liked) favorites.add(id);
  else favorites.delete(id);
  saveFavorites();
  render();
  toast(liked ? 'Added to your likes' : 'Removed from your likes');
  if (usingLiveApi) sendLike(id, liked).catch(() => toast('Could not reach the shop. Your like is saved on this phone.'));
}

function openProduct(p) {
  currentProduct = p;
  modalSize = selectedSize;
  $('modalImage').src = imgUrl(p.image);
  $('modalImage').alt = p.name;
  $('modalCategory').textContent = String(p.category || 'COLLECTION').toUpperCase();
  $('modalName').textContent = p.name;
  $('modalPrice').textContent = `₹${Number(p.price).toLocaleString('en-IN')}`;
  if ($('modalColor')) $('modalColor').textContent = p.color ? `Colour: ${p.color}` : '';
  if ($('modalDescription')) $('modalDescription').textContent = p.description || '';
  renderModalSizes();
  $('modalStock').textContent = `${pStock(p, modalSize)} available in ${modalSize}`;
  $('productModal').classList.remove('hidden');
}

function renderModalSizes() {
  $('modalSizes').innerHTML = sizes
    .map(s => `<button data-size="${s}" class="${s === modalSize ? 'selected' : ''}" ${pStock(currentProduct, s) === 0 ? 'disabled' : ''}>${s}</button>`)
    .join('');
  $('modalSizes').querySelectorAll('button').forEach(b =>
    b.addEventListener('click', () => {
      modalSize = b.dataset.size;
      renderModalSizes();
      $('modalStock').textContent = `${pStock(currentProduct, modalSize)} available in ${modalSize}`;
    })
  );
}

function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('show');
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1900);
}

$('viewCollection').addEventListener('click', startCollection);
setupGate();
$('catalogueSizes').innerHTML = '';

$('categorySelect').addEventListener('change', e => {
  activeCategory = e.target.value;
  showFavorites = false;
  visibleLimit = PAGE_SIZE;
  render();
});

document.querySelectorAll('.main-nav button, .mobile-nav button').forEach(b =>
  b.addEventListener('click', () => {
    activeCategory = b.dataset.category;
    showFavorites = false;
    visibleLimit = PAGE_SIZE;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  })
);

$('sortSelect').addEventListener('change', render);
$('filterToggle').addEventListener('click', () => $('filterRow').classList.toggle('hidden'));
$('resetFilters').addEventListener('click', () => {
  activeCategory = 'All Collections';
  searchTerm = '';
  showFavorites = false;
  visibleLimit = PAGE_SIZE;
  $('searchInput').value = '';
  $('sortSelect').value = 'popular';
  render();
});
$('emptyReset').addEventListener('click', () => $('resetFilters').click());

if ($('loadMoreBtn')) {
  $('loadMoreBtn').addEventListener('click', () => {
    visibleLimit += PAGE_SIZE;
    render();
  });
}
if ($('retryLoad')) {
  $('retryLoad').addEventListener('click', async () => {
    await fetchStoreProducts();
    render();
  });
}

$('searchToggle').addEventListener('click', () => {
  $('searchRow').classList.toggle('hidden');
  if (!$('searchRow').classList.contains('hidden')) $('searchInput').focus();
});
$('searchInput').addEventListener('input', e => {
  searchTerm = e.target.value.toLowerCase().trim();
  visibleLimit = PAGE_SIZE;
  render();
});
$('clearSearch').addEventListener('click', () => {
  $('searchInput').value = '';
  searchTerm = '';
  render();
});
$('favoritesToggle').addEventListener('click', () => {
  showFavorites = !showFavorites;
  visibleLimit = PAGE_SIZE;
  render();
  toast(showFavorites ? 'Showing favourites' : 'Showing all products');
});

$('modalClose').addEventListener('click', () => $('productModal').classList.add('hidden'));
$('productModal').addEventListener('click', e => {
  if (e.target === $('productModal')) $('productModal').classList.add('hidden');
});
$('addToBag').addEventListener('click', () => {
  if (!currentProduct || !pStock(currentProduct, modalSize)) {
    toast('This size is currently unavailable.');
    return;
  }
  bag++;
  $('bagCount').textContent = bag;
  $('productModal').classList.add('hidden');
  toast(`${currentProduct.name} added to your bag`);
});
$('bagButton').addEventListener('click', () => toast(`Your demo bag has ${bag} item${bag === 1 ? '' : 's'}.`));

if (selectedSize) {
  $('sizeGate').classList.add('hidden');
  $('catalogue').classList.remove('hidden');
  fetchStoreProducts().then(render);
}

// Keep stock fresh while the page is open (counter and billing sales change it).
setInterval(async () => {
  if (!usingLiveApi || document.hidden || $('catalogue').classList.contains('hidden')) return;
  const before = JSON.stringify(products);
  await fetchStoreProducts({ quiet: true });
  if (JSON.stringify(products) !== before) render();
}, 30000);
