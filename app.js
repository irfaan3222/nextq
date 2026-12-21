const sizes = window.UT_SIZES || ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const INVENTORY_KEY = 'urban-threads-inventory-v1';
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
const API_BASE = window.UT_API_BASE || '/api/v1';
const FORCE_DEMO = new URLSearchParams(window.location.search).get('demo') === '1';

function loadDemoInventory() {
  try {
    const saved = localStorage.getItem(INVENTORY_KEY);
    return saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(window.UT_SEED_PRODUCTS || []));
  } catch (e) {
    return JSON.parse(JSON.stringify(window.UT_SEED_PRODUCTS || []));
  }
}

function saveDemoInventory(list) {
  localStorage.setItem(INVENTORY_KEY, JSON.stringify(list));
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch (e) {
    return new Set();
  }
}

function saveFavorites() {
  localStorage.setItem(FAV_KEY, JSON.stringify([...favorites]));
}

let products = loadDemoInventory();
if (!localStorage.getItem(INVENTORY_KEY)) saveDemoInventory(products);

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

function imgUrl(id) {
  if (!id || String(id).startsWith('photo- ')) id = 'photo-1598033129183-c4f50c736f10';
  if (/^https?:\/\//i.test(id) || String(id).startsWith('/')) return id;
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=700&q=82`;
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

async function fetchStoreProducts() {
  if (FORCE_DEMO) {
    usingLiveApi = false;
    products = loadDemoInventory();
    return;
  }
  const loading = $('loadingState');
  const errorEl = $('errorState');
  if (loading) loading.classList.remove('hidden');
  if (errorEl) errorEl.classList.add('hidden');

  try {
    const url = `${API_BASE}/public/stores/${encodeURIComponent(storeSlug)}/products/${selectedSize ? `?size=${encodeURIComponent(selectedSize)}` : ''}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.store) {
      const brandSpan = document.querySelector('.brand span');
      const brandSmall = document.querySelector('.brand small');
      if (brandSpan && data.store.name) brandSpan.textContent = data.store.name.toUpperCase();
      if (brandSmall && data.store.location) brandSmall.textContent = data.store.location.toUpperCase();
      document.title = `${data.store.name} — ${data.store.location || 'Store'}`;
    }
    const items = Array.isArray(data) ? data : (data.products || data.results || []);
    products = items.map(item => ({
      id: String(item.id),
      name: item.name,
      category: item.category_name || item.category || 'Shirts',
      price: Number(item.selling_price ?? item.price ?? 0),
      image: item.image_url || item.image || '',
      description: item.description || '',
      color: item.color || '',
      stock: item.stock || {},
      popular: Number(item.popular || 0)
    }));
    usingLiveApi = true;
  } catch (err) {
    usingLiveApi = false;
    products = loadDemoInventory();
  } finally {
    if (loading) loading.classList.add('hidden');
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
  if (!usingLiveApi) {
    products = loadDemoInventory();
  }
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
  $('stockCount').textContent = `${list.length} ITEM${list.length === 1 ? '' : 'S'} AVAILABLE IN ${selectedSize}`;
  $('resultNote').textContent = `Showing products with stock in size ${selectedSize}. ${usingLiveApi ? 'Live store inventory.' : 'Demo store inventory.'}`;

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
    const availableSizes = sizes.filter(s => pStock(p, s) > 0);
    card.innerHTML = `
      <button class="heart ${favorites.has(String(p.id)) ? 'active' : ''}" aria-label="Add to favourites">♡</button>
      <span class="stock-pill">${pStock(p, selectedSize)} IN STOCK</span>
      <div class="product-image-wrap"><img class="product-image" src="${imgUrl(p.image)}" alt="${p.name}" loading="lazy"></div>
      <h3 class="product-name">${p.name}</h3>
      <p class="product-price">₹${Number(p.price).toLocaleString('en-IN')}</p>
      <div class="card-sizes">${availableSizes.map(s => `<span class="${s === selectedSize ? 'available' : ''}">${s}</span>`).join('')}</div>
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
      if (usingLiveApi) await fetchStoreProducts();
      render();
    })
  );
  $('categorySelect').value = activeCategory;
  $('bagCount').textContent = bag;
  syncNavButtons();
}

function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  saveFavorites();
  render();
  toast(favorites.has(id) ? 'Added to favourites' : 'Removed from favourites');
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

window.addEventListener('storage', e => {
  if (e.key === INVENTORY_KEY && !usingLiveApi) render();
});
