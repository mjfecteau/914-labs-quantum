import {privateInput} from './private-input.mjs';import {signProof} from '../../app/lib/bridge-proof.mts';import {writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const config=await privateInput(),url='https://labs914-quantum.mfecteau.chatgpt.site/api/admin';
const request=new Request(url,{headers:{'OAI-Sites-Authorization':'Bearer '+config.legacyToken}});
const claims={v:1,aud:'914-quantum-data',sub:'owner',role:'owner',email:config.ownerEmail,time:Math.floor(Date.now()/1000),nonce:crypto.randomUUID()};
for(const [k,v]of Object.entries(await signProof(config.bridge,claims,request)))request.headers.set(k,v);
const response=await fetch(request,{redirect:'manual',signal:AbortSignal.timeout(30000)}),body=await response.text();
let data;try{data=JSON.parse(body);}catch{throw Error('Production data service did not return JSON; status '+response.status);}
if(response.status!==200||!Array.isArray(data.records))throw Error('Production bridge verification failed with status '+response.status);
const repeated=await fetch(request,{redirect:'manual',signal:AbortSignal.timeout(30000)});if(repeated.status!==401)throw Error('Production proof replay was not denied');
const anonymous=await fetch(url,{headers:{'OAI-Sites-Authorization':'Bearer '+config.legacyToken},redirect:'manual'});if(anonymous.status!==401)throw Error('Unproven request was not denied');
const receipt={checked_at:new Date().toISOString(),bridge_status:200,owner_record_count:data.records.length,owner_record_digest:createHash('sha256').update(JSON.stringify(data.records)).digest('hex'),replayed_proof_status:repeated.status,unproven_status:anonymous.status,assessment_data_written:false};await writeFile('reports/backend-verification.json',JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
