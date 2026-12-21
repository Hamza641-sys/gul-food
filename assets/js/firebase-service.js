/**
 * GUL FOODS - HYBRID FIREBASE & LOCAL STORAGE DATA SERVICE
 * Seamlessly transitions between Firebase Firestore (when configured) and 
 * high-speed browser persistent storage with complete data integrity.
 */

import { getActiveFirebaseConfig } from './firebase-config.js';
import { GUL_PRODUCTS_DATA, GUL_RECIPES, GUL_STORE_INFO } from '../../data/products.js';

// Keys for local persistence
const STORAGE_KEYS = {
  PRODUCTS: 'gul_foods_products_v1',
  ORDERS: 'gul_foods_orders_v1',
  COUPONS: 'gul_foods_coupons_v1',
  INQUIRIES: 'gul_foods_b2b_inquiries_v1',
  CUSTOMERS: 'gul_foods_customers_v1',
  SETTINGS: 'gul_foods_settings_v1',
  CART: 'gul_foods_cart_v1',
  WISHLIST: 'gul_foods_wishlist_v1',
  USER: 'gul_foods_current_user_v1'
};

class DataService {
  constructor() {
    this.firebaseApp = null;
    this.firestore = null;
    this.auth = null;
    this.isFirebaseReady = false;
    this.listeners = new Map();
    this.initStorage();
    this.attemptFirebaseInit();
  }

  /**
   * Initializes local fallback storage with all 60 products and sample store data
   */
  initStorage() {
    // Seed products if missing OR if stored array is empty (corrupt state)
    const storedProds = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
    let needsSeed = !storedProds;
    if (!needsSeed) {
      try { if (JSON.parse(storedProds).length === 0) needsSeed = true; } catch(e) { needsSeed = true; }
    }
    if (needsSeed) {
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(GUL_PRODUCTS_DATA));
    }
    if (!localStorage.getItem(STORAGE_KEYS.COUPONS)) {
      localStorage.setItem(STORAGE_KEYS.COUPONS, JSON.stringify(GUL_STORE_INFO.coupons));
    }
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(GUL_STORE_INFO));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ORDERS)) {
      const mockOrders = [
        {
          id: 'GUL-2026-101',
          date: new Date(Date.now() - 3600000 * 2).toISOString(),
          customerName: 'Muhammad Bilal',
          phone: '+92 321 4567890',
          email: 'bilal.foodie@gmail.com',
          city: 'Karachi',
          address: 'B-44, Gulshan-e-Iqbal, Block 13-D',
          paymentMethod: 'Cash on Delivery',
          status: 'Out for Delivery',
          items: [
            { id: 'gul-01', name: 'Gul Chicken Soup Stock with Real Chicken', price: 70, quantity: 3, unit: '12 Cubes Pack' },
            { id: 'gul-08', name: 'Gul Chilli Garlic Sauce', price: 340, quantity: 2, unit: '800g Squeeze Bottle' },
            { id: 'gul-23', name: 'Gul Special Shahi Dum Biryani Masala', price: 120, quantity: 2, unit: '50g Box' }
          ],
          subtotal: 1130,
          shippingFee: 200,
          discount: 113,
          couponCode: 'GUL10',
          total: 1217,
          notes: 'Please ring bell twice'
        },
        {
          id: 'GUL-2026-102',
          date: new Date(Date.now() - 3600000 * 8).toISOString(),
          customerName: 'Chef Tariq Aziz (Spice Grill Cafe)',
          phone: '+92 300 8765432',
          email: 'tariq.spicegrill@gmail.com',
          city: 'Lahore',
          address: 'Plaza 14, Commercial Zone, DHA Phase 5',
          paymentMethod: 'JazzCash / EasyPaisa',
          status: 'Shipped',
          items: [
            { id: 'gul-55', name: 'Gul Food Service Tomato Ketchup 5kg Jerry Can', price: 1390, quantity: 2, unit: '5kg Jerry Can' },
            { id: 'gul-56', name: 'Gul Food Service Chilli Garlic Sauce 5kg Jerry Can', price: 1490, quantity: 2, unit: '5kg Jerry Can' },
            { id: 'gul-60', name: 'Gul Catering Chicken Soup Stock Powder 1kg Tub', price: 920, quantity: 1, unit: '1kg Tub' }
          ],
          subtotal: 6680,
          shippingFee: 0,
          discount: 668,
          couponCode: 'GUL10',
          total: 6012,
          notes: 'Commercial delivery for restaurant opening'
        },
        {
          id: 'GUL-2026-103',
          date: new Date(Date.now() - 3600000 * 24).toISOString(),
          customerName: 'Fatima Zahra',
          phone: '+92 333 9876543',
          email: 'fatima.zahra@yahoo.com',
          city: 'Islamabad',
          address: 'House 88, Street 19, Sector F-8/2',
          paymentMethod: 'Credit / Debit Card',
          status: 'Delivered',
          items: [
            { id: 'gul-17', name: 'Gul Premium Real Mayonnaise Creamy', price: 360, quantity: 1, unit: '800g Pouch' },
            { id: 'gul-49', name: 'Gul Traditional Mixed Pickle in Pure Mustard Oil', price: 380, quantity: 1, unit: '1kg Jar' },
            { id: 'gul-52', name: 'Gul Sweet & Tangy Imli Chutney', price: 280, quantity: 2, unit: '420g Bottle' }
          ],
          subtotal: 1300,
          shippingFee: 200,
          discount: 0,
          couponCode: '',
          total: 1500,
          notes: 'Leave at guard room'
        }
      ];
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(mockOrders));
    }
    if (!localStorage.getItem(STORAGE_KEYS.INQUIRIES)) {
      const mockInquiries = [
        {
          id: 'INQ-901',
          date: new Date(Date.now() - 3600000 * 12).toISOString(),
          companyName: 'Al-Madina Hypermarket Network',
          contactPerson: 'Sheikh Asim Munir',
          phone: '+92 322 1122334',
          email: 'procurement@almadinastore.pk',
          city: 'Faisalabad',
          type: 'Retail Supermarket Distribution',
          volume: '2,000+ units per month',
          message: 'Interested in stocking full lineup of Gul Sauces, Ketchup, and 12-cube Chicken Soup Stock across 6 retail branches.',
          status: 'Contacted'
        },
        {
          id: 'INQ-902',
          date: new Date(Date.now() - 3600000 * 36).toISOString(),
          companyName: 'Royal Crown Banquets & Catering',
          contactPerson: 'Kashif Mehmood',
          phone: '+92 301 9988776',
          email: 'royalbanquets.lhr@gmail.com',
          city: 'Lahore',
          type: 'Banquet & Food Service Bulk',
          volume: '500kg monthly',
          message: 'Seeking bulk pricing on Gul Catering Chicken Soup Stock Powder 1kg and Commercial Mayonnaise 4kg buckets.',
          status: 'Quoted'
        }
      ];
      localStorage.setItem(STORAGE_KEYS.INQUIRIES, JSON.stringify(mockInquiries));
    }
  }

  /**
   * Initializes Firebase using dynamic CDN imports if legitimate config keys exist
   */
  async attemptFirebaseInit() {
    const config = getActiveFirebaseConfig();
    if (!config || !config.apiKey || config.apiKey.includes('YOUR_API_KEY')) {
      console.info('%c[Gul Foods]%c Running in Local High-Speed DB Mode (Ready for Firebase)', 'background:#c8102e;color:#fff;padding:2px 6px;border-radius:3px;', 'color:#666;');
      this.isFirebaseReady = false;
      return;
    }

    try {
      // Dynamic imports of Firebase modular SDK
      const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js');
      const { getFirestore, collection, getDocs, setDoc, doc } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
      const { getAuth } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js');

      this.firebaseApp = initializeApp(config);
      this.firestore = getFirestore(this.firebaseApp);
      this.auth = getAuth(this.firebaseApp);
      this.isFirebaseReady = true;
      console.info('ðŸ”¥ Gul Foods: Firebase Firestore & Auth successfully connected!');
      this.notifyListeners('firebase_status', { connected: true, projectId: config.projectId });
    } catch (err) {
      console.warn('Firebase init error (continuing with LocalStorage DB):', err);
      this.isFirebaseReady = false;
    }
  }

  /* ============================================================
     FIRESTORE CLOUD SYNC (orders / inquiries / distributors)
     Writes customer-side records to Firestore so the Admin panel
     can see them from any browser. Best-effort: if Firebase isn't
     configured, records stay in localStorage (offline mode).
     ============================================================ */
  async _fsWrite(collName, docId, data) {
    if (!this.isFirebaseReady || !this.firestore) return false;
    try {
      const { doc, setDoc } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
      await setDoc(doc(this.firestore, collName, docId), data, { merge: true });
      return true;
    } catch (err) {
      console.warn(`[Gul Foods] Firestore write failed (${collName}/${docId}):`, err);
      return false;
    }
  }

  async _fsReadAll(collName) {
    if (!this.isFirebaseReady || !this.firestore) return null;
    try {
      const { collection, getDocs } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
      const snap = await getDocs(collection(this.firestore, collName));
      const out = [];
      snap.forEach(d => out.push(d.data()));
      return out;
    } catch (err) {
      console.warn(`[Gul Foods] Firestore read failed (${collName}):`, err);
      return null;
    }
  }

  /** Pull cloud records into localStorage (merge by id) — used by Admin on load */
  async pullCloudData() {
    if (!this.isFirebaseReady) return { orders: 0, inquiries: 0, distributors: 0 };
    const result = { orders: 0, inquiries: 0, distributors: 0 };

    // Pull products from Firestore (admin-managed catalog)
    const cloudProducts = await this._fsReadAll('products');
    if (Array.isArray(cloudProducts)) {
      const local = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
      const localIds = new Set(local.map(p => p.id));
      // Merge: cloud wins for existing IDs, add new ones, skip deleted
      const merged = local.map(p => {
        const cloud = cloudProducts.find(cp => cp.id === p.id);
        return (cloud && !cloud.deleted) ? { ...p, ...cloud } : p;
      });
      // Add brand-new products from cloud not in local
      cloudProducts.forEach(cp => {
        if (cp && cp.id && !cp.deleted && !localIds.has(cp.id)) {
          merged.push(cp);
        }
      });
      // Remove any that cloud marked deleted
      const finalProducts = merged.filter(p => {
        const cloud = cloudProducts.find(cp => cp.id === p.id);
        return !cloud || !cloud.deleted;
      });
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(finalProducts));
      result.products = finalProducts.length;
      this.notifyListeners('products_changed', finalProducts);
    }

    const cloudOrders = await this._fsReadAll('orders');
    if (Array.isArray(cloudOrders)) {
      const local = this.getOrders();
      const localIds = new Set(local.map(o => o.id));
      const merged = local.concat(cloudOrders.filter(o => o && o.id && !o.deleted && !localIds.has(o.id)));
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(merged));
      result.orders = merged.length;
    }

    const cloudInquiries = await this._fsReadAll('inquiries');
    if (Array.isArray(cloudInquiries)) {
      const local = this.getInquiries();
      const localIds = new Set(local.map(i => i.id));
      const merged = local.concat(cloudInquiries.filter(i => i && i.id && !localIds.has(i.id)));
      localStorage.setItem(STORAGE_KEYS.INQUIRIES, JSON.stringify(merged));
      result.inquiries = merged.length;
    }

    const cloudDistributors = await this._fsReadAll('distributors');
    if (Array.isArray(cloudDistributors)) {
      let local = [];
      try { local = JSON.parse(localStorage.getItem('gul_distribution_partners') || '[]'); } catch (e) {}
      const localIds = new Set(local.map(d => d.refId || d.companyName));
      const merged = local.concat(cloudDistributors.filter(d => d && !localIds.has(d.refId || d.companyName)));
      localStorage.setItem('gul_distribution_partners', JSON.stringify(merged));
      result.distributors = merged.length;
    }

    this.notifyListeners('orders_changed', this.getOrders());
    this.notifyListeners('inquiries_changed', this.getInquiries());

    // Pull newsletter subscribers
    const cloudNews = await this._fsReadAll('newsletter');
    if (Array.isArray(cloudNews)) {
      const local = this.getNewsletterSubscribers();
      const localSet = new Set(local);
      cloudNews.forEach(n => n && n.email && localSet.add(n.email));
      localStorage.setItem('gul_newsletter_subscribers', JSON.stringify([...localSet]));
      result.newsletter = localSet.size;
    }

    // Pull customers
    const cloudCusts = await this._fsReadAll('customers');
    if (Array.isArray(cloudCusts)) {
      const local = this.getCustomers();
      const localIds = new Set(local.map(c => c.uid || c.email));
      const merged = local.concat(cloudCusts.filter(c => c && (c.uid || c.email) && !localIds.has(c.uid || c.email)));
      localStorage.setItem('gul_foods_customers_v1', JSON.stringify(merged));
      result.customers = merged.length;
    }

    return result;
  }

  /** Read a single settings document (e.g. 'general', 'ai') from Firestore */
  async getSettingsDoc(docId = 'general') {
    if (!this.isFirebaseReady || !this.firestore) return null;
    try {
      const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
      const snap = await getDoc(doc(this.firestore, 'settings', docId));
      return snap.exists() ? snap.data() : null;
    } catch (err) {
      console.warn(`[Gul Foods] Firestore settings read failed (${docId}):`, err);
      return null;
    }
  }

  /** Save a distributor application to the cloud */
  async saveDistributorApplication(application) {
    const id = application.refId || ('DIST-' + Date.now());
    return this._fsWrite('distributors', id, { ...application, refId: id });
  }

  /** Save a newsletter subscriber to Firestore */
  async saveNewsletterSubscriber(email) {
    const id = email.replace(/[^a-zA-Z0-9]/g, '_');
    return this._fsWrite('newsletter', id, { email, subscribedAt: new Date().toISOString() });
  }

  /** Save/update a customer record to Firestore */
  async saveCustomerToCloud(record) {
    const id = record.uid || record.email.replace(/[^a-zA-Z0-9]/g, '_');
    return this._fsWrite('customers', id, { ...record, updatedAt: new Date().toISOString() });
  }

  /** Get newsletter subscribers from localStorage */
  getNewsletterSubscribers() {
    try { return JSON.parse(localStorage.getItem('gul_newsletter_subscribers') || '[]'); } catch(e) { return []; }
  }

  /** Get customers list */
  getCustomers() {
    try { return JSON.parse(localStorage.getItem('gul_foods_customers_v1') || '[]'); } catch(e) { return []; }
  }

  // Event Subscription Bus
  subscribe(event, callback) {    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
    return () => {
      const arr = this.listeners.get(event) || [];
      this.listeners.set(event, arr.filter(cb => cb !== callback));
    };
  }

  notifyListeners(event, data) {
    const arr = this.listeners.get(event) || [];
    arr.forEach(cb => {
      try { cb(data); } catch (e) { console.error('Listener callback failed:', e); }
    });
  }

  /* ============================================================
     PRODUCT MANAGEMENT APIS
     ============================================================ */
  getProducts(filters = {}) {
    let products = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
    if (products.length === 0) {
      products = [...GUL_PRODUCTS_DATA];
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    }

    // Filter by Category
    if (filters.category && filters.category !== 'all') {
      products = products.filter(p => p.category === filters.category);
    }

    // Filter by Search Query
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      products = products.filter(p => 
        p.name.toLowerCase().includes(q) ||
        (p.urduName && p.urduName.includes(q)) ||
        p.categoryName.toLowerCase().includes(q) ||
        (p.badge && p.badge.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q))
      );
    }

    // Filter by Badge / Special tag
    if (filters.badge) {
      products = products.filter(p => p.badge && p.badge.toLowerCase().includes(filters.badge.toLowerCase()));
    }

    // Filter by Price Range
    if (filters.minPrice) products = products.filter(p => p.price >= filters.minPrice);
    if (filters.maxPrice) products = products.filter(p => p.price <= filters.maxPrice);

    // Sorting
    if (filters.sort) {
      switch (filters.sort) {
        case 'price-asc':
          products.sort((a, b) => a.price - b.price);
          break;
        case 'price-desc':
          products.sort((a, b) => b.price - a.price);
          break;
        case 'rating':
          products.sort((a, b) => b.rating - a.rating);
          break;
        case 'popular':
          products.sort((a, b) => (b.reviewsCount || 0) - (a.reviewsCount || 0));
          break;
        case 'name-asc':
          products.sort((a, b) => a.name.localeCompare(b.name));
          break;
        default:
          // Default featured order
          break;
      }
    }

    return products;
  }

  getProductById(id) {
    const products = this.getProducts();
    return products.find(p => p.id === id) || null;
  }

  saveProduct(productData) {
    const products = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
    let updated;
    if (productData.id) {
      // Update existing
      const index = products.findIndex(p => p.id === productData.id);
      if (index !== -1) {
        products[index] = { ...products[index], ...productData, updatedAt: new Date().toISOString() };
        updated = products[index];
      } else {
        products.unshift(productData);
        updated = productData;
      }
    } else {
      // Create new
      const newId = 'gul-' + (products.length + 1).toString().padStart(2, '0');
      updated = {
        id: newId,
        sku: 'GF-USR-' + Math.floor(100 + Math.random() * 900),
        rating: 5.0,
        reviewsCount: 1,
        featured: false,
        isHalal: true,
        shelfLife: '24 Months',
        ...productData,
        createdAt: new Date().toISOString()
      };
      products.unshift(updated);
    }
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    // Sync product to Firestore so all browsers see it
    this._fsWrite('products', updated.id, updated);
    this.notifyListeners('products_changed', products);
    return updated;
  }

  deleteProduct(id) {
    let products = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
    products = products.filter(p => p.id !== id);
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    // Mark as deleted in Firestore
    this._fsWrite('products', id, { id, deleted: true, updatedAt: new Date().toISOString() });
    this.notifyListeners('products_changed', products);
    return true;
  }

  /* ============================================================
     ORDER MANAGEMENT APIS
     ============================================================ */
  getOrders() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.ORDERS) || '[]');
  }

  getOrderById(id) {
    if (!id) return null;
    const cleanId = String(id).trim().toUpperCase();
    const orders = this.getOrders();
    return orders.find(o => String(o.id).trim().toUpperCase() === cleanId) || null;
  }

  /** Cross-browser order lookup — tries localStorage first, then Firestore */
  async getOrderByIdAsync(id) {
    if (!id) return null;
    const local = this.getOrderById(id);
    if (local) return local;
    // Not found locally — try Firestore (customer tracking from different browser)
    const doc = await this._fsGetDoc('orders', String(id).trim());
    if (doc && doc.id && !doc.deleted) {
      // Merge into localStorage so next lookup is instant
      const all = this.getOrders();
      if (!all.find(o => o.id === doc.id)) {
        all.push(doc);
        localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(all));
      }
      return doc;
    }
    return null;
  }

  /** Read a single Firestore document */
  async _fsGetDoc(collName, docId) {
    if (!this.isFirebaseReady || !this.firestore) return null;
    try {
      const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
      const snap = await getDoc(doc(this.firestore, collName, docId));
      return snap.exists() ? snap.data() : null;
    } catch (err) {
      return null;
    }
  }

  createOrder(orderPayload) {
    // Ensure order ID is unique
    let orderId;
    const existing = this.getOrders();
    do {
      orderId = 'GUL-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    } while (existing.some(o => o.id === orderId));

    const newOrder = {
      id: orderId,
      date: new Date().toISOString(),
      status: 'Pending',
      paymentStatus: orderPayload.paymentMethod === 'Cash on Delivery' ? 'Unpaid (COD)' : 'Paid / Awaiting Verification',
      ...orderPayload
    };

    existing.unshift(newOrder);
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(existing));

    // Push to Firestore so the Admin panel sees this order from any browser
    this._fsWrite('orders', newOrder.id, newOrder);

    // Decrement stock for each ordered item
    if (orderPayload.items && Array.isArray(orderPayload.items)) {
      const products = JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS) || '[]');
      let changed = false;
      orderPayload.items.forEach(item => {
        const prod = products.find(p => p.id === item.id);
        if (prod && typeof prod.stock === 'number') {
          prod.stock = Math.max(0, prod.stock - (item.quantity || 1));
          changed = true;
        }
      });
      if (changed) {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
        this.notifyListeners('products_changed', products);
      }
    }

    // Clear cart on successful order
    localStorage.removeItem(STORAGE_KEYS.CART);
    this.notifyListeners('order_created', newOrder);
    this.notifyListeners('orders_changed', existing);
    this.notifyListeners('cart_updated', []);
    return newOrder;
  }

  updateOrderStatus(orderId, newStatus) {
    const orders = this.getOrders();
    const order = orders.find(o => o.id === orderId);
    if (order) {
      order.status = newStatus;
      order.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
      // Sync status change to Firestore
      this._fsWrite('orders', order.id, { id: order.id, status: newStatus, updatedAt: order.updatedAt });
      this.notifyListeners('orders_changed', orders);
      return true;
    }
    return false;
  }

  deleteOrder(orderId) {
    let orders = this.getOrders();
    orders = orders.filter(o => o.id !== orderId);
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
    // Also remove from Firestore cloud (tombstone: mark as deleted)
    this._fsWrite('orders', orderId, { id: orderId, deleted: true, updatedAt: new Date().toISOString() });
    this.notifyListeners('orders_changed', orders);
    return true;
  }

  /* ============================================================
     CART & WISHLIST APIS
     ============================================================ */
  getCart() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.CART) || '[]');
  }

  addToCart(productId, quantity = 1) {
    const cart = this.getCart();
    const product = this.getProductById(productId);
    if (!product) return cart;

    const existingIndex = cart.findIndex(item => item.id === productId);
    if (existingIndex > -1) {
      cart[existingIndex].quantity += quantity;
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        urduName: product.urduName,
        price: product.price,
        unit: product.unit,
        image: product.image,
        categoryName: product.categoryName,
        quantity: quantity
      });
    }

    localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart));
    this.notifyListeners('cart_updated', cart);
    return cart;
  }

  updateCartQuantity(productId, quantity) {
    let cart = this.getCart();
    if (quantity <= 0) {
      cart = cart.filter(item => item.id !== productId);
    } else {
      const item = cart.find(i => i.id === productId);
      if (item) item.quantity = quantity;
    }
    localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart));
    this.notifyListeners('cart_updated', cart);
    return cart;
  }

  removeFromCart(productId) {
    return this.updateCartQuantity(productId, 0);
  }

  clearCart() {
    localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify([]));
    this.notifyListeners('cart_updated', []);
    return [];
  }

  getWishlist() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.WISHLIST) || '[]');
  }

  toggleWishlist(productId) {
    let wishlist = this.getWishlist();
    const idx = wishlist.indexOf(productId);
    if (idx > -1) {
      wishlist.splice(idx, 1);
    } else {
      wishlist.push(productId);
    }
    localStorage.setItem(STORAGE_KEYS.WISHLIST, JSON.stringify(wishlist));
    this.notifyListeners('wishlist_updated', wishlist);
    return wishlist;
  }

  isInWishlist(productId) {
    return this.getWishlist().includes(productId);
  }

  /* ============================================================
     COUPONS & PROMOTIONS
     ============================================================ */
  getCoupons() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.COUPONS) || '[]');
  }

  validateCoupon(code, subtotal) {
    if (!code) return { valid: false, message: 'Please enter a coupon code' };
    const coupons = this.getCoupons();
    const coupon = coupons.find(c => c.code.toUpperCase() === code.trim().toUpperCase());

    if (!coupon) {
      return { valid: false, message: 'Invalid promo coupon code' };
    }

    if (coupon.minSpend && subtotal < coupon.minSpend) {
      return {
        valid: false,
        message: `Coupon requires minimum order of Rs. ${coupon.minSpend.toLocaleString()}`
      };
    }

    let discount = 0;
    if (coupon.discountPercent) {
      discount = Math.round((subtotal * coupon.discountPercent) / 100);
    } else if (coupon.discountAmount) {
      discount = coupon.discountAmount;
    }

    return {
      valid: true,
      code: coupon.code,
      discount: discount,
      freeShipping: !!coupon.freeShipping,
      description: coupon.description
    };
  }

  saveCoupon(couponData) {
    const coupons = this.getCoupons();
    const idx = coupons.findIndex(c => c.code.toUpperCase() === couponData.code.toUpperCase());
    if (idx > -1) {
      coupons[idx] = { ...coupons[idx], ...couponData };
    } else {
      coupons.push(couponData);
    }
    localStorage.setItem(STORAGE_KEYS.COUPONS, JSON.stringify(coupons));
    this.notifyListeners('coupons_changed', coupons);
    return true;
  }

  deleteCoupon(code) {
    let coupons = this.getCoupons();
    coupons = coupons.filter(c => c.code.toUpperCase() !== code.toUpperCase());
    localStorage.setItem(STORAGE_KEYS.COUPONS, JSON.stringify(coupons));
    this.notifyListeners('coupons_changed', coupons);
    return true;
  }

  /* ============================================================
     B2B & WHOLESALE INQUIRIES
     ============================================================ */
  getInquiries() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.INQUIRIES) || '[]');
  }

  submitInquiry(inquiryData) {
    const inquiries = this.getInquiries();
    const newInquiry = {
      id: 'INQ-' + Math.floor(100 + Math.random() * 900),
      date: new Date().toISOString(),
      status: 'New Lead',
      ...inquiryData
    };
    inquiries.unshift(newInquiry);
    localStorage.setItem(STORAGE_KEYS.INQUIRIES, JSON.stringify(inquiries));
    // Push to Firestore cloud
    this._fsWrite('inquiries', newInquiry.id, newInquiry);
    this.notifyListeners('inquiries_changed', inquiries);
    return newInquiry;
  }

  updateInquiryStatus(id, newStatus) {
    const inquiries = this.getInquiries();
    const inq = inquiries.find(i => i.id === id);
    if (inq) {
      inq.status = newStatus;
      localStorage.setItem(STORAGE_KEYS.INQUIRIES, JSON.stringify(inquiries));
      this.notifyListeners('inquiries_changed', inquiries);
      return true;
    }
    return false;
  }

  deleteInquiry(id) {
    let inquiries = this.getInquiries();
    inquiries = inquiries.filter(i => i.id !== id);
    localStorage.setItem(STORAGE_KEYS.INQUIRIES, JSON.stringify(inquiries));
    this.notifyListeners('inquiries_changed', inquiries);
    return true;
  }

  /* ============================================================
     CUSTOMERS CRUD
     ============================================================ */
  getCustomers() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.CUSTOMERS) || '[]');
  }

  saveCustomer(customerData) {
    const customers = this.getCustomers();
    const idx = customers.findIndex(c => c.phone === customerData.phone);
    if (idx > -1) {
      customers[idx] = { ...customers[idx], ...customerData, updatedAt: new Date().toISOString() };
    } else {
      customers.unshift({ ...customerData, id: 'CUS-' + Math.floor(1000 + Math.random() * 9000), createdAt: new Date().toISOString() });
    }
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    this.notifyListeners('customers_changed', customers);
    return customers[idx > -1 ? idx : 0];
  }

  deleteCustomer(id) {
    let customers = this.getCustomers();
    customers = customers.filter(c => c.id !== id);
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    this.notifyListeners('customers_changed', customers);
    return true;
  }

  /* ============================================================
     DASHBOARD METRICS & ANALYTICS
     ============================================================ */
  getDashboardMetrics() {
    const products = this.getProducts();
    const orders = this.getOrders();
    const inquiries = this.getInquiries();
    const customers = this.getCustomers();

    const totalRevenue = orders.reduce((sum, o) => {
      return o.status !== 'Cancelled' ? sum + (o.total || 0) : sum;
    }, 0);

    const pendingOrders = orders.filter(o => o.status === 'Pending').length;

    // Use configurable low stock threshold
    const settings = (() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS) || '{}'); } catch(e) { return {}; } })();
    const lowStockThreshold = settings.lowStockThreshold || 100;
    const lowStockCount = products.filter(p => (p.stock || 0) < lowStockThreshold).length;

    // Category breakdown
    const categoryCounts = {};
    products.forEach(p => {
      categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
    });

    // Recent 8 orders
    const recentOrders = orders.slice(0, 8);

    return {
      totalProducts: products.length,
      totalOrders: orders.length,
      pendingOrders,
      totalRevenue,
      lowStockCount,
      totalInquiries: inquiries.length,
      totalCustomers: customers.length,
      categoryCounts,
      recentOrders
    };
  }

  /* ============================================================
     FIREBASE ONE-CLICK SEED UTILITY
     Pushes all 60 products + collections directly to Firestore!
     ============================================================ */
  async seedAllDataToFirestore() {
    if (!this.isFirebaseReady || !this.firestore) {
      throw new Error('Firebase is not yet configured. Please add your Firebase API credentials in the Firebase Settings tab first.');
    }

    const { doc, setDoc, writeBatch } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
    const products = this.getProducts();
    const batch = writeBatch(this.firestore);

    // Seed products
    for (const prod of products) {
      const prodRef = doc(this.firestore, 'products', prod.id);
      batch.set(prodRef, prod);
    }

    // Seed settings
    const settingsRef = doc(this.firestore, 'settings', 'general');
    batch.set(settingsRef, GUL_STORE_INFO);

    await batch.commit();
    return { success: true, count: products.length };
  }

  /* ============================================================
     BACKUP, EXPORT & RESTORE UTILITIES
     ============================================================ */
  exportAllDataJSON() {
    const exportBundle = {
      exportDate: new Date().toISOString(),
      store: 'Gul Foods',
      version: '1.0.0',
      products: this.getProducts(),
      orders: this.getOrders(),
      coupons: this.getCoupons(),
      inquiries: this.getInquiries(),
      settings: JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS) || '{}')
    };
    return JSON.stringify(exportBundle, null, 2);
  }

  importDataJSON(jsonStr) {
    try {
      const data = JSON.parse(jsonStr);
      if (data.products && Array.isArray(data.products)) {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(data.products));
      }
      if (data.orders && Array.isArray(data.orders)) {
        localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(data.orders));
      }
      if (data.coupons && Array.isArray(data.coupons)) {
        localStorage.setItem(STORAGE_KEYS.COUPONS, JSON.stringify(data.coupons));
      }
      if (data.inquiries && Array.isArray(data.inquiries)) {
        localStorage.setItem(STORAGE_KEYS.INQUIRIES, JSON.stringify(data.inquiries));
      }
      this.notifyListeners('products_changed', this.getProducts());
      this.notifyListeners('orders_changed', this.getOrders());
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  resetToDefaults() {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(GUL_PRODUCTS_DATA));
    localStorage.setItem(STORAGE_KEYS.COUPONS, JSON.stringify(GUL_STORE_INFO.coupons));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(GUL_STORE_INFO));
    this.notifyListeners('products_changed', GUL_PRODUCTS_DATA);
    return true;
  }
}

export const dbService = new DataService();

// Expose globally so inline (non-module) scripts like the
// distributor application form can use cloud sync.
window.dbService = dbService;

