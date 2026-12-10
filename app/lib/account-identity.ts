import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../chatgpt-auth';
import {allowedOwner} from './security';
import {verifyProof} from './bridge-proof.mts';

export async function accountIdentity(request:Request){
 if(request.headers.has('X-Quantum-Identity')||request.headers.has('X-Quantum-Signature')){
  const claims=await verifyProof(env.QUANTUM_BRIDGE_SECRET,request);if(!claims||!env.DB)return null;
  const replay=await env.DB.prepare('INSERT INTO quantum_bridge_nonces(nonce,expires) VALUES(?,?) ON CONFLICT(nonce) DO NOTHING').bind(claims.nonce,Date.now()+180000).run();if(replay.meta.changes!==1)return null;
  await env.DB.prepare('DELETE FROM quantum_bridge_nonces WHERE expires<?').bind(Date.now()).run();
  let subject='quantum:'+claims.sub;
  if(claims.role==='owner'){
   const binding=await env.DB.prepare('SELECT owner_subject FROM quantum_account_binding WHERE account_id=?').bind('owner').first<{owner_subject:string}>();
   if(binding)subject=binding.owner_subject;
   else{
    const previous=await env.DB.prepare("SELECT DISTINCT owner FROM quantum_records WHERE owner NOT LIKE 'quantum:%' LIMIT 2").all<{owner:string}>();
    if(previous.results.length>1)throw Error('Legacy account mapping needs owner review');
    subject=previous.results[0]?.owner||'quantum:owner';
    await env.DB.prepare('INSERT INTO quantum_account_binding(account_id,owner_subject) VALUES(?,?) ON CONFLICT(account_id) DO NOTHING').bind('owner',subject).run();
    const saved=await env.DB.prepare('SELECT owner_subject FROM quantum_account_binding WHERE account_id=?').bind('owner').first<{owner_subject:string}>();if(!saved)return null;subject=saved.owner_subject;
   }
  }
  return {userId:subject,email:claims.email};
 }
 const user=await getChatGPTUser();if(!allowedOwner(user,process.env.NODE_ENV==='development')||!user)return null;
 // If cutover began with an empty store, the retained owner entry shares the
 // same new subject; subsequent fallback writes cannot create a split workspace.
 if(env.DB){const binding=await env.DB.prepare('SELECT owner_subject FROM quantum_account_binding WHERE account_id=?').bind('owner').first<{owner_subject:string}>();if(binding?.owner_subject==='quantum:owner')return {...user,userId:binding.owner_subject};}
 return user;
}
