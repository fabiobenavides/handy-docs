import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

// The pinned PDF.js worker and font data are bundled locally, not loaded from a CDN.
const from=resolve("node_modules","pdfjs-dist");
const to=resolve("public","pdf-assets");
await rm(to,{recursive:true,force:true});
await mkdir(to,{recursive:true});
await cp(resolve(from,"legacy/build/pdf.worker.min.mjs"),resolve(to,"pdf.worker.min.mjs"));
for(const dir of ["cmaps","standard_fonts","wasm","iccs"]) await cp(resolve(from,dir),resolve(to,dir),{recursive:true});
await cp(resolve(from,"LICENSE"),resolve(to,"LICENSE"));
