"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { DocumentMeta } from "../lib/documents";
import { readDocumentBytes } from "../lib/taxonomy-store";
import { downloadDocument, isAndroid, openExternally } from "../lib/open-document";

const copy = {
 es:{close:"Cerrar vista previa",loading:"Abriendo documento…",previous:"Anterior",next:"Siguiente",of:"de",open:"Abrir con otra aplicación",download:"Descargar copia",word:"Para ver Word, elegí una aplicación compatible.",error:"No se pudo mostrar el archivo. Podés intentar abrirlo con otra aplicación o volver a la lista.",noViewer:"No hay una aplicación compatible instalada. Instalá una que pueda abrir este formato.",openError:"No se pudo preparar la copia temporal. Verificá el espacio disponible e intentá de nuevo.",cacheFull:"La caché temporal está llena. Intentá más tarde.",externalHint:"La aplicación seleccionada puede guardar su propia copia.",page:"Página",rendering:"Cargando página…"},
 en:{close:"Close preview",loading:"Opening document…",previous:"Previous",next:"Next",of:"of",open:"Open with another app",download:"Download copy",word:"Choose a compatible app to view Word files.",error:"The file could not be displayed. Try opening it with another app or return to the list.",noViewer:"No compatible viewer is installed. Install an app that opens this format.",openError:"Could not prepare the temporary copy. Check available space and retry.",cacheFull:"Temporary cache is full. Try again later.",externalHint:"The selected app may save its own copy.",page:"Page",rendering:"Loading page…"},
} as const;

export default function DocumentPreview({doc,language,onClose}:{doc:DocumentMeta;language:"es"|"en";onClose:()=>void}){
 const t=copy[language];
 const [blob,setBlob]=useState<Blob|null>(null),[url,setUrl]=useState<string|null>(null);
 const [pdf,setPdf]=useState<PDFDocumentProxy|null>(null),[page,setPage]=useState(1),[rendered,setRendered]=useState(0);
 const [failed,setFailed]=useState(false),[openError,setOpenError]=useState<"noViewer"|"openError"|"cacheFull"|null>(null),[busy,setBusy]=useState(false);
 const canvas=useRef<HTMLCanvasElement>(null),dialog=useRef<HTMLDivElement>(null);
 const android=isAndroid();
 useEffect(()=>{
   let current=true;let objectUrl:string|undefined;
   readDocumentBytes(doc.id,doc.revision).then(bytes=>{
     if(!current)return;setBlob(bytes);
     if(["jpg","png","webp"].includes(doc.format)){objectUrl=URL.createObjectURL(bytes);setUrl(objectUrl);}
   }).catch(()=>{if(current)setFailed(true);});
   dialog.current?.focus();
   const previousOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
   return()=>{current=false;document.body.style.overflow=previousOverflow;if(objectUrl)URL.revokeObjectURL(objectUrl)};
 },[doc.id,doc.revision,doc.format]);
 useEffect(()=>{
   if(!blob||doc.format!=="pdf")return;
   let active=true;let task:ReturnType<typeof import("pdfjs-dist")["getDocument"]>|undefined;
   void (async()=>{
     try {
       const lib=await import("pdfjs-dist/legacy/build/pdf.mjs");
       if(!active)return;
       const base=new URL("/pdf-assets/",window.location.origin).href;
       lib.GlobalWorkerOptions.workerSrc=base+"pdf.worker.min.mjs";
       const data=await blob.arrayBuffer();
       if(!active)return;
       task=lib.getDocument({data,cMapUrl:base+"cmaps/",cMapPacked:true,standardFontDataUrl:base+"standard_fonts/",wasmUrl:base+"wasm/",iccUrl:base+"iccs/",enableXfa:false,maxImageSize:16000000,canvasMaxAreaInBytes:16*1024*1024,stopAtErrors:true});
       const loaded=await task.promise;
       if(!active)return;
       if(loaded.numPages<1||loaded.numPages>1000)throw Error("Unsupported page count");
       setPdf(loaded);
     } catch {if(active)setFailed(true);}
   })();
   return()=>{active=false;void task?.destroy().catch(()=>{});};
 },[blob,doc.format]);
 useEffect(()=>{
   if(!pdf||!canvas.current)return;
   let active=true;let renderTask:ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]>|undefined;
   const target=canvas.current;
   void (async()=>{
     try {
       const pdfPage=await pdf.getPage(page);
       if(!active)return;
       const actual=pdfPage.getViewport({scale:1});
       const scale=Math.min(2,1800/Math.max(actual.width,actual.height),Math.sqrt(3000000/(actual.width*actual.height)));
       if(!Number.isFinite(scale)||scale<=0)throw Error("Invalid dimensions");
       const viewport=pdfPage.getViewport({scale});
       const temp=document.createElement("canvas");
       temp.width=Math.max(1,Math.floor(viewport.width));temp.height=Math.max(1,Math.floor(viewport.height));
       renderTask=pdfPage.render({canvas:temp,viewport,annotationMode:0});
       await renderTask.promise;
       if(!active)return;
       target.width=temp.width;target.height=temp.height;target.getContext("2d")?.drawImage(temp,0,0);
       temp.width=0;temp.height=0;pdfPage.cleanup();setRendered(page);
     }catch{if(active)setFailed(true);}
   })();
   return()=>{active=false;renderTask?.cancel();};
 },[pdf,page]);
 async function external(){
   if(!blob||busy)return;setBusy(true);setOpenError(null);
   try { if(android)await openExternally(doc,blob,t.open);else downloadDocument(doc,blob); }
   catch(error){const code=(error as {code?:string})?.code;setOpenError(code==="NO_VIEWER"?"noViewer":code==="CACHE_FULL"?"cacheFull":"openError");}
   finally{setBusy(false);}
 }
 return <div className="preview-overlay" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={doc.name}
   onKeyDown={e=>{if(e.key==="Escape"&&!busy)onClose();}}>
   <header><h2>{doc.name}</h2><button type="button" disabled={busy} onClick={onClose}>{t.close}</button></header>
   {blob&&<div className="actions"><button type="button" className="primary" disabled={busy} onClick={()=>void external()}>{android?t.open:t.download}</button></div>}
   {android&&blob&&<p className="small">{t.externalHint}</p>}
   {openError&&<p role="alert" className="error">{t[openError]}</p>}
   {failed?<p role="alert" className="error">{t.error}</p>:!blob?<p role="status">{t.loading}</p>:null}
   {!failed&&url&& /* Blob-only source, not an optimized remote image. */
     // eslint-disable-next-line @next/next/no-img-element
     <img className="preview-image" src={url} alt={doc.name} onError={()=>setFailed(true)}/>}
   {!failed&&doc.format==="pdf"&&<>
      {pdf&&<div className="actions" aria-label={t.page}>
       <button type="button" disabled={page<=1||rendered!==page} onClick={()=>setPage(p=>p-1)}>{t.previous}</button>
       <span role="status">{t.page} {page} {t.of} {pdf.numPages}</span>
       <button type="button" disabled={page>=pdf.numPages||rendered!==page} onClick={()=>setPage(p=>p+1)}>{t.next}</button>
      </div>}
      {rendered!==page&&<p role="status">{t.rendering}</p>}
      <canvas ref={canvas} className="preview-canvas" aria-label={t.page+" "+page} hidden={rendered!==page}/>
   </>}
   {!failed&&blob&&(doc.format==="doc"||doc.format==="docx")&&<p>{t.word}</p>}
 </div>;
}
