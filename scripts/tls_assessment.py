"""Bounded, certificate-verified TLS observations and an evidence inventory.

Run only against a hostname you own or are authorized to assess. No application
credentials, exploit probes, port scanning, redirects or TLS session keys saved.
"""
from __future__ import annotations
import argparse,datetime,hashlib,http.client,ipaddress,json,re,shutil,socket,ssl,subprocess,time
from pathlib import Path
from urllib.parse import urlsplit

VERSION='1.0.0'
def utcnow():return datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00','Z')
def host_name(value):
 u=urlsplit(value if '://' in value else 'https://'+value)
 h=(u.hostname or '').encode('idna').decode().lower()
 if u.scheme!='https' or u.username or u.password or u.port or u.path not in ('','/') or u.query or u.fragment or '.' not in h or len(h)>253 or not re.fullmatch(r'[a-z0-9.-]+',h):raise ValueError('Use one public HTTPS hostname without credentials, port, path or query.')
 try:ipaddress.ip_address(h)
 except ValueError:pass
 else:raise ValueError('Use a hostname, not an IP address.')
 if any(not re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?',p) for p in h.split('.')):raise ValueError('Invalid hostname.')
 return h

def addresses(host):
 ips=sorted({x[4][0] for x in socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)})
 if not ips or any(not ipaddress.ip_address(ip).is_global for ip in ips):raise ValueError('Every resolved address must be public.')
 return sorted(ips,key=lambda ip:(':' in ip,ip))

def run(openssl,args,data=b'',timeout=15):
 return subprocess.run([openssl,*args],input=data,capture_output=True,timeout=timeout)

def parse_brief(text,returncode):
 def field(name):
  match=re.search(r'^'+re.escape(name)+r':\s*(.+)$',text,re.M);return match.group(1).strip() if match else None
 protocol=field('Protocol version');verified=field('Verification')=='OK'
 state='observed' if returncode==0 and protocol and verified else 'rejected' if re.search(r'alert protocol version|alert handshake failure',text,re.I) else 'inconclusive'
 # Never infer support from the requested version/group or from an exit code alone.
 return {'status':state,'protocol':protocol,'cipher':field('Ciphersuite'),'group':field('Negotiated TLS1.3 group') or field('Negotiated TLS1.2 group'),'peer_signature':field('Signature type'),'certificate_verified':verified,'error':None if state=='observed' else ('Certificate verification failed' if re.search(r'certificate verify failed|Verification error',text,re.I) else 'Handshake rejected by peer' if state=='rejected' else 'Handshake incomplete or local capability unavailable')}

def handshake(openssl,host,ip,protocol,group=None,ca_file=None,port=443):
 connect=('['+ip+']' if ':' in ip else ip)+':'+str(port)
 args=['s_client','-connect',connect,'-servername',host,'-verify_hostname',host,'-verify_return_error','-'+protocol,'-brief','-no_ticket']
 if group:args+=['-groups',group]
 if ca_file:args+=['-CAfile',str(ca_file)]
 try:
  p=run(openssl,args);result=parse_brief((p.stdout+p.stderr).decode('utf-8','replace'),p.returncode)
 except subprocess.TimeoutExpired:result={'status':'inconclusive','protocol':None,'cipher':None,'group':None,'certificate_verified':False,'error':'Handshake timed out'}
 result.update(requested_protocol=protocol,requested_group=group)
 if group and result['status']=='observed' and result['group']!=group:result.update(status='inconclusive',error='Negotiated group was not confirmed by the tool')
 return result

def certificate(openssl,host,ip,ca_file=None):
 connect=('['+ip+']' if ':' in ip else ip)+':443';args=['s_client','-connect',connect,'-servername',host,'-verify_hostname',host,'-verify_return_error','-tls1_3','-showcerts','-no_ticket']
 if ca_file:args+=['-CAfile',str(ca_file)]
 p=run(openssl,args);match=re.search(rb'-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----',p.stdout,re.S)
 # Unfiltered s_client output may contain session secrets: keep only public PEM.
 if p.returncode or not match:raise ValueError('Unable to retrieve a verified certificate.')
 pem=match.group(0)+b'\n';metadata=run(openssl,['x509','-noout','-dates','-subject','-issuer','-fingerprint','-sha256','-ext','subjectAltName'],pem).stdout.decode();detail=run(openssl,['x509','-noout','-text'],pem).stdout.decode()
 def take(pattern,text=detail):
  m=re.search(pattern,text,re.M);return m.group(1).strip() if m else None
 result={'subject':take(r'^subject=(.+)',metadata),'issuer':take(r'^issuer=(.+)',metadata),'not_before':take(r'^notBefore=(.+)',metadata),'not_after':take(r'^notAfter=(.+)',metadata),'sha256_fingerprint':take(r'^sha256 Fingerprint=(.+)',metadata),'dns_names':re.findall(r'DNS:([^,\s]+)',metadata),'public_key_algorithm':take(r'Public Key Algorithm:\s*(.+)'),'public_key_details':take(r'Public-Key:\s*(.+)'),'curve':take(r'ASN1 OID:\s*(.+)'),'signature_algorithm':take(r'Signature Algorithm:\s*(.+)'),'chain_and_hostname_verified':True,'revocation_checked':False}
 return result,pem

def https_headers(host,ip,ca_file=None):
 context=ssl.create_default_context(cafile=str(ca_file) if ca_file else None)
 with socket.create_connection((ip,443),timeout=12) as raw,context.wrap_socket(raw,server_hostname=host) as sock:
  sock.sendall(('GET / HTTP/1.1\r\nHost: '+host+'\r\nUser-Agent: 914LabsQuantum-Assessment/'+VERSION+'\r\nConnection: close\r\n\r\n').encode('ascii'))
  response=http.client.HTTPResponse(sock);response.begin();names=['strict-transport-security','content-security-policy','x-content-type-options','referrer-policy','permissions-policy','x-frame-options','cf-mitigated','content-type','server','location']
  return {'status':response.status,'headers':{name:(response.getheader(name) or '')[:2000] for name in names},'redirect_followed':False}

def inventory(host,tls,cert):
 base={'assetType':'algorithm','location':'https://'+host+':443','owner':'914 Labs (confirm transport provider responsibility)','purpose':'Observed public website transport only','retention':None,'verified':False,'migrationStatus':'Investigating'};rows=[]
 for probe in tls:
  if probe['status']!='observed':continue
  for name,algorithm,purpose in [('Accepted TLS cipher',probe['cipher'],'Traffic encryption in this measured handshake'),('Accepted key exchange',probe['group'],'Key exchange in this measured handshake')]:
   if algorithm and not any(r['algorithm']==algorithm for r in rows):rows.append({**base,'name':name,'algorithm':algorithm,'purpose':purpose,'evidence':probe['protocol']+' verified handshake; exact negotiated value '+algorithm})
 if cert:rows.append({**base,'name':'Public TLS certificate authentication','assetType':'certificate','algorithm':str(cert['public_key_algorithm'])+' '+str(cert['curve'])+'; signature '+str(cert['signature_algorithm']),'purpose':'Classical website authentication; separate from hybrid key exchange','evidence':'Verified leaf certificate SHA-256 '+str(cert['sha256_fingerprint'])})
 return rows

def assess(host,openssl,output,ca_file=None):
 if output.exists():raise FileExistsError('Use a new output directory; prior measurements are preserved.')
 started=time.monotonic();ips=addresses(host);ip=ips[0];version=run(openssl,['version']).stdout.decode().strip()
 tls=[handshake(openssl,host,ip,'tls1_2',ca_file=ca_file),handshake(openssl,host,ip,'tls1_3',ca_file=ca_file),handshake(openssl,host,ip,'tls1_3',group='X25519MLKEM768',ca_file=ca_file)]
 cert=None;pem=None;errors=[]
 try:cert,pem=certificate(openssl,host,ip,ca_file)
 except (ValueError,subprocess.TimeoutExpired) as e:errors.append(str(e))
 try:http=https_headers(host,ip,ca_file)
 except (OSError,http.client.HTTPException) as e:http={'status':None,'headers':{},'error':type(e).__name__};errors.append('HTTPS header request did not complete.')
 hybrid=tls[2]['status']=='observed';findings=[{'title':'Hybrid transport key exchange '+('observed' if hybrid else 'not confirmed'),'priority':'Review','evidence':('TLS 1.3 negotiated X25519MLKEM768 with certificate verification.' if hybrid else 'The requested hybrid probe did not establish support.'),'action':'Preserve compatibility testing and recheck from another network; authentication and application storage require separate evidence.'}]
 if cert:findings.append({'title':'Certificate authentication remains classical','priority':'Review','evidence':str(cert['public_key_algorithm'])+' '+str(cert['curve'])+'; '+str(cert['signature_algorithm']),'action':'Track the certificate provider’s post-quantum authentication roadmap. Hybrid key exchange does not change this signature.'})
 for name,title in [('strict-transport-security','HSTS'),('content-security-policy','Content security policy'),('x-content-type-options','MIME sniffing protection')]:
  value=http['headers'].get(name,'');findings.append({'title':title+(' observed' if value else ' not observed'),'priority':'Review','evidence':value or 'Header not present on this one root-path response.','action':'Confirm the intended application response and policy before changing configuration; this is not an exploit finding.'})
 limits=['One public IP and one network vantage point on port 443; no claim about every CDN edge, browser or route.','Only TLS 1.2, TLS 1.3 and one hybrid group were probed; legacy versions, all cipher suites, QUIC and revocation were not tested.','An unsuccessful or unsupported local probe is inconclusive, not proof the server lacks the feature.','HTTP headers and a valid certificate do not prove application security. Redirects were not followed.','Certificate authentication is separate from key exchange. Hybrid transport is not an end-to-end quantum-safety certification.','Application source, storage encryption, backups, internal services, data retention and supplier readiness remain unassessed.']
 report={'schemaVersion':'914-assessment-1','target':host,'tool':'914 verified TLS runner','toolVersion':VERSION,'observedAt':utcnow(),'durationMs':round(1000*(time.monotonic()-started)),'probeEngine':version,'addresses':ips,'connectedAddress':ip,'tls':tls,'certificate':cert,'http':http,'inventory':inventory(host,tls,cert),'findings':findings,'limitations':limits,'errors':errors,'conclusion':'Hybrid transport key exchange observed; full application readiness remains unknown.' if hybrid else 'Transport observations recorded; hybrid support and full application readiness remain unconfirmed.'}
 output.mkdir(parents=True);raw=(json.dumps(report,indent=2,ensure_ascii=False)+'\n').encode();(output/'assessment.json').write_bytes(raw)
 if pem:(output/'leaf-certificate.pem').write_bytes(pem)
 (output/'receipt.json').write_text(json.dumps({'assessment_sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'observedAt':report['observedAt'],'session_secrets_saved':False},indent=2)+'\n')
 return report

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('hostname');p.add_argument('--output',required=True,type=Path);p.add_argument('--openssl',default=shutil.which('openssl'));p.add_argument('--ca-file',type=Path);a=p.parse_args()
 if not a.openssl:p.error('Install a supported OpenSSL build first; no scanner installed automatically.')
 ca=a.ca_file
 if not ca:
  location=run(a.openssl,['version','-d']).stdout.decode();m=re.search(r'"([^"]+)"',location)
  if m and (Path(m.group(1))/'cert.pem').is_file():ca=Path(m.group(1))/'cert.pem'
 r=assess(host_name(a.hostname),a.openssl,a.output,ca);print(json.dumps({'target':r['target'],'observedAt':r['observedAt'],'conclusion':r['conclusion'],'tls':r['tls'],'errors':r['errors']},indent=2))
