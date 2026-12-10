import assert from 'node:assert/strict';import {writeFile} from 'node:fs/promises';import {signProof} from '../../app/lib/bridge-proof.mts';
const base=process.env.QUANTUM_DATA_TEST_URL||'http://127.0.0.1:9186',secret='synthetic-local-quantum-bridge-secret-not-production';
const memberA=crypto.randomUUID(),memberB=crypto.randomUUID(),checks=[];
async function request(sub,role='member',body,extra={}){const target=base+'/api/admin',r=new Request(target,{method:body?'POST':'GET',headers:{Origin:base,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const claims={v:1,aud:'914-quantum-data',sub,email:sub+'@example.invalid',role,time:Math.floor(Date.now()/1000),nonce:crypto.randomUUID(),...extra};for(const[k,v]of Object.entries(await signProof(secret,claims,r)))r.headers.set(k,v);return r;}
let r=await fetch(base+'/api/admin');assert.equal(r.status,401);checks.push('anonymous denied');
let owner=await fetch(await request('owner','owner'));assert.equal(owner.status,200);const before=await owner.json();assert.ok(before.records.some(r=>r.payload.name==='Synthetic preserved legacy project'));checks.push('existing owner data preserved by binding');
let a=await fetch(await request(memberA));assert.deepEqual((await a.json()).records,[]);let b=await fetch(await request(memberB));assert.deepEqual((await b.json()).records,[]);checks.push('new accounts start without another account records');
r=await fetch(await request(memberA,'member',{action:'project',name:'Synthetic member A project',target:''}));assert.equal(r.status,200);const project=(await r.json()).id;
b=await fetch(await request(memberB));assert.deepEqual((await b.json()).records,[]);checks.push('member B cannot list member A project');
r=await fetch(await request(memberB,'member',{action:'assets',project,assets:[{name:'Not allowed',algorithm:'RSA-2048',assetType:'algorithm',location:'',owner:'',purpose:'',retention:0,evidence:'',verified:false}]}));assert.equal(r.status,404);checks.push('cross-account write denied');
r=await fetch(await request(memberA));assert.ok((await r.json()).records.some(r=>r.id===project));checks.push('member A retains its own project');
owner=await fetch(await request('owner','owner'));assert.deepEqual((await owner.json()).records,before.records);checks.push('owner records unchanged after member operations');
const replay=await request(memberA),copy=replay.clone();assert.equal((await fetch(replay)).status,200);assert.equal((await fetch(copy)).status,401);checks.push('bridge replay denied');
r=await fetch(await request(memberA,'member',undefined,{time:1}));assert.equal(r.status,401);checks.push('expired proof denied');
const tampered=await request(memberA);tampered.headers.set('X-Quantum-Signature','x'.repeat(43));assert.equal((await fetch(tampered)).status,401);checks.push('forged signature denied');
await writeFile(new URL('../../../../remaining-work-20261210/quantum-data-integration.json',import.meta.url),JSON.stringify({checks,passed:checks.length,scope:'local actual Worker/D1 with synthetic records; no production writes'},null,2));console.log(JSON.stringify({passed:checks.length,checks}));
