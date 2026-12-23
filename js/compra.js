/* Táper · compra: listas del mes y de cada semana, online o en tienda, pedido mínimo y presupuesto */
"use strict";

// Día de la compra de una semana; la semana en que empiezas, como pronto el día que empiezas
function compraNormal(start){let r=start;for(const d of weekDates(start))if(dow(d)===S.home.shop.delivery){r=d;break}
  const st=S.home.start;return st&&r<st&&st<=addDays(start,6)?st:r}
// Si esa semana vuelves de una pausa, la compra es el día que vuelves (js/pausa.js)
function deliveryDate(start){const r=compraNormal(start);return pausas().length?vueltaEn(start,r)||r:r}
// ¿Lo fresco de ese día sale de la compra de la semana anterior? (se cocina antes de que llegue la de esta)
const deAntes=(start,d)=>{const r=compraNormal(start);if(!(d<r))return false;const v=pausas().length?vueltaEn(start,r):null;return !(v&&d>=v)};
// Formas de comprar y sus tarifas (las pone el supermercado, no el usuario)
const SHOP_MODES={online:"Online",domicilio:"Tienda y envío",tienda:"En tienda"};
const SHOP_ICO={online:"shopping-cart",domicilio:"truck",tienda:"building-store"};
const superInfo=()=>(SUPERS||[]).find(x=>x.id===S.home.super)||(SUPERS||[])[0]||{};
// ¿Reparte este súper en tu código postal? (si no, solo se puede comprar en tienda)
const delivers=sid=>!((superById(sid).sin_reparto||[]).includes(S.home.cp));
const tarifa=(mode,sid)=>{const sp=sid?superById(sid):superInfo();if(mode!=="tienda"&&sid&&!delivers(sid))return {envio:0,minimo:0,soloTienda:true};
  const ent=sp.entrega||{},e=ent[mode]||(mode==="domicilio"?ent.online:null);
  return {envio:Number(e&&e.envio)||0,minimo:Number(e&&e.minimo)||0,gratisDesde:Number(e&&e.gratis_desde)||0}};
const listMode=(m,key)=>S.modes[m+"|"+key]||(key==="mes"?S.home.shop.monthMode:S.home.shop.weekMode);
// Presupuesto de un mes: el que se puso al prepararlo (Navidad, vacaciones…) o el normal
// ¿Ha puesto presupuesto? (en el alta nueva no se pregunta: hasta que lo ponga, no hay tope ni avisos de "te pasas")
// También cuenta el que se puso al preparar el mes, aunque no haya presupuesto general
const budgetMonthNow=()=>{try{return month}catch(e){return todayISO().slice(0,7)}};
const budgetSet=m=>Number(S.home.budget.month)>0||Number(S.home.budget.week)>0||Number(((S.monthPrep||{})[m||budgetMonthNow()]||{}).budget)>0;
// Si solo hay semanal, el del mes es la semana × las semanas del mes. Con mensual y semanal, manda el mensual (la semana sale de él)
const monthBudgetFull=m=>Number(((S.monthPrep||{})[m]||{}).budget)||Number(S.home.budget.month)||(Number(S.home.budget.week)>0?Math.round(Number(S.home.budget.week)*weeksInMonth(m).length*100)/100:0);
const weekBudget=m=>Math.round(monthBudgetFull(m)/Math.max(1,weeksInMonth(m).length)*100)/100;
// Antes, con los dos puestos, el menú usaba el semanal y la cabecera el mensual: se queda el mensual que puso el usuario
if(Number(S.home.budget.month)>0&&Number(S.home.budget.week)>0){const b=S.home.budget;b.week=null;try{localStorage.setItem("taper-v2",JSON.stringify(S))}catch(e){}}
// Semanas del mes que cuentan (las de antes de empezar el plan no)
// La compra del mes va con la primera semana del plan (no con semanas de antes de empezar)
const mesWeek=weeks=>{const c=weeks.length&&pausas().length?corteDe(monthOfWeek(weeks[0])+"|mes"):null,i=c?weeks.findIndex(s=>c.d>=s&&c.d<=addDays(s,6)):-1;if(i>=0)return i;   // al volver de una pausa, la semana en que vuelves
  return Math.max(0,weeks.findIndex(s=>(!S.home.start||addDays(s,6)>=S.home.start)&&!semanaParada(s)))};
const activeWeeks=m=>weeksInMonth(m).filter(s=>(!S.home.start||addDays(s,6)>=S.home.start)&&!semanaParada(s));
const monthBudget=m=>{const b=monthBudgetFull(m),all=weeksInMonth(m).length,n=activeWeeks(m).length;return n<all?Math.round(weekBudget(m)*n*100)/100:b};

// Recorre los platos del mes: qué ingredientes hacen falta, en qué lista y cuándo
function monthUses(m,exceptId){
  const weeks=weeksInMonth(m), out=[];
  weeks.forEach((start,wi)=>{
    const wk=S.plans[start];if(!wk)return;
    for(const sl of buildSlots(start)){
      if(sl.id===exceptId)continue;
      const v=wk.slots[sl.id], r=v&&RX[v.recipe];
      // De la despensa: ya está comprado (no suma nada a la compra)
      if(!r){if(sl.fixed&&!sl.fixed.recipe&&!(v&&v.despensa))out.push({extra:Number(sl.fixed.cost)||0,wi,slot:sl});continue}
      // Sobras de algo ya cocinado: no se compra ni se descuenta otra vez (ya se gastó al cocinarlo)
      if(v.sobra)continue;
      const cook=cookDayFor(v.rep?v.rep.slice(0,10):sl.date);   // si repite el plato de otro día, se compra para aquel día
      // Lo fresco para lo que se cocina antes de que llegue el pedido sale del pedido de la semana anterior
      const freshWi=wi>0&&deAntes(start,cook)?wi-1:wi;
      for(const [pid,q] of slotIng(r,sl))out.push({pid,q,wi,freshWi,date:cook,slot:sl,r});
    }
    // Desayunos, almuerzos y meriendas
    for(const [d,dd] of Object.entries(wk.small||{})){if(d<start||d>addDays(start,6))continue;
      for(const [m,v] of Object.entries(dd)){const r=RX[v.recipe];if(!r)continue;
        const fw=wi>0&&deAntes(start,d)?wi-1:wi, n=smallPortions(d,m);
        for(const [pid,q] of r.ing)out.push({pid,q:q*n,wi,freshWi:fw,date:d,slot:{date:d,meal:m},r})}}
    // Postre: una pieza de fruta o un yogur por persona (js/postre.js)
    if(typeof postreUses==="function")out.push(...postreUses(start,wi));
  });
  return out;
}
// raw: la lista sin restar lo que ya tienes en casa (para apuntar lo comprado de antes sin dar vueltas)
function shopping(m,raw){
  const weeks=weeksInMonth(m), uses=monthUses(m), today=todayISO(), fu={};
  const lists={mes:{}};weeks.forEach((_,i)=>lists[i]={});
  const first={}, freezeGuide={}, bags={}, extras=weeks.map(()=>0);
  const assign=S.assign[m]||{},cortes={},corte=k=>k in cortes?cortes[k]:cortes[k]=pausas().length?corteDe(m+"|"+k):null;
  for(const u of uses){
    if(u.extra!=null){extras[u.wi]+=u.extra;continue}
    const keep=P[u.pid].keep;
    let key=keep==="fresco"?String(u.freshWi):"mes";
    if(key==="mes"&&assign[u.pid]!=null)key=String(assign[u.pid]);
    const ct=corte(key);if(ct&&u.date<ct.d)continue;   // compra que se vuelve a hacer tras una pausa: solo lo de después
    if(keep!=="fresco"&&(!first[u.pid]||u.date<first[u.pid]))first[u.pid]=u.date;
    lists[key][u.pid]=(lists[key][u.pid]||0)+u.q;
    if(u.date>=today){const f=fu[key]=fu[key]||{};if(!f[u.pid]||u.date<f[u.pid])f[u.pid]=u.date}   // primer plato que lo usa desde hoy
    if(keep==="congelar"){(freezeGuide[u.pid]=freezeGuide[u.pid]||[]).push({q:u.q,label:DSHORT[dow(u.slot.date)]+" "+shortDate(u.slot.date),name:u.r.name});
      // Bolsas para congelar de esta lista: una por producto, día y plato
      const id=m+"|"+key+"|"+u.pid+"|"+u.slot.date+"|"+u.r.id, b=(bags[key]=bags[key]||{});
      if(b[id])b[id].q+=u.q;else b[id]={id,pid:u.pid,q:u.q,date:u.slot.date,rid:u.r.id}}
  }
  // Lo que compras siempre aunque no esté en el menú (lo dijiste al subir un ticket): cada mes o cada semana, desde el mes siguiente
  const recur=weeks.map(()=>0),recurOff=[],act=weeks.map((s,i)=>i).filter(i=>(!S.home.start||addDays(weeks[i],6)>=S.home.start)&&S.plans[weeks[i]]&&!semanaParada(weeks[i]));
  for(const r of recurringFor(m)){
    const idx=r.freq==="semana"?act:act.length?[mesWeek(weeks)]:[];
    if(r.pid&&P[r.pid])for(const i of idx){const key=r.freq==="semana"?String(i):"mes";if((corte(key)||{}).antes)continue;lists[key][r.pid]=(lists[key][r.pid]||0)+r.q}
    else{for(const i of idx)recur[i]+=r.amount;recurOff.push(r)}}
  // Lo que te faltaba en la despensa y añadiste a una lista
  // (ya es lo que falta descontando lo que hay en casa: no se vuelve a restar)
  const xb={};for(const [k,its] of Object.entries((S.extraBuy||{})[m]||{}))if(lists[k])for(const [pid,q] of Object.entries(its))if(P[pid]&&q>0){lists[k][pid]=(lists[k][pid]||0)+q;(xb[k]=xb[k]||{})[pid]=(xb[k][pid]||0)+q}
  // Lo que ya tienes en casa no se vuelve a comprar (en las listas que aún están por comprar)
  const net=raw?{have:{},gone:{}}:netStock(m,weeks,lists,fu,xb);
  const out={weeks,lists:{},first,freezeGuide,extras,recurOff,bags:Object.fromEntries(Object.entries(bags).map(([k,v])=>[k,Object.values(v).sort((a,b)=>a.date.localeCompare(b.date))]))};
  const B=S.bought||{};
  for(const key of Object.keys(lists)){
    // Lo ya marcado como comprado se queda con los envases que compraste (aunque luego cambie el menú)
    const items=Object.entries(lists[key]).map(([pid,q])=>{const b=B[checkKey(m,key,pid)],pk=b&&b.q>0?Math.max(1,Math.round(b.q/P[pid].env)):packsFor(pid,q);
      return {pid,q,packs:pk,cost:pk*price(pid),sup:superFor(pid),have:(net.have[key]||{})[pid]||0}});
    const cost=items.reduce((t,i)=>t+i.cost,0);
    // Un grupo por supermercado: cada uno con su envío y su pedido mínimo
    const build=mode=>{
      const groups={};for(const it of items){const g=groups[it.sup]=groups[it.sup]||{sup:it.sup,items:[],cost:0};g.items.push(it);g.cost+=it.cost}
      for(const g of Object.values(groups)){const t=tarifa(mode,g.sup);g.soloTienda=!!t.soloTienda;g.min=t.minimo;
        g.fee=t.gratisDesde&&g.cost>=t.gratisDesde?0:t.envio;g.belowMin=t.minimo>0&&g.cost<t.minimo}
      const gl=Object.values(groups).sort((a,b)=>(b.sup===mainSuper())-(a.sup===mainSuper())||b.cost-a.cost);
      const main=groups[mainSuper()]||gl[0]||{min:tarifa(mode).minimo};
      return {mode,groups:gl,fee:gl.reduce((t,g)=>t+g.fee,0),min:main.min||0,belowMin:gl.some(g=>g.belowMin)};
    };
    let L=build(listMode(m,key));
    // No llega al mínimo para pedir (y no lo ha elegido a mano): se pasa a comprar en tienda, que sí se puede
    if(L.belowMin&&L.mode!=="tienda"&&!S.modes[m+"|"+key]){const was=L;L=build("tienda");L.autoStore={mode:was.mode,min:was.min,short:Math.max(0,was.min-cost)}}
    out.lists[key]={key,items,cost,...L,covered:net.gone[key]||[]};
  }
  const listsTotal=Object.values(out.lists).reduce((t,l)=>t+l.cost+l.fee,0);
  out.extrasTotal=extras.reduce((a,b)=>a+b,0);out.recurTotal=recur.reduce((a,b)=>a+b,0);
  // Lo ya comprado de las listas que se vuelven a hacer tras una pausa
  const antes=i=>{const x=corte(String(i));return x?x.antes:0},antesMes=(corte("mes")||{}).antes||0;out.antesTotal=antesMes+weeks.reduce((t,_,i)=>t+antes(i),0);
  const basics=weeks.length&&weeks.every(semanaParada)?0:Number(S.home.budget.basics)||0;
  out.total=listsTotal+out.extrasTotal+out.recurTotal+out.antesTotal+basics;
  // Gasto previsto por semana (la compra del mes se cuenta en la primera)
  const mw=mesWeek(weeks);out.perWeek=weeks.map((s,i)=>{const l=out.lists[i];return (l?l.cost+l.fee:0)+extras[i]+recur[i]+antes(i)+(i===mw?out.lists.mes.cost+out.lists.mes.fee+antesMes+basics:0)});
  return out;
}
const checkKey=(m,key,pid)=>m+"|"+key+"|"+pid;
// ¿La semana de esta lista (o el mes, la del mes) aún no ha pasado?
function listCurrent(m,key,weeks){weeks=weeks||weeksInMonth(m);const ws=key==="mes"?weeks[weeks.length-1]:weeks[Number(key)];return !!ws&&addDays(ws,6)>=todayISO()}
// ¿Está esta lista aún por comprar? (ni hecha, ni con ticket, y su semana no ha pasado)
const listToBuy=(m,key,weeks)=>!(S.shopDone||{})[shopKey(m,key)]&&!(S.tickets||[]).some(t=>t.m===m&&t.list===key)&&listCurrent(m,key,weeks);
// Resta de las listas de esta semana en adelante lo que ya hay en casa: lo que tienes hoy, menos lo que se gastará antes del
// primer plato de esa lista que lo usa. Lo comprado para listas aún a medias es para ellas (no se resta de otras).
// Lo marcado como comprado no se toca (se queda con lo que compraste).
let netBusy=false;
function netStock(m,weeks,lists,fu,xb){
  const res={have:{},gone:{}},D=S.despensa||{};if(netBusy||typeof despensaState!=="function")return res;
  // Sin nada apuntado (cuenta nueva) no hay despensa que mirar
  if(!Object.keys(S.checks||{}).length&&!Object.keys(S.shopDone||{}).length&&!(S.tickets||[]).length&&!(S.freezer||[]).length&&!(S.bolsas||[]).length&&!(D.adj||[]).length&&!Object.keys(D.set||{}).length&&!Object.keys(S.bought||{}).length)return res;
  const open=Object.keys(lists).filter(k=>listCurrent(m,k,weeks)&&Object.keys(lists[k]).length);if(!open.length)return res;
  netBusy=true;
  try{const st=despensaState().stock;if(!Object.keys(st).length)return res;
    const today=todayISO(),B=S.bought||{},own={};
    for(const [k,b] of Object.entries(B)){const [bm,bk]=k.split("|");if(b&&b.q>0&&listToBuy(bm,bk))own[b.pid]=(own[b.pid]||0)+b.q}
    const line=needByDay(today,addDays(nextMonthOf(m)+"-01",7)),before=(pid,x)=>(line[pid]||[]).reduce((t,[d,q])=>d<x?t+q:t,0);
    for(const k of open){const ws=weeks[k==="mes"?mesWeek(weeks):Number(k)],deliv=ws?deliveryDate(ws):today;
      for(const [pid,q] of Object.entries(lists[k])){if(!P[pid]||B[checkKey(m,k,pid)]||!(st[pid]>0))continue;
        // Lo añadido desde «Lo que falta» (xb) ya descontaba lo de casa: solo se resta de lo que piden los platos
        const x=(fu[k]||{})[pid]||(deliv>today?deliv:today),c=Math.min(q-(((xb||{})[k]||{})[pid]||0),Math.max(0,st[pid]-(own[pid]||0)-before(pid,x)));
        if(c<dpEps(pid))continue;
        if(q-c<dpEps(pid)){delete lists[k][pid];(res.gone[k]=res.gone[k]||[]).push({pid,q:c})}
        else{lists[k][pid]=q-c;(res.have[k]=res.have[k]||{})[pid]=c}}}
  }catch(e){console.error(e)}finally{netBusy=false}
  return res;
}

/* ---------- Recordatorios de compra ----------
   Cada lista (la del mes y la de cada semana) tiene su día: en tienda, el mismo día; online o con entrega,
   el día antes (hay que hacer el pedido). Se recuerda cada día hasta que se hace o se pospone. */
const shopKey=(m,key)=>m+"|"+key;
function shopIsDone(m,l){
  if(!l)return false;
  if((S.shopDone||{})[shopKey(m,l.key)])return true;
  if((S.tickets||[]).some(t=>t.m===m&&t.list===l.key))return true;
  return l.items.length>0&&l.items.every(it=>S.checks[checkKey(m,l.key,it.pid)]);
}
function shopReminders(){
  const out=[],today=todayISO();if(pausaMuda())return out;
  for(const m of [today.slice(0,7),nextMonthOf(today.slice(0,7))]){
    let sh;try{sh=shopping(m)}catch(e){continue}
    for(const l of Object.values(sh.lists)){
      if(!l.items.length)continue;
      const wi=l.key==="mes"?mesWeek(sh.weeks):Number(l.key), ws=sh.weeks[wi];if(!ws)continue;
      if(S.home.start&&addDays(ws,6)<S.home.start)continue;
      const buyDay=deliveryDate(ws), online=l.mode!=="tienda";
      if(buyDay<addDays(today,-3))continue;   // compras ya pasadas: no se recuerdan
      const due=online?addDays(buyDay,l.key==="mes"?-2:-1):buyDay;
      if(shopIsDone(m,l))continue;
      out.push({m,key:l.key,due,online,buyDay,cost:l.cost+l.fee,n:l.items.length,
        title:l.key==="mes"?(online?"🛒 Haz el pedido del mes":"🛒 Hoy toca la compra del mes"):(online?"🛒 Haz el pedido de la semana":"🛒 Hoy toca la compra de la semana"),
        body:`${l.items.length} productos · unos ${eur(l.cost+l.fee)}${online?` · llega el ${DAYS[dow(buyDay)].toLowerCase()}`:""}`});
    }
  }
  return out;
}
// Las que ya tocan (y no se han pospuesto)
const shopDueNow=()=>shopReminders().filter(r=>r.due<=todayISO()&&!(((S.shopSnooze||{})[shopKey(r.m,r.key)]||"")>todayISO()));
// Bolsas para congelar pendientes de una lista
const bagsPending=(sh,key)=>(sh.bags[key]||[]).filter(b=>!(S.bags||{})[b.id]);
// ¿Se ha comprado algo de esta lista? (marcada como hecha, con su ticket o con algo tachado). Que haya llegado su día no basta:
// recién hecho el alta no se piden tickets ni se manda congelar lo que aún está en la tienda
const shopStarted=(m,l)=>!!l&&(shopIsDone(m,l)||l.items.some(it=>S.checks[checkKey(m,l.key,it.pid)]));
// Compras hechas (o empezadas) sin ticket subido, de los últimos días
function ticketDue(){
  const out=[],today=todayISO(),cur=today.slice(0,7),[y,mm]=cur.split("-").map(Number),prev=iso(new Date(y,mm-2,1)).slice(0,7);
  for(const m of [prev,cur]){let sh;try{sh=shopping(m)}catch(e){continue}
    for(const l of Object.values(sh.lists)){if(!l.items.length||!shopStarted(m,l))continue;
      const ws=sh.weeks[l.key==="mes"?mesWeek(sh.weeks):Number(l.key)];if(!ws)continue;const day=deliveryDate(ws),k=shopKey(m,l.key);
      if((S.tickets||[]).some(t=>t.m===m&&t.list===l.key)||(S.ticketSkip||{})[k])continue;
      const done=!!(S.shopDone||{})[k];
      if(!(done||day<=today)||day<addDays(today,-5))continue;
      out.push({m,key:l.key,day,k,title:l.key==="mes"?"la compra del mes":"la compra de la semana"})}}
  return out;
}
function askTicket(m,key){
  // Si acabas de decir «Ya he hecho esta compra», lo que no habías marcado se dio por comprado: se dice qué
  const as=lastAssumed&&lastAssumed.k===shopKey(m,key)?lastAssumed.pids.filter(p=>P[p]):[];lastAssumed=null;
  showDialog(`<div class="mod">${closeBtn}<div class="veb">Compra hecha</div><h2 class="vh" style="font-size:1.8rem">¿Subes el <em>ticket</em>?</h2>
    ${as.length?`<p class="small infobox">He dado por comprado lo que no habías marcado: ${esc(as.slice(0,8).map(p=>P[p].name.toLowerCase()).join(", "))}${as.length>8?` y ${as.length-8} más`:""}. Si algo no lo encontraste, desmárcalo en la lista y no contará en tu despensa. Con el ticket se corrige solo.</p>`:""}
    <p>Así sé lo que has gastado de verdad y corrijo los precios para todos.</p>
    <div class="actions"><button class="btn wide" id="atScan">${ico("receipt")} Subir el ticket</button></div>
    <div class="actions"><button class="btn ghost" id="atLater">Luego</button><button class="btn ghost" id="atNo">No tengo ticket</button></div></div>`);
  dlg.querySelector("#atScan").onclick=()=>openTicketScan(listMode(m,key)!=="tienda",null,{m,key});
  dlg.querySelector("#atLater").onclick=()=>dlg.close();
  dlg.querySelector("#atNo").onclick=()=>{S.ticketSkip=S.ticketSkip||{};S.ticketSkip[shopKey(m,key)]=todayISO();save();dlg.close();render()};
}
// Cantidad de una línea de ticket en la unidad del producto (al peso: los kilos; si no, envases)
// (si era un producto con su envase en ese súper, su envase)
const lineQty=l=>{const p=P[l.pid];return l.kg&&p.unit==="g"?l.kg*1000:Math.max(1,l.qty||1)*(l.env||p.env)};
// Compras fuera del menú que se repiten (S.recurring): {id,pid,desc,amount,q,freq:"mes"|"semana",from:"AAAA-MM"}
const recurringFor=m=>(S.recurring||[]).filter(r=>r.from<=m);
// «Ya he hecho esta compra»: lo que no habías marcado se da por comprado y se marca (así se ve y se puede desmarcar);
// se apunta qué fue para decirlo (askTicket). Devuelve esos productos
let lastAssumed=null;
function markShopDone(m,key){
  const as=[];let l=null;try{l=shopping(m).lists[key]}catch(e){console.error(e)}
  S.shopDone=S.shopDone||{};S.shopDone[shopKey(m,key)]=todayISO();
  try{S.checkedAt=S.checkedAt||{};
    for(const it of l?l.items:[]){const k=checkKey(m,key,it.pid);if(S.checks[k])continue;S.checks[k]=true;S.checkedAt[k]=todayISO();snapBought(k,it);as.push(it.pid)}
    despensaData().snap[shopKey(m,key)]=1}catch(e){console.error(e)}
  lastAssumed={k:shopKey(m,key),pids:as};save();return as;
}
// Lo que tienes en casa (la despensa) menos lo que piden los demás platos que vienen; null si la despensa está vacía
function inventory(m,exceptId){
  let st;try{st=despensaState().stock}catch(e){return null}
  if(!Object.keys(st).length)return null;
  const today=todayISO(),{need}=upcomingNeed(today,addDays(today,35),exceptId);
  const inv={};for(const [pid,q] of Object.entries(st))inv[pid]=q-(need[pid]||0);
  return inv;
}
// Completa un pedido online que no llega al mínimo adelantando cosas de la compra del mes
function fillToMinimum(m,wi){
  const sh=shopping(m), l=sh.lists[wi], min=l.min||0;
  // Con varios supermercados se completa el del principal
  const g=(l.groups||[]).find(x=>x.sup===mainSuper());if(g)l.cost=g.cost;
  const deliv=deliveryDate(sh.weeks[wi]);
  let cost=l.cost;const a=S.assign[m]=S.assign[m]||{};const moved=[];
  const cands=sh.lists.mes.items.filter(it=>!S.checks[checkKey(m,"mes",it.pid)]&&(sh.first[it.pid]||"")>=deliv).sort((x,y)=>y.cost-x.cost);
  for(const it of cands){if(cost>=min)break;a[it.pid]=wi;cost+=it.cost;moved.push(P[it.pid].name)}
  save();return {moved,ok:cost>=min,cost};
}

// Cuánto costaría la misma compra en cada supermercado con precios. Lo que un súper no tiene se cuenta al precio de Mercadona
// (o al estimado), que es lo mismo que usa la lista si lo eliges: lo que se enseña aquí es lo que sale después.
// ok: sus precios son recientes y tiene casi todo (si faltan más del 15 % de los productos no se puede comparar)
function compareSupers(l){
  return (SUPERS||[]).filter(x=>superHasPrices(x.id)).map(({id:sid})=>{let cost=0,miss=0;
    for(const it of l.items){const v=superPrice(sid,it.pid);if(v==null)miss++;cost+=it.packs*(v??(mprice(it.pid)?mprice(it.pid).precio:P[it.pid].est))}
    const fresh=superFresh(sid);return {sid,cost,miss,n:l.items.length,date:superDate(sid),fresh,ok:fresh&&miss<=l.items.length*0.15}}).sort((a,b)=>a.cost-b.cost);
}
// Toda la comida del mes (la despensa y el fresco de cada semana) en una sola lista
const monthItems=m=>({items:Object.values(shopping(m).lists).flatMap(l=>l.items)});
// Cambiar de súper principal: la lista entera pasa a sus precios. Devuelve cómo deshacerlo
function useSuper(sid){
  const H=S.home,was=JSON.stringify([H.super,H.supers,H.shop.strategy]);
  H.super=sid;H.supers=[...new Set([...(H.supers||[]),sid])];H.shop.strategy="principal";checkBudget();save();
  return ()=>{const [a,b,c]=JSON.parse(was);H.super=a;if(b)H.supers=b;else delete H.supers;if(c)H.shop.strategy=c;else delete H.shop.strategy;checkBudget();save()};
}

/* ---------- Envío o tienda ----------
   Compara formas de repartir la compra del mes (despensa, congelados) y la semanal (fresco):
   envíos de todo el mes y si cada pedido online llega al mínimo. */
const SHOP_PLANS=[
  {id:"online",month:"online",week:"online",t:"Todo online",d:"Te lo traen todo, si cada pedido llega al mínimo"},
  {id:"mixto",month:"online",week:"tienda",t:"Despensa online, fresco en tienda",d:"Un solo pedido grande al mes y el fresco lo compras tú"},
  {id:"domicilio",month:"domicilio",week:"tienda",t:"Despensa en tienda con entrega, fresco en tienda",d:"Compras en la tienda y te llevan a casa lo que pesa"},
  {id:"tienda",month:"tienda",week:"tienda",t:"Todo en tienda",d:"Sin envíos: lo llevas tú"}
];
function shopPlans(m){
  const keep={month:S.home.shop.monthMode,week:S.home.shop.weekMode},keepModes={};
  for(const k of Object.keys(S.modes))if(k.startsWith(m+"|")){keepModes[k]=S.modes[k];delete S.modes[k]}
  const out=[];
  try{
    for(const p of SHOP_PLANS){
      if(!Object.keys(superInfo().entrega||{}).includes(p.month==="domicilio"?"domicilio":p.month)&&p.month!=="tienda")continue;
      S.home.shop.monthMode=p.month;S.home.shop.weekMode=p.week;
      const sh=shopping(m),lists=Object.values(sh.lists).filter(l=>l.items.length);
      const fees=lists.reduce((t,l)=>t+l.fee,0),orders=lists.filter(l=>l.mode!=="tienda").length;
      const below=lists.filter(l=>l.belowMin).length,trips=lists.filter(l=>l.mode==="tienda").length,auto=lists.filter(l=>l.autoStore).length,min=Math.max(0,...lists.map(l=>l.autoStore?l.autoStore.min:0));
      out.push({...p,fees,orders,below,trips,auto,min,total:sh.total})}
  }finally{S.home.shop.monthMode=keep.month;S.home.shop.weekMode=keep.week;Object.assign(S.modes,keepModes)}
  const cur=out.find(p=>p.month===keep.month&&p.week===keep.week&&!Object.keys(keepModes).length);
  // Recomendada: la más barata que te lleva la despensa a casa sin pedidos por debajo del mínimo
  const by=(a,b)=>a.fees-b.fees||a.trips-b.trips;
  const ok=out.filter(p=>!p.below), deliv=ok.filter(p=>p.month!=="tienda");
  const best=(deliv.length?deliv:ok.length?ok:out).slice().sort(by)[0], cheapest=(ok.length?ok:out).slice().sort(by)[0];
  return {plans:out,cur,best,cheapest};
}

/* ---------- Resumen del mes ---------- */
// Analiza un mes: presupuesto previsto y real, por qué se desvió, objetivos y propuesta para el siguiente
function monthReview(m){
  const sh=shopping(m), budget=monthBudget(m), weeks=sh.weeks;
  // Lo pagado de verdad: como en la cabecera y el historial (tickets por la fecha de la compra + lo apuntado a mano)
  const realEntries=Object.values(sh.lists).filter(l=>l.items.length&&((S.tickets||[]).some(t=>t.m===m&&t.list===l.key)||Number((S.spent||{})[m+"|"+l.key])>0));
  const real=typeof paidOf==="function"?paidOf(m).total:0;
  const listsWith=Object.values(sh.lists).filter(l=>l.items.length).length;
  const fees=Object.values(sh.lists).reduce((t,l)=>t+l.fee,0);
  const eaten=weeks.reduce((t,st)=>t+(S.plans[st]?weekCost(st):0),0);
  const spent=real&&realEntries.length>=listsWith?real:sh.total;
  const reasons=[];
  if(fees>0)reasons.push({eur:fees,txt:`Envíos a domicilio: ${eur(fees)}`,fix:{weekMode:"tienda"},fixTxt:"Compra semanal en tienda, llevándotela tú"});
  if(sh.extrasTotal>0)reasons.push({eur:sh.extrasTotal,txt:`Caprichos y platos fijos sin receta: ${eur(sh.extrasTotal)}`});
  const over=weeks.filter(st=>S.plans[st]&&weekCost(st)>weekFoodTarget(st,true)+0.5);
  if(over.length)reasons.push({eur:over.reduce((t,st)=>t+weekCost(st)-weekFoodTarget(st,true),0),txt:`${over.length} ${over.length===1?"semana se pasó":"semanas se pasaron"} incluso con los platos más baratos que encajaban`,fix:{sacrifice:"proteina"},fixTxt:"Menos pescado y carne"});
  const stock=sh.total-fees-sh.extrasTotal-(Number(S.home.budget.basics)||0)-eaten;
  if(stock>5)reasons.push({eur:stock,txt:`Envases enteros: ${eur(stock)} de comida que queda en casa para otras semanas (arroz, aceite de los botes, congelados…)`});
  if(real&&realEntries.length>=listsWith&&real>sh.total+3)reasons.push({eur:real-sh.total,txt:`Pagaste ${eur(real-sh.total)} más de lo previsto en la lista: compras fuera de la lista o precios distintos`});
  const sp=typeof spendingOf==="function"?spendingOf(m):null;
  if(sp&&sp.off>3)reasons.push({eur:sp.off,txt:`Compraste ${eur(sp.off)} fuera de la lista (${sp.top.slice(0,3).map(t=>t.desc.toLowerCase()).join(", ")}…)`});
  reasons.sort((a,b)=>b.eur-a.eur);
  // Objetivos: proteína, entrenos y comidas fuera o cambiadas
  const days=[];const [y,mm]=m.split("-").map(Number);for(let d=1;d<=new Date(y,mm,0).getDate();d++)days.push(iso(new Date(y,mm-1,d)));
  const past=days.filter(d=>d<todayISO()&&S.plans[weekStartFor(d)]);
  let protDays=0,protOk=0;for(const d of past){const pt=dayProtein(me(),d);if(pt&&!pt.unknown){protDays++;if(pt.got>=pt.target*0.85)protOk++}}
  let planned=0,done=0;for(const d of past){const ps=plannedSessions(d);planned+=ps.length;const res=((S.sport||{})[d]||{}).res||{};ps.forEach((_,i)=>{if(!res[i]||res[i].st!=="no")done++})}
  const meals=Object.entries(S.meals||{}).filter(([k])=>k.startsWith(m));
  const out=meals.filter(([,v])=>v.status==="fuera").length, other=meals.filter(([,v])=>v.status==="otro").length, notCooked=meals.filter(([,v])=>v.status==="nada").length;
  const proposal=Math.ceil(Math.max(spent,budget*0.5)/5)*5;
  // Sin presupuesto puesto no hay con qué compararlo: nunca «te pasaste»
  const noBudget=!budgetSet(m)||!(budget>0);
  return {m,budget,noBudget,eaten,stock:Math.max(0,stock),forecast:sh.total,real,realComplete:realEntries.length>=listsWith&&real>0,spent,ok:noBudget||spent<=budget,reasons,protDays,protOk,planned,done,out,other,notCooked,proposal,fees};
}
