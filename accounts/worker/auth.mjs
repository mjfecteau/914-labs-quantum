import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse} from '@simplewebauthn/server';

export const COOKIE='__Host-914-quantum';
export const SESSION_TTL=8*60*60;
export class HttpError extends Error{constructor(message,status=400){super(message);this.status=status;}}
export const now=()=>Math.floor(Date.now()/1000);
export const bytesTo64=b=>Buffer.from(b).toString('base64url');
export const from64=s=>new Uint8Array(Buffer.from(s,'base64url'));
export const randomToken=()=>bytesTo64(crypto.getRandomValues(new Uint8Array(32)));
export async function digest(value){return Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))).toString('hex');}
export function json(value,status=200,headers={}){return Response.json(value,{status,headers:{'Cache-Control':'private, no-store',...headers}});}
export function origin(env){const url=new URL(env.APP_ORIGIN);if(url.pathname!=='/'||url.search||url.hash||!['https:','http:'].includes(url.protocol))throw Error('Invalid origin');return url.origin;}
export function requireOrigin(request,env){if(request.headers.get('Origin')!==origin(env)||!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))throw new HttpError('Use the Quantum account page.',403);}
export async function readJSON(request,max=16000){
 const reader=request.body?.getReader();if(!reader)throw new HttpError('Missing request.');let n=0;const chunks=[];
 try{for(;;){const item=await reader.read();if(item.done)break;n+=item.value.length;if(n>max)throw new HttpError('Request is too large.',413);chunks.push(item.value);}}finally{reader.releaseLock();}
 try{const data=JSON.parse(new TextDecoder().decode(Buffer.concat(chunks)));if(!data||typeof data!=='object'||Array.isArray(data))throw Error();return data;}catch{throw new HttpError('Invalid request.');}
}
function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
function cookie(token,ttl=SESSION_TTL){return COOKIE+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+ttl;}
function sessionToken(request){return(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);}
export async function currentUser(request,env){
 const token=sessionToken(request);if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;
 const row=env.AUTH_DB.prepare("SELECT a.id,a.email,a.role FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.id_hash=? AND s.expires>? AND a.status='active'").bind(await digest(token),now()).first();return row||null;
}
function audit(env,action,actor,target){env.AUTH_DB.prepare('INSERT INTO auth_events(id,action,actor,target,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),action,actor,target,now()).run();}
async function limit(request,env,path){
 const key=await digest((request.headers.get('CF-Connecting-IP')||'local')+'|'+path+'|'+Math.floor(now()/60));
 const row=env.AUTH_DB.prepare('INSERT INTO auth_limits(id,count,expires) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET count=count+1 RETURNING count').bind(key,now()+120).first();
 if(row.count>12)throw new HttpError('Too many attempts. Please wait one minute.',429);
 env.AUTH_DB.batch([env.AUTH_DB.prepare('DELETE FROM auth_limits WHERE expires<?').bind(now()),env.AUTH_DB.prepare('DELETE FROM challenges WHERE expires<?').bind(now()),env.AUTH_DB.prepare('DELETE FROM sessions WHERE expires<?').bind(now())]);
}
async function establish(env,account){
 const token=randomToken();env.AUTH_DB.prepare('INSERT INTO sessions(id_hash,account_id,expires) VALUES(?,?,?)').bind(await digest(token),account.id,now()+SESSION_TTL).run();
 audit(env,'sign-in',account.id,account.id);return json({user:account},200,{'Set-Cookie':cookie(token)});
}
async function challenge(env,kind,value,account=null,invite=null){const id=randomToken();env.AUTH_DB.prepare('INSERT INTO challenges(id,kind,account_id,invite_hash,challenge,expires) VALUES(?,?,?,?,?,?)').bind(id,kind,account,invite,value,now()+300).run();return id;}
function consume(env,id,kind){
 if(typeof id!=='string'||id.length>100)throw new HttpError('Invalid sign-in challenge.');
 const row=env.AUTH_DB.prepare('DELETE FROM challenges WHERE id=? AND kind=? AND expires>=? RETURNING *').bind(id,kind,now()).first();
 if(!row)throw new HttpError('This sign-in attempt expired or was already used. Please try again.');return row;
}
async function inviteFor(token,env){
 if(typeof token!=='string'||token.length<30||token.length>256)throw new HttpError('This invitation is invalid or expired.',403);
 const hash=await digest(token);
 // The first owner is enrolled only with an operator-provided one-time token.
 if(env.BOOTSTRAP_HASH&&equal(hash,env.BOOTSTRAP_HASH)&&Number(env.BOOTSTRAP_EXPIRES)>now()){
  const existing=env.AUTH_DB.prepare("SELECT * FROM accounts WHERE id='owner'").first();
  if(existing?.status==='active')throw new HttpError('Your owner passkey is already set up. Choose Sign in.',409);
  env.AUTH_DB.prepare("INSERT INTO accounts(id,email,role,status,created_at) VALUES('owner',?,'owner','pending',?) ON CONFLICT(id) DO NOTHING").bind(env.OWNER_EMAIL.toLowerCase(),now()).run();
  env.AUTH_DB.prepare("INSERT INTO invites(hash,account_id,expires,created_by) VALUES(?,'owner',?,'operator') ON CONFLICT(hash) DO NOTHING").bind(hash,Number(env.BOOTSTRAP_EXPIRES)).run();
 }
 const row=env.AUTH_DB.prepare("SELECT i.hash,i.account_id,a.email,a.role FROM invites i JOIN accounts a ON a.id=i.account_id WHERE i.hash=? AND i.used=0 AND i.expires>? AND a.status='pending'").bind(hash,now()).first();
 if(!row)throw new HttpError('This invitation is invalid, expired or already used.',403);return row;
}
function ownerOnly(user){if(!user||user.role!=='owner')throw new HttpError('Owner access is required.',403);}
export async function authRoute(request,env){
 const path=new URL(request.url).pathname.replace('/api/auth/','');
 if(path==='session'&&request.method==='GET')return json({user:await currentUser(request,env)});
 if(path==='accounts'&&request.method==='GET'){
  const user=await currentUser(request,env);ownerOnly(user);
  return json({accounts:env.AUTH_DB.prepare('SELECT id,email,role,status,created_at FROM accounts ORDER BY created_at').all().results,
   invitations:env.AUTH_DB.prepare('SELECT hash,account_id,expires,used FROM invites WHERE created_by<>? ORDER BY expires DESC LIMIT 100').bind('operator').all().results});
 }
 if(request.method!=='POST')throw new HttpError('Method not allowed.',405);
 requireOrigin(request,env);await limit(request,env,path);const input=await readJSON(request);
 if(path==='logout'){
  const token=sessionToken(request);if(token)env.AUTH_DB.prepare('DELETE FROM sessions WHERE id_hash=?').bind(await digest(token)).run();
  return json({ok:true},200,{'Set-Cookie':cookie('',0)});
 }
 if(path==='register/options'){
  const invite=await inviteFor(input.token,env);
  const options=await generateRegistrationOptions({rpName:'914 Labs Quantum',rpID:new URL(origin(env)).hostname,userName:invite.email,userDisplayName:invite.email,userID:new TextEncoder().encode(invite.account_id),attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required'},supportedAlgorithmIDs:[-7,-257]});
  return json({options,challengeId:await challenge(env,'register',options.challenge,invite.account_id,invite.hash),account:{email:invite.email,role:invite.role}});
 }
 if(path==='register/verify'){
  const invite=await inviteFor(input.token,env),expected=consume(env,input.challengeId,'register');
  if(expected.account_id!==invite.account_id||expected.invite_hash!==invite.hash)throw new HttpError('Use the same invitation to finish setup.',403);
  let result;try{result=await verifyRegistrationResponse({response:input.response,expectedChallenge:expected.challenge,expectedOrigin:origin(env),expectedRPID:new URL(origin(env)).hostname,requireUserVerification:true});}catch{throw new HttpError('The passkey could not be verified. Please try again.',401);}
  if(!result.verified||!result.registrationInfo)throw new HttpError('The passkey could not be verified.',401);
  const c=result.registrationInfo.credential;
  env.AUTH_DB.storage.transactionSync(()=>{
   const used=env.AUTH_DB.prepare('UPDATE invites SET used=1 WHERE hash=? AND used=0 AND expires>?').bind(invite.hash,now()).run();
   if(used.meta.changes!==1)throw new HttpError('This invitation was already used.',409);
   env.AUTH_DB.prepare('INSERT INTO credentials(id,account_id,public_key,counter,transports,created_at) VALUES(?,?,?,?,?,?)').bind(c.id,invite.account_id,bytesTo64(c.publicKey),c.counter,JSON.stringify(c.transports||[]),now()).run();
   env.AUTH_DB.prepare("UPDATE accounts SET status='active' WHERE id=? AND status='pending'").bind(invite.account_id).run();
   audit(env,'enroll',invite.account_id,invite.account_id);
  });
  return establish(env,{id:invite.account_id,email:invite.email,role:invite.role});
 }
 if(path==='login/options'){
  const options=await generateAuthenticationOptions({rpID:new URL(origin(env)).hostname,userVerification:'required'});
  return json({options,challengeId:await challenge(env,'login',options.challenge)});
 }
 if(path==='login/verify'){
  const expected=consume(env,input.challengeId,'login'),id=input.response?.id;
  if(typeof id!=='string'||id.length>2048)throw new HttpError('Unable to verify this passkey.',401);
  const c=env.AUTH_DB.prepare("SELECT c.*,a.email,a.role FROM credentials c JOIN accounts a ON a.id=c.account_id WHERE c.id=? AND a.status='active'").bind(id).first();if(!c)throw new HttpError('Unable to verify this passkey.',401);
  const handle=input.response?.response?.userHandle;if(handle&&Buffer.from(from64(handle)).toString('utf8')!==c.account_id)throw new HttpError('Unable to verify this passkey.',401);
  let result;try{result=await verifyAuthenticationResponse({response:input.response,expectedChallenge:expected.challenge,expectedOrigin:origin(env),expectedRPID:new URL(origin(env)).hostname,credential:{id:c.id,publicKey:from64(c.public_key),counter:c.counter,transports:JSON.parse(c.transports)},requireUserVerification:true});}catch{throw new HttpError('Unable to verify this passkey. Please try again.',401);}
  if(!result.verified)throw new HttpError('Unable to verify this passkey.',401);
  const changed=env.AUTH_DB.prepare('UPDATE credentials SET counter=? WHERE id=? AND counter=?').bind(result.authenticationInfo.newCounter,c.id,c.counter).run();if(changed.meta.changes!==1)throw new HttpError('Please retry signing in.',401);
  return establish(env,{id:c.account_id,email:c.email,role:c.role});
 }
 const user=await currentUser(request,env);ownerOnly(user);
 if(path==='invite/create'){
  const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw new HttpError('Enter the invitee’s email address.');
  const existing=env.AUTH_DB.prepare('SELECT id,status FROM accounts WHERE email=?').bind(email).first();
  if(existing&&existing.status!=='pending')throw new HttpError('That account already exists. Review its status before issuing another invitation.',409);
  const id=existing?.id||crypto.randomUUID(),token=randomToken(),hash=await digest(token),expires=now()+86400;
  env.AUTH_DB.storage.transactionSync(()=>{
   if(!existing)env.AUTH_DB.prepare("INSERT INTO accounts(id,email,role,status,created_at) VALUES(?,?,'member','pending',?)").bind(id,email,now()).run();
   env.AUTH_DB.prepare('UPDATE invites SET used=1 WHERE account_id=? AND used=0').bind(id).run();
   env.AUTH_DB.prepare('INSERT INTO invites(hash,account_id,expires,created_by) VALUES(?,?,?,?)').bind(hash,id,expires,user.id).run();
   audit(env,existing?'reissue-invite':'invite',user.id,id);
  });return json({accountId:id,url:origin(env)+'/enroll#invite='+token,expires,note:'Share privately. This link is shown once; no email was sent.'});
 }
 if(path==='invite/revoke'){
  if(typeof input.hash!=='string'||!/^[a-f0-9]{64}$/.test(input.hash))throw new HttpError('Choose an invitation.');
  env.AUTH_DB.prepare("UPDATE invites SET used=1 WHERE hash=? AND account_id<>'owner'").bind(input.hash).run();audit(env,'revoke-invite',user.id,input.hash.slice(0,12));return json({ok:true});
 }
 if(path==='account/revoke'){
  if(typeof input.id!=='string'||input.id==='owner'||input.id===user.id)throw new HttpError('The owner account cannot be revoked here.');
  env.AUTH_DB.batch([env.AUTH_DB.prepare("UPDATE accounts SET status='revoked' WHERE id=? AND role='member'").bind(input.id),env.AUTH_DB.prepare('DELETE FROM sessions WHERE account_id=?').bind(input.id),env.AUTH_DB.prepare('UPDATE invites SET used=1 WHERE account_id=?').bind(input.id)]);audit(env,'revoke-account',user.id,input.id);return json({ok:true});
 }
 throw new HttpError('Not found.',404);
}
