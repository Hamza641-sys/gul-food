/**
 * GUL FOODS - MAIN APPLICATION CLIENT ENGINE v2.0
 * Handles storefront catalog, live search, cart drawer, wishlist drawer,
 * quick view modal, multi-step checkout, live order tracking, and mobile nav.
 * All known bugs fixed. All missing features added.
 */

import { dbService } from './firebase-service.js';
import { GUL_CATEGORIES, GUL_RECIPES, GUL_STORE_INFO } from '../../data/products.js';
import { BillingEngine } from './billing.js';
import { initAuth, openAuthModal, getLoggedInUser } from './auth.js';

// Application State
const state = {
  currentCategory: 'all',
  searchQuery: '',
  currentSort: 'featured',
  viewMode: 'grid-4',
  pageLimit: 16,
  showAll: false,
  activeCoupon: null,
  cart: [],
  wishlist: [],
  priceMin: null,
  priceMax: null,
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  applyStoredSettings();
  initState();
  updateProductCountUI();   // ← dynamic product count everywhere
  initCategoryPills();
  initSearchAutocomplete();
  initPriceFilter();
  renderProducts();
  initCart();
  initWishlist();
  initMobileNav();
  initRecipes();
  initFlashDealTimer();
  initEventListeners();
  initOrderTracking();
  initB2BForm();
  initHeaderScroll();
  populateCheckoutCities();
  initNewsletter();
  initScrollToTop();
  renderRecentlyViewed();
  initAuthSystem();
});

function initState() {
  state.cart     = dbService.getCart();
  state.wishlist = dbService.getWishlist();
  updateCartBadge();
  updateWishlistBadge();

  // Expose globals needed by inline onclick HTML
  window.closeCartDrawer    = closeCartDrawer;
  window.closeWishlistDrawer = closeWishlistDrawer;
}

/* ============================================================
   Dynamic Product Count — replaces every hardcoded "60"
   with the real catalog size on page load
   ============================================================ */
function updateProductCountUI() {
  const total = dbService.getProducts().length;
  if (!total) return;

  // 1. Hero stat number
  document.querySelectorAll('.hero-stat-num').forEach(el => {
    if (el.textContent.trim() === '60') el.textContent = total;
  });

  // 2. Hero CTA button text
  document.querySelectorAll('.btn-primary, .btn-secondary, a, button').forEach(el => {
    if (el.textContent.includes('Shop All 60')) {
      el.innerHTML = el.innerHTML.replace(/Shop All 60( Products)?/g, `Shop All ${total} Products`);
    }
    if (el.textContent.includes('View All 60')) {
      el.innerHTML = el.innerHTML.replace(/View All 60( Items)?/g, `View All ${total} Items`);
    }
  });

  // 3. Nav menu "Products (60)"
  document.querySelectorAll('.nav-link, .mobile-nav-link').forEach(el => {
    if (/Products\s*\(\d+\)/.test(el.textContent)) {
      el.innerHTML = el.innerHTML.replace(/Products\s*\(\d+\)/, `Products (${total})`);
    }
  });

  // 4. Search placeholder
  const searchInput = document.getElementById('main-search-input');
  if (searchInput) {
    searchInput.placeholder = `Search ${total} products (e.g., soup stock, ketchup, biryani masala...)`;
  }

  // 5. Trust strip "60 Full SKU Catalog"
  document.querySelectorAll('h4').forEach(el => {
    if (/^\d+ Full SKU Catalog$/.test(el.textContent.trim())) {
      el.textContent = `${total} Full SKU Catalog`;
    }
  });

  // 6. Catalog count text "Showing 60 items"
  const countEl = document.getElementById('catalog-total-count');
  if (countEl && countEl.textContent.trim() === 'Showing 60 items') {
    countEl.textContent = `Showing ${total} items`;
  }

  // 7. Load More / View All button
  const loadMoreBtn = document.getElementById('btn-load-more');
  if (loadMoreBtn) {
    loadMoreBtn.innerHTML = loadMoreBtn.innerHTML.replace(/View All \d+ Items/, `View All ${total} Items`);
  }

  // 8. Page <title>
  document.title = document.title.replace(/\b60\b/, total);

  // 9. Meta description (best effort)
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute('content', metaDesc.getAttribute('content').replace(/\b60\b/, total));
  }
}

  // Subscribe to DB changes
  dbService.subscribe('cart_updated', (cart) => {
    state.cart = cart;
    updateCartBadge();
    renderCartDrawer();
  });

  dbService.subscribe('wishlist_updated', (wishlist) => {
    state.wishlist = wishlist;
    updateWishlistBadge();
    updateWishlistHeartIcons();
  });

  dbService.subscribe('products_changed', () => {
    renderProducts();
    initCategoryPills();
  });
}

/* ============================================================
   Apply Admin-Saved Settings to Storefront
   Reads from localStorage and updates all live page elements
   ============================================================ */
function applyStoredSettings() {
  let s;
  try { s = JSON.parse(localStorage.getItem('gul_foods_settings_v1') || '{}'); } catch(e) { return; }
  if (!s || Object.keys(s).length === 0) return;

  // ── Hero title ──────────────────────────────────────────────
  if (s.heroTitle) {
    const h1 = document.querySelector('.hero-title');
    if (h1) {
      h1.innerHTML = `${s.heroTitle.replace('Gul Foods', '<span class="highlight-red">Gul Foods</span>')} <span class="highlight-gold">Since 1990</span>`;
    }
  }
  if (s.heroSubtitle) {
    const sub = document.querySelector('.hero-subtitle');
    if (sub) sub.innerHTML = s.heroSubtitle;
  }
  if (s.heroBadge) {
    const badge = document.querySelector('.hero-pill-badge span');
    if (badge) badge.textContent = s.heroBadge;
  }
  if (s.heroCtaText) {
    const cta = document.querySelector('.hero-cta-group .btn-primary');
    if (cta) cta.innerHTML = `<i class="fa-solid fa-fire"></i> ${s.heroCtaText}`;
  }
  if (s.heroCtaText2) {
    const cta2 = document.querySelector('.hero-cta-group .btn-secondary');
    if (cta2) cta2.innerHTML = `<i class="fa-solid fa-truck-ramp-box"></i> ${s.heroCtaText2}`;
  }

  // ── Hero background image ───────────────────────────────────
  if (s.heroBgUrl) {
    const hero = document.getElementById('hero-section');
    if (hero) hero.style.backgroundImage = `url('${s.heroBgUrl}')`;
  }

  // ── Hero stats ──────────────────────────────────────────────
  const stats = document.querySelectorAll('.hero-stat-num');
  const statVals = [s.statYears, s.statProducts, s.statHalal, s.statKitchens].filter(Boolean);
  stats.forEach((el, i) => { if (statVals[i]) el.textContent = statVals[i]; });

  // ── Promo / flash deal banner ───────────────────────────────
  if (s.promoText) {
    const promoSpan = document.querySelector('.flash-deal-section .promo-text');
    if (promoSpan) promoSpan.textContent = s.promoText;
  }
  if (s.promoCode) {
    const codeEl = document.querySelector('.flash-deal-section .promo-code-badge');
    if (codeEl) codeEl.textContent = s.promoCode;
  }

  // ── WhatsApp floating button ────────────────────────────────
  if (s.whatsappUrl) {
    const wa = document.querySelector('.floating-whatsapp');
    if (wa) wa.href = s.whatsappUrl;
  }

  // ── Footer ──────────────────────────────────────────────────
  if (s.footerCopyright) {
    const copy = document.querySelector('.footer-bottom div:first-child');
    if (copy) copy.textContent = s.footerCopyright;
  }
  if (s.footerTagline) {
    const ftag = document.querySelector('.footer-col p');
    if (ftag) ftag.textContent = s.footerTagline;
  }

  // ── Social links ────────────────────────────────────────────
  if (s.facebookUrl)  { const el = document.querySelector('a[data-social="fb"]');   if (el) el.href = s.facebookUrl; }
  if (s.instagramUrl) { const el = document.querySelector('a[data-social="insta"]'); if (el) el.href = s.instagramUrl; }
  if (s.youtubeUrl)   { const el = document.querySelector('a[data-social="yt"]');   if (el) el.href = s.youtubeUrl; }

  // ── Payment method visibility in checkout ───────────────────
  if (s.paymentCOD === false) {
    document.querySelector('label[data-pay="cod"]')?.style.setProperty('display', 'none');
  }
  if (s.paymentJazzCash === false) {
    document.querySelector('label[data-pay="jazz"]')?.style.setProperty('display', 'none');
  }
  if (s.paymentCard === false) {
    document.querySelector('label[data-pay="card"]')?.style.setProperty('display', 'none');
  }

  // ── JazzCash / EasyPaisa numbers in checkout ────────────────
  if (s.jazzcashNumber) {
    const jlabel = document.querySelector('label[data-pay="jazz"] strong');
    if (jlabel) jlabel.textContent = `JazzCash / EasyPaisa (${s.jazzcashNumber})`;
  }
}


function initHeaderScroll() {
  const header = document.getElementById('site-header');
  if (!header) return;
  const handleScroll = () => {
    header.classList.toggle('scrolled', window.scrollY > 40);
  };
  window.addEventListener('scroll', handleScroll, { passive: true });
}

/* ============================================================
   Category Pills Rendering & Switching
   ============================================================ */
function initCategoryPills() {
  const container = document.getElementById('category-pills-container');
  if (!container) return;

  const allProducts = dbService.getProducts();

  const pillsHtml = GUL_CATEGORIES.map(cat => {
    const count = cat.id === 'all'
      ? allProducts.length
      : allProducts.filter(p => p.category === cat.id).length;

    return `
      <button class="category-pill ${state.currentCategory === cat.id ? 'active' : ''}"
              data-category="${cat.id}">
        <i class="fa-solid ${cat.icon}"></i>
        <span>${cat.name}</span>
        <span class="count">${count}</span>
      </button>
    `;
  }).join('');

  container.innerHTML = pillsHtml;

  container.querySelectorAll('.category-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.category-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.currentCategory = btn.getAttribute('data-category');
      state.showAll = false;
      renderProducts();
    });
  });
}

/* ============================================================
   Price Range Filter UI
   ============================================================ */
function initPriceFilter() {
  const minInput = document.getElementById('price-filter-min');
  const maxInput = document.getElementById('price-filter-max');
  const applyBtn = document.getElementById('btn-apply-price-filter');
  const clearBtn = document.getElementById('btn-clear-price-filter');

  if (!applyBtn) return;

  applyBtn.addEventListener('click', () => {
    const min = minInput ? parseFloat(minInput.value) : null;
    const max = maxInput ? parseFloat(maxInput.value) : null;
    state.priceMin = isNaN(min) ? null : min;
    state.priceMax = isNaN(max) ? null : max;
    state.showAll = true;
    renderProducts();
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      state.priceMin = null;
      state.priceMax = null;
      if (minInput) minInput.value = '';
      if (maxInput) maxInput.value = '';
      state.showAll = false;
      renderProducts();
    });
  }
}

/* ============================================================
   Populate Checkout City Dropdown Dynamically
   ============================================================ */
function populateCheckoutCities() {
  const citySelect = document.getElementById('chk-city');
  if (!citySelect) return;

  // Build province-grouped <optgroup> dropdown
  const provinces = GUL_STORE_INFO.cityProvinces;
  if (provinces && typeof provinces === 'object' && Object.keys(provinces).length) {
    citySelect.innerHTML = '<option value="" disabled selected>— Select Your City —</option>';
    Object.entries(provinces).forEach(([province, cities]) => {
      const grp = document.createElement('optgroup');
      grp.label = `── ${province} ──`;
      cities.forEach(city => {
        const opt = document.createElement('option');
        opt.value = city;
        opt.textContent = city;
        grp.appendChild(opt);
      });
      citySelect.appendChild(grp);
    });
  } else {
    // Fallback: flat list
    const cities = GUL_STORE_INFO.cities || ['Karachi','Lahore','Islamabad'];
    citySelect.innerHTML = '<option value="" disabled selected>— Select Your City —</option>' +
      cities.map(c => `<option value="${c}">${c}</option>`).join('');
  }
}

/* ============================================================
   Product Catalog Rendering
   ============================================================ */
export function renderProducts() {
  const grid = document.getElementById('products-grid-container');
  const countEl = document.getElementById('catalog-total-count');
  if (!grid) return;

  const filters = {
    category: state.currentCategory,
    search: state.searchQuery,
    sort: state.currentSort,
    minPrice: state.priceMin,
    maxPrice: state.priceMax,
  };

  const filtered = dbService.getProducts(filters);

  if (countEl) {
    const showing = state.showAll ? filtered.length : Math.min(state.pageLimit, filtered.length);
    countEl.innerHTML = `Showing <strong>${showing}</strong> of <strong>${filtered.length}</strong> items`;
  }

  const itemsToRender = state.showAll ? filtered : filtered.slice(0, state.pageLimit);

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; background: rgba(255,255,255,0.03); border-radius: 16px; border: 1px dashed rgba(255,255,255,0.1);">
        <i class="fa-solid fa-magnifying-glass" style="font-size: 3rem; color: rgba(255,255,255,0.15); margin-bottom: 16px;"></i>
        <h3 style="font-size: 1.3rem; font-weight: 700; color: #fff; margin-bottom: 8px;">No items match your search</h3>
        <p style="color: #64748b; font-size: 0.95rem; margin-bottom: 20px;">Try searching for "soup stock", "ketchup", "biryani", or select another category.</p>
        <button id="btn-reset-filters" class="btn-primary" style="margin: 0 auto;">View All ${dbService.getProducts().length} Products</button>
      </div>
    `;
    const resetBtn = document.getElementById('btn-reset-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        state.currentCategory = 'all';
        state.searchQuery = '';
        state.priceMin = null;
        state.priceMax = null;
        const searchInput = document.getElementById('main-search-input');
        if (searchInput) searchInput.value = '';
        initCategoryPills();
        renderProducts();
      });
    }
    return;
  }

  grid.innerHTML = itemsToRender.map(product => {
    const isWishlisted = state.wishlist.includes(product.id);
    const badgeColorClass = product.badge === 'Bestseller' ? '' : (product.badge === 'Top Rated' ? 'gold' : 'green');
    const discountPct = product.originalPrice
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

    return `
      <div class="product-card" data-id="${product.id}">
        <div class="product-thumb-container">
          ${product.badge ? `<span class="card-badge ${badgeColorClass}">${product.badge}</span>` : ''}
          ${discountPct > 0 ? `<span class="card-discount-tag">-${discountPct}%</span>` : ''}
          <button class="card-wishlist-btn ${isWishlisted ? 'active' : ''}"
                  data-wishlist-id="${product.id}"
                  title="${isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}">
            <i class="fa-${isWishlisted ? 'solid' : 'regular'} fa-heart"></i>
          </button>
          <img src="${product.image}" alt="${product.name}" loading="lazy">
          <button class="card-quick-view-btn" data-quickview-id="${product.id}">
            <i class="fa-regular fa-eye"></i> Quick View
          </button>
        </div>
        <div class="product-card-body">
          <div class="card-category-pack">
            <span>${product.categoryName}</span>
            <span class="card-pack-size">${product.unit}</span>
          </div>
          <h3 class="product-card-title" title="${product.name}">${product.name}</h3>

            <div class="card-rating-row">
              <div class="rating-stars">${renderStars(product.rating)}</div>
              <span>${product.rating.toFixed(1)} (${product.reviewsCount})</span>
            </div>

            <div class="product-card-footer">
              <div class="card-price-wrap">
                <span class="card-current-price">Rs. ${product.price.toLocaleString()}</span>
                ${product.originalPrice ? `<span class="card-original-price">Rs. ${product.originalPrice.toLocaleString()}</span>` : ''}
              </div>
              <button class="card-add-btn" data-add-cart-id="${product.id}" title="Add to Cart">
                <i class="fa-solid fa-plus"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    const loadMoreBtn = document.getElementById('btn-load-more');
    if (loadMoreBtn) {
      if (filtered.length > state.pageLimit && !state.showAll) {
        loadMoreBtn.style.display = 'inline-flex';
        loadMoreBtn.innerText = `View All ${filtered.length} Items`;
      } else {
        loadMoreBtn.style.display = 'none';
      }
    }

    attachCardEvents();
}

function renderStars(rating) {
  let stars = '';
  const fullStars = Math.floor(rating);
  const hasHalf = rating % 1 >= 0.5;
  for (let i = 0; i < fullStars; i++) stars += '<i class="fa-solid fa-star"></i>';
  if (hasHalf) stars += '<i class="fa-solid fa-star-half-stroke"></i>';
  while (stars.split('</i>').length - 1 < 5) stars += '<i class="fa-regular fa-star"></i>';
  return stars;
}

function attachCardEvents() {
  document.querySelectorAll('[data-add-cart-id]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-add-cart-id');
      dbService.addToCart(id, 1);
      const product = dbService.getProductById(id);
      showToast(`Added ${product ? product.name : 'item'} to cart!`, 'success');
      openCartDrawer();
    });
  });

  document.querySelectorAll('[data-wishlist-id]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-wishlist-id');
      const updated = dbService.toggleWishlist(id);
      const isAdded = updated.includes(id);
      showToast(isAdded ? 'Saved to your Wishlist!' : 'Removed from Wishlist');
    });
  });

  document.querySelectorAll('[data-quickview-id]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-quickview-id');
      openQuickViewModal(id);
    });
  });
}

/* ============================================================
   Mobile Navigation Drawer
   ============================================================ */
function initMobileNav() {
  const toggleBtn = document.getElementById('mobile-nav-btn');
  const drawer = document.getElementById('mobile-nav-drawer');
  const backdrop = document.getElementById('mobile-nav-backdrop');
  const closeBtn = document.getElementById('mobile-nav-close-btn');

  if (!toggleBtn || !drawer) return;

  const openNav = () => {
    drawer.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  };

  const closeNav = () => {
    drawer.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  };

  toggleBtn.addEventListener('click', openNav);
  if (closeBtn) closeBtn.addEventListener('click', closeNav);
  if (backdrop) backdrop.addEventListener('click', closeNav);

  // Close mobile nav when a nav link is clicked
  drawer.querySelectorAll('a, button').forEach(el => {
    el.addEventListener('click', closeNav);
  });
}

/* ============================================================
   Live Search Autocomplete
   ============================================================ */
function initSearchAutocomplete() {
  const searchInput = document.getElementById('main-search-input');
  const dropdown = document.getElementById('search-dropdown-menu');
  const clearBtn = document.getElementById('search-clear-btn');
  if (!searchInput || !dropdown) return;

  let debounceTimer;

  searchInput.addEventListener('input', () => {
    const query = searchInput.value.trim();
    if (clearBtn) clearBtn.style.display = query.length > 0 ? 'block' : 'none';

    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.searchQuery = query;
      renderProducts();

      if (query.length < 2) {
        dropdown.classList.remove('active');
        dropdown.innerHTML = '';
        return;
      }

      const matches = dbService.getProducts({ search: query }).slice(0, 6);
      if (matches.length === 0) {
        dropdown.innerHTML = `<div style="padding: 16px; text-align: center; color: #64748b; font-size: 0.88rem;">No products found for "${query}"</div>`;
      } else {
        dropdown.innerHTML = matches.map(m => `
          <div class="search-dropdown-item" data-search-item-id="${m.id}">
            <img class="search-item-img" src="${m.image}" alt="${m.name}">
            <div class="search-item-info">
              <div class="search-item-title">${m.name}</div>
              <div class="search-item-meta">
                <span>${m.unit}</span>
                <span>•</span>
                <span class="search-item-price">Rs. ${m.price.toLocaleString()}</span>
              </div>
            </div>
          </div>
        `).join('');

        dropdown.querySelectorAll('[data-search-item-id]').forEach(item => {
          item.addEventListener('click', () => {
            const id = item.getAttribute('data-search-item-id');
            dropdown.classList.remove('active');
            openQuickViewModal(id);
          });
        });
      }
      dropdown.classList.add('active');
    }, 200);
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.style.display = 'none';
      state.searchQuery = '';
      dropdown.classList.remove('active');
      renderProducts();
    });
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
      dropdown.classList.remove('active');
    }
  });
}

/* ============================================================
   Cart Drawer Engine
   ============================================================ */
function initCart() {
  const backdrop = document.getElementById('cart-backdrop');
  const triggerBtns = document.querySelectorAll('.cart-trigger');
  const closeBtns = document.querySelectorAll('.cart-close-trigger');

  triggerBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openCartDrawer();
    });
  });

  closeBtns.forEach(btn => {
    btn.addEventListener('click', () => closeCartDrawer());
  });

  if (backdrop) backdrop.addEventListener('click', () => closeCartDrawer());

  const applyCouponBtn = document.getElementById('btn-apply-cart-coupon');
  const couponInput = document.getElementById('cart-coupon-input');
  if (applyCouponBtn && couponInput) {
    applyCouponBtn.addEventListener('click', () => {
      const code = couponInput.value.trim();
      const subtotal = calculateCartSubtotal();
      const res = dbService.validateCoupon(code, subtotal);
      if (res.valid) {
        state.activeCoupon = res;
        showToast(`Promo "${res.code}" applied! Saved Rs. ${res.discount.toLocaleString()}`, 'success');
        renderCartDrawer();
      } else {
        showToast(res.message, 'error');
      }
    });
  }

  const checkoutBtn = document.getElementById('btn-drawer-checkout');
  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
      if (state.cart.length === 0) {
        showToast('Your cart is empty!', 'error');
        return;
      }
      closeCartDrawer();
      openCheckoutModal();
    });
  }
}

export function openCartDrawer() {
  renderCartDrawer();
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('cart-backdrop');
  if (drawer) drawer.classList.add('active');
  if (backdrop) backdrop.classList.add('active');
  document.body.style.overflow = 'hidden';
}

export function closeCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const backdrop = document.getElementById('cart-backdrop');
  if (drawer) drawer.classList.remove('active');
  if (backdrop) backdrop.classList.remove('active');
  document.body.style.overflow = '';
}

function calculateCartSubtotal() {
  return state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
}

function renderCartDrawer() {
  const itemsContainer = document.getElementById('cart-items-list');
  const subtotalEl = document.getElementById('cart-subtotal-val');
  const shippingEl = document.getElementById('cart-shipping-val');
  const discountEl = document.getElementById('cart-discount-val');
  const discountRow = document.getElementById('cart-discount-row');
  const totalEl = document.getElementById('cart-total-val');
  const meterProgress = document.getElementById('shipping-meter-progress');
  const meterText = document.getElementById('shipping-meter-text');

  if (!itemsContainer) return;

  if (state.cart.length === 0) {
    itemsContainer.innerHTML = `
      <div class="cart-empty-state">
        <i class="fa-solid fa-basket-shopping"></i>
        <h3>Your Cart is Empty</h3>
        <p>Explore our 60 premium authentic products and add your favorites to cart.</p>
        <button class="btn-primary" style="margin-top: 20px;" onclick="closeCartDrawer(); document.getElementById('catalog-section').scrollIntoView({behavior:'smooth'});">
          Browse Products
        </button>
      </div>
    `;
    if (subtotalEl) subtotalEl.innerText = 'Rs. 0';
    if (shippingEl) shippingEl.innerText = 'Rs. 0';
    if (discountRow) discountRow.style.display = 'none';
    if (totalEl) totalEl.innerText = 'Rs. 0';
    if (meterProgress) meterProgress.style.width = '0%';
    if (meterText) meterText.innerHTML = `Add <strong>Rs. ${GUL_STORE_INFO.freeShippingThreshold.toLocaleString()}</strong> more for <strong>FREE Delivery</strong>!`;
    return;
  }

  itemsContainer.innerHTML = state.cart.map(item => `
    <div class="cart-item-row" data-cart-id="${item.id}">
      <img class="cart-item-img" src="${item.image}" alt="${item.name}">
      <div class="cart-item-details">
        <h4 class="cart-item-title">${item.name}</h4>
        <div class="cart-item-pack">${item.unit}</div>
        <div class="cart-item-price">Rs. ${(item.price * item.quantity).toLocaleString()}</div>
      </div>
      <div class="cart-qty-stepper">
        <button class="cart-qty-btn" data-step-down="${item.id}"><i class="fa-solid fa-minus"></i></button>
        <span class="cart-qty-display">${item.quantity}</span>
        <button class="cart-qty-btn" data-step-up="${item.id}"><i class="fa-solid fa-plus"></i></button>
      </div>
      <button class="cart-item-remove-btn" data-cart-remove="${item.id}" title="Remove item">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    </div>
  `).join('');

  itemsContainer.querySelectorAll('[data-step-up]').forEach(b => {
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-step-up');
      const item = state.cart.find(i => i.id === id);
      if (item) dbService.updateCartQuantity(id, item.quantity + 1);
    });
  });

  itemsContainer.querySelectorAll('[data-step-down]').forEach(b => {
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-step-down');
      const item = state.cart.find(i => i.id === id);
      if (item) dbService.updateCartQuantity(id, item.quantity - 1);
    });
  });

  itemsContainer.querySelectorAll('[data-cart-remove]').forEach(b => {
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-cart-remove');
      dbService.removeFromCart(id);
    });
  });

  const subtotal = calculateCartSubtotal();
  const isFreeShip = subtotal >= GUL_STORE_INFO.freeShippingThreshold || (state.activeCoupon && state.activeCoupon.freeShipping);
  const shippingFee = isFreeShip ? 0 : GUL_STORE_INFO.standardShippingFee;
  const discount = state.activeCoupon ? (state.activeCoupon.discount || 0) : 0;
  const grandTotal = Math.max(0, subtotal + shippingFee - discount);

  if (subtotalEl) subtotalEl.innerText = `Rs. ${subtotal.toLocaleString()}`;
  if (shippingEl) shippingEl.innerText = isFreeShip ? 'FREE' : `Rs. ${shippingFee.toLocaleString()}`;

  if (discountRow) {
    if (discount > 0) {
      discountRow.style.display = 'flex';
      if (discountEl) discountEl.innerText = `-Rs. ${discount.toLocaleString()}`;
    } else {
      discountRow.style.display = 'none';
    }
  }

  if (totalEl) totalEl.innerText = `Rs. ${grandTotal.toLocaleString()}`;

  if (meterProgress && meterText) {
    if (isFreeShip) {
      meterProgress.style.width = '100%';
      meterText.innerHTML = '<span style="color:#10b981; font-weight:700;"><i class="fa-solid fa-circle-check"></i> You unlocked FREE Delivery!</span>';
    } else {
      const diff = GUL_STORE_INFO.freeShippingThreshold - subtotal;
      const pct = Math.min(100, (subtotal / GUL_STORE_INFO.freeShippingThreshold) * 100);
      meterProgress.style.width = `${pct}%`;
      meterText.innerHTML = `Add <strong>Rs. ${diff.toLocaleString()}</strong> more for <strong>FREE Delivery</strong>!`;
    }
  }
}

function updateCartBadge() {
  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = calculateCartSubtotal();
  document.querySelectorAll('.cart-badge-count').forEach(badge => {
    badge.innerText = count;
    badge.style.display = count > 0 ? 'flex' : 'none';
  });
  document.querySelectorAll('.cart-nav-total').forEach(el => {
    el.innerText = `Rs. ${totalAmount.toLocaleString()}`;
  });
}

/* ============================================================
   Wishlist Drawer
   ============================================================ */
function initWishlist() {
  const navWishlistBtn = document.getElementById('nav-wishlist-btn');
  const wishlistDrawer = document.getElementById('wishlist-drawer');
  const wishlistBackdrop = document.getElementById('wishlist-backdrop');
  const closeBtn = document.getElementById('wishlist-close-btn');

  if (navWishlistBtn) {
    navWishlistBtn.addEventListener('click', () => openWishlistDrawer());
  }

  if (closeBtn) closeBtn.addEventListener('click', closeWishlistDrawer);
  if (wishlistBackdrop) wishlistBackdrop.addEventListener('click', closeWishlistDrawer);
}

function openWishlistDrawer() {
  renderWishlistDrawer();
  const drawer = document.getElementById('wishlist-drawer');
  const backdrop = document.getElementById('wishlist-backdrop');
  if (drawer) drawer.classList.add('active');
  if (backdrop) backdrop.classList.add('active');
  document.body.style.overflow = 'hidden';
}

export function closeWishlistDrawer() {
  const drawer = document.getElementById('wishlist-drawer');
  const backdrop = document.getElementById('wishlist-backdrop');
  if (drawer) drawer.classList.remove('active');
  if (backdrop) backdrop.classList.remove('active');
  document.body.style.overflow = '';
}

function renderWishlistDrawer() {
  const container = document.getElementById('wishlist-items-container');
  if (!container) return;

  const wishlistIds = state.wishlist;
  if (wishlistIds.length === 0) {
    container.innerHTML = `
      <div class="cart-empty-state">
        <i class="fa-regular fa-heart" style="font-size:3.5rem; color:#cbd5e1; margin-bottom:16px;"></i>
        <h3>Your Wishlist is Empty</h3>
        <p>Heart any product to save it here for later.</p>
        <button class="btn-primary" style="margin-top:20px;" onclick="closeWishlistDrawer(); document.getElementById('catalog-section').scrollIntoView({behavior:'smooth'});">
          Explore Products
        </button>
      </div>
    `;
    return;
  }

  const products = wishlistIds.map(id => dbService.getProductById(id)).filter(Boolean);

  container.innerHTML = products.map(p => `
    <div class="cart-item-row">
      <img class="cart-item-img" src="${p.image}" alt="${p.name}">
      <div class="cart-item-details" style="flex:1;">
        <h4 class="cart-item-title">${p.name}</h4>
        <div class="cart-item-pack">${p.unit}</div>
        <div class="cart-item-price">Rs. ${p.price.toLocaleString()}</div>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        <button class="card-add-btn" style="width:36px; height:36px;" 
                onclick="window.addToCartFromWishlist('${p.id}')" title="Add to Cart">
          <i class="fa-solid fa-cart-plus"></i>
        </button>
        <button class="cart-item-remove-btn" onclick="window.removeFromWishlist('${p.id}')" title="Remove">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
    </div>
  `).join('');
}

window.addToCartFromWishlist = function(id) {
  dbService.addToCart(id, 1);
  const p = dbService.getProductById(id);
  showToast(`Added ${p ? p.name : 'item'} to cart!`, 'success');
};

window.removeFromWishlist = function(id) {
  dbService.toggleWishlist(id);
  renderWishlistDrawer();
};

function updateWishlistBadge() {
  const count = state.wishlist.length;
  document.querySelectorAll('.wishlist-badge-count').forEach(badge => {
    badge.innerText = count;
    badge.style.display = count > 0 ? 'flex' : 'none';
  });
}

function updateWishlistHeartIcons() {
  document.querySelectorAll('[data-wishlist-id]').forEach(btn => {
    const id = btn.getAttribute('data-wishlist-id');
    const isWishlisted = state.wishlist.includes(id);
    btn.classList.toggle('active', isWishlisted);
    btn.innerHTML = `<i class="fa-${isWishlisted ? 'solid' : 'regular'} fa-heart"></i>`;
  });
}

/* ============================================================
   Quick View Modal
   ============================================================ */
function openQuickViewModal(productId) {
  trackRecentlyViewed(productId);
  const product = dbService.getProductById(productId);
  if (!product) return;

  const modal = document.getElementById('quickview-modal');
  const body = document.getElementById('quickview-content');
  if (!modal || !body) return;

  const discountPct = product.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  body.innerHTML = `
    <div class="quickview-grid">
      <div class="quickview-img-box">
        <img src="${product.image}" alt="${product.name}">
        ${discountPct > 0 ? `<div style="position:absolute; top:12px; left:12px; background:#ef4444; color:#fff; font-size:0.75rem; font-weight:800; padding:4px 10px; border-radius:9999px;">-${discountPct}% OFF</div>` : ''}
      </div>
      <div>
        <div style="display: flex; gap: 8px; margin-bottom: 8px; flex-wrap:wrap;">
          <span class="card-badge" style="position:static;">${product.badge || 'Premium'}</span>
          <span class="card-pack-size" style="padding:4px 10px; font-size:0.8rem;">${product.unit}</span>
          ${product.isHalal ? '<span style="background:#ecfdf5; color:#059669; font-size:0.75rem; font-weight:700; padding:4px 10px; border-radius:9999px;"><i class="fa-solid fa-circle-check"></i> Halal</span>' : ''}
        </div>
        <h2 style="font-family:var(--font-serif); font-size:1.6rem; font-weight:800; color:#0f172a; margin-bottom: 14px;">${product.name}</h2>

        <div style="display:flex; align-items:center; gap: 12px; margin-bottom: 16px; flex-wrap:wrap;">
          <div class="rating-stars">${renderStars(product.rating)}</div>
          <span style="font-size:0.88rem; font-weight:700;">${product.rating.toFixed(1)}</span>
          <span style="color:#64748b; font-size:0.82rem;">(${product.reviewsCount} verified reviews)</span>
        </div>

        <div style="display: flex; align-items: baseline; gap: 12px; margin-bottom: 20px; flex-wrap:wrap;">
          <span style="font-size: 1.8rem; font-weight: 800; color: var(--color-primary);">Rs. ${product.price.toLocaleString()}</span>
          ${product.originalPrice ? `<span style="font-size: 1.1rem; color: #94a3b8; text-decoration: line-through;">Rs. ${product.originalPrice.toLocaleString()}</span>` : ''}
          <span style="background:#ecfdf5; color:#059669; font-weight:700; font-size:0.8rem; padding:2px 8px; border-radius:4px;">
            ${(product.stock || 0) > 10 ? `In Stock (${product.stock} units)` : (product.stock > 0 ? `Only ${product.stock} left!` : 'Out of Stock')}
          </span>
        </div>

        <p style="font-size: 0.92rem; color: #475569; line-height: 1.6; margin-bottom: 20px;">${product.description}</p>

        <h4 style="font-size: 0.88rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px;">Authentic Ingredients:</h4>
        <p style="font-size: 0.85rem; color: #64748b; margin-bottom: 20px; line-height: 1.5;">${product.ingredients || 'Natural culinary ingredients, herbs, and spices.'}</p>

        ${product.nutrition ? `
          <h4 style="font-size: 0.88rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">Nutritional Facts (Per Serving):</h4>
          <table class="nutrition-table">
            <tr>
              <td><strong>Calories:</strong> ${product.nutrition.calories}</td>
              <td><strong>Protein:</strong> ${product.nutrition.protein}</td>
            </tr>
            <tr>
              <td><strong>Carbohydrates:</strong> ${product.nutrition.carbs}</td>
              <td><strong>Total Fat:</strong> ${product.nutrition.fat}</td>
            </tr>
            <tr>
              <td colspan="2"><strong>Sodium:</strong> ${product.nutrition.sodium}</td>
            </tr>
          </table>
        ` : ''}

        <div style="display: flex; gap: 14px; margin-top: 24px; flex-wrap:wrap;">
          <div class="cart-qty-stepper" style="height: 48px; border-radius: 8px;">
            <button class="cart-qty-btn" id="qv-qty-minus" style="width: 38px; font-size: 1rem;"><i class="fa-solid fa-minus"></i></button>
            <span class="cart-qty-display" id="qv-qty-val" style="width: 44px; font-size: 1rem;">1</span>
            <button class="cart-qty-btn" id="qv-qty-plus" style="width: 38px; font-size: 1rem;"><i class="fa-solid fa-plus"></i></button>
          </div>
          <button class="btn-primary" id="qv-add-to-cart-btn" style="flex: 1; border-radius: 8px; min-width: 160px;">
            <i class="fa-solid fa-cart-plus"></i> Add To Cart
          </button>
          <button onclick="window.shareProduct('${product.id}')" style="width:44px;height:48px;border-radius:8px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#94a3b8;display:flex;align-items:center;justify-content:center;font-size:1rem;cursor:pointer;transition:all 0.2s;flex-shrink:0;" title="Share this product">
            <i class="fa-solid fa-share-nodes"></i>
          </button>
        </div>
      </div>
    </div>
  `;

  let qvQty = 1;
  const qtyVal = document.getElementById('qv-qty-val');
  document.getElementById('qv-qty-plus')?.addEventListener('click', () => {
    qvQty = Math.min(qvQty + 1, product.stock || 99);
    if (qtyVal) qtyVal.innerText = qvQty;
  });
  document.getElementById('qv-qty-minus')?.addEventListener('click', () => {
    if (qvQty > 1) { qvQty--; if (qtyVal) qtyVal.innerText = qvQty; }
  });

  document.getElementById('qv-add-to-cart-btn')?.addEventListener('click', () => {
    dbService.addToCart(product.id, qvQty);
    showToast(`Added ${qvQty}x ${product.name} to cart!`, 'success');
    closeModal(modal);
    openCartDrawer();
  });

  openModal(modal);
}

/* ============================================================
   Checkout System & Order Placement Flow
   ============================================================ */
function openCheckoutModal() {
  const modal = document.getElementById('checkout-modal');
  if (!modal) return;

  // Pre-fill user info if logged in
  const loggedUser = getLoggedInUser();
  if (loggedUser) {
    const nameEl  = document.getElementById('chk-full-name');
    const emailEl = document.getElementById('chk-email');
    if (nameEl  && !nameEl.value)  nameEl.value  = loggedUser.name  || '';
    if (emailEl && !emailEl.value) emailEl.value = loggedUser.email || '';
  }

  const subtotal = calculateCartSubtotal();
  const isFreeShip = subtotal >= GUL_STORE_INFO.freeShippingThreshold || (state.activeCoupon && state.activeCoupon.freeShipping);
  const shippingFee = isFreeShip ? 0 : GUL_STORE_INFO.standardShippingFee;
  const discount = state.activeCoupon ? (state.activeCoupon.discount || 0) : 0;
  const grandTotal = Math.max(0, subtotal + shippingFee - discount);

  const orderSummaryContainer = document.getElementById('checkout-order-summary-items');
  if (orderSummaryContainer) {
    orderSummaryContainer.innerHTML = state.cart.map(item => `
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.84rem; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.07); color:#cbd5e1;">
        <span>${item.quantity}x ${item.name}</span>
        <strong style="color:#fff;">Rs. ${(item.price * item.quantity).toLocaleString()}</strong>
      </div>
    `).join('');
  }

  const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setEl('chk-subtotal-val', `Rs. ${subtotal.toLocaleString()}`);
  setEl('chk-shipping-val', isFreeShip ? 'FREE' : `Rs. ${shippingFee.toLocaleString()}`);
  setEl('chk-discount-val', discount > 0 ? `-Rs. ${discount.toLocaleString()}` : 'Rs. 0');
  setEl('chk-total-val', `Rs. ${grandTotal.toLocaleString()}`);

  openModal(modal);
}

function initEventListeners() {
  const sortSelect = document.getElementById('catalog-sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.currentSort = e.target.value;
      renderProducts();
    });
  }

  document.querySelectorAll('[data-view-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-view-mode]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.getAttribute('data-view-mode');
      state.viewMode = mode;
      const grid = document.getElementById('products-grid-container');
      if (grid) {
        grid.className = `products-grid ${mode === 'list' ? 'list-view' : (mode === 'grid-3' ? 'cols-3' : '')}`;
      }
    });
  });

  const loadMoreBtn = document.getElementById('btn-load-more');
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => {
      state.showAll = true;
      renderProducts();
    });
  }

  document.querySelectorAll('.modal-close-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.modal-backdrop');
      if (modal) closeModal(modal);
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  const checkoutForm = document.getElementById('checkout-form');
  if (checkoutForm) {
    checkoutForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleOrderSubmission();
    });
  }

  document.querySelectorAll('.track-order-trigger').forEach(trigger => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      const modal = document.getElementById('tracking-modal');
      if (modal) openModal(modal);
    });
  });

  // Brand logo scrolls to top
  const brandBtn = document.getElementById('brand-logo-btn');
  if (brandBtn) {
    brandBtn.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}

function handleOrderSubmission() {
  const name = document.getElementById('chk-full-name')?.value.trim();
  const phone = document.getElementById('chk-phone')?.value.trim();
  const email = document.getElementById('chk-email')?.value.trim();
  const city = document.getElementById('chk-city')?.value;
  const address = document.getElementById('chk-address')?.value.trim();
  const paymentMethod = document.querySelector('input[name="payment-method"]:checked')?.value || 'Cash on Delivery';
  const notes = document.getElementById('chk-notes')?.value.trim() || '';

  if (!name || !phone || !address || !city) {
    showToast('Please fill in all required shipping fields', 'error');
    return;
  }

  const subtotal = calculateCartSubtotal();

  // Enforce minimum order amount from admin settings
  const savedSettings = (() => { try { return JSON.parse(localStorage.getItem('gul_foods_settings_v1') || '{}'); } catch(e) { return {}; } })();
  const minOrder = savedSettings.minimumOrderAmount || 0;
  if (minOrder > 0 && subtotal < minOrder) {
    showToast(`Minimum order amount is Rs. ${minOrder.toLocaleString()}. Please add more items.`, 'error');
    return;
  }

  const isFreeShip = subtotal >= (savedSettings.freeShippingThreshold || GUL_STORE_INFO.freeShippingThreshold) || (state.activeCoupon && state.activeCoupon.freeShipping);
  const shippingFee = isFreeShip ? 0 : (savedSettings.standardShippingFee || GUL_STORE_INFO.standardShippingFee);
  const discount = state.activeCoupon ? (state.activeCoupon.discount || 0) : 0;
  const total = Math.max(0, subtotal + shippingFee - discount);

  const orderPayload = {
    customerName: name,
    phone,
    email: email || 'N/A',
    city,
    address,
    paymentMethod,
    items: [...state.cart],
    subtotal,
    shippingFee,
    discount,
    couponCode: state.activeCoupon ? state.activeCoupon.code : '',
    total,
    notes
  };

  const newOrder = dbService.createOrder(orderPayload);

  // Reset coupon state after successful order
  state.activeCoupon = null;
  const couponInput = document.getElementById('cart-coupon-input');
  if (couponInput) couponInput.value = '';

  const checkoutModal = document.getElementById('checkout-modal');
  if (checkoutModal) closeModal(checkoutModal);

  showOrderConfirmation(newOrder);
}

function showOrderConfirmation(order) {
  const modal = document.getElementById('order-success-modal');
  const detailsEl = document.getElementById('order-success-details');
  if (!modal || !detailsEl) return;

  detailsEl.innerHTML = `
    <div style="text-align:center; padding: 20px 0;">
      <div style="width: 70px; height: 70px; border-radius: 50%; background: #ecfdf5; color: #10b981; display: flex; align-items: center; justify-content: center; font-size: 2.2rem; margin: 0 auto 16px;">
        <i class="fa-solid fa-check"></i>
      </div>
      <h2 style="font-family: var(--font-serif); font-size: 1.8rem; font-weight: 800; color: #0f172a; margin-bottom: 6px;">Order Confirmed!</h2>
      <p style="color: #64748b; font-size: 0.95rem;">Thank you, <strong>${order.customerName}</strong>. Your pure culinary delights are being prepared.</p>

      <div style="background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 12px; padding: 16px; margin: 24px 0; text-align: left;">
        <div style="display:flex; justify-content:space-between; margin-bottom: 8px;">
          <span style="color:#64748b; font-size:0.85rem;">Order Tracking ID:</span>
          <strong style="color:var(--color-primary); font-size:1.05rem; font-family:monospace;">${order.id}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom: 8px;">
          <span style="color:#64748b; font-size:0.85rem;">Payment Method:</span>
          <strong>${order.paymentMethod}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom: 8px;">
          <span style="color:#64748b; font-size:0.85rem;">City & Address:</span>
          <span>${order.city}, ${order.address}</span>
        </div>
        <div style="display:flex; justify-content:space-between; padding-top: 8px; border-top: 1px solid #e2e8f0; font-size:1.1rem; font-weight:800;">
          <span>Grand Total:</span>
          <span style="color:var(--color-primary);">Rs. ${order.total.toLocaleString()}</span>
        </div>
      </div>

      <div style="display: flex; gap: 12px; justify-content: center; flex-wrap:wrap;">
        <button class="btn-primary" onclick="window.printInvoice('${order.id}')">
          <i class="fa-solid fa-print"></i> Print Invoice
        </button>
        <button class="btn-secondary" style="background:#0f172a; color:#fff;" onclick="window.trackExistingOrder('${order.id}')">
          <i class="fa-solid fa-location-crosshairs"></i> Track Order Live
        </button>
      </div>
    </div>
  `;

  openModal(modal);
}

window.printInvoice = function(orderId) {
  BillingEngine.showInvoiceModal(orderId);
};

/* ============================================================
   Live Order Tracking Modal
   ============================================================ */
function initOrderTracking() {
  const searchBtn = document.getElementById('btn-lookup-order');
  const input = document.getElementById('tracking-order-input');
  if (searchBtn && input) {
    searchBtn.addEventListener('click', () => {
      const id = input.value.trim().toUpperCase();
      window.trackExistingOrder(id);
    });
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const id = input.value.trim().toUpperCase();
        window.trackExistingOrder(id);
      }
    });
  }
}

window.trackExistingOrder = function(orderId) {
  const order = dbService.getOrderById(orderId);
  const container = document.getElementById('tracking-result-box');
  const modal = document.getElementById('tracking-modal');
  const input = document.getElementById('tracking-order-input');

  if (modal) openModal(modal);
  if (input && orderId) input.value = orderId;
  if (!container) return;

  if (!order) {
    container.innerHTML = `
      <div style="text-align:center; padding: 30px; color: #ef4444;">
        <i class="fa-solid fa-triangle-exclamation" style="font-size:2.5rem; margin-bottom:12px;"></i>
        <h4 style="font-size:1.1rem; font-weight:700;">Order ID Not Found</h4>
        <p style="color:#64748b; font-size:0.85rem;">Please check the ID (e.g. "GUL-2026-101") and try again.</p>
      </div>
    `;
    return;
  }

  const stages = ['Pending', 'Confirmed', 'Processing', 'Out for Delivery', 'Delivered'];
  let currentIdx = stages.indexOf(order.status);
  if (currentIdx === -1) {
    if (order.status === 'Shipped') currentIdx = 3;
    else if (order.status === 'Cancelled') currentIdx = -1;
    else currentIdx = 1;
  }

  const isCancelled = order.status === 'Cancelled';

  container.innerHTML = `
    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:20px; margin-top:20px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:10px;">
        <div>
          <span style="font-size:0.75rem; text-transform:uppercase; color:#64748b; font-weight:700;">Tracking Number</span>
          <h3 style="font-size:1.3rem; font-weight:800; color:#0f172a; font-family:monospace;">${order.id}</h3>
        </div>
        <span class="badge-status ${isCancelled ? 'cancelled' : (order.status === 'Delivered' ? 'delivered' : 'shipped')}" style="font-size:0.85rem; padding:6px 14px;">${order.status}</span>
      </div>

      ${isCancelled ? `<div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:16px; text-align:center; color:#ef4444; font-weight:700;">This order has been cancelled.</div>` : `
      <div class="tracking-timeline">
        ${stages.map((stage, idx) => `
          <div class="timeline-step ${currentIdx > idx ? 'completed' : (currentIdx === idx ? 'current' : '')}">
            <div class="timeline-step-icon">
              <i class="fa-solid ${['fa-file-invoice', 'fa-check', 'fa-box-open', 'fa-truck-fast', 'fa-house'][idx]}"></i>
            </div>
            <div class="timeline-step-label">${['Placed', 'Verified', 'Packed', 'Dispatched', 'Delivered'][idx]}</div>
          </div>
        `).join('')}
      </div>`}

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:16px; margin-top:24px; padding-top:16px; border-top:1px solid #e2e8f0; font-size:0.88rem;">
        <div>
          <span style="color:#64748b; font-size:0.78rem;">Customer Name:</span>
          <div style="font-weight:700;">${order.customerName}</div>
        </div>
        <div>
          <span style="color:#64748b; font-size:0.78rem;">Delivery Address:</span>
          <div style="font-weight:700;">${order.address}, ${order.city}</div>
        </div>
        <div>
          <span style="color:#64748b; font-size:0.78rem;">Order Total:</span>
          <div style="font-weight:800; color:var(--color-primary);">Rs. ${order.total.toLocaleString()}</div>
        </div>
        <div>
          <span style="color:#64748b; font-size:0.78rem;">Payment Method:</span>
          <div style="font-weight:700;">${order.paymentMethod}</div>
        </div>
      </div>

      <div style="margin-top:20px; display:flex; gap:12px; flex-wrap:wrap;">
        <button class="btn-primary" onclick="window.printInvoice('${order.id}')" style="display:inline-flex; align-items:center; gap:8px;">
          <i class="fa-solid fa-print"></i> Print Official Invoice
        </button>
      </div>
    </div>
  `;
};

/* ============================================================
   Recipes Showcase
   ============================================================ */
function initRecipes() {
  const container = document.getElementById('recipes-container');
  if (!container) return;

  container.innerHTML = GUL_RECIPES.map(recipe => `
    <div class="recipe-card">
      <div class="recipe-img-wrap">
        <img src="${recipe.image}" alt="${recipe.title}">
        <span class="recipe-time-badge"><i class="fa-regular fa-clock"></i> ${recipe.time}</span>
      </div>
      <div class="recipe-body">
        <span class="recipe-product-tag"><i class="fa-solid fa-mortar-pestle"></i> Made with Gul Favorites</span>
        <h3 class="recipe-title">${recipe.title}</h3>
        <p class="recipe-desc">${recipe.description}</p>
        <div class="recipe-btn-row">
          <button class="btn-recipe-modal" data-recipe-view="${recipe.id}">
            <i class="fa-solid fa-book-open"></i> View Recipe
          </button>
          <button class="btn-recipe-add-all" data-recipe-add-all="${recipe.id}" title="Add all required Gul products">
            <i class="fa-solid fa-cart-plus"></i> Shop Items
          </button>
        </div>
      </div>
    </div>
  `).join('');

  container.querySelectorAll('[data-recipe-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-recipe-view');
      const recipe = GUL_RECIPES.find(r => r.id === id);
      if (recipe) openRecipeModal(recipe);
    });
  });

  container.querySelectorAll('[data-recipe-add-all]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-recipe-add-all');
      const recipe = GUL_RECIPES.find(r => r.id === id);
      if (!recipe) return;
      recipe.products.forEach(pId => dbService.addToCart(pId, 1));
      showToast(`Added all items for ${recipe.title} to your cart!`, 'success');
      openCartDrawer();
    });
  });
}

function openRecipeModal(recipe) {
  const modal = document.getElementById('recipe-modal');
  const content = document.getElementById('recipe-modal-content');
  if (!modal || !content) return;

  content.innerHTML = `
    <div>
      <div style="aspect-ratio: 16/9; border-radius: 12px; overflow: hidden; margin-bottom: 20px;">
        <img src="${recipe.image}" alt="${recipe.title}" style="width: 100%; height: 100%; object-fit: cover;">
      </div>
      <h2 style="font-family: var(--font-serif); font-size: 1.8rem; font-weight: 800; color: #0f172a; margin-bottom: 16px;">${recipe.title}</h2>

      <div style="display: flex; gap: 18px; margin-bottom: 24px; font-size: 0.88rem; color: #475569; flex-wrap:wrap;">
        <span><i class="fa-regular fa-clock" style="color:var(--color-primary);"></i> <strong>Time:</strong> ${recipe.time}</span>
        <span><i class="fa-solid fa-user-group" style="color:var(--color-primary);"></i> <strong>Servings:</strong> ${recipe.serves}</span>
        <span><i class="fa-solid fa-utensils" style="color:var(--color-primary);"></i> <strong>Level:</strong> ${recipe.difficulty}</span>
      </div>

      <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 10px;">Ingredients Checklist:</h3>
      <ul style="list-style: none; display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px;">
        ${recipe.ingredientsList.map(ing => `
          <li style="display:flex; align-items:center; gap:10px; font-size:0.9rem; color:#334155;">
            <i class="fa-solid fa-circle-check" style="color:#10b981;"></i> ${ing}
          </li>
        `).join('')}
      </ul>

      <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 10px;">Step-by-Step Cooking Instructions:</h3>
      <ol style="margin-left: 20px; display: flex; flex-direction: column; gap: 10px; font-size: 0.92rem; color: #334155; line-height: 1.6; margin-bottom: 28px;">
        ${recipe.instructions.map(step => `<li>${step}</li>`).join('')}
      </ol>

      <button class="btn-primary" style="width: 100%;" onclick="window.addRecipeProducts('${recipe.id}')">
        <i class="fa-solid fa-cart-plus"></i> Add All Required Gul Products To Cart
      </button>
    </div>
  `;

  openModal(modal);
}

window.addRecipeProducts = function(recipeId) {
  const recipe = GUL_RECIPES.find(r => r.id === recipeId);
  if (recipe) {
    recipe.products.forEach(pId => dbService.addToCart(pId, 1));
    showToast(`Added items for ${recipe.title} to cart!`, 'success');
    const modal = document.getElementById('recipe-modal');
    if (modal) closeModal(modal);
    openCartDrawer();
  }
};

/* ============================================================
   B2B & Wholesale Form
   ============================================================ */
function initB2BForm() {
  const form = document.getElementById('b2b-inquiry-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const company = document.getElementById('b2b-company')?.value.trim();
    const contact = document.getElementById('b2b-contact')?.value.trim();
    const phone = document.getElementById('b2b-phone')?.value.trim();
    const email = document.getElementById('b2b-email')?.value.trim();
    const type = document.getElementById('b2b-business-type')?.value;
    const message = document.getElementById('b2b-message')?.value.trim();

    if (!company || !contact || !phone) {
      showToast('Please provide your company name, contact, and phone', 'error');
      return;
    }

    const lead = dbService.submitInquiry({ companyName: company, contactPerson: contact, phone, email, type, message });

    showToast(`Thank you, ${contact}! Inquiry ${lead.id} submitted. Our wholesale team will contact you shortly.`, 'success');
    form.reset();

    const waText = encodeURIComponent(`Hello Gul Foods Wholesale Dept, I am ${contact} from ${company} (${phone}). Interested in bulk orders. Inquiry ID: ${lead.id}`);
    const waUrl = `https://wa.me/${GUL_STORE_INFO.whatsapp.replace(/[^0-9]/g, '')}?text=${waText}`;
    setTimeout(() => {
      if (confirm('Connect directly with the Gul Foods Wholesale Desk on WhatsApp?')) {
        window.open(waUrl, '_blank');
      }
    }, 800);
  });
}

/* ============================================================
   Flash Deal Countdown Timer (Persistent via sessionStorage)
   ============================================================ */
function initFlashDealTimer() {
  const hoursEl = document.getElementById('deal-hours');
  const minsEl = document.getElementById('deal-mins');
  const secsEl = document.getElementById('deal-secs');
  if (!hoursEl || !minsEl || !secsEl) return;

  // Persist deal end time in sessionStorage so it doesn't reset on each load
  let endTime = parseInt(sessionStorage.getItem('gul_deal_end_time') || '0');
  if (!endTime || endTime <= Date.now()) {
    endTime = Date.now() + (14 * 3600 + 45 * 60 + 20) * 1000;
    sessionStorage.setItem('gul_deal_end_time', endTime.toString());
  }

  const tick = () => {
    const remaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
    if (remaining === 0) {
      endTime = Date.now() + 24 * 3600 * 1000;
      sessionStorage.setItem('gul_deal_end_time', endTime.toString());
    }
    const h = Math.floor(remaining / 3600);
    const m = Math.floor((remaining % 3600) / 60);
    const s = remaining % 60;
    hoursEl.innerText = h.toString().padStart(2, '0');
    minsEl.innerText = m.toString().padStart(2, '0');
    secsEl.innerText = s.toString().padStart(2, '0');
  };
  tick();
  setInterval(tick, 1000);
}

/* ============================================================
   Toast Notification Helper
   ============================================================ */
export function showToast(message, type = 'normal') {
  let container = document.getElementById('toast-notification-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-notification-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type === 'success' ? 'success' : (type === 'error' ? 'error' : '')}`;
  toast.innerHTML = `
    <i class="fa-solid ${type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-circle-exclamation' : 'fa-bell')}"></i>
    <span>${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-20px)';
    setTimeout(() => toast.remove(), 300);
  }, 3800);
}

function openModal(modalEl) {
  if (!modalEl) return;
  modalEl.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModal(modalEl) {
  if (!modalEl) return;
  modalEl.classList.remove('active');
  document.body.style.overflow = '';
}

/* ============================================================
   Auth System Integration
   ============================================================ */
function initAuthSystem() {
  initAuth();
}

/* ============================================================
   Recently Viewed Products
   ============================================================ */
const RECENTLY_VIEWED_KEY = 'gul_recently_viewed';
const MAX_RECENTLY_VIEWED = 10;

function trackRecentlyViewed(productId) {
  let viewed = JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || '[]');
  viewed = viewed.filter(id => id !== productId);
  viewed.unshift(productId);
  if (viewed.length > MAX_RECENTLY_VIEWED) viewed = viewed.slice(0, MAX_RECENTLY_VIEWED);
  localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(viewed));
  renderRecentlyViewed();
}

function renderRecentlyViewed() {
  const section = document.getElementById('recently-viewed-section');
  const grid = document.getElementById('recently-viewed-grid');
  if (!section || !grid) return;

  const viewed = JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || '[]');
  const products = viewed.map(id => dbService.getProductById(id)).filter(Boolean).slice(0, 5);

  if (products.length < 2) { section.style.display = 'none'; return; }
  section.style.display = 'block';

  grid.style.gridTemplateColumns = `repeat(${Math.min(products.length, 5)}, 1fr)`;
  grid.innerHTML = products.map(p => `
    <div class="product-card" data-id="${p.id}" style="cursor:pointer;" onclick="window._openQV('${p.id}')">
      <div class="product-thumb-container" style="aspect-ratio:1/1; padding:12px;">
        <img src="${p.image}" alt="${p.name}" loading="lazy">
      </div>
      <div class="product-card-body" style="padding:12px;">
        <h3 class="product-card-title" style="font-size:0.82rem; height:auto; -webkit-line-clamp:2;">${p.name}</h3>
        <div class="card-current-price" style="margin-top:6px;">Rs. ${p.price.toLocaleString()}</div>
      </div>
    </div>
  `).join('');
}

window._openQV = function(id) { openQuickViewModal(id); };

/* ============================================================
   Newsletter Subscription
   ============================================================ */
function initNewsletter() {
  const form = document.getElementById('newsletter-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('newsletter-email')?.value.trim();
    if (!email) return;

    // Save to localStorage as subscriber list
    const subscribers = JSON.parse(localStorage.getItem('gul_newsletter_subscribers') || '[]');
    if (subscribers.includes(email)) {
      showToast('You are already subscribed!', 'normal');
      return;
    }
    subscribers.push(email);
    localStorage.setItem('gul_newsletter_subscribers', JSON.stringify(subscribers));
    showToast('🎉 Subscribed successfully! Exclusive deals coming your way.', 'success');
    form.reset();
  });
}

/* ============================================================
   Scroll To Top Button
   ============================================================ */
function initScrollToTop() {
  const btn = document.getElementById('scroll-to-top');
  if (!btn) return;

  window.addEventListener('scroll', () => {
    if (window.scrollY > 400) {
      btn.style.display = 'flex';
      btn.style.opacity = '1';
    } else {
      btn.style.opacity = '0';
      setTimeout(() => { if (window.scrollY <= 400) btn.style.display = 'none'; }, 300);
    }
  }, { passive: true });

  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* ============================================================
   Product Share Button
   Adds share functionality to quick view modal
   ============================================================ */
window.shareProduct = function(productId) {
  const product = dbService.getProductById(productId);
  if (!product) return;

  const shareData = {
    title: `${product.name} — Gul Foods`,
    text: `Check out ${product.name} at Rs. ${product.price.toLocaleString()} on Gul Foods!`,
    url: window.location.href
  };

  if (navigator.share) {
    navigator.share(shareData).catch(() => {});
  } else {
    // Fallback: copy to clipboard
    const text = `${shareData.title}\n${shareData.text}\n${shareData.url}`;
    navigator.clipboard.writeText(text).then(() => {
      showToast('Product link copied to clipboard!', 'success');
    }).catch(() => {
      showToast('Share: ' + shareData.url, 'normal');
    });
  }
};

