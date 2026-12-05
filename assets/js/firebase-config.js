/**
 * GUL FOODS - FIREBASE CONFIGURATION
 * Project: gul-foods-portal
 * Configured: December 2026
 */

export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyDzXlldFe30UjLGq09DQzflyvB3iLtLMo8",
  authDomain: "gul-foods-portal.firebaseapp.com",
  projectId: "gul-foods-portal",
  storageBucket: "gul-foods-portal.firebasestorage.app",
  messagingSenderId: "293912262356",
  appId: "1:293912262356:web:865d701a3624daf1906d41"
};

// Retrieve any custom user-saved Firebase config from localStorage if entered via Admin UI
export function getActiveFirebaseConfig() {
  try {
    const saved = localStorage.getItem('GUL_FOODS_FIREBASE_CONFIG');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.apiKey && !parsed.apiKey.includes('YOUR_API_KEY')) {
        return parsed;
      }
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
