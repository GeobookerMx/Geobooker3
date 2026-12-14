const path='/.netlify/functions/deli-review';
let sessionPromise;
async function init(){
  const invite=new URLSearchParams(location.hash.slice(1)).get('inv');
  if(invite){
    const [id,role,key]=invite.split('.');
    if(/^[a-f0-9-]{36}$/.test(id)&&['cliente','negocios','repartidor','operaciones'].includes(role)&&/^[a-f0-9]{40}$/.test(key)){
      sessionStorage.setItem('deli.review',JSON.stringify({id,keys:{[role]:key}}));
      history.replaceState(null,'',location.pathname+location.search);
    }
  }
  const cached=sessionStorage.getItem('deli.review');
  if(cached)return JSON.parse(cached);
  const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'start'})});
  if(!r.ok)throw Error('El servidor de prueba no está disponible.');
  const room=await r.json();sessionStorage.setItem('deli.review',JSON.stringify(room));return room;
}
export function session(){
  if(!sessionPromise)sessionPromise=init().catch(e=>{sessionPromise=null;throw e;});
  return sessionPromise;
}
export async function query(role,cmd){
  const room=await session();
  if(!room.keys[role])throw Error('Abre el enlace de prueba de tu rol.');
  const r=await fetch(path,{method:cmd?'POST':'GET',headers:{'Content-Type':'application/json','x-room':room.id,authorization:room.keys[role]},body:cmd?JSON.stringify(cmd):undefined,cache:'no-store'});
  const data=await r.json();if(!r.ok)throw Error(data);return data;
}
