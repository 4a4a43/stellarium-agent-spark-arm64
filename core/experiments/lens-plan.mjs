import {ollamaClient} from '../inference/ollama.mjs';
import {objectSchema,validateArguments} from '../celestial/control-schema.mjs';
import {MODEL,CHECKPOINT} from './gravity-agent.mjs';
const request=objectSchema({prompt:{type:'string',minLength:1,maxLength:2000}});
const schema=objectSchema({mass:{type:'number',minimum:.25,maximum:4},alignment:{type:'number',minimum:-1,maximum:1},resolution:{type:'integer',enum:[256,512,768]}});
export async function planLens(body,signal,fetchImpl=fetch){validateArguments(body,request);if(!body.prompt.trim())throw Error('Empty question');
 const tags=await fetchImpl('http://127.0.0.1:11434/api/tags',{redirect:'error',signal});if(!tags.ok||!(await tags.json()).models?.some(m=>m.name===MODEL&&m.digest===CHECKPOINT))throw Error('Local model checkpoint mismatch; no fallback.');
 const {message,metrics}=await ollamaClient(MODEL,fetchImpl)({signal,tools:[{type:'function',function:{name:'plan_lens',description:'Plan a synthetic lens with mass in 100 billion solar masses and alignment in arcsec.',parameters:schema}}],messages:[{role:'system',content:'Use only plan_lens. Defaults mass 1, alignment 0 arcsec, resolution 512. Only change explicit parameters. Never clamp an impossible request.'},{role:'user',content:body.prompt}]});
 const inputs=message.tool_calls[0].function.arguments;validateArguments(inputs,schema);return {version:'point-lens-v1',prompt:body.prompt,inputs,seed:617,model:MODEL,digest:CHECKPOINT,metrics,trace:['plan_lens: validated mass, alignment and resolution']};}
