import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname} from 'node:path';
import {handle} from './api.mjs';

const dist=fileURLToPath(new URL('./dist/',import.meta.url));
const rooms=fileURLToPath(new URL('./.workspaces/',import.meta.url));
mkdirSync(rooms,{recursive:true});
const store={
  async getWithMetadata(id){const file=resolve(rooms,id+'.json');return existsSync(file)?JSON.parse(readFileSync(file,'utf8')):null;},
  async setJSON(id,data,opts){
    const file=resolve(rooms,id+'.json'), prior=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):null;
    if((opts.onlyIfNew && prior)||(opts.onlyIfMatch && prior?.etag!==opts.onlyIfMatch))return {modified:false};
    writeFileSync(file+'.tmp',JSON.stringify({etag:randomUUID(),data}));renameSync(file+'.tmp',file);return {modified:true};
  }
};
const port=Number(process.env.DELI_REVIEW_PORT||8791);
http.createServer(async(req,res)=>{
  try{
    if(req.headers.host!=='127.0.0.1:'+port && req.headers.host!=='localhost:'+port){res.writeHead(403).end();return;}
    const url=new URL(req.url,'http://127.0.0.1:'+port);
    if(url.pathname==='/.netlify/functions/deli-review'){
      let body='';for await(const chunk of req){body+=chunk;if(body.length>2500){res.writeHead(413).end();return;}}
      const reply=await handle(new Request(url,{method:req.method,headers:req.headers,body:req.method==='POST'?body:undefined}),store);
      res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(await reply.text());return;
    }
    const name=url.pathname==='/'||/^\/deliapp(?:\/|$)/.test(url.pathname)?'index.html':decodeURIComponent(url.pathname.slice(1));
    const file=resolve(dist,name);
    if(!file.startsWith(resolve(dist)+sep)){res.writeHead(404).end();return;}
    const types={'.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.js':'text/javascript','.css':'text/css'};
    const body=readFileSync(file);res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','cache-control':'no-store','referrer-policy':'no-referrer'});res.end(body);
  }catch{res.writeHead(404).end();}
}).listen(port,'127.0.0.1',()=>console.log('DeliApp · http://127.0.0.1:'+port+'/deliapp'));
