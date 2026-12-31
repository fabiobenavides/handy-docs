import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { access, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildVersion, setBuildVersion } from "./versioning.mjs";

const releaseRun = process.env.HANDY_DOCS_RELEASE_RUN_NUMBER;
const prepareOnly = process.argv.includes("--prepare-only");
if (releaseRun !== undefined && !prepareOnly) throw Error("Use the dedicated signed release workflow.");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const native = resolve(root, "android");
const exists = async (p) => { try { await access(p); return true; } catch { return false; } };
const run = (cmd,args,cwd=root) => {
 const result = spawnSync(cmd,args,{cwd,stdio:"inherit"});
 if(result.error) throw result.error;
 if(result.status!==0) throw Error(cmd+" failed ("+result.status+")");
};
const cli = resolve(root,"node_modules","@capacitor","cli","bin","capacitor");
run(process.execPath,[resolve(root,"scripts","check-export.mjs")]);
const gradle = resolve(native,"app","build.gradle");
if(!(await exists(gradle))){
 if(await exists(native)) throw Error("Incomplete android directory; restore or remove it first.");
 run(process.execPath,[cli,"add","android"]);
}
run(process.execPath,[cli,"sync","android"]);
// Pin the generated wrapper and distribution independently of npm package integrity.
// Sources: https://services.gradle.org/distributions/gradle-8.14.3-wrapper.jar.sha256
// and https://services.gradle.org/distributions/gradle-8.14.3-all.zip.sha256
const wrapperDir=resolve(native,"gradle","wrapper");
const wrapperJar=await readFile(resolve(wrapperDir,"gradle-wrapper.jar"));
if(createHash("sha256").update(wrapperJar).digest("hex")!=="7d3a4ac4de1c32b59bc6a4eb8ecb8e612ccd0cf1ae1e99f66902da64df296172")throw Error("Unexpected Gradle wrapper; verify official checksum in a reviewed dependency upgrade.");
const wrapperProps=resolve(wrapperDir,"gradle-wrapper.properties");
let props=await readFile(wrapperProps,"utf8");
if(!props.includes("gradle-8.14.3-all.zip"))throw Error("Unexpected Gradle distribution; verify official checksum in a reviewed dependency upgrade.");
const expected="distributionSha256Sum=ed1a8d686605fd7c23bdf62c7fc7add1c5b23b2bbc3721e661934ef4a4911d7c";
if(/^distributionSha256Sum=/m.test(props)){
 if(!props.split(/\r?\n/).includes(expected))throw Error("Unexpected distribution checksum");
}else props=props.trimEnd()+"\n"+expected+"\n";
await writeFile(wrapperProps,props);
// Privacy-first template: no cloud autobackup or cleartext network traffic.
const manifest = resolve(native,"app","src","main","AndroidManifest.xml");
let xml = await readFile(manifest,"utf8");
if(!/android:allowBackup="(?:true|false)"/.test(xml)) throw Error("Unexpected manifest backup configuration");
xml = xml.replace(/android:allowBackup="true"/,'android:allowBackup="false"');
if(!xml.includes('android:usesCleartextTraffic="false"')){
 if(xml.includes('android:usesCleartextTraffic="true"')) xml=xml.replace('android:usesCleartextTraffic="true"','android:usesCleartextTraffic="false"');
 else xml=xml.replace("<application","<application android:usesCleartextTraffic=\"false\"");
}
await writeFile(manifest,xml);
let source = setBuildVersion(await readFile(gradle,"utf8"),buildVersion(releaseRun));
// A debug APK can coexist without overwriting the future owner-signed release.
if(!source.includes('applicationIdSuffix ".debug"')){
 if(!/buildTypes\s*\{/.test(source))throw Error("Unexpected Gradle buildTypes");
 source=source.replace(/buildTypes\s*\{/,'buildTypes {\n        debug { applicationIdSuffix ".debug" }');
}
await writeFile(gradle,source);
if(!prepareOnly){
 if(process.platform==="win32")run(process.env.ComSpec||"cmd.exe",["/d","/s","/c","gradlew.bat assembleDebug --no-daemon"],native);
 else run("bash",["gradlew","assembleDebug","--no-daemon"],native);
 await access(resolve(native,"app","build","outputs","apk","debug","app-debug.apk"));
}
console.log("Android project prepared; "+(prepareOnly?"no APK assembled":"debug APK assembled"));
