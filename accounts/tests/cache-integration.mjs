// Exercise the real local Worker with a seeded recent result; never send a target request.
import assert from 'node:assert/strict';import {execFileSync}from'node:child_process';import{writeFile}from'node:fs/promises';import{signProof}from'../../app/lib/bridge-proof.mts';
const base=process.env.QUANTUM_DATA_TEST_URL||'http://127.0.0.1:9186',file=process.env.QUANTUM_DATA_FIXTURE_DB;
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname)||!file?.includes('quantum-data-qa-state'))throw Error('Use only the disposable local Quantum data QA database.');
const member=crypto.randomUUID(),project=crypto.randomUUID(),scan=crypto.randomUUID(),timestamp=Date.now();
const payload={target:'cached-fixture.invalid',tool:'Synthetic saved result',toolVersion:'fixture',checks:[],observedAt:new Date().toISOString()};
execFileSync('python3',['-c',`import json,sqlite3,sys
f,member,project,scan,stamp,payload=sys.argv[1:];db=sqlite3.connect(f);owner='quantum:'+member
rows=[(project,owner,'project',project,json.dumps({'name':'Synthetic cached-result project','target':'cached-fixture.invalid'}),int(stamp)),(scan,owner,'scan',project,payload,int(stamp))]
db.executemany('INSERT INTO quantum_records(id,owner,kind,project,payload,updated) VALUES(?,?,?,?,?,?)',rows);db.commit();db.close()`,file,member,project,scan,String(timestamp),JSON.stringify(payload)],{timeout:10000});
async function call(body){const request=new Request(base+'/api/admin',{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});for(const[k,v]of Object.entries(await signProof('synthetic-local-quantum-bridge-secret-not-production',{v:1,aud:'914-quantum-data',sub:member,role:'member',email:'cache-fixture@example.invalid',time:Math.floor(Date.now()/1000),nonce:crypto.randomUUID()},request)))request.headers.set(k,v);return fetch(request);}
const response=await call({action:'scan',project,target:payload.target});assert.equal(response.status,200);const data=await response.json();assert.equal(data.cached,true);assert.equal(data.id,scan);assert.equal(data.target,payload.target);assert.ok(data.retryAfter>0&&data.retryAfter<=60);
const records=(await(await call()).json()).records;assert.equal(records.length,2);assert.equal(records.filter(r=>r.kind==='scan').length,1);
const receipt={passed:true,scope:'Local actual Worker/D1 with synthetic saved result',cached_result_returned:true,duplicate_record_created:false,invalid_domain_was_not_fetched:true};if(process.env.QUANTUM_CACHE_RECEIPT)await writeFile(process.env.QUANTUM_CACHE_RECEIPT,JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));
