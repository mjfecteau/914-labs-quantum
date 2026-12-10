import { and,eq,desc } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../../../db';
import { records } from '../../../db/schema';
import { accountIdentity } from '../../lib/account-identity';
import { assess,cbom,importCbom } from '../../lib/engine';
import { inspectTarget } from '../../lib/diagnostics';
import {assetSchema,importMeasurement} from '../../lib/measurement';
import {targetHost} from '../../lib/security';
export const dynamic='force-dynamic';
const json=(data:any,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
async function body(req:Request){if(!req.headers.get('content-type')?.startsWith('application/json'))throw new Error('Use JSON.');const reader=req.body?.getReader();let size=0;const chunks:Uint8Array[]=[];if(!reader)throw new Error('Missing request body.');while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1_000_000){await reader.cancel();throw new Error('Maximum request size is 1 MB.');}chunks.push(value);}const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}return JSON.parse(new TextDecoder().decode(all));}
export async function GET(req:Request){
 const user=await accountIdentity(req);if(!user)return json({error:'Owner sign-in required.'},401);
 try{const rows=await getDb().select().from(records).where(eq(records.owner,user.userId)).orderBy(desc(records.updated)).limit(2001);if(rows.length>2000)return json({error:'Record limit reached. Export a narrower project through support.'},413);const result=rows.map(r=>({...r,payload:JSON.parse(r.payload)}));const url=new URL(req.url);if(url.searchParams.get('export')==='cbom'){const id=url.searchParams.get('project');const p=result.find(r=>r.id===id&&r.kind==='project');if(!p)return json({error:'Project not found.'},404);return json(cbom(result.filter(r=>r.project===id&&r.kind==='asset').map(r=>({...r.payload,id:r.id})),p.payload.name));}return json({records:result});}catch{return json({error:'The database is temporarily unavailable.'},503);}
}
export async function POST(req:Request){
 const user=await accountIdentity(req);if(!user)return json({error:'Owner sign-in required.'},401);
 if(req.headers.get('origin')!==new URL(req.url).origin)return json({error:'Same-origin request required.'},403);
 let data:any;try{data=await body(req);}catch(e){return json({error:e instanceof Error?e.message:'Invalid JSON.'},400);}
 const db=getDb();
 const batch=async(values:(typeof records.$inferInsert)[])=>{const [first,...rest]=values.map(v=>db.insert(records).values(v));if(first)await db.batch([first,...rest]);};
 const put=async(kind:string,project:string,payload:any,id=crypto.randomUUID())=>{await db.insert(records).values({id,owner:user.userId,kind,project,payload:JSON.stringify(payload),updated:Date.now()});return id;};
 try{
  if(data.action==='project'){const input=z.object({name:z.string().min(1).max(160),target:z.string().max(253)}).parse(data);const id=crypto.randomUUID();await put('project',id,input,id);return json({id});}
  const project=z.string().uuid().parse(data.project);const found=await db.select().from(records).where(and(eq(records.id,project),eq(records.owner,user.userId),eq(records.kind,'project'))).limit(1);if(!found.length)return json({error:'Project not found.'},404);
  const rows=await db.select().from(records).where(and(eq(records.owner,user.userId),eq(records.project,project))).limit(1001);if(rows.length>1000)return json({error:'This project has reached its record limit.'},413);
  if(data.action==='assets'){const assets=z.array(assetSchema).min(1).max(500).parse(data.assets);if(data.id){const id=z.string().uuid().parse(data.id);if(assets.length!==1)throw new Error('Edit one asset at a time.');const changed=await db.update(records).set({payload:JSON.stringify(assets[0]),updated:Date.now()}).where(and(eq(records.id,id),eq(records.owner,user.userId),eq(records.project,project),eq(records.kind,'asset'))).returning({id:records.id});if(!changed.length)return json({error:'Asset not found.'},404);return json({id});}if(rows.filter(r=>r.kind==='asset').length+assets.length>500)throw new Error('Maximum 500 assets per project.');const values=assets.map(a=>({id:crypto.randomUUID(),owner:user.userId,project,kind:'asset',payload:JSON.stringify(a),updated:Date.now()}));for(let i=0;i<values.length;i+=50)await batch(values.slice(i,i+50));return json({saved:assets.length});}
  if(data.action==='import'){const assets=importCbom(data.cbom);if(rows.filter(r=>r.kind==='asset').length+assets.length>500)throw new Error('Maximum 500 assets per project.');for(let i=0;i<assets.length;i+=50)await batch(assets.slice(i,i+50).map(a=>({id:crypto.randomUUID(),owner:user.userId,project,kind:'asset',payload:JSON.stringify(a),updated:Date.now()})));return json({saved:assets.length});}
  if(data.action==='assessment'){const answers=z.record(z.enum(['yes','partial','no','unknown'])).parse(data.answers);const result=assess(answers,rows.filter(r=>r.kind==='asset').map(r=>({...JSON.parse(r.payload),id:r.id})));const id=await put('assessment',project,{answers,...result});return json({id,...result});}
  if(data.action==='scan'){const target=z.string().min(3).max(253).parse(data.target);const latest=rows.find(r=>r.kind==='scan'&&JSON.parse(r.payload).target===target);if(latest&&Date.now()-latest.updated<60000)return json({id:latest.id,...JSON.parse(latest.payload),cached:true,retryAfter:Math.ceil((60000-Date.now()+latest.updated)/1000)});const result=await inspectTarget(target);const id=await put('scan',project,result);return json({id,...result});}
  if(data.action==='measurement'){
   const report=importMeasurement(data.report);const host=targetHost(report.target);const projectTarget=JSON.parse(found[0].payload).target;
   if(projectTarget&&targetHost(projectTarget)!==host)return json({error:'This measurement belongs to a different project hostname.'},400);
   const checksum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(report))))).map(b=>b.toString(16).padStart(2,'0')).join('');
   const prior=rows.find(r=>r.kind==='evidence'&&JSON.parse(r.payload).reportDigest===checksum);if(prior)return json({id:prior.id,alreadyImported:true});
   if(rows.filter(r=>r.kind==='asset').length+report.inventory.length>500)throw new Error('Maximum 500 assets per project.');
   const id=crypto.randomUUID(),stamp=Date.now();await batch([{id,owner:user.userId,project,kind:'evidence',payload:JSON.stringify({...report,target:host,reportDigest:checksum}),updated:stamp},...report.inventory.map(asset=>({id:crypto.randomUUID(),owner:user.userId,project,kind:'asset',payload:JSON.stringify({...asset,verified:false}),updated:stamp}))]);
   return json({id,savedAssets:report.inventory.length});
  }
  if(data.action==='evidence'){const report=z.object({target:z.string().min(1).max(253),tool:z.string().min(1).max(100),toolVersion:z.string().min(1).max(100),observedAt:z.string().datetime(),findings:z.array(z.object({title:z.string().min(1).max(300),priority:z.enum(['High','Medium','Review']),evidence:z.string().max(2000),action:z.string().max(2000)})).max(100),limitations:z.array(z.string().max(500)).max(20)}).parse(data.report);const id=await put('evidence',project,report);return json({id});}
  if(data.action==='task'){const task=z.object({title:z.string().min(1).max(300),owner:z.string().max(160),due:z.string().max(10),status:z.enum(['Planned','In progress','Ready to verify','Verified']),evidence:z.string().max(2000),actionText:z.string().max(2000)}).parse(data);if(task.status==='Verified'&&!task.evidence.trim())throw new Error('Verification requires recorded evidence.');if(data.id){const id=z.string().uuid().parse(data.id);const changed=await db.update(records).set({payload:JSON.stringify(task),updated:Date.now()}).where(and(eq(records.id,id),eq(records.owner,user.userId),eq(records.project,project),eq(records.kind,'task'))).returning({id:records.id});if(!changed.length)return json({error:'Task not found.'},404);return json({id});}return json({id:await put('task',project,task)});}
  return json({error:'Unknown action.'},400);
 }catch(e){if(e instanceof z.ZodError)return json({error:'Check the required fields and field lengths.'},400);return json({error:e instanceof Error?e.message:'Unable to save this record.'},400);}
}
