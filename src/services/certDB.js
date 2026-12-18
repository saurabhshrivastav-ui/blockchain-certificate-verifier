/**
 * CertChain IndexedDB Storage Service
 * ------------------------------------
 * Stores certificates as binary Blobs (not base64) for efficient,
 * device-local persistence. Each entry lives in the browser's
 * IndexedDB which can hold hundreds of MB per origin.
 */

const DB_NAME = "certchain_db";
const DB_VERSION = 1;
const STORE_NAME = "certificates";

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("name", "name", { unique: false });
        store.createIndex("uploadedAt", "uploadedAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Save a certificate.
 * @param {{ id: string, name: string, type: string, size: number, blob: Blob, uploadedAt: string }} cert
 */
export async function saveCert(cert) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(cert);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Get all certificates (sorted newest-first). */
export async function getAllCerts() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const certs = req.result.sort(
        (a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt)
      );
      resolve(certs);
    };
    req.onerror = () => reject(req.error);
  });
}

/** Delete a certificate by id. */
export async function deleteCert(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Clear all certificates. */
export async function clearAllCerts() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Estimate storage usage for this origin (bytes used / bytes quota). */
export async function getStorageEstimate() {
  if (navigator.storage && navigator.storage.estimate) {
    const est = await navigator.storage.estimate();
    return { usage: est.usage || 0, quota: est.quota || 0 };
  }
  return { usage: 0, quota: 0 };
}

/**
 * Migrate legacy localStorage certificates into IndexedDB (one-time).
 * After migration the localStorage key is removed.
 */
export async function migrateLegacyStorage() {
  const LEGACY_KEY = "certchain_stored_certs";
  const raw = localStorage.getItem(LEGACY_KEY);
  if (!raw) return 0;

  let legacy;
  try {
    legacy = JSON.parse(raw);
  } catch {
    return 0;
  }
  if (!Array.isArray(legacy) || legacy.length === 0) return 0;

  let migrated = 0;
  for (const cert of legacy) {
    try {
      const res = await fetch(cert.data);
      const blob = await res.blob();
      await saveCert({
        id: cert.id,
        name: cert.name,
        type: cert.type,
        size: cert.size,
        blob,
        uploadedAt: cert.uploadedAt,
      });
      migrated++;
    } catch {
      // skip corrupt entries
    }
  }

  localStorage.removeItem(LEGACY_KEY);
  return migrated;
}
