import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {MODEL} from '../core/inference/checkpoint.mjs';
import {ollamaClient} from '../core/inference/ollama.mjs';
const read=p=>readFile(new URL('../datasets/'+p,import.meta.url));
test('Mars vectors and derived Kepler measurements match the shipped provenance manifests',async()=>{
 const verify=async(p,size,hash)=>{const data=await read(p);assert.equal(data.length,size,p);assert.equal(createHash('sha256').update(data).digest('hex'),hash,p);};
 const mars=JSON.parse(await read('mars/manifest.json'));for(const {file,records,bytes,sha256} of Object.values(mars.bodies)){assert.equal(bytes,records*7*8);await verify('mars/'+file,bytes,sha256);}
 const base='astronomy/real/kepler69-q3/',k=JSON.parse(await read(base+'manifest.json'));await verify(base+'observations.json',k.dataBytes,k.dataSha256);
});
test('wrong tag or digest cannot dispatch chat',async()=>{
 const calls=[];const transport=async url=>{calls.push(url);return Response.json({models:[{name:MODEL,digest:'other'}]});};
 for(const name of ['other:latest',MODEL])await assert.rejects(ollamaClient(name,transport)({}),/approved/i);
 assert.deepEqual(calls,['http://127.0.0.1:11434/api/tags']);
});
