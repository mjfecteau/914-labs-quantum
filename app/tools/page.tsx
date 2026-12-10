import CryptoTools from '../admin/crypto';
import Lab from '../admin/lab';
export const metadata={title:'Easy-to-use quantum tools | 914 Labs Quantum',description:'Check a public Bitcoin address or try a browser-only post-quantum encryption demonstration. Start with an example and understand the limits of each result.'};
export default function Tools(){return <div className="quantum-tools-page" data-bs-theme="dark">
 <link rel="stylesheet" href="/vendor/bootstrap-5.3.9.min.css"/>
 <header className="public-header"><a className="brand" href="/">914 <span>LABS QUANTUM</span></a><nav aria-label="Main navigation"><a href="/">Overview</a><a href="/admin" className="nav-button">Private workspace</a></nav></header>
 <main className="container tools-container"><p className="eyebrow">START WITH A QUESTION</p><h1>Choose a tool. Try an example.</h1><p className="lede">These two tools run in your browser and need no account. Start with the sample, run the check and read what the result establishes.</p>
 <nav className="row g-3 tool-shortcuts" aria-label="Choose a tool"><div className="col-md-6"><a className="tool-choice" href="#bitcoin-tool"><strong>Check a Bitcoin address</strong><span>Validate a public address and understand its format.</span></a></div><div className="col-md-6"><a className="tool-choice" href="#encryption-tool"><strong>Try post-quantum encryption</strong><span>Encrypt a sample message and verify it is recovered.</span></a></div></nav>
 <div className="tools-stack"><CryptoTools/><Lab/></div>
 <section className="panel workspace-next"><h2>Need to assess a project?</h2><p>The private workspace keeps website observations, cryptographic inventories and remediation work together. Existing owner sign-in protects those records.</p><ol><li>Create or choose a project you are authorized to assess.</li><li>Save observations and add the cryptographic assets you find.</li><li>Review the assessment and assign work to address its findings.</li></ol><a className="button btn btn-primary" href="/admin">Open private workspace</a></section>
 </main><footer className="public-footer"><a href="/">914 Labs Quantum</a><a href="https://914labs.dev/">Developed by 914 Labs</a><span>Scoped observations and learning tools; no security certification.</span></footer>
 </div>;}
