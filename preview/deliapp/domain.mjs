import {randomBytes,createHash} from 'node:crypto';
import {stores,total} from '../../src/features/deliapp/catalog.js';
const token=()=>randomBytes(20).toString('hex');
const digest=text=>createHash('sha256').update(text).digest('hex');
const roles=['cliente','negocios','repartidor','operaciones'];
export function workspace(){
  const keys=Object.fromEntries(roles.map(role=>[role,token()]));
  return {keys,state:{auth:Object.fromEntries(roles.map(r=>[r,digest(keys[r])])),orders:[],merchant:'Borrador',courier:'Borrador',available:false,unit:null,open:true,onMap:false}};
}
export function identify(state,key){return roles.find(r=>state.auth[r]===digest(key));}
export function view(s,role){
  const orders=s.orders.filter(o=>role!=='repartidor'||(s.courier==='Aprobado' && o.mode==='delivery' && ['Listo','Asignado','En camino','Entregado'].includes(o.status)));
  return {open:s.open,onMap:s.onMap,pin:s.onMap?{label:stores[0].name+' · Coacalco'}:null,orders:orders.map(({key,...o})=>o),merchant:['negocios','operaciones'].includes(role)?s.merchant:undefined,
    courier:['repartidor','operaciones'].includes(role)?s.courier:undefined,
    unit:role==='operaciones'||role==='repartidor'?s.unit:undefined,available:role==='repartidor'?s.available:undefined};
}
const vehicles=['Bicicleta','Bicicleta eléctrica','Motocicleta','Automóvil'];
export function command(s,role,c){
  const check=(ok,msg)=>{if(!ok) throw Error(msg);};
  if(c.action==='order' && role==='cliente'){
    check(/^[\w-]{8,80}$/.test(c.key||''),'Falta referencia de compra.');
    const shop=stores.find(x=>x.id===c.store);
    check(shop && ['delivery','pickup'].includes(c.mode) && Array.isArray(c.qty) && c.qty.length===shop.items.length && c.qty.every(q=>Number.isInteger(q)&&q>=0&&q<=10)&&c.qty.some(Boolean),'Revisa tu carrito.');
    const prior=s.orders.find(o=>o.key===c.key);
    if(prior){check(prior.store===shop.id && prior.mode===c.mode && String(prior.qty)===String(c.qty),'El carrito cambió.');return;}
    check(s.open,'La cocina cerró. No se confirmó la compra.');
    check(s.orders.length<60,'Esta sesión llegó a su límite de folios.');
    s.orders.unshift({id:'COA-'+String(s.orders.length+1).padStart(4,'0'),key:c.key,store:shop.id,qty:c.qty,mode:c.mode,total:total(shop,c.qty,c.mode),status:'Recibido',history:[['Recibido',Date.now()]]});
    return;
  }
  if(c.action==='apply' && ['negocios','repartidor'].includes(role)){
    const prop=role==='negocios'?'merchant':'courier';
    check(s[prop]==='Borrador','Ya enviaste la solicitud.');
    if(role==='repartidor'){
      check(vehicles.includes(c.vehicle) && ['INE','Licencia vigente'].includes(c.identity),'Selecciona vehículo e identificación.');
      const motor=['Motocicleta','Automóvil'].includes(c.vehicle);
      check(!motor||c.license===true,'Verifica la licencia vigente.');
      s.unit={vehicle:c.vehicle,identity:c.identity,license:motor};
    }
    if(role==='negocios')s.preferences={open:c.open===true,onMap:c.onMap===true};
    s[prop]='En revisión';return;
  }
  if(c.action==='approve' && role==='operaciones'){
    check(['courier','merchant'].includes(c.subject)&&s[c.subject]==='En revisión','Expediente fuera de revisión.');
    if(c.subject==='merchant')Object.assign(s,s.preferences);
    s[c.subject]='Aprobado';return;
  }
  if(c.action==='setting' && role==='negocios'){
    check(s.merchant==='Aprobado' && ['open','onMap'].includes(c.field) && typeof c.value==='boolean','Se requiere titular aprobado.');
    s[c.field]=c.value;return;
  }
  if(c.action==='availability' && role==='repartidor'){
    check(s.courier==='Aprobado','Primero se revisa tu expediente.');
    s.available=c.online===true;return;
  }
  if(c.action==='step'){
    const o=s.orders.find(x=>x.id===c.id);
    check(o && o.status===c.from,'Actualiza el folio antes de continuar.');
    const kitchen={Recibido:'En preparación','En preparación':'Listo',Listo:o.mode==='pickup'?'Entregado':null};
    const driver={Listo:'Asignado',Asignado:'En camino','En camino':'Entregado'};
    const next=role==='negocios'&&s.merchant==='Aprobado'?kitchen[o.status]:
      role==='repartidor'&&s.courier==='Aprobado'&&o.mode==='delivery'&&(o.status!=='Listo'||s.available)?driver[o.status]:null;
    check(next,'Acción no disponible para este rol.');
    o.status=next;o.history.push([next,Date.now()]);return;
  }
  throw Error('Acción no permitida.');
}
