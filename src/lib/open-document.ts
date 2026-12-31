import { Capacitor, registerPlugin } from "@capacitor/core";
import { MAX_FILE_BYTES, type DocumentMeta } from "./documents";

interface HandyOpenPlugin {
  begin(options:{format:string;size:number}):Promise<{session:string}>;
  append(options:{session:string;data:string}):Promise<void>;
  finish(options:{session:string;title:string}):Promise<void>;
  cancel(options:{session:string}):Promise<void>;
}
const native = registerPlugin<HandyOpenPlugin>("HandyOpen");
export const isAndroid = () => Capacitor.getPlatform() === "android";
export async function openExternally(meta:DocumentMeta, blob:Blob, title:string) {
  if (!isAndroid() || !Capacitor.isPluginAvailable("HandyOpen")) throw new Error("OPEN_FAILED");
  if (blob.size !== meta.size || blob.size < 1 || blob.size > MAX_FILE_BYTES) throw new Error("OPEN_FAILED");
  const {session}=await native.begin({format:meta.format,size:blob.size});
  try {
    const chunkSize=128*1024;
    for(let offset=0;offset<blob.size;offset+=chunkSize){
      const bytes=new Uint8Array(await blob.slice(offset,offset+chunkSize).arrayBuffer());
      let binary="";
      for(let i=0;i<bytes.length;i++) binary+=String.fromCharCode(bytes[i]);
      await native.append({session,data:btoa(binary)});
    }
    await native.finish({session,title});
  } catch(error) { try { await native.cancel({session}); } catch {} throw error; }
}
export function downloadDocument(meta:DocumentMeta, blob:Blob) {
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");link.href=url;link.download=meta.originalName.replace(/[\\/]/g,"_");
  document.body.appendChild(link);link.click();link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
