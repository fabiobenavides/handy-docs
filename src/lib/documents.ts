const normalizedName = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ");
import type { Taxonomy } from "./taxonomy";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_DOCUMENT_NAME = 120;
export type Format = "pdf" | "doc" | "docx" | "jpg" | "png" | "webp";
export type DocumentMeta = {
  id: string; revision: string; name: string; categoryId: string | null; subcategoryId: string | null;
  expiryDate: string | null; originalName: string; format: Format; size: number; createdAt: string; updatedAt: string;
};
export type Fields = Pick<DocumentMeta, "name" | "categoryId" | "subcategoryId" | "expiryDate">;
export type PreparedFile = { blob: Blob; originalName: string; format: Format; size: number };
export type DocumentErrorCode = "invalidFile" | "tooLarge" | "invalidName" | "invalidDate" | "invalidCategory" | "duplicate" | "storage" | "notFound" | "changed";
export class DocumentError extends Error {
  readonly code: DocumentErrorCode;
  constructor(code: DocumentErrorCode) { super(code); this.code = code; }
}
const expectedMime: Record<Format, string> = {
  pdf: "application/pdf", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg", png: "image/png", webp: "image/webp",
};
const bytesAt = (bytes: Uint8Array, offset: number, signature: number[]) => signature.every((byte, i) => bytes[offset + i] === byte);
const asciiAt = (bytes: Uint8Array, offset: number, text: string) => bytesAt(bytes, offset, Array.from(text, char => char.charCodeAt(0)));

function isDocx(bytes: Uint8Array): boolean {
  // Inspect bounded ZIP directory only. No extraction or execution; this is format screening, not malware validation.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 22 || !asciiAt(bytes, 0, "PK\x03\x04")) return false;
  for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 65557); at--) {
    if (!asciiAt(bytes, at, "PK\x05\x06") || at + 22 + view.getUint16(at + 20, true) !== bytes.length) continue;
    const count = view.getUint16(at + 10, true), size = view.getUint32(at + 12, true);
    let pos = view.getUint32(at + 16, true);
    if (view.getUint16(at + 4, true) || view.getUint16(at + 6, true) ||
        count !== view.getUint16(at + 8, true) || count > 10000 || pos + size !== at) return false;
    let content = false, word = false;
    for (let i = 0; i < count; i++) {
      if (pos + 46 > at || !asciiAt(bytes, pos, "PK\x01\x02")) return false;
      const len = view.getUint16(pos + 28, true), extra = view.getUint16(pos + 30, true), comment = view.getUint16(pos + 32, true);
      if (pos + 46 + len + extra + comment > at) return false;
      const local = view.getUint32(pos + 42, true);
      if (local + 30 > pos || !asciiAt(bytes, local, "PK\x03\x04")) return false;
      const nameAt = pos + 46;
      if (len === 19 && asciiAt(bytes, nameAt, "[Content_Types].xml")) content = true;
      if (len === 17 && asciiAt(bytes, nameAt, "word/document.xml")) word = true;
      pos += 46 + len + extra + comment;
    }
    return pos === at && content && word;
  }
  return false;
}
export function matchesFormat(bytes: Uint8Array, format: Format): boolean {
  switch (format) {
    case "pdf": return asciiAt(bytes, 0, "%PDF-") && bytes.length >= 8;
    case "doc": return bytes.length >= 512 && bytesAt(bytes, 0, [208,207,17,224,161,177,26,225]);
    case "docx": return isDocx(bytes);
    case "jpg": return bytes.length >= 4 && bytesAt(bytes, 0, [255,216,255]) && bytesAt(bytes, bytes.length - 2, [255,217]);
    case "png": return bytes.length >= 33 && bytesAt(bytes, 0, [137,80,78,71,13,10,26,10]) && asciiAt(bytes, 12, "IHDR");
    case "webp": return bytes.length >= 20 && asciiAt(bytes, 0, "RIFF") && asciiAt(bytes, 8, "WEBP") &&
      new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true) + 8 === bytes.length;
  }
}
export async function prepareFile(file: File): Promise<PreparedFile> {
  const originalName = file.name.split(/[\\/]/).pop() ?? "";
  const ext = originalName.split(".").pop()?.toLowerCase();
  const format = (ext === "jpeg" ? "jpg" : ext) as Format;
  if (!originalName || originalName.length > 255 || [...originalName].some(c => c.charCodeAt(0) < 32) ||
      !Object.hasOwn(expectedMime, format) || file.size === 0) throw new DocumentError("invalidFile");
  if (file.size > MAX_FILE_BYTES) throw new DocumentError("tooLarge");
  if (file.type && file.type !== "application/octet-stream" && file.type !== expectedMime[format]) throw new DocumentError("invalidFile");
  let buffer: ArrayBuffer;
  try { buffer = await file.arrayBuffer(); } catch { throw new DocumentError("storage"); }
  if (buffer.byteLength !== file.size || !matchesFormat(new Uint8Array(buffer), format)) throw new DocumentError("invalidFile");
  return { blob: new Blob([buffer], { type: expectedMime[format] }), originalName, format, size: buffer.byteLength };
}
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
export function checkedFields(fields: Fields, taxonomy: Taxonomy): Fields {
  const name = normalizedName(fields.name);
  if (!name || name.length > MAX_DOCUMENT_NAME || [...fields.name].some(c => c.charCodeAt(0) < 32)) throw new DocumentError("invalidName");
  if (fields.expiryDate !== null && !validDate(fields.expiryDate)) throw new DocumentError("invalidDate");
  if ((fields.categoryId !== null && !taxonomy.categories.some(c => c.id === fields.categoryId)) ||
      (fields.subcategoryId !== null && !taxonomy.subcategories.some(s => s.id === fields.subcategoryId && s.categoryId === fields.categoryId))) {
    throw new DocumentError("invalidCategory");
  }
  return { ...fields, name };
}
export function duplicateOf(docs: DocumentMeta[], fields: Fields, except?: string) {
  return docs.find(d => d.id !== except && d.categoryId === fields.categoryId && d.subcategoryId === fields.subcategoryId &&
    normalizedName(d.name).toLowerCase() === normalizedName(fields.name).toLowerCase());
}
export function expiryStatus(expiryDate: string | null, today: string) {
  if (!expiryDate) return "none" as const;
  if (expiryDate < today) return "expired" as const;
  if (expiryDate === today) return "today" as const;
  const days = (Date.parse(expiryDate) - Date.parse(today)) / 86400000;
  return days <= 30 ? "soon" as const : "valid" as const;
}

/** Import leaves an existing expiration unchanged when the replacement form is blank.
 * Clearing metadata intentionally is handled by editDocument, not by import. */
export function importExpiryDate(requested: string | null, existing?: Pick<DocumentMeta, "expiryDate">): string | null {
  return requested ?? existing?.expiryDate ?? null;
}
