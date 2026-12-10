import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
export const metadata={title:'Quantum — private workspace',robots:{index:false,follow:false}};
export default function AdminPage(){redirect('https://accounts.914labsquantum.com/');}
