/**
 * GUL FOODS - FIREBASE CONFIGURATION
 * 
 * Instructions for connecting your Firebase Project:
 * 1. Go to https://console.firebase.google.com/
 * 2. Create a new project or select an existing one (e.g. "gul-foods-portal")
 * 3. Add a Web App and copy the config object below.
 * 4. Paste your keys here, or paste them directly in the Admin Panel -> Firebase Sync settings!
 * 
 * Collections supported:
 * - products: 60 FMCG items with prices, stock, categories, images
 * - orders: Customer checkout orders with line items, address, status
 * - customers: Customer profiles, loyalty points, contact info
 * - coupons: Promo discount codes
 * - b2b_inquiries: Wholesale & restaurant inquiries
 * - settings: Store configuration & shipping rates
 */

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyYOUR_API_KEY_HERE_FOR_GUL_FOODS",
  authDomain: "gul-foods-official.firebaseapp.com",
  projectId: "gul-foods-official",
  storageBucket: "gul-foods-official.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890abcdef"
};

// Retrieve any custom user-saved Firebase config from localStorage if entered via Admin UI
export function getActiveFirebaseConfig() {
  try {
    const saved = localStorage.getItem('GUL_FOODS_FIREBASE_CONFIG');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.warn('Could not read stored Firebase config:', e);
  }
  return DEFAULT_FIREBASE_CONFIG;
}

export function saveFirebaseConfig(config) {
  try {
    localStorage.setItem('GUL_FOODS_FIREBASE_CONFIG', JSON.stringify(config));
    return true;
  } catch (e) {
    console.error('Failed to save Firebase config:', e);
    return false;
  }
}
