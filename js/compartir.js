/* Táper · compartir: un plato o la lista por WhatsApp, y el menú con alguien de casa que también tenga Táper
   Menú compartido: quien comparte guarda en el servidor una copia de sus próximos menús y de la compra del mes
   (se actualiza sola al cambiar algo). Quien tiene el enlace lo ve en su móvil y puede tachar la lista:
   lo que tacha uno se tacha también en el móvil del otro. */
"use strict";

const appLink=q=>location.origin+location.pathname.replace(/index\.html$/,"")+"?"+q;
// Hoja de compartir del móvil (WhatsApp, Telegram, correo…); en el ordenador, WhatsApp o copiar
async function shareText(title,text){
  if(navigator.share){try{await navigator.share({title,text});return}catch(e){if(e&&e.name==="AbortError")return}}
  showDialog(`<div class="mod">${closeBtn}<h2>${esc(title)}</h2><textarea readonly rows="9" style="width:100%;font-size:.85rem">${esc(text)}</textarea>
    <div class="actions"><a class="btn wide" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">💬 Enviar por WhatsApp</a><button class="btn ghost wide" id="cpTxt">Copiar el texto</button></div></div>`);
  dlg.querySelector("#cpTxt").onclick=async()=>{try{await navigator.clipboard.writeText(text);toast("Texto copiado")}catch(e){toast("No se ha podido copiar")}};
}

/* ---------- Un plato ---------- */
function recipeText(r,v,serv){
  const L=[`🍽️ *${r.name}*`,`⏱ ${v.time} min · ${String(serv).replace(".",",")} raciones${r.kcal?` · ${r.kcal} kcal por ración`:""}`,"","*Ingredientes*",
    ...r.ing.map(([p,q])=>`• ${P[p].name}: ${fmtQty(q*serv,P[p].unit)}`),"• Aceite, sal y especias al gusto"];
  if(v.tools&&v.tools.length)L.push("","*Necesitas*",v.tools.join(", "));
  L.push("","*Preparación*",...v.steps.map((s,i)=>{const tg=stepTags((v.info||[])[i]);return `${i+1}. ${s}${tg.length?` _(${tg.join(" · ")})_`:""}`}));
  L.push("",`Receta de Táper 👉 ${appLink("receta="+encodeURIComponent(r.id)+(refParam()?"&"+refParam():""))}`);
  return L.join("\n");
}
const shareRecipe=(r,v,serv)=>{shareText(r.name,recipeText(r,v,serv));evento("compartir")};

/* ---------- La lista de la compra ---------- */
// Lo que falta por coger, por supermercado y sección (en el orden en que se recorre la tienda)
function listText(title,groups,isDone,total){
  const L=[`🛒 *${title}*`];let left=0,all=0;
  for(const g of groups){
    const its=g.items.filter(it=>{all++;return !isDone(it)});left+=its.length;if(!its.length)continue;
    if(groups.length>1)L.push("",`*${superById(g.sup).nombre||g.sup}*`);
    const bySec={};for(const it of its)(bySec[P[it.pid].sec]=bySec[P[it.pid].sec]||[]).push(it);
    for(const sec of [...STORE_ORDER,...Object.keys(bySec).filter(s=>!STORE_ORDER.includes(s))].filter(s=>bySec[s])){
      L.push("",`${secIco(sec)} ${sec}`);
      for(const it of bySec[sec].sort((a,b)=>P[a.pid].name.localeCompare(P[b.pid].name)))L.push(`▫️ ${it.packs} × ${P[it.pid].name}`)}
  }
  if(!left)L.push("","Ya está todo cogido ✓");
  else if(left<all)L.push("",`(Faltan ${left} de ${all} productos)`);
  if(total)L.push("",`Unos ${eur(total)}`);
  L.push("",`Hecha con Táper 👉 ${appLink(refParam())}`);
  return L.join("\n");
}
function shareList(m,l,title){shareText(title,listText(title,l.groups,it=>!!S.checks[checkKey(m,l.key,it.pid)],l.cost+l.fee));evento("compartir")}

/* ---------- El menú, con alguien de casa ---------- */
const MEAL_ORDER=["desayuno","almuerzo","comida","merienda","cena"];
const MEAL_T={desayuno:"☀️ Desayuno",almuerzo:"🍎 Almuerzo",comida:"🍽️ Comida",merienda:"🥪 Merienda",cena:"🌙 Cena"};
// Copia de lo que verá la otra persona: próximos menús (con quién come) y la compra del mes
function shareSnapshot(){
  const today=todayISO(),dias=[];
  for(const s of Object.keys(S.plans).filter(s=>addDays(s,6)>=today).sort().slice(0,6))for(const d of weekDates(s)){
    if(d<today)continue;const sm=smallOf(d),ms=[];
    for(const m of MEAL_ORDER){
      if(SMALL[m]){const v=sm[m];if(v&&RX[v.recipe])ms.push({m,r:v.recipe,para:smallEaters(d,m).map(personName).join(", ")});continue}
      const x=dishOfMeal(d,m);
      if(x.recipe){const sl=slotFor(d,m);ms.push({m,r:x.recipe.id,taper:x.state==="taper",para:sl?sl.eaters.concat(sl.kids).map(personName).join(", "):""})}
      else if(x.state==="fuera"||x.state==="libre")ms.push({m,txt:MEALSTATE[x.state]})}
    if(ms.length)dias.push({d,ms})}
  // Compra de este mes y del siguiente (si ya tiene menú)
  const m0=todayISO().slice(0,7),[y,mo]=m0.split("-").map(Number),m1=mo===12?`${y+1}-01`:`${y}-${String(mo+1).padStart(2,"0")}`,listas=[];
  for(const m of [m0,m1]){const sh=shopping(m);if(!sh.weeks.some(s=>S.plans[s]))continue;
    for(const [key,l] of Object.entries(sh.lists).sort(([a],[b])=>(a==="mes"?-1:0)-(b==="mes"?-1:0))){if(!l.items.length)continue;
      listas.push({m,key:m+"|"+key,t:key==="mes"?"Compra de "+monthName(m).split(" ")[0].toLowerCase():"Semana del "+shortDate(sh.weeks[Number(key)]),total:Math.round((l.cost+l.fee)*100)/100,
        groups:l.groups.map(g=>({sup:g.sup,items:g.items.map(it=>({pid:it.pid,packs:it.packs}))}))})}}
  // Lo que ya está cogido, con la hora del último cambio
  const hechas={},t=(S.share||{}).t||{};
  for(const l of listas)for(const g of l.groups)for(const it of g.items){const k=checkKey(l.m,l.key.slice(8),it.pid);if(S.checks[k]||t[k])hechas[k]=[S.checks[k]?1:0,t[k]||0]}
  return {nombre:me().name||"",dias,compra:{listas,hechas}};
}
const shareCode=()=>{const a="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";return Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>a[b%a.length]).join("")};
const srv=()=>CFG.avisos.url.replace(/\/$/,"");
let shTimer=null,shLast="";
/* Qué está cogido lo pueden cambiar los dos móviles, y manda lo último que se tocó:
   - Quien comparte apunta cuándo cambió cada marca (S.share.t) mirando qué hay distinto al guardar; así cuenta igual lo que se
     tacha, «Ya lo he comprado», un ticket o un «Deshacer». Viaja con la copia de la lista (compra.hechas).
   - Lo que toca la otra persona llega al servidor con su hora (marcas). */
const markOf=(k,marks,own)=>{const a=marks[k],b=(own||{})[k];return a&&(!b||(a.at||0)>b[1])?!!a.on:!!(b&&b[0])};
function trackShare(){
  const sh=S.share;if(!sh)return;
  const now={};for(const k of Object.keys(S.checks||{}))if(S.checks[k])now[k]=1;
  if(!sh.seen){sh.seen=now;sh.t={};return}   // enlaces de antes: se parte de lo que hay
  for(const k of new Set([...Object.keys(now),...Object.keys(sh.seen)]))if(!!now[k]!==!!sh.seen[k])sh.t[k]=Date.now();
  sh.seen=now;
  const old=addDays(todayISO(),-70).slice(0,7);for(const k of Object.keys(sh.t))if(k.slice(0,7)<old)delete sh.t[k];
}
async function pushShare(force){
  if(!S.share||!servidorOn())return false;
  try{const datos=shareSnapshot(),txt=JSON.stringify(datos);if(txt===shLast&&!force)return true;
    const r=await fetch(srv()+"/compartir",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({codigo:S.share.codigo,clave:S.share.clave,datos})});
    if(r.ok)shLast=txt;return r.ok}catch(e){return false}
}
function queueShare(){if(!S.share||!servidorOn())return;clearTimeout(shTimer);shTimer=setTimeout(()=>pushShare(),6000)}
// Lo que ha tachado la otra persona aparece tachado aquí (si aquí no se ha cambiado después)
async function pullShareMarks(){
  if(!S.share||!servidorOn())return;
  try{const r=await fetch(srv()+"/compartido?codigo="+S.share.codigo,{cache:"no-store"});if(!r.ok)return;
    const d=await r.json();if(!S.share||!d||!d.marcas)return;
    if(shLast&&JSON.stringify(d.datos)!==shLast)pushShare(true);   // la otra persona ha escrito encima con una copia vieja
    trackShare();const {t,seen}=S.share;let ch=false;
    for(const [k,v] of Object.entries(d.marcas)){if((v.at||0)<=(t[k]||0)||!!S.checks[k]===!!v.on)continue;
      ch=true;t[k]=v.at;S.checkedAt=S.checkedAt||{};
      if(v.on){S.checks[k]=true;seen[k]=1;S.checkedAt[k]=todayISO();if(typeof snapBought==="function")snapBought(k)}
      else{delete S.checks[k];delete seen[k];delete S.checkedAt[k];if(S.bought)delete S.bought[k]}}
    if(ch){save();if(["compra","hoy","despensa"].includes(tab)&&!dlg.open)render()}}catch(e){console.error(e)}
}
// Marcas para el servidor: en cola y de una en una. Sin cobertura (el sótano del súper) esperan aquí y se mandan al volver
let markBusy=false,markSent=[];
function markShared(codigo,key,on){
  if(!servidorOn())return;
  S.markQ=(S.markQ||[]).filter(x=>!(x.codigo===codigo&&x.key===key));S.markQ.push({codigo,key,on:!!on,at:Date.now()});save();flushMarks();
}
async function flushMarks(){
  if(markBusy||!servidorOn())return;markBusy=true;
  try{while((S.markQ||[]).length){const x=S.markQ[0];
    const r=await fetch(srv()+"/compartido/marcar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({codigo:x.codigo,key:x.key,on:x.on})});
    if(!r.ok&&r.status!==404&&r.status!==400)break;   // el servidor falla: se deja para luego (si el enlace ya no existe, se olvida)
    if(r.ok)markSent=markSent.filter(y=>!(y.codigo===x.codigo&&y.key===x.key)).concat(x);
    S.markQ=S.markQ.filter(y=>y!==x);save()}}catch(e){}
  markBusy=false;
}
const shareUrl=()=>appLink("menu="+S.share.codigo);
function openShareMenu(){
  if(!servidorOn()){toast("Para compartir hace falta conexión");return}
  const on=!!S.share;
  showDialog(`<div class="mod">${closeBtn}<h2>👥 Compartir el menú</h2>
    <p>Quien tenga el enlace verá en su móvil vuestro menú de los próximos días y la lista de la compra, siempre al día.</p>
    <p class="small muted">Lo que tache de la lista se tacha también en tu móvil, así podéis repartiros la compra. Solo puede verlo, no cambiar el menú.</p>
    ${on?`<div class="field"><input type="text" readonly value="${esc(shareUrl())}" id="shU"></div>
      <div class="actions"><button class="btn wide" id="shSend">💬 Enviar el enlace</button><button class="btn ghost wide" id="shStop">Dejar de compartir</button></div>`
    :`<div class="actions"><button class="btn wide" id="shGo">Crear el enlace</button></div>`}</div>`);
  dlg.querySelector("#shGo")?.addEventListener("click",async e=>{const b=e.target;b.disabled=true;b.textContent="Creando el enlace…";
    // El enlace solo se enseña si ya funciona
    S.share={codigo:shareCode(),clave:shareCode()+shareCode()+shareCode()};trackShare();
    if(await pushShare(true)){save();openShareMenu()}
    else{delete S.share;save();b.disabled=false;b.textContent="Crear el enlace";toast("No se ha podido crear: comprueba la conexión")}});
  dlg.querySelector("#shSend")?.addEventListener("click",()=>shareText("Nuestro menú",`👥 ${me().name?me().name+" te":"Te"} comparte el menú y la lista de la compra de Táper. Ábrelo aquí y lo verás siempre al día:\n${shareUrl()}`));
  dlg.querySelector("#shStop")?.addEventListener("click",async()=>{const {codigo,clave}=S.share;let ok=false;clearTimeout(shTimer);
    try{ok=(await fetch(srv()+"/compartir/parar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({codigo,clave})})).ok}catch(e){}
    if(!ok){toast("Sin conexión: el enlace sigue funcionando. Inténtalo otra vez");return}
    delete S.share;shLast="";save();
    dlg.close();render();toast("Ya no se comparte. El enlace ha dejado de funcionar")});
}

/* ---------- Ver el menú que te comparten ---------- */
let followTab="menu",followList=null,followOpen=null;   // followOpen: el menú que se está viendo ahora
const followShown=()=>!!followOpen&&dlg.open&&!!dlg.querySelector("[data-ft]");
const followCopy=c=>"taper-follow-"+c;
async function openFollowed(codigo,quiet){
  let d,off=false;
  try{const r=await fetch(srv()+"/compartido?codigo="+encodeURIComponent(codigo),{cache:"no-store"});
    if(r.status===404){try{localStorage.removeItem(followCopy(codigo))}catch(e){}
      followOpen=null;S.follow=(S.follow||[]).filter(f=>f.codigo!==codigo);S.markQ=(S.markQ||[]).filter(x=>x.codigo!==codigo);save();render();showDialog(`<div class="mod">${closeBtn}<h2>Este menú ya no se comparte</h2><p class="small muted">Pide a quien te lo pasó un enlace nuevo.</p></div>`);return}
    if(!r.ok)throw new Error(r.status);
    d=await r.json();try{localStorage.setItem(followCopy(codigo),JSON.stringify(d))}catch(e){}
  }catch(e){
    // Sin cobertura: la última copia que se vio, y lo que se tache se manda al volver la conexión
    if(quiet)return;try{d=JSON.parse(localStorage.getItem(followCopy(codigo)))}catch(e2){}
    if(!d){toast("No hay conexión para ver el menú compartido");return}off=true}
  if(quiet&&!(followShown()&&followOpen===codigo))return;
  const nom=d.nombre||(d.datos&&d.datos.nombre)||"";
  S.follow=(S.follow||[]).filter(f=>f.codigo!==codigo);S.follow.unshift({codigo,nombre:nom});
  const D=d.datos||{},marks={...(d.marcas||{})},C=D.compra||{listas:[]};
  // Si el servidor ha perdido una marca recién enviada (dos móviles escribiendo a la vez), se vuelve a mandar
  if(!off)for(const x of markSent)if(x.codigo===codigo&&Date.now()-x.at<6e5&&!(S.markQ||[]).some(y=>y.key===x.key)&&(!marks[x.key]||marks[x.key].at<x.at-5000)){S.markQ=(S.markQ||[]).concat(x)}
  for(const x of S.markQ||[])if(x.codigo===codigo)marks[x.key]={on:x.on,at:x.at};
  if(!C.listas.some(l=>l.key===followList))followList=(C.listas[0]||{}).key;
  save();flushMarks();
  const done=k=>markOf(k,marks,C.hechas);
  const draw=()=>{
    let h=`<div class="mod">${closeBtn}<h2>👥 Menú ${nom?"de "+esc(nom):"compartido"}</h2><p class="small muted">Actualizado ${esc(new Date(d.at).toLocaleString("es-ES",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}))}</p>${off?`<div class="infobox">Sin conexión: ves la última copia. Lo que taches se manda cuando vuelva.</div>`:""}
      <div class="segtab" role="tablist"><button role="tab" data-ft="menu" aria-selected="${followTab==="menu"}">Menú</button><button role="tab" data-ft="compra" aria-selected="${followTab==="compra"}">Compra</button></div>`;
    if(followTab==="menu"){
      if(!(D.dias||[]).length)h+=`<p class="muted">Aún no hay menú para los próximos días.</p>`;
      for(const x of D.dias||[]){h+=`<h3 style="margin:14px 0 4px">${esc(cap(longDate(x.d)))}</h3>`;
        for(const m of x.ms){const r=m.r&&RX[m.r];
          h+=`<div class="dishrow" style="margin:4px 0">${r?dishImg(r,"s"):""}<span><small class="muted">${MEAL_T[m.m]||m.m}${m.para?" · "+esc(m.para):""}</small><br>${r?`<button class="name" data-fopen="${r.id}">${m.taper?"Táper de ":""}${esc(r.name)}</button>`:`<i>${esc(m.txt||"")}</i>`}</span></div>`}}
    }else{
      if(!C.listas.length)h+=`<p class="muted">Aún no hay lista de la compra.</p>`;
      else{const l=C.listas.find(x=>x.key===followList)||C.listas[0];
        h+=`<div class="seg" role="group">${C.listas.map(x=>`<button aria-pressed="${x.key===l.key}" data-fl="${esc(x.key)}">${esc(x.t)}</button>`).join("")}</div>
          <div class="row" style="justify-content:space-between;margin:6px 0"><b>${eur(l.total)}</b><button class="btn ghost small" id="flSend">📤 Enviar lista</button></div>`;
        for(const g of l.groups){if(l.groups.length>1)h+=`<h3>${esc(superById(g.sup).nombre||g.sup)}</h3>`;
          for(const it of g.items.filter(it=>P[it.pid]).sort((a,b)=>P[a.pid].name.localeCompare(P[b.pid].name))){const k=checkKey(l.m,l.key.slice(8),it.pid);
            h+=`<label class="item ${done(k)?"done":""}"><input type="checkbox" data-fck="${esc(k)}" ${done(k)?"checked":""}>${prodImg(it.pid)}<span class="t">${it.packs} × ${esc(P[it.pid].name)}</span></label>`}}}
    }
    h+=`<p class="small muted" style="margin-top:12px">${S.onboarded?"Tu propio menú sigue en la pestaña Semana.":"¿Quieres también tu propio menú? Cierra esta ventana y empieza."}</p></div>`;
    const y=followShown()?dlg.scrollTop:0;showDialog(h,true);dlg.scrollTop=y;followOpen=codigo;
    dlg.querySelectorAll("[data-ft]").forEach(b=>b.onclick=()=>{followTab=b.dataset.ft;draw()});
    dlg.querySelectorAll("[data-fl]").forEach(b=>b.onclick=()=>{followList=b.dataset.fl;draw()});
    dlg.querySelectorAll("[data-fopen]").forEach(b=>b.onclick=()=>openRecipe(b.dataset.fopen));
    dlg.querySelectorAll("[data-fck]").forEach(i=>i.onchange=()=>{const k=i.dataset.fck;marks[k]={on:i.checked,at:Date.now()};markShared(codigo,k,i.checked);i.closest(".item").classList.toggle("done",i.checked)});
    dlg.querySelector("#flSend")?.addEventListener("click",()=>{const l=C.listas.find(x=>x.key===followList)||C.listas[0];shareText(l.t,listText(l.t,l.groups.map(g=>({...g,items:g.items.filter(it=>P[it.pid])})),it=>done(checkKey(l.m,l.key.slice(8),it.pid)),l.total))});
  };
  draw();
}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
// Menús que te han compartido: acceso desde la Semana
function followChips(){
  const f=S.follow||[];if(!f.length)return "";
  return `<div class="chips" style="margin:6px 0">${f.map(x=>`<button class="chip" data-follow="${esc(x.codigo)}">👥 Menú ${x.nombre?"de "+esc(x.nombre):"compartido"}</button>`).join("")}</div>`;
}
// Al abrir: enlaces ?receta= y ?menu=
function shareOnBoot(){
  const u=new URLSearchParams(location.search),rid=u.get("receta"),mc=(u.get("menu")||"").toUpperCase();
  if(rid||mc)history.replaceState(null,"",location.pathname);
  if(/^[A-Z2-9]{6}$/.test(mc)&&servidorOn()){openFollowed(mc);return true}
  if(rid&&RX[rid]){openRecipe(rid);return true}
  // Quien solo sigue un menú (sin plan propio) lo ve nada más abrir
  if(!S.onboarded&&(S.follow||[]).length&&servidorOn()){openFollowed(S.follow[0].codigo);return true}
  if(S.share){pullShareMarks();queueShare()}
  flushMarks();
  return false;
}
// Cada cambio guardado actualiza (al rato) el menú compartido
const _saveSh=save;
save=function(){trackShare();_saveSh();queueShare()};
// Al volver a la app o a tener conexión, y cada minuto con la lista delante, los dos móviles se ponen al día
function syncShare(){if(document.visibilityState!=="visible")return;flushMarks();if(followShown())openFollowed(followOpen,true);else if(S.share)pullShareMarks()}
document.addEventListener("visibilitychange",syncShare);addEventListener("online",syncShare);
setInterval(()=>{if(followShown()||(S.share&&tab==="compra"))syncShare()},60000);
