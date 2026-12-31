export type Category = { id: string; name: string; createdAt: string; updatedAt: string };
export type Subcategory = Category & { categoryId: string };
export type Taxonomy = { version: 1; categories: Category[]; subcategories: Subcategory[] };
export type TaxonomyErrorCode = "invalidName" | "duplicateName" | "limit" | "notFound" | "notEmpty" | "reservedName" | "storage";
export class TaxonomyError extends Error {
  readonly code: TaxonomyErrorCode;
  constructor(code: TaxonomyErrorCode) {
    super(code);
    this.code = code;
  }
}

export const MAX_NAME_LENGTH = 80;
export const MAX_CATEGORIES = 200;
export const MAX_SUBCATEGORIES = 2000;

export function emptyTaxonomy(): Taxonomy {
  return { version: 1, categories: [], subcategories: [] };
}

export function normalizedName(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ");
}

function key(name: string): string {
  return normalizedName(name).toLowerCase();
}

function checkedName(value: string): string {
  const name = normalizedName(value);
  if (!name || name.length > MAX_NAME_LENGTH || [...value].some(char => { const code = char.charCodeAt(0); return code < 32 || (code >= 127 && code <= 159); })) {
    throw new TaxonomyError("invalidName");
  }
  return name;
}

function validEntry(value: unknown): value is Category {
  if (!value || typeof value !== "object") return false;
  const entry = value as Category;
  if (typeof entry.id !== "string" || !entry.id || typeof entry.name !== "string" ||
      typeof entry.createdAt !== "string" || !Number.isFinite(Date.parse(entry.createdAt)) ||
      typeof entry.updatedAt !== "string" || !Number.isFinite(Date.parse(entry.updatedAt))) return false;
  try { return checkedName(entry.name) === entry.name; }
  catch { return false; }
}

// Never silently recover corrupt or incompatible data by replacing it.
export function readTaxonomy(value: unknown): Taxonomy {
  if (!value || typeof value !== "object") throw new TaxonomyError("storage");
  const data = value as Taxonomy;
  if (data.version !== 1 || !Array.isArray(data.categories) || !Array.isArray(data.subcategories) ||
      data.categories.length > MAX_CATEGORIES || data.subcategories.length > MAX_SUBCATEGORIES ||
      !data.categories.every(validEntry) || !data.subcategories.every(validEntry)) {
    throw new TaxonomyError("storage");
  }
  const parentIds = new Set(data.categories.map(c => c.id));
  const allIds = [...data.categories, ...data.subcategories].map(c => c.id);
  if (new Set(allIds).size !== allIds.length ||
      new Set(data.categories.map(c => key(c.name))).size !== data.categories.length ||
      data.subcategories.some(s => !parentIds.has(s.categoryId)) ||
      new Set(data.subcategories.map(s => JSON.stringify([s.categoryId, key(s.name)]))).size !== data.subcategories.length) {
    throw new TaxonomyError("storage");
  }
  return data;
}

export type Change =
  | { kind: "createCategory"; name: string }
  | { kind: "renameCategory"; id: string; name: string }
  | { kind: "deleteCategory"; id: string }
  | { kind: "createSubcategory"; categoryId: string; name: string }
  | { kind: "editSubcategory"; id: string; categoryId: string; name: string }
  | { kind: "deleteSubcategory"; id: string };

export function applyChange(data: Taxonomy, change: Change, newId: string, now: string): Taxonomy {
  const { categories, subcategories } = readTaxonomy(data);
  const findCategory = (id: string) => {
    const match = categories.find(c => c.id === id);
    if (!match) throw new TaxonomyError("notFound");
    return match;
  };
  const findSubcategory = (id: string) => {
    const match = subcategories.find(c => c.id === id);
    if (!match) throw new TaxonomyError("notFound");
    return match;
  };
  const categoryName = (value: string, except?: string) => {
    const name = checkedName(value);
    if (["uncategorized", "sin categoría"].includes(key(name))) throw new TaxonomyError("reservedName");
    if (categories.some(c => c.id !== except && key(c.name) === key(name))) throw new TaxonomyError("duplicateName");
    return name;
  };
  const subcategoryName = (parent: string, value: string, except?: string) => {
    findCategory(parent);
    const name = checkedName(value);
    if (subcategories.some(c => c.id !== except && c.categoryId === parent && key(c.name) === key(name))) {
      throw new TaxonomyError("duplicateName");
    }
    return name;
  };
  let next: Taxonomy;
  switch (change.kind) {
    case "createCategory":
      if (categories.length >= MAX_CATEGORIES) throw new TaxonomyError("limit");
      next = { ...data, categories: [...categories, { id: newId, name: categoryName(change.name), createdAt: now, updatedAt: now }] };
      break;
    case "renameCategory":
      findCategory(change.id);
      next = { ...data, categories: categories.map(c => c.id === change.id ? { ...c, name: categoryName(change.name, change.id), updatedAt: now } : c) };
      break;
    case "deleteCategory":
      findCategory(change.id);
      if (subcategories.some(s => s.categoryId === change.id)) throw new TaxonomyError("notEmpty");
      next = { ...data, categories: categories.filter(c => c.id !== change.id) };
      break;
    case "createSubcategory":
      if (subcategories.length >= MAX_SUBCATEGORIES) throw new TaxonomyError("limit");
      next = { ...data, subcategories: [...subcategories, { id: newId, categoryId: change.categoryId, name: subcategoryName(change.categoryId, change.name), createdAt: now, updatedAt: now }] };
      break;
    case "editSubcategory":
      findSubcategory(change.id);
      next = { ...data, subcategories: subcategories.map(s => s.id === change.id ? { ...s, categoryId: change.categoryId, name: subcategoryName(change.categoryId, change.name, change.id), updatedAt: now } : s) };
      break;
    case "deleteSubcategory":
      findSubcategory(change.id);
      next = { ...data, subcategories: subcategories.filter(s => s.id !== change.id) };
      break;
  }
  return readTaxonomy(next);
}
