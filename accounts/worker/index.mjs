import {HttpError,json,origin,readJSON,requireOrigin} from './auth.mjs';
import {signProof} from '../../app/lib/bridge-proof.mts';
export {QuantumAuth} from './object.mjs';
function secure(response){const r=new Response(response.body,response);r.headers.set('X-Content-Type-Options','nosniff');r.headers.set('Referrer-Policy','no-referrer');r.headers.set('X-Frame-Options','DENY');r.headers.set('Cache-Control','private, no-store');r.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=(), publickey-credentials-get=(self), publickey-credentials-create=(self)');r.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");return r;}
export async function bridge(request,env,user){
 if(!env.LEGACY_TOKEN||!env.BRIDGE_SECRET)throw new HttpError('The assessment store is temporarily unavailable.',503);
 if(!['GET','POST'].includes(request.method))throw new HttpError('Method not allowed.',405);
 let body;if(request.method==='POST'){requireOrigin(request,env);body=JSON.stringify(await readJSON(request,1_000_000));}
 const url=new URL(request.url),target=new URL(env.LEGACY_ORIGIN);
 const app=new URL(origin(env));
 const loopback=name=>['localhost','127.0.0.1','[::1]'].includes(name);
 const localDevelopment=app.protocol==='http:'&&loopback(app.hostname)&&target.protocol==='http:'&&loopback(target.hostname);
 if(!localDevelopment&&(target.protocol!=='https:'||target.hostname!=='labs914-quantum.mfecteau.chatgpt.site'))throw Error('Invalid data service origin');
 const upstream=new Request(target.origin+'/api/admin'+url.search,{method:request.method,headers:{'Content-Type':'application/json','Origin':target.origin,'OAI-Sites-Authorization':'Bearer '+env.LEGACY_TOKEN},body});
 const proof=await signProof(env.BRIDGE_SECRET,{v:1,aud:'914-quantum-data',sub:user.id,email:user.email,role:user.role,time:Math.floor(Date.now()/1000),nonce:crypto.randomUUID()},upstream);
 for(const [name,value] of Object.entries(proof))upstream.headers.set(name,value);
 let response;try{response=await fetch(upstream,{redirect:'manual',signal:AbortSignal.timeout(30000)});}catch{throw new HttpError('The assessment store could not be reached. Please try again.',503);}
 if(response.status>=300&&response.status<400||!response.headers.get('Content-Type')?.includes('application/json'))throw new HttpError('The assessment store connection needs attention.',503);
 return new Response(response.body,{status:response.status,headers:{'Content-Type':'application/json; charset=utf-8'}});
}
export async function handle(request,env){
 const url=new URL(request.url),path=url.pathname,auth=env.AUTH.get(env.AUTH.idFromName('quantum-accounts'));
 if(path.startsWith('/api/auth/'))return auth.fetch(request);
 if(path==='/health')return json({service:'914 Labs Quantum accounts',authentication:'passkey',registration:'invite-only',developer:'914 Labs'});
 if(path==='/api/admin'){
  const user=await auth.user(request.headers.get('Cookie'));if(!user)throw new HttpError('Sign in with your Quantum passkey.',401);
  return bridge(request,env,user);
 }
 if(path.startsWith('/api/'))throw new HttpError('Not found.',404);
 if(!['GET','HEAD'].includes(request.method))throw new HttpError('Method not allowed.',405);
 if(path==='/reports/914labs-dev.json'){const asset=await env.ASSETS.fetch(request);const headers=new Headers(asset.headers);if(asset.ok)headers.set('Content-Type','application/json; charset=utf-8');return new Response(asset.body,{status:asset.status,headers});}
 if(['/reports/914labs-dev.html','/reports/914labs-dev'].includes(path)||path.startsWith('/account-assets/')||['/bootstrap.min.css','/favicon.svg'].includes(path))return env.ASSETS.fetch(request);
 if(!['/','/admin','/enroll','/accounts'].includes(path))throw new HttpError('Page not found.',404);
 return env.ASSETS.fetch(new Request(url.origin+'/index.html',{method:request.method,headers:request.headers}));
}
export default{async fetch(request,env){try{return secure(await handle(request,env));}catch(e){if(e instanceof HttpError)return secure(json({error:e.message},e.status,e.status===429?{'Retry-After':'60'}:{}));return secure(json({error:'Quantum could not complete this request. Please try again.'},503));}}};
