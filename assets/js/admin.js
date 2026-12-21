/**
 * GUL FOODS - ENTERPRISE ADMIN COMMAND CENTER ENGINE v2.0
 * Fixed: adminNotify → toast system, store settings persistence,
 * Firebase messagingSenderId field, analytics charts, CSV export,
 * order/lead delete, customer management tab, mobile responsive.
 */

import { dbService } from './firebase-service.js';
import { getActiveFirebaseConfig, saveFirebaseConfig } from './firebase-config.js';
import { GUL_CATEGORIES, GUL_STORE_INFO } from '../../data/products.js';
import { BillingEngine } from './billing.js';

// ── Global toast for inline onclick handlers ──────────────────────────────────
window.showAdminToast = function(message, type = 'info') {
  let container = document.getElementById('admin-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'admin-toast-container';
    container.className = 'admin-toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `admin-toast admin-toast-${type}`;
  const icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-bell', warning: 'fa-triangle-exclamation' };
  toast.innerHTML = `<i class="fa-solid ${icons[type] || 'fa-bell'}"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => { toast.classList.add('hide'); setTimeout(() => toast.remove(), 350); }, 3500);
};

function adminNotify(msg, type = 'info') {
  window.showAdminToast(msg, type);
}

// ── Global window handlers ───────────────────────────────────────────────────
window.printInvoice = (orderId) => BillingEngine.showInvoiceModal(orderId);

document.addEventListener('DOMContentLoaded', () => {
  initAdminNavigation();
  initDashboardOverview();
  initProductManagement();
  initOrderManagement();
  initB2BLeadsManagement();
  initCouponManagement();
  initFirebaseHub();
  initStoreSettings();
  initCustomerManagement();
  initMobileAdminNav();
  initActivityLog();
  initNotifications();
  initSalesReports();
  initDistributorsManagement();
  initAIAssistantConfig();
  initNewsletterManagement();
  renderAnalyticsCharts();

  // Pull customer orders / B2B inquiries / distributor applications
  // from Firestore cloud so the admin sees them from ANY browser.
  syncCloudData();
});

/* ============================================================
   CLOUD DATA SYNC (Firestore -> Admin)
   ============================================================ */

// Global refresh hook — called after cloud sync to update all visible panels
window.__adminRefreshAll = function() {
  renderDashboardKPIs();
  renderRecentOrdersOverview();
  renderAdminOrdersTable();
  renderAdminInquiries();
  renderAdminProductsTable();
  renderCustomersTable();
  renderDistributors();
  renderNewsletterTable();
  updateAdminBadges();
};

/* ============================================================
   CLOUD DATA SYNC (Firestore -> Admin)
   ============================================================ */
async function syncCloudData() {
  try {
    // Give Firebase a moment to initialize (it's async)
    let tries = 0;
    while (!dbService.isFirebaseReady && tries < 20) {
      await new Promise(r => setTimeout(r, 150));
      tries++;
    }
    if (!dbService.isFirebaseReady) return; // offline/local mode — nothing to pull

    const result = await dbService.pullCloudData();
    if (result && (result.orders || result.inquiries || result.distributors)) {
      // Re-render all data-driven panels with the merged cloud data
      const refresh = window.__adminRefreshAll;
      if (typeof refresh === 'function') refresh();
      adminNotify('Cloud sync: new orders / leads / applications pulled from Firestore.', 'success');
    }
  } catch (err) {
    console.warn('[Admin] Cloud sync skipped:', err);
  }
}

/* ============================================================
   AI CUSTOMER ASSISTANT CONFIG (Groq)
   Saves key/model/status to localStorage AND Firestore settings/ai
   so the storefront bot gets AI mode in every customer browser.
   ============================================================ */
function initAIAssistantConfig() {
  const keyInput = document.getElementById('ai-groq-key');
  const modelSel = document.getElementById('ai-groq-model');
  const enableSel = document.getElementById('ai-bot-enabled');
  const saveBtn = document.getElementById('btn-save-ai-config');
  if (!keyInput || !saveBtn) return;

  // Prefill from localStorage — fallback to hardcoded default key
  try {
    const saved = JSON.parse(localStorage.getItem('GUL_GROQ_CONFIG') || '{}');
    if (keyInput) keyInput.value = saved.apiKey || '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';
    if (saved.model && modelSel) modelSel.value = saved.model;
    if (saved.enabled === false && enableSel) enableSel.value = 'false';
  } catch (e) {
    if (keyInput) keyInput.value = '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';
  }

  saveBtn.addEventListener('click', async () => {
    const cfg = {
      apiKey: keyInput.value.trim(),
      model: modelSel ? modelSel.value : 'openai/gpt-oss-120b',
      enabled: enableSel ? enableSel.value !== 'false' : true,
      updatedAt: new Date().toISOString()
    };

    // Save locally (admin browser)
    localStorage.setItem('GUL_GROQ_CONFIG', JSON.stringify(cfg));

    // Push to Firestore so ALL customer browsers pick it up
    const status = document.getElementById('ai-save-status');
    if (status) { status.textContent = 'Saving to Firestore cloud...'; status.style.color = '#f59e0b'; }
    let cloudOk = false;
    try {
      let tries = 0;
      while (!dbService.isFirebaseReady && tries < 14) {
        await new Promise(r => setTimeout(r, 150)); tries++;
      }
      cloudOk = await dbService._fsWrite('settings', 'ai', cfg);
    } catch (e) { cloudOk = false; }

    if (status) {
      status.textContent = cloudOk
        ? '✅ Saved — live for all customers (browser + Firestore cloud).'
        : '⚠️ Saved locally only — Firestore cloud not reachable.';
      status.style.color = cloudOk ? '#10b981' : '#f59e0b';
    }
    adminNotify(cloudOk ? 'AI Assistant config saved to cloud!' : 'AI Assistant config saved locally.', 'success');
    logActivity('AI Assistant (Groq) config updated');
  });
}

/* ============================================================
   Mobile Admin Sidebar Toggle
   ============================================================ */
function initMobileAdminNav() {
  const toggleBtn = document.getElementById('admin-mobile-menu-btn');
  const closeBtn  = document.getElementById('sidebar-close-btn');
  const sidebar   = document.querySelector('.admin-sidebar');
  const overlay   = document.getElementById('admin-sidebar-overlay');

  if (!sidebar) return;

  const open = () => {
    sidebar.classList.add('mobile-open');
    if (overlay) overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  };
  const close = () => {
    sidebar.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');
    document.body.style.overflow = '';
  };

  if (toggleBtn) toggleBtn.addEventListener('click', open);
  if (closeBtn)  closeBtn.addEventListener('click', close);
  if (overlay)   overlay.addEventListener('click', close);

  // Close on nav item click on mobile
  document.querySelectorAll('.admin-nav-item').forEach(item => {
    item.addEventListener('click', () => {
      if (window.innerWidth < 1024) close();
    });
  });
}

/* ============================================================
   Admin Sidebar Navigation
   ============================================================ */
function initAdminNavigation() {
  const navItems = document.querySelectorAll('.admin-nav-item[data-tab]');
  const panes = document.querySelectorAll('.admin-tab-pane');
  const titleEl = document.getElementById('admin-topbar-title');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      navItems.forEach(i => i.classList.remove('active'));
      panes.forEach(p => p.classList.remove('active'));
      item.classList.add('active');
      const tabId = item.getAttribute('data-tab');
      const targetPane = document.getElementById(`tab-pane-${tabId}`);
      if (targetPane) targetPane.classList.add('active');
      if (titleEl) titleEl.innerText = item.querySelector('span')?.innerText || 'Dashboard';

      // Lazy render charts when analytics tab is opened
      if (tabId === 'analytics') {
        chartsInitialized = false; // allow re-render on each open to get fresh data
        renderAnalyticsCharts();
      }
    });
  });

  updateAdminBadges();
}

function updateAdminBadges() {
  const metrics = dbService.getDashboardMetrics();
  const els = {
    'nav-badge-products':    metrics.totalProducts,
    'nav-badge-orders':      metrics.totalOrders,
    'nav-badge-inquiries':   metrics.totalInquiries,
    'nav-badge-customers':   (dbService.getCustomers ? dbService.getCustomers().length : 0),
    'nav-badge-distributors': getDistributors().length,
  };
  Object.entries(els).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
  });

  // Dynamic count label in Products tab description
  const countLabel = document.getElementById('admin-product-count-label');
  if (countLabel) countLabel.textContent = metrics.totalProducts;

  // Newsletter badge
  const newsletterBadge = document.getElementById('nav-badge-newsletter');
  if (newsletterBadge) newsletterBadge.textContent = dbService.getNewsletterSubscribers().length;
}

/* ============================================================
   1. Dashboard Overview
   ============================================================ */
function initDashboardOverview() {
  renderDashboardKPIs();
  renderRecentOrdersOverview();
  renderTopProducts();
  renderPendingOrdersPanel();

  dbService.subscribe('orders_changed', () => {
    renderDashboardKPIs();
    renderRecentOrdersOverview();
    renderTopProducts();
    renderPendingOrdersPanel();
    updateAdminBadges();
    logActivity('Orders updated');
  });
  dbService.subscribe('products_changed', () => {
    renderDashboardKPIs();
    updateAdminBadges();
  });
}

function renderDashboardKPIs() {
  const metrics = dbService.getDashboardMetrics();
  const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setEl('kpi-total-revenue', `Rs. ${metrics.totalRevenue.toLocaleString()}`);
  setEl('kpi-total-orders', metrics.totalOrders);
  setEl('kpi-total-products', metrics.totalProducts);
  setEl('kpi-low-stock', metrics.lowStockCount);
  setEl('kpi-pending-orders', metrics.pendingOrders);
  setEl('kpi-total-inquiries', metrics.totalInquiries);
}

function renderRecentOrdersOverview() {
  const container = document.getElementById('recent-orders-table-body');
  if (!container) return;
  const orders = dbService.getOrders().slice(0, 8);
  if (orders.length === 0) {
    container.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:30px;color:#64748b;">No recent orders found</td></tr>`;
    return;
  }
  container.innerHTML = orders.map(order => `
    <tr>
      <td><strong style="color:#ff4d6d;font-family:monospace;">${order.id}</strong></td>
      <td><div style="font-weight:700;color:#fff;">${order.customerName}</div><div style="font-size:0.75rem;color:#64748b;">${order.city}</div></td>
      <td>${order.items.length} items</td>
      <td><strong style="color:#10b981;">Rs. ${order.total.toLocaleString()}</strong></td>
      <td><span class="badge-status ${getStatusClass(order.status)}">${order.status}</span></td>
      <td>
        <button class="table-action-btn" title="View" onclick="window.viewOrderModal('${order.id}')"><i class="fa-regular fa-eye"></i></button>
        <button class="table-action-btn" title="Print" onclick="window.printInvoice('${order.id}')"><i class="fa-solid fa-print"></i></button>
      </td>
    </tr>
  `).join('');
}

/* ============================================================
   Analytics Charts (Chart.js CDN)
   ============================================================ */
let chartsInitialized = false;

async function renderAnalyticsCharts() {
  if (chartsInitialized) return;

  const pane = document.getElementById('tab-pane-analytics');
  if (!pane || !pane.classList.contains('active')) return;

  // Dynamically load Chart.js
  if (!window.Chart) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  chartsInitialized = true;
  const metrics = dbService.getDashboardMetrics();
  const orders = dbService.getOrders();

  Chart.defaults.color = '#94a3b8';
  Chart.defaults.borderColor = '#243047';
  Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";

  // Destroy any existing chart instances before re-creating
  ['chart-revenue','chart-orders-status','chart-category-breakdown','chart-monthly-revenue'].forEach(id => {
    const canvas = document.getElementById(id);
    if (canvas) {
      const existing = Chart.getChart(canvas);
      if (existing) existing.destroy();
    }
  });

  // ── Revenue last 7 days ──────────────────────────────────────────────────
  const revenueCtx = document.getElementById('chart-revenue');
  if (revenueCtx) {
    const days = [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d;
    });
    const dayLabels = days.map(d => d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }));
    const dayRevenue = days.map(day => {
      const start = new Date(day); start.setHours(0, 0, 0, 0);
      const end = new Date(day); end.setHours(23, 59, 59, 999);
      return orders
        .filter(o => { const od = new Date(o.date); return od >= start && od <= end && o.status !== 'Cancelled'; })
        .reduce((s, o) => s + (o.total || 0), 0);
    });

    new Chart(revenueCtx, {
      type: 'line',
      data: {
        labels: dayLabels,
        datasets: [{
          label: 'Revenue (Rs.)',
          data: dayRevenue,
          borderColor: '#c8102e',
          backgroundColor: 'rgba(200,16,46,0.12)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#c8102e',
          pointRadius: 5,
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { labels: { color: '#94a3b8' } } },
        scales: {
          x: { grid: { color: '#1e293b' }, ticks: { color: '#94a3b8' } },
          y: { grid: { color: '#1e293b' }, ticks: { color: '#94a3b8', callback: v => `Rs.${Number(v).toLocaleString()}` } }
        }
      }
    });
  }

  // ── Orders by Status doughnut ────────────────────────────────────────────
  const statusCtx = document.getElementById('chart-orders-status');
  if (statusCtx) {
    const statusMap = {};
    orders.forEach(o => { statusMap[o.status] = (statusMap[o.status] || 0) + 1; });
    const statusColors = { Pending: '#f59e0b', Confirmed: '#3b82f6', Processing: '#8b5cf6', 'Out for Delivery': '#06b6d4', Shipped: '#6366f1', Delivered: '#10b981', Cancelled: '#ef4444' };
    new Chart(statusCtx, {
      type: 'doughnut',
      data: {
        labels: Object.keys(statusMap),
        datasets: [{ data: Object.values(statusMap), backgroundColor: Object.keys(statusMap).map(s => statusColors[s] || '#64748b'), borderWidth: 0 }]
      },
      options: { responsive: true, cutout: '65%', plugins: { legend: { position: 'right', labels: { color: '#94a3b8', padding: 12 } } } }
    });
  }

  // ── Top Products by Category bar ─────────────────────────────────────────
  const catCtx = document.getElementById('chart-category-breakdown');
  if (catCtx) {
    const catMap = metrics.categoryCounts || {};
    const catLabels = GUL_CATEGORIES.filter(c => c.id !== 'all').map(c => c.name.split(' ')[0]);
    const catData = GUL_CATEGORIES.filter(c => c.id !== 'all').map(c => catMap[c.id] || 0);
    new Chart(catCtx, {
      type: 'bar',
      data: {
        labels: catLabels,
        datasets: [{ label: 'Products', data: catData, backgroundColor: 'rgba(200,16,46,0.75)', borderRadius: 6 }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } },
          y: { grid: { color: '#1e293b' }, ticks: { color: '#94a3b8', stepSize: 2 } }
        }
      }
    });
  }

  // ── Monthly Revenue bar ─────────────────────────────────────────────────
  const monthCtx = document.getElementById('chart-monthly-revenue');
  if (monthCtx) {
    const months = [...Array(6)].map((_, i) => { const d = new Date(); d.setMonth(d.getMonth() - (5 - i)); return d; });
    const mLabels = months.map(d => d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }));
    const mRevenue = months.map(d => {
      return orders
        .filter(o => { const od = new Date(o.date); return od.getMonth() === d.getMonth() && od.getFullYear() === d.getFullYear() && o.status !== 'Cancelled'; })
        .reduce((s, o) => s + (o.total || 0), 0);
    });
    new Chart(monthCtx, {
      type: 'bar',
      data: {
        labels: mLabels,
        datasets: [{ label: 'Monthly Revenue (Rs.)', data: mRevenue, backgroundColor: 'rgba(245,158,11,0.75)', borderRadius: 6 }]
      },
      options: {
        responsive: true,
        plugins: { legend: { labels: { color: '#94a3b8' } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#94a3b8' } },
          y: { grid: { color: '#1e293b' }, ticks: { color: '#94a3b8', callback: v => `Rs.${Number(v).toLocaleString()}` } }
        }
      }
    });
  }
}

/* ============================================================
   2. Products Management (Full CRUD)
   ============================================================ */
let productFilters = { category: 'all', search: '', stockStatus: 'all' };

function initProductManagement() {
  renderAdminProductsTable();

  const searchInput = document.getElementById('admin-prod-search');
  if (searchInput) {
    searchInput.addEventListener('input', () => { productFilters.search = searchInput.value.trim(); renderAdminProductsTable(); });
  }

  const catSelect = document.getElementById('admin-prod-category-filter');
  if (catSelect) {
    catSelect.innerHTML = `<option value="all">All Categories (${dbService.getProducts().length} Items)</option>` +
      GUL_CATEGORIES.filter(c => c.id !== 'all').map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    catSelect.addEventListener('change', () => { productFilters.category = catSelect.value; renderAdminProductsTable(); });
  }

  document.getElementById('btn-open-add-product')?.addEventListener('click', () => openProductEditModal(null));

  document.getElementById('admin-product-form')?.addEventListener('submit', (e) => { e.preventDefault(); saveProductFromModal(); });
}

function renderAdminProductsTable() {
  const container = document.getElementById('admin-products-table-body');
  if (!container) return;

  let products = dbService.getProducts({ category: productFilters.category, search: productFilters.search });

  if (products.length === 0) {
    container.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:40px;color:#64748b;">No products match the selected criteria.</td></tr>`;
    return;
  }

  container.innerHTML = products.map((prod, index) => {
    const isLowStock = (prod.stock || 0) < 100;
    return `
      <tr data-prod-row="${prod.id}">
        <td><input type="checkbox" class="prod-bulk-check" data-prod-id="${prod.id}" style="accent-color:#c8102e;width:15px;height:15px;"></td>
        <td><span style="font-family:monospace;color:#94a3b8;font-size:0.8rem;">#${index + 1}</span></td>
        <td>
          <div class="table-prod-cell">
            <img class="table-prod-img" src="${prod.image}" alt="${prod.name}">
            <div class="table-prod-info">
              <h5>${prod.name}</h5>
              <span>${prod.sku} • ${prod.categoryName}</span>
            </div>
          </div>
        </td>
        <td><span style="font-size:0.8rem;background:#1e293b;padding:2px 8px;border-radius:4px;color:#cbd5e1;">${prod.unit}</span></td>
        <td><strong style="color:#ff4d6d;">Rs. ${prod.price.toLocaleString()}</strong></td>
        <td>
          <div style="display:flex;align-items:center;gap:8px;">
            <input type="number" value="${prod.stock || 0}"
              style="width:70px;background:#0f172a;border:1px solid #243047;color:#fff;border-radius:4px;padding:4px 8px;font-size:0.85rem;"
              onchange="window.updateStockInline('${prod.id}', this.value)">
            ${isLowStock ? `<span class="badge-status pending" style="font-size:0.7rem;">Low</span>` : ''}
          </div>
        </td>
        <td><span style="font-size:0.75rem;background:rgba(255,255,255,0.06);padding:3px 8px;border-radius:4px;">${prod.badge || 'Standard'}</span></td>
        <td>
          <button class="table-action-btn" title="Edit" onclick="window.openProductEditModal('${prod.id}')"><i class="fa-solid fa-pen-to-square"></i></button>
          <button class="table-action-btn delete" title="Delete" onclick="window.confirmDeleteProduct('${prod.id}', '${prod.name.replace(/'/g, "\\'")}')"><i class="fa-solid fa-trash-can"></i></button>
        </td>
      </tr>
    `;
  }).join('');
}

window.updateStockInline = function(prodId, newStock) {
  const stockNum = parseInt(newStock, 10);
  if (isNaN(stockNum) || stockNum < 0) return;
  dbService.saveProduct({ id: prodId, stock: stockNum });
  adminNotify(`Stock updated to ${stockNum} units`, 'success');
};

window.openProductEditModal = function(prodId) {
  const modal = document.getElementById('admin-product-modal');
  const title = document.getElementById('admin-prod-modal-title');
  const form = document.getElementById('admin-product-form');
  if (!modal || !form) return;
  form.reset();

  const catSelect = document.getElementById('form-prod-category');
  if (catSelect) {
    catSelect.innerHTML = GUL_CATEGORIES.filter(c => c.id !== 'all').map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  }

  if (prodId) {
    const prod = dbService.getProductById(prodId);
    if (!prod) return;
    if (title) title.innerText = 'Edit Product: ' + prod.name;
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
    setVal('form-prod-id', prod.id);
    setVal('form-prod-name', prod.name);
    setVal('form-prod-category', prod.category);
    setVal('form-prod-price', prod.price);
    setVal('form-prod-orig-price', prod.originalPrice);
    setVal('form-prod-unit', prod.unit);
    setVal('form-prod-stock', prod.stock);
    setVal('form-prod-badge', prod.badge);
    setVal('form-prod-image', prod.image);
    setVal('form-prod-desc', prod.description);
    setVal('form-prod-ingredients', prod.ingredients);
  } else {
    if (title) title.innerText = 'Add New Product to Catalog';
    document.getElementById('form-prod-id').value = '';
    document.getElementById('form-prod-image').value = 'assets/images/gul_sauces_lineup.png';
    document.getElementById('form-prod-stock').value = '100';
  }

  modal.classList.add('active');
};

function saveProductFromModal() {
  const getVal = (id) => document.getElementById(id)?.value;
  const id = getVal('form-prod-id');
  const name = getVal('form-prod-name')?.trim();
  const category = getVal('form-prod-category');
  const price = parseFloat(getVal('form-prod-price'));
  const unit = getVal('form-prod-unit')?.trim();
  const stock = parseInt(getVal('form-prod-stock'), 10) || 0;

  if (!name || !category || isNaN(price) || !unit) {
    adminNotify('Please fill in all required fields', 'error');
    return;
  }

  const catObj = GUL_CATEGORIES.find(c => c.id === category);
  const productData = {
    name,
    category,
    categoryName: catObj ? catObj.name : category,
    price,
    originalPrice: parseFloat(getVal('form-prod-orig-price')) || null,
    unit,
    stock,
    badge: getVal('form-prod-badge')?.trim(),
    image: getVal('form-prod-image')?.trim() || 'assets/images/gul_sauces_lineup.png',
    description: getVal('form-prod-desc')?.trim(),
    ingredients: getVal('form-prod-ingredients')?.trim(),
  };
  if (id) productData.id = id;

  dbService.saveProduct(productData);
  adminNotify(id ? 'Product updated successfully!' : 'New product added to catalog!', 'success');
  logActivity(id ? 'Product updated' : 'Product added', productData.name);
  document.getElementById('admin-product-modal')?.classList.remove('active');
  renderAdminProductsTable();
}

window.confirmDeleteProduct = function(prodId, prodName) {
  if (confirm(`Delete "${prodName}" from the catalog?\n\nThis cannot be undone.`)) {
    dbService.deleteProduct(prodId);
    adminNotify('Product removed from catalog.', 'info');
    renderAdminProductsTable();
  }
};

/* ============================================================
   3. Order Management System
   ============================================================ */
function initOrderManagement() {
  renderAdminOrdersTable();

  const statusFilter = document.getElementById('admin-order-status-filter');
  if (statusFilter) statusFilter.addEventListener('change', () => renderAdminOrdersTable(statusFilter.value));

  const searchInput = document.getElementById('admin-order-search');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const filter = document.getElementById('admin-order-status-filter')?.value || 'all';
      renderAdminOrdersTable(filter, searchInput.value.trim());
    });
  }

  const exportCsvBtn = document.getElementById('btn-export-orders-csv');
  if (exportCsvBtn) exportCsvBtn.addEventListener('click', exportOrdersCSV);

  dbService.subscribe('orders_changed', () => {
    const filter = document.getElementById('admin-order-status-filter')?.value || 'all';
    renderAdminOrdersTable(filter);
  });
}

function renderAdminOrdersTable(filter = 'all', searchQuery = '') {
  const container = document.getElementById('admin-orders-table-body');
  if (!container) return;

  let orders = dbService.getOrders();
  if (filter !== 'all') orders = orders.filter(o => o.status.toLowerCase() === filter.toLowerCase());
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    orders = orders.filter(o =>
      o.id.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      (o.phone && o.phone.includes(q)) ||
      (o.city && o.city.toLowerCase().includes(q))
    );
  }

  if (orders.length === 0) {
    container.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:40px;color:#64748b;">No orders found.</td></tr>`;
    return;
  }

  container.innerHTML = orders.map(order => `
    <tr>
      <td><input type="checkbox" class="order-bulk-check" data-order-id="${order.id}" style="accent-color:#c8102e;width:15px;height:15px;"></td>
      <td><strong style="color:#ff4d6d;font-family:monospace;font-size:0.85rem;">${order.id}</strong></td>
      <td><span style="font-size:0.8rem;color:#94a3b8;">${new Date(order.date).toLocaleDateString('en-GB')}</span></td>
      <td>
        <div style="font-weight:700;color:#fff;">${order.customerName}</div>
        <div style="font-size:0.75rem;color:#64748b;">${order.phone} • ${order.city}</div>
      </td>
      <td>${order.items.length} items</td>
      <td><strong style="color:#10b981;">Rs. ${order.total.toLocaleString()}</strong></td>
      <td><span style="font-size:0.8rem;color:#cbd5e1;">${order.paymentMethod}</span></td>
      <td>
        <select class="admin-input" style="padding:4px 8px;font-size:0.8rem;" onchange="window.updateOrderStatusSelect('${order.id}', this.value)">
          ${['Pending','Confirmed','Processing','Out for Delivery','Shipped','Delivered','Cancelled'].map(s => `<option value="${s}" ${order.status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </td>
      <td>
        <button class="table-action-btn" title="View" onclick="window.viewOrderModal('${order.id}')"><i class="fa-regular fa-eye"></i></button>
        <button class="table-action-btn" title="Print" onclick="window.printInvoice('${order.id}')"><i class="fa-solid fa-print"></i></button>
        <button class="table-action-btn delete" title="Delete" onclick="window.deleteOrder('${order.id}')"><i class="fa-solid fa-trash-can"></i></button>
      </td>
    </tr>
  `).join('');
}

window.updateOrderStatusSelect = function(orderId, newStatus) {
  dbService.updateOrderStatus(orderId, newStatus);
  adminNotify(`Order ${orderId} → ${newStatus}`, 'success');
  logActivity('Order status changed', `${orderId} → ${newStatus}`);
  renderRecentOrdersOverview();
};

window.deleteOrder = function(orderId) {
  if (confirm(`Archive/delete order ${orderId}? This action cannot be undone.`)) {
    dbService.deleteOrder(orderId);
    adminNotify(`Order ${orderId} deleted.`, 'info');
  }
};

window.viewOrderModal = function(orderId) {
  const order = dbService.getOrderById(orderId);
  if (!order) return;
  const modal = document.getElementById('admin-order-modal');
  const content = document.getElementById('admin-order-modal-content');
  if (!modal || !content) return;

  content.innerHTML = `
    <div style="padding:10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #243047;padding-bottom:14px;margin-bottom:16px;flex-wrap:wrap;gap:10px;">
        <div>
          <span style="color:#94a3b8;font-size:0.8rem;">Order Details</span>
          <h3 style="color:#fff;font-size:1.4rem;font-family:monospace;">${order.id}</h3>
        </div>
        <span class="badge-status ${getStatusClass(order.status)}" style="font-size:0.85rem;padding:6px 14px;">${order.status}</span>
      </div>
      <div class="order-info-grid">
        <div style="background:#0f172a;padding:14px;border-radius:8px;">
          <h5 style="color:#f59e0b;margin-bottom:8px;">Customer Information</h5>
          <div><strong>Name:</strong> ${order.customerName}</div>
          <div><strong>Phone:</strong> ${order.phone}</div>
          <div><strong>Email:</strong> ${order.email || 'N/A'}</div>
          <div><strong>City:</strong> ${order.city}</div>
          <div><strong>Address:</strong> ${order.address}</div>
        </div>
        <div style="background:#0f172a;padding:14px;border-radius:8px;">
          <h5 style="color:#f59e0b;margin-bottom:8px;">Billing & Payment</h5>
          <div><strong>Method:</strong> ${order.paymentMethod}</div>
          <div><strong>Status:</strong> ${order.paymentStatus || 'Verified'}</div>
          <div><strong>Coupon:</strong> ${order.couponCode || 'None'}</div>
          <div><strong>Notes:</strong> ${order.notes || 'None'}</div>
        </div>
      </div>
      <h5 style="color:#fff;margin-bottom:8px;">Ordered Items (${order.items.length})</h5>
      <table class="admin-table" style="margin-bottom:20px;">
        <thead><tr><th>Item</th><th>Pack</th><th>Price</th><th>Qty</th><th>Subtotal</th></tr></thead>
        <tbody>
          ${order.items.map(item => `
            <tr>
              <td>${item.name}</td>
              <td>${item.unit}</td>
              <td>Rs. ${item.price.toLocaleString()}</td>
              <td>${item.quantity}</td>
              <td><strong>Rs. ${(item.price * item.quantity).toLocaleString()}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div style="text-align:right;border-top:1px dashed #243047;padding-top:14px;font-size:0.95rem;">
        <div>Subtotal: Rs. ${order.subtotal.toLocaleString()}</div>
        <div>Shipping: Rs. ${order.shippingFee.toLocaleString()}</div>
        ${order.discount ? `<div style="color:#10b981;">Discount: -Rs. ${order.discount.toLocaleString()}</div>` : ''}
        <div style="font-size:1.3rem;font-weight:800;color:#10b981;margin-top:6px;">Grand Total: Rs. ${order.total.toLocaleString()}</div>
      </div>
      <div style="margin-top:20px;display:flex;gap:12px;flex-wrap:wrap;">
        <button class="btn-admin-primary" onclick="window.printInvoice('${order.id}')"><i class="fa-solid fa-print"></i> Print Invoice</button>
        <button class="btn-admin-secondary" onclick="document.getElementById('admin-order-modal').classList.remove('active')"><i class="fa-solid fa-xmark"></i> Close</button>
      </div>
    </div>
  `;

  modal.classList.add('active');
};

function exportOrdersCSV() {
  const orders = dbService.getOrders();
  if (orders.length === 0) { adminNotify('No orders to export.', 'warning'); return; }

  const headers = ['Order ID', 'Date', 'Customer', 'Phone', 'Email', 'City', 'Address', 'Items', 'Subtotal', 'Shipping', 'Discount', 'Total', 'Payment', 'Status', 'Coupon', 'Notes'];
  const rows = orders.map(o => [
    o.id,
    new Date(o.date).toLocaleString('en-GB'),
    `"${o.customerName}"`,
    o.phone,
    o.email || '',
    o.city,
    `"${o.address}"`,
    `"${o.items.map(i => `${i.quantity}x ${i.name}`).join('; ')}"`,
    o.subtotal,
    o.shippingFee,
    o.discount || 0,
    o.total,
    o.paymentMethod,
    o.status,
    o.couponCode || '',
    `"${o.notes || ''}"`
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gul-foods-orders-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  adminNotify('Orders exported to CSV successfully!', 'success');
}

/* ============================================================
   4. B2B Wholesale Leads
   ============================================================ */
function initB2BLeadsManagement() {
  renderAdminInquiries();
  dbService.subscribe('inquiries_changed', () => renderAdminInquiries());
}

function renderAdminInquiries() {
  const container = document.getElementById('admin-inquiries-table-body');
  if (!container) return;
  const leads = dbService.getInquiries();
  if (leads.length === 0) {
    container.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:40px;color:#64748b;">No wholesale leads yet.</td></tr>`;
    return;
  }
  container.innerHTML = leads.map(lead => `
    <tr>
      <td><strong style="color:#f59e0b;font-family:monospace;">${lead.id}</strong></td>
      <td>
        <div style="font-weight:700;color:#fff;">${lead.companyName}</div>
        <div style="font-size:0.75rem;color:#94a3b8;">${lead.contactPerson}</div>
      </td>
      <td>
        <div style="color:#fff;">${lead.phone}</div>
        <div style="font-size:0.75rem;color:#64748b;">${lead.city || 'Pakistan'}</div>
      </td>
      <td><span style="font-size:0.8rem;background:#1e293b;padding:2px 8px;border-radius:4px;color:#cbd5e1;">${lead.type}</span></td>
      <td><div style="max-width:220px;font-size:0.82rem;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${lead.message}">${lead.message}</div></td>
      <td>
        <select class="admin-input" style="padding:4px 8px;font-size:0.8rem;" onchange="window.updateInquiryLeadStatus('${lead.id}', this.value)">
          ${['New Lead','Contacted','Quoted','Closed'].map(s => `<option value="${s}" ${lead.status === s ? 'selected' : ''}>${s === 'Closed' ? 'Closed / Won' : s}</option>`).join('')}
        </select>
      </td>
      <td>
        <a href="https://wa.me/${lead.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello ${lead.contactPerson}, this is Gul Foods Wholesale Dept regarding inquiry ${lead.id}.`)}"
           target="_blank" class="table-action-btn" style="background:#25d366;color:#fff;border-color:#25d366;" title="WhatsApp">
          <i class="fa-brands fa-whatsapp"></i>
        </a>
        <button class="table-action-btn delete" title="Delete lead" onclick="window.deleteLead('${lead.id}')"><i class="fa-solid fa-trash-can"></i></button>
      </td>
    </tr>
  `).join('');
}

window.updateInquiryLeadStatus = function(id, newStatus) {
  dbService.updateInquiryStatus(id, newStatus);
  adminNotify(`Lead ${id} marked as ${newStatus}`, 'success');
};

window.deleteLead = function(id) {
  if (confirm(`Delete lead ${id}? This cannot be undone.`)) {
    dbService.deleteInquiry(id);
    adminNotify(`Lead ${id} deleted.`, 'info');
  }
};

/* ============================================================
   5. Coupons & Promo Codes
   ============================================================ */
function initCouponManagement() {
  renderAdminCoupons();
  const form = document.getElementById('admin-coupon-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = document.getElementById('coup-code').value.trim().toUpperCase();
      const pct = parseFloat(document.getElementById('coup-pct').value) || 0;
      const min = parseFloat(document.getElementById('coup-min').value) || 0;
      const desc = document.getElementById('coup-desc').value.trim();
      if (!code) return;
      dbService.saveCoupon({ code, discountPercent: pct, minSpend: min, description: desc });
      adminNotify(`Coupon ${code} created!`, 'success');
      logActivity('Coupon created', `${code} — ${pct}% off`);
      form.reset();
      renderAdminCoupons();
    });
  }
  dbService.subscribe('coupons_changed', () => renderAdminCoupons());
}

function renderAdminCoupons() {
  const container = document.getElementById('admin-coupons-table-body');
  if (!container) return;
  const coupons = dbService.getCoupons();
  container.innerHTML = coupons.map(c => `
    <tr>
      <td><strong style="color:#ff4d6d;font-family:monospace;font-size:1rem;">${c.code}</strong></td>
      <td><strong>${c.discountPercent ? `${c.discountPercent}% OFF` : (c.freeShipping ? 'FREE Shipping' : 'Special')}</strong></td>
      <td>Rs. ${(c.minSpend || 0).toLocaleString()}</td>
      <td><span style="font-size:0.85rem;color:#94a3b8;">${c.description}</span></td>
      <td>
        <button class="table-action-btn delete" onclick="window.deleteCouponCode('${c.code}')"><i class="fa-solid fa-trash-can"></i></button>
      </td>
    </tr>
  `).join('');
}

window.deleteCouponCode = function(code) {
  if (confirm(`Delete coupon "${code}"?`)) {
    dbService.deleteCoupon(code);
    adminNotify(`Coupon ${code} removed.`, 'info');
    renderAdminCoupons();
  }
};

/* ============================================================
   6. Firebase Hub
   ============================================================ */
function initFirebaseHub() {
  const config = getActiveFirebaseConfig();

  const fields = {
    'fb-api-key': config.apiKey || '',
    'fb-auth-domain': config.authDomain || '',
    'fb-project-id': config.projectId || '',
    'fb-storage-bucket': config.storageBucket || '',
    'fb-messaging-sender-id': config.messagingSenderId || '',  // Fixed: now has UI field
    'fb-app-id': config.appId || '',
  };
  Object.entries(fields).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
  });

  document.getElementById('btn-save-firebase-config')?.addEventListener('click', () => {
    const getVal = (id) => document.getElementById(id)?.value.trim() || '';
    const newConfig = {
      apiKey: getVal('fb-api-key'),
      authDomain: getVal('fb-auth-domain'),
      projectId: getVal('fb-project-id'),
      storageBucket: getVal('fb-storage-bucket'),
      messagingSenderId: getVal('fb-messaging-sender-id'),  // Fixed: reads from UI
      appId: getVal('fb-app-id'),
    };
    saveFirebaseConfig(newConfig);
    adminNotify('Firebase configuration saved! Reloading...', 'success');
    setTimeout(() => location.reload(), 1200);
  });

  const seedBtn = document.getElementById('btn-seed-firestore');
  if (seedBtn) {
    seedBtn.addEventListener('click', async () => {
      try {
        seedBtn.disabled = true;
        seedBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Pushing 60 Products to Firestore...';
        await dbService.seedAllDataToFirestore();
        adminNotify('All 60 Products & Collections pushed to Firestore!', 'success');
      } catch (err) {
        adminNotify(err.message, 'error');
      } finally {
        seedBtn.disabled = false;
        seedBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Sync All 60 Products to Firestore';
      }
    });
  }

  document.getElementById('btn-export-backup')?.addEventListener('click', () => {
    const json = dbService.exportAllDataJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `gul-foods-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    adminNotify('Database exported successfully!', 'success');
  });

  document.getElementById('input-import-backup')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const res = dbService.importDataJSON(event.target.result);
      if (res.success) {
        adminNotify('Database imported! Refreshing...', 'success');
        setTimeout(() => location.reload(), 800);
      } else {
        adminNotify('Import failed: ' + res.error, 'error');
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-reset-db')?.addEventListener('click', () => {
    if (confirm('Restore the original 60 products catalog and default settings?')) {
      dbService.resetToDefaults();
      adminNotify('Database reset to factory defaults.', 'success');
      setTimeout(() => location.reload(), 600);
    }
  });
}

/* ============================================================
   7. Store Settings — FULL COMPLETE SYSTEM
   Every setting the admin needs to control the whole site
   ============================================================ */
function initStoreSettings() {
  const form = document.getElementById('admin-settings-form');
  if (!form) return;

  // Load saved settings merged over defaults
  const saved = (() => {
    try { return JSON.parse(localStorage.getItem('gul_foods_settings_v1') || '{}'); } catch (e) { return {}; }
  })();
  const s = { ...GUL_STORE_INFO, ...saved };

  const setVal  = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
  const setChk  = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };

  // ── 1. Store Identity ──────────────────────────────────────
  setVal('set-store-name',     s.name);
  setVal('set-store-tagline',  s.tagline);
  setVal('set-store-phone',    s.phone);
  setVal('set-store-wa',       s.whatsapp);
  setVal('set-store-email',    s.email);
  setVal('set-store-sales-email', s.salesEmail || '');
  setVal('set-store-address',  s.address);
  setVal('set-store-ntn',      s.ntn || '');
  setVal('set-store-strn',     s.strn || '');

  // ── 2. Hero Section ────────────────────────────────────────
  setVal('set-hero-title',     s.heroTitle  || 'Taste of Pure Tradition');
  setVal('set-hero-subtitle',  s.heroSubtitle || 'From our iconic Real Chicken Soup Stock and rich sun-ripened Tomato Ketchup to aromatic Dum Biryani Masalas and pure ground spices.');
  setVal('set-hero-bg-url',    s.heroBgUrl  || 'assets/images/hero_culinary_feast.jpg');
  setVal('set-hero-badge',     s.heroBadge  || "Pakistan's Most Trusted Pure Food Brand");
  setVal('set-hero-cta-text',  s.heroCtaText || 'Shop All 60 Products');
  setVal('set-hero-cta2-text', s.heroCtaText2 || 'Wholesale & B2B Inquiry');

  // ── 3. Announcement / Promo Banner ────────────────────────
  setVal('set-promo-text',     s.promoText  || '100% Halal Certified Pure Spices & Condiments | Free Delivery on Orders Over Rs. 2,500');
  setVal('set-promo-code',     s.promoCode  || 'GUL10');
  setVal('set-promo-code-label', s.promoCodeLabel || 'Use coupon code for flat 10% OFF!');
  setChk('set-promo-visible',  s.promoVisible !== false);

  // ── 4. Shipping & Pricing ─────────────────────────────────
  setVal('set-free-ship',      s.freeShippingThreshold || 2500);
  setVal('set-ship-fee',       s.standardShippingFee || 200);
  setVal('set-min-order',      s.minimumOrderAmount || 0);
  setVal('set-low-stock',      s.lowStockThreshold || 100);

  // ── 5. Payment Methods ─────────────────────────────────────
  setChk('set-pay-cod',        s.paymentCOD !== false);
  setChk('set-pay-jazz',       s.paymentJazzCash !== false);
  setChk('set-pay-card',       s.paymentCard !== false);
  setVal('set-jazzcash-num',   s.jazzcashNumber || '');
  setVal('set-easypaisa-num',  s.easypaisaNumber || '');

  // ── 6. Social Media ────────────────────────────────────────
  setVal('set-fb-url',         s.facebookUrl  || '');
  setVal('set-insta-url',      s.instagramUrl || '');
  setVal('set-yt-url',         s.youtubeUrl   || '');
  setVal('set-wa-url',         s.whatsappUrl  || 'https://wa.me/923001234567');

  // ── 7. Stats (Hero display numbers) ───────────────────────
  setVal('set-stat-years',     s.statYears    || '34+');
  setVal('set-stat-products',  s.statProducts || '60');
  setVal('set-stat-kitchens',  s.statKitchens || '500k+');
  setVal('set-stat-halal',     s.statHalal    || '100%');

  // ── 8. Footer ─────────────────────────────────────────────
  setVal('set-footer-copy',    s.footerCopyright || '© 1990 - 2026 Gul Foods (Pvt) Limited. All Rights Reserved.');
  setVal('set-footer-tagline', s.footerTagline   || 'Pakistan\'s premier FMCG food brand producing pure spices, real chicken soup stock, authentic Chinese sauces, premium mayonnaise, and traditional pickles.');

  // ── Preview hero bg image ──────────────────────────────────
  const bgInput   = document.getElementById('set-hero-bg-url');
  const bgPreview = document.getElementById('hero-bg-preview');
  if (bgInput && bgPreview) {
    const updatePreview = () => {
      bgPreview.style.backgroundImage = `url('${bgInput.value}')`;
    };
    bgInput.addEventListener('input', updatePreview);
    updatePreview();
  }

  // ── Save ──────────────────────────────────────────────────
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const gv  = (id) => document.getElementById(id)?.value.trim() || '';
    const gc  = (id) => document.getElementById(id)?.checked ?? false;

    const updated = {
      // Identity
      name:                   gv('set-store-name'),
      tagline:                gv('set-store-tagline'),
      phone:                  gv('set-store-phone'),
      whatsapp:               gv('set-store-wa'),
      email:                  gv('set-store-email'),
      salesEmail:             gv('set-store-sales-email'),
      address:                gv('set-store-address'),
      ntn:                    gv('set-store-ntn'),
      strn:                   gv('set-store-strn'),
      // Hero
      heroTitle:              gv('set-hero-title'),
      heroSubtitle:           gv('set-hero-subtitle'),
      heroBgUrl:              gv('set-hero-bg-url'),
      heroBadge:              gv('set-hero-badge'),
      heroCtaText:            gv('set-hero-cta-text'),
      heroCtaText2:           gv('set-hero-cta2-text'),
      // Promo
      promoText:              gv('set-promo-text'),
      promoCode:              gv('set-promo-code'),
      promoCodeLabel:         gv('set-promo-code-label'),
      promoVisible:           gc('set-promo-visible'),
      // Shipping
      freeShippingThreshold:  parseInt(gv('set-free-ship'))  || 2500,
      standardShippingFee:    parseInt(gv('set-ship-fee'))   || 200,
      minimumOrderAmount:     parseInt(gv('set-min-order'))  || 0,
      lowStockThreshold:      parseInt(gv('set-low-stock'))  || 100,
      // Payments
      paymentCOD:             gc('set-pay-cod'),
      paymentJazzCash:        gc('set-pay-jazz'),
      paymentCard:            gc('set-pay-card'),
      jazzcashNumber:         gv('set-jazzcash-num'),
      easypaisaNumber:        gv('set-easypaisa-num'),
      // Social
      facebookUrl:            gv('set-fb-url'),
      instagramUrl:           gv('set-insta-url'),
      youtubeUrl:             gv('set-yt-url'),
      whatsappUrl:            gv('set-wa-url'),
      // Stats
      statYears:              gv('set-stat-years'),
      statProducts:           gv('set-stat-products'),
      statKitchens:           gv('set-stat-kitchens'),
      statHalal:              gv('set-stat-halal'),
      // Footer
      footerCopyright:        gv('set-footer-copy'),
      footerTagline:          gv('set-footer-tagline'),
      // keep coupons & cities from base
      coupons:                s.coupons || GUL_STORE_INFO.coupons,
      cities:                 s.cities  || GUL_STORE_INFO.cities,
    };

    localStorage.setItem('gul_foods_settings_v1', JSON.stringify(updated));

    // Apply live changes immediately to the storefront without reload
    applySettingsToPage(updated);
    logActivity('Store settings saved', 'All sections updated');
    adminNotify('Store settings saved & applied successfully!', 'success');
  });

  // Reset button
  document.getElementById('btn-reset-settings')?.addEventListener('click', () => {
    if (confirm('Reset all store settings to default values?')) {
      localStorage.removeItem('gul_foods_settings_v1');
      adminNotify('Settings reset to defaults. Reloading...', 'info');
      setTimeout(() => location.reload(), 800);
    }
  });
}

/**
 * Applies saved settings live to the storefront page elements
 * (Works when storefront is open in same tab; on separate tab it reads on load)
 */
function applySettingsToPage(s) {
  // If we're on the admin page, store for storefront to pick up on next load
  // We also broadcast via localStorage event for same-origin cross-tab sync
  localStorage.setItem('gul_foods_settings_v1', JSON.stringify(s));
  // Dispatch storage event manually for same-tab listeners
  window.dispatchEvent(new StorageEvent('storage', {
    key: 'gul_foods_settings_v1',
    newValue: JSON.stringify(s)
  }));
}

/* ============================================================
   8. Customer Management
   ============================================================ */
function initCustomerManagement() {
  renderCustomersTable();
  dbService.subscribe('customers_changed', () => renderCustomersTable());
}

function renderCustomersTable() {
  const container = document.getElementById('admin-customers-table-body');
  if (!container) return;

  const customers = dbService.getCustomers ? dbService.getCustomers() : [];

  if (customers.length === 0) {
    // Build customers from orders if no explicit customer records
    const orders = dbService.getOrders();
    const customerMap = {};
    orders.forEach(o => {
      const key = o.phone;
      if (!customerMap[key]) {
        customerMap[key] = { name: o.customerName, phone: o.phone, email: o.email || '', city: o.city, orderCount: 0, totalSpent: 0, lastOrder: o.date };
      }
      customerMap[key].orderCount++;
      customerMap[key].totalSpent += o.total || 0;
      if (new Date(o.date) > new Date(customerMap[key].lastOrder)) customerMap[key].lastOrder = o.date;
    });

    const derivedCustomers = Object.values(customerMap);
    if (derivedCustomers.length === 0) {
      container.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:40px;color:#64748b;">No customers yet. Customer data is auto-derived from orders.</td></tr>`;
      return;
    }

    container.innerHTML = derivedCustomers.map((c, i) => `
      <tr>
        <td><span style="font-family:monospace;color:#94a3b8;">#${i + 1}</span></td>
        <td>
          <div style="font-weight:700;color:#fff;">${c.name}</div>
          <div style="font-size:0.75rem;color:#64748b;">${c.email || 'N/A'}</div>
        </td>
        <td><span style="color:#fff;">${c.phone}</span></td>
        <td><span style="color:#94a3b8;">${c.city}</span></td>
        <td><strong style="color:#10b981;">${c.orderCount} orders • Rs. ${c.totalSpent.toLocaleString()}</strong></td>
        <td><span style="font-size:0.8rem;color:#64748b;">${new Date(c.lastOrder).toLocaleDateString('en-GB')}</span></td>
      </tr>
    `).join('');
    return;
  }

  container.innerHTML = customers.map((c, i) => `
    <tr>
      <td><span style="font-family:monospace;color:#94a3b8;">#${i + 1}</span></td>
      <td>
        <div style="font-weight:700;color:#fff;">${c.name}</div>
        <div style="font-size:0.75rem;color:#64748b;">${c.email || 'N/A'}</div>
      </td>
      <td>${c.phone}</td>
      <td>${c.city || '-'}</td>
      <td><strong style="color:#10b981;">Rs. ${(c.totalSpent || 0).toLocaleString()}</strong></td>
      <td><span style="font-size:0.8rem;color:#64748b;">${c.lastOrder ? new Date(c.lastOrder).toLocaleDateString('en-GB') : '-'}</span></td>
    </tr>
  `).join('');
}

/* ============================================================
   9. Newsletter Management
   ============================================================ */
function initNewsletterManagement() {
  renderNewsletterTable();

  document.getElementById('btn-refresh-newsletter')?.addEventListener('click', async () => {
    adminNotify('Syncing from Firestore...', 'info');
    await dbService.pullCloudData();
    renderNewsletterTable();
    adminNotify('Newsletter subscribers refreshed!', 'success');
  });

  document.getElementById('newsletter-search')?.addEventListener('input', (e) => {
    renderNewsletterTable(e.target.value.trim().toLowerCase());
  });

  document.getElementById('btn-export-newsletter-csv')?.addEventListener('click', () => {
    const subs = dbService.getNewsletterSubscribers();
    if (!subs.length) { adminNotify('No subscribers to export.', 'warning'); return; }
    const csv = 'Email\n' + subs.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gul-newsletter-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    adminNotify(`Exported ${subs.length} subscribers.`, 'success');
  });
}

function renderNewsletterTable(searchQuery = '') {
  const container = document.getElementById('admin-newsletter-table-body');
  const countRow  = document.getElementById('newsletter-count-row');
  const badge     = document.getElementById('nav-badge-newsletter');
  if (!container) return;

  let subs = dbService.getNewsletterSubscribers();
  if (badge) badge.textContent = subs.length;
  if (countRow) countRow.textContent = `Total: ${subs.length} subscriber${subs.length !== 1 ? 's' : ''}`;

  if (searchQuery) subs = subs.filter(e => e.toLowerCase().includes(searchQuery));

  if (!subs.length) {
    container.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:40px;color:#64748b;">No subscribers yet${searchQuery ? ' matching your search' : ''}.</td></tr>`;
    return;
  }

  container.innerHTML = subs.map((email, i) => `
    <tr>
      <td><span style="font-family:monospace;color:#94a3b8;">${i + 1}</span></td>
      <td><strong style="color:#fff;">${email}</strong></td>
      <td><span style="font-size:0.78rem;background:rgba(99,102,241,0.15);color:#818cf8;padding:3px 10px;border-radius:9999px;">Storefront</span></td>
      <td>
        <button class="table-action-btn delete" title="Remove" onclick="window.removeNewsletterSub('${email}')">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>
    </tr>
  `).join('');
}

window.removeNewsletterSub = function(email) {
  if (!confirm(`Remove ${email} from newsletter list?`)) return;
  let subs = dbService.getNewsletterSubscribers().filter(e => e !== email);
  localStorage.setItem('gul_newsletter_subscribers', JSON.stringify(subs));
  renderNewsletterTable();
  adminNotify('Subscriber removed.', 'info');
};

/* ============================================================
   Helpers
   ============================================================ */
function getStatusClass(status) {
  switch ((status || '').toLowerCase()) {
    case 'delivered': return 'delivered';
    case 'shipped': case 'out for delivery': return 'shipped';
    case 'cancelled': return 'cancelled';
    default: return 'pending';
  }
}

/* ============================================================
   TOP PRODUCTS BY REVENUE
   ============================================================ */
function renderTopProducts() {
  const container = document.getElementById('top-products-list');
  if (!container) return;

  const orders = dbService.getOrders().filter(o => o.status !== 'Cancelled');
  const productRevMap = {};

  orders.forEach(order => {
    (order.items || []).forEach(item => {
      if (!productRevMap[item.id]) {
        productRevMap[item.id] = { name: item.name, revenue: 0, qty: 0 };
      }
      productRevMap[item.id].revenue += (item.price * item.quantity);
      productRevMap[item.id].qty += item.quantity;
    });
  });

  const topProducts = Object.entries(productRevMap)
    .sort(([,a],[,b]) => b.revenue - a.revenue)
    .slice(0, 5);

  if (topProducts.length === 0) {
    container.innerHTML = `<div style="text-align:center;padding:20px;color:#64748b;font-size:0.85rem;">No sales data yet.</div>`;
    return;
  }

  const maxRev = topProducts[0][1].revenue || 1;
  container.innerHTML = topProducts.map(([id, data], i) => `
    <div style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
        <span style="font-size:0.82rem;font-weight:700;color:#fff;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${data.name}">
          <span style="color:#f59e0b;margin-right:6px;">#${i+1}</span>${data.name}
        </span>
        <span style="font-size:0.82rem;font-weight:800;color:#10b981;">Rs. ${data.revenue.toLocaleString()}</span>
      </div>
      <div style="height:6px;background:rgba(255,255,255,0.08);border-radius:9999px;overflow:hidden;">
        <div style="height:100%;width:${Math.round((data.revenue/maxRev)*100)}%;background:linear-gradient(90deg,#c8102e,#ff6b35,#f59e0b);border-radius:9999px;transition:width 0.6s ease;"></div>
      </div>
      <div style="font-size:0.72rem;color:#64748b;margin-top:3px;">${data.qty} units sold</div>
    </div>
  `).join('');
}

/* ============================================================
   PENDING ORDERS QUICK-ACTION PANEL
   ============================================================ */
function renderPendingOrdersPanel() {
  const container = document.getElementById('pending-orders-panel');
  if (!container) return;

  const pending = dbService.getOrders().filter(o => o.status === 'Pending');
  const badge = document.getElementById('pending-panel-badge');
  if (badge) badge.textContent = pending.length;

  if (pending.length === 0) {
    container.innerHTML = `<div style="text-align:center;padding:20px;color:#64748b;font-size:0.85rem;"><i class="fa-solid fa-circle-check" style="color:#10b981;margin-right:6px;"></i>All orders processed!</div>`;
    return;
  }

  container.innerHTML = pending.slice(0, 5).map(order => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid #243047;gap:10px;">
      <div style="min-width:0;">
        <div style="font-weight:700;color:#ff4d6d;font-family:monospace;font-size:0.82rem;">${order.id}</div>
        <div style="font-size:0.76rem;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${order.customerName} • ${order.city}</div>
        <div style="font-size:0.76rem;color:#10b981;font-weight:700;">Rs. ${order.total.toLocaleString()}</div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="table-action-btn" title="Confirm" style="background:rgba(16,185,129,0.15);border-color:rgba(16,185,129,0.3);color:#10b981;"
          onclick="window.updateOrderStatusSelect('${order.id}','Confirmed');renderPendingOrdersPanel();">
          <i class="fa-solid fa-check"></i>
        </button>
        <button class="table-action-btn" title="View" onclick="window.viewOrderModal('${order.id}')">
          <i class="fa-regular fa-eye"></i>
        </button>
      </div>
    </div>
  `).join('');
}

window.renderPendingOrdersPanel = renderPendingOrdersPanel;
window.renderTopProducts = renderTopProducts;

/* ============================================================
   ACTIVITY LOG
   ============================================================ */
const ACTIVITY_LOG_KEY = 'gul_admin_activity_log';
const MAX_LOG_ENTRIES = 100;

function logActivity(action, detail = '') {
  const log = JSON.parse(localStorage.getItem(ACTIVITY_LOG_KEY) || '[]');
  log.unshift({
    id: Date.now(),
    action,
    detail,
    time: new Date().toISOString(),
    admin: 'Admin'
  });
  if (log.length > MAX_LOG_ENTRIES) log.splice(MAX_LOG_ENTRIES);
  localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(log));
  renderActivityLog();
}

function initActivityLog() {
  renderActivityLog();
  // Log page open
  logActivity('Admin panel opened', `Session started at ${new Date().toLocaleTimeString()}`);
}

function renderActivityLog() {
  const container = document.getElementById('activity-log-list');
  if (!container) return;

  const log = JSON.parse(localStorage.getItem(ACTIVITY_LOG_KEY) || '[]');
  if (log.length === 0) {
    container.innerHTML = `<div style="text-align:center;padding:30px;color:#64748b;font-size:0.85rem;">No activity recorded yet.</div>`;
    return;
  }

  const iconMap = {
    'Product': 'fa-boxes-stacked',
    'Order': 'fa-cart-flatbed',
    'Stock': 'fa-warehouse',
    'Coupon': 'fa-ticket',
    'Lead': 'fa-handshake',
    'Settings': 'fa-sliders',
    'Firebase': 'fa-fire',
    'Admin': 'fa-gauge-high',
    'Orders': 'fa-cart-flatbed',
  };
  const colorMap = {
    'Product': '#3b82f6', 'Order': '#10b981', 'Stock': '#f59e0b',
    'Coupon': '#8b5cf6', 'Lead': '#06b6d4', 'Settings': '#94a3b8',
    'Firebase': '#f59e0b', 'Admin': '#c8102e', 'Orders': '#10b981',
  };

  container.innerHTML = log.slice(0, 50).map(entry => {
    const key = Object.keys(iconMap).find(k => entry.action.includes(k)) || 'Admin';
    const icon = iconMap[key]; const color = colorMap[key] || '#94a3b8';
    const timeStr = new Date(entry.time).toLocaleString('en-GB', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' });
    return `
      <div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #1e293b;align-items:flex-start;">
        <div style="width:32px;height:32px;border-radius:8px;background:${color}22;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <i class="fa-solid ${icon}" style="color:${color};font-size:0.85rem;"></i>
        </div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:0.85rem;font-weight:700;color:#fff;">${entry.action}</div>
          ${entry.detail ? `<div style="font-size:0.76rem;color:#64748b;margin-top:1px;">${entry.detail}</div>` : ''}
        </div>
        <div style="font-size:0.72rem;color:#475569;white-space:nowrap;flex-shrink:0;">${timeStr}</div>
      </div>
    `;
  }).join('');
}

window.clearActivityLog = function() {
  if (confirm('Clear all activity log entries?')) {
    localStorage.removeItem(ACTIVITY_LOG_KEY);
    renderActivityLog();
    adminNotify('Activity log cleared.', 'info');
  }
};

/* ============================================================
   NOTIFICATIONS PANEL
   ============================================================ */
const NOTIF_KEY = 'gul_admin_notifications';

function initNotifications() {
  // Generate smart notifications from data
  generateSmartNotifications();
  renderNotifications();
  updateNotifBadge();

  // Refresh every 60 seconds
  setInterval(() => {
    generateSmartNotifications();
    renderNotifications();
    updateNotifBadge();
  }, 60000);
}

function generateSmartNotifications() {
  const existing = JSON.parse(localStorage.getItem(NOTIF_KEY) || '[]');
  const existingTypes = new Set(existing.map(n => n.type));
  const newNotifs = [];

  const orders = dbService.getOrders();
  const products = dbService.getProducts();
  const settings = (() => { try { return JSON.parse(localStorage.getItem('gul_foods_settings_v1') || '{}'); } catch(e) { return {}; } })();
  const lowThreshold = settings.lowStockThreshold || 100;

  // Pending orders notification
  const pendingCount = orders.filter(o => o.status === 'Pending').length;
  if (pendingCount > 0 && !existingTypes.has('pending_orders')) {
    newNotifs.push({
      id: 'pending_orders_' + Date.now(),
      type: 'pending_orders',
      title: `${pendingCount} Pending Order${pendingCount > 1 ? 's' : ''} Need Action`,
      message: 'Confirm and process pending customer orders.',
      icon: 'fa-cart-flatbed', color: '#f59e0b', read: false,
      time: new Date().toISOString(), action: 'orders'
    });
  }

  // Low stock notifications
  const lowStock = products.filter(p => (p.stock || 0) < lowThreshold && (p.stock || 0) > 0);
  if (lowStock.length > 0 && !existingTypes.has('low_stock')) {
    newNotifs.push({
      id: 'low_stock_' + Date.now(),
      type: 'low_stock',
      title: `${lowStock.length} Product${lowStock.length > 1 ? 's' : ''} Low on Stock`,
      message: `${lowStock.slice(0,2).map(p => p.name.split(' ').slice(0,3).join(' ')).join(', ')}${lowStock.length > 2 ? ` +${lowStock.length-2} more` : ''}.`,
      icon: 'fa-triangle-exclamation', color: '#ef4444', read: false,
      time: new Date().toISOString(), action: 'products'
    });
  }

  // Out of stock
  const outOfStock = products.filter(p => (p.stock || 0) === 0);
  if (outOfStock.length > 0 && !existingTypes.has('out_of_stock')) {
    newNotifs.push({
      id: 'out_of_stock_' + Date.now(),
      type: 'out_of_stock',
      title: `${outOfStock.length} Product${outOfStock.length > 1 ? 's' : ''} Out of Stock`,
      message: outOfStock.slice(0,2).map(p => p.name.split(' ').slice(0,3).join(' ')).join(', '),
      icon: 'fa-box-open', color: '#ef4444', read: false,
      time: new Date().toISOString(), action: 'products'
    });
  }

  // New B2B leads
  const newLeads = dbService.getInquiries().filter(i => i.status === 'New Lead');
  if (newLeads.length > 0 && !existingTypes.has('new_leads')) {
    newNotifs.push({
      id: 'new_leads_' + Date.now(),
      type: 'new_leads',
      title: `${newLeads.length} New Wholesale Lead${newLeads.length > 1 ? 's' : ''}`,
      message: `${newLeads[0].companyName} and ${newLeads.length - 1} others are waiting for contact.`,
      icon: 'fa-handshake', color: '#06b6d4', read: false,
      time: new Date().toISOString(), action: 'leads'
    });
  }

  if (newNotifs.length > 0) {
    const updated = [...newNotifs, ...existing].slice(0, 50);
    localStorage.setItem(NOTIF_KEY, JSON.stringify(updated));
  }
}

function renderNotifications() {
  const container = document.getElementById('notifications-list');
  if (!container) return;

  const notifs = JSON.parse(localStorage.getItem(NOTIF_KEY) || '[]');
  if (notifs.length === 0) {
    container.innerHTML = `
      <div style="text-align:center;padding:40px 20px;color:#64748b;">
        <i class="fa-solid fa-bell-slash" style="font-size:2.5rem;margin-bottom:12px;opacity:0.3;"></i>
        <div style="font-weight:700;margin-bottom:4px;">All caught up!</div>
        <div style="font-size:0.82rem;">No new notifications right now.</div>
      </div>`;
    return;
  }

  container.innerHTML = notifs.map(n => `
    <div class="notif-item ${n.read ? 'read' : ''}" data-id="${n.id}"
      style="display:flex;gap:14px;padding:14px 16px;border-bottom:1px solid #1e293b;cursor:pointer;transition:background 0.15s;${!n.read ? 'background:rgba(200,16,46,0.05);' : ''}"
      onclick="window.markNotifRead('${n.id}','${n.action || ''}')">
      <div style="width:38px;height:38px;border-radius:10px;background:${n.color}22;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
        <i class="fa-solid ${n.icon}" style="color:${n.color};font-size:1rem;"></i>
      </div>
      <div style="flex:1;min-width:0;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div style="font-size:0.88rem;font-weight:${n.read ? '600' : '800'};color:${n.read ? '#94a3b8' : '#fff'};">${n.title}</div>
          ${!n.read ? '<span style="width:8px;height:8px;border-radius:50%;background:#c8102e;flex-shrink:0;margin-top:4px;"></span>' : ''}
        </div>
        <div style="font-size:0.78rem;color:#64748b;margin-top:2px;line-height:1.4;">${n.message}</div>
        <div style="font-size:0.72rem;color:#334155;margin-top:4px;">
          ${new Date(n.time).toLocaleString('en-GB', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' })}
        </div>
      </div>
    </div>
  `).join('');
}

function updateNotifBadge() {
  const notifs = JSON.parse(localStorage.getItem(NOTIF_KEY) || '[]');
  const unread = notifs.filter(n => !n.read).length;
  const badge = document.getElementById('notif-badge');
  if (badge) {
    badge.textContent = unread;
    badge.style.display = unread > 0 ? 'flex' : 'none';
  }
  // Update topbar bell badge
  const topBadge = document.getElementById('topbar-notif-badge');
  if (topBadge) {
    topBadge.textContent = unread;
    topBadge.style.display = unread > 0 ? 'inline-flex' : 'none';
  }
}

window.markNotifRead = function(notifId, action) {
  const notifs = JSON.parse(localStorage.getItem(NOTIF_KEY) || '[]');
  const n = notifs.find(n => n.id === notifId);
  if (n) { n.read = true; localStorage.setItem(NOTIF_KEY, JSON.stringify(notifs)); }
  renderNotifications();
  updateNotifBadge();
  // Navigate to relevant tab
  if (action) {
    const tab = document.querySelector(`[data-tab="${action}"]`);
    if (tab) tab.click();
  }
};

window.markAllNotifsRead = function() {
  const notifs = JSON.parse(localStorage.getItem(NOTIF_KEY) || '[]');
  notifs.forEach(n => n.read = true);
  localStorage.setItem(NOTIF_KEY, JSON.stringify(notifs));
  renderNotifications();
  updateNotifBadge();
  adminNotify('All notifications marked as read.', 'info');
};

window.clearAllNotifs = function() {
  if (confirm('Clear all notifications?')) {
    localStorage.removeItem(NOTIF_KEY);
    renderNotifications();
    updateNotifBadge();
    adminNotify('Notifications cleared.', 'info');
  }
};

/* ============================================================
   BULK ACTIONS FOR ORDERS
   ============================================================ */
window.bulkUpdateOrderStatus = function(newStatus) {
  const checkboxes = document.querySelectorAll('.order-bulk-check:checked');
  if (checkboxes.length === 0) { adminNotify('Select at least one order first.', 'warning'); return; }
  if (!confirm(`Update ${checkboxes.length} orders to "${newStatus}"?`)) return;
  checkboxes.forEach(cb => {
    dbService.updateOrderStatus(cb.dataset.orderId, newStatus);
  });
  logActivity(`Bulk order update`, `${checkboxes.length} orders → ${newStatus}`);
  adminNotify(`${checkboxes.length} orders updated to "${newStatus}"!`, 'success');
};

window.bulkDeleteOrders = function() {
  const checkboxes = document.querySelectorAll('.order-bulk-check:checked');
  if (checkboxes.length === 0) { adminNotify('Select at least one order first.', 'warning'); return; }
  if (!confirm(`Delete ${checkboxes.length} selected orders? This cannot be undone.`)) return;
  checkboxes.forEach(cb => dbService.deleteOrder(cb.dataset.orderId));
  logActivity(`Bulk order delete`, `${checkboxes.length} orders removed`);
  adminNotify(`${checkboxes.length} orders deleted.`, 'info');
};

window.toggleSelectAllOrders = function(masterCb) {
  document.querySelectorAll('.order-bulk-check').forEach(cb => { cb.checked = masterCb.checked; });
};

/* ============================================================
   BULK ACTIONS FOR PRODUCTS
   ============================================================ */
window.bulkDeleteProducts = function() {
  const checkboxes = document.querySelectorAll('.prod-bulk-check:checked');
  if (checkboxes.length === 0) { adminNotify('Select at least one product first.', 'warning'); return; }
  if (!confirm(`Delete ${checkboxes.length} selected products? This cannot be undone.`)) return;
  checkboxes.forEach(cb => dbService.deleteProduct(cb.dataset.prodId));
  logActivity(`Bulk product delete`, `${checkboxes.length} products removed`);
  adminNotify(`${checkboxes.length} products deleted.`, 'info');
};

window.toggleSelectAllProducts = function(masterCb) {
  document.querySelectorAll('.prod-bulk-check').forEach(cb => { cb.checked = masterCb.checked; });
};

/* ============================================================
   SALES REPORTS SYSTEM
   ============================================================ */
let currentReportPeriod = 'today';
let reportChartInstance  = null;

function initSalesReports() {
  window.setReportPeriod = function(period, btn) {
    currentReportPeriod = period;
    document.querySelectorAll('.report-period-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    const customEl = document.getElementById('report-custom-range');
    if (customEl) customEl.style.display = period === 'custom' ? 'flex' : 'none';
    if (period !== 'custom') renderSalesReport();
  };

  window.applyCustomRange = function() {
    renderSalesReport();
  };

  window.exportReportCSV = function() {
    const orders = getFilteredReportOrders();
    if (!orders.length) { adminNotify('No orders to export.', 'warning'); return; }
    const headers = ['Order ID','Date','Customer','Phone','City','Items','Subtotal','Shipping','Discount','Total','Payment','Status'];
    const rows = orders.map(o => [
      o.id, new Date(o.date).toLocaleDateString('en-GB'),
      `"${o.customerName}"`, o.phone, o.city,
      `"${o.items.map(i=>`${i.quantity}x ${i.name}`).join('; ')}"`,
      o.subtotal, o.shippingFee, o.discount||0, o.total, o.paymentMethod, o.status
    ]);
    const csv = [headers.join(','), ...rows.map(r=>r.join(','))].join('\n');
    const blob = new Blob([csv], { type:'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `gul-sales-report-${currentReportPeriod}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click(); URL.revokeObjectURL(url);
    adminNotify('Sales report exported!', 'success');
  };

  window.printReport = function() {
    window.print();
  };

  renderSalesReport();
  dbService.subscribe('orders_changed', () => renderSalesReport());
}

function getDateRange(period) {
  const now   = new Date();
  const start = new Date();

  if (period === 'today') {
    start.setHours(0,0,0,0);
  } else if (period === 'week') {
    const day = now.getDay();
    start.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
    start.setHours(0,0,0,0);
  } else if (period === 'month') {
    start.setDate(1); start.setHours(0,0,0,0);
  } else if (period === 'year') {
    start.setMonth(0,1); start.setHours(0,0,0,0);
  } else if (period === 'custom') {
    const fromVal = document.getElementById('report-date-from')?.value;
    const toVal   = document.getElementById('report-date-to')?.value;
    return {
      start: fromVal ? new Date(fromVal + 'T00:00:00') : new Date(0),
      end:   toVal   ? new Date(toVal   + 'T23:59:59') : new Date()
    };
  } else {
    start.setTime(0);
  }
  return { start, end: now };
}

function getFilteredReportOrders() {
  const { start, end } = getDateRange(currentReportPeriod);
  return dbService.getOrders().filter(o => {
    const d = new Date(o.date);
    return d >= start && d <= end && o.status !== 'Cancelled';
  });
}

function renderSalesReport() {
  const pane = document.getElementById('tab-pane-reports');
  if (!pane || !pane.classList.contains('active')) return;

  const orders = getFilteredReportOrders();
  const { start, end } = getDateRange(currentReportPeriod);

  // KPIs
  const totalRev   = orders.reduce((s,o) => s+(o.total||0), 0);
  const totalUnits = orders.reduce((s,o) => s+o.items.reduce((u,i)=>u+(i.quantity||1),0), 0);
  const avgOrder   = orders.length ? Math.round(totalRev / orders.length) : 0;

  const setEl = (id,v) => { const e=document.getElementById(id); if(e) e.innerText=v; };
  setEl('rep-revenue',  `Rs. ${totalRev.toLocaleString()}`);
  setEl('rep-orders',   orders.length);
  setEl('rep-avg',      `Rs. ${avgOrder.toLocaleString()}`);
  setEl('rep-units',    totalUnits.toLocaleString());

  const periodLabels = { today:'Today', week:'This Week', month:'This Month', year:'This Year', custom:'Custom Range' };
  setEl('rep-period-label', `Showing ${orders.length} orders — ${periodLabels[currentReportPeriod] || 'Period'}`);

  // Payment method breakdown
  const payMap = {};
  orders.forEach(o => { payMap[o.paymentMethod] = (payMap[o.paymentMethod]||0) + (o.total||0); });
  const breakdown = document.getElementById('report-payment-breakdown');
  if (breakdown) {
    const payColors = { 'Cash on Delivery':'#f59e0b','JazzCash / EasyPaisa':'#10b981','Credit / Debit Card':'#3b82f6' };
    breakdown.innerHTML = Object.entries(payMap).map(([method, rev]) => `
      <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:12px 14px;">
        <div style="font-size:0.72rem;color:#64748b;font-weight:600;margin-bottom:4px;text-transform:uppercase;">${method}</div>
        <div style="font-size:1.1rem;font-weight:800;color:${payColors[method]||'#fff'};">Rs. ${rev.toLocaleString()}</div>
        <div style="font-size:0.72rem;color:#475569;margin-top:2px;">${orders.filter(o=>o.paymentMethod===method).length} orders</div>
      </div>
    `).join('');
  }

  // Top products
  const prodMap = {};
  orders.forEach(o => o.items.forEach(i => {
    if (!prodMap[i.id]) prodMap[i.id] = { name:i.name, qty:0, rev:0 };
    prodMap[i.id].qty += i.quantity;
    prodMap[i.id].rev += i.price * i.quantity;
  }));
  const topProds = Object.values(prodMap).sort((a,b)=>b.rev-a.rev).slice(0,5);
  const maxRev   = topProds[0]?.rev || 1;
  const topEl    = document.getElementById('report-top-products');
  if (topEl) {
    topEl.innerHTML = topProds.length === 0
      ? `<div style="text-align:center;padding:20px;color:#64748b;font-size:0.84rem;">No sales in this period.</div>`
      : topProds.map((p,i) => `
        <div style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span style="font-size:0.8rem;color:#fff;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:60%;">
              <span style="color:#f59e0b;margin-right:5px;">#${i+1}</span>${p.name}
            </span>
            <span style="font-size:0.8rem;font-weight:800;color:#10b981;flex-shrink:0;">Rs.${p.rev.toLocaleString()}</span>
          </div>
          <div style="height:5px;background:rgba(255,255,255,0.07);border-radius:9999px;">
            <div style="height:100%;width:${Math.round((p.rev/maxRev)*100)}%;background:linear-gradient(90deg,#c8102e,#ff6b35,#f59e0b);border-radius:9999px;"></div>
          </div>
          <div style="font-size:0.68rem;color:#475569;margin-top:2px;">${p.qty} units sold</div>
        </div>
      `).join('');
  }

  // Revenue trend chart
  renderReportChart(orders, start, end);

  // Orders table
  const tbody = document.getElementById('report-orders-tbody');
  if (tbody) {
    if (!orders.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:30px;color:#64748b;">No orders found for this period.</td></tr>`;
    } else {
      tbody.innerHTML = orders.map(o => `
        <tr>
          <td><strong style="color:#ff4d6d;font-family:monospace;font-size:0.82rem;">${o.id}</strong></td>
          <td style="font-size:0.78rem;color:#94a3b8;white-space:nowrap;">${new Date(o.date).toLocaleDateString('en-GB')}</td>
          <td>
            <div style="font-weight:700;color:#fff;font-size:0.82rem;">${o.customerName}</div>
            <div style="font-size:0.72rem;color:#64748b;">${o.city}</div>
          </td>
          <td style="font-size:0.8rem;">${o.items.length} items</td>
          <td style="font-size:0.76rem;color:#94a3b8;white-space:nowrap;">${o.paymentMethod}</td>
          <td><strong style="color:#10b981;">Rs.${o.total.toLocaleString()}</strong></td>
          <td><span class="badge-status ${getStatusClass(o.status)}">${o.status}</span></td>
        </tr>
      `).join('');
    }
  }
}

async function renderReportChart(orders, start, end) {
  const ctx = document.getElementById('report-revenue-chart');
  if (!ctx) return;

  if (!window.Chart) {
    try {
      await new Promise((res,rej) => {
        if (document.querySelector('script[src*="chart.js"]')) { res(); return; }
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js';
        s.onload = res; s.onerror = rej;
        document.head.appendChild(s);
      });
    } catch(e) { return; }
  }

  if (reportChartInstance) { reportChartInstance.destroy(); reportChartInstance = null; }

  const msInDay = 86400000;
  const days    = Math.max(1, Math.round((end - start) / msInDay));
  const labels  = [];
  const data    = [];

  if (days <= 1) {
    // Hourly
    for (let h = 0; h < 24; h++) {
      const hStart = new Date(start); hStart.setHours(h,0,0,0);
      const hEnd   = new Date(start); hEnd.setHours(h,59,59,999);
      labels.push(`${String(h).padStart(2,'0')}:00`);
      data.push(orders.filter(o => { const d=new Date(o.date); return d>=hStart&&d<=hEnd; }).reduce((s,o)=>s+(o.total||0),0));
    }
  } else if (days <= 31) {
    // Daily
    for (let i = 0; i < days; i++) {
      const d = new Date(start); d.setDate(start.getDate()+i);
      const dEnd = new Date(d); dEnd.setHours(23,59,59,999);
      labels.push(d.toLocaleDateString('en-GB',{day:'2-digit',month:'short'}));
      data.push(orders.filter(o => { const od=new Date(o.date); return od>=d&&od<=dEnd; }).reduce((s,o)=>s+(o.total||0),0));
    }
  } else {
    // Monthly
    const months = Math.min(12, Math.ceil(days/30));
    for (let i = 0; i < months; i++) {
      const m = new Date(start); m.setMonth(start.getMonth()+i,1); m.setHours(0,0,0,0);
      const mEnd = new Date(m); mEnd.setMonth(m.getMonth()+1,0); mEnd.setHours(23,59,59,999);
      labels.push(m.toLocaleDateString('en-GB',{month:'short',year:'2-digit'}));
      data.push(orders.filter(o => { const od=new Date(o.date); return od>=m&&od<=mEnd; }).reduce((s,o)=>s+(o.total||0),0));
    }
  }

  reportChartInstance = new window.Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Revenue (Rs.)',
        data,
        backgroundColor: 'rgba(200,16,46,0.6)',
        borderColor: '#c8102e',
        borderRadius: 5, borderWidth: 1,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid:{color:'rgba(255,255,255,0.05)'}, ticks:{color:'#64748b',font:{size:10}} },
        y: { grid:{color:'rgba(255,255,255,0.05)'}, ticks:{color:'#64748b',font:{size:10}, callback:v=>`Rs.${Number(v).toLocaleString()}`} }
      }
    }
  });
}

// Re-render report when tab is opened
const _origNavInit = initAdminNavigation;

/* ============================================================
   DISTRIBUTORS / DISTRIBUTION PARTNERS MANAGEMENT
   ============================================================ */
const DIST_KEY = 'gul_distribution_partners';

function getDistributors() {
  try { return JSON.parse(localStorage.getItem(DIST_KEY) || '[]'); } catch(e) { return []; }
}

function saveDistributor(data) {
  const list = getDistributors();
  const idx  = list.findIndex(d => d.id === data.id);
  if (idx > -1) { list[idx] = { ...list[idx], ...data }; }
  else           { list.unshift(data); }
  localStorage.setItem(DIST_KEY, JSON.stringify(list));
}

function initDistributorsManagement() {
  window.renderDistributors = renderDistributors;
  renderDistributors();
  updateAdminBadges();
}

function renderDistributors() {
  const container = document.getElementById('distributors-table-body');
  if (!container) return;
  const filter = document.getElementById('dist-status-filter')?.value || 'all';
  let list = getDistributors();
  if (filter !== 'all') list = list.filter(d => d.status === filter);

  if (!list.length) {
    container.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:36px;color:#64748b;">
      No distribution partners yet.<br><span style="font-size:0.78rem;">Partners apply via the <strong>Distribution Partner Portal</strong> page.</span>
    </td></tr>`;
    return;
  }

  container.innerHTML = list.map(d => `
    <tr>
      <td><strong style="color:#06b6d4;font-family:monospace;font-size:0.8rem;">${d.id}</strong></td>
      <td>
        <div style="font-weight:700;color:#fff;font-size:0.86rem;">${d.companyName}</div>
        <div style="font-size:0.72rem;color:#64748b;">${d.contactPerson} • ${d.phone}</div>
        <div style="font-size:0.72rem;color:#475569;">${d.email}</div>
      </td>
      <td><span style="font-size:0.76rem;background:#1e293b;padding:2px 8px;border-radius:4px;color:#cbd5e1;">${d.partnerType}</span></td>
      <td style="font-size:0.82rem;color:#94a3b8;">${d.region || 'Pakistan'}</td>
      <td style="font-size:0.82rem;color:#fff;">${d.monthlyVolume || 'N/A'}</td>
      <td style="font-size:0.76rem;color:#64748b;">${new Date(d.date).toLocaleDateString('en-GB')}</td>
      <td>
        <select class="admin-input" style="padding:4px 8px;font-size:0.76rem;" onchange="window.updateDistributorStatus('${d.id}',this.value)">
          <option value="Pending Review" ${d.status==='Pending Review'?'selected':''}>Pending Review</option>
          <option value="Under Discussion" ${d.status==='Under Discussion'?'selected':''}>Under Discussion</option>
          <option value="Approved" ${d.status==='Approved'?'selected':''}>Approved</option>
          <option value="Rejected" ${d.status==='Rejected'?'selected':''}>Rejected</option>
        </select>
      </td>
      <td>
        <a href="https://wa.me/${d.phone.replace(/[^0-9]/g,'')}?text=${encodeURIComponent(`Hello ${d.contactPerson}, this is Gul Foods Distribution Dept regarding your application ${d.id}.`)}"
          target="_blank" class="table-action-btn" style="background:#25d366;color:#fff;border-color:#25d366;" title="WhatsApp">
          <i class="fa-brands fa-whatsapp"></i>
        </a>
        <button class="table-action-btn delete" title="Delete" onclick="window.deleteDistributor('${d.id}')">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>
    </tr>
  `).join('');
}

window.updateDistributorStatus = function(id, status) {
  const list = getDistributors();
  const d    = list.find(x => x.id === id);
  if (d) { d.status = status; localStorage.setItem(DIST_KEY, JSON.stringify(list)); }
  adminNotify(`Partner ${id} status → ${status}`, 'success');
  logActivity('Distributor status updated', `${id} → ${status}`);
};

window.deleteDistributor = function(id) {
  if (!confirm(`Delete distributor application ${id}?`)) return;
  const list = getDistributors().filter(d => d.id !== id);
  localStorage.setItem(DIST_KEY, JSON.stringify(list));
  adminNotify(`Application ${id} deleted.`, 'info');
  renderDistributors();
  updateAdminBadges();
};

/* ============================================================
   CHANGE ADMIN PASSWORD
   ============================================================ */
const ADMIN_CREDS_KEY = 'gul_admin_credentials_v1';

function getAdminCredentials() {
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_CREDS_KEY) || '[]');
    if (saved.length) return saved;
  } catch(e) {}
  // defaults
  return [
    { username:'admin',    password:'GulFoods@2026' },
    { username:'gulfoods', password:'GulAdmin#90' },
    { username:'gulfood',  password:'123456' },
  ];
}

window.changeAdminPassword = function() {
  const current = document.getElementById('pwd-current')?.value;
  const newPwd  = document.getElementById('pwd-new')?.value;
  const confirm = document.getElementById('pwd-confirm')?.value;
  const msgEl   = document.getElementById('pwd-message');

  const show = (msg, success) => {
    if (!msgEl) return;
    msgEl.style.display    = 'block';
    msgEl.style.background = success ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)';
    msgEl.style.border     = `1px solid ${success ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`;
    msgEl.style.color      = success ? '#6ee7b7' : '#fca5a5';
    msgEl.textContent      = msg;
    setTimeout(() => { if(msgEl) msgEl.style.display='none'; }, 4000);
  };

  if (!current || !newPwd || !confirm) { show('Please fill in all three fields.', false); return; }
  if (newPwd.length < 6)               { show('New password must be at least 6 characters.', false); return; }
  if (newPwd !== confirm)              { show('New passwords do not match.', false); return; }

  const creds = getAdminCredentials();
  const admin = creds.find(c => c.username === 'admin');

  if (!admin || admin.password !== current) { show('Current password is incorrect.', false); return; }

  admin.password = newPwd;
  localStorage.setItem(ADMIN_CREDS_KEY, JSON.stringify(creds));

  // Also update session-level script creds by storing in sessionStorage hint
  sessionStorage.setItem('gul_admin_new_pwd', newPwd);

  show('✅ Password changed successfully! Use new password on next login.', true);
  adminNotify('Admin password updated!', 'success');
  logActivity('Admin password changed');

  // Clear fields
  ['pwd-current','pwd-new','pwd-confirm'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
};

/* Make reports re-render when tab opened */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.admin-nav-item[data-tab]').forEach(item => {
    item.addEventListener('click', () => {
      if (item.getAttribute('data-tab') === 'reports') {
        setTimeout(renderSalesReport, 50);
      }
      if (item.getAttribute('data-tab') === 'distributors') {
        renderDistributors();
      }
    });
  });
});
