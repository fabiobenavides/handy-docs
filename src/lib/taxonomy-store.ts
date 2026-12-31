import { applyChange, emptyTaxonomy, readTaxonomy, TaxonomyError, type Change, type Taxonomy } from "./taxonomy";

const DB_NAME = "handy-docs-taxonomy";
const STORE = "catalog";
const KEY = "taxonomy";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    let blocked = false;
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    request.onerror = () => reject(new TaxonomyError("storage"));
    request.onblocked = () => { blocked = true; reject(new TaxonomyError("storage")); };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) { db.close(); return; }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

async function transact(change?: Change): Promise<Taxonomy> {
  let db: IDBDatabase;
  try { db = await openDatabase(); }
  catch { throw new TaxonomyError("storage"); }
  try {
    return await new Promise<Taxonomy>((resolve, reject) => {
      const tx = db.transaction(STORE, change ? "readwrite" : "readonly");
      const store = tx.objectStore(STORE);
      const request = store.get(KEY);
      let result: Taxonomy;
      let error: unknown = new TaxonomyError("storage");
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(error);
      tx.onerror = () => reject(error);
      request.onsuccess = () => {
        try {
          const current = request.result === undefined ? emptyTaxonomy() : readTaxonomy(request.result);
          result = change ? applyChange(current, change, crypto.randomUUID(), new Date().toISOString()) : current;
          if (change) store.put(result, KEY);
        } catch (cause) {
          error = cause;
          tx.abort();
        }
      };
    });
  } catch (cause) {
    if (cause instanceof TaxonomyError) throw cause;
    throw new TaxonomyError("storage");
  } finally { db.close(); }
}

export const loadTaxonomy = () => transact();
export const saveChange = (change: Change) => transact(change);
