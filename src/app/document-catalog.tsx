"use client";
import { useState } from "react";
import { prepareFile, DocumentError, expiryStatus, MAX_DOCUMENT_NAME, type DocumentMeta, type Fields, type DocumentErrorCode } from "../lib/documents";
import { importDocument, editDocument, deleteDocument } from "../lib/taxonomy-store";
import type { Taxonomy } from "../lib/taxonomy";

const labels = {
  es: { title:"Documentos", add:"Importar documento", file:"Elegir archivo o foto", camera:"Tomar foto (si el dispositivo lo permite)", name:"Nombre del documento", category:"Categoría", sub:"Subcategoría", none:"Sin categoría", noSub:"Sin subcategoría", expiry:"Fecha de vencimiento (opcional)", save:"Guardar documento", cancel:"Cancelar", replace:"Reemplazar archivo", duplicatePrompt:"Ya existe un documento con ese nombre en esa ubicación. ¿Reemplazarlo?", keepExpiry:"Si dejás el vencimiento vacío, se conserva la fecha anterior. Para quitarla, editá el documento después.", remove:"Eliminar documento", edit:"Editar documento", confirm:"¿Eliminar este documento y su copia local?", empty:"No hay documentos.", notice:"Solo archivos ficticios: aún no hay cifrado, bloqueo ni respaldo. Importar crea una copia local, no modifica el original. PDF, Word (.doc/.docx), JPG, PNG, WebP; máximo 20 MiB por archivo.", saved:"Documento guardado.", deleted:"Documento eliminado.", invalidFile:"El archivo no tiene un formato compatible o no coincide con su extensión.", tooLarge:"El archivo supera 20 MiB.", invalidName:"Ingresá un nombre de 1 a 120 caracteres.", invalidDate:"Ingresá una fecha válida.", invalidCategory:"La categoría o subcategoría ya no está disponible.", duplicate:"Ya existe un documento con ese nombre en esa ubicación.", storage:"No se pudo leer o guardar el archivo. Verificá el espacio disponible; no se guardaron cambios.", notFound:"El documento ya no existe.", changed:"El documento cambió. Cancelá y volvé a cargar la lista.", status:{none:"Sin vencimiento",expired:"Vencido",today:"Vence hoy",soon:"Próximo a vencer",valid:"Vigente"} },
  en: { title:"Documents", add:"Import document", file:"Choose file or photo", camera:"Take photo (if supported by device)", name:"Document name", category:"Category", sub:"Subcategory", none:"Uncategorized", noSub:"No subcategory", expiry:"Expiration date (optional)", save:"Save document", cancel:"Cancel", replace:"Replace file", duplicatePrompt:"A document with that name already exists in that location. Replace it?", keepExpiry:"Leaving the expiration blank retains the previous date. To remove it, edit the document afterward.", remove:"Delete document", edit:"Edit document", confirm:"Delete this document and its local copy?", empty:"No documents.", notice:"Use synthetic files only: encryption, app lock and backup are not available. Import creates a local copy without changing the original. PDF, Word (.doc/.docx), JPG, PNG, WebP; maximum 20 MiB per file.", saved:"Document saved.", deleted:"Document deleted.", invalidFile:"The file is unsupported or does not match its extension.", tooLarge:"The file exceeds 20 MiB.", invalidName:"Enter a name of 1 to 120 characters.", invalidDate:"Enter a valid date.", invalidCategory:"The category or subcategory is no longer available.", duplicate:"A document with that name already exists in that location.", storage:"Could not read or save the file. Check available space; no changes were saved.", notFound:"The document no longer exists.", changed:"The document changed. Cancel and reload the list.", status:{none:"No expiration",expired:"Expired",today:"Expires today",soon:"Expiring soon",valid:"Valid"} },
} as const;
const blank = (): Fields => ({ name:"", categoryId:null, subcategoryId:null, expiryDate:null });
const accept = ".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp";
function localToday() {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
}

export default function DocumentCatalog({ language, taxonomy, docs, onChange, taxonomyBusy }: {
  language:"es"|"en"; taxonomy:Taxonomy; docs:DocumentMeta[];
  onChange:(result:{taxonomy:Taxonomy;documents:DocumentMeta[]})=>void; taxonomyBusy:boolean;
}) {
  const copy = labels[language];
  const [mode,setMode] = useState<"import"|"edit"|null>(null);
  const [fields,setFields] = useState<Fields>(blank);
  const [file,setFile] = useState<File|null>(null);
  const [editing,setEditing] = useState<DocumentMeta|null>(null);
  const [conflict,setConflict] = useState<DocumentMeta|null>(null);
  const [removal,setRemoval] = useState<DocumentMeta|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState<DocumentErrorCode|null>(null);
  const [message,setMessage] = useState<"saved"|"deleted"|null>(null);
  function reset() { setMode(null); setFile(null); setEditing(null); setConflict(null); setRemoval(null); setError(null); }
  function start(doc?:DocumentMeta) {
    reset(); setMessage(null); setMode(doc ? "edit":"import");
    setFields(doc ? {name:doc.name, categoryId:doc.categoryId, subcategoryId:doc.subcategoryId, expiryDate:doc.expiryDate} : blank());
    if(doc) setEditing(doc);
  }
  function choose(next:File|null) {
    setFile(next); setConflict(null); setError(null);
    if(next) setFields(old => ({...old, name:old.name || next.name.replace(/\.[^.]+$/, "").slice(0,MAX_DOCUMENT_NAME)}));
  }
  function update(next:Partial<Fields>) { setFields(old=>({...old,...next})); setConflict(null); setError(null); }
  async function save(event:{preventDefault:()=>void}, approved?:DocumentMeta) {
    event.preventDefault(); if(busy || taxonomyBusy) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      if(mode==="edit" && editing) {
        onChange(await editDocument(editing.id,editing.revision,fields));
      } else {
        if(!file) throw new DocumentError("invalidFile");
        const result=await importDocument(fields,await prepareFile(file),approved);
        if(result.conflict) { setConflict(result.conflict); return; }
        onChange(result);
      }
      reset(); setMessage("saved");
    } catch(cause) { setError(cause instanceof DocumentError?cause.code:"storage"); }
    finally {setBusy(false);}
  }
  async function remove() {
    if(!removal || busy || taxonomyBusy) return;
    setBusy(true); setError(null); setMessage(null);
    try {onChange(await deleteDocument(removal.id,removal.revision)); reset(); setMessage("deleted");}
    catch(cause) {setError(cause instanceof DocumentError?cause.code:"storage");}
    finally {setBusy(false);}
  }
  const disabled = busy || taxonomyBusy;
  return <section className="panel" aria-labelledby="documents-heading">
    <h2 id="documents-heading">{copy.title}</h2>
    <p className="notice">{copy.notice}</p>
    <button className="primary" type="button" disabled={disabled} onClick={()=>start()}>+ {copy.add}</button>
    {message && <p role="status" className="success">{copy[message]}</p>}
    {error && <p role="alert" className="error">{copy[error]}</p>}
    {mode && <form onSubmit={event=>void save(event)}>
      <h3>{mode==="edit"?copy.edit:copy.add}</h3>
      {mode==="import" && <>
        <label htmlFor="document-file">{copy.file}</label>
        <input id="document-file" type="file" accept={accept} disabled={disabled} onChange={e=>choose(e.target.files?.[0]??null)}/>
        <label htmlFor="document-camera">{copy.camera}</label>
        <input id="document-camera" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={disabled} onChange={e=>choose(e.target.files?.[0]??null)}/>
        {file && <p>{file.name} · {(file.size/1024).toFixed(1)} KiB</p>}
      </>}
      <label htmlFor="document-name">{copy.name}</label>
      <input id="document-name" required maxLength={MAX_DOCUMENT_NAME} value={fields.name} disabled={disabled} onChange={e=>update({name:e.target.value})}/>
      <label htmlFor="document-category">{copy.category}</label>
      <select id="document-category" value={fields.categoryId??""} disabled={disabled} onChange={e=>update({categoryId:e.target.value||null,subcategoryId:null})}>
        <option value="">{copy.none}</option>{taxonomy.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <label htmlFor="document-sub">{copy.sub}</label>
      <select id="document-sub" value={fields.subcategoryId??""} disabled={disabled||!fields.categoryId} onChange={e=>update({subcategoryId:e.target.value||null})}>
        <option value="">{copy.noSub}</option>{taxonomy.subcategories.filter(s=>s.categoryId===fields.categoryId).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <label htmlFor="document-expiry">{copy.expiry}</label>
      <input id="document-expiry" type="date" value={fields.expiryDate??""} disabled={disabled} onChange={e=>update({expiryDate:e.target.value||null})}/>
      {conflict && <div role="alert"><p>{copy.duplicatePrompt} <strong>{conflict.name}</strong></p><p>{copy.keepExpiry}</p>
        <button className="danger" type="button" disabled={disabled} onClick={event=>void save(event,conflict)}>{copy.replace}</button>
      </div>}
      <div className="actions"><button className="primary" type="submit" disabled={disabled||!!conflict}>{copy.save}</button><button type="button" disabled={disabled} onClick={reset}>{copy.cancel}</button></div>
    </form>}
    {removal && <div><p>{copy.confirm} <strong>{removal.name}</strong></p><div className="actions"><button className="danger" type="button" disabled={disabled} onClick={()=>void remove()}>{copy.remove}</button><button type="button" disabled={disabled} onClick={reset}>{copy.cancel}</button></div></div>}
    {docs.length===0 && <p>{copy.empty}</p>}
    <ul className="subcategories">{[...docs].sort((a,b)=>a.name.localeCompare(b.name,language)).map(doc=><li key={doc.id}>
      <div><strong>{doc.name}</strong><p>{doc.format.toUpperCase()} · {(doc.size/1024).toFixed(1)} KiB</p>
      <p>{taxonomy.categories.find(c=>c.id===doc.categoryId)?.name??copy.none}{doc.subcategoryId ? " / "+(taxonomy.subcategories.find(s=>s.id===doc.subcategoryId)?.name??""):""}</p>
      <p>{copy.status[expiryStatus(doc.expiryDate,localToday())]}{doc.expiryDate ? " · "+doc.expiryDate:""}</p></div>
      <div className="actions"><button type="button" disabled={disabled} aria-label={copy.edit+": "+doc.name} onClick={()=>start(doc)}>{copy.edit}</button><button type="button" disabled={disabled} aria-label={copy.remove+": "+doc.name} onClick={()=>{reset();setRemoval(doc);setMessage(null);}}>{copy.remove}</button></div>
    </li>)}</ul>
  </section>;
}
