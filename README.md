# Gul Foods Official Web Portal & Executive Management System
**Taste of Purity Since 1990**

An enterprise-grade, modern, and reactive web application crafted for **Gul Foods (Pvt) Limited**, Pakistan's premier FMCG food company.

---

## 🌟 Key Highlights & Architectural Overview

1. **Complete 60-Product Catalog**:
   - Spans 8 core categories:
     - **Soups & Stocks** (Flagship Real Chicken Soup Stock 12 Cubes pack, Chicken Corn Soup mix, Hot & Sour, Bouillons)
     - **Sauces & Condiments** (Tomato Ketchup 800g, Chilli Garlic Sauce 800g, Chinese Chili Sauce, Chinese Soy Sauce, White Vinegar)
     - **Mayonnaise & Dips** (Classic Real Mayo 800g Pouch, Garlic Mayo, Thousand Island, Smoky Chipotle, Creamy Burger Sauce)
     - **Recipe Spice Mixes** (Royal Shahi Dum Biryani, Bombay Biryani, Chicken Tikka BBQ, Shinwari Karahi, Nihari, Zafrani Haleem)
     - **Pure Ground Spices** (Kashmiri Lal Mirch, High-Curcumin Haldi, Roasted Coriander, Cumin Zeera, Garam Masala)
     - **Cooking Pastes & Purees** (Ginger Garlic Combined Paste 750g, Double Concentrated Tomato Paste, Fried Onions)
     - **Traditional Pickles & Chutneys** (Mixed Pickle in Mustard Oil 1kg, Mango Pickle, Sweet & Sour Imli Chutney, Royal Plum Chutney)
     - **Commercial & Food Service Packs** (Tomato Ketchup 5kg Jerry Can, Chilli Garlic 5kg Jerry Can, Soy Sauce 3L, Mayonnaise 4kg Bucket)
   - Every product contains: SKU, unit weights, English & Urdu names, nutritional facts table (calories, protein, carbs, fat, sodium), authentic ingredient breakdown, shelf life, and stock levels.

2. **Dual-Mode Firebase Backend & Local Storage Engine**:
   - Out-of-the-box zero-setup live development mode with reactive persistent storage.
   - Fully Firebase Firestore & Authentication ready via [firebase-config.js](file:///c:/Users/FINDER/Desktop/OR/assets/js/firebase-config.js).
   - Includes **One-Click Seed to Firestore**: Click a button in the Admin Panel to automatically batch-upload all 60 products and collections to your Firebase Firestore project!
   - Full JSON Export & Import backup utility.

3. **Customer Storefront ([index.html](file:///c:/Users/FINDER/Desktop/OR/index.html))**:
   - Sticky glassmorphic navigation with live autocomplete search bar.
   - Interactive category pills with item counts and filtering.
   - Product Cards with quick pack-size preview, price/MRP, rating stars, wishlist heart, and instant "Add to Cart".
   - Slide-over Cart Drawer with free shipping progress meter (Free shipping over Rs. 2,500), promo coupon engine (`GUL10`, `FREESHIP`), and quantity steppers.
   - Quick View Modal with nutrition table and ingredients.
   - Multi-step Checkout system with Pakistani city selector and multiple payment methods (Cash on Delivery, JazzCash / EasyPaisa, Debit/Credit Card).
   - Live Order Tracking Modal: Enter Order ID (e.g. `GUL-2026-101`) to view visual delivery progress timeline.
   - "Gul Rasoi / Master Recipes" section with 1-click "Add all recipe ingredients to cart".
   - B2B & Wholesale Direct Lead Generator with WhatsApp connection.

4. **Executive Admin Command Center ([admin.html](file:///c:/Users/FINDER/Desktop/OR/admin.html))**:
   - Dashboard Overview with Revenue, Total Orders, 60 Products, and Low Stock KPI metric cards.
   - Product Inventory CRUD table: Add new products, edit price/stock/details, inline quick stock updater, delete items.
   - Order Management System (OMS): View customer orders, update fulfillment statuses (Pending, Confirmed, Processing, Out for Delivery, Delivered), and generate printable invoices.
   - B2B Wholesale Leads Manager with direct WhatsApp chat links.
   - Coupon & Promo Code Manager.
   - Firebase Synchronization Hub with live config editor.

---

## 🚀 Running the Project Locally

```powershell
# In the project directory:
npx -y serve . -l 5173
```
- Open Storefront: `http://localhost:5173/index.html`
- Open Admin Command Center: `http://localhost:5173/admin.html`

---

## 📁 Directory Structure
```
c:\Users\FINDER\Desktop\OR\
├── index.html                    # Customer Storefront Portal
├── admin.html                    # Executive Admin Dashboard
├── data/
│   └── products.js               # 60 Products dataset, recipes & store info
├── assets/
│   ├── css/
│   │   ├── main.css              # Storefront design system & responsive layout
│   │   └── admin.css             # Executive dark dashboard stylesheet
│   ├── js/
│   │   ├── app.js                # Storefront logic, search, cart & checkout
│   │   ├── admin.js              # Admin portal CRUD & orders fulfillment
│   │   ├── firebase-config.js    # Firebase credentials configuration
│   │   └── firebase-service.js   # Unified data layer & Firestore sync
│   └── images/
│       ├── gul_chicken_soup_stock.jpg # Real Chicken Soup Stock (User Image 1)
│       ├── gul_sauces_lineup.png      # Sauces & Ketchup Lineup (User Image 2)
│       ├── hero_culinary_feast.jpg    # Gourmet Food Photography
│       ├── chicken_corn_soup.jpg      # Steaming Chicken Corn Soup
│       └── spicy_biryani_platter.jpg  # Royal Dum Biryani Platter
└── README.md
```
