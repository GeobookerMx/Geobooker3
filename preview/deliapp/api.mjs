import {randomUUID} from 'node:crypto';
import {workspace,identify,view,command} from './domain.mjs';
export async function handle(request,store){
  const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-robots-tag':'noindex'}});
  try{
    if(request.method==='POST' && request.headers.get('content-type')!=='application/json') return json('Formato inválido',415);
    if(!['GET','POST'].includes(request.method))return json('Método inválido',405);
    const raw=request.method==='POST'?await request.text():'{}';
    if(raw.length>2400)return json('Formulario demasiado grande',413);
    const c=JSON.parse(raw);
    if(c.action==='start'){
      const id=randomUUID(),{keys,state}=workspace();
      await store.setJSON(id,state,{onlyIfNew:true});return json({id,keys},201);
    }
    const id=request.headers.get('x-room')||'';
    if(!/^[a-f0-9-]{36}$/.test(id))return json('Sesión inválida',401);
    const entry=await store.getWithMetadata(id,{type:'json',consistency:'strong'});
    const role=entry&&identify(entry.data,request.headers.get('authorization')||'');
    if(!role)return json('Sesión inválida',403);
    if(request.method==='POST'){
      try{command(entry.data,role,c);}catch(e){return json(e.message,409);}
      const {modified}=await store.setJSON(id,entry.data,{onlyIfMatch:entry.etag});
      if(!modified)return json('El folio cambió. Actualiza e intenta otra vez.',409);
    }
    return json(view(entry.data,role));
  }catch{return json('No se pudo completar la solicitud.',503);}
}
