import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { APP_ID } from "./versioning.mjs";

const config = JSON.parse(await readFile("capacitor.config.json","utf8"));
assert.equal(config.appId, APP_ID);
assert.equal(config.webDir, "out");
assert.equal(config.server?.androidScheme,"https");
assert.equal(config.server?.cleartext,false);
assert.ok(!config.server?.url && !config.server?.allowNavigation?.length);
const html = await readFile("out/index.html", "utf8");
assert.match(html, /Handy Docs/);
assert.match(html, /<head[ >]/);
assert.ok((await readdir("out/_next/static")).length > 0);
const root = resolve("out");
for (const [,tag,asset] of html.matchAll(/<(script|link)\b[^>]*(?:src|href)="([^"]+)"/g)) {
  if (asset.startsWith("data:")) continue;
  assert.ok(!/^(?:[a-z]+:|\/\/)/i.test(asset), "Unexpected remote asset: " + asset);
  const path = resolve(root, asset.replace(/^\//,"").split("?")[0]);
  assert.ok(path.startsWith(root + "/") || process.platform === "win32" && path.startsWith(root + "\\"), "Asset escapes export");
  assert.ok((await stat(path)).isFile(), tag + ": missing asset " + asset);
}
console.log("Static export and bundled entry point verified.");

assert.ok((await stat("out/pdf-assets/pdf.worker.min.mjs")).isFile(),"Local PDF worker missing");
assert.ok((await readdir("out/pdf-assets/standard_fonts")).length>0,"Local PDF fonts missing");
