// Deploy only this app through Cloudflare's documented script/assets APIs.
import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';import {join,relative} from 'node:path';import {homedir} from 'node:os';import {createHash} from 'node:crypto';import {privateInput} from './private-input.mjs';
const config=await privateInput(),account=config.account,name='914-quantum-accounts';
if(!/^[a-f0-9]{32}$/.test(account)||config.origin!=='https://accounts.914labsquantum.com')throw Error('Invalid deployment destination');
const cf=(await readFile(join(homedir(),'.wrangler/config/default.toml'),'utf8')).match(/oauth_token\s*=\s*"([^"]+)"/)?.[1];if(!cf)throw Error('Existing Cloudflare account login required');
const requiredSecrets=['LEGACY_TOKEN','BRIDGE_SECRET','BOOTSTRAP_HASH','BOOTSTRAP_EXPIRES'];
const secrets=config.preserveSecrets?{}:{LEGACY_TOKEN:config.legacyToken,BRIDGE_SECRET:config.bridge,BOOTSTRAP_HASH:config.hash,BOOTSTRAP_EXPIRES:String(config.expires)};
if(!config.preserveSecrets&&requiredSecrets.some(k=>typeof secrets[k]!=='string'||!secrets[k]||secrets[k]==='undefined'))throw Error('Missing private initial-deployment secrets');
const redact=text=>Object.values(secrets).concat(cf).reduce((s,v)=>v?s.replaceAll(v,'[redacted]'):s,text);
async function api(path,{method='GET',body,token=cf,allow404=false}={}){const headers={Authorization:'Bearer '+token};if(body&&!(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body);}const response=await fetch('https://api.cloudflare.com/client/v4'+path,{method,headers,body,signal:AbortSignal.timeout(60000)});const result=await response.json();if(allow404&&response.status===404)return null;if(!result.success)throw Error(redact(JSON.stringify(result.errors)));return result.result;}
const base='/accounts/'+account+'/workers',script=base+'/scripts/'+name;
const prior=await api(script+'/settings',{allow404:true});
if(prior&&!prior.bindings?.some(b=>b.name==='AUTH'&&b.class_name==='QuantumAuth'))throw Error('A different Worker already occupies the chosen name; preserved.');
if(config.preserveSecrets&&(!prior||requiredSecrets.some(name=>!prior.bindings?.some(b=>b.name===name&&b.type==='secret_text'))))throw Error('Cannot preserve missing deployment secrets');
async function files(dir){const out=[];for(const entry of await readdir(dir,{withFileTypes:true})){const p=join(dir,entry.name);if(entry.isDirectory())out.push(...await files(p));else out.push(p);}return out;}
const manifest={},byHash=new Map();for(const path of await files('dist')){const bytes=await readFile(path),hash=createHash('sha256').update(bytes).digest('hex').slice(0,32);manifest['/'+relative('dist',path)]={hash,size:bytes.length};byHash.set(hash,{path,bytes});}
const session=await api(script+'/assets-upload-session',{method:'POST',body:{manifest}});let completion=session.jwt;
for(const bucket of session.buckets){const form=new FormData();for(const hash of bucket){const {path,bytes}=byHash.get(hash),type=path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':path.endsWith('.html')?'text/html':'application/octet-stream';form.append(hash,new Blob([bytes.toString('base64')],{type}),hash);}const uploaded=await api(base+'/assets/upload?base64=true',{method:'POST',body:form,token:session.jwt});completion=uploaded.jwt||completion;console.log('Uploaded',bucket.length,'public application assets');}
const metadata={main_module:'index.js',compatibility_date:'2026-12-01',compatibility_flags:['nodejs_compat'],keep_bindings:['secret_text'],bindings:[{type:'assets',name:'ASSETS'},{type:'durable_object_namespace',name:'AUTH',class_name:'QuantumAuth'},{type:'plain_text',name:'APP_ORIGIN',text:config.origin},{type:'plain_text',name:'OWNER_EMAIL',text:config.ownerEmail},{type:'plain_text',name:'LEGACY_ORIGIN',text:'https://labs914-quantum.mfecteau.chatgpt.site'}],assets:{jwt:completion,config:{run_worker_first:true,not_found_handling:'none'}},annotations:{'workers/message':'914 Labs Quantum independent invite-only passkey accounts'}};
if(!prior)metadata.migrations={new_tag:'v1',new_sqlite_classes:['QuantumAuth']};
const form=new FormData();form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');for(const file of await readdir('.wrangler/dry-run')){if(!file.endsWith('.js')&&!file.endsWith('.sql'))continue;form.append(file,new Blob([await readFile(join('.wrangler/dry-run',file))],{type:file.endsWith('.js')?'application/javascript+module':'text/plain'}),file);}
const published=await api(script,{method:'PUT',body:form});console.log('Published invite-only Quantum Worker');
for(const [key,text]of Object.entries(secrets)){await api(script+'/secrets',{method:'PUT',body:{name:key,type:'secret_text',text}});console.log('Configured secret:',key);}
await api(script+'/subdomain',{method:'POST',body:{enabled:false,previews_enabled:false}});
if(config.attachDomain){
 const existing=await api(base+'/domains');const occupied=existing.find(d=>d.hostname==='accounts.914labsquantum.com');if(occupied&&occupied.service!==name)throw Error('The hostname belongs to another service; preserved.');
 await api(base+'/domains',{method:'PUT',body:{hostname:'accounts.914labsquantum.com',service:name,environment:'production',zone_id:config.zone}});console.log('Attached accounts.914labsquantum.com');
}
await mkdir('reports',{recursive:true});await writeFile('reports/publication.json',JSON.stringify({name,origin:config.origin,published_at:new Date().toISOString(),etag:published.etag,auth:'passkey',registration:'invite-only',original_site_preserved:true},null,2)+'\n');console.log('Publication complete:',config.origin);
