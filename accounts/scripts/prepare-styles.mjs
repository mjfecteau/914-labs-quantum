import {readFile,writeFile} from 'node:fs/promises';
const styles=(await readFile(new URL('../../app/globals.css',import.meta.url),'utf8')).replace('@import "tailwindcss";','');
await writeFile(new URL('../src/workspace.generated.css',import.meta.url),styles);
