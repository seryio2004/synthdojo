/* Keeps the MPD218 sampler's recordings and files in IndexedDB, keyed by sound index. */
const DB = 'synthdojo-mpd218';
const STORE = 'samples';

export type StoredSample = { bytes: ArrayBuffer; name: string };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function loadSamples(): Promise<Map<number, StoredSample>> {
  const result = new Map<number, StoredSample>();
  try {
    // One cursor walk in one transaction keeps every key paired with its own value, even if a save happens meanwhile.
    const db = await open();
    try {
      await new Promise<void>((resolve, reject) => {
        const request = db.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) {
            resolve();
            return;
          }
          const value = cursor.value as StoredSample | undefined;
          if (typeof cursor.key === 'number' && value?.bytes instanceof ArrayBuffer) result.set(cursor.key, value);
          cursor.continue();
        };
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // Without IndexedDB the samples only last for this visit.
  }
  return result;
}

export async function saveSample(track: number, sample: StoredSample | null) {
  try {
    if (sample) await run('readwrite', (store) => store.put(sample, track));
    else await run('readwrite', (store) => store.delete(track));
  } catch {
    // Same as above: the sample still plays until the page reloads.
  }
}
