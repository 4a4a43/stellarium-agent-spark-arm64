// Read-only prerequisite inventory. Never install or launch a renderer.
import {open, access, realpath} from 'node:fs/promises';
import {constants} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {MODEL,CHECKPOINT} from '../core/inference/checkpoint.mjs';
const check=async(label,fn)=>{try{console.log(`${label}: ${await fn()}`);}catch(e){console.error(`${label}: FAIL: ${e.message}`);process.exitCode=1;}};
await check('Host',()=>{if(process.platform!=='linux'||process.arch!=='arm64')throw Error(`requires native Linux arm64 Node; got ${process.platform}/${process.arch}`);return process.version;});
await check('Stellarium',async()=>{
 if(process.platform!=='linux'||process.arch!=='arm64')throw Error('not run outside Linux arm64');
 const exe=await realpath(process.env.STELLARIUM_BIN||'/usr/bin/stellarium');await access(exe,constants.X_OK);
 const f=await open(exe,'r'),h=Buffer.alloc(20);try{await f.read(h,0,h.length,0);}finally{await f.close();}
 if(!h.subarray(0,7).equals(Buffer.from([127,69,76,70,2,1,1]))||h.readUInt16LE(18)!==183)throw Error('not a little-endian AArch64 ELF64');
 const version=execFileSync(exe,['--version'],{encoding:'utf8',timeout:5000});if(!/Stellarium\s+26\.3\b/i.test(version))throw Error('expected Stellarium 26.3');return version.trim()+' (inventory only)';
});
await check('Local Ollama',async()=>{const r=await fetch('http://127.0.0.1:11434/api/tags',{redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok||!(await r.json()).models?.some(m=>m.name===MODEL&&m.digest===CHECKPOINT))throw Error('approved tag and digest not present');return `${MODEL} ${CHECKPOINT} installed (not an inference test)`;});
