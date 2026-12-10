'use client';
import { useId,useRef,useState } from 'react';
const examples={'Bitcoin mainnet':'1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa','Bitcoin testnet':'mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn'};
const names:Record<string,string>={pkh:'Legacy address (P2PKH)',wpkh:'Native SegWit address (P2WPKH)',sh:'Script-hash address (P2SH)',wsh:'Witness script-hash address (P2WSH)',tr:'Taproot address (P2TR)'};
export default function CryptoTools(){
 const id=useId(),input=useRef<HTMLInputElement>(null),[address,setAddress]=useState(''),[network,setNetwork]=useState<keyof typeof examples>('Bitcoin mainnet');
 const [result,setResult]=useState<any>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 function clear(){setResult(null);setError('');setNotice('');}
 async function inspect(){
  if(busy)return;setBusy(true);clear();
  try{
   const {Address}=await import('@scure/btc-signer/payment.js');const {NETWORK,TEST_NETWORK}=await import('@scure/btc-signer/utils.js');
   const type=Address(network==='Bitcoin mainnet'?NETWORK:TEST_NETWORK).decode(address.trim()).type;
   const exposure=type==='tr'?'This format contains an x-only public key. Funding and spending conditions need separate chain and script evidence.':type==='pkh'||type==='wpkh'?'This address commits to a public-key hash. Spending reveals the key. Checking reuse or previous spends needs transaction history.':'This address commits to a script. Assessing its underlying keys needs the revealed script and spending history.';
   setResult({address:address.trim(),network,type,exposure,checkedAt:new Date().toISOString(),limitations:['Address encoding and checksum were checked locally.','Balance, transaction history, ownership and spending authority were not checked.','Address format alone cannot establish quantum resistance.','This tool does not sign transactions or move funds.']});
  }catch{setError('This address is not valid for '+network+'. Check the network and address, or try the example.');input.current?.focus();}
  finally{setBusy(false);}
 }
 function exportResult(){if(!result)return;const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='bitcoin-address-observation.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('The observation was downloaded as a JSON file.');}
 return <section className="panel tool-panel" id="bitcoin-tool" aria-labelledby={id+'-title'}>
  <p className="eyebrow">READ-ONLY · RUNS IN YOUR BROWSER</p><h2 id={id+'-title'}>Check a Bitcoin address</h2>
  <p>Choose its network, paste a public address and check its format. No wallet connection is needed.</p>
  <p className="tool-help" id={id+'-help'}>Use a public address only. Never paste a seed phrase or private key. Your input is not sent to our server.</p>
  <form onSubmit={e=>{e.preventDefault();inspect();}} aria-busy={busy}><div className="form-grid">
   <label htmlFor={id+'-network'}>Bitcoin network<select className="form-select" id={id+'-network'} value={network} disabled={busy} onChange={e=>{setNetwork(e.target.value as keyof typeof examples);setAddress('');clear();}}><option>Bitcoin mainnet</option><option>Bitcoin testnet</option></select></label>
   <label htmlFor={id+'-address'}>Public Bitcoin address<input className="form-control" id={id+'-address'} ref={input} required maxLength={120} value={address} disabled={busy} autoComplete="off" spellCheck={false} aria-describedby={id+'-help'+(error?' '+id+'-error':'')} aria-invalid={Boolean(error)} onChange={e=>{setAddress(e.target.value);clear();}} placeholder={network==='Bitcoin mainnet'?'1…, 3… or bc1…':'m…, n…, 2… or tb1…'}/></label></div>
   <div className="tool-actions"><button className="btn btn-primary" disabled={busy||!address.trim()}>{busy?'Checking address…':'Check address'}</button><button className="btn btn-outline-secondary secondary" type="button" disabled={busy} onClick={()=>{setAddress(examples[network]);clear();setNotice('Example filled in. Select Check address to run it.');}}>Use an example</button><button className="btn btn-outline-secondary secondary" type="button" disabled={busy||(!address&&!result)} onClick={()=>{setAddress('');clear();input.current?.focus();}}>Clear</button></div>
  </form>
  {error&&<p id={id+'-error'} className="notice error" role="alert">{error}</p>}{notice&&<p role="status" className="tool-help">{notice}</p>}
  <div aria-live="polite">{result&&<div className="finding tool-result"><span className="tag">Address format and checksum valid</span><h3>{names[result.type]||result.type}</h3><p><strong>Selected network:</strong> {result.network}</p><p>{result.exposure}</p><details><summary>What this check does and does not establish</summary><ul>{result.limitations.map((s:string)=><li key={s}>{s}</li>)}</ul></details><button className="btn btn-outline-secondary secondary" onClick={exportResult}>Download observation</button></div>}</div>
  <p className="muted">A valid format is not a security certification or confirmation of a balance.</p><a href="https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki" target="_blank" rel="noopener noreferrer">Bitcoin signature specification</a>
 </section>;
}
