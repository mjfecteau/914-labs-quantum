export type Asset = { id?:string; name:string; algorithm:string; assetType:'algorithm'|'certificate'|'protocol'|'related-crypto-material'; location:string; owner:string; purpose:string; retention:number|null; evidence:string; verified:boolean; replacement?:string; migrationStatus?:string; verificationPlan?:string; rollbackPlan?:string };
export type Finding = { id:string; title:string; priority:'High'|'Medium'|'Review'; evidence:string; action:string; asset?:string };
export const questions = [
 ['inventory','Cryptography inventory','Have you inventoried cryptography across applications, certificates, libraries and suppliers?'],
 ['ownership','Ownership','Does each cryptographic dependency have an accountable owner?'],
 ['data','Data lifetime','Have you identified data that must remain confidential for years?'],
 ['vendors','Supplier readiness','Do critical suppliers provide a documented post-quantum migration path?'],
 ['pilot','Migration testing','Have you tested supported post-quantum or hybrid protocols for compatibility and performance?'],
 ['agility','Crypto agility','Can you replace algorithms and keys through a documented, tested process?'],
] as const;
export const recommendations:Record<string,string> = {
 inventory:'Discover cryptography in source, endpoints, infrastructure and vendor products. Record evidence in the C-BOM.',
 ownership:'Assign an owner to every cryptographic dependency and record the replacement decision.',
 data:'Classify sensitive data by required secrecy lifetime and prioritize long-lived confidentiality.',
 vendors:'Request supported algorithms, product versions, migration dates and interoperability evidence from suppliers.',
 pilot:'Pilot supported protocols using current ML-KEM and signature implementations. Measure interoperability, size and performance.',
 agility:'Document rotation, algorithm replacement, rollback and retesting. Schedule recurring inventory reviews.',
};
export function assess(answers:Record<string,string>,assets:Asset[]) {
 const known=questions.filter(([id])=>['yes','partial','no'].includes(answers[id]));
 const score=Math.round(100*questions.reduce((n,[id])=>n+(answers[id]==='yes'?1:answers[id]==='partial'?.5:0),0)/questions.length);
 const findings:Finding[]=questions.filter(([id])=>answers[id]!=='yes').map(([id,title])=>({id:'readiness-'+id,title,priority:answers[id]==='no'?'High':'Review',evidence:answers[id]==='partial'?'Partially implemented':answers[id]==='no'?'Reported as absent':'Not yet established',action:recommendations[id]}));
 for(const [i,a] of assets.entries()) {
  const name=a.algorithm.toUpperCase();
  if(/RSA|ECDH|ECDSA|ED25519|X25519|DIFFIE|\bDSA\b/.test(name)&&!/ML[-_]?KEM|ML[-_]?DSA/.test(name)) findings.push({id:'asset-'+(a.id??i),title:a.name+': quantum-vulnerable public-key dependency',priority:(a.retention??0)>=5?'High':'Medium',evidence:a.algorithm+' · '+(a.location||'Location not recorded'),action:'Confirm the exact protocol and usage, then plan a supported post-quantum or hybrid replacement. A dependency is not proof of an exploitable weakness today.',asset:a.id});
  if(!a.verified)findings.push({id:'verify-'+(a.id??i),title:a.name+': verify discovery evidence',priority:'Review',evidence:a.evidence||'No evidence recorded',action:'Confirm the deployed configuration and version. Text matching and imported metadata need verification.',asset:a.id});
 }
 return {score,coverage:Math.round(known.length/questions.length*100),methodology:'914 readiness v1: six equally weighted controls; yes=1, partial=0.5, no/unknown=0. This measures preparation, not security assurance or NIST certification.',findings:findings.sort((a,b)=>({High:0,Medium:1,Review:2}[a.priority]-{High:0,Medium:1,Review:2}[b.priority]))};
}
export function cbom(assets:Asset[],project:string) {
 return {bomFormat:'CycloneDX',specVersion:'1.6',serialNumber:'urn:uuid:'+crypto.randomUUID(),version:1,metadata:{timestamp:new Date().toISOString(),component:{type:'application',name:project},tools:{components:[{type:'application',name:'914 Labs Quantum C-BOM',version:'1.0.0'}]}},components:assets.map((a,i)=>({type:'cryptographic-asset',name:a.name,'bom-ref':a.id||'crypto-'+i,description:a.purpose,cryptoProperties:{assetType:a.assetType},properties:[['algorithm',a.algorithm],['location',a.location],['owner',a.owner],['retention-years',a.retention===null?'':String(a.retention)],['evidence',a.evidence],['verified',String(a.verified)],['replacement',a.replacement||''],['migration-status',a.migrationStatus||'Unplanned'],['verification-plan',a.verificationPlan||''],['rollback-plan',a.rollbackPlan||'']].map(([name,value])=>({name:'914labs:'+name,value}))}))};
}
export function importCbom(input:any):Asset[] {
 if(input?.bomFormat!=='CycloneDX'||!['1.6','1.7'].includes(input.specVersion)||!Array.isArray(input.components))throw new Error('Use CycloneDX 1.6 or 1.7 JSON with a components array.');
 const list:any[]=[];const walk=(xs:any[],depth=0)=>{if(depth>8)throw new Error('Component nesting is too deep.');for(const c of xs){if(c.type==='cryptographic-asset')list.push(c);if(Array.isArray(c.components))walk(c.components,depth+1);if(list.length>500)throw new Error('Import at most 500 cryptographic assets.');}};walk(input.components);
 if(!list.length)throw new Error('This file has no cryptographic-asset components. A software BOM may not contain cryptographic discovery.');
 return list.map(c=>{const props=new Map((Array.isArray(c.properties)?c.properties:[]).filter((p:any)=>typeof p.name==='string'&&typeof p.value==='string').map((p:any)=>[p.name,p.value]));const get=(k:string)=>String(props.get('914labs:'+k)||'').slice(0,2000);return {name:String(c.name||'Unnamed cryptographic asset').slice(0,160),algorithm:get('algorithm')||String(c.name||'Unknown').slice(0,160),assetType:['algorithm','certificate','protocol','related-crypto-material'].includes(c.cryptoProperties?.assetType)?c.cryptoProperties.assetType:'algorithm',location:get('location'),owner:get('owner'),purpose:String(c.description||'Imported from CycloneDX').slice(0,500),retention:get('retention-years').trim()&&Number.isFinite(Number(get('retention-years')))?Math.min(100,Math.max(0,Number(get('retention-years')))):null,evidence:get('evidence')||'Imported CycloneDX metadata; deployed usage unverified',verified:false,replacement:get('replacement'),migrationStatus:get('migration-status')||'Unplanned',verificationPlan:get('verification-plan'),rollbackPlan:get('rollback-plan')};});
}
export function discoverText(text:string,filename:string):Asset[] {
 const rules=[['RSA',/\bRSA(?:-?\d+)?\b/i],['ECDSA',/\bECDSA\b/i],['X25519',/\bX25519\b/i],['ECDH',/\bECDH\b/i],['Ed25519',/\bEd25519\b/i],['ML-KEM',/\bML[-_]?KEM(?:[-_]?\d+)?\b/i],['ML-DSA',/\bML[-_]?DSA(?:[-_]?\d+)?\b/i],['AES',/\bAES(?:[-_]?\d+)?\b/i],['SHA-1',/\bSHA[-_]?1\b/i]] as const;
 return rules.flatMap(([algorithm,re])=>{const lines=text.split('\n').flatMap((line,i)=>re.test(line)?[i+1]:[]).slice(0,10);return lines.length?[{name:algorithm+' in '+filename,algorithm,assetType:'algorithm' as const,location:filename+':'+lines.join(','),owner:'',purpose:'Source discovery candidate',retention:null,evidence:'Algorithm name match at line(s) '+lines.join(', ')+'. Confirm actual use; source content was not uploaded.',verified:false}]:[]});
}
