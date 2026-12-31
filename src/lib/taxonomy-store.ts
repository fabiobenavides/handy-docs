import { applyChange, emptyTaxonomy, readTaxonomy, TaxonomyError, type Change, type Taxonomy } from "./taxonomy";
import { checkedFields, duplicateOf, importExpiryDate, DocumentError, type DocumentMeta, type Fields, type PreparedFile } from "./documents";

const DB_NAME = "handy-docs-taxonomy";
const STORE = "catalog";
const KEY = "taxonomy";
const DOCS = "documents";
const BYTES = "document-bytes";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    let blocked = false;
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains(DOCS)) db.createObjectStore(DOCS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(BYTES)) db.createObjectStore(BYTES);
    };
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

type Catalog = { taxonomy: Taxonomy; documents: DocumentMeta[] };
type Mutation = (catalog: Catalog, tx: IDBTransaction) => Catalog;
async function transact(mutate?: Mutation): Promise<Catalog> {
  const db = await openDatabase();
  try {
    return await new Promise<Catalog>((resolve, reject) => {
      const tx = db.transaction([STORE, DOCS, BYTES], mutate ? "readwrite" : "readonly");
      const catReq = tx.objectStore(STORE).get(KEY);
      const docReq = tx.objectStore(DOCS).getAll();
      let result: Catalog;
      let error: unknown = new TaxonomyError("storage");
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(error);
      tx.onerror = () => reject(error);
      let processed = false;
      function ready() {
        if (processed || catReq.readyState !== "done" || docReq.readyState !== "done") return;
        processed = true;
        try {
          const current = { taxonomy: catReq.result === undefined ? emptyTaxonomy() : readTaxonomy(catReq.result), documents: docReq.result as DocumentMeta[] };
          result = mutate ? mutate(current, tx) : current;
        } catch (cause) { error = cause; tx.abort(); }
      }
      catReq.onsuccess = ready; docReq.onsuccess = ready;
    });
  } finally { db.close(); }
}
export const loadCatalog = () => transact();
export const loadTaxonomy = async () => (await transact()).taxonomy;
export const saveChange = async (change: Change) => (await transact((catalog, tx) => {
  const { taxonomy, documents } = catalog;
  if ((change.kind === "deleteCategory" && documents.some(d => d.categoryId === change.id)) ||
      (change.kind === "deleteSubcategory" && documents.some(d => d.subcategoryId === change.id))) throw new TaxonomyError("notEmpty");
  const next = applyChange(taxonomy, change, crypto.randomUUID(), new Date().toISOString());
  const updated = change.kind === "editSubcategory" ? documents.map(d => {
    if (d.subcategoryId !== change.id || d.categoryId === change.categoryId) return d;
    const doc = { ...d, categoryId: change.categoryId, revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
    tx.objectStore(DOCS).put(doc);
    return doc;
  }) : documents;
  tx.objectStore(STORE).put(next, KEY);
  return { taxonomy: next, documents: updated };
})).taxonomy;

export async function importDocument(fields: Fields, file: PreparedFile, approved?: Pick<DocumentMeta, "id" | "revision">) {
  // Query duplicate in the same write transaction; the earlier UI snapshot is not authoritative.
  let conflict: DocumentMeta | undefined;
  const result = await transact((catalog, tx) => {
    const checked = checkedFields(fields, catalog.taxonomy);
    const existing = duplicateOf(catalog.documents, checked);
    if (existing && (!approved || existing.id !== approved.id || existing.revision !== approved.revision)) {
      conflict = existing;
      return catalog;
    }
    if (approved && !existing) throw new DocumentError("changed");
    const now = new Date().toISOString();
    const doc: DocumentMeta = {
      ...checked, expiryDate: importExpiryDate(checked.expiryDate, existing), id: existing?.id ?? crypto.randomUUID(), revision: crypto.randomUUID(),
      originalName: file.originalName, format: file.format, size: file.size, createdAt: existing?.createdAt ?? now, updatedAt: now,
    };
    tx.objectStore(DOCS).put(doc);
    tx.objectStore(BYTES).put(file.blob, doc.id);
    return { ...catalog, documents: [...catalog.documents.filter(d => d.id !== doc.id), doc] };
  });
  return { ...result, conflict };
}

export const editDocument = (id: string, revision: string, fields: Fields) => transact((catalog, tx) => {
  const existing = catalog.documents.find(d => d.id === id);
  if (!existing) throw new DocumentError("notFound");
  if (existing.revision !== revision) throw new DocumentError("changed");
  const checked = checkedFields(fields, catalog.taxonomy);
  if (duplicateOf(catalog.documents, checked, id)) throw new DocumentError("duplicate");
  const doc = { ...existing, ...checked, revision: crypto.randomUUID(), updatedAt: new Date().toISOString() };
  tx.objectStore(DOCS).put(doc);
  return { ...catalog, documents: catalog.documents.map(d => d.id === id ? doc : d) };
});

export const deleteDocument = (id: string, revision: string) => transact((catalog, tx) => {
  const existing = catalog.documents.find(d => d.id === id);
  if (!existing) throw new DocumentError("notFound");
  if (existing.revision !== revision) throw new DocumentError("changed");
  tx.objectStore(DOCS).delete(id);
  tx.objectStore(BYTES).delete(id);
  return { ...catalog, documents: catalog.documents.filter(d => d.id !== id) };
});

// Read the current revision and its bytes in one transaction. Never mutate the catalog.
export async function readDocumentBytes(id:string, revision:string):Promise<Blob> {
  const db=await openDatabase();
  try {
    return await new Promise<Blob>((resolve,reject)=>{
      const tx=db.transaction([DOCS,BYTES],"readonly");
      const meta=tx.objectStore(DOCS).get(id), bytes=tx.objectStore(BYTES).get(id);
      tx.onabort=tx.onerror=()=>reject(new DocumentError("storage"));
      tx.oncomplete=()=>{
        if(!meta.result || meta.result.revision!==revision) { reject(new DocumentError("changed"));return; }
        if(!(bytes.result instanceof Blob) || bytes.result.size!==meta.result.size || bytes.result.size<1 || bytes.result.size>20*1024*1024) {
          reject(new DocumentError("storage"));return;
        }
        resolve(bytes.result);
      };
    });
  } finally {db.close();}
}
