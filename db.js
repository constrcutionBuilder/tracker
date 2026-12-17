// Lokaler Speicher (IndexedDB). Alles bleibt auf dem Gerät.

const DB_NAME = 'trainings-tracker';
const DB_VERSION = 1;

// kv: Einstellungen/Plan · workouts: Gym-Einheiten · runs: Läufe
// days: Ernährung & Gewicht pro Tag · weeks: Check-in-Angaben pro Woche · images: Bilddaten
export const STORES = ['kv', 'workouts', 'runs', 'days', 'weeks', 'images'];

let opening;

function open() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
        if (!d.objectStoreNames.contains('workouts')) d.createObjectStore('workouts', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('runs')) d.createObjectStore('runs', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('days')) d.createObjectStore('days', { keyPath: 'date' });
        if (!d.objectStoreNames.contains('weeks')) d.createObjectStore('weeks', { keyPath: 'start' });
        if (!d.objectStoreNames.contains('images')) d.createObjectStore('images', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return opening;
}

async function run(store, mode, fn) {
  const d = await open();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    let result;
    if (req) req.onsuccess = () => { result = req.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const db = {
  getAll: (store) => run(store, 'readonly', (s) => s.getAll()),
  get: (store, key) => run(store, 'readonly', (s) => s.get(key)),
  put: (store, value) => run(store, 'readwrite', (s) => s.put(value)),
  putAll: (store, values) => run(store, 'readwrite', (s) => { values.forEach((v) => s.put(v)); }),
  del: (store, key) => run(store, 'readwrite', (s) => s.delete(key)),
  clear: (store) => run(store, 'readwrite', (s) => s.clear()),
  kvGet: (key) => run('kv', 'readonly', (s) => s.get(key)),
  kvSet: (key, value) => run('kv', 'readwrite', (s) => s.put(value, key)),
};
