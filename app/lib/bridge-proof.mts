export type QuantumClaims={v:1;aud:'914-quantum-data';sub:string;email:string;role:'owner'|'member';time:number;nonce:string};
const encode=(value:string)=>btoa(String.fromCharCode(...new TextEncoder().encode(value))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const decode=(value:string)=>new TextDecoder().decode(Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)));
async function bodyHash(request:Request){
 const reader=request.clone().body?.getReader();let size=0;const chunks:Uint8Array[]=[];
 if(reader){try{for(;;){const item=await reader.read();if(item.done)break;size+=item.value.length;if(size>1_000_000)throw Error('Request too large');chunks.push(item.value);}}finally{reader.releaseLock();}}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
async function signature(secret:string,proof:string,request:Request){
 const url=new URL(request.url),message=proof+'\n'+request.method+'\n'+url.pathname+url.search+'\n'+await bodyHash(request);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(message))))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
export async function signProof(secret:string,claims:QuantumClaims,request:Request){if(secret.length<32)throw Error('Bridge unavailable');const proof=encode(JSON.stringify(claims));return {'X-Quantum-Identity':proof,'X-Quantum-Signature':await signature(secret,proof,request)};}
export async function verifyProof(secret:string|undefined,request:Request):Promise<QuantumClaims|null>{
 if(!secret||secret.length<32)return null;
 const proof=request.headers.get('X-Quantum-Identity')||'',received=request.headers.get('X-Quantum-Signature')||'';
 if(proof.length>2048||!/^[A-Za-z0-9_-]+$/.test(proof)||!/^[A-Za-z0-9_-]{43}$/.test(received))return null;
 try{
  const c=JSON.parse(decode(proof));
  if(c.v!==1||c.aud!=='914-quantum-data'||!['owner','member'].includes(c.role)||typeof c.email!=='string'||c.email.length>254||typeof c.sub!=='string'||!Number.isInteger(c.time)||Math.abs(Math.floor(Date.now()/1000)-c.time)>120||typeof c.nonce!=='string'||!/^[a-f0-9-]{36}$/.test(c.nonce))return null;
  if(c.role==='owner'?c.sub!=='owner':!/^[a-f0-9-]{36}$/.test(c.sub))return null;
  const expected=await signature(secret,proof,request);let diff=expected.length^received.length;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^received.charCodeAt(i);return diff===0?c:null;
 }catch{return null;}
}
