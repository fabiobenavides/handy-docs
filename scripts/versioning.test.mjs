import test from "node:test";
import assert from "node:assert/strict";
import {APP_ID,buildVersion,setBuildVersion} from "./versioning.mjs";
test("stable app ID and monotonically increasing release versions",()=>{
 assert.equal(APP_ID,"dev.fabesa.handydocs");
 assert.deepEqual(buildVersion(),{code:1,name:"1.0.0-debug"});
 assert.deepEqual(buildVersion("1"),{code:1001,name:"1.0.1"});
 assert.ok(buildVersion("2").code>buildVersion("1").code);
 for(const value of ["","0","-1","01","NaN","1.2","2100000000"])assert.throws(()=>buildVersion(value));
 const gradle='applicationId "dev.fabesa.handydocs"\nversionCode 1\nversionName "1.0"\n';
 assert.match(setBuildVersion(gradle,buildVersion("7")),/versionCode 1007/);
 assert.throws(()=>setBuildVersion(gradle.replace("dev.fabesa.handydocs","example.app"),buildVersion("1")));
});
