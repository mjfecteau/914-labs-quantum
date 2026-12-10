export function allowedOwner(user:{userId:string;email:string}|null, development=false) {
  return Boolean(user?.userId && (user.email.toLowerCase()==='owner@example.invalid'||(development&&user.email==='seedy@sites.test')));
}
export function targetHost(value:string) {
  let url:URL;try{url=new URL(value.includes('://')?value:'https://'+value);}catch{throw new Error('Enter a public hostname such as example.com.');}
  const h=url.hostname.toLowerCase();
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.search||url.hash||!['','/'].includes(url.pathname)||h.length>253||!h.split('.').every(p=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(p))||!/[a-z]{2,}$/.test(h)||!h.includes('.')||/\.(local|internal|localhost|test|invalid|example|home|lan)$/.test(h)) throw new Error('Use a public HTTPS hostname without a port, path, credentials or query.');
  return h;
}
