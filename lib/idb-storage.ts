
export class IDBStorage {
  private dbName = 'MedScanDB';
  private storeName = 'keyval'; // Generic store
  private version = 1;

  private async getDB(): Promise<IDBDatabase> {
    if (typeof window === 'undefined') {
        throw new Error("IDB only available in browser");
    }
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);
      request.onerror = () => reject(request.error || new Error("Unknown IDB Error"));
      request.onsuccess = () => resolve(request.result);
      request.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
            db.createObjectStore(this.storeName); 
        }
      };
    });
  }

  async set(key: string, value: any): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readwrite');
        const store = tx.objectStore(this.storeName);
        const req = store.put(value, key);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
        });
    } catch (e) {
        console.error("IDB Set Error:", e);
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (typeof window === 'undefined') return null;
      try {
        const db = await this.getDB();
        return new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readonly');
        const store = tx.objectStore(this.storeName);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result !== undefined ? req.result : null); // IDB returns undefined if missing
        req.onerror = () => reject(req.error);
        });
      } catch (e) { 
          console.error("IDB Get Error:", e);
          return null; 
      }
  }
}

export const idbStorage = new IDBStorage();
