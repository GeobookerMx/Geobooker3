import path from 'node:path';
import fs from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
import http from 'node:http';
import { build } from 'esbuild';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root=process.cwd();
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'house-ads-qa-'));
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+k8x0AAAAASUVORK5CYII=','base64');
const stub=`
const rows=[];
const calls=[];
window.__calls=calls;
const png='data:image/png;base64,${png.toString('base64')}';
function from(table){
  let values, id;
  const query={
    select(){return query},
    order(){return Promise.resolve({data:rows.slice(),error:null})},
    eq(key,value){id=value;return query},
    insert(v){values=v; return query},
    update(v){values=v; return query},
    single(){ let r=id?rows.find(x=>x.id===id):null;if(r)Object.assign(r,values);else {r={...values,id:crypto.randomUUID()};rows.push(r)};calls.push(['save',r.status]);return Promise.resolve({data:{id:r.id},error:null}) },
    then(resolve){resolve({data:table==='house_ad_metrics_v1'?[]:rows,error:null})}
  };return query;
}
export const supabase={from,auth:{getUser:async()=>({data:{user:{id:'00000000-0000-4000-8000-000000000001'}}})},storage:{from:()=>({upload:async(path)=>{calls.push(['upload',path]);return {error:null}},getPublicUrl:()=>({data:{publicUrl:png}})})},rpc:async(name,p)=>{calls.push([name,p]);if(name==='get_house_ads_v1')return {data:rows.filter(r=>r.status==='active'),error:null};return {error:null}}};
`;
const entry=`
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Toaster} from 'react-hot-toast';
import HouseAdsPanel from './src/components/admin/HouseAdsPanel.jsx';
import HouseAdSlot from './src/components/ads/HouseAdSlot.jsx';
function Fixture(){const [show,setShow]=useState(false);return <><Toaster/><HouseAdsPanel adSpaces={[{id:'space-1',name:'max_espacio',display_name:'Máximo Espacio',is_active:true}]}/><button onClick={()=>setShow(v=>!v)}>Vista pública</button>{show&&<HouseAdSlot spaceName="max_espacio"/>}</>}
createRoot(document.getElementById('root')).render(<Fixture/>);
`;
await build({stdin:{contents:entry,resolveDir:root,loader:'jsx'},bundle:true,format:'iife',outfile:path.join(dir,'app.js'),plugins:[{name:'fixture-supabase',setup(b){b.onResolve({filter:/\/lib\/supabase$/},()=>({path:'stub',namespace:'fixture'}));b.onResolve({filter:/\/services\/adService$/},()=>({path:'location',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:args.path==='stub'?stub:"export const getStoredUserCountryCode=()=> 'MX';",loader:'js'}));}}]});
await fs.writeFile(path.join(dir,'index.html'),'<html><body><div id="root"></div><script src="/app.js"></script></body></html>');
const server=http.createServer(async(req,res)=>{const name=req.url==='/app.js'?'app.js':'index.html';res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':'text/html');res.end(await fs.readFile(path.join(dir,name)));});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1200,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.getByRole('button',{name:'Nueva publicidad propia / demo'}).click();
  await page.locator('input[type=file]').first().setInputFiles({name:'lovia-test.png',mimeType:'image/png',buffer:png});
  await page.getByRole('button',{name:'Guardar sin cobrar'}).click();
  await page.getByText('LovIA · Borrador').waitFor();
  await page.getByRole('button',{name:'Activar',exact:true}).click();
  await page.getByText('LovIA · Activa').waitFor();
  await page.getByRole('button',{name:'Vista pública'}).click();
  const aside=page.getByRole('complementary',{name:'Publicidad propia'});
  await aside.waitFor();
  assert.equal(await aside.getByRole('link').getAttribute('href'),'https://lovia.com.mx/');
  assert.match(await aside.innerText(),/Publicidad propia · LovIA/);
  await aside.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>window.__calls.some(x=>x[0]==='record_house_ad_event_v1'&&x[1].p_event_type==='impression'));
  await page.getByRole('button',{name:'Pausar',exact:true}).click();
  await page.getByText('LovIA · Pausada').waitFor();
  await page.getByRole('button',{name:'Vista pública'}).click();
  await page.getByRole('button',{name:'Vista pública'}).click();
  await page.waitForFunction(()=>window.__calls.filter(x=>x[0]==='get_house_ads_v1').length>=2);
  await aside.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  assert.deepEqual((await page.evaluate(()=>window.__calls.filter(x=>x[0]==='save').map(x=>x[1]))),['draft','active','paused']);
  console.log('PASS: actual React panel upload, draft, activation, real public component, measured visible impression and pause. Mock backend only.');
} finally {if(browser)await browser.close();server.close();await fs.rm(dir,{recursive:true,force:true});}
