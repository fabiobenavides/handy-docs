import test from "node:test";
import assert from "node:assert/strict";
import { prepareFile, checkedFields, duplicateOf, importExpiryDate, expiryStatus, MAX_FILE_BYTES } from "../src/lib/documents.ts";
const file=(bytes,name,type)=>new File([bytes],name,{type});
test("accepts supported signature, rejects mismatches and oversized files",async()=>{
 const pdf=await prepareFile(file("%PDF-1.7\n","example.pdf","application/pdf"));
 assert.equal(pdf.format,"pdf");assert.equal(pdf.blob.size,pdf.size);
 await assert.rejects(()=>prepareFile(file("invalid","bad.pdf","application/pdf")),e=>e.code==="invalidFile");
 await assert.rejects(()=>prepareFile(file("%PDF-1.7","bad.png","image/png")),e=>e.code==="invalidFile");
 await assert.rejects(()=>prepareFile(file(new Uint8Array(MAX_FILE_BYTES+1),"big.pdf","application/pdf")),e=>e.code==="tooLarge");
 const png=new Uint8Array(33);png.set([137,80,78,71,13,10,26,10]);png.set([73,72,68,82],12);
 assert.equal((await prepareFile(file(png,"photo.png","image/png"))).format,"png");
});
const taxonomy={version:1,categories:[{id:"c"}],subcategories:[{id:"s",categoryId:"c"}]};
const fields={name:"  My  file ",categoryId:null,subcategoryId:null,expiryDate:null};
test("optional expiry, valid date, and category relation",()=>{
 assert.equal(checkedFields(fields,taxonomy).name,"My file");
 assert.throws(()=>checkedFields({...fields,expiryDate:"2026-02-30"},taxonomy),e=>e.code==="invalidDate");
 assert.throws(()=>checkedFields({...fields,subcategoryId:"s"},taxonomy),e=>e.code==="invalidCategory");
 assert.equal(checkedFields({...fields,categoryId:"c",subcategoryId:"s",expiryDate:"2028-02-29"},taxonomy).expiryDate,"2028-02-29");
});
test("duplicate normalized by category and subcategory incl uncategorized",()=>{
 const docs=[{...fields,name:"MY FILE",id:"one"},{...fields,categoryId:"c",subcategoryId:"s",name:"My file",id:"two"}];
 assert.equal(duplicateOf(docs,fields).id,"one");assert.equal(duplicateOf(docs,{...fields,categoryId:"c",subcategoryId:"s"}).id,"two");
 assert.equal(duplicateOf(docs,{...fields,categoryId:"c"}),undefined);assert.equal(duplicateOf(docs,fields,"one"),undefined);
});
test("calendar expiration states",()=>{
 assert.equal(expiryStatus(null,"2026-12-31"),"none");assert.equal(expiryStatus("2026-12-31","2026-12-31"),"today");assert.equal(expiryStatus("2026-12-30","2026-12-31"),"expired");assert.equal(expiryStatus("2027-01-30","2026-12-31"),"soon");assert.equal(expiryStatus("2027-01-31","2026-12-31"),"valid");
});

test("replacement with a blank expiry preserves the existing date; a new explicit date takes precedence",()=>{
 const existing={expiryDate:"2028-02-29"};
 assert.equal(importExpiryDate(null,existing),"2028-02-29");
 assert.equal(importExpiryDate("2029-03-01",existing),"2029-03-01");
 assert.equal(importExpiryDate(null,{expiryDate:null}),null);
 assert.equal(importExpiryDate(null),null);
 assert.equal(importExpiryDate("2029-03-01"),"2029-03-01");
 // Metadata edits deliberately permit null, unlike blank replacement imports.
 assert.equal(checkedFields({...fields,expiryDate:null},taxonomy).expiryDate,null);
});
