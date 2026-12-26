import { normalizeLoadedDemoState, createDefaultDemoState } from '../arcade-state.js';

// Domain: persistence. Cross-domain calls use the injected service registry.
export function createPersistence(appRuntime, appServices) {
  function openDeviceDb() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) { resolve(null); return; }
      try {
        const req = indexedDB.open(appRuntime.IDB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(appRuntime.IDB_STORE)) {
            req.result.createObjectStore(appRuntime.IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function idbSet(key, val) {
    const db = await openDeviceDb();
    if (!db) return;
    try {
      const tx = db.transaction(appRuntime.IDB_STORE, 'readwrite');
      tx.objectStore(appRuntime.IDB_STORE).put(val, key);
    } catch {}
  }

  async function idbGet(key) {
    const db = await openDeviceDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(appRuntime.IDB_STORE, 'readonly');
        const req = tx.objectStore(appRuntime.IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  function saveDemoState() {
    if (!appRuntime.USE_SUPABASE && appRuntime.state) {
      try {
        const serialized = JSON.stringify(appRuntime.state);
        localStorage.setItem(appRuntime.STORAGE_KEY, serialized);
        idbSet(appRuntime.STORAGE_KEY, serialized);
      } catch {}
    }
  }

  async function loadDemoState() {
    try {
      let raw = localStorage.getItem(appRuntime.STORAGE_KEY);
      if (!raw) {
        raw = await idbGet(appRuntime.STORAGE_KEY);
        if (raw) {
          try { localStorage.setItem(appRuntime.STORAGE_KEY, raw); } catch {}
        }
      }
      if (raw) {
        return normalizeLoadedDemoState(JSON.parse(raw));
      }
    } catch {}
    return createDefaultDemoState();
  }

  return {
    openDeviceDb,
    idbSet,
    idbGet,
    saveDemoState,
    loadDemoState,
  };
}
