'use client';
import {useId,useState} from 'react';
const sample='A message for the post-quantum world.';
export default function Lab(){
 const id=useId(),[message,setMessage]=useState(sample),[result,setResult]=useState<any>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function run(){
  if(busy||!message.trim())return;setBusy(true);setError('');setResult(null);
  let sk:Uint8Array|undefined,a:Uint8Array|undefined,b:Uint8Array|undefined;
  try{
   const {ml_kem768}=await import('@noble/post-quantum/ml-kem.js');const keys=ml_kem768.keygen();sk=keys.secretKey;
   const encapsulated=ml_kem768.encapsulate(keys.publicKey);a=encapsulated.sharedSecret;b=ml_kem768.decapsulate(encapsulated.cipherText,sk);
   const salt=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12)),info=new TextEncoder().encode('914 Labs Quantum learning lab v1');
   async function derive(secret:Uint8Array){const material=await crypto.subtle.importKey('raw',new Uint8Array(secret),'HKDF',false,['deriveKey']);return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt,info},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
   const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:info},await derive(a),new TextEncoder().encode(message));
   const recovered=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:info},await derive(b),ciphertext));
   if(recovered!==message)throw new Error('Round trip did not match.');
   setResult({publicKey:keys.publicKey.length,encapsulation:encapsulated.cipherText.length,ciphertext:btoa(String.fromCharCode(...new Uint8Array(ciphertext))),recovered,verified:true});
  }catch{setError('The demonstration could not finish. Use an up-to-date browser on HTTPS, then reset and try again.');}
  finally{sk?.fill(0);a?.fill(0);b?.fill(0);setBusy(false);}
 }
 return <section className="panel tool-panel" id="encryption-tool" aria-labelledby={id+'-title'}>
  <p className="eyebrow">LEARNING DEMONSTRATION · RUNS IN YOUR BROWSER</p><h2 id={id+'-title'}>Try post-quantum encryption</h2>
  <p>Run the sample to see a message encrypted and recovered. This demonstrates ML-KEM key establishment followed by AES-256-GCM encryption.</p>
  <label htmlFor={id+'-message'}>Sample message<textarea className="form-control" id={id+'-message'} maxLength={2000} value={message} disabled={busy} aria-describedby={id+'-hint'} onChange={e=>{setMessage(e.target.value);setResult(null);setError('');}}/></label>
  <p className="tool-help" id={id+'-hint'}>Use sample text, not sensitive information. Nothing you enter is saved to a project or sent to our server. {message.length}/2,000 characters.</p>
  <div className="tool-actions"><button className="btn btn-primary" disabled={busy||!message.trim()} onClick={run}>{busy?'Encrypting and checking…':'Run demonstration'}</button><button className="btn btn-outline-secondary secondary" disabled={busy} onClick={()=>{setMessage(sample);setResult(null);setError('');}}>Reset sample</button></div>
  {error&&<p role="alert" className="notice error">{error}</p>}
  <div aria-live="polite" aria-busy={busy}>{result&&<div className="finding tool-result"><span className="tag">Message recovered successfully</span><h3>The recovered message matches your input.</h3><p className="recovered-message">{result.recovered}</p><details><summary>See the technical result</summary><dl className="tool-definitions"><div><dt>ML-KEM public key</dt><dd>{result.publicKey} bytes</dd></div><div><dt>Encapsulation</dt><dd>{result.encapsulation} bytes</dd></div></dl><p>AES-GCM ciphertext</p><pre className="ciphertext">{result.ciphertext}</pre></details></div>}</div>
  <p className="muted">This single-browser learning demonstration does not authenticate another person, create a messaging service or protect files you upload elsewhere. Browser memory erasure cannot be guaranteed.</p>
 </section>;
}
