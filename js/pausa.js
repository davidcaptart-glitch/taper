/* Táper · Pausa: parar Táper los días que quieras (o hasta que vuelvas) y, al volver, revisar qué queda en casa
   antes de rehacer el menú y la compra */
"use strict";

/* S.pausas = [{id, from, to, desdeCena, cena, at, revisada, corte, guardados}] (una por pausa; las viejas se quedan para que esos días sigan
     contando como no cocinados)
   from: primer día parado · to: último día parado (null: «hasta que yo vuelva») · desdeCena: el primer día solo se para la cena
   cena: el día que vuelves solo se cocina la cena · revisada: cuándo dijiste qué quedaba en casa (hasta entonces la pausa no se cierra)
   corte: {"mes|lista":{d, antes}}: esa compra se vuelve a hacer desde el día d (antes: lo que costó lo que ya habías comprado de ella)
   guardados: los platos de los días parados, por si vuelves antes */
const pausas=()=>Array.isArray(S.pausas)?S.pausas:[];
const maxDia=(a,b)=>a>b?a:b;
// La pausa sin cerrar (la que empieza, la que está en marcha o de la que has vuelto sin decir qué queda en casa)
const pausaViva=()=>pausas().find(p=>!p.revisada)||null;
// Hasta qué día cuenta: mientras no digas que has vuelto, los días que pasan siguen siendo de pausa (nadie los cocinó)
const finPausa=p=>p.to==null?"9999-12-31":p.revisada?p.to:maxDia(p.to,addDays(todayISO(),-1));
const vueltaDe=p=>p.to==null?null:addDays(finPausa(p),1);
// "futura" | "activa" | "vuelta" (ya toca volver y falta revisar la casa) | null
function pausaEstado(){const p=pausaViva();if(!p)return null;const t=todayISO();return t<p.from?"futura":p.to==null||t<=p.to?"activa":"vuelta"}
// Parado o recién vuelto: ni avisos, ni preguntas, ni tareas
const pausaMuda=()=>{const e=pausaEstado();return e==="activa"||e==="vuelta"};
// ¿Está parada esa comida? Sin meal: ¿está parado el día entero?
function enPausa(d,meal){
  const l=pausas();if(!l.length)return false;const pronto=meal!=="cena";
  return l.some(p=>{if(d<p.from)return false;if(d===p.from&&p.desdeCena&&pronto)return false;const f=finPausa(p);
    return d<=f||(!!meal&&pronto&&!!p.cena&&d===addDays(f,1))});
}
// Una comida parada, salvo que ya la hubieras cocinado o contestado
const comidaParada=(d,meal)=>enPausa(d,meal)&&!(S.cooked||{})[d+"|"+meal]&&!(S.meals||{})[d+"|"+meal];
const semanaParada=s=>pausas().length>0&&weekDates(s).every(d=>enPausa(d));
// El día que vuelves dentro de esa semana, si su compra pasa a ser ese día (base: el día normal de compra)
function vueltaEn(start,base){
  let v=null;for(const p of pausas()){const x=vueltaDe(p);if(!x||x<start||x>addDays(start,6))continue;
    if((p.corte&&p.corte[monthOfWeek(start)+"|"+weeksInMonth(monthOfWeek(start)).indexOf(start)])||(base>=p.from&&base<x)||(base>x&&p.from<=start))v=x}
  return v;
}
// Desde qué día se vuelve a hacer una compra, y lo que costó lo de antes
function corteDe(k){let d=null,antes=0;for(const p of pausas()){const c=(p.corte||{})[k];if(c){d=d?maxDia(d,c.d):c.d;antes+=Number(c.antes)||0}}return d?{d,antes}:null}

/* ---------- Empezar, cambiar y quitar ---------- */
const masMeses=(d,n)=>{const [y,m,x]=d.split("-").map(Number),fin=new Date(y,m-1+n+1,0).getDate();return iso(new Date(y,m-1+n,Math.min(x,fin)))};
// Quita del menú los platos de los días parados y los guarda, por si vuelves antes o cambias de idea
function vaciaParados(p){
  p.guardados=p.guardados||{};
  for(const wk of Object.values(S.plans)){
    for(const [id,v] of Object.entries(wk.slots||{})){const [d,meal]=id.split("|");if(d<p.from||!comidaParada(d,meal))continue;
      p.guardados[id]=v;delete wk.slots[id]}
    for(const d of Object.keys(wk.small||{}))for(const m of Object.keys(wk.small[d]))if(d>=p.from&&enPausa(d,m)){p.guardados[d+"|"+m+"|sm"]=wk.small[d][m];delete wk.small[d][m]}}
}
function rellenaMenu(){const t=todayISO();ensureHorizon();for(const s of Object.keys(S.plans).sort())if(addDays(s,6)>=t)ensureWeek(s)}
// Devuelve al menú lo guardado de los días que ya no están parados (mano: solo lo elegido a mano)
function recuperaGuardados(p,mano){
  for(const [id,v] of Object.entries(p.guardados||{})){const [d,meal,sm]=id.split("|"),wk=S.plans[weekStartFor(d)];
    if(d<todayISO()||!wk||enPausa(d,meal)||!(RX[v.recipe]||v.despensa)||(mano&&!v.locked&&!v.manual))continue;
    if(sm){wk.small=wk.small||{};(wk.small[d]=wk.small[d]||{})[meal]=v}else wk.slots[id]=v;
    delete p.guardados[id]}
}
// from: primer día parado; vuelta: el día que vuelves (null: hasta que tú digas)
function ponPausa(from,vuelta){
  const t=startToday(),hoy=todayISO();from=maxDia(from||hoy,t.start);
  const viva=pausaViva();
  if(viva&&viva.from<=hoy){viva.to=vuelta?addDays(vuelta,-1):null}   // ya está en marcha: solo cambia cuándo vuelves
  else{
    if(viva)S.pausas=pausas().filter(p=>p!==viva);
    S.pausas=pausas().concat({id:uid("pa"),from,to:vuelta?addDays(vuelta,-1):null,desdeCena:from===t.start&&t.from==="cena",at:hoy,guardados:(viva&&viva.guardados)||{}});
  }
  const p=pausaViva();save();vaciaParados(p);recuperaGuardados(p);rellenaMenu();save();return p;
}
// Quitar una pausa que no ha parado ningún día todavía
function quitaPausa(){
  const p=pausaViva();if(!p||p.from<todayISO())return false;
  S.pausas=pausas().filter(x=>x!==p);save();recuperaGuardados(p);rellenaMenu();save();return true;
}

/* ---------- Lo que se estropea mientras estás fuera ---------- */
function seEstropea(from,vuelta){
  const out=[],fin=vuelta||"9999-12-31";
  try{for(const x of cookedLeftovers())if(x.expires<fin)out.push({ico:"🥡",t:x.name,s:x.freeze?"Congélalo o cómetelo antes":"Cómetelo antes"})}catch(e){console.error(e)}
  try{const seen=new Set();for(const x of freshStock())if(x.expires<fin&&!seen.has(x.pid)){seen.add(x.pid);
    out.push({ico:x.congelar?"❄️":"⏳",t:P[x.pid].name.replace(/ \(.*\)$/,""),s:x.congelar?"Congélalo si no lo has hecho":x.expires<from?"Gástalo ya":`Aguanta hasta el ${shortDate(x.expires)}`})}}catch(e){console.error(e)}
  return out;
}

/* ---------- La vuelta: qué queda en casa ---------- */
const VU_GRUPOS=["Tápers y sobras","Nevera","Congelador","Despensa"];
// Todo lo que Táper cree que hay en casa: [{k, g, t, s, queda}] (queda: lo que propone; lo que ya ha caducado, no)
function casaVuelta(){
  const hoy=todayISO(),out=[],{lots}=despensaState(),bolsitas=new Set(Object.keys(S.bags||{}).map(id=>id.split("|")[2]));
  for(const x of cookedLeftovers())out.push({k:"lo:"+x.key,g:"Tápers y sobras",t:x.name,s:x.daysLeft<0?"Ya no está bueno":"Cocinado el "+shortDate(x.cookedOn),queda:x.daysLeft>=0});
  const by={};
  for(const [pid,ls] of Object.entries(lots)){const p=P[pid];if(!p)continue;
    for(const l of ls){if(l.bag||!(l.left>=dpEps(pid)))continue;
      const v=vidaDe(pid),fresco=p.keep==="fresco"||(p.keep==="congelar"&&!l.fz&&!bolsitas.has(pid)),malo=fresco&&v!=null&&!!l.at&&addDays(l.at,v)<hoy,k="p:"+pid+"|"+(malo?1:0);
      const x=by[k]=by[k]||{k,pid,malo,g:casaGroup(pid),q:0,at:l.at,lots:[],carne:p.keep==="congelar"};x.q+=l.left;x.lots.push(l.id);if(l.at&&l.at<x.at)x.at=l.at}}
  for(const x of Object.values(by))out.push({k:x.k,g:x.g,t:P[x.pid].name,pid:x.pid,lots:x.lots,q:x.q,queda:!x.malo,
    s:fmtQty(x.q,P[x.pid].unit)+(x.malo?x.carne?" · si no lo congelaste, tíralo":" · seguramente se ha pasado":x.at?" · del "+shortDate(x.at):"")});
  for(const b of bolsasState())out.push({k:"bo:"+b.id,g:b.tipo==="cocinado"?"Tápers y sobras":"Congelador",t:"Bolsa de "+bolsaName(b).toLowerCase(),s:`${b.left} ${b.left===1?"bolsa":"bolsas"} en el congelador`,queda:true});
  return out.sort((a,b)=>VU_GRUPOS.indexOf(a.g)-VU_GRUPOS.indexOf(b.g)||a.queda-b.queda||a.t.localeCompare(b.t));
}
// Lo comprado de una lista pasa a ser «de antes de la pausa»: sigue contando en casa y en lo gastado, y la lista se puede volver a hacer
function reabreLista(p,m,key,d,cambia){
  let l=null;try{l=shopping(m).lists[key]}catch(e){console.error(e)}
  const lk=m+"|"+key,ck=S.checks||{},tks=(S.tickets||[]).filter(t=>t.m===m&&t.list===key),hecha=!!l&&shopIsDone(m,l);
  const pids=Object.keys(ck).filter(k=>ck[k]&&k.startsWith(lk+"|")).map(k=>k.slice(lk.length+1));
  p.corte=p.corte||{};let antes=0;
  if(l&&(hecha||pids.length)){const tk=tks.reduce((s,t)=>s+(Number(t.food)||0),0);
    antes=tk||Object.entries(S.bought||{}).filter(([k,b])=>k.startsWith(lk+"|")&&P[b.pid]).reduce((s,[,b])=>s+b.q/P[b.pid].env*price(b.pid),0)+(hecha?l.fee:0)}
  const B=S.bought=S.bought||{},enTicket=new Set(tks.flatMap(t=>(t.lines||[]).filter(x=>x.food&&x.pid).map(x=>x.pid)));
  for(const k of Object.keys(B)){if(!k.startsWith(lk+"|"))continue;const pid=k.slice(lk.length+1);
    if(!enTicket.has(pid)){const nk=`${lk}~${p.id}|${pid}`;B[nk]={...B[k],done:true};cambia["c:"+k]="c:"+nk}delete B[k]}
  for(const pid of pids){delete ck[lk+"|"+pid];if(S.checkedAt)delete S.checkedAt[lk+"|"+pid]}
  for(const t of tks){t.list0=t.list;t.list="suelta";t.checks=[]}
  if((S.spent||{})[lk]!=null){S.spent[`${lk}~${p.id}`]=S.spent[lk];delete S.spent[lk]}
  for(const o of [S.shopDone,S.ticketSkip,S.shopSnooze,(S.despensa||{}).snap])if(o)delete o[lk];
  if((S.extraBuy||{})[m])delete S.extraBuy[m][key];
  if(key==="mes"&&S.pedido&&S.pedido[m]&&S.pedido[m].estado!=="pedido")delete S.pedido[m];
  p.corte[lk]={d,antes:Math.round(antes*100)/100};
}
// Cerrar la pausa: vuelves el día d, tirado = claves de casaVuelta() que ya no están. Devuelve si se ha rehecho el menú
function cierraPausa(d,tirado){
  const p=pausaViva();if(!p)return false;const t=startToday(),hoy=todayISO(),cosas=casaVuelta(),fuera=cosas.filter(x=>tirado.has(x.k)),todo=fuera.length>0&&fuera.length===cosas.length;
  d=maxDia(d||t.start,t.start);
  try{syncBought()}catch(e){console.error(e)}
  p.to=addDays(d,-1);p.cena=d===hoy&&t.from==="cena";
  // 1. Las compras: las que estaban a medias o sin hacer cuentan desde que vuelves; las hechas se reabren solo si falta algo de lo que había
  const cambia={},m0=monthOfWeek(weekStartFor(d)),ws=weekStartFor(d);
  p.revisada=Date.now();save();
  for(const m of [m0,nextMonthOf(m0)]){let sh;try{sh=shopping(m)}catch(e){console.error(e);continue}
    for(const key of ["mes",...sh.weeks.map((s,i)=>s>=ws?String(i):null).filter(x=>x!=null)]){const l=sh.lists[key];if(!l)continue;
      const tocada=shopIsDone(m,l)||l.items.some(it=>S.checks[checkKey(m,key,it.pid)]);
      if(tocada?fuera.length:m===m0&&(key==="mes"||sh.weeks[Number(key)]===ws))reabreLista(p,m,key,d,cambia)}}
  // 2. La casa: lo que ya no está deja de contar
  save();const D=despensaData(),L=despensaState().lots;
  for(const x of fuera){
    if(x.k.startsWith("lo:")){S.sobras=S.sobras||{};S.sobras[x.k.slice(3)]={estado:"tirado",at:hoy}}
    else if(x.k.startsWith("bo:")){const b=(S.bolsas||[]).find(y=>y.id===x.k.slice(3)),q=bolsasState().find(y=>y.id===x.k.slice(3));if(b&&q)b.usadas=(Number(b.usadas)||0)+q.left}
    else for(const id0 of x.lots){const id=cambia[id0]||id0,l=(L[x.pid]||[]).find(y=>y.id===id);if(l&&l.left>0)D.adj.push(newAdj(x.pid,-l.left,id))}
  }
  if(todo){S.pantry=[];for(const tk of S.tickets||[])(tk.lines||[]).forEach((l,i)=>{if(l.food&&!l.pid)D.gone[tk.id+"|"+i]=true})}
  // 3. El menú: si falta algo se rehace desde que vuelves; si está todo, solo se rellenan los huecos
  save();vaciaParados(p);recuperaGuardados(p,fuera.length>0);p.guardados={};save();
  if(fuera.length)redoFromToday();else rellenaMenu();
  save();return fuera.length>0;
}

/* ---------- Pantallas ---------- */
const diaLargo=d=>longDate(d).replace(",","").toLowerCase();
const diasTxt=n=>`${n} ${n===1?"día":"días"}`;
// La tarjeta de Hoy: la pausa que viene, la que está en marcha o la vuelta
function pausaCard(){
  const p=pausaViva(),e=pausaEstado();if(!e)return "";const v=p.to==null?null:addDays(p.to,1);
  if(e==="vuelta")return `<div class="hcta" id="pausaCard"><h2>¡Hola otra vez! <em>¿Qué queda en casa?</em></h2><p>Dime qué se ha estropeado o se ha gastado y te rehago el menú y la compra.</p>
    <button class="btn wide" data-pausa="volver">Revisar la casa</button><button class="btn wide hc2" data-pausa="cambiar">Sigo en pausa</button></div>`;
  const cuando=v?`Vuelves el <em>${esc(diaLargo(v))}</em>`:`Hasta que <em>tú vuelvas</em>`;
  if(e==="futura")return `<div class="hcta" id="pausaCard"><h2>Pausa desde el <em>${esc(diaLargo(p.from))}</em></h2><p>${v?`Vuelves el ${esc(diaLargo(v))}. `:""}Hasta entonces, todo sigue igual.</p>
    <button class="btn wide" data-pausa="cambiar">Cambiar fechas</button><button class="btn wide hc2" data-pausa="quitar">Quitar la pausa</button></div>`;
  return `<div class="hcta" id="pausaCard"><p class="veb" style="color:inherit;opacity:.9">⏸ Táper está en pausa</p><h2>${cuando}</h2><p>Sin menú, sin compra y sin avisos. ${v?"Ese día te pregunto qué queda en casa y lo rehago todo.":"Cuando vuelvas, te pregunto qué queda en casa y lo rehago todo."}</p>
    <button class="btn wide" data-pausa="volver">Volver ya</button><button class="btn wide hc2" data-pausa="cambiar">Cambiar fechas</button></div>`;
}
const estropeaHTML=l=>l.length?`<div class="card htasks">${l.map(x=>`<div class="task"><span class="tic">${x.ico}</span><div><h3>${esc(x.t)}</h3><p class="small muted">${esc(x.s)}</p></div></div>`).join("")}</div>`:"";
function bindPausa(root){
  root.querySelectorAll("[data-pausa]").forEach(b=>b.onclick=()=>{const a=b.dataset.pausa;
    if(a==="volver"){if(pausaViva()&&pausaViva().from>=todayISO()&&quitaPausa()){render();toast("Pausa quitada: todo sigue como estaba")}else openVuelta()}
    else if(a==="quitar"){quitaPausa();render();toast("Pausa quitada")}
    else openPausa()});
}
// Hoy, mientras Táper está parado: solo la tarjeta y lo que se puede estropear
function renderHoyPausa(){
  const p=pausaViva(),act=pausaEstado()==="activa",l=act?seEstropea(todayISO(),p.to==null?null:addDays(p.to,1)):[];
  main.innerHTML=`<section class="view hoy">`+viewHead(hoyLabel(),"Hoy *en casa*")+pausaCard()+(l.length?`<h3 class="csec">Antes de irte</h3>`+estropeaHTML(l):"")+`</section>`;
  bindPausa(main);
}
// En Semana, Mes, Compra y En casa: una línea que lo recuerda
function pausaBanner(){
  if(!pausaMuda())return;const h=main.querySelector(".vhead");if(!h)return;
  h.insertAdjacentHTML("afterend",`<div class="infobox pausaln"><span>${pausaEstado()==="vuelta"?"Falta decirme qué queda en casa: esta pantalla cambiará.":"⏸ Táper está en pausa."}</span> <button class="btn ghost small" data-pausa="volver">${pausaEstado()==="vuelta"?"Revisar la casa":"Volver ya"}</button></div>`);
  bindPausa(main);
}
// Elegir la pausa: desde cuándo y cuánto
function openPausa(){
  const viva=pausaViva(),marcha=!!viva&&viva.from<=todayISO(),t0=startToday().start,man=addDays(todayISO(),1);
  let from=viva?viva.from:t0,modo=viva?viva.to==null?"nose":"fecha":"7",dias=22,hasta=viva&&viva.to?maxDia(addDays(viva.to,1),man):addDays(from,7),otro=!marcha&&from>man;
  const base=()=>marcha?todayISO():from;
  const vuelta=()=>modo==="nose"?null:modo==="mes"?masMeses(base(),1):modo==="dias"?addDays(base(),Math.min(365,Math.max(1,Math.round(Number(dias))||1))):modo==="fecha"?maxDia(hasta||"",addDays(base(),1)):addDays(base(),Number(modo));
  const resumen=()=>{const v=vuelta();return v?`Vuelves el <b>${esc(diaLargo(v))}</b>${marcha?"":` (${diasTxt(daysBetween(from,v))} de pausa)`}.`:"Táper se queda parado hasta que toques «Volver ya»."};
  const pierde=()=>{const v=vuelta(),l=marcha?[]:seEstropea(from,v),pp=pedidoPend(),ent=pp&&pp.p.estado==="pedido"&&pp.p.entrega;
    return (ent&&ent>=from&&(!v||ent<v)?`<p class="warnbox small">Tienes un pedido que llega el ${esc(diaLargo(ent))}. Táper no puede cambiarlo: hazlo en la web del súper.</p>`:"")
      +(l.length?`<h3 class="msec">Se puede estropear</h3>`+estropeaHTML(l.slice(0,8))+(l.length>8?`<p class="small muted">Y ${l.length-8} cosas más.</p>`:""):"")};
  const pinta=()=>{dlg.querySelector("#paRes").innerHTML=resumen();dlg.querySelector("#paMal").innerHTML=pierde()};
  const draw=()=>{
    showDialog(`<div class="mod">${closeBtn}<div class="veb">${marcha?"En pausa":"Descansar de Táper"}</div><h2 class="vh" style="font-size:1.8rem">${marcha?"¿Cuándo <em>vuelves</em>?":"Pausar <em>Táper</em>"}</h2>
      ${marcha?"":`<p class="small muted">Sin menú, sin compra y sin avisos${S.people.length>1?", para toda la casa":""}. Al volver revisamos qué queda en casa.</p>
      <h3 class="msec">Desde</h3><div class="chips">${chip("data-pad",t0,!otro&&from===t0,t0===todayISO()?"Hoy":"Mañana")}${t0===todayISO()?chip("data-pad",man,!otro&&from===man,"Mañana"):""}${chip("data-pad","otro",otro,"Otro día")}</div>
      ${otro?`<div class="field"><label for="paFrom">Empieza el</label><input type="date" id="paFrom" min="${t0}" value="${esc(from)}"></div>`:""}`}
      <h3 class="msec">${marcha?"Desde hoy":"Cuánto"}</h3><div class="chips">${[["7","1 semana"],["14","2 semanas"],["mes","1 mes"],["dias","Otros días"],["fecha","Hasta un día"],["nose","No lo sé"]].map(([v,x])=>chip("data-pam",v,modo===v,x)).join("")}</div>
      ${modo==="dias"?`<div class="field"><label for="paDias">Cuántos días</label><input type="number" id="paDias" inputmode="numeric" min="1" max="365" value="${esc(String(dias))}"></div>`:""}
      ${modo==="fecha"?`<div class="field"><label for="paHasta">Vuelvo el</label><input type="date" id="paHasta" min="${addDays(base(),1)}" value="${esc(vuelta())}"></div>`:""}
      <p class="infobox" id="paRes" aria-live="polite">${resumen()}</p><div id="paMal">${pierde()}</div>
      <div class="actions sticky"><button class="btn wide" id="paOk">${marcha?"Guardar":"Pausar"}</button></div></div>`);
    dlg.querySelectorAll("[data-pad]").forEach(b=>b.onclick=()=>{const v=b.dataset.pad;otro=v==="otro";from=otro?maxDia(from,addDays(man,1)):v;draw()});
    dlg.querySelectorAll("[data-pam]").forEach(b=>b.onclick=()=>{modo=b.dataset.pam;draw()});
    const on=(id,f)=>{const i=dlg.querySelector(id);if(i)i.oninput=()=>{f(i.value);pinta()}};
    on("#paFrom",v=>{from=maxDia(v||t0,t0)});on("#paDias",v=>{dias=v});on("#paHasta",v=>{hasta=v||hasta});
    dlg.querySelector("#paOk").onclick=()=>{const antes=JSON.stringify(S),v=vuelta();ponPausa(from,v);dlg.close();tab="hoy";render();scrollTo(0,0);
      toastAction(v?"Pausa puesta. Vuelves el "+shortDate(v):"Pausa puesta","Deshacer",()=>{S=mergeState(JSON.parse(antes));save();render()})};
  };
  draw();
}
// Volver: qué queda en casa y qué día empiezas
function openVuelta(){
  const cosas=casaVuelta(),tirado=new Set(cosas.filter(x=>!x.queda).map(x=>x.k)),t0=startToday().start,hoy=todayISO();let d=t0;
  const fila=x=>`<div class="msw"><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><button class="mtog" role="switch" data-vu="${esc(x.k)}" aria-checked="${!tirado.has(x.k)}" aria-label="${esc(x.t)}: sigue en casa"></button></div>`;
  const pie=()=>tirado.size?"Lo que ya no está vuelve a la lista de la compra si el menú lo necesita.":"Se queda el menú que había y solo compras lo que falte.";
  const draw=()=>{
    const y=dlg.open?dlg.scrollTop:0;
    showDialog(`<div class="mod">${closeBtn}<div class="veb">De vuelta</div><h2 class="vh" style="font-size:1.8rem">¿Qué <em>queda en casa</em>?</h2>
      ${cosas.length?`<p class="small muted">Esto es lo que había. He apagado lo que ya se habrá estropeado: cambia lo que no cuadre.</p>
      <div class="chips"><button class="chip" id="vuNada">No queda nada</button><button class="chip" id="vuTodo">Sigue todo</button></div>
      ${VU_GRUPOS.map(g=>{const l=cosas.filter(x=>x.g===g);return l.length?`<h3 class="msec">${g}</h3><div class="mscard">${l.map(fila).join("")}</div>`:""}).join("")}`
        :`<p class="small muted">No tengo apuntado nada en casa, así que el menú y la compra empiezan de cero.</p>`}
      <h3 class="msec">¿Qué día vuelves a cocinar?</h3><p class="small muted">Ese mismo día toca la compra.</p>
      <div class="chips">${[0,1,2].map(i=>{const x=addDays(t0,i);return chip("data-vud",x,d===x,x===hoy?"Hoy":x===addDays(hoy,1)?"Mañana":DAYS[dow(x)])}).join("")}</div>
      <p class="infobox small" id="vuPie">${pie()}</p>
      <div class="actions sticky"><button class="btn wide" id="vuOk">Volver a Táper</button></div></div>`);
    dlg.scrollTop=y;
    dlg.querySelectorAll("[data-vu]").forEach(b=>b.onclick=()=>{const k=b.dataset.vu,on=tirado.has(k);if(on)tirado.delete(k);else tirado.add(k);b.setAttribute("aria-checked",String(on));dlg.querySelector("#vuPie").textContent=pie()});
    dlg.querySelectorAll("[data-vud]").forEach(b=>b.onclick=()=>{d=b.dataset.vud;draw()});
    dlg.querySelector("#vuNada")?.addEventListener("click",()=>{for(const x of cosas)tirado.add(x.k);draw()});
    dlg.querySelector("#vuTodo")?.addEventListener("click",()=>{tirado.clear();draw()});
    dlg.querySelector("#vuOk").onclick=()=>{const antes=JSON.stringify(S);let rehecho=false;dlg.close();
      preparingScreen(()=>{rehecho=cierraPausa(d,tirado)},()=>{tab="hoy";month=d.slice(0,7);render();scrollTo(0,0);
        toastAction(rehecho?"Menú y compra rehechos":"Táper en marcha","Deshacer",()=>{S=mergeState(JSON.parse(antes));save();render()})},
        {redo:true,title:"Volviendo *a la cocina*",sub:"Con lo que queda en casa.",msgs:["Mirando lo que queda…","Rehaciendo el menú…","Preparando la compra…"]})};
  };
  draw();
}

/* ---------- Avisos ---------- */
// Lo que se avisa con una pausa por medio: nada desde que empieza y, el día que vuelves, revisar la casa.
// El servidor guarda los avisos 30 días: en pausas más largas (o sin fecha) avisa una vez antes, para que abras la app
function avisosPausa(list,push,at){
  const p=pausaViva();if(!p)return list;const hoy=todayISO(),ini=at(p.from,p.desdeCena?"15:30":"00:00");
  const out=list.filter(a=>a.t<ini&&String(a.tag||"").split("|")[0]!=="fin");list.length=0;list.push(...out);
  const v=p.to==null?null:addDays(p.to,1),lim=addDays(hoy,28);
  if(v&&v<=lim){for(const i of [0,2])push(at(addDays(maxDia(v,hoy),i),"09:30"),i?"👋 ¿Ya has vuelto?":"👋 Hoy vuelve Táper","Dime qué queda en casa y te hago el menú y la compra","pausa|"+p.id)}
  else push(at(lim,"12:00"),"⏸ Táper sigue en pausa",v?`Vuelves el ${shortDate(v)}. Abre la app un momento para que te avise ese día`:"Cuando quieras volver, abre la app","pausa|"+p.id);
  return list;
}
