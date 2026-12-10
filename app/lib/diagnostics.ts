import ipaddr from 'ipaddr.js';
import { targetHost } from './security';
export async function inspectTarget(value:string) {
 const host=targetHost(value);const started=Date.now();
 const dns=await Promise.all(['A','AAAA'].map(async type=>{const r=await fetch('https://cloudflare-dns.com/dns-query?name='+encodeURIComponent(host)+'&type='+type,{headers:{accept:'application/dns-json'},signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error('Public DNS lookup failed.');return r.json() as Promise<any>;}));
 const ips=dns.flatMap(d=>(d.Answer||[]).filter((a:any)=>[1,28].includes(a.type)).map((a:any)=>a.data as string));
 if(!ips.length||ips.some(ip=>!ipaddr.isValid(ip)||ipaddr.process(ip).range()!=='unicast'))throw new Error('Target must resolve exclusively to public IP addresses.');
 const r=await fetch('https://'+host+'/',{redirect:'manual',headers:{'user-agent':'914LabsQuantum-Assessment/1.0'},signal:AbortSignal.timeout(12000)});
 const headerNames=['strict-transport-security','content-security-policy','x-content-type-options','referrer-policy','permissions-policy','x-frame-options','cf-mitigated','content-type','server'];
 const headers=Object.fromEntries(headerNames.map(h=>[h,(r.headers.get(h)||'').slice(0,2000)]));
 const checks=[
  {name:'HTTPS response',status:r.status<400?'observed':'review',evidence:'HTTP '+r.status,action:'Confirm this is the intended public endpoint.'},
  {name:'HSTS',status:headers['strict-transport-security']?'observed':'review',evidence:headers['strict-transport-security']||'Header not observed',action:'Review Strict-Transport-Security policy for this hostname.'},
  {name:'Content security policy',status:headers['content-security-policy']?'observed':'review',evidence:headers['content-security-policy']||'Header not observed',action:'Review script, style, frame and connection sources for this application.'},
  {name:'MIME sniffing protection',status:headers['x-content-type-options'].toLowerCase()==='nosniff'?'observed':'review',evidence:headers['x-content-type-options']||'Header not observed',action:'Use X-Content-Type-Options: nosniff where applicable.'},
  {name:'Framing policy',status:headers['x-frame-options']||/frame-ancestors/i.test(headers['content-security-policy'])?'observed':'review',evidence:headers['x-frame-options']||headers['content-security-policy']||'No framing header observed',action:'Review clickjacking controls for the application.'},
 ];
 const location=r.headers.get('location');await r.body?.cancel();
 return {target:host,tool:'914 HTTPS/DNS baseline',toolVersion:'1.0.0',observedAt:new Date().toISOString(),durationMs:Date.now()-started,addresses:ips,httpStatus:r.status,redirect:location?.slice(0,500)||null,headers,checks,tls:{certificate:'HTTPS connection accepted by the hosting runtime; certificate details not measured',versions:'Not measured',cipherSuites:'Not measured',postQuantum:'Not measured'},limitations:['One HTTPS request to the root path; redirects are recorded and not followed.','Header presence is evidence of configuration, not proof that the policy is effective. CDN challenge responses may differ from the application response.','This check does not scan ports, exploit vulnerabilities, inspect source, or negotiate specific TLS or post-quantum groups. Use imported SSLyze/testssl.sh evidence for deeper TLS analysis.']};
}
