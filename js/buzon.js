/* Táper · buzón de la suite: Plato (la app de nutrición) dice qué necesitas comer y Táper cocina para eso.
   - Llega «plato.orden.v1»: por día y comida, calorías, proteína mínima, hidratos, tope de coste, lo excluido y el tiempo.
   - Sale «taper.menu.v1»: tus platos con tu ración, sus macros, su coste y la compra de tu parte.
   - Las dos apps comparten dominio y, con él, la base IndexedDB «suite» (almacén «buzon», una clave por esquema). Cada app
     solo escribe sus claves. Si no la comparten (en iPhone cada app instalada tiene la suya), va el mismo documento en un archivo.
   - Nada cambia hasta que lo aceptas, y lo comprado, lo cocinado y lo elegido a mano se respeta.
   - Lo excluido manda sobre todo (puede ser una alergia): pasa por canEat, como las alergias de tu perfil, y así no sale por ningún
     camino. Se quita también de lo comprado, lo fijo y lo elegido a mano; si no queda ningún plato, el hueco se queda vacío y se avisa.
   El contrato está en el repositorio de Plato: docs/contrato-suite.md
   S.orden = {doc, desde (cuándo se aceptó), antes (tu ración de antes)} · S.ordenVista = última orden contestada. */
"use strict";

const ORDEN_ESQ="plato.orden.v1",MENU_ESQ="taper.menu.v1";
let ordenNueva=null;   // la que hay en el buzón y aún no has contestado

/* ---------- La base compartida ---------- */
function suiteTx(modo,fn){
  return new Promise((ok,mal)=>{
    if(typeof indexedDB==="undefined")return ok(null);
    const q=indexedDB.open("suite");   // sin número de versión: vale la que haya
    q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains("buzon"))q.result.createObjectStore("buzon")};
    q.onerror=()=>mal(q.error);q.onblocked=()=>mal(new Error("buzón ocupado"));
    q.onsuccess=()=>{const db=q.result;let r;
      try{const t=db.transaction("buzon",modo);r=fn(t.objectStore("buzon"));
        t.oncomplete=()=>{db.close();ok(r?r.result:null)};t.onerror=t.onabort=()=>{db.close();mal(t.error)}}
      catch(e){db.close();mal(e)}};
  });
}

/* ---------- La orden ---------- */
const ordNum=(v,max)=>typeof v==="number"&&isFinite(v)?Math.min(max,Math.max(0,v)):0;
const ordTxt=v=>typeof v==="string"?v.trim().slice(0,80):"";
const ordDia=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v);
// Se queda solo con lo que se entiende (puede venir de un archivo); null si no es una orden de Plato
function leeOrden(o){
  const d=o&&o.datos;if(!o||o.esquema!==ORDEN_ESQ||!d||!Array.isArray(d.dias)||isNaN(Date.parse(o.generado)))return null;
  const dias=d.dias.slice(0,60).filter(x=>x&&ordDia(x.fecha)).map(x=>({fecha:x.fecha,kcal:ordNum(x.kcal,9000),proteina_g:ordNum(x.proteina_g,500),
    comidas:(Array.isArray(x.comidas)?x.comidas:[]).filter(c=>c&&(c.momento==="comida"||c.momento==="cena")).slice(0,2).map(c=>({momento:c.momento,taper:c.taper===true,
      kcal:ordNum(c.kcal,5000),proteina_g:ordNum(c.proteina_g,300),proteina_min_g:ordNum(c.proteina_min_g,150),hidratos_g:ordNum(c.hidratos_g,800),
      coste_max_eur:c.coste_max_eur==null?null:ordNum(c.coste_max_eur,200)}))})).filter(x=>x.comidas.length).sort((a,b)=>a.fecha<b.fecha?-1:1);
  if(!dias.length)return null;
  const txts=a=>[...new Set((Array.isArray(a)?a:[]).map(ordTxt).filter(Boolean))].slice(0,60);
  return {generado:new Date(o.generado).toISOString(),desde:dias[0].fecha,hasta:dias[dias.length-1].fecha,ronda:Math.max(1,Math.round(ordNum(d.ronda,9))),dias,
    semana:d.presupuesto&&d.presupuesto.semana_eur>0?ordNum(d.presupuesto.semana_eur,5000):null,excluidos:txts(d.excluidos),
    minutos:ordNum(d.cocina&&d.cocina.minutos_dia,300),barata:txts(d.proteina_barata)};
}
// La orden aceptada, mientras le queden días
const ordenActiva=()=>S.orden&&S.orden.doc&&S.orden.doc.hasta>=todayISO()?S.orden.doc:null;
// Por día y comida, y las recetas con algo excluido: se preparan una vez por orden (el menú lo pregunta miles de veces)
let _ordC={};
function ordenIdx(o){
  if(_ordC.o!==o||_ordC.R!==R){const m={};for(const x of o.dias)for(const c of x.comidas)m[x.fecha+"|"+c.momento]=c;
    _ordC={o,R,m,prod:{},exc:new Set(o.excluidos.length?R.filter(r=>ordenExcluidos(r,o.excluidos).length):[])}}
  return _ordC}
const ordenComida=(o,d,meal)=>ordenIdx(o).m[d+"|"+meal]||null;
// Lo que tiene que cumplir un hueco: lo que comes ese día y, si sale táper, la comida de mañana
function ordenDeHueco(slot){
  const o=ordenActiva();if(!o)return [];const out=[];
  if((slot.eaters||[]).some(isMe))out.push(ordenComida(o,slot.date,slot.meal));
  if((slot.tupper||[]).some(isMe))out.push(ordenComida(o,addDays(slot.date,1),"comida"));
  return out.filter(Boolean);
}

/* ---------- Lo excluido (Plato lo manda en palabras: «champiñones», «marisco»…) ---------- */
const ordRaiz=w=>w.replace(/ces$/,"z").replace(/([nrldj])es$/,"$1").replace(/s$/,"");
const ordPalabras=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>1&&!["de","del","la","el","los","las","con","sin","en","al"].includes(w)).map(ordRaiz);
let _ordRec=new Map();
function ordenPalabrasReceta(r){
  let w=_ordRec.get(r);
  if(!w){w=[r.group+" "+String(r.main).replace(/_/g," ")].concat(r.ing.map(([p])=>P[p]?[P[p].name].concat(P[p].org||[],P[p].alg||[]).join(" "):"")).map(ordPalabras);_ordRec.set(r,w)}
  return w}
// Lo que lleva un plato de la lista de excluidos (cada término, entero, en un mismo ingrediente)
function ordenExcluidos(r,lista){
  return lista.filter(t=>{const ws=ordPalabras(t);return ws.length&&ordenPalabrasReceta(r).some(i=>ws.every(w=>i.includes(w)))})}

// ¿Lleva algo que excluye la orden que sigues? Solo cuenta para ti: los demás comen lo suyo
const ordenNoPuede=(p,r)=>{if(!S.orden||!isMe(p))return false;const o=ordenActiva();return !!o&&!!o.excluidos.length&&ordenIdx(o).exc.has(r)};
// Lo mismo con un producto suelto (el postre)
const ordenProducto=pid=>{const o=ordenActiva();if(!o||!o.excluidos.length)return false;const c=ordenIdx(o).prod;
  if(!(pid in c))c[pid]=ordenExcluidos({group:"",main:"",ing:[[pid,1]]},o.excluidos).length>0;return c[pid]};

/* ---------- Cómo influye en el menú ---------- */
// La proteína mínima de cada comida. Si no dejara nada, manda que haya plato. Lo excluido no llega aquí: lo quita canEat
function ordenFiltra(slot,list){
  const o=ordenActiva(),cs=o?ordenDeHueco(slot):[];if(!cs.length)return list;
  const f=adultFactor(me(),slot),min=Math.max(...cs.map(c=>c.proteina_min_g));
  const ok=list.filter(r=>Math.round((r.prot||0)*f)>=min);
  return ok.length?ok:list}
// Lo demás suma o resta puntos: calorías, proteína e hidratos de esa comida, tope de coste, tiempo y proteína barata
function ordenPuntos(r,slot){
  const o=ordenActiva(),cs=o?ordenDeHueco(slot):[];if(!cs.length)return 0;
  const f=adultFactor(me(),slot),lejos=(hay,toca)=>toca>0?Math.min(1,Math.abs(hay-toca)/toca):0;let s=0;
  for(const c of cs){
    s-=12*lejos((r.kcal||0)*f,c.kcal)+5*lejos((r.carb||0)*f,c.hidratos_g);
    if(c.proteina_g)s-=22*Math.max(0,1-(r.prot||0)*f/c.proteina_g);
    // Por euro de más y sin tope: aunque nada quepa, lo más barato sigue ganando. Pesa más en cada renegociación
    if(c.coste_max_eur)s-=4*o.ronda*Math.max(0,rationCost(r)*f-c.coste_max_eur)}
  s/=cs.length;
  if(o.minutos&&recipeTime(r)>o.minutos)s-=Math.min(4,(recipeTime(r)-o.minutos)/8);
  if(o.barata.some(b=>r.group===b||r.main===b))s+=2;
  return s}

/* ---------- La respuesta ---------- */
// Tu plato en una comida: receta y ración (null si ese día no se cocina, es un capricho o es la despensa)
function ordenPlato(d,meal){
  const x=dishOfMeal(d,meal);if(!x.recipe||x.capricho)return null;
  const taper=x.state==="taper",sl=taper?slotFor(addDays(d,-1),"cena"):slotFor(d,meal);
  return {r:x.recipe,f:adultFactor(me(),sl||undefined),taper}}
// Lo que ya has comido, para que Plato no te lo pregunte. Si no fue lo previsto y no se sabe qué fue, se dice «otra»
const COMIDO_ATRAS=14;
function comidoParaPlato(plato){
  const t=todayISO(),out=[],pon=(d,m,r,f,taper)=>{
    const x=(S.meals||{})[d+"|"+m];
    if(x&&x.status==="otro"&&RX[x.rid])out.push({fecha:d,estado:"comido",...plato(m,RX[x.rid],Number(me().factor)||1,false)});
    else if(x&&x.status!=="ok")out.push({fecha:d,momento:m,estado:"otra"});
    else if(slotEaten(d+"|"+m))out.push({fecha:d,estado:"comido",...plato(m,r,f,taper)})};
  for(let i=COMIDO_ATRAS;i>=0;i--){const d=addDays(t,-i),wk=S.plans[weekStartFor(d)];
    if(!wk||d<(wk.createdAt||"9")||(S.home.start&&d<S.home.start))continue;
    for(const [m,v] of Object.entries(smallOf(d))){const r=v&&RX[v.recipe];if(r&&smallEaters(d,m).some(isMe))pon(d,m,r,Number(me().factor)||1,false)}
    for(const meal of ["comida","cena"]){const y=ordenPlato(d,meal);if(y)pon(d,meal,y.r,y.f,y.taper);
      // Tocaba táper y no lo había porque la cena de la víspera no se hizo: algo comería, pero no se sabe qué
      else if(dishOfMeal(d,meal).sinTaper&&slotEaten(d+"|"+meal))out.push({fecha:d,momento:meal,estado:"otra"})}}
  return out}
// Las compras de las últimas cinco semanas: con ticket, lo pagado en comida; sin él, solo la fecha
function comprasParaPlato(){
  const desde=addDays(todayISO(),-35),con=new Set(),out=[];
  for(const t of S.tickets||[]){con.add(t.m+"|"+t.list);if(t.date<desde)continue;
    out.push({fecha:t.date,coste_eur:t.food,productos:[...new Set(t.lines.filter(l=>l.food&&!l.dev&&l.amount>0).map(l=>l.pid&&P[l.pid]?P[l.pid].name:l.name||l.desc))]})}
  for(const [k,d] of Object.entries(S.shopDone||{})){if(con.has(k)||typeof d!=="string"||d<desde)continue;
    out.push({fecha:d,coste_eur:null,productos:Object.keys(S.checks||{}).filter(c=>S.checks[c]&&c.startsWith(k+"|")).map(c=>P[c.slice(k.length+1)]).filter(Boolean).map(p=>p.name)})}
  return out.sort((a,b)=>a.fecha<b.fecha?1:-1)}
function menuParaPlato(){
  const o=S.orden&&S.orden.doc;if(!o)return null;const yo=me(),compra={};
  const plato=(momento,r,f,taper,cuenta)=>{
    if(cuenta)for(const [p,q] of r.ing){const c=(yo.choices||{})[P[p].choice],pid=P[p].choice&&P[c]?c:p;compra[pid]=(compra[pid]||0)+q*f}
    const n=portionNutr(r,f);
    return {momento,receta:r.id,nombre:r.name,taper,raciones:Math.round(f*100)/100,kcal:n.kcal||0,proteina_g:n.prot||0,hidratos_g:n.carb||0,grasa_g:n.fat||0,
      coste_eur:Math.round(rationCost(r)*f*100)/100,excluidos:ordenExcluidos(r,o.excluidos)}};
  const dias=o.dias.map(x=>{const platos=[];
    for(const [m,v] of Object.entries(smallOf(x.fecha))){const r=v&&RX[v.recipe];if(r&&smallEaters(x.fecha,m).some(isMe))platos.push(plato(m,r,Number(yo.factor)||1,false,true))}
    for(const meal of ["comida","cena"]){const y=ordenPlato(x.fecha,meal);if(y)platos.push(plato(meal,y.r,y.f,y.taper,true))}
    return {fecha:x.fecha,platos}});
  const principales=dias.flatMap(x=>x.platos.filter(p=>p.momento==="comida"||p.momento==="cena").map(p=>({p,c:ordenComida(o,x.fecha,p.momento)})));
  return {esquema:MENU_ESQ,origen:"taper",versionApp:APP_VERSION,generado:new Date().toISOString(),desde:o.desde,hasta:o.hasta,
    datos:{orden:o.generado,dias,
      cumplimiento:{comidas:principales.length,proteina:principales.filter(x=>!x.c||x.p.proteina_g>=x.c.proteina_min_g).length,excluidos:dias.reduce((t,x)=>t+x.platos.filter(p=>p.excluidos.length).length,0)},
      coste_eur:Math.round(dias.reduce((t,x)=>t+x.platos.reduce((u,p)=>u+p.coste_eur,0),0)*100)/100,
      compra:Object.entries(compra).map(([p,q])=>({producto:P[p].name,cantidad:Math.round(q*10)/10,unidad:P[p].unit,coste_eur:Math.round(q/P[p].env*price(p)*100)/100})).sort((a,b)=>a.producto.localeCompare(b.producto,"es")),
      comido:comidoParaPlato(plato),compras:comprasParaPlato()}};
}
// Deja el menú en el buzón. Con la orden caducada ya no se escribe: Plato se queda con el último
async function publicaMenu(){
  if(!ordenActiva()||!R.length)return;
  try{const m=menuParaPlato();if(m)await suiteTx("readwrite",s=>s.put(m,MENU_ESQ))}catch(e){console.error("Buzón:",e)}}
const retiraMenu=()=>{clearTimeout(_ordTimer);suiteTx("readwrite",s=>s.delete(MENU_ESQ)).catch(()=>{})};
let _ordTimer=null;
const _saveOrden=save;
save=function(){_saveOrden();if(ordenActiva()){clearTimeout(_ordTimer);_ordTimer=setTimeout(publicaMenu,800)}};
// Mira si hay una orden sin contestar
async function miraBuzon(){
  if(!S.onboarded)return;
  publicaMenu();   // con el paso de las horas hay más comidas hechas, aunque no se haya tocado nada
  try{const o=leeOrden(await suiteTx("readonly",s=>s.get(ORDEN_ESQ)));
    const antes=ordenNueva&&ordenNueva.generado;
    ordenNueva=o&&o.hasta>=todayISO()&&o.generado!==S.ordenVista?o:null;
    if((ordenNueva&&ordenNueva.generado)===antes)return;
    // Con una ventana abierta (las novedades al actualizar), la tarjeta sale al cerrarla
    const pinta=()=>{if(tab==="hoy"&&!dlg.open)render()};
    if(dlg.open)dlg.addEventListener("close",pinta,{once:true});else pinta()}
  catch(e){console.error("Buzón:",e)}}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&R.length)miraBuzon()});

/* ---------- Aceptar, dejar y quitar ---------- */
// La ración con la que tus platos llegan a lo que pide Plato (tu ración, no la de los demás)
function ordenRacion(o){
  const yo=me(),cs=o.dias.flatMap(x=>x.comidas).filter(c=>c.kcal>0);if(!cs.length)return Number(yo.factor)||1;
  const toca=cs.reduce((t,c)=>t+c.kcal,0)/cs.length;
  // Lo que da un plato de los que se pueden elegir y mejor encajan: el tercio con más calorías de las recetas normales
  const ks=R.filter(r=>!r.small&&!r.cap&&r.kcal).map(r=>r.kcal).sort((a,b)=>a-b),k=ks[Math.floor(ks.length*0.6)]||600;
  const extra=adultFactor(yo)-(Number(yo.factor)||1);   // lo que ya suma o resta tu objetivo
  return Math.min(2,Math.max(0.6,Math.round((toca/k-extra)*20)/20))}
// Rehace el menú para la orden y devuelve cómo deshacerlo
function sigueOrden(o,conRacion){
  const copia=JSON.stringify({plans:S.plans,orden:S.orden||null,vista:S.ordenVista||null,factor:me().factor,tscale:S.home.tscale||null,extra:S.extraBuy||null});
  const notas=safetyNotes.slice();
  // Lo que cuesta ahora, si lo que se pide es abaratar un menú que ya sigue a Plato
  const costeAntes=o.ronda>1&&S.orden?menuParaPlato().datos.coste_eur:null;
  const antes=S.orden&&S.orden.antes!=null?S.orden.antes:(Number(me().factor)||1);
  S.orden={doc:o,desde:todayISO(),antes};S.ordenVista=o.generado;ordenNueva=null;
  if(conRacion)me().factor=ordenRacion(o);
  // Mientras se rehace los precios no cambian: se miran una vez (se calculan miles de veces)
  const memo=!priceMemo;if(memo)priceMemo={};
  try{redoFromToday()}finally{if(memo)priceMemo=null}
  // El azar del menú puede dar uno más caro: entonces se queda el que había, con su ración
  if(costeAntes!=null&&menuParaPlato().datos.coste_eur>=costeAntes){const c=JSON.parse(copia);S.plans=c.plans;me().factor=c.factor;S.extraBuy=c.extra||undefined}
  safetyAll();   // el menú que había puede llevar algo que esta orden excluye
  checkBudget();
  return ()=>{const c=JSON.parse(copia);S.plans=c.plans;me().factor=c.factor;S.home.tscale=c.tscale||undefined;S.extraBuy=c.extra||undefined;
    if(c.orden)S.orden=c.orden;else{delete S.orden;retiraMenu()}S.ordenVista=o.generado;safetyNotes=notas;checkBudget();save();render();toast("Vuelve el menú de antes")};
}
function aceptaOrden(o,conRacion){
  let deshacer=()=>{};
  preparingScreen(()=>{deshacer=sigueOrden(o,conRacion)},()=>{render();toastAction("Menú rehecho para lo que pide Plato","Deshacer",deshacer)},
    {redo:true,title:"Rehaciendo *tu menú*",sub:"A la medida de lo que pide Plato.",msgs:["Cuadrando calorías y proteína…","Quitando lo que no comes…","Buscando platos que no se pasen de precio…","Rehaciendo la lista de la compra…"]});
}
function dejaOrden(o){S.ordenVista=o.generado;ordenNueva=null;save();render();toast("Tu menú sigue igual")}
// Dejar de seguir a Plato: tu ración vuelve a la de antes y los platos ya puestos se quedan
function quitaOrden(){
  if(!S.orden)return;if(S.orden.antes!=null)me().factor=S.orden.antes;delete S.orden;
  for(const s of Object.keys(S.plans))if(addDays(s,6)>=todayISO())ensureWeek(s);
  save();retiraMenu();render();toast("Táper ya no sigue a Plato")}

/* ---------- Pantallas ---------- */
const ordRango=o=>`del ${shortDate(o.desde)} al ${shortDate(o.hasta)}`;
// Lo que hay que saber de lo excluido: comidas que se quedan sin plato y lo ya cocinado que lo lleva (hoy o en el táper de mañana)
function ordenHuecos(){
  const o=ordenActiva(),t=todayISO();if(!o||!o.excluidos.length)return [];
  return o.dias.filter(x=>x.fecha>=t).flatMap(x=>["comida","cena"].map(meal=>({d:x.fecha,meal}))).filter(({d,meal})=>{
    const x=dishOfMeal(d,meal),sid=x.state==="taper"?addDays(d,-1)+"|cena":d+"|"+meal;
    if(x.recipe||x.sinTaper||!["cocinar","taper"].includes(x.state)||slotDone(d+"|"+meal)||fixedFor(sid.slice(0,10),sid.slice(11)))return false;
    const v=(S.plans[weekStartFor(sid.slice(0,10))]||{slots:{}}).slots[sid];return !(v&&v.despensa)})}
function ordenAviso(){
  const o=ordenActiva();if(!o||!o.excluidos.length)return "";
  const t=todayISO(),dia=d=>d===t?"hoy":DAYS[dow(d)].toLowerCase()+" "+shortDate(d),h=ordenHuecos(),li=[];
  for(const d of [t,addDays(t,1)])for(const meal of ["comida","cena"]){const y=(S.meals||{})[d+"|"+meal]?null:ordenPlato(d,meal),e=y?ordenExcluidos(y.r,o.excluidos):[];
    if(e.length)li.push(`<li><b>${esc(y.r.name)}</b> (${esc(dia(d))}, ${meal}) lleva ${esc(e.join(" y "))} y ya estaba hecho: no te lo comas si es una alergia.</li>`)}
  if(h.length)li.push(`<li>${h.length===1?"Una comida se queda":h.length+" comidas se quedan"} sin plato: ${esc(h.slice(0,6).map(x=>dia(x.d)+", "+x.meal).join("; "))}${h.length>6?"…":""}. No tengo recetas que encajen sin ${esc(o.excluidos.join(", "))}.</li>`);
  return li.length?`<div class="warnbox" id="ordenAviso"><b>${ico("alert-triangle")} Ojo con lo que no comes</b><ul style="margin:6px 0 4px 18px;padding:0">${li.join("")}</ul></div>`:""}
function ordenCard(){
  const o=ordenNueva;if(!o)return ordenAviso();
  return ordenAviso()+`<div class="card" id="ordenCard" style="margin-bottom:14px"><h2>${o.ronda>1?"Plato te pide un menú más barato":"Plato te dice qué necesitas comer"}</h2>
    <p class="small" style="margin:0 0 10px">${o.ronda>1?"Con la misma proteína. ":""}Puedo ajustar tu menú ${ordRango(o)}. No cambia nada hasta que lo aceptes.</p>
    <div class="actions"><button class="btn" id="ordVer">Ver qué cambia</button><button class="btn ghost" id="ordNo">Ahora no</button></div></div>`}
function bindOrdenCard(){
  document.getElementById("ordVer")?.addEventListener("click",()=>openOrden(ordenNueva));
  document.getElementById("ordNo")?.addEventListener("click",()=>dejaOrden(ordenNueva))}
function openOrden(o){
  const ks=o.dias.map(x=>x.kcal),min=Math.min(...ks),max=Math.max(...ks),cs=o.dias.flatMap(x=>x.comidas),pm=Math.max(...cs.map(c=>c.proteina_min_g));
  const usa=R.filter(r=>!r.small),sinNada=o.excluidos.filter(t=>!usa.some(r=>ordenExcluidos(r,[t]).length));
  // Los días que Plato cree que comes de táper y los que dice tu semana en Táper
  const aqui=d=>mealState(d,"comida")==="taper",dn=ds=>[...new Set(ds.map(dow))].sort().map(i=>DAYS[i].toLowerCase()).join(", ");
  const falta=o.dias.filter(x=>x.fecha>=todayISO()&&x.comidas.some(c=>c.momento==="comida"&&c.taper)&&!aqui(x.fecha)).map(x=>x.fecha);
  const f=ordenRacion(o),fa=Number(me().factor)||1,otros=S.people.length>1,n1=x=>String(x).replace(".",",");
  const li=(t,v)=>`<li><b>${t}:</b> ${v}</li>`;
  showDialog(`<div class="mod">${closeBtn}<h2>Lo que pide Plato</h2><p class="small muted">${ordRango(o)}</p>
    <ul class="small" style="margin:8px 0 12px 18px;padding:0">
      ${li("Al día",min===max?`${min} kcal`:`de ${min} a ${max} kcal, según lo que entrenas`)}
      ${li("En comida y cena",`al menos ${pm} g de proteína en cada una`)}
      ${o.semana?li("Presupuesto",`${eur(o.semana)} a la semana para ti. El de tu casa en Táper no lo toco`):""}
      ${o.minutos?li("Tiempo",`mejor platos de hasta ${o.minutos} min`):""}
      ${o.excluidos.length?li("Sin",esc(o.excluidos.join(", "))):""}
      ${o.barata.length?li("Proteína barata",esc(o.barata.map(b=>b==="atun"?"atún":b).join(", "))):""}</ul>
    ${sinNada.length?`<p class="small">No reconozco ${esc(sinNada.map(x=>`«${x}»`).join(", "))} en mis recetas: revisa tú los platos.</p>`:""}
    ${o.excluidos.length?`<p class="small muted">Si es una alergia, ponla también en tu perfil de Táper: así se vigila aunque dejes de seguir a Plato.</p>`:""}
    ${falta.length?`<p class="small">Plato cuenta con que el ${dn(falta)} comes de táper, y tu semana de Táper no. Puedes cambiarla en Perfil › Tu semana normal.</p>`:""}
    ${Math.abs(f-fa)>=0.05?`<label class="alt" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" id="ordRac" checked style="width:auto;margin-top:4px"><span><b>Cambiar mi ración de ×${n1(fa)} a ×${n1(f)}</b><small>Para llegar a esas calorías con comida y cena. También cambia lo que se compra.</small></span></label>`:""}
    <p class="small">Rehago tus platos desde hoy. Se quedan como están los que ya has comprado, cocinado o elegido a mano${o.excluidos.length?", salvo los que aún no has cocinado y llevan algo que no comes":""}.${otros?" En las comidas que compartes, los demás comen el mismo plato con su ración de siempre.":""}</p>
    <div class="actions"><button class="btn" id="ordSi">Rehacer mi menú</button><button class="btn ghost" id="ordNo2">Ahora no</button></div></div>`);
  dlg.querySelector("#ordSi").onclick=()=>{const c=dlg.querySelector("#ordRac");dlg.close();aceptaOrden(o,!!(c&&c.checked))};
  dlg.querySelector("#ordNo2").onclick=()=>{dlg.close();dejaOrden(o)}}
// Perfil › Plato
function ordenPerfil(){
  const o=ordenActiva(),m=o&&menuParaPlato(),c=m&&m.datos.cumplimiento;
  return `<p class="small">${o?`Tu menú sigue lo que pide Plato ${ordRango(o)}: <b>${c.proteina} de ${c.comidas}</b> comidas y cenas llegan a su proteína mínima${c.excluidos?` y ${c.excluidos} ${c.excluidos===1?"lleva":"llevan"} algo que excluiste`:""}.`
      :"Plato es la app que calcula cuánto necesitas comer según lo que entrenas. Si la usas en este móvil, envía la orden desde allí y te aparecerá en Hoy."}</p>
    <p class="small muted">Plato recibe tus platos, tu ración, sus calorías y su coste. No recibe nada de tu familia. Todo se queda en el móvil.</p>
    <div class="actions"><button class="btn ghost small" id="ordAbrir">Abrir orden desde un archivo</button>${o?`<button class="btn ghost small" id="ordGuardar">Guardar el menú en un archivo</button><button class="btn ghost small" id="ordQuitar">Dejar de seguir a Plato</button>`:""}</div>
    <input type="file" id="ordFile" accept="application/json,.json" hidden>`}
function bindOrdenPerfil(){
  const f=document.getElementById("ordFile"),b=document.getElementById("ordAbrir");if(!f||!b)return;b.onclick=()=>f.click();
  f.onchange=async()=>{const x=f.files[0];f.value="";if(!x)return;let o=null;try{o=leeOrden(JSON.parse(await x.text()))}catch(e){}
    if(!o)return toast("El archivo no es una orden de Plato");if(o.hasta<todayISO())return toast("Esa orden ya ha caducado: envía otra desde Plato");openOrden(o)};
  document.getElementById("ordGuardar")?.addEventListener("click",()=>{const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify(menuParaPlato(),null,1)],{type:"application/json"}));
    a.href=u;a.download=`taper-menu-${todayISO()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)});
  document.getElementById("ordQuitar")?.addEventListener("click",()=>{if(confirm("¿Dejar de seguir a Plato? Tu ración vuelve a la de antes. Los platos que ya hay en el menú se quedan."))quitaOrden()})}
