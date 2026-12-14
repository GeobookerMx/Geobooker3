import {build} from 'vite';
import react from '@vitejs/plugin-react';
import {mkdir,copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
await build({configFile:false,root,publicDir:false,plugins:[react()],build:{outDir:'dist',emptyOutDir:true}});
await mkdir(new URL('./dist/images/community/',import.meta.url),{recursive:true});
for(const [from,to] of [['images/community/restaurante.jpg','images/community/restaurante.jpg'],['images/geobooker-logo-horizontal-new.png','geobooker.png']])
  await copyFile(new URL('../../public/'+from,import.meta.url),new URL('./dist/'+to,import.meta.url));
