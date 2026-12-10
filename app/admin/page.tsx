import { getChatGPTUser,chatGPTSignInPath,chatGPTSignOutPath } from '../chatgpt-auth';
import { allowedOwner } from '../lib/security';
import Admin from './workspace';
export const dynamic='force-dynamic';
export const metadata={title:'Quantum Scan — private assessment workspace',robots:{index:false,follow:false}};
export default async function AdminPage(){const user=await getChatGPTUser();if(!user)return <main className="gate"><a href="/" className="brand">914 <span>LABS QUANTUM</span></a><p className="eyebrow">PRIVATE WORKSPACE</p><h1>Your quantum<br/>readiness desk.</h1><p>Discover cryptography, build a C-BOM, evaluate exposure and track remediation. Sign in with the owner’s ChatGPT account.</p><a className="button" href={chatGPTSignInPath('/admin')} target="_top">Sign in with ChatGPT</a></main>;if(!allowedOwner(user,process.env.NODE_ENV==='development'))return <main className="gate"><h1>Owner access required</h1><p>This account does not have access to the assessment workspace.</p><a href={chatGPTSignOutPath('/admin')} target="_top">Sign out</a></main>;return <Admin email={user.email}/>;}
