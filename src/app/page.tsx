"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  MAX_NAME_LENGTH, TaxonomyError, emptyTaxonomy,
  type Change, type Taxonomy, type TaxonomyErrorCode,
} from "../lib/taxonomy";
import { loadCatalog, saveChange } from "../lib/taxonomy-store";
import type { DocumentMeta } from "../lib/documents";
import DocumentCatalog from "./document-catalog";

const words = {
  es: {
    language: "Idioma", title: "Categorías", intro: "Organizá tus documentos en categorías y subcategorías.",
    privacy: "Organizá tus archivos y encontralos cuando los necesités.",
    offline: "Funciona sin conexión. Las categorías se guardan en este dispositivo.",
    loading: "Cargando categorías…", retry: "Volver a intentar",
    newCategory: "Nueva categoría", editCategory: "Editar categoría", newSubcategory: "Nueva subcategoría",
    editSubcategory: "Editar subcategoría", edit: "Editar", remove: "Eliminar", save: "Guardar", cancel: "Cancelar",
    name: "Nombre", parent: "Categoría", empty: "Todavía no tenés categorías. Creá la primera.",
    noSubcategories: "Sin subcategorías", uncategorized: "Sin categoría",
    uncategorizedInfo: "Documentos sin clasificación.",
    notEmptyInfo: "Mové o eliminá sus subcategorías antes de eliminar esta categoría.",
    confirmTitle: "¿Eliminar?", confirm: "Confirmá la eliminación de", saved: "Cambios guardados.",
    invalidName: "Ingresá un nombre válido de 1 a 80 caracteres, sin saltos ni caracteres de control.",
    duplicateName: "Ese nombre ya existe en este nivel.", reservedName: "Ese nombre está reservado.", limit: "Se alcanzó el límite de categorías o subcategorías.",
    notFound: "El elemento ya no existe. Volvé a cargar.", notEmpty: "Mové o eliminá las subcategorías y documentos primero.",
    storage: "No se pudo acceder al almacenamiento. No se guardaron los cambios. Volvé a intentar.",
  },
  en: {
    language: "Language", title: "Categories", intro: "Organize your documents into categories and subcategories.",
    privacy: "Organize your files and find them when needed.",
    offline: "Works offline. Categories are stored on this device.",
    loading: "Loading categories…", retry: "Try again",
    newCategory: "New category", editCategory: "Edit category", newSubcategory: "New subcategory",
    editSubcategory: "Edit subcategory", edit: "Edit", remove: "Delete", save: "Save", cancel: "Cancel",
    name: "Name", parent: "Category", empty: "No categories yet. Create your first one.",
    noSubcategories: "No subcategories", uncategorized: "Uncategorized",
    uncategorizedInfo: "Documents without classification.",
    notEmptyInfo: "Move or delete the subcategories before deleting this category.",
    confirmTitle: "Delete?", confirm: "Confirm deletion of", saved: "Changes saved.",
    invalidName: "Enter a valid name of 1 to 80 characters without line breaks or control characters.",
    duplicateName: "That name already exists at this level.", reservedName: "That name is reserved.", limit: "The category or subcategory limit has been reached.",
    notFound: "This item no longer exists. Reload the list.", notEmpty: "Move or delete the subcategories and documents first.",
    storage: "Could not access storage. Changes were not saved. Please try again.",
  },
} as const;

type Editor = { type: "category" | "subcategory"; id?: string; name: string; categoryId: string };
type Removal = { type: "category" | "subcategory"; id: string; name: string };

export default function Home() {
  const [language, setLanguage] = useState<"es" | "en">("es");
  const [taxonomy, setTaxonomy] = useState<Taxonomy>(emptyTaxonomy);
  const [docs, setDocs] = useState<DocumentMeta[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TaxonomyErrorCode | null>(null);
  const [saved, setSaved] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const copy = words[language];

  useEffect(() => {
    let active = true;
    loadCatalog().then(
      data => { if (active) { setTaxonomy(data.taxonomy); setDocs(data.documents); setLoaded(true); } },
      () => { if (active) setError("storage"); },
    );
    return () => { active = false; };
  }, []);

  const editing = editor !== null;
  const confirming = removal !== null;
  useEffect(() => {
    if (editing) {
      const input = document.getElementById("category-name");
      input?.scrollIntoView({ block: "center" });
      input?.focus({ preventScroll: true });
    } else if (confirming) {
      const heading = document.getElementById("delete-heading");
      heading?.scrollIntoView({ block: "center" });
      heading?.focus({ preventScroll: true });
    }
  }, [editing, confirming]);

  function changeLanguage(next: "es" | "en") {
    setLanguage(next);
    document.documentElement.lang = next;
  }

  async function retryLoad() {
    setBusy(true);
    setError(null);
    try { const data=await loadCatalog(); setTaxonomy(data.taxonomy); setDocs(data.documents); setLoaded(true); }
    catch { setError("storage"); }
    finally { setBusy(false); }
  }

  function openEditor(next: Editor) {
    setEditor(next);
    setRemoval(null);
    setError(null);
    setSaved(false);
  }

  const canCreateCategory = loaded && !busy && !editing && !confirming;
  function createCategory() {
    if (!canCreateCategory) return;
    openEditor({ type: "category", name: "", categoryId: "" });
  }

  function openRemoval(next: Removal) {
    setRemoval(next);
    setEditor(null);
    setError(null);
    setSaved(false);
  }

  async function mutate(change: Change) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await saveChange(change);
      const data=await loadCatalog(); setTaxonomy(data.taxonomy); setDocs(data.documents);
      setEditor(null);
      setRemoval(null);
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof TaxonomyError ? cause.code : "storage");
    } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const { type, id, name, categoryId } = editor;
    if (type === "category") {
      void mutate(id ? { kind: "renameCategory", id, name } : { kind: "createCategory", name });
    } else {
      void mutate(id ? { kind: "editSubcategory", id, categoryId, name } : { kind: "createSubcategory", categoryId, name });
    }
  }

  function cancelAction() {
    setEditor(null); setRemoval(null); setError(null);
  }

  const categories = [...taxonomy.categories].sort((a, b) => a.name.localeCompare(b.name, language));
  const formTitle = editor?.type === "subcategory"
    ? (editor.id ? copy.editSubcategory : copy.newSubcategory)
    : (editor?.id ? copy.editCategory : copy.newCategory);

  return (
    <main className="shell">
      <header className="app-header">
        <strong>Handy Docs</strong>
        <div className="header-actions">
        <button className="primary header-create" type="button" aria-label={copy.newCategory} title={copy.newCategory} disabled={!canCreateCategory} onClick={createCategory}>
          <span aria-hidden="true">+</span>
        </button>
        <nav aria-label={copy.language}>
          <button type="button" lang="es" aria-pressed={language === "es"} onClick={() => changeLanguage("es")}>ES</button>
          <button type="button" lang="en" aria-pressed={language === "en"} onClick={() => changeLanguage("en")}>EN</button>
        </nav>
        </div>
      </header>
      <section className="panel intro">
        <h1>{copy.title}</h1>
        <p>{copy.intro}</p>
        <p className="notice">{copy.privacy}</p>
        <p className="muted">{copy.offline}</p>
        {loaded && <button className="primary" type="button" disabled={!canCreateCategory} onClick={createCategory}>+ {copy.newCategory}</button>}
      </section>
      {!loaded && <section className="panel">
        {error ? <><p role="alert">{copy[error]}</p><button type="button" disabled={busy} onClick={() => void retryLoad()}>{copy.retry}</button></> : <p role="status">{copy.loading}</p>}
      </section>}
      {loaded && <>
        <DocumentCatalog language={language} taxonomy={taxonomy} docs={docs} taxonomyBusy={busy} onChange={data=>{setTaxonomy(data.taxonomy);setDocs(data.documents);}} />
        {saved && <p role="status" className="success">{copy.saved}</p>}
        {editor && <section className="panel" aria-labelledby="editor-heading">
          <h2 id="editor-heading">{formTitle}</h2>
          <form onSubmit={submit}>
            <label htmlFor="category-name">{copy.name}</label>
            <input id="category-name" name="name" value={editor.name} required maxLength={MAX_NAME_LENGTH}
              disabled={busy} onChange={event => setEditor({ ...editor, name: event.target.value })} />
            {editor.type === "subcategory" && <>
              <label htmlFor="category-parent">{copy.parent}</label>
              <select id="category-parent" value={editor.categoryId} disabled={busy} required
                onChange={event => setEditor({ ...editor, categoryId: event.target.value })}>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </>}
            {error && <p role="alert" className="error">{copy[error]}</p>}
            <div className="actions"><button className="primary" disabled={busy} type="submit">{copy.save}</button>
              <button disabled={busy} type="button" onClick={cancelAction}>{copy.cancel}</button></div>
          </form>
        </section>}
        {removal && <section className="panel" aria-labelledby="delete-heading">
          <h2 id="delete-heading" tabIndex={-1}>{copy.confirmTitle}</h2>
          <p>{copy.confirm} <strong>{removal.name}</strong>.</p>
          {error && <p role="alert" className="error">{copy[error]}</p>}
          <div className="actions">
            <button className="danger" disabled={busy} type="button" onClick={() => void mutate({
              kind: removal.type === "category" ? "deleteCategory" : "deleteSubcategory", id: removal.id,
            })}>{copy.remove}</button>
            <button disabled={busy} type="button" onClick={cancelAction}>{copy.cancel}</button>
          </div>
        </section>}
        {error && !editor && !removal && <p role="alert" className="error">{copy[error]}</p>}
        <section className="panel uncategorized">
          <h2>{copy.uncategorized}</h2>
          <p className="muted">{copy.uncategorizedInfo}</p>
        </section>
        {categories.length === 0 && <p className="empty">{copy.empty}</p>}
        {categories.map(category => {
          const subs = taxonomy.subcategories.filter(s => s.categoryId === category.id)
            .sort((a, b) => a.name.localeCompare(b.name, language));
          return <section className="panel category" key={category.id} aria-label={category.name}>
            <h2>{category.name}</h2>
            <div className="actions">
              <button type="button" disabled={busy} aria-label={copy.edit + ": " + category.name} onClick={() => openEditor({ type: "category", id: category.id, name: category.name, categoryId: "" })}>{copy.edit}</button>
              <button type="button" disabled={busy || subs.length > 0 || docs.some(d=>d.categoryId===category.id)} aria-label={copy.remove + ": " + category.name} onClick={() => openRemoval({ type: "category", id: category.id, name: category.name })}>{copy.remove}</button>
              <button className="primary" type="button" disabled={busy} aria-label={copy.newSubcategory + ": " + category.name}
                onClick={() => openEditor({ type: "subcategory", name: "", categoryId: category.id })}>+ {copy.newSubcategory}</button>
            </div>
            {subs.length > 0 ? <ul className="subcategories">
              {subs.map(sub => <li key={sub.id}>
                <span>{sub.name}</span>
                <div className="actions">
                  <button type="button" disabled={busy} aria-label={copy.edit + ": " + category.name + " / " + sub.name}
                    onClick={() => openEditor({ type: "subcategory", id: sub.id, name: sub.name, categoryId: sub.categoryId })}>{copy.edit}</button>
                  <button type="button" disabled={busy || docs.some(d=>d.subcategoryId===sub.id)} aria-label={copy.remove + ": " + category.name + " / " + sub.name}
                    onClick={() => openRemoval({ type: "subcategory", id: sub.id, name: sub.name })}>{copy.remove}</button>
                </div>
              </li>)}
            </ul> : <p className="muted">{copy.noSubcategories}</p>}
            {subs.length > 0 && <p className="muted small">{copy.notEmptyInfo}</p>}
          </section>;
        })}
      </>}
    </main>
  );
}
