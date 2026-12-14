export const stores = [
  {id:'comal',name:'Comal de la casa',kind:'Cocina mexicana',eta:'20–30 min',items:[['Tacos al comal',6500],['Agua de jamaica',2500],['Flan de vainilla',3500]]},
];
export const money = cents => (cents / 100).toLocaleString('es-MX',{style:'currency',currency:'MXN'});
export const deliveryFee = 3500;
export function total(store,qty,mode) {
  return store.items.reduce((sum,[,price],i)=>sum+price*qty[i],0)+(mode==='delivery'?deliveryFee:0);
}
