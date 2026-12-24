/* Táper · interfaz: menú, compra, recetas, perfil y ventanas */
"use strict";

const main=document.getElementById("main");
const dlg=document.getElementById("dlg");
let tab="hoy", month=todayISO().slice(0,7), listSel=null, recFilter="todas", recSearch="";

/* ---------- Cabecera ---------- */
// De cuándo son los precios (y si han subido): se enseña en Compra
function priceLine(){
  let h;
  if(PR&&PR.fecha){const ups=Object.keys(P).filter(rise).length;
    h=`Precios del <b>${esc(longDate(PR.fecha).replace(/^\w+, /,""))}</b>${prOffline?" (última copia guardada)":""}${ups?` · <span class="up">▲ ${ups} ${ups===1?"producto ha subido":"productos han subido"}</span>`:""}`}
  else h="Precios estimados: aún no se han descargado los de Mercadona";
  if(!S.home.cp)h+=` · precios de referencia (zona de Barcelona): con tu código postal uso los de la tuya`;
  if(zoneMissing)h+=` · <span class="up">precios de otra zona (tu código postal aún no está)</span>`;
  return h;
}
function renderHeader(){
  const onb=S.onboarded&&tab!=="wizard";
  // El presupuesto se ve en Hoy (una línea) y la fecha de los precios dentro de Compra («Más opciones»): la cabecera queda limpia
  document.querySelector(".top .ticket").hidden=true;
  document.getElementById("priceDate").hidden=true;
  document.querySelector(".monthnav").style.display=onb&&tab==="menu"?"":"none";
  document.querySelector("nav.tabs").hidden=!onb;
  document.getElementById("monthLabel").textContent=monthName(month);
  // El congelador está dentro de la despensa
  // Pestañas: Hoy · Semana · Mes (menu) · Compra · En casa (despensa, con congelador y tickets dentro); recetas va con el Mes y el perfil, en el avatar
  const navTab={congelador:"despensa",tickets:"despensa",recetas:"menu"}[tab]||tab;
  document.querySelectorAll("nav.tabs button").forEach(b=>b.setAttribute("aria-current",b.dataset.tab===navTab?"page":"false"));
  {const av=document.getElementById("avatar");if(av){av.hidden=!onb;av.textContent=((S.people.find(p=>p.id==="yo")||{}).name||"Tú").trim().charAt(0).toUpperCase();av.setAttribute("aria-current",tab==="perfil"?"page":"false");av.onclick=()=>{tab="perfil";render();scrollTo(0,0)}}}
}
// Las animaciones de entrada solo al cambiar de pestaña (o de paso del asistente), no en cada toque
let lastView=null;
function render(){
  try{if(S.onboarded)safetyAll()}catch(e){console.error(e)}
  if(!S.onboarded&&tab!=="wizard")tab="wizard";
  setTimeout(renderBell,0);
  const vk=tab+"|"+(tab==="wizard"?(wiz.single||wiz.i):"")+"|"+month;
  main.classList.toggle("anim",vk!==lastView);lastView=vk;
  if(tab==="semana"&&S.onboarded)syncMenuWeek();   // en el calendario del mes manda el mes elegido
  renderHeader();
  document.body.classList.toggle("wizmode",tab==="wizard");
  if(tab==="wizard")return renderWizard();
  if(tab==="hoy")renderHoy();
  if(tab==="semana")renderMenu();
  if(tab==="menu")renderMes();
  if(tab==="compra")renderCompra();
  if(tab==="recetas")renderRecetas();
  if(tab==="congelador")renderCongelador();
  if(tab==="despensa")renderCasa();
  if(tab==="tickets")renderTickets();
  if(tab==="perfil")renderPerfil();
  if(["semana","menu","compra","despensa"].includes(tab))pausaBanner();
}

/* ---------- Menú ---------- */
function slotFor(d,meal){const start=weekStartFor(d);return buildSlots(start).find(s=>s.id===d+"|"+meal)}
const nutrTxt=n=>n.kcal==null?`${n.prot} g proteína`:`${n.kcal.toLocaleString("es-ES")} kcal · ${n.prot} g proteína · ${n.carb} g hidratos · ${n.fat} g grasa`;
// Versión corta para el menú: P = proteína, H = hidratos, G = grasa
const nutrShort=n=>n.kcal==null?`${n.prot} g proteína`:`${n.kcal.toLocaleString("es-ES")} kcal · P ${n.prot} · H ${n.carb} · G ${n.fat}`;
const company=sl=>sl.eaters.filter(a=>a.id!=="yo").concat(sl.kids);
function needLine(sl,r){
  if((sl.fixed&&sl.fixed.capricho)||(r&&r.cap))return `<div class="need muted">🍕 Capricho: no cuenta para tus objetivos</div>`;
  if(!sl.need.why.length)return "";
  return `<div class="need">${sl.need.carbs?"⚡ Con hidratos":"💪 Con proteína"}: ${esc(sl.need.why.join("; "))}${sl.need.noHeavy?" · nada pesado":""}</div>`;
}
function mealLine(d,meal,wk){
  const st=mealState(d,meal);
  const label=meal==="comida"?"Comida":"Cena";
  if(st==="taper"){const prev=dishOfMeal(d,"comida");
    return `<div class="meta"><b>${label}:</b> táper${prev.recipe?" de "+esc(prev.recipe.name.toLowerCase()):""}</div>${prev.recipe&&!prev.capricho?`<div class="nutr">${nutrShort(portionNutr(prev.recipe,adultFactor(me())))}</div>`:""}`}
  if(st==="libre"){const dv=wk&&wk.slots[d+"|"+meal];
    // Libre: se puede comer algo de la despensa (las pizzas del viernes…)
    if(dv&&dv.despensa)return `<div style="margin-top:6px"><div class="small muted">${label}</div><div class="dishrow"><span class="dish s dpdish" aria-hidden="true">🧺</span><button class="name" data-dpslot="${d}|${meal}">${esc(dv.despensa.map(it=>despItemName(it.k)+(it.n!==1?" ×"+String(it.n).replace(".",","):"")).join(", "))}</button></div><div class="meta">De tu despensa · no hay que comprar nada</div></div>`;
    return `<div class="meta"><b>${label}:</b> ${MEALSTATE[st].toLowerCase()} <button class="btn ghost small" data-dpslot="${d}|${meal}" style="margin-left:6px">🧺 Algo de la despensa</button></div>`}
  if(st==="fuera")return `<div class="meta"><b>${label}:</b> ${comidaParada(d,meal)?"⏸ en pausa":MEALSTATE[st].toLowerCase()}</div>`;
  const sl=slotFor(d,meal);if(!sl)return "";
  const v=wk&&wk.slots[sl.id], r=v&&RX[v.recipe];
  const who=[...(st==="solotaper"?[]:["tú"]),...sl.kids.map(k=>personName(k))];
  const comp=company(sl);
  let h=`<div style="margin-top:6px"><div class="small muted">${label}${st==="solotaper"?" (solo el táper de mañana)":""}${sl.tupper.length&&st!=="solotaper"?" + táper de mañana":""}${comp.length?" · con "+esc(comp.map(personName).join(" y ")):""}${sl.guests?` · <b>+${sl.guests} ${sl.guests===1?"invitado":"invitados"}</b>`:""}</div>`;
  if(r&&v.rep&&!fromBatch(sl))h+=`<div class="batchtag">${ico("repeat")} El mismo plato que el ${DAYS[dow(v.rep.slice(0,10))].toLowerCase()} · ya está hecho, solo calentar</div>`;
  else if(r&&!fromBatch(sl)&&repChildren(sl).length)h+=`<div class="batchtag">${ico("repeat")} Cocina ${racTxt(cookPortions(sl))} raciones: también para ${esc(repChildren(sl).map(c=>DAYS[dow(c.date)].toLowerCase()).join(" y "))}</div>`;
  if(r&&fromBatch(sl)){const k=keepPlan(r,sl);h+=`<div class="batchtag">${k.freeze?"❄️":"🥡"} Del táper del ${DAYS[dow(k.cook)].toLowerCase()}${k.freeze?" · pásalo a la nevera la noche antes":" · solo sacarlo y calentar"}</div>`}
  if(r&&(S.cooked||{})[sl.id])h+=`<div class="batchtag done">✓ Cocinado</div>`;
  if(r)h+=`<div class="dishrow">${dishImg(r,"s")}<button class="name" data-open="${r.id}" data-slot="${sl.id}">${esc(r.name)}</button></div>`;
  else if(casaSlot(v)){const f=firstShopDay();h+=`<div class="dishrow"><span class="dish s dpdish" aria-hidden="true">🧺</span><b class="name">Aún no has comprado: usa lo que tengas</b></div><div class="meta">Tu primera compra llega ${f?esc(DAYS[dow(f)].toLowerCase()+" "+shortDate(f)):"más adelante"}: para hoy no hay nada comprado con la app</div><div class="ops"><button class="btn ghost small" data-swap="${sl.id}">🧺 Con lo que tengo</button><button class="btn ghost small" data-dpslot="${sl.id}">Algo de la despensa</button></div>`}
  else if(v&&v.despensa)h+=`<div class="dishrow"><span class="dish s dpdish" aria-hidden="true">🧺</span><button class="name" data-dpslot="${sl.id}">${esc(v.despensa.map(it=>despItemName(it.k)+(it.n!==1?" ×"+String(it.n).replace(".",","):"")).join(", "))}</button></div><div class="meta">De tu despensa · no hay que comprar nada</div><div class="ops"><button class="btn ghost small" data-dpslot="${sl.id}">Cambiar lo de la despensa</button><button class="btn ghost small" data-swap="${sl.id}">Poner una receta</button></div>`;
  else if(sl.fixed)h+=`<b>${esc(sl.fixed.name)}</b>`;
  h+=`<div class="meta">${r?`${recipeTime(r)} min · ${r.prot||"?"} g proteína · ${racTxt(sl.portions)} raciones`:sl.fixed?"Plato fijo":""}</div>`;
  if(r){const ps=(st==="solotaper"?[]:sl.eaters).concat(sl.kids);
    const who=ps.find(isMe)||ps[0];if(who)h+=`<div class="nutr">${isMe(who)?"Tu plato":esc(personName(who))}: ${nutrShort(portionNutr(r,factorOf(who)))}</div>`}
  h+=needLine(sl,r);
  if(r){
    if(S.home.cookMode==="lote"&&!fromBatch(sl)){const k=keepPlan(r,sl);
      h+=`<div class="thaw">🍳 Se cocina hoy en la sesión${k.freeze?" y parte se congela":""}</div>`}
    else{const th=r.ing.filter(([p])=>P[p].thaw).map(([p])=>{const b=typeof thawBagFor==="function"?thawBagFor(p,sl.date):null;return b?`la bolsa de ${bolsaName(b).toLowerCase()}${b.peso?" ("+bolsaPeso(b)+")":""}`:P[p].name.toLowerCase()});   // la bolsa del pedido que es para este plato
      if(th.length)h+=`<div class="thaw">La noche anterior, pasa ${esc(th.join(" y "))} del congelador a la nevera.</div>`}
    h+=`<div class="ops"><button class="btn ghost small" data-swap="${sl.id}">Cambiar plato</button></div>`;
  }
  return h+`</div>`;
}
/* ---------- ¿Entrenaste? (una hora después de cada sesión) ---------- */
function pendingSports(){
  const today=todayISO(), now=new Date(), mins=now.getHours()*60+now.getMinutes(), out=[];
  for(let k=2;k>=0;k--){const d=addDays(today,-k), wk=S.plans[weekStartFor(d)];if(!wk||d<(wk.createdAt||"9"))continue;
    const res=((S.sport||{})[d]||{}).res||{};
    plannedSessions(d).forEach((s,i)=>{if(res[i])return;if(k===0&&mins<toMin(sessTime(s))+60)return;out.push({d,i,s})})}
  return out;
}
function sportCard(){
  const list=pendingSports();if(!list.length)return "";
  const {d,i,s}=list[list.length-1], key=d+"|"+i, today=d===todayISO();
  return `<div class="rate"><h3>¿Hiciste ${esc((SPORTS[s.type]||s.type).toLowerCase())}${today?" hoy":" el "+esc(longDate(d))} a las ${esc(sessTime(s))}?</h3><div class="small muted">Con esto recalculo lo que te conviene comer${list.length>1?` · ${list.length-1} más pendientes`:""}</div>
    <div class="actions"><button class="btn small" data-sp="${key}|si">Sí</button><button class="btn ghost small" data-sp="${key}|no">No</button><button class="btn ghost small" data-spother="${key}">Hice otra cosa</button></div>
    <div class="chips hidden" id="spOther">${Object.entries(SPORTS).map(([k,v])=>`<button class="chip" data-sp="${key}|otro|${k}">${v}</button>`).join("")}</div></div>`;
}
// Cambia los entrenos y, si las comidas que quedan ya no encajan, propone cambiarlas
function withRecalc(change){
  const today=todayISO(), starts=[weekStartFor(today),addDays(weekStartFor(today),7)];
  const future=()=>starts.flatMap(st=>S.plans[st]?buildSlots(st).filter(sl=>!sl.fixed&&(sl.date>today||(sl.date===today&&sl.meal==="cena"))):[]);
  const before=Object.fromEntries(future().map(sl=>[sl.id,sl.need]));
  change();save();
  const bad=[];
  for(const sl of future()){const b=before[sl.id];if(!b)continue;
    if(b.carbs===sl.need.carbs&&b.prot===sl.need.prot&&b.noHeavy===sl.need.noHeavy)continue;
    const wk=S.plans[weekStartFor(sl.date)], r=RX[(wk.slots[sl.id]||{}).recipe];if(!r)continue;
    const mismatch=(sl.need.carbs&&r.type!=="c")||(!sl.need.carbs&&sl.meal==="cena"&&r.type==="c"&&!sl.need.prot)||(sl.need.noHeavy&&r.heavy);
    if(mismatch)bad.push({sl,r});
  }
  render();
  if(!bad.length){toast("Apuntado. Las comidas que quedan siguen encajando");return}
  showDialog(`<div class="mod">${closeBtn}<h2>He recalculado</h2><p class="small muted">Con el cambio de entreno, ${bad.length===1?"este plato ya no encaja del todo":"estos platos ya no encajan del todo"}:</p>
    ${bad.map(({sl,r})=>`<div class="daycard"><div class="small muted">${DSHORT[dow(sl.date)]} ${shortDate(sl.date)} · ${sl.meal}</div><b>${esc(r.name)}</b>${needLine(sl)||`<div class="need">🥗 Ahora toca algo más ligero</div>`}
      <div class="chips" style="margin-top:6px">${alternatives(sl,3).map(({r:x})=>`<button class="chip" data-rc="${sl.id}|${x.id}">${esc(x.name)}</button>`).join("")}</div></div>`).join("")}
    <div class="actions"><button class="btn ghost" data-x>Dejarlo así</button></div></div>`);
  dlg.querySelectorAll("[data-rc]").forEach(b=>b.onclick=()=>{const v=b.dataset.rc,i=v.lastIndexOf("|"),sid=v.slice(0,i),rid=v.slice(i+1);
    setSlotRecipe(slotFor(sid.slice(0,10),sid.slice(11)),rid);b.closest(".daycard").innerHTML=`<b>Cambiado por ${esc(RX[rid].name)}</b>`;render()});
}
function setSport(d,i,st,type){S.sport=S.sport||{};const x=S.sport[d]=S.sport[d]||{};x.res=x.res||{};x.res[i]={st,type:type||null}}

/* ---------- ¿Qué tal? (después de cada comida) ---------- */
// Comidas ya pasadas sin respuesta: se pregunta hora y media después de la hora de cada comida
const MEAL_ART={desayuno:"el desayuno",almuerzo:"el almuerzo",comida:"la comida",merienda:"la merienda",cena:"la cena"};
const mealClock=m=>m==="comida"||m==="cena"?S.home.mealTimes[m]||(m==="comida"?"14:00":"21:00"):(S.home.extraMeals||{})[m==="almuerzo"?"mediamanana":m]||{desayuno:"08:00",almuerzo:"11:00",merienda:"17:30"}[m];
function pendingMeals(){
  const now=new Date(), today=todayISO(), mins=now.getHours()*60+now.getMinutes(), out=[];
  const after=m=>{const [hh,mm]=String(mealClock(m)||"14:00").split(":").map(Number);return hh*60+(mm||0)+(m==="comida"||m==="cena"?90:45)};
  S.meals=S.meals||{};if(pausaMuda())return out;
  for(let i=4;i>=0;i--){
    const d=addDays(today,-i);
    for(const meal of ["desayuno","almuerzo","comida","merienda","cena"]){
      if(i===0&&mins<after(meal))continue;
      const key=d+"|"+meal;if(S.meals[key])continue;
      const wk=S.plans[weekStartFor(d)];if(!wk||d<(wk.createdAt||"9"))continue;
      if(S.home.start&&d<S.home.start)continue;
      if(S.home.startFrom==="cena"&&d===S.home.start&&meal!=="cena")continue;
      if(new Date(d+"T"+(String(mealClock(meal)||"14:00").padStart(5,"0"))).getTime()<(S.home.startedAt||0))continue;
      if(SMALL[meal]){const v=smallOf(d)[meal],r=v&&RX[v.recipe];if(!r)continue;
        const who=smallEaters(d,meal).filter(p=>!ratedBefore(p,r.id));
        if(!who.length){S.meals[key]={status:"ok"};continue}
        out.push({key,d,meal,r,taper:false,who,small:true,cook:false});continue}
      const st=mealState(d,meal);
      if(st==="taper"){const x=dishOfMeal(d,"comida");if(x.recipe)out.push({key,d,meal,r:x.recipe,taper:true,who:[]});continue}
      if(st!=="cocinar")continue;
      const sl=buildSlots(weekStartFor(d)).find(s=>s.id===key);if(!sl)continue;
      const v=wk.slots[sl.id], r=v&&RX[v.recipe];if(!r)continue;
      const who=sl.eaters.concat(sl.kids).filter(p=>!S.ratings.some(x=>x.slot===key&&x.who===p.id)&&!ratedBefore(p,r.id));
      // Quien cocina (el adulto) responde además si fue fácil y si lo repetiría
      const mine=S.ratings.find(x=>x.slot===key&&x.who===me().id);
      const cook=!!(mine&&(mine.ease==null||mine.again==null));
      if(!who.length&&!cook){S.meals[key]={status:"ok"};continue}
      out.push({key,d,meal,r,taper:false,who,sl,cook});
    }
  }
  return out;
}
// Contador del día: lo que comes entre comida y cena
function dayCounter(d,pt){
  const a=me(), t=dayTotals(a,d);if(!t.meals)return "";
  const prot=pt&&!pt.unknown?`<span class="${t.prot<pt.target*0.85?"low":""}">${t.prot} g proteína de ${pt.target}</span>`:`${t.prot} g proteína`;
  return `<div class="daybar">Hoy en ${t.meals===2?"comida y cena":t.skipped.length?"lo que comes en casa":"esta comida"}: <b>${t.kcal.toLocaleString("es-ES")} kcal</b> · ${prot} · ${t.carb} g hidratos · ${t.fat} g grasa${t.skipped.length?" (sin contar "+t.skipped.map(m=>m==="comida"?"la comida":"la cena").join(" ni ")+")":""}</div>`;
}
function rateCard(){
  const list=pendingMeals();if(!list.length)return "";
  const {key,d,meal,r,taper,who,cook,small}=list[list.length-1];
  const when=MEAL_ART[meal]+" del "+longDate(d);
  if(taper)return `<div class="rate"><h3>¿Te comiste el táper de ${esc(r.name.toLowerCase())}?</h3><div class="small muted">${esc(when)}${list.length>1?` · ${list.length-1} más pendientes`:""}</div>
    <div class="actions"><button class="btn small" data-ate="${key}">Sí</button><button class="btn ghost small" data-notate="${key}|${r.id}">No, otra cosa</button></div></div>`;
  return `<div class="rate"><h3>¿Qué tal ${esc(r.name.toLowerCase())}?</h3><div class="small muted">${esc(when)}${list.length>1?` · ${list.length-1} más pendientes`:""}</div>
    ${who.map(p=>`<div class="who"><div class="small"><b>${esc(personName(p))}</b></div><div class="chips">
      <button class="chip" data-rate="${key}~${r.id}~${p.id}~2">❤️ ${isMe(p)?"Me encantó":"Le encantó"}</button><button class="chip" data-rate="${key}~${r.id}~${p.id}~1">👍 Bien</button>
      <button class="chip" data-rate="${key}~${r.id}~${p.id}~-1">👎 No ${isMe(p)?"me":"le"} gustó</button></div></div>`).join("")}
    ${cook?(()=>{const m=S.ratings.find(x=>x.slot===key&&x.who===me().id);return `<div class="who"><div class="small"><b>¿Fue fácil de cocinar?</b></div><div class="chips">
      ${[["facil","😌 Fácil"],["normal","🙂 Normal"],["dificil","😓 Complicado"]].map(([v,t])=>`<button class="chip" data-ease="${key}~${v}" aria-pressed="${m.ease===v}">${t}</button>`).join("")}</div></div>
      <div class="who"><div class="small"><b>¿Lo repetirías?</b></div><div class="chips">
      ${[["menudo","🔁 Sí, a menudo"],["aveces","🗓️ De vez en cuando"],["no","🚫 No quiero repetirlo"]].map(([v,t])=>`<button class="chip" data-again="${key}~${v}" aria-pressed="${m.again===v}">${t}</button>`).join("")}</div></div>`})():""}
    ${small?`<button class="btn ghost small" style="margin-top:8px" data-skipmeal="${key}">No lo comimos</button>`:who.length?`<button class="btn ghost small" style="margin-top:8px" data-notate="${key}|${r.id}">No me lo comí o comí otra cosa</button>`:""}
    <p class="small muted" style="margin:8px 2px 0">Solo pregunto la primera vez que coméis cada plato. Así sé qué proponeros y busco platos parecidos a los que os encantan.</p></div>`;
}
// Respuestas al "¿Qué tal?" (en el Menú o en la ventana que sale al abrir la app)
function bindRate(root,done){
  root.querySelectorAll("[data-rate]").forEach(b=>b.onclick=()=>{const [sid,rid,who,v]=b.dataset.rate.split("~");
    if(v==="-1"){openDislike(rid,who,sid);return}
    addRating({slot:sid,rid,who,v:Number(v)});if(v==="2")setDish(S.people.find(p=>p.id===who),rid,2,who===me().id?"Te encantó":"Le encantó");done();toast("¡Apuntado!")});
  const myRating=key=>S.ratings.find(x=>x.slot===key&&x.who===me().id);
  root.querySelectorAll("[data-ease]").forEach(b=>b.onclick=()=>{const [k,v]=b.dataset.ease.split("~");const m=myRating(k);m.ease=v;save();done()});
  root.querySelectorAll("[data-again]").forEach(b=>b.onclick=()=>{const [k,v]=b.dataset.again.split("~");const m=myRating(k);m.again=v;m.rare=v==="aveces";
    if(v==="menudo")setDish(me(),m.rid,2,"Lo repetirías a menudo");
    if(v==="no"){setDish(me(),m.rid,-1,"No lo repetirías");toast("No lo volveré a proponer")}
    save();done()});
  root.querySelectorAll("[data-ate]").forEach(b=>b.onclick=()=>{S.meals[b.dataset.ate]={status:"ok"};save();done()});
  root.querySelectorAll("[data-skipmeal]").forEach(b=>b.onclick=()=>{S.meals[b.dataset.skipmeal]={status:"nada"};save();done()});
  root.querySelectorAll("[data-notate]").forEach(b=>b.onclick=()=>{const v=b.dataset.notate;openNotEaten(v.slice(0,v.lastIndexOf("|")),v.slice(v.lastIndexOf("|")+1))});
}
// Al abrir la app (o volver a ella) pregunta qué tal lo último que se ha comido; si se cierra, no insiste con esa comida
function openRateDialog(force){
  if(!S.onboarded)return;const list=pendingMeals();if(!list.length){if(force&&dlg.open)dlg.close();return}
  const key=list[list.length-1].key;if(!force&&(dlg.open||S.rateShown===key))return;
  S.rateShown=key;save();
  showDialog(`<div class="mod">${closeBtn}${rateCard()}</div>`);
  bindRate(dlg,()=>{render();if(dlg.open&&!dlg.querySelector("[name=why]"))openRateDialog(true)});
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){mergeLater();setTimeout(()=>openRateDialog(),600)}});
// Qué pasó si no se comió lo previsto
function openNotEaten(key,rid){
  const d=key.slice(0,10), meal=key.slice(11), r=RX[rid], cooked=mealState(d,meal)==="cocinar";
  const sel=R.slice().sort((a,b)=>a.name.localeCompare(b.name));
  showDialog(`<div class="mod">${closeBtn}<h2>¿Qué pasó?</h2><div class="small muted">${meal==="comida"?"Comida":"Cena"} del ${esc(longDate(d))} · estaba previsto ${esc(r.name.toLowerCase())}</div>
    <button class="alt" data-w="fuera"><b>${meal==="comida"?"Comí fuera":"Cené fuera"}</b><small>En un restaurante, en casa de alguien…</small></button>
    <button class="alt" data-w="otro"><b>Comí otra cosa porque me apetecía</b><small>Dime qué y aprendo de ello</small></button>
    ${cooked?`<button class="alt" data-w="nada"><b>No lo cociné</b><small>Los ingredientes siguen en casa</small></button>`:""}
    <div id="otroBox" hidden><div class="field"><label>¿Qué comiste?</label><select id="otroR"><option value="">Otra cosa (escríbela)</option>${sel.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select></div>
      <div class="field" id="otroTW"><input type="text" id="otroT" placeholder="Por ejemplo, bocadillo de tortilla"></div>
      <div class="chips" id="otroRate" hidden><button class="chip" data-or="2">❤️ Me encantó</button><button class="chip" data-or="1">👍 Bien</button><button class="chip" data-or="-1">👎 No me gustó</button></div>
      <div class="actions"><button class="btn" id="otroOk">Guardar</button></div></div></div>`);
  let orv=null;
  const finish=(info)=>{S.meals=S.meals||{};S.meals[key]=info;save();
    if(cooked&&info.status!=="ok"){
      showDialog(`<div class="mod">${closeBtn}<h2>¿Cocinamos ${esc(r.name.toLowerCase())} otro día?</h2><p class="small muted">Para aprovechar los ingredientes que ya tienes.</p>
        <div class="actions"><button class="btn" data-mv>Sí, en la próxima cena</button><button class="btn ghost" data-x>No</button></div></div>`);
      dlg.querySelector("[data-mv]").onclick=()=>{const ok=moveToNext(rid,todayISO());dlg.close();render();toast(ok?"Pasado a "+ok:"No hay más cenas esta semana")};
    }else dlg.close();
    render();toast("Apuntado");
  };
  dlg.querySelector("[data-w=fuera]").onclick=()=>finish({status:"fuera"});
  dlg.querySelector("[data-w=nada]")?.addEventListener("click",()=>finish({status:"nada"}));
  dlg.querySelector("[data-w=otro]").onclick=()=>{dlg.querySelector("#otroBox").hidden=false};
  const oR=dlg.querySelector("#otroR");oR.onchange=()=>{dlg.querySelector("#otroTW").hidden=!!oR.value;dlg.querySelector("#otroRate").hidden=!oR.value};
  dlg.querySelectorAll("[data-or]").forEach(b=>b.onclick=()=>{orv=Number(b.dataset.or);dlg.querySelectorAll("[data-or]").forEach(x=>x.setAttribute("aria-pressed",x===b))});
  dlg.querySelector("#otroOk").onclick=()=>{const other=oR.value||null,text=dlg.querySelector("#otroT").value.trim();
    if(other&&orv!=null)addRating({slot:key+"|otro",rid:other,who:me().id,v:orv});
    finish({status:"otro",rid:other,text})};
}
// Coloca un plato en la siguiente cena desde una fecha (desplaza los demás un hueco)
function moveToNext(rid,from){
  for(const start of [weekStartFor(from),addDays(weekStartFor(from),7)]){
    const wk=S.plans[start];if(!wk)continue;
    // Los huecos que no se pueden mover (elegidos a mano, de la despensa, ya cocinados o ya pasados) se saltan y se quedan como están
    const slots=buildSlots(start).filter(s=>!s.fixed&&s.meal==="cena"&&s.date>=from&&!slotDone(s.id)&&!((v=>v&&(v.locked||v.despensa))(wk.slots[s.id])));if(!slots.length)continue;
    let carry={recipe:rid};for(const s of slots){const cur=wk.slots[s.id];wk.slots[s.id]=carry;if(!cur)break;carry=JSON.parse(JSON.stringify(cur));delete carry.rep;delete carry.p}
    save();return longDate(slots[0].date);
  }
  return null;
}
/* ---------- Preparar el mes que viene ----------
   La última semana del mes: unas preguntas rápidas, se rehace el menú del mes siguiente y queda listo su pedido. */
const nextMonthOf=m=>{const [y,mm]=m.split("-").map(Number);return mm===12?`${y+1}-01`:`${y}-${String(mm+1).padStart(2,"0")}`};
const mName=m=>monthName(m).split(" ")[0].toLowerCase();
function monthPrepDue(){
  if(!S.onboarded||pausaMuda())return null;const t=todayISO(),cur=t.slice(0,7);
  if(t<monthPrepDate(cur))return null;   // a partir del día elegido y hasta fin de mes
  const nx=nextMonthOf(cur);return ((S.monthPrep||{})[nx]||{}).done?null:nx;
}
function monthPrepCard(){
  const nx=monthPrepDue();if(!nx)return "";
  return `<div class="prepcard"><div><div class="veb">Se acaba ${esc(mName(todayISO().slice(0,7)))}</div><h2>Prepara <em>${esc(mName(nx))}</em></h2><p>10 minutos: miro tu semana normal, tocas lo que cambie, te propongo el menú del mes y te preparo el pedido grande.</p></div><button class="btn" data-mprep="${nx}">Empezar</button></div>`;
}
// Previsión de los días con cada hijo con custodia o turnos: se calcula con lo que ya se sabe y se aprueba
const custodyKids=()=>others().filter(k=>["alternas","findes","dias","manual"].includes((k.presence||{}).type));
function daysWith(k,m){const [y,mm]=m.split("-").map(Number),n=new Date(y,mm,0).getDate(),out=[];
  for(let i=1;i<=n;i++){const d=`${m}-${String(i).padStart(2,"0")}`;if(peopleAt(d).includes(k))out.push(d)}return out}
function rangesText(ds){
  if(!ds.length)return "ningún día";const rs=[];let a=ds[0],b=ds[0];
  for(const d of ds.slice(1)){if(d===addDays(b,1)){b=d;continue}rs.push([a,b]);a=b=d}rs.push([a,b]);
  return rs.map(([x,y])=>x===y?`el ${Number(x.slice(8))}`:`del ${Number(x.slice(8))} al ${Number(y.slice(8))}`).join(", ").replace(/, ([^,]*)$/," y $1");
}
function custodyCal(k,m){
  const [y,mm]=m.split("-").map(Number),first=`${m}-01`,n=new Date(y,mm,0).getDate();
  let h=`<div class="cal">${DSHORT.map(d=>`<span class="cal-h">${d.slice(0,1)}</span>`).join("")}${"<span></span>".repeat(dow(first))}`;
  for(let i=0;i<n;i++){const d=addDays(first,i),on=peopleAt(d).includes(k),ov=((S.days[d]||{}).kids||{})[k.id]!=null;
    h+=`<button class="cal-d ${on?"on":""} ${isHoliday(d)?"hol":""} ${ov?"ov":""}" data-mpk="${k.id}|${d}">${i+1}</button>`}
  return h+`</div>`;
}
/* Preparar el mes, en 3 pasos a pantalla completa:
   1) «Así es <mes>»: el calendario relleno con la semana normal y los festivos; se tocan los días distintos (y «Más opciones del mes»)
   2) «Tu menú del mes»: las cenas de cada semana, si repiten, con quién, la variedad y lo que cuesta frente al presupuesto
   3) «El pedido grande»: la lista del mes agrupada, lo que no se compra porque ya lo tienes y el día de entrega
   Se guarda en S.monthPrep[m] = {mood, more, less, favs, budget, kidsOk, done} y el pedido en S.pedido[m] = {entrega, estado, at} */
function openMonthPrep(nx){
  nx=nx||monthPrepDue()||nextMonthOf(todayISO().slice(0,7));
  const cur=todayISO().slice(0,7)<nx?todayISO().slice(0,7):iso(new Date(Number(nx.slice(0,4)),Number(nx.slice(5))-2,1)).slice(0,7);
  const prev=(S.monthPrep||{})[nx]||{};
  const st={step:0,mood:prev.mood||null,more:[...(prev.more||[])],less:[...(prev.less||[])],favs:[...(prev.favs||[])],budget:prev.budget||"",away:[],guests:[],built:false,
    entrega:((S.pedido||{})[nx]||{}).entrega||null};
  // Los mejor valorados del mes que acaba (o de siempre si aún no hay)
  const rated=S.ratings.filter(x=>x.who===me().id&&x.v>=1&&RX[x.rid]);
  const thisM=rated.filter(x=>String(x.at||"").startsWith(cur));
  const favIds=[...new Set((thisM.length?thisM:rated).sort((a,b)=>b.v-a.v).map(x=>x.rid))].concat(Object.entries(me().tastes.dish).filter(([,v])=>v>=1.5).map(([k])=>k)).filter((v,i,a)=>RX[v]&&a.indexOf(v)===i).slice(0,10);
  const rv=(()=>{try{return monthReview(cur)}catch(e){return null}})();
  const nm=mName(nx),buyMes=(S.home.buyMode||"mes")==="mes";
  // Semanas con algún día del mes (las que ya han empezado no se rehacen)
  // Semanas del mes que aún cuentan: las ya pasadas o de antes de empezar el plan no salen (preparar un mes ya empezado)
  const from=[todayISO(),S.home.start||""].sort()[1];
  const mWeeks=()=>{const out=[];for(let s=weekStartFor(nx+"-01");s.slice(0,7)<=nx;s=addDays(s,7))if(addDays(s,6)>=from)out.push(s);return out};
  const savePrefs=done=>{if((Number(st.budget)||null)!==(Number(prev.budget)||null)&&S.home.tscale)delete S.home.tscale[nx];
    S.monthPrep=S.monthPrep||{};const kidsOk=Object.fromEntries(custodyKids().map(k=>[k.id,true]));
    S.monthPrep[nx]={mood:st.mood,more:st.more,less:st.less,favs:st.favs,budget:Number(st.budget)||null,kidsOk,done:done||((S.monthPrep[nx]||{}).done)||null}};
  const build=after=>{savePrefs();dlg.close();
    // Días fuera de casa (sin comida, cena ni desayunos) y visitas
    for(const a of st.away)for(let d=a.from;d<=a.to;d=addDays(d,1)){S.days[d]=S.days[d]||{};S.days[d].comida="fuera";S.days[d].cena="fuera";S.days[d].away=true}
    for(const g of st.guests){S.days[g.d]=S.days[g.d]||{};S.days[g.d].guests={...(S.days[g.d].guests||{}),[g.meal]:g.n}}
    st.away=[];st.guests=[];
    preparingScreen(()=>{const cw=weekStartFor(todayISO());for(const s of mWeeks())if(s>cw&&!(S.plans[s]&&S.plans[s].confirmed))genWeekFromScratch(s);else if(S.plans[s])ensureWeek(s);
      try{if(budgetSet(nx))fitMonthBudget(nx)}catch(e){console.error(e)}save()},()=>{st.built=true;render();after()},{title:`Preparando *${nm}*`,sub:"Con tu semana normal y lo que has cambiado.",
      msgs:["Mirando quién está cada día…","Cenas con niños sin repetir…","Que nada pase de sus días en la nevera…","Preparando el pedido grande…"]});
  };
  const top=n=>`<div class="mpbar">${[0,1,2].map(i=>`<i class="${i<=n?"on":""}"></i>`).join("")}</div><div class="veb">Paso ${n+1} de 3</div>`;
  const draw=()=>{
    let b="";const sh=shopping(nx),budget=monthBudget(nx);
    if(st.step===0){
      b=`<h2 class="vh mph">Así es <em>${esc(nm)}</em></h2><p class="small muted">Relleno con tu semana normal, los festivos y lo que ya me dijiste. Toca un día solo si es distinto.</p>
        ${mesStats(nx)}${mesCal(nx,"data-mpday")}${comedorPrepCard(nx)}
        <details class="more mpmore"><summary>Más opciones del mes</summary>
          ${rv&&!rv.noBudget?`<p class="small muted" style="margin:6px 0 4px">${esc(mesCap(cur))}: previsto ${eur(rv.spent)} de ${eur(rv.budget)}${rv.ok?" · dentro del presupuesto":" · "+eur(rv.spent-rv.budget)+" más"}.</p>`:""}
          <h3 class="mq">¿Qué tal ${esc(mName(cur))}?</h3><div class="moods">${[["bien","😀","Bien"],["regular","😐","Regular"],["mal","😞","Mal"]].map(([k,e,t])=>`<button class="mood" data-mood="${k}" aria-pressed="${st.mood===k}"><span>${e}</span>${t}</button>`).join("")}</div>
          <h3 class="mq">En ${esc(nm)} quiero <b>más</b>…</h3><div class="chips">${Object.entries(PREF_OPTS).map(([k,t])=>chip("data-more",k,st.more.includes(k),t)).join("")}</div>
          <h3 class="mq">…y <b>menos</b></h3><div class="chips">${Object.entries(PREF_OPTS).map(([k,t])=>chip("data-less",k,st.less.includes(k),t)).join("")}</div>
          ${favIds.length?`<h3 class="mq">¿Qué platos repetimos?</h3><div class="favpick">${favIds.map(id=>{const r=RX[id];return `<button class="fp" data-fav="${id}" aria-pressed="${st.favs.includes(id)}">${dishImg(r,"s")}<span>${esc(r.name)}</span></button>`}).join("")}</div>`:""}
          ${custodyKids().map(k=>`<div class="row" style="margin-top:10px"><span class="small">${esc(personName(k))}: ${daysWith(k,nx).length} días este mes.</span><button class="btn ghost small" data-mchg="${k.id}">Vacaciones o cambio de turno</button></div>`).join("")}
          <details class="more" ${st.away.length?"open":""}><summary>✈️ Varios días fuera de casa${st.away.length?` (${st.away.length})`:""}</summary>
            ${st.away.map((a,i)=>`<div class="fixed"><span>Del ${esc(shortDate(a.from))} al ${esc(shortDate(a.to))}</span><button class="btn ghost small" data-delaway="${i}">Quitar</button></div>`).join("")}
            <div class="row"><input type="date" id="awF" value="${nx}-01" style="flex:1"><input type="date" id="awT" value="${nx}-07" style="flex:1"></div>
            <button class="btn ghost small" id="awAdd" style="margin:8px 0">+ Añadir días fuera</button></details>
          <details class="more" ${st.guests.length?"open":""}><summary>👥 Visitas${st.guests.length?` (${st.guests.length})`:""}</summary>
            ${st.guests.map((g,i)=>`<div class="fixed"><span>${esc(longDate(g.d))} · ${g.meal} · +${g.n}</span><button class="btn ghost small" data-delg="${i}">Quitar</button></div>`).join("")}
            <div class="row"><input type="date" id="gD" value="${nx}-01" style="flex:2"><select id="gM" style="flex:1"><option value="comida">comida</option><option value="cena">cena</option></select><input type="number" id="gN" min="1" max="20" value="2" style="flex:.8" aria-label="Cuántos vienen"></div>
            <button class="btn ghost small" id="gAdd" style="margin:8px 0">+ Añadir visita</button></details>
          <details class="more" ${st.budget?"open":""}><summary>💶 Presupuesto distinto (Navidad, un mes especial…)${st.budget?` (${eur(Number(st.budget))})`:""}</summary>
            <div class="field"><label for="mpB">Presupuesto de ${esc(nm)} (€)</label><input type="number" id="mpB" min="0" step="5" value="${esc(st.budget)}" placeholder="${eur(Number(S.home.budget.month)||0)} (el de siempre)"></div></details>
        </details>`;
    }
    if(st.step===1){
      const mes=sh.lists.mes||{cost:0,fee:0},wk=Object.keys(sh.lists).filter(k=>k!=="mes").map(k=>sh.lists[k].cost+sh.lists[k].fee).filter(x=>x>0),fr=wk.length?wk.reduce((a,c)=>a+c,0)/wk.length:0;
      const has=budgetSet(nx),pct=has&&budget?Math.min(100,Math.round(sh.total/budget*100)):0,over=has&&sh.total>budget+0.5;
      b=`<h2 class="vh mph">Tu menú <em>del mes</em></h2>
        <div class="mscard"><div class="row" style="justify-content:space-between"><b>Sale por unos ${eur(sh.total)}</b>${has?`<span class="pill ${over?"carga":"ligera"}">de ${eur(budget)}</span>`:""}</div>
          ${has?`<div class="bar ${over?"over":""}" style="margin:8px 0 4px"><i style="width:${pct}%"></i></div>`:""}
          <p class="small muted">${buyMes?`Pedido grande ${eur(mes.cost+mes.fee)}${fr?` + fresco unos ${eur(fr)} por semana`:""}.`:`Compra semanal de unos ${eur(fr)}.`}${over?" Me paso: en la semana en detalle puedes ver qué sacrificar.":""}</p></div>
        ${mWeeks().map(s=>{const wkp=S.plans[s],ds=weekDates(s),bases={};
          if(wkp)for(const [id,v] of Object.entries(wkp.slots||{})){if(v.rep||id.slice(0,10)<s||id.slice(0,10)>ds[6])continue;const r=RX[v.recipe],bb=r&&carbBase(r);if(bb)bases[bb]=(bases[bb]||0)+1}
          const vt=Object.entries(bases).map(([k,n])=>`${n} ${k}`).join(" · ")||"sin pasta ni arroz",canRedo=s>weekStartFor(todayISO());
          return `<div class="mscard"><div class="row" style="justify-content:space-between"><h3>${Number(s.slice(8))} ${esc(shortDate(s).split(" ")[1]||"")} – ${esc(shortDate(ds[6]))}</h3><span class="small muted">${esc(vt)}</span></div>
            <div class="mwk">${ds.map(d=>{const x=mesDay(d),v=wkp&&wkp.slots[d+"|cena"],r=v&&RX[v.recipe];
              return `<div class="mwd ${d.slice(0,7)!==nx?"out":""}"><b>${DLET[dow(d)]} ${Number(d.slice(8))}</b><span>${d<from?`<span class="muted">—</span>`:x.vac?`<span class="muted">Vacaciones</span>`:x.cen==="cocinar"?(r?esc(r.name):`<span class="muted">Sin plato</span>`)+(v&&v.rep?` <i class="mtg t">Repite</i>`:""):`<span class="muted">Cena ${x.cen==="fuera"?"fuera":MEALSTATE[x.cen]?MEALSTATE[x.cen].toLowerCase():"fuera"}</span>`}${x.ks.map(k=>` <i class="mtg k">${esc(personName(k))}</i>`).join("")}</span></div>`}).join("")}</div>
            ${canRedo?`<button class="btn ghost small" data-mpredo="${s}" style="margin-top:8px">Rehacer esta semana</button>`:""}</div>`}).join("")}`;
    }
    if(st.step===2){
      const l=sh.lists.mes||{items:[],cost:0,fee:0,covered:[]},grp=[["congelar","❄️ Para congelar en bolsas"],["despensa","🥫 Despensa"],["congelado","🧊 Congelados"]];
      const line=it=>`<div class="mli"><div><b>${esc(P[it.pid].name)}</b><small>${it.packs} × ${esc(qtyTxt(it.pid,P[it.pid].env).replace(/ de .*/,""))}${it.have?` · ya tienes algo`:""}</small></div><span>${eur(it.cost)}</span></div>`;
      // Días de entrega: alrededor del día 1 (desde mañana y sin domingos)
      const opts=[-2,-1,0,1,2,3].map(i=>addDays(nx+"-01",i)).filter(d=>d>todayISO()&&dow(d)!==6).slice(0,3);if(!st.entrega||!opts.includes(st.entrega))st.entrega=opts.find(d=>d>=nx+"-01")||opts[0]||addDays(todayISO(),1);
      b=`<h2 class="vh mph">El pedido <em>grande</em></h2>
        ${buyMes?`<p class="small muted">Lo que aguanta todo el mes. Ya he restado lo que tienes en casa.</p>
        <div class="mscard">${grp.map(([k,t])=>{const its=l.items.filter(it=>P[it.pid].keep===k).sort((a,c)=>c.cost-a.cost);return its.length?`<h3 class="msec">${t}</h3>${its.map(line).join("")}`:""}).join("")||`<p class="small muted">No hace falta nada del pedido grande este mes.</p>`}
          ${(()=>{const rest=l.items.filter(it=>!grp.some(([k])=>P[it.pid].keep===k));return rest.length?`<h3 class="msec">Otros</h3>${rest.map(line).join("")}`:""})()}
          ${l.covered&&l.covered.length?`<h3 class="msec">No lo compro, ya lo tienes</h3><p class="small muted">${esc(l.covered.map(c=>qtyTxt(c.pid,c.q)).join(" · "))}</p>`:""}</div>
        <div class="mscard"><b>¿Qué día te lo traen?</b><div class="chips" style="margin-top:8px">${opts.map(d=>chip("data-mpdel",d,st.entrega===d,`${DSHORT[dow(d)]} ${shortDate(d)}`)).join("")}</div></div>`
        :`<p class="small muted">Compras cada semana: cada lunes tienes la lista de esa semana en «Compra». Si quieres un pedido grande al mes, cámbialo en «Tu semana normal».</p>`}`;
    }
    const total=(sh.lists.mes||{cost:0,fee:0});
    showDialog(`<div class="mod mprep2">${closeBtn}${top(st.step)}${b}
      <div class="actions sticky mpnav">${st.step>0?`<button class="btn ghost" id="mpBack">Atrás</button>`:""}<button class="btn wide" id="mpNext">${st.step<2?"Siguiente":buyMes?`Hacer el pedido · ${eur(total.cost+total.fee)}`:"Listo"}</button></div></div>`,true);
    const q=s=>dlg.querySelectorAll(s),keepY=()=>{const y=dlg.scrollTop;draw();dlg.scrollTop=y};
    const tog=(arr,k)=>arr.includes(k)?arr.splice(arr.indexOf(k),1):arr.push(k);
    q("[data-mpday]").forEach(b=>b.onclick=()=>{const y=dlg.scrollTop;openMesDay(b.dataset.mpday,()=>{draw();dlg.scrollTop=y})});
    q("[data-mpcm]").forEach(b=>b.onclick=()=>{const y=dlg.scrollTop;openComedor(b.dataset.mpcm,nx,()=>{draw();dlg.scrollTop=y})});
    q("[data-mood]").forEach(b=>b.onclick=()=>{st.mood=b.dataset.mood;keepY()});
    q("[data-more]").forEach(b=>b.onclick=()=>{tog(st.more,b.dataset.more);if(st.less.includes(b.dataset.more))tog(st.less,b.dataset.more);keepY()});
    q("[data-less]").forEach(b=>b.onclick=()=>{tog(st.less,b.dataset.less);if(st.more.includes(b.dataset.less))tog(st.more,b.dataset.less);keepY()});
    q("[data-fav]").forEach(b=>b.onclick=()=>{tog(st.favs,b.dataset.fav);keepY()});
    dlg.querySelector("#awAdd")?.addEventListener("click",()=>{const f=dlg.querySelector("#awF").value,t=dlg.querySelector("#awT").value;if(!f||!t||t<f){toast("Revisa las fechas");return}st.away.push({from:f,to:t});keepY()});
    q("[data-delaway]").forEach(b=>b.onclick=()=>{st.away.splice(Number(b.dataset.delaway),1);keepY()});
    dlg.querySelector("#gAdd")?.addEventListener("click",()=>{const d=dlg.querySelector("#gD").value,n=Number(dlg.querySelector("#gN").value);if(!d||!(n>0)){toast("Pon el día y cuántos vienen");return}st.guests.push({d,meal:dlg.querySelector("#gM").value,n});keepY()});
    q("[data-delg]").forEach(b=>b.onclick=()=>{st.guests.splice(Number(b.dataset.delg),1);keepY()});
    dlg.querySelector("#mpB")?.addEventListener("input",e=>{st.budget=e.target.value});
    q("[data-mchg]").forEach(b=>b.onclick=()=>{const y=dlg.scrollTop;openChange(b.dataset.mchg);dlg.addEventListener("close",()=>{draw();dlg.scrollTop=y},{once:true})});
    q("[data-mpredo]").forEach(b=>b.onclick=()=>{genWeekFromScratch(b.dataset.mpredo);save();keepY();toast("Semana rehecha")});
    q("[data-mpdel]").forEach(b=>b.onclick=()=>{st.entrega=b.dataset.mpdel;keepY()});
    dlg.querySelector("#mpBack")?.addEventListener("click",()=>{st.step--;draw();dlg.scrollTop=0});
    dlg.querySelector("#mpNext").onclick=()=>{
      if(st.step===0){st.step=1;build(()=>{draw();dlg.scrollTop=0});return}
      if(st.step===1){st.step=2;draw();dlg.scrollTop=0;return}
      savePrefs(todayISO());
      if(buyMes){S.pedido=S.pedido||{};S.pedido[nx]={...(S.pedido[nx]||{}),entrega:st.entrega,estado:"pedido",at:todayISO()}}
      save();dlg.close();month=nx;tab="compra";listSel="mes";render();scrollTo(0,0);
      toast(buyMes?`Pedido apuntado: llega el ${longDate(st.entrega)}`:`${mesCap(nx)}, preparado`);
    };
  };
  draw();
}

function openShopReminder(r){
  showDialog(`<div class="mod">${closeBtn}<div class="veb">${r.key==="mes"?"Compra del mes":"Compra de la semana"}</div><h2 class="vh" style="font-size:1.8rem">${r.online?"Haz el <em>pedido</em>":"Toca <em>comprar</em>"}</h2>
    <p>${esc(r.body)}.</p>
    <div class="actions"><button class="btn wide" id="srList">Ver la lista</button></div>
    <div class="actions"><button class="btn ghost" id="srDone">✓ Ya la he hecho</button><button class="btn ghost" id="srLater">⏰ Mañana</button></div></div>`);
  dlg.querySelector("#srList").onclick=()=>{dlg.close();month=r.m;tab="compra";listSel=r.key;render();scrollTo(0,0)};
  dlg.querySelector("#srDone").onclick=()=>{markShopDone(r.m,r.key);render();askTicket(r.m,r.key)};
  dlg.querySelector("#srLater").onclick=()=>{S.shopSnooze=S.shopSnooze||{};S.shopSnooze[shopKey(r.m,r.key)]=addDays(todayISO(),1);save();dlg.close();render();toast("Te lo recuerdo mañana")};
}
// Ir a la pestaña Semana: en el día que se diga (si es una fecha) o en hoy
function goWeek(d){
  tab="semana";
  if(/^\d{4}-\d{2}-\d{2}$/.test(d||"")){weekSel=weekStartFor(d);menuMonth=monthOfWeek(weekSel);daySel=d}
  else{weekSel=menuMonth=daySel=null}
}
// Acciones que llegan desde una notificación ("Ya está" o tocarla)
function notifAction(tipo,tag){
  if(tag&&tag.startsWith("rate|")){goWeek();render();openRateDialog(true);return}
  // ¿Entrenaste? Sí / No desde la notificación (si ya estaba contestado, no se cambia)
  if(tag&&tag.startsWith("sport|")){const [,d,i]=tag.split("|");goWeek(d);
    if((tipo==="si"||tipo==="no")&&!((((S.sport||{})[d]||{}).res||{})[i]))withRecalc(()=>setSport(d,Number(i),tipo));else render();return}
  // Reparte y congela: «Ya está» marca todas las bolsas que faltaban
  if(tag&&tag.startsWith("frz|")){const [,m,key]=tag.split("|");
    if(tipo==="hecho"){S.bags=S.bags||{};for(const b of bagsPending(shopping(m),key))S.bags[b.id]=todayISO();save();render();toast("Bolsas apuntadas como congeladas")}
    else {month=m;tab="compra";listSel=key;render();scrollTo(0,0)}return}
  if(tag&&(tag.startsWith("thaw|")||tag.startsWith("thawt|"))){goWeek(tag.split("|")[1]);
    if(tipo==="hecho"){S.thawChecked=S.thawChecked||{};S.thawChecked[tag.slice(tag.indexOf("|")+1)]=true;save();toast("Apuntado: descongelado")}render();return}
  if(!tag)return;
  const [k,a,b]=tag.split("|");
  if(k==="shop"){
    if(tipo==="hecho"){markShopDone(a,b);render();toast("Compra marcada como hecha")}
    else {month=a;tab="compra";listSel=b;render();scrollTo(0,0)}return}
  // El resto: cada aviso abre su pantalla (en iPhone, sin botones, es la única forma de llegar)
  if(tipo!=="abrir")return;
  try{
    if(k==="tk"){tab="compra";month=a;render();askTicket(a,b);return}
    if(k==="plan"){goWeek(a);render();openWeekPlanner(/^\d{4}-\d{2}-\d{2}$/.test(a||"")&&S.plans[a]?a:addDays(weekStartFor(todayISO()),weekDone(weekStartFor(todayISO()))?7:0));return}
    if(k==="mprep"){tab="menu";render();if(a)openMonthPrep(a);return}
    if(k==="sess"){goWeek(a);render();openSession(a||todayISO());return}
    if(k==="cook"){const sid=tag.slice(5),wk=S.plans[weekStartFor(a)],v=wk&&wk.slots[sid];goWeek(a);render();if(v&&RX[v.recipe])openRecipe(v.recipe,sid);return}
    if(k==="freezer"){tab="congelador";render();scrollTo(0,0);return}
    if(k==="day"||k==="eat"||k==="pack"){goWeek(a);render();scrollTo(0,0);return}
  }catch(e){console.error(e)}
}

// Presupuesto que no se alcanza: lo más ajustado posible, por qué y qué hacer
function budgetCard(){
  const b=(S.budgetInfo||{})[month];if(!b||!budgetSet())return "";
  const now=Math.round(shopping(month).total);if(now<=b.budget+1)return "";
  const ppl=S.people.length,kidsN=kids().length;
  // Si cada semana cabe y solo se pasa por la despensa (paquetes enteros que sobran), se dice así, sin alarmar
  const weeksOk=activeWeeks(month).every(s=>!S.plans[s]||weekCost(s)<=weekFoodTarget(s,true)+0.5);
  if(weeksOk&&b.leftover>=now-b.budget-1)return `<div class="okbox bcard"><b>${ico("coin-euro")} El menú cabe en tus ${eur(b.budget)}</b>
    <p class="small" style="margin:6px 0 0">Este mes la compra sale por ${eur(now)} porque unos ${eur(b.leftover)} son despensa en paquetes enteros (arroz, aceite, legumbres…) que te sobrará para el mes siguiente.</p></div>`;
  return `<div class="warnbox bcard"><b>${ico("coin-euro")} Con ${eur(b.budget)} este mes no llego</b>
    <p class="small" style="margin:6px 0">He buscado lo más barato que encaja con vuestra casa${(S.home.repeat||"no")==="semana"?", repitiendo platos en la semana":""}: sale por unos <b>${eur(now)}</b> (${eur(now-b.budget)} más).</p>
    <p class="small" style="margin:0 0 4px"><b>Por qué:</b></p><ul class="small" style="margin:0 0 6px 18px;padding:0">
      ${b.leftover>=3?`<li><b>Unos ${eur(b.leftover)} son despensa que te sobrará</b> para el mes siguiente: arroz, aceite, legumbres… se compran en paquetes enteros.</li>`:""}
      <li>${b.meals} comidas a la semana para ${ppl} ${ppl===1?"persona":"personas"}${kidsN?` (${kidsN} ${kidsN===1?"niño":"niños"})`:""}, a unos ${eur(b.perRac)} la ración de media, que ya es de lo más barato posible con vuestra dieta y gustos.</li>
      ${b.basics?`<li>Básicos (aceite, sal, especias): ${eur(b.basics)}.</li>`:""}${b.fees?`<li>Envíos: ${eur(b.fees)}.</li>`:""}${b.extras?`<li>Platos fijos sin receta: ${eur(b.extras)}.</li>`:""}${b.recur?`<li>Lo que compras siempre fuera del menú: ${eur(b.recur)}.</li>`:""}</ul>
    <p class="small" style="margin:0 0 8px">Para bajar más: comer fuera o no cocinar algunas comidas, raciones más ajustadas, menos carne y pescado, o repetir platos.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small" id="bSacr">¿Qué sacrificamos?</button><button class="btn ghost small" id="bRaise">Poner ${eur(Math.ceil(now/10)*10)} de presupuesto</button></div></div>`;
}
// Platos quitados por alergias o dieta: se dice cuáles y por qué, hasta que se lee
function safetyCard(){
  return homeCard()+safetyCard_();
}
// Platos de días ya comprados que hubo que cambiar sin tenerlo todo en casa: lo que falta se ha añadido a la próxima compra
function homeCard(){
  if(!homeNotes.length)return "";
  return `<div class="warnbox" id="homeBox"><b>${ico("alert-triangle")} He cambiado ${homeNotes.length===1?"un plato":homeNotes.length+" platos"} de días ya comprados</b>
    <ul style="margin:6px 0 4px 18px;padding:0">${homeNotes.map(n=>`<li>${esc(n.name)} · ${esc(DAYS[dow(n.d)].toLowerCase())} ${esc(shortDate(n.d))}, ${esc(n.meal)} · falta ${esc(n.miss.join(", "))}</li>`).join("")}</ul>
    <small>Lo que falta está en tu próxima compra.</small> <button class="btn ghost small" id="homeOk">Entendido</button></div>`;
}
function safetyCard_(){
  if(!safetyNotes.length)return "";
  return `<div class="warnbox" id="safetyBox"><b>${ico("alert-triangle")} He cambiado ${safetyNotes.length===1?"un plato":safetyNotes.length+" platos"} por alergias o dieta</b>
    <ul style="margin:6px 0 4px 18px;padding:0">${safetyNotes.slice(0,8).map(n=>`<li>${esc(n.name)} · ${esc(DAYS[dow(n.d)].toLowerCase())} ${esc(shortDate(n.d))}, ${esc(MEAL_ART[n.meal]?MEAL_ART[n.meal].split(" ")[1]:n.meal)} · ${esc(n.who.join("; "))}</li>`).join("")}${safetyNotes.length>8?`<li>y ${safetyNotes.length-8} más</li>`:""}</ul>
    <small>Los he cambiado por otros que sí encajan y la lista de la compra está al día.</small> <button class="btn ghost small" id="safetyOk">Entendido</button></div>`;
}
// Fila compacta con las comidas pequeñas del día
function smallLine(d){
  const sm=smallOf(d),ks=Object.keys(SMALL).filter(m=>sm[m]&&RX[sm[m].recipe]);if(!ks.length)return "";
  return `<div class="smallrow">${ks.map(m=>{const r=RX[sm[m].recipe],ll=smallEaters(d,m).some(p=>smallState(p,m,d)==="llevar");
    return `<div class="smi"><button class="smimg" data-open="${r.id}" aria-label="${esc(r.name)}">${dishImg(r,"s")}</button><span><small>${SMALL[m][0]} ${SMALL[m][1]}${ll?" · 🎒":""}</small><button class="name smn" data-open="${r.id}">${esc(r.name)}</button></span><button class="smre" data-smre="${d}|${m}" aria-label="Cambiar ${SMALL[m][1].toLowerCase()}">↻</button></div>`}).join("")}</div>`;
}

/* ---------- Menú imprimible ---------- */
function printMenu(m){
  const weeks=weeksInMonth(m).filter(s=>S.plans[s]);const sh=shopping(m);
  const cell=(d,meal)=>{const x=dishOfMeal(d,meal),dv=(S.plans[weekStartFor(d)]||{slots:{}}).slots[d+"|"+meal];if(dv&&dv.despensa)return esc(despSlotTxt(dv));return x.recipe?esc(x.recipe.name):x.state==="fuera"?"<i>Fuera</i>":x.state==="libre"?"<i>Libre</i>":"–"};
  let h=`<div class="pr-head"><b>Táper</b><span>Menú de ${esc(monthName(m))}</span></div>`;
  for(const s of weeks){h+=`<h2>Semana del ${esc(shortDate(s))} al ${esc(shortDate(addDays(s,6)))}</h2><table class="pr-t"><tr><th></th><th>Desayuno</th><th>Comida</th><th>Merienda</th><th>Cena</th></tr>`;
    for(const d of weekDates(s)){const sm=smallOf(d);h+=`<tr><td><b>${esc(DSHORT[dow(d)])}</b> ${Number(d.slice(8))}</td><td>${sm.desayuno&&RX[sm.desayuno.recipe]?esc(RX[sm.desayuno.recipe].name):"–"}</td><td>${cell(d,"comida")}</td><td>${sm.merienda&&RX[sm.merienda.recipe]?esc(RX[sm.merienda.recipe].name):"–"}</td><td>${cell(d,"cena")}</td></tr>`}
    h+=`</table>`}
  h+=`<h2>Lista de la compra</h2><div class="pr-cols">`;
  for(const l of Object.values(sh.lists)){if(!l.items.length)continue;
    h+=`<div><h3>${l.key==="mes"?"Compra del mes":"Semana del "+esc(shortDate(sh.weeks[Number(l.key)]))}</h3><ul>${l.items.map(it=>`<li>☐ ${it.packs} × ${esc(P[it.pid].name)}</li>`).join("")}</ul></div>`}
  h+=`</div>`;
  let area=document.getElementById("printArea");if(!area){area=document.createElement("div");area.id="printArea";document.body.appendChild(area)}
  area.innerHTML=h;document.body.classList.add("printing");setTimeout(()=>{window.print();setTimeout(()=>document.body.classList.remove("printing"),500)},100);
}

/* ---------- Piezas de diseño comunes ---------- */
// Cabecera de cada pantalla: etiqueta pequeña + título grande con *acento* en cursiva
const viewHead=(eyebrow,title,side)=>`<div class="vhead"><div><div class="veb">${esc(eyebrow)}</div><h1 class="vh">${esc(title).replace(/\*(.+?)\*/g,"<em>$1</em>")}</h1></div>${side||""}</div>`;
const dishPhoto=r=>MYPHOTOS[r.id]||(DISHPHOTOS[r.id]&&DISHPHOTOS[r.id].archivo)||null;
// El próximo plato que toca cocinar o comer (hoy, mañana…)
function nextMeal(){
  const now=new Date(),h=now.getHours()+now.getMinutes()/60;
  const lead=S.home.start&&S.home.start>todayISO()?daysBetween(todayISO(),S.home.start):0;
  for(let i=0;i<lead+8;i++){const d=addDays(todayISO(),i),wk=S.plans[weekStartFor(d)];if(!wk)continue;
    for(const meal of ["comida","cena"]){
      if(i===0&&meal==="comida"&&h>=16)continue;
      if(i===0&&meal==="cena"&&h>=22)continue;
      if(["fuera","libre"].includes(mealState(d,meal)))continue;
      const sl=slotFor(d,meal),v=sl&&wk.slots[sl.id],r=v&&RX[v.recipe];if(r)return {d,meal,sl,r,i}}}
  return null;
}
// La tarjeta del próximo plato (todayCard) vive en hoy.js
// Tira de días de la semana actual: toca uno para ir a él
function dayStrip(st){
  if(!st){const n=nextMeal();st=weekStartFor(n?n.d:todayISO())}const ds=weekDates(st);if(!S.plans[st])return "";
  return `<div class="dstrip">${ds.map(d=>{const has=["comida","cena"].some(m=>!["fuera","libre"].includes(mealState(d,m)));
    return `<button class="dsd ${d===daySel?"on":""} ${d===todayISO()?"today":""} ${d<todayISO()||(S.home.start&&d<S.home.start)?"past":""}" data-goday="${d}" aria-pressed="${d===daySel}"><small>${DSHORT[dow(d)]}</small><b>${Number(d.slice(8))}</b><i class="${has?"y":""}"></i></button>`}).join("")}</div>`;
}
const SEC_ICO=[["frut","🥦"],["verdur","🥦"],["carne","🥩"],["pollo","🍗"],["pescad","🐟"],["marisc","🦐"],["huevo","🥚"],["leche","🥛"],["lácte","🥛"],["yogur","🥛"],["queso","🧀"],["charcut","🧀"],["congel","🧊"],["arroz","🍚"],["pasta","🍝"],["legumbre","🫘"],["conserv","🥫"],["caldo","🥫"],["aceite","🫒"],["especia","🧂"],["salsa","🫙"],["pan","🥖"],["cereal","🥣"],["fruto","🥜"]];
const secIco=s=>{const l=String(s).toLowerCase();const m=SEC_ICO.find(([k])=>l.includes(k));return m?m[1]:"🛒"};

// Semanas que se pueden ver: desde dos atrás (o el inicio del plan) hasta la última con menú
let weekSel=null, menuMonth=null;
function menuWeeks(){
  const cur=weekStartFor(todayISO()), first=S.home.start&&S.home.start>todayISO()?weekStartFor(S.home.start):addDays(cur,-14);
  const last=Object.keys(S.plans).sort().pop()||cur, out=[];
  for(let s=first;s<=last&&out.length<16;s=addDays(s,7))if(!(S.home.start&&addDays(s,6)<S.home.start))out.push(s);
  return out.length?out:[cur];
}
const firstDay=()=>S.home.start&&S.home.start>todayISO()?S.home.start:todayISO();
function defaultWeek(ws){const cur=weekStartFor(firstDay());return ws.includes(cur)?cur:ws.find(s=>s>=cur)||ws[0]}
// Día que se ve en el Menú: hoy (o el primero del plan) si cae en la semana; si no, el primero de la semana
let daySel=null;
function defaultDay(st){const ds=weekDates(st),f=firstDay();return ds.includes(f)?f:ds.find(d=>d>=f)||ds[0]}
function weekPicker(ws,sel){
  const cur=weekStartFor(todayISO());
  return `<div class="wpick" role="tablist" aria-label="Semanas">${ws.map(s=>{const wk=S.plans[s];
    return `<button role="tab" class="wp ${s===sel?"on":""} ${addDays(s,6)<todayISO()?"past":""}" data-wsel="${s}" aria-selected="${s===sel}">
      <small>${s===cur?"Esta semana":s===addDays(cur,7)?"La que viene":esc(monthName(s.slice(0,7)).split(" ")[0])}</small><b>${Number(s.slice(8))}–${esc(shortDate(addDays(s,6)))}</b>
      <i>${wk&&wk.confirmed?"✓ Planificada":wk?"Previsión":"Sin menú"}</i></button>`}).join("")}</div>`;
}
// Elige la semana del Menú (y su mes) antes de pintar la cabecera
function syncMenuWeek(){
  const ws=menuWeeks();if(!weekSel||!ws.includes(weekSel))weekSel=defaultWeek(ws);
  // Si el mes se ha cambiado desde fuera (flechas, preparar el mes…), se va a su primera semana
  if(menuMonth&&month!==menuMonth){const w=ws.find(s=>monthOfWeek(s)===month)||ws.find(s=>addDays(s,6).slice(0,7)===month);if(w)weekSel=w}
  month=monthOfWeek(weekSel);menuMonth=month;
  if(!daySel||!weekDates(weekSel).includes(daySel))daySel=defaultDay(weekSel);
  return ws;
}
function renderMenu(){
  const ws=syncMenuWeek();
  const weeks=[weekSel];
  let h=`<section class="view">`+viewHead(monthName(month),"Qué *comemos*",`${servidorOn()?`<button class="btn ghost small" id="shareMenu" title="Compartir el menú con alguien de casa" aria-label="Compartir el menú">${ico("users")}</button>`:""}<button class="btn ghost small" id="printMenu" title="Menú imprimible" aria-label="Menú imprimible">${ico("printer")}</button>`)+followChips()+safetyCard()+budgetCard()+afinarCard()+monthPrepCard()+weekPicker(ws,weekSel)+dayStrip(weekSel)+useUpCard()+`<div class="row" style="justify-content:flex-end;margin:4px 0 -4px"><button class="btn ghost small" id="startDay">📅 ${S.home.start&&S.home.start>todayISO()?"Cambiar el día de inicio":"Empezar el plan otro día"}</button></div>`+installCard()+reviewCard()+surveyCard()+thawCard()+sportCard()+rateCard();
  for(const start of weeks){
    const wk=S.plans[start], dates=weekDates(start);
    h+=`<div class="week"><div class="weekhead"><h2>${shortDate(start)} – ${shortDate(dates[6])}</h2>${wk&&wk.confirmed?`<span class="badge ok">Planificada</span>`:wk?`<span class="badge">Previsión</span>`:""}</div>`;
    if(!wk||!Object.keys(wk.slots||{}).length){h+=`<div class="empty"><p>Aún no hay menú para esta semana.</p><button class="btn" data-plan="${start}">Planificar la semana</button></div></div>`;continue}
    const {changed}=ensureWeek(start);if(changed)save();
    h+=`<div class="weekacts"><button class="btn small" data-plan="${start}">${wk.confirmed?"Revisar la semana":"Planificar la semana"}</button><button class="btn ghost small" data-regen="${start}">Rehacer platos</button></div>`;
    {const cost=weekCost(start),target=weekFoodTarget(start,true);
      h+=cost>target+0.5?`<div class="warnbox">💶 La comida de esta semana sale por unos <b>${eur(cost)}</b> y tu presupuesto deja <b>${eur(target)}</b>. He elegido lo más barato que encaja con vuestros gustos y entrenos, pero no llego. <button class="btn small" data-sacr="${start}">¿Qué sacrificamos?</button></div>`
        :`<div class="small muted" style="margin-bottom:6px">💶 Comida de la semana: ${eur(cost)}${isFinite(target)?` de ${eur(target)} disponibles`:""}</div>`}
    // Variedad: si hay más pasta o arroz de lo normal, se dice por qué (el presupuesto o que no hay más platos que encajen)
    {const vn=varietyNote(start);if(vn)h+=`<div class="warnbox">🍝 Esta semana hay ${esc(vn)}. ${wk.budget&&wk.budget.relaxed?"Es lo más barato que encaja: con tu presupuesto no llego a más variedad.":"No he encontrado otros platos que encajen con lo que coméis."} <button class="btn ghost small" data-regen="${start}">Rehacer platos</button></div>`}
    for(const g of tupperGaps(start))h+=`<div class="warnbox">El ${DAYS[dow(g)].toLowerCase()} ${shortDate(g)} no tienes táper: ${S.home.start&&addDays(g,-1)<S.home.start?"el plan empieza ese día y no hay cena la víspera":"la cena de la víspera no se cocina"}. <button class="btn ghost small" data-day="${g}">Arreglarlo</button></div>`;
    if(S.home.cookMode==="lote"){const cds=[...new Set(buildSlots(start).filter(s=>wk.slots[s.id]).map(s=>cookDayFor(s.date)))].sort();
      for(const cd of cds){const n=buildSlots(start).filter(s=>cookDayFor(s.date)===cd&&wk.slots[s.id]&&RX[wk.slots[s.id].recipe]).length;
        h+=`<div class="session"><b>Sesión de cocina: ${esc(longDate(cd))}</b><div class="small muted">${n} platos</div><button class="btn ghost small" data-session="${cd}">Ver la sesión</button></div>`}}
    for(const d of dates.filter(x=>x===daySel)){
      const ks=peopleAt(d).filter(p=>p.id!=="yo"), hol=isHoliday(d), a=me(), pt=a?dayProtein(a,d):null;
      const sess=sessionsOn(d);
      const empty=["comida","cena"].every(m=>["fuera","libre"].includes(mealState(d,m)));
      h+=`<div class="slot ${empty?"extra":""} ${d===todayISO()?"today":""}" id="d-${d}"><div class="day"><small>${DSHORT[dow(d)]}</small><b>${Number(d.slice(8))}</b><small>${esc(shortDate(d).split(" ")[1]||"")}</small></div><div>
        <div class="tags">${hol?`<span class="pill carga">${esc(holidayName(d))}</span>`:""}${ks.map(k=>{const c=peopleAt(d,"comida").includes(k),n=peopleAt(d,"cena").includes(k);return `<span class="pill kid">${esc(personName(k))}${c&&!n?" · solo comida":!c&&n?" · solo cena":""}</span>`}).join("")}${sess.map(s=>`<span class="pill ligera">${esc(SPORTS[s.type])} ${esc(sessTime(s))}</span>`).join("")}</div>
        ${smallLine(d)}${mealLine(d,"comida",wk)}${mealLine(d,"cena",wk)}
        ${dayCounter(d,pt)}
        <div class="ops"><button class="btn ghost small" data-day="${d}">Cambiar este día</button></div></div></div>`;
    }
    h+=`</div>`;
  }
  main.innerHTML=h+`</section>`;
  main.querySelectorAll("[data-plan]").forEach(b=>b.onclick=()=>openWeekPlanner(b.dataset.plan));
  document.getElementById("printMenu")?.addEventListener("click",()=>printMenu(month));
  main.querySelectorAll("[data-wsel]").forEach(b=>b.onclick=()=>{weekSel=b.dataset.wsel;daySel=defaultDay(weekSel);render()});
  {const on=main.querySelector(".wp.on");if(on)on.scrollIntoView({inline:"center",block:"nearest"})}
  main.querySelectorAll("[data-mprep]").forEach(b=>b.onclick=()=>openMonthPrep(b.dataset.mprep));
  main.querySelectorAll("[data-smre]").forEach(b=>b.onclick=()=>{const [d,m]=b.dataset.smre.split("|");rerollSmall(d,m);save();render();toast("Cambiado")});
  main.querySelectorAll("[data-goday]").forEach(b=>b.onclick=()=>{daySel=b.dataset.goday;const y=scrollY;render();scrollTo(0,y)});
  main.querySelectorAll("[data-cooknow]").forEach(b=>b.onclick=()=>{const i=b.dataset.cooknow.indexOf("|"),rid=b.dataset.cooknow.slice(0,i),sid=b.dataset.cooknow.slice(i+1),r=RX[rid],sl=slotFor(sid.slice(0,10),sid.slice(11));openCook(r,variantFor(r)||r.vars[0],sl?cookPortions(sl):2,sid)});
  main.querySelectorAll("[data-regen]").forEach(b=>b.onclick=()=>{if(confirm("¿Rehacer los platos de esta semana? Se mantienen los que elegiste a mano y lo que ya habéis comido o cocinado.")){genWeekFromScratch(b.dataset.regen);save();render();toast("Platos rehechos")}});
  main.querySelectorAll("[data-swap]").forEach(b=>b.onclick=()=>openSwap(b.dataset.swap));
  main.querySelectorAll("[data-dpslot]").forEach(b=>b.onclick=()=>openDespensaPick(b.dataset.dpslot));
  main.querySelectorAll("[data-sacr]").forEach(b=>b.onclick=()=>openSacrifice(b.dataset.sacr));
  bindReview(main);bindSurvey();bindThaw();bindInstall();
  document.getElementById("useUp")?.addEventListener("click",openUseUp);
  document.getElementById("startDay")?.addEventListener("click",openStartDay);
  main.querySelectorAll("[data-day]").forEach(b=>b.onclick=()=>openDay(b.dataset.day));
  main.querySelectorAll("[data-session]").forEach(b=>b.onclick=()=>openSession(b.dataset.session));
  bindRate(main,render);
  document.getElementById("bSacr")?.addEventListener("click",()=>{const ws=weeksInMonth(month).filter(s=>S.plans[s]&&addDays(s,6)>=todayISO());const w=ws.find(s=>weekCost(s)>weekFoodTarget(s,true)+0.5)||ws[0];if(w)openSacrifice(w)});
  document.getElementById("bRaise")?.addEventListener("click",()=>{const v=Math.ceil(shopping(month).total/10)*10;S.home.budget.month=v;S.home.budget.week=null;S.home.budgetConfirmed=true;S.home.tscale={};save();redoScreen(()=>toast("Presupuesto: "+eur(v)+" al mes"))});
  bindAfinar(main);
  document.getElementById("safetyOk")?.addEventListener("click",()=>{safetyNotes=[];render()});
  document.getElementById("homeOk")?.addEventListener("click",()=>{homeNotes=[];render()});
  document.getElementById("shareMenu")?.addEventListener("click",openShareMenu);
  main.querySelectorAll("[data-follow]").forEach(b=>b.onclick=()=>openFollowed(b.dataset.follow));
  main.querySelectorAll("[data-sp]").forEach(b=>b.onclick=()=>{const [d,i,st,type]=b.dataset.sp.split("|");withRecalc(()=>setSport(d,Number(i),st,type))});
  main.querySelectorAll("[data-spother]").forEach(b=>b.onclick=()=>document.getElementById("spOther").classList.toggle("hidden"));
  bindOpen();
}

/* ---------- Resumen del mes ---------- */
function reviewHTML(rv,compact){
  const mn=monthName(rv.m),past=rv.m<todayISO().slice(0,7);
  let h=`<h3>Resumen de ${esc(mn)}</h3>
    <p>${rv.noBudget?`${past?"El mes salió":"El mes sale"} por unos <b>${eur(rv.spent)}</b>. No tienes presupuesto puesto.`:rv.ok?`✅ Dentro del presupuesto: ${eur(rv.spent)} de ${eur(rv.budget)}.`:`⚠️ ${past?"Te pasaste":"Vas por encima"}: ${eur(rv.spent)} de ${eur(rv.budget)} (${eur(rv.spent-rv.budget)} más).`}
    <span class="small muted">${rv.realComplete?"Con lo que apuntaste que pagaste.":rv.real?"Faltan tickets por apuntar: uso lo previsto.":"Con lo previsto (no apuntaste lo pagado)."}</span></p>`;
  // Lo que se come y lo que queda en el armario no es lo mismo: el paquete de arroz se paga entero este mes y dura varios
  if(rv.stock>5&&rv.eaten>0)h+=`<p class="small"><b>${eur(rv.eaten)}</b> es lo que se come este mes y unos <b>${eur(rv.stock)}</b> son paquetes enteros que te sobran para los siguientes (arroz, aceite, congelados…).</p>`;
  if(!rv.ok&&rv.reasons.length)h+=`<p class="small"><b>Por qué:</b></p><ul class="small">${rv.reasons.map(r=>`<li>${esc(r.txt)}</li>`).join("")}</ul>`;
  h+=`<p class="small">${rv.protDays?`💪 Proteína: llegaste ${rv.protOk} de ${rv.protDays} días. `:""}${rv.planned?`🏃 Entrenos: ${rv.done} de ${rv.planned}. `:""}${rv.out+rv.other+rv.notCooked?`🍽️ ${rv.out} comidas fuera, ${rv.other} cambiadas por otra cosa y ${rv.notCooked} sin cocinar.`:""}</p>`;
  if(!rv.ok){
    const fixes=rv.reasons.filter(r=>r.fix);
    h+=`<p class="small"><b>Para el mes que viene:</b> un presupuesto realista sería <b>${eur(rv.proposal)}</b>${fixes.length?`, o mantener ${eur(rv.budget)} aplicando: ${fixes.map(f=>f.fixTxt.toLowerCase()).join(" y ")}`:""}.</p>
      <div class="actions"><button class="btn small" data-rvset="${rv.proposal}">Usar ${eur(rv.proposal)}</button>${fixes.length?`<button class="btn ghost small" data-rvfix="${rv.m}">Mantener y aplicar medidas</button>`:""}${compact?`<button class="btn ghost small" data-rvok="${rv.m}">Entendido</button>`:""}</div>`;
  }else if(compact)h+=`<div class="actions"><button class="btn ghost small" data-rvok="${rv.m}">Entendido</button></div>`;
  return h;
}
function bindReview(root){
  root.querySelectorAll("[data-rvset]").forEach(b=>b.onclick=()=>{S.home.budget.month=Number(b.dataset.rvset);S.home.budget.week=null;S.home.tscale={};S.reviewed=S.reviewed||{};S.reviewed[prevMonth()]=true;save();render();toast("Presupuesto: "+eur(S.home.budget.month)+" al mes")});
  root.querySelectorAll("[data-rvfix]").forEach(b=>b.onclick=()=>{const rv=monthReview(b.dataset.rvfix);
    for(const r of rv.reasons){if(!r.fix)continue;if(r.fix.weekMode)S.home.shop.weekMode=r.fix.weekMode;if(r.fix.sacrifice){S.home.sacrifice=S.home.sacrifice||{};S.home.sacrifice[r.fix.sacrifice]=true}}
    S.reviewed=S.reviewed||{};S.reviewed[b.dataset.rvfix]=true;S.home.tscale={};
    for(const s of Object.keys(S.plans))if(s>=weekStartFor(todayISO())&&!S.plans[s].confirmed)genWeekFromScratch(s);save();render();toast("Medidas aplicadas al menú")});
  root.querySelectorAll("[data-rvok]").forEach(b=>b.onclick=()=>{S.reviewed=S.reviewed||{};S.reviewed[b.dataset.rvok]=true;save();render()});
}
const prevMonth=()=>{const d=new Date();return iso(new Date(d.getFullYear(),d.getMonth()-1,1)).slice(0,7)};
// Los primeros 10 días del mes sale el resumen del anterior (si había menús)
function reviewCard(){
  const pm=prevMonth();if((S.reviewed||{})[pm]||new Date().getDate()>10)return "";
  if(!weeksInMonth(pm).some(s=>S.plans[s]))return "";
  return `<div class="rate" id="rvCard">${reviewHTML(monthReview(pm),true)}</div>`;
}

/* ---------- Ventanas ---------- */
// No se llega al presupuesto: elige qué sacrificar o sube el presupuesto a lo que realmente cuesta
// Cuánto se ahorraría esta semana repitiendo (se prueba sin guardar)
function repeatSaving(start,mode){
  // Media de varios menús con y sin repetir (el reparto tiene algo de azar)
  const keep=JSON.stringify(S.plans[start]),old=S.home.repeat;const avg=m=>{S.home.repeat=m;let t=0;for(let i=0;i<4;i++){try{genWeekFromScratch(start)}catch(e){}t+=weekCost(start)}return t/4};
  const base=avg("no"),con=avg(mode);
  S.plans[start]=JSON.parse(keep);S.home.repeat=old;return Math.max(0,Math.round((base-con)*10)/10);
}
function openSacrifice(start){
  const sc=S.home.sacrifice=S.home.sacrifice||{};
  const cost=weekCost(start),target=weekFoodTarget(start,true),m=monthOfWeek(start),wb=weekBudget(m),need=Math.ceil((wb+cost-target)/5)*5;
  showDialog(`<div class="mod">${closeBtn}<h2>¿Qué sacrificamos?</h2><p class="small muted">Faltan unos ${eur(cost-target)} esta semana. Elige lo que te parezca bien y vuelvo a preparar el menú.</p>
    ${Object.entries(SACRIFICES).map(([k,[t,d]])=>`<label class="alt" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" data-sk="${k}" ${sc[k]?"checked":""} style="width:auto;margin-top:4px"><span><b>${t}</b><small>${d}</small></span></label>`).join("")}
    <div class="field"><label for="repSel">Repetir platos</label><select id="repSel">${Object.entries(REPEAT).map(([k,[t]])=>`<option value="${k}" ${(S.home.repeat||"no")===k?"selected":""}>${t}${k!=="no"?" (ahorra unos "+eur(repeatSaving(start,k))+" esta semana)":""}</option>`).join("")}</select></div>
    ${tarifa(S.home.shop.weekMode).envio?`<label class="alt" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" id="toShop" style="width:auto;margin-top:4px"><span><b>Hacer la compra semanal en tienda y llevártela tú</b><small>Te ahorras ${eur(tarifa(S.home.shop.weekMode).envio)} de envío cada semana</small></span></label>`:""}
    <label class="alt" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" id="raiseB" style="width:auto;margin-top:4px"><span><b>Subir el presupuesto semanal a ${eur(need)}</b><small>Ahora es ${eur(wb)}. Es lo que cuesta este menú sin sacrificar nada más.</small></span></label>
    <div class="actions"><button class="btn" id="sacOk">Rehacer el menú</button></div></div>`);
  dlg.querySelector("#sacOk").onclick=()=>{
    dlg.querySelectorAll("[data-sk]").forEach(c=>{if(c.checked)sc[c.dataset.sk]=true;else delete sc[c.dataset.sk]});
    if(dlg.querySelector("#raiseB").checked){const b=S.home.budget;if(Number(b.month)>0)b.month=Math.ceil(need*weeksInMonth(m).length/5)*5;else b.week=need}   // manda el mensual: se sube él
    if(dlg.querySelector("#toShop")?.checked)S.home.shop.weekMode="tienda";
    S.home.repeat=dlg.querySelector("#repSel").value;
    S.home.tscale={};save();dlg.close();
    redoScreen(()=>{const c2=weekCost(start),t2=weekFoodTarget(start,true);toast(c2<=t2+0.5?"Listo: "+eur(c2)+" de "+eur(t2):"Más cerca: "+eur(c2)+" de "+eur(t2)+". Puedes sacrificar algo más")});
  };
}
function showDialog(html,full){dlg.className=full?"full":"";dlg.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.querySelectorAll("[data-x]").forEach(b=>b.onclick=()=>dlg.close())}
const closeBtn=`<button class="close" aria-label="Cerrar" data-x>✕</button>`;

// Cambiar un día concreto: quién está y qué se hace en cada comida
function openDay(d){
  if(enPausa(d)&&d>=todayISO())return openPausa();
  const o=S.days[d]=S.days[d]||{};
  const draw=()=>{
    const ks=others();
    showDialog(`<div class="mod">${closeBtn}<h2>${esc(longDate(d))}</h2>${isHoliday(d)?`<span class="pill carga">${esc(holidayName(d))}</span>`:""}
      ${ks.length?`<h3 style="margin-top:12px">¿Quién está?</h3><div class="chips">${ks.map(k=>chip("data-dk",k.id,peopleAt(d).includes(k),esc(personName(k)))).join("")}</div>`:""}
      ${adults().some(a=>a.trains)?`<h3 style="margin-top:12px">Entreno</h3>
        ${plannedSessions(d).map((s,i)=>{const r=(((S.sport||{})[d]||{}).res||{})[i];return `<div class="row small" style="margin:4px 0">${esc(SPORTS[s.type])} a las ${esc(sessTime(s))}${r?` · ${r.st==="no"?"no lo hiciste":r.st==="otro"?"hiciste "+esc(SPORTS[r.type].toLowerCase()):"hecho ✓"}`:""}<span class="spacer"></span><button class="btn ghost small" data-dsx="${i}">${r&&r.st==="no"?"Sí lo hago":"No lo hago"}</button></div>`}).join("")}
        ${(((S.sport||{})[d]||{}).extra||[]).map((s,i)=>`<div class="row small" style="margin:4px 0">${esc(SPORTS[s.type])} a las ${esc(s.time)} (añadido)<span class="spacer"></span><button class="btn ghost small" data-dse="${i}">Quitar</button></div>`).join("")}
        <div class="row" style="margin-top:6px"><select id="dsT" style="flex:1">${Object.entries(SPORTS).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select><input type="time" id="dsH" value="19:00" style="width:auto"><button class="btn small" data-dsa>Añadir</button></div>`:""}
      ${["comida","cena"].map(m=>`<h3 style="margin-top:12px">${m==="comida"?"Comida":"Cena"}</h3><div class="chips">${(m==="comida"?["taper","cocinar","fuera","libre"]:["cocinar","solotaper","fuera","libre"]).map(v=>chip("data-dm",m+":"+v,mealState(d,m)===v,v==="solotaper"?"Solo el táper":MEALSTATE[v])).join("")}</div>`).join("")}
      <div class="actions"><button class="btn ghost" data-reset>Como la semana tipo</button><button class="btn" data-x>Hecho</button></div></div>`);
    dlg.querySelectorAll("[data-dk]").forEach(b=>b.onclick=()=>{const id=b.dataset.dk;o.kids=o.kids||{};o.kids[id]=!peopleAt(d).some(k=>k.id===id);after()});
    dlg.querySelectorAll("[data-dm]").forEach(b=>b.onclick=()=>{const [m,v]=b.dataset.dm.split(":");changeMeal(d,m,v,draw)});
    dlg.querySelector("[data-reset]").onclick=()=>{delete S.days[d];after();dlg.close()};
    const sp=()=>{S.sport=S.sport||{};return S.sport[d]=S.sport[d]||{}};
    dlg.querySelectorAll("[data-dsx]").forEach(b=>b.onclick=()=>{const i=Number(b.dataset.dsx),x=sp();x.res=x.res||{};
      withRecalc(()=>{if(x.res[i]&&x.res[i].st==="no")delete x.res[i];else x.res[i]={st:"no"}});if(!dlg.open||dlg.querySelector("[data-dsa]"))draw()});
    dlg.querySelectorAll("[data-dse]").forEach(b=>b.onclick=()=>{const x=sp();withRecalc(()=>x.extra.splice(Number(b.dataset.dse),1));if(!dlg.open||dlg.querySelector("[data-dsa]"))draw()});
    dlg.querySelector("[data-dsa]")?.addEventListener("click",()=>{const x=sp();withRecalc(()=>(x.extra=x.extra||[]).push({type:dlg.querySelector("#dsT").value,time:dlg.querySelector("#dsH").value||"19:00"}));if(!dlg.open||dlg.querySelector("[data-dsa]"))draw()});
  };
  const after=()=>{save();ensureWeek(weekStartFor(d));save();draw();render()};
  draw();
}
// Si dejas de cocinar una cena que tenía plato, pregunta qué hacer con él
function changeMeal(d,m,v,redraw){
  const start=weekStartFor(d), wk=S.plans[start], sid=d+"|"+m, had=wk&&wk.slots[sid]&&RX[wk.slots[sid].recipe];
  const apply=()=>{S.days[d]=S.days[d]||{};S.days[d][m]=v;save();ensureWeek(start);save();render();redraw&&redraw()};
  if(had&&(v==="fuera"||v==="libre")){
    const nextT=m==="cena"&&mealState(addDays(d,1),"comida")==="taper";
    showDialog(`<div class="mod">${closeBtn}<h2>¿Qué hacemos con ${esc(had.name.toLowerCase())}?</h2>
      ${nextT?`<button class="alt" data-c="tap"><b>Cocino solo el táper de mañana</b><small>Una ración para la comida del ${DAYS[dow(addDays(d,1))].toLowerCase()}</small></button>`:""}
      <button class="alt" data-c="shift"><b>Pásalo al siguiente día</b><small>Los demás platos se mueven un día; el último de la semana se quita</small></button>
      <button class="alt" data-c="drop"><b>No lo cocino</b><small>${had.ing.some(([p])=>P[p].thaw)?"La carne o el pescado se quedan en el congelador para otro día":"Se quita del menú y de la compra"}</small></button></div>`);
    dlg.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{const c=b.dataset.c;
      if(c==="tap"){v="solotaper"}
      if(c==="shift"){shiftForward(start,sid)}
      if(c==="drop"){delete wk.slots[sid]}
      apply();if(c!=="tap"&&nextT)toast("Ojo: mañana no tendrás táper");});
    return;
  }
  apply();
}
/* Cambiar plato: ideas que se recalculan cuando quieras, con lo que ya tienes (sin comprar nada), con sobras
   o según lo que te apetezca (pescado, carne, legumbre…). Siempre dentro de lo que puede comer cada uno,
   sin repetir cena con los niños en la semana y sin lo que comieron en el cole */
let swapState={sid:null,modo:"ideas",tipo:null,ronda:0};
function openSwap(sid){
  const d=sid.slice(0,10), sl=slotFor(d,sid.slice(11));if(!sl)return;
  // Si lo de ese día ya está comprado (o aún no hay compra), se empieza por «Con lo que tengo»
  if(swapState.sid!==sid)swapState={sid,modo:slotNoShop(sid)?"casa":"ideas",tipo:null,ronda:0};
  const st=swapState,start=weekStartFor(d),wk=S.plans[start],sls=wk?buildSlots(start):[],cur=(wk&&wk.slots[sl.id]||{}).recipe;
  const inv=slotNoShop(sl.id)?homeInv(sl):inventory(monthOfWeek(start),sl.id),ctx=makeCtx(start,sl.id);ctx.noise=st.ronda?0.9:0.3;
  const types=r=>typeof recipeTypes==="function"?recipeTypes(r):[];
  const pool=candidates(sl).filter(r=>r.id!==cur&&!(wk&&kidClash(wk,sls,sl,r.id))).filter(r=>!st.tipo||types(r).includes(st.tipo))
    .map(r=>({r,s:scoreRecipe(r,sl,ctx)+(st.ronda?Math.random()*6:0),miss:inv?missingFor(r,sl,inv):null}));
  let list=pool.slice().sort((a,b)=>b.s-a.s),note="";
  if(st.modo==="casa"){const all=list.filter(x=>x.miss&&!x.miss.length);
    if(all.length)list=all;else{list=list.filter(x=>x.miss&&x.miss.length<=1);note=list.length?"Con todo lo que tienes no sale ninguna: estas solo necesitan una cosa.":"Con lo que tienes no sale ninguna receta que encaje."}}
  list=list.slice(0,6);
  // Sobras que aún están buenas ese día (tápers y lo que sobró de otros días)
  const left=st.modo==="sobras"&&typeof cookedLeftovers==="function"?cookedLeftovers().filter(x=>x.free>=0.25&&x.expires>=d&&x.key!==sid):[];   // lo que ya tiene comida prevista (el táper de mañana…) no se ofrece
  const tipoChips=typeof CTIPOS==="object"?Object.entries(CTIPOS).filter(([k])=>!["patata","fritos"].includes(k)).map(([k,[e,t]])=>chip("data-swt",k,st.tipo===k,e+" "+t)).join(""):"";
  const card=({r,miss})=>`<button class="alt altimg" data-pick="${r.id}">${dishImg(r,"s")}<span><b>${esc(r.name)}</b><small>${recipeTime(r)} min · ${r.prot||"?"} g proteína · ${eur(rationCost(r))}/ración</small>
      ${miss?(miss.length?`<span class="badge miss">Te falta: ${esc(miss.slice(0,3).map(p=>P[p].name.toLowerCase()).join(", "))}${miss.length>3?"…":""}</span>`:`<span class="badge ok">Tienes todo</span>`):""}</span></button>`;
  const sel=R.filter(r=>variantFor(r)&&!r.small&&hasPack(r)&&!unsafeFor(slotPeople(sl),r).length).sort((a,b)=>a.name.localeCompare(b.name));
  let body="";
  if(st.modo==="sobras")body=left.length?left.map(x=>`<button class="alt" data-left="${esc(x.key)}"><b>🥡 Las sobras de ${esc(x.name.toLowerCase())}</b><small>Te quedan ${racTxt(x.free)} ${x.free===1?"ración":"raciones"}${x.free<sl.portions-0.01?` (para ${racTxt(sl.portions)})`:""} · ${x.expires===d?"es el último día que está bueno":"buenas hasta el "+esc(shortDate(x.expires))}</small></button>`).join("")
      :`<p class="small muted">No te queda nada cocinado que esté bueno ese día.</p>`;
  else body=(note?`<p class="small muted">${note}</p>`:"")+(list.map(card).join("")||`<p class="small muted">No hay platos que encajen${st.tipo?" con eso":""}. Prueba otro tipo u «Otras ideas».</p>`);
  showDialog(`<div class="mod">${closeBtn}<h2>Cambiar plato</h2><div class="small muted">${esc(longDate(d))}, ${sl.meal}${company(sl).length?" · con "+esc(company(sl).map(personName).join(" y ")):""}</div>
    ${needLine(sl)}
    <div class="chips swmodes" style="margin:10px 0 6px">${[["ideas","✨ Ideas"],["casa","🧺 Con lo que tengo"],["sobras","🥡 Con sobras"]].map(([k,t])=>chip("data-swm",k,st.modo===k,t)).join("")}</div>
    ${st.modo!=="sobras"&&tipoChips?`<div class="small muted" style="margin:4px 0">¿Qué te apetece?</div><div class="chips swtipos">${tipoChips}</div>`:""}
    <div style="margin-top:10px">${body}</div>
    ${st.modo!=="sobras"?`<button class="btn ghost wide" id="swMore" style="margin-top:8px">↻ Otras ideas</button>`:""}
    <button class="alt dpalt" id="swDesp" style="margin-top:10px"><b>🧺 Comer algo de tu despensa o congelador</b><small>Las pizzas, una bolsa de guiso, lo que compraste sin receta: no hay que comprar nada</small></button>
    ${(()=>{const cs=candidates(sl,{cap:true}).filter(r=>r.cap);return cs.length?`<details class="more" style="margin-top:10px"><summary>🍔 Mejor un capricho</summary>${cs.map(r=>`<button class="alt altimg" data-pick="${r.id}">${dishImg(r,"s")}<span><b>${esc(r.name)}</b><small>${recipeTime(r)} min · ${eur(rationCost(r))}/ración</small></span></button>`).join("")}</details>`:""})()}
    <div class="field"><label for="anyR">O elige cualquier receta</label><select id="anyR"><option value="">…</option>${sel.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join("")}</select></div></div>`);
  const redraw=()=>{const y=dlg.scrollTop;openSwap(sid);dlg.scrollTop=y};
  // Un día ya comprado: lo que falta se añade a la próxima compra (setSlotRecipe) y se dice cuál
  const pick=rid=>{const added=setSlotRecipe(sl,rid)||[];swapState.sid=null;dlg.close();render();
    const inv2=inventory(monthOfWeek(weekStartFor(d)),sl.id);const miss=added.length?[]:inv2?missingFor(RX[rid],sl,inv2):[];
    if(added.length){const x=nextOpenList();toast(`Cambiado. Lo de ese día ya estaba comprado: añado ${added.join(", ")} a la compra${x?" del "+shortDate(deliveryDate(x.ws)):""}`);return}
    // Se puede elegir algo de lo que comió en el cole, pero se avisa
    const same=(()=>{const av=typeof comedorAvoid==="function"?comedorAvoid(sl):null;return av?recipeTypes(RX[rid]).filter(t=>av.includes(t)):[]})();
    toast(same.length?`Cambiado. Ojo: ya comió ${tiposTxt(same).replace(" ni "," y ")} en el cole`:miss.length?"Cambiado. Añadido a la lista: "+miss.map(p=>P[p].name.toLowerCase()).join(", "):"Cambiado por "+RX[rid].name)};
  dlg.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>pick(b.dataset.pick));
  dlg.querySelectorAll("[data-swm]").forEach(b=>b.onclick=()=>{st.modo=b.dataset.swm;st.ronda=0;redraw()});
  dlg.querySelectorAll("[data-swt]").forEach(b=>b.onclick=()=>{st.tipo=st.tipo===b.dataset.swt?null:b.dataset.swt;st.ronda=0;redraw()});
  dlg.querySelector("#swMore")?.addEventListener("click",()=>{st.ronda++;redraw()});
  // Sobras: ese hueco come lo mismo que el día que se cocinó (solo calentar); la despensa lo da por comido de allí
  dlg.querySelectorAll("[data-left]").forEach(b=>b.onclick=()=>{const x=cookedLeftovers().find(y=>y.key===b.dataset.left);if(!x)return;
    wk.slots[sl.id]={recipe:x.rid,rep:x.key,sobra:true,locked:true,manual:true};save();swapState.sid=null;dlg.close();render();toast(`Sobras de ${x.name.toLowerCase()}: solo calentar`)});
  dlg.querySelector("#swDesp").onclick=()=>{swapState.sid=null;openDespensaPick(sid)};
  dlg.querySelector("#anyR").onchange=e=>{if(e.target.value)pick(e.target.value)};
}
function openDislike(rid,who,sid){
  const r=RX[rid], p=S.people.find(x=>x.id===who);
  showDialog(`<div class="mod">${closeBtn}<h2>¿Por qué no ${isMe(p)?"te":"le"} gustó?</h2><div class="small muted">${esc(r.name)} · ${esc(personName(p))}</div>
    <div style="margin-top:10px">${Object.entries(REASONS).map(([k,t])=>`<label class="row" style="margin:8px 0"><input type="radio" name="why" value="${k}" style="width:auto"> ${t}</label>`).join("")}</div>
    <div class="field" id="whyIng" hidden><label>¿Cuál?</label><select id="whyIngSel">${r.ing.map(([pid])=>`<option value="${pid}">${esc(P[pid].name)}</option>`).join("")}</select></div>
    <div class="field" id="whyTxt" hidden><label>Cuéntame</label><input type="text" id="whyTxtIn"></div>
    <label class="row small"><input type="checkbox" id="never" checked style="width:auto"> No volver a proponerlo</label>
    <div class="actions"><button class="btn" id="whyOk">Guardar</button></div></div>`);
  dlg.querySelectorAll("[name=why]").forEach(i=>i.onchange=()=>{dlg.querySelector("#whyIng").hidden=i.value!=="ingrediente";dlg.querySelector("#whyTxt").hidden=i.value!=="otro"});
  dlg.querySelector("#whyOk").onclick=()=>{
    const t=(dlg.querySelector("[name=why]:checked")||{}).value||"otro";
    const reason={type:t};if(t==="ingrediente")reason.ing=dlg.querySelector("#whyIngSel").value;if(t==="otro")reason.text=dlg.querySelector("#whyTxtIn").value.trim();
    addRating({slot:sid||null,rid,who,v:-1,reason});
    const txt=t==="ingrediente"?"No le gusta: "+P[reason.ing].name.toLowerCase():t==="otro"?(reason.text||"Otro motivo"):REASONS[t];
    if(dlg.querySelector("#never").checked)setDish(p,rid,-1,txt);
    dlg.close();render();toast("Apuntado. No lo propondré"+(dlg.querySelector("#never")?.checked===false?" tan a menudo":""));
  };
}
function bindOpen(){main.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>openRecipe(b.dataset.open,b.dataset.slot))}
let recTab="ing";
function openRecipe(id,sid){
  const r=RX[id];let serv=2;let vi=Math.max(0,r.vars.indexOf(variantFor(r)));
  const sl=sid?slotFor(sid.slice(0,10),sid.slice(11)):null;if(sl)serv=cookPortions(sl);
  const draw=()=>{
    const v=r.vars[vi], ok=new Set([...S.home.apps,"ninguno"]);
    const cost=rationCost(r);
    const fav=dishPref(me(),r.id)>=1.5;
    const tags=[DIFF[r.diff]?DIFF[r.diff].join(" "):null,recipeDiet(r)==="vegano"?"🌱 Vegano":recipeDiet(r)==="vege"?"🥚 Vegetariano":null,v.time<=25?"⚡ Rápido":null,(r.prot||0)>=30?"💪 Alto en proteína":null,r.type==="l"?"🥗 Ligera":"🍝 Con hidratos",r.kid?"🧒 Gusta a niños":null,r.freeze?"❄️ Se congela":null].filter(Boolean);
    const bar=(lab,val,max,cls)=>`<div class="mbar"><span>${lab}</span><div><i class="${cls}" style="width:${Math.min(100,Math.round((val||0)/max*100))}%"></i></div><b>${val!=null?val+" g":"–"}</b></div>`;
    showDialog(`<div class="mod recipe">
      <div class="rhero">${dishImg(r,"l")}<button class="rbtn rclose" data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <div class="rright"><button class="rbtn ${fav?"on":""}" data-love aria-label="Me encanta"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button><span class="rprice">${eur(cost)}<small>/ración</small></span></div></div>
      ${photoCredit(r)}
      <div class="rtags">${tags.map(t=>`<span>${t}</span>`).join("")}</div>
      <h2 class="rtitle">${esc(r.name)}</h2>${sl?whyHTML(sl,r):""}
      ${(()=>{const bad=S.people.filter(p=>!canEat(p,r));return bad.length?`<div class="warnbox" style="margin:6px 0">⛔ <b>No apto para ${bad.map(p=>esc(isMe(p)?"ti":personName(p))).join(" ni ")}</b>: ${bad.map(p=>esc(whyCant(p,r))).filter((x,i,a)=>a.indexOf(x)===i).join(", ")}. No lo pondré en un día en que coma.</div>`:""})()}
      ${recipeAllergens(r).length?`<div class="chips" style="margin:2px 0 4px">${recipeAllergens(r).map(a=>`<span class="pill carga">⚠️ ${esc(ALLERGENS[a].split(" (")[0])}</span>`).join("")}</div>`:`<div class="small muted">Sin alérgenos principales</div>`}${r.sug?`<div class="small muted">💡 ${r.author?"Sugerida por "+esc(r.author):"Sugerida por la comunidad"}</div>`:""}
      <div class="scards">
        <div><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg><span class="sv"><button data-s="-0.5" aria-label="Menos raciones">−</button><b>${racTxt(serv)}</b><button data-s="0.5" aria-label="Más raciones">+</button></span><small>Raciones</small></div>
        <div><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg><b>${v.time} min</b><small>${v.active} min de trabajo</small></div>
        <div><svg viewBox="0 0 24 24"><path d="M12 3c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 3s1-4 1-7z"/></svg><b>${r.kcal||"–"}</b><small>kcal/ración</small></div>
      </div>
      ${r.prot!=null?`<div class="macros">${bar("Proteína",r.prot,60,"p")}${bar("Hidratos",r.carb,110,"c")}${bar("Grasas",r.fat,45,"f")}</div>`:""}
      ${r.fridge?`<p class="small muted" style="margin:6px 2px">Aguanta ${r.fridge} días en la nevera${r.freeze?" · se puede congelar":""}.</p>`:""}
      ${sl?`<div class="nutr" style="margin-top:6px">${(sl.eaters.length?sl.eaters:sl.tupper).concat(sl.kids).map(p=>`<div>${isMe(p)?"Tu plato":esc(personName(p))}: ${nutrTxt(portionNutr(r,factorOf(p)))}</div>`).join("")}</div>`:""}
      ${r.vars.length>1?`<div class="vtabs">${r.vars.map((x,i)=>`<button class="chip" data-vi="${i}" aria-pressed="${i===vi}" ${ok.has(x.app)?"":"disabled"}>${APP[x.app]}</button>`).join("")}</div>`:""}
      <div class="segtab" role="tablist"><button role="tab" data-rt="ing" aria-selected="${recTab==="ing"}">Ingredientes</button><button role="tab" data-rt="prep" aria-selected="${recTab==="prep"}">Preparación</button></div>
      ${recTab==="ing"?`<table class="ingt">${r.ing.map(([p,q])=>`<tr><td>${prodImg(p)}${esc(P[p].name)}</td><td>${P[p].unit==="ud"?halfTxt(q*serv)+" ud":fmtQty(kitchenQ(q*serv),P[p].unit)}</td></tr>`).join("")}<tr><td><span class="pimg ph">🧂</span>Aceite, sal y especias${(ex=>ex.length?`<small class="muted"> · ${esc(ex.join(", "))}</small>`:"")(spicesOf(r,v))}</td><td>al gusto</td></tr></table>${choiceBox(r)}`
      :`${v.tools&&v.tools.length?`<div class="needs"><b>Necesitas</b><div class="tools">${v.tools.map(t=>`<span>${toolIco(t)} ${esc(t)}</span>`).join("")}</div></div>`:""}
        <button class="cookrow" data-cook><span class="play"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></span><b>Cocinar paso a paso</b><svg class="chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
        <ol class="rsteps">${v.steps.map((s,i)=>{const tg=stepTags((v.info||[])[i]);return `<li>${esc(s)}${tg.length?`<div class="stags">${tg.map(x=>`<span>${esc(x)}</span>`).join("")}</div>`:""}</li>`}).join("")}</ol>`}
      <div class="row" style="margin-top:8px"><button class="btn small" id="rShare">${ico("share")} Compartir</button><label class="btn ghost small">${ico("camera")} ${MYPHOTOS[r.id]?"Cambiar mi foto":"Foto de mi plato"}<input type="file" accept="image/*" capture="environment" id="myPh" hidden></label>${MYPHOTOS[r.id]?`<button class="btn ghost small" id="myPhDel">Quitar mi foto</button>`:""}</div>
      <div class="actions"><select id="rWho" style="width:auto">${S.people.map(p=>`<option value="${p.id}">${esc(personName(p))}</option>`).join("")}</select>
        <button class="btn ghost small" data-love2>❤️ Me encanta</button><button class="btn ghost small" data-hate>👎 No me gusta</button></div>
      <h3 style="margin-top:10px">Más como esta</h3><div>${similar(r).map(x=>`<button class="alt" data-sim="${x.id}"><b>${esc(x.name)}</b><small>${recipeTime(x)} min · ${x.prot||"?"} g proteína</small></button>`).join("")}</div></div>`);
    dlg.querySelectorAll("[data-vi]").forEach(b=>b.onclick=()=>{vi=Number(b.dataset.vi);draw()});
    dlg.querySelector("#myPh").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{await saveMyPhoto(r.id,f);draw();render();toast("¡Qué buena pinta! Foto guardada")}catch(x){toast("No se ha podido guardar la foto")}};
    dlg.querySelector("#myPhDel")?.addEventListener("click",async()=>{await deleteMyPhoto(r.id);draw();render()});
    dlg.querySelector("#rShare").onclick=()=>shareRecipe(r,r.vars[vi],serv);
    // +/−: de media en media ración (si venía con decimales del plan, se ajusta a la media más cercana)
    dlg.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{serv=Math.max(0.5,Math.round((serv+Number(b.dataset.s))*2)/2);draw()});
    dlg.querySelector("[data-cook]")?.addEventListener("click",()=>openCook(r,r.vars[vi],serv,sid));
    dlg.querySelectorAll("[data-choice]").forEach(x=>x.onchange=()=>{const [pid,g]=x.dataset.choice.split("|"),p=S.people.find(y=>y.id===pid);p.choices={...(p.choices||{}),[g]:x.value};save();toast("Apuntado para "+(isMe(p)?"ti":personName(p)))});
    dlg.querySelectorAll("[data-rt]").forEach(b=>b.onclick=()=>{recTab=b.dataset.rt;const y=dlg.scrollTop;draw();dlg.scrollTop=y});
    const who=()=>S.people.find(p=>p.id===dlg.querySelector("#rWho").value);
    dlg.querySelector("[data-love]").onclick=()=>{if(fav){setDish(me(),r.id,null);toast("Quitado de favoritos")}else{setDish(me(),r.id,2,"Lo marcaste como favorito");toast("❤️ Guardado en tus favoritos")}draw()};
    dlg.querySelector("[data-love2]").onclick=()=>{setDish(who(),r.id,2,"Lo marcaste como favorito");toast("❤️ Apuntado para "+personName(who()))};
    dlg.querySelector("[data-hate]").onclick=()=>openDislike(r.id,who().id,null);
    dlg.querySelectorAll("[data-sim]").forEach(b=>b.onclick=()=>openRecipe(b.dataset.sim));
  };
  draw();
}
// Lo que cada persona elige a su gusto (la pizza de cada uno): sale en la compra, una para cada uno
function choiceBox(r){
  const ch=r.ing.find(([p])=>P[p].choice);if(!ch)return "";
  const g=P[ch[0]].choice,opts=Object.values(P).filter(x=>x.choice===g).sort((a,b)=>a.name.localeCompare(b.name));
  return `<div class="needs" style="margin-top:10px"><b>${g==="pizza"?"🍕 La pizza de cada uno":"La de cada uno"}</b>
    ${S.people.map(p=>`<div class="row" style="margin:6px 0"><span style="flex:1">${esc(isMe(p)?"Tú":personName(p))}</span><select data-choice="${esc(p.id)}|${esc(g)}" style="width:auto;max-width:62%">${opts.map(o=>`<option value="${o.id}" ${((p.choices||{})[g]||ch[0])===o.id?"selected":""}>${esc(o.name)}</option>`).join("")}</select></div>`).join("")}
    <div class="hint">En la lista de la compra pongo la de cada uno para cada día que toque.</div></div>`;
}
// Recetas parecidas: misma proteína principal o ingredientes compartidos
function similar(r){
  const ids=new Set(r.ing.map(([p])=>p));
  return R.filter(x=>x.id!==r.id&&variantFor(x)).map(x=>({x,s:(x.main===r.main?2:0)+x.ing.filter(([p])=>ids.has(p)).length+(x.type===r.type?0.5:0)}))
    .sort((a,b)=>b.s-a.s).slice(0,4).map(o=>o.x);
}

/* ---------- Modo cocina ---------- */
let wakeLock=null, cookTimer=null;
async function openCook(r,v,serv,sid){
  // Antes de los pasos: la preparación (si la receta tiene algo que picar, cortar, batir o pesar)
  const plan=prepPlan([{r,v,serv,label:r.name}]);let i=plan.tasks.length?-1:0;
  try{wakeLock=await navigator.wakeLock?.request("screen")}catch(e){}
  const draw=()=>{
    if(i===-1){showDialog(`<div class="cook"><div class="top"><span class="n">Antes de empezar · ${esc(r.name)}</span><button class="close" data-x aria-label="Salir">✕</button></div>
      ${v.tools&&v.tools.length?`<div class="needs big"><b>Saca esto</b><div class="tools">${v.tools.map(t=>`<span>${toolIco(t)} ${esc(t)}</span>`).join("")}</div></div>`:""}
      <div class="txt" style="font-size:1.2rem">Deja esto preparado (para ${racTxt(serv)} ${serv>1?"raciones":"ración"}):</div>${prepHTML(plan,false)}
      <div class="bot" style="margin-top:14px"><button class="btn wide" data-next>Empezar a cocinar</button></div></div>`,true);
      dlg.querySelector("[data-next]").onclick=()=>{i=0;draw()};return}
    const step=v.steps[i], x=(v.info||[])[i], mm=step.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*min/), m=x&&x.min?[null,String(x.min)]:mm;
    showDialog(`<div class="cook"><div class="top"><span class="n">Paso ${i+1} de ${v.steps.length} · ${esc(r.name)}</span><button class="close" data-x aria-label="Salir">✕</button></div>
      ${i===0&&!plan.tasks.length&&v.tools&&v.tools.length?`<div class="needs big"><b>Saca esto</b><div class="tools">${v.tools.map(t=>`<span>${toolIco(t)} ${esc(t)}</span>`).join("")}</div></div>`:""}
      <div class="txt">${esc(step)}</div>${stepUsesHTML(r,v,i,serv)}
      ${stepTags(x).length?`<div class="stags big">${stepTags(x).map(t=>`<span>${esc(t)}</span>`).join("")}</div>`:""}
      ${m?`<div class="timer" id="tmr">${m[2]||m[1]}:00</div><button class="btn ghost wide" id="tmrBtn">⏱ Temporizador de ${m[2]||m[1]} min</button>`:""}
      <div class="bot" style="margin-top:14px"><button class="btn ghost" data-prev ${i===0&&!plan.tasks.length?"disabled":""}>Anterior</button><button class="btn" data-next>${i===v.steps.length-1?"¡Terminado!":"Siguiente"}</button></div></div>`,true);
    dlg.querySelector("[data-prev]").onclick=()=>{i--;draw()};
    // ¡Terminado!: se da por cocinado con las raciones que has cocinado de verdad (las del +/− de la receta), se puede deshacer
    // y se pregunta qué tal
    dlg.querySelector("[data-next]").onclick=()=>{if(i<v.steps.length-1){i++;draw()}else{const sl=sid?slotFor(sid.slice(0,10),sid.slice(11)):null;const prev=markCooked(sl,serv);dlg.close();
      if(!sl){toast("¡Que aproveche!");return}render();openCookedRate(sl,r,prev)}};
    const tb=dlg.querySelector("#tmrBtn");if(tb)tb.onclick=()=>startTimer(Number(m[2]||m[1])*60);
  };
  dlg.addEventListener("close",()=>{clearInterval(cookTimer);try{wakeLock&&wakeLock.release()}catch(e){};wakeLock=null},{once:true});
  draw();
}
// Después de cocinar: «¿Qué tal?» con los mismos botones que la tarjeta de valorar, y «Deshacer» por si se tocó sin querer
function openCookedRate(sl,r,prev){
  const key=sl.id,undo=()=>{unmarkCooked(prev);render();toast("Deshecho: no lo cuento como cocinado")};
  const who=()=>sl.eaters.concat(sl.kids).filter(p=>!S.ratings.some(x=>x.slot===key&&x.who===p.id)&&!ratedBefore(p,r.id));
  if(!who().length){toastAction("¡Que aproveche! Lo he descontado de la despensa","Deshacer",undo);return}
  const draw=()=>{const ps=who();if(!ps.length){dlg.close();toast("¡Apuntado! Que aproveche");return}
    showDialog(`<div class="mod">${closeBtn}<div class="rate"><h3>¡Que aproveche! ¿Qué tal ${esc(r.name.toLowerCase())}?</h3><div class="small muted">Lo he descontado de la despensa${(c=>c&&c.p?` (${racTxt(c.p)} ${c.p>1?"raciones":"ración"})`:"")(cookedOf(key))}</div>
      ${ps.map(p=>`<div class="who"><div class="small"><b>${esc(personName(p))}</b></div><div class="chips">
        <button class="chip" data-rate="${key}~${r.id}~${p.id}~2">❤️ ${isMe(p)?"Me encantó":"Le encantó"}</button><button class="chip" data-rate="${key}~${r.id}~${p.id}~1">👍 Bien</button>
        <button class="chip" data-rate="${key}~${r.id}~${p.id}~-1">👎 No ${isMe(p)?"me":"le"} gustó</button></div></div>`).join("")}
      <div class="actions"><button class="btn ghost small" id="crUndo">Deshacer: no lo he cocinado</button><button class="btn ghost small" data-x>Luego</button></div></div></div>`);
    dlg.querySelector("#crUndo").onclick=()=>{dlg.close();undo()};
    bindRate(dlg,()=>{render();if(dlg.open&&!dlg.querySelector("[name=why]"))draw()})};
  draw();
}
// Modo cocina de una sesión: todos los platos en una sola lista de pasos
async function openBatchCook(cd,items){
  const plan=batchPlan(items).steps,prep=prepPlan(items.map(o=>({r:o.r,v:o.v,serv:cookPortions(o.sl),label:o.r.name})));let i=prep.tasks.length?-1:0;const marked={};
  try{wakeLock=await navigator.wakeLock?.request("screen")}catch(e){}
  const draw=()=>{
    if(i===-1){showDialog(`<div class="cook"><div class="top"><span class="n">Antes de encender nada · ${items.length} platos</span><button class="close" data-x aria-label="Salir">✕</button></div>
      <div class="needs big"><b>Saca esto</b><div class="tools">${[...new Set(items.flatMap(o=>o.v.tools||[]))].map(t=>`<span>${toolIco(t)} ${esc(t)}</span>`).join("")}</div></div>
      <div class="txt" style="font-size:1.2rem">Prepáralo todo junto: lo que piden varios platos, de una vez.</div>${prepHTML(prep,true)}
      <div class="bot" style="margin-top:14px"><button class="btn wide" data-next>Empezar a cocinar</button></div></div>`,true);
      dlg.querySelector("[data-next]").onclick=()=>{i=0;draw()};return}
    const p=plan[i],r=p.o.r;
    let body;
    if(p.tupper){const sp=tupperSplit(p.o.sl),k=keepPlan(r,p.o.sl);
      body=`<div class="txt">${esc(r.name)} está listo. Repártelo en ${sp.length} ${sp.length===1?"táper":"tápers"}${k.freeze?" y llévalo al congelador cuando se enfríe":" y, cuando se enfríe, a la nevera"}:</div>
        <div class="tsplit">${sp.map(t=>`<div class="tsp"><span>🥡 ${esc(t.when)}</span><span>${racTxt(t.rac)} rac. · ${esc(t.who.join(", "))}</span></div>`).join("")}</div>`}
    else{const tg=stepTags(p.info);
      body=`<div class="txt">${esc(p.text)}</div>${stepUsesHTML(r,p.o.v,p.i,cookPortions(p.o.sl))}${tg.length?`<div class="stags big">${tg.map(t=>`<span>${esc(t)}</span>`).join("")}</div>`:""}
        ${p.passive?`<div class="okbox small">Esto se hace solo: pon el temporizador y sigue con el siguiente paso.</div>`:""}
        ${p.info&&p.info.min?`<div class="timer" id="tmr">${p.info.min}:00</div><button class="btn ghost wide" id="tmrBtn">⏱ Temporizador de ${p.info.min} min</button>`:""}`}
    showDialog(`<div class="cook"><div class="top"><span class="n">Paso ${i+1} de ${plan.length} · minuto ${p.at}</span><button class="close" data-x aria-label="Salir">✕</button></div>
      <div class="bcdish">${dishImg(r,"s")}<b>${esc(r.name)}</b></div>
      ${i===0&&!prep.tasks.length?`<div class="needs big"><b>Saca esto</b><div class="tools">${[...new Set(items.flatMap(o=>o.v.tools||[]))].map(t=>`<span>${toolIco(t)} ${esc(t)}</span>`).join("")}</div></div>`:""}
      ${body}
      <div class="bot" style="margin-top:14px"><button class="btn ghost" data-prev ${i===0&&!prep.tasks.length?"disabled":""}>Anterior</button><button class="btn" data-next>${i===plan.length-1?"¡Terminado!":"Siguiente"}</button></div></div>`,true);
    dlg.querySelector("[data-prev]").onclick=()=>{i--;draw()};
    // Al repartir un plato en tápers ya está cocinado: se descuenta de la despensa en ese momento
    dlg.querySelector("[data-next]").onclick=()=>{if(p.tupper&&!marked[p.o.sl.id])marked[p.o.sl.id]=markCooked(p.o.sl);if(i<plan.length-1){i++;draw()}else{dlg.close();render();
      toastAction("¡Sesión terminada! Tápers listos y descontado de la despensa","Deshacer",()=>{Object.values(marked).reverse().forEach(unmarkCooked);render();toast("Deshecho: no lo cuento como cocinado")})}};
    const tb=dlg.querySelector("#tmrBtn");if(tb)tb.onclick=()=>startTimer(Number(p.info.min)*60);
  };
  // Al cerrar, también se para el temporizador (si no, sigue sonando con la ventana cerrada)
  dlg.addEventListener("close",()=>{clearInterval(cookTimer);try{wakeLock&&wakeLock.release()}catch(e){};wakeLock=null},{once:true});
  draw();
}
function startTimer(sec){
  clearInterval(cookTimer);const end=Date.now()+sec*1000;
  cookTimer=setInterval(()=>{const left=Math.max(0,Math.round((end-Date.now())/1000));const el=document.getElementById("tmr");
    if(el)el.textContent=Math.floor(left/60)+":"+String(left%60).padStart(2,"0");
    if(!left){clearInterval(cookTimer);try{navigator.vibrate&&navigator.vibrate([400,200,400,200,400])}catch(e){}
      try{const ac=new AudioContext(),o=ac.createOscillator();o.frequency.value=880;o.connect(ac.destination);o.start();o.stop(ac.currentTime+1.2)}catch(e){}
      toast("⏱ ¡Tiempo!")}},500);
}

/* ---------- Sesión de cocina (por lotes) ---------- */
function openSession(cd){
  const start=weekStartFor(cd), out=[];
  for(const s of [addDays(start,-7),start,addDays(start,7)]){const wk=S.plans[s];if(!wk)continue;
    for(const sl of buildSlots(s)){const v=wk.slots[sl.id],r=v&&RX[v.recipe];if(r&&!v.rep&&cookDayFor(sl.date)===cd)out.push({sl,r,v:variantFor(r),k:keepPlan(r,sl)})}}
  const order={horno:0,air:1,vitro:2,micro:3,ninguno:4};
  out.sort((a,b)=>order[a.v.app]-order[b.v.app]||b.v.time-a.v.time);
  const active=out.reduce((t,o)=>t+o.v.active,0), longest=Math.max(0,...out.map(o=>o.v.time));
  const cv=batchCovers(cd), nTp=out.reduce((t,o)=>t+tupperSplit(o.sl).length,0);
  showDialog(`<div class="mod">${closeBtn}<div class="veb">Sesión de cocina</div><h2 class="vh" style="font-size:1.8rem">${esc(longDate(cd))}</h2>
    <div class="okbox"><b>Cocinas para ${cv.days} ${cv.days===1?"día":"días"}</b>: del ${esc(DAYS[dow(cv.from)].toLowerCase())} al ${esc(DAYS[dow(cv.to)].toLowerCase())}. ${out.length} platos repartidos en ${nTp} tápers.</div>
    <p class="small muted">Unos ${Math.max(active,longest)} min si vas encadenando. Empieza por el horno y, mientras, ve con la vitro. Pon una etiqueta a cada táper con el día.</p>
    ${(pp=>out.length?sessionIngsHTML(pp)+(pp.tasks.length?`<h3 class="psh">1. Antes de encender nada: preparación</h3><p class="small muted" style="margin:0 0 6px">Lo que piden varios platos se hace todo junto. Toca «Cómo» si no sabes hacerlo.</p>${prepHTML(pp,true)}<h3 class="psh">2. A cocinar</h3>`:""):"")(prepPlan(out.map(o=>({r:o.r,v:o.v,serv:cookPortions(o.sl),label:o.r.name}))))}
    ${out.length?`<button class="cookrow" id="cookAll"><span class="play"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></span><b>Cocinar todo paso a paso</b><small class="muted" style="margin-left:auto">unos ${batchPlan(out).total} min</small></button>`:""}
    ${out.map((o,i)=>`<div class="session sesscard">${dishImg(o.r,"s")}<div class="sessin"><b>${i+1}. ${esc(o.r.name)}</b><div class="small muted">${APP[o.v.app]} · ${o.v.time} min (${o.v.active} de trabajo) · ${racTxt(cookPortions(o.sl))} raciones</div>
      <div class="tsplit"><b>Repártelo en ${tupperSplit(o.sl).length} ${tupperSplit(o.sl).length===1?"táper":"tápers"}${o.k.freeze?" · ❄️ al congelador":""}</b>
        ${tupperSplit(o.sl).map(t=>`<div class="tsp"><span>🥡 ${esc(t.when)}</span><span>${racTxt(t.rac)} rac. · ${esc(t.who.join(", "))}</span></div>`).join("")}</div>
      <button class="btn ghost small" data-open2="${o.r.id}" data-sl="${o.sl.id}">Ver receta</button></div></div>`).join("")}</div>`);
  document.getElementById("cookAll")?.addEventListener("click",()=>openBatchCook(cd,out));
  dlg.querySelectorAll("[data-open2]").forEach(b=>b.onclick=()=>openRecipe(b.dataset.open2,b.dataset.sl));
}

/* ---------- Planificar la semana ---------- */
function openWeekPlanner(start){
  let step=0;
  const wk=S.plans[start]=S.plans[start]||{start,slots:{},training:null,confirmed:false};
  if(!wk.training){wk.training={};for(const d of weekDates(start))wk.training[d]=JSON.parse(JSON.stringify(plannedSessions(d)))}
  const a=me(), sports=a&&a.sports.length?a.sports:Object.keys(SPORTS);
  const draw=()=>{
    let h=`<div class="mod">${closeBtn}<div class="small muted">Semana del ${shortDate(start)} · paso ${step+1} de 4</div>`;
    if(step===0){
      h+=`<h2>¿Cómo entrenas esta semana?</h2><p class="small muted">Viene rellena con tu semana habitual.</p>`;
      for(const d of weekDates(start)){const ss=wk.training[d]||[];
        h+=`<div class="daycard"><div class="row"><b>${DSHORT[dow(d)]} ${shortDate(d)}</b><span class="spacer"></span>${ss.length<2?`<button class="btn ghost small" data-as="${d}">+ Sesión</button>`:""}</div>
        ${ss.map((s,i)=>`<div class="sess"><input type="time" data-tw="${d}|${i}" value="${esc(sessTime(s))}" style="width:auto" aria-label="Hora">
        <select data-tt="${d}|${i}">${sports.map(k=>`<option value="${k}" ${s.type===k?"selected":""}>${SPORTS[k]}</option>`).join("")}</select><button class="btn ghost small" data-ds="${d}|${i}">✕</button></div>`).join("")}</div>`}
    }
    if(step===1){
      h+=`<h2>¿Quién está y qué cambia?</h2><p class="small muted">Toca para cambiar cualquier comida: si comes fuera, tienes un plan o están los niños.</p>`;
      for(const d of weekDates(start)){const ks=peopleAt(d);
        h+=`<div class="daycard"><div class="row"><b>${DSHORT[dow(d)]} ${shortDate(d)}</b>${isHoliday(d)?`<span class="pill carga">${esc(holidayName(d))}</span>`:""}</div>
        ${others().length?`<div class="chips" style="margin-top:6px">${others().map(k=>chip("data-wk",d+"|"+k.id,ks.includes(k),esc(personName(k)))).join("")}</div>`:""}
        <div class="row small" style="margin-top:6px">Comida: <select data-wm="${d}|comida" style="width:auto">${["taper","cocinar","fuera","libre"].map(v=>`<option value="${v}" ${mealState(d,"comida")===v?"selected":""}>${MEALSTATE[v]}</option>`).join("")}</select>
        Cena: <select data-wm="${d}|cena" style="width:auto">${["cocinar","solotaper","fuera","libre"].map(v=>`<option value="${v}" ${mealState(d,"cena")===v?"selected":""}>${v==="solotaper"?"Solo táper":MEALSTATE[v]}</option>`).join("")}</select></div></div>`}
    }
    if(step===2){
      ensureWeek(start);save();
      h+=`<h2>Los platos</h2><p class="small muted">Toca una alternativa para cambiarlo.</p><button class="btn ghost small" data-rg>Proponer otros platos</button>`;
      for(const sl of buildSlots(start)){const v=wk.slots[sl.id],r=v&&RX[v.recipe];
        h+=`<div class="daycard"><div class="small muted">${DSHORT[dow(sl.date)]} ${shortDate(sl.date)} · ${sl.meal}${company(sl).length?" · con "+esc(company(sl).map(personName).join(" y ")):""}</div>
        <b>${r?esc(r.name):esc(sl.fixed?sl.fixed.name:"—")}</b>${needLine(sl)}
        ${r&&!sl.fixed?`<div class="chips" style="margin-top:6px">${alternatives(sl,3).map(({r:x})=>`<button class="chip" data-alt="${sl.id}|${x.id}">${esc(x.name)}</button>`).join("")}</div>`:""}</div>`}
    }
    if(step===3){
      const m=monthOfWeek(start), sh=shopping(m), wi=sh.weeks.indexOf(start), l=sh.lists[wi], wb=weekBudget(m);
      h+=`<h2>La compra</h2>`;
      if(wi===0)h+=`<p>Compra del mes: <b>${eur(sh.lists.mes.cost+sh.lists.mes.fee)}</b> (${SHOP_MODES[sh.lists.mes.mode].toLowerCase()})</p>`;
      const tot=sh.total,mb=monthBudget(m);
      h+=`<p>Compra de esta semana: <b>${eur(l?l.cost+l.fee:0)}</b> (${l?SHOP_MODES[l.mode].toLowerCase():""})</p>
        ${budgetSet()?`<p>Previsto este mes: <b>${eur(tot)}</b> de ${eur(mb)}.</p>
        ${tot>mb+0.5?`<div class="warnbox">Te pasas ${eur(tot-mb)} este mes. Vuelve al paso anterior y elige platos más baratos, o revisa el presupuesto.</div>`:`<div class="okbox">Dentro del presupuesto: te sobran ${eur(mb-tot)} este mes.</div>`}`
        :`<p>Previsto este mes: <b>${eur(tot)}</b>. Aún no tienes presupuesto: si quieres un tope, ponlo en el Menú.</p>`}
        ${l&&l.belowMin?`<div class="warnbox">El pedido no llega al mínimo de ${eur(l.min)}. En la pestaña Compra puedes completarlo con cosas del mes.</div>`:""}`;
    }
    h+=`<div class="actions">${step>0?`<button class="btn ghost" data-pb>Atrás</button>`:""}<button class="btn" data-pn>${step===3?"Confirmar la semana":"Siguiente"}</button></div></div>`;
    showDialog(h);
    const q=s=>dlg.querySelectorAll(s);
    q("[data-as]").forEach(b=>b.onclick=()=>{const d=b.dataset.as;(wk.training[d]=wk.training[d]||[]).push({time:"19:00",type:sports[0]});save();draw()});
    q("[data-ds]").forEach(b=>b.onclick=()=>{const [d,i]=b.dataset.ds.split("|");wk.training[d].splice(Number(i),1);save();draw()});
    q("[data-tw]").forEach(s=>s.onchange=()=>{const [d,i]=s.dataset.tw.split("|");wk.training[d][i].time=s.value;delete wk.training[d][i].when;save()});
    q("[data-tt]").forEach(s=>s.onchange=()=>{const [d,i]=s.dataset.tt.split("|");wk.training[d][i].type=s.value;save()});
    q("[data-wk]").forEach(b=>b.onclick=()=>{const [d,id]=b.dataset.wk.split("|");const o=S.days[d]=S.days[d]||{};o.kids=o.kids||{};o.kids[id]=!peopleAt(d).some(k=>k.id===id);save();draw()});
    q("[data-wm]").forEach(s=>s.onchange=()=>{const [d,m]=s.dataset.wm.split("|");S.days[d]=S.days[d]||{};S.days[d][m]=s.value;save()});
    q("[data-rg]").forEach(b=>b.onclick=()=>{genWeekFromScratch(start);save();draw()});
    q("[data-alt]").forEach(b=>b.onclick=()=>{const [sid,rid]=[b.dataset.alt.slice(0,b.dataset.alt.lastIndexOf("|")),b.dataset.alt.slice(b.dataset.alt.lastIndexOf("|")+1)];
      const sl=slotFor(sid.slice(0,10),sid.slice(11));setSlotRecipe(sl,rid);draw()});
    q("[data-pb]").forEach(b=>b.onclick=()=>{step--;draw()});
    q("[data-pn]").forEach(b=>b.onclick=()=>{if(step<3){step++;draw()}else{wk.confirmed=true;save();dlg.close();render();toast("Semana planificada")}});
  };
  draw();dlg.addEventListener("close",()=>render(),{once:true});
}

/* ---------- Compra ---------- */
// Pedido guardado: la próxima vez solo hay que repetirlo en Mercadona y cambiar lo que difiere
function orderBlock(l,kind){
  S.orders=S.orders||{};
  const now={};for(const it of l.items)now[it.pid]=it.packs;
  const b=S.orders[kind], name=kind==="mes"?"pedido del mes":"pedido semanal";
  if(!b)return `<div class="guide"><h3>Guarda tu ${name}</h3><p>Hazlo una vez en Mercadona y guárdalo aquí. Las próximas veces repites ese pedido desde "Mis pedidos" de Mercadona y la app te dice solo lo que tienes que cambiar.</p><button class="btn small" data-saveorder="${kind}">Guardar como mi ${name}</button></div>`;
  const add=[],del=[],chg=[];
  for(const [pid,n] of Object.entries(now)){const o=b.items[pid]||0;if(!o)add.push([pid,n]);else if(o!==n)chg.push([pid,o,n])}
  for(const [pid,o] of Object.entries(b.items))if(!now[pid]&&P[pid])del.push([pid,o]);
  const when=longDate(b.savedAt).replace(/^\w+, /,"");
  if(!add.length&&!del.length&&!chg.length)return `<div class="okbox"><b>Igual que tu ${name}</b> del ${esc(when)}. Repítelo tal cual desde "Mis pedidos" en Mercadona.</div>`;
  let h=`<div class="guide"><h3>Repite tu ${name} y cambia esto</h3><p>Abre en Mercadona el pedido del ${esc(when)}, pásalo al carro y haz solo estos ${add.length+del.length+chg.length} cambios:</p><ul>`;
  for(const [pid,n] of add)h+=`<li><span class="add">Añadir</span> ${n} × ${esc(P[pid].name)}</li>`;
  for(const [pid,o,n] of chg)h+=`<li><span class="chg">${n>o?"Subir":"Bajar"}</span> ${esc(P[pid].name)}: de ${o} a ${n}</li>`;
  for(const [pid,o] of del)h+=`<li><span class="del">Quitar</span> ${esc(P[pid].name)} (tenías ${o})</li>`;
  return h+`</ul><button class="btn small" data-saveorder="${kind}">Hecho: guardar este como mi ${name}</button></div>`;
}
// Comparativa: la misma compra del mes en cada supermercado, con la fecha de sus precios. Los que los tienen viejos o incompletos, aparte
const dayTxt=d=>d?shortDate(d.slice(0,10)):"sin fecha";
function compareCard(m){
  const l=monthItems(m);if(!l.items.length)return "";
  const main=mainSuper(),all=compareSupers(l),rows=all.filter(r=>r.ok||r.sid===main),out=all.filter(r=>!r.ok&&r.sid!==main),good=rows.filter(r=>r.ok),best=good[0],mine=rows.find(r=>r.sid===main);
  const nm=r=>esc(superById(r.sid).nombre),mix=cheapestMode()?l.items.reduce((t,i)=>t+i.cost,0):null,mineBad=mine&&!mine.ok;
  const row=r=>`<div class="cmprow ${r===best?"best":""}"><span><b>${nm(r)}</b><small>${r.sid===main?"El tuyo · ":""}precios del ${esc(dayTxt(r.date))}${r.miss?` · ${r.miss} de ${r.n} sin precio`:""}${delivers(r.sid)?"":" · en tu zona, solo en tienda"}</small></span>
      <span class="r"><b>${eur(r.cost)}</b>${r===best?`<small class="okt">La más barata</small>`:""}</span>${r.sid===main&&mix==null?"":`<button class="btn ghost small" data-usesup="${esc(r.sid)}">Comprar en ${nm(r)}</button>`}</div>`;
  const top=rows.slice(0,3);if(mine&&!top.includes(mine))top.push(mine);const rest=rows.filter(r=>!top.includes(r));
  const head=mix!=null?`Repartes la compra entre ${chosenSupers().length} súperes: ${eur(mix)}, sin contar envíos.`:mineBad?`Los precios de ${nm(mine)} ${mine.fresh?"están incompletos":"son del "+esc(dayTxt(mine.date))}: no puedo decirte si te compensa cambiar.`
    :best&&best!==mine&&mine.cost-best.cost>0.5?`En ${nm(best)} te saldría ${eur(mine.cost-best.cost)} más barata que en ${nm(mine)}.`:good.length>1?`${nm(mine)} es donde sale más barata.`:"Ahora mismo no hay otros súperes con precios recientes.";
  return `<div class="card cmp" id="cmpCard"><h2>¿Dónde sale más barata?</h2><p class="small" style="margin:4px 0 8px">La compra de ${esc(mName(m))}, con el mismo menú. ${head}</p>
    ${top.map(row).join("")}${rest.length?`<details class="more"><summary>Ver ${rest.length} más</summary>${rest.map(row).join("")}</details>`:""}
    ${out.length?`<p class="small muted">No comparo ${out.map(r=>`${nm(r)} (${r.fresh?`le faltan ${r.miss} de ${r.n} precios`:`precios del ${esc(dayTxt(r.date))}`})`).join(", ")}.</p>`:""}
    <details class="more"><summary>De dónde salen los precios</summary><p class="small muted">De la web de cada súper, sin envíos. ${rows.length>1?"Los de Mercadona son los de tu zona si has puesto el código postal; los demás, de una zona de Barcelona. ":""}Si el envase es de otro tamaño, calculo lo que costaría la misma cantidad. Lo que un súper no tiene lo cuento al precio de Mercadona.</p></details>
    ${chosenSupers().length>1?`<div class="chips" style="margin-top:8px">${chip("data-strat","principal",!cheapestMode(),"Todo en "+esc(superById(main).nombre))}${chip("data-strat","barato",cheapestMode(),"Cada cosa donde sea más barata")}</div>`:""}</div>`;
}
// Tarjeta «Envío o tienda»: cuánto se paga de envíos este mes según cómo se compre
function shopPlanCard(m){
  const {plans,cur,best,cheapest}=shopPlans(m);if(plans.length<2)return "";
  const curFees=cur?cur.fees:null, save=curFees!=null?curFees-best.fees:0;
  const isBest=cur&&cur.id===best.id;
  return `<details class="card shopplan"><summary><b>${ico("truck")} Envío o tienda</b> <span class="small muted">· ${isBest?"ya usas la mejor opción":save>0.01?`puedes ahorrar ${eur(save)} de envíos`:"compara las opciones"}</span></summary>
    <p class="small muted" style="margin:8px 0">La compra del mes (despensa y congelados) y la de cada semana (fresco) se pueden hacer de forma distinta. Envíos de ${esc(superInfo().nombre||"tu supermercado")} en todo el mes:</p>
    ${plans.map(p=>`<div class="spl ${p.id===best.id?"best":""}"><span><b>${esc(p.t)}</b><small>${esc(p.d)}${p.orders?` · ${p.orders} ${p.orders===1?"pedido":"pedidos"}`:""}${p.trips?` · ${p.trips} ${p.trips===1?"viaje":"viajes"} a la tienda`:""}${p.below?` · <span class="up">${p.below} ${p.below===1?"no llega":"no llegan"} al mínimo</span>`:""}</small>${p.auto?`<small>${p.auto===1?"Una compra no llega":p.auto+" compras no llegan"} a los ${eur(p.min)} de pedido mínimo: esas las haces en tienda.</small>`:""}</span>
      <span class="r"><b>${p.fees?eur(p.fees):"0 €"}</b>${p.id===best.id?`<small class="okt">Recomendada</small>`:p.id===cheapest.id?`<small class="okt">Lo más barato</small>`:""}${cur&&p.id===cur.id?`<small>La tuya</small>`:""}</span>
      ${cur&&p.id===cur.id?"":`<button class="btn ${p.id===best.id?"":"ghost"} small" data-splan="${p.id}">Usar</button>`}</div>`).join("")}
    <p class="small muted" style="margin:8px 0 0">Aquí solo se comparan los envíos: los productos cuestan lo mismo.${chosenSupers().length>1?" Con varios supermercados se cuenta el envío de cada uno.":""}</p></details>`;
}
// Compra en dos bloques fijos: el pedido del mes y el fresco de la semana (quien compra cada semana, solo la semana)
let pedSel=null, pedOpen=false;   // mes del pedido que se ve (null: el que toca) y si su lista está desplegada
const buyMonthly=()=>(S.home.buyMode||"mes")!=="semana";
// El pedido que toca ver: en los días de preparar el mes siguiente, el del siguiente; si no, el del mes que se mira
function pedidoMonth(){
  if(pedSel)return pedSel;
  const cur=todayISO().slice(0,7);
  return month===cur&&typeof monthPrepDate==="function"&&todayISO()>=monthPrepDate(cur)?nextMonthOf(cur):month;
}
// Semana que se ve por defecto: la actual si está en el mes; si no, la primera del plan
function defaultShopWeek(sh){
  const i=sh.weeks.indexOf(weekStartFor(todayISO()));if(i>=0)return String(i);
  const j=sh.weeks.findIndex(s=>!(S.home.start&&addDays(s,6)<S.home.start));return String(Math.max(0,j));
}
const listTitle=(sh,key)=>key==="mes"?"Compra del mes":"Compra de la semana del "+shortDate(sh.weeks[Number(key)]);
// Una lista (la del mes o la de una semana) con su forma de comprar, sus avisos, sus secciones y «Ya lo he comprado»
function shopListHTML(m,sh,key){
  const l=sh.lists[key],wi=key==="mes"?null:Number(key),k=m+"|"+key;
  // Cómo se compra (online, con envío o en tienda) y sus tarifas: plegado, que lo primero es la lista
  let h=`<div class="shopblk" data-blk="${esc(k)}"><details class="shopcfg"><summary><span class="small">${ico(SHOP_ICO[l.mode]||"shopping-cart")} ${esc(SHOP_MODES[l.mode]||"")} · ${l.fee?"envío "+eur(l.fee):"sin envío"}${wi!=null?` · ${esc(DAYS[dow(deliveryDate(sh.weeks[wi]))].toLowerCase())} ${Number(deliveryDate(sh.weeks[wi]).slice(8))}`:""}</span><span class="small muted">Cambiar</span></summary>
    <div class="modes chips">${Object.entries(SHOP_MODES).map(([md,t])=>chip("data-lm",md,l.mode===md,ico(SHOP_ICO[md])+" "+t)).join("")}</div>
  ${l.groups.length>1?`<p class="small muted" style="margin:4px 0">Repartido en ${l.groups.length} supermercados, cada producto donde sale más barato.${l.fee?` Envíos: ${eur(l.fee)}.`:""}</p>`
    :`<p class="small muted" style="margin:4px 0">${l.fee?`Envío: ${eur(l.fee)}`:"Sin envío"}${l.min?` · pedido mínimo ${eur(l.min)}`:""} (tarifa de ${esc(superById((l.groups[0]||{}).sup||mainSuper()).nombre||"tu supermercado")})</p>`}`;
  if(wi!=null)h+=`<p class="small muted" style="margin:0">Llega o se compra el ${esc(longDate(deliveryDate(sh.weeks[wi])))}. Lo que se cocina antes sale de lo que ya hay en casa.</p>`;
  h+=l.mode==="online"?`<p class="shophint">Te enseño los productos de uno en uno: lo abres en la web o app del súper, lo añades al carro y vuelves para el siguiente. También puedes tocar 🛒 en cada producto.</p>`
    :`<p class="shophint">Ordenado por secciones, en el orden en que se suele recorrer el súper: coges todo lo de cada sección de una vez y los congelados al final.</p>`;
  if(l.autoStore)h+=`<div class="infobox">🏪 Con esta compra (${eur(l.cost)}) no llegas al mínimo de ${eur(l.autoStore.min)} para pedirla ${l.autoStore.mode==="online"?"online":"a domicilio"}: te faltan ${eur(l.autoStore.short)}. Te la dejo para <b>comprar en tienda</b>${wi!=null?", o júntala con la compra del mes":""}. <button class="btn ghost small" data-lm="${l.autoStore.mode}">Pedirla ${l.autoStore.mode==="online"?"online":"a domicilio"} igualmente</button></div>`;
  h+=`</details>`;
  if(l.mode==="online"&&l.items.some(it=>prodUrl(it))&&!shopIsDone(m,l))h+=`<button class="btn wide" data-osteps style="margin:8px 0">${ico("shopping-cart")} Hacer el pedido paso a paso</button>`;
  if(l.belowMin){const bg=l.groups.find(g=>g.belowMin);
    h+=`<div class="warnbox">${l.groups.length>1?esc(superById(bg.sup).nombre)+": n":"N"}o llegas al pedido mínimo (${eur(bg.min)}): faltan ${eur(bg.min-bg.cost)}.${wi!=null?` <button class="btn small" data-fillmin>Completar con cosas del mes</button>`:" Pásala a compra en tienda o junta compras."}</div>`}
  {const bg=sh.bags[key]||[];if(bg.length){const done=bg.filter(b=>(S.bags||{})[b.id]).length;
    h+=`<details class="frzcard"><summary><span class="fzi">${ico("snowflake")}</span><span><b>Al llegar: ${bg.length} ${bg.length===1?"bolsa":"bolsas"} para congelar</b><small>${done===bg.length?"✓ Todas hechas":`${done} de ${bg.length} hechas · una bolsa por plato, con su día`}</small></span></summary>
      ${bg.map(b=>{const r=RX[b.rid],on=!!(S.bags||{})[b.id];return `<label class="bag ${on?"done":""}"><input type="checkbox" data-bag="${esc(b.id)}" ${on?"checked":""}>${r?dishImg(r,"s"):prodImg(b.pid)}<span><b>${esc(P[b.pid].name)} · ${P[b.pid].unit==="ud"?fmtQty(b.q,"ud"):fmtQty(kitchenQ(b.q),P[b.pid].unit)}</b><small>Etiqueta: ${esc(DAYS[dow(b.date)])} ${esc(shortDate(b.date))}${r?" · "+esc(r.name):""}</small></span></label>`}).join("")}
      <p class="small muted" style="margin:8px 2px 0">Aplana las bolsas para que se congelen y descongelen antes. La noche antes de cada día te aviso de pasarla a la nevera.</p></details>`}}
  // Por secciones, en el orden en que se recorre la tienda; por defecto solo va abierta la primera sección con cosas por coger
  const multi=l.groups.length>1,AO=aisleOpen[k]=aisleOpen[k]||{};let firstOpen=null;
  for(const g of l.groups){
    const sp=superById(g.sup);
    if(multi)h+=`<div class="suphead"><h2>${esc(sp.nombre)}</h2><b>${eur(g.cost+g.fee)}</b></div>
      <p class="small muted" style="margin:0 0 6px">${g.items.length} productos${g.soloTienda&&l.mode!=="tienda"?" · no reparte en tu zona: en tienda":g.fee?` · envío ${eur(g.fee)}`:""}${g.belowMin?` · <span class="up">no llega al mínimo de ${eur(g.min)}</span>`:""}</p>`;
    const bySec={};for(const it of g.items)(bySec[P[it.pid].sec]=bySec[P[it.pid].sec]||[]).push(it);
    const secs=[...STORE_ORDER,...Object.keys(bySec).filter(s=>!STORE_ORDER.includes(s))].filter(s=>bySec[s]);
    secs.forEach((sec,si)=>{
      const ak=g.sup+"|"+sec,got=bySec[sec].filter(it=>S.checks[checkKey(m,key,it.pid)]).length,full=got===bySec[sec].length;
      if(AO[ak]==null&&!full&&!firstOpen)firstOpen=ak;
      const open=AO[ak]!=null?AO[ak]:ak===firstOpen;
      h+=`<details class="aisle ${full?"full":""}" data-aisle="${esc(ak)}" ${open?"open":""}><summary><h3><span class="secico">${secIco(sec)}</span>${l.mode!=="online"?`<span class="secn">${si+1}</span>`:""}${esc(sec)} <span class="muted small">· ${full?"✓ todo":got?got+" de "+bySec[sec].length:bySec[sec].length}</span></h3></summary>`;
      for(const it of bySec[sec].sort((a,b)=>P[a.pid].name.localeCompare(P[b.pid].name))){
        const ck=checkKey(m,key,it.pid),done=!!S.checks[ck],moved=(S.assign[m]||{})[it.pid]!=null&&key!=="mes";
        const sx=it.sup!=="mercadona"&&PS&&PS.supers[it.sup]?PS.supers[it.sup].productos[it.pid]:null;
        h+=`<label class="item ${done?"done":""}"><input type="checkbox" data-ck="${ck}" ${done?"checked":""}>${prodImg(it.pid)}<span class="t">${it.packs} × ${esc(P[it.pid].name)}<small>${buyTxt(it.pid,it.packs,it.q)}${it.have&&!done?` (ya tienes ${fmtQty(it.have,P[it.pid].unit)} en casa)`:""}${P[it.pid].keep==="congelar"?", para congelar":""}${recurringFor(m).some(r=>r.pid===it.pid&&(r.freq==="semana")===(key!=="mes"))?" · lo compras siempre":""}${(((S.extraBuy||{})[m]||{})[key]||{})[it.pid]?" · te faltaba en la despensa":""}${moved?" · adelantado de la compra del mes":""}${sx?` · ${esc(sx.nombre)}`:""}</small></span><span class="p">${eur(it.cost)}${upTag(it.pid)}</span>${l.mode==="online"&&prodUrl(it)?`<a class="mlink" href="${esc(prodUrl(it))}" target="_blank" rel="noopener" aria-label="Abrir ${esc(P[it.pid].name)} en ${esc(superById(it.sup).nombre||"el súper")}">🛒</a>`:""}</label>`}
      h+=`</details>`});
  }
  if((l.covered||[]).length)h+=`<p class="small muted" style="margin:6px 2px">🧺 No lo compro porque ya lo tienes en casa: ${esc(l.covered.map(x=>P[x.pid].name.toLowerCase()).join(", "))}.</p>`;
  if(!l.items.length&&!(l.covered||[]).length)h+=`<p class="small muted" style="margin:6px 2px">Nada que comprar en esta lista.</p>`;
  // «Ya lo he comprado» y el ticket (que se puede subir siempre, también días después)
  const tks=(S.tickets||[]).filter(t=>t.m===m&&t.list===key),banner=ticketDue().some(x=>x.m===m&&x.key===key);
  if(banner)h+=`<div class="tkban"><span class="ti">${ico("receipt")}</span><span><b>Sube el ticket de esta compra</b><small>Sé lo que has gastado y afino los precios</small></span><button class="btn small" data-tkup>Subir</button><button class="tkx" data-tkskip aria-label="No tengo ticket">✕</button></div>`;
  const tkb=banner?"":`<button class="btn ghost small" data-tkup>${ico("receipt")} ${tks.length?"Subir otro ticket":"Subir el ticket"}</button>`;
  const tki=tks.length?`<span class="small muted">🧾 ${tks.length===1?"Ticket subido":tks.length+" tickets subidos"}: ${eur(tks.reduce((t,x)=>t+x.food,0))} en comida</span>`:"";
  if(l.items.length&&!shopIsDone(m,l))h+=`<button class="btn wide" data-shopdone style="margin:12px 0 6px">${key==="mes"&&l.mode!=="tienda"?"✓ Ya he hecho el pedido":"✓ Ya lo he comprado"}</button><div class="row" style="margin:0 0 4px">${tkb}<button class="btn ghost small" data-sendlist>${ico("share")} Enviar la lista</button></div>`;
  else if(l.items.length||tks.length)h+=`<div class="row" style="margin:10px 0 4px;align-items:center"><span class="small okt" style="color:var(--ok);font-weight:600">✓ Compra hecha</span>${tkb}${tki}</div>`;
  else if(tkb)h+=`<div class="row" style="margin:10px 0 4px">${tkb}</div>`;
  return h+`</div>`;
}
function bindShopList(root,m,sh,key){
  const l=sh.lists[key],wi=key==="mes"?null:Number(key),k=m+"|"+key,q=s=>root.querySelectorAll(s);
  q("[data-lm]").forEach(b=>b.onclick=()=>{S.modes[k]=b.dataset.lm;save();render()});
  q("[data-osteps]").forEach(b=>b.onclick=()=>openOrderSteps(m,l));
  q("[data-sendlist]").forEach(b=>b.onclick=()=>shareList(m,l,listTitle(sh,key)));
  q("[data-shopdone]").forEach(b=>b.onclick=()=>{markShopDone(m,key);render();askTicket(m,key)});
  q("[data-tkup]").forEach(b=>b.onclick=()=>openTicketScan(l.mode!=="tienda",null,{m,key}));
  q("[data-tkskip]").forEach(b=>b.onclick=()=>{S.ticketSkip=S.ticketSkip||{};S.ticketSkip[shopKey(m,key)]=todayISO();save();render()});
  q("[data-fillmin]").forEach(b=>b.onclick=()=>{const r=fillToMinimum(m,wi);render();toast(r.moved.length?(r.ok?"Completado con: ":"No llega del todo. Añadido: ")+r.moved.join(", ").toLowerCase():"No hay nada del mes que se pueda adelantar")});
  q("[data-bag]").forEach(i=>i.onchange=()=>{S.bags=S.bags||{};if(i.checked)S.bags[i.dataset.bag]=todayISO();else delete S.bags[i.dataset.bag];save();render()});
  const AO=aisleOpen[k]||{};q("details[data-aisle]").forEach(d=>d.addEventListener("toggle",()=>{AO[d.dataset.aisle]=d.open}));
  q("[data-ck]").forEach(i=>i.onchange=()=>{S.checkedAt=S.checkedAt||{};const ck=i.dataset.ck;
    if(i.checked){S.checks[ck]=true;S.checkedAt[ck]=todayISO();snapBought(ck,l.items.find(it=>checkKey(m,key,it.pid)===ck))}else{delete S.checks[ck];delete S.checkedAt[ck];if(S.bought)delete S.bought[ck]}
    i.closest(".item").classList.toggle("done",i.checked);save();
    // Lista completa: se pide el ticket
    if(i.checked&&l.items.every(it=>S.checks[checkKey(m,key,it.pid)])&&!(S.tickets||[]).some(t=>t.m===m&&t.list===key))setTimeout(()=>{render();askTicket(m,key)},400)});
}
// El bloque del pedido del mes, según en qué punto está
function pedidoHTML(pm,shP){
  const lm=shP.lists.mes,cur=todayISO().slice(0,7),p=(S.pedido||{})[pm]||null,mn=mName(pm),today=todayISO();
  const prepared=!!p||!!((S.monthPrep||{})[pm]||{}).done||pm<=cur;
  const modeTxt=lm?(SHOP_MODES[lm.mode]||"").toLowerCase():"";
  let h=`<div class="card cblk" id="pedBlk"><div class="cbhead"><h2>Pedido de ${esc(mn)}</h2>${prepared&&modeTxt?`<span class="small muted">${esc(modeTxt)}</span>`:""}</div>`;
  const tot=lm?eur(lm.cost+lm.fee):"",n=lm?lm.items.length:0,see=`<button class="linkbtn" data-ped="open|${pm}">${pedOpen?"Ocultar la lista":"Ver la lista"}</button>`;
  if(!prepared)h+=`<p class="small muted">Se prepara con el menú del mes.</p><button class="btn wide" data-ped="prep|${pm}" style="margin-top:10px">Preparar ${esc(mn)}</button>`;
  else if(!lm||!shP.weeks.some(s=>S.plans[s]))h+=`<p class="small muted">Aún no hay menú de ${esc(mn)}.</p>`;
  else if(p&&p.estado==="guardado")h+=`<p class="small"><span class="pill okp">Guardado ✓</span> Todo en su sitio · ${tot}</p><p class="small" style="margin-top:6px">${see}</p>`;
  else if(p&&(p.estado==="llegado"||(p.estado==="pedido"&&p.entrega&&today>=p.entrega)))h+=`<p class="small"><span class="pill warnp">Ha llegado</span> ${tot} · ${n} productos</p><button class="btn wide" data-ped="guardar|${pm}" style="margin-top:10px">Guardarlo</button><p class="small" style="margin-top:6px">${see}</p>`;
  else if(p&&p.estado==="pedido")h+=`<p class="small"><span class="pill warnp">Llega el ${esc(p.entrega?DAYS[dow(p.entrega)].toLowerCase()+" "+shortDate(p.entrega):"día que elegiste")}</span> ${tot} · ${n} productos</p><button class="btn ghost wide" data-ped="llegado|${pm}" style="margin-top:10px">Ya ha llegado</button><p class="small" style="margin-top:6px">${see}</p>`;
  else if(!n)h+=`<p class="small muted">Este mes no hace falta pedido: lo que aguanta ya lo tienes en casa.</p>`;
  else if(shopIsDone(pm,lm))h+=`<p class="small"><span class="pill okp">Pedido hecho ✓</span> ${tot} · ${n} productos</p>${typeof openGuardarPedido==="function"?`<button class="btn ghost wide" data-ped="guardar|${pm}" style="margin-top:10px">Guardarlo en casa</button>`:""}<p class="small" style="margin-top:6px">${see}</p>`;
  else h+=`<p class="small"><b>${tot}</b> · ${n} productos · lo que aguanta todo el mes</p><button class="btn wide ${pedOpen?"ghost":""}" data-ped="open|${pm}" style="margin-top:10px">${pedOpen?"Ocultar la lista":"Ver y hacer el pedido"}</button>`;
  if(prepared&&pedOpen&&lm&&shP.weeks.some(s=>S.plans[s]))h+=shopListHTML(pm,shP,"mes");
  return h+`</div>`;
}
// «Otras semanas»: las listas de cada semana del mes y el mes anterior o siguiente, en pequeño
function otherWeeksHTML(sh,key){
  const cur=weekStartFor(todayISO()),pm=iso(new Date(Number(month.slice(0,4)),Number(month.slice(5))-2,1)).slice(0,7),nm=nextMonthOf(month);
  const ws=sh.weeks.map((s,i)=>[s,i]).filter(([s])=>!(S.home.start&&addDays(s,6)<S.home.start)&&S.plans[s]);
  return `<div class="owk"><span class="small muted">Otras semanas</span><div class="owkc">
    <button class="chip" data-owm="${pm}" aria-label="${esc(monthName(pm))}">‹ ${esc(mName(pm))}</button>
    ${ws.map(([s,i])=>{const l=sh.lists[String(i)],done=l&&shopIsDone(month,l);return chip("data-oww",String(i),key===String(i),`${s===cur?"Esta semana":Number(s.slice(8))+"–"+esc(shortDate(addDays(s,6)))}${done?" ✓":""}`)}).join("")}
    ${buyMonthly()?"":chip("data-oww","mes",key==="mes","Despensa del mes")}
    <button class="chip" data-owm="${nm}" aria-label="${esc(monthName(nm))}">${esc(mName(nm))} ›</button></div></div>`;
}
function renderCompra(){
  // Llegar con listSel="mes" (avisos, preparar el mes…) quiere decir: el pedido de ese mes, desplegado
  if(listSel==="mes"&&buyMonthly()){pedSel=month;pedOpen=true;listSel=null}
  const sh=shopping(month),monthly=buyMonthly();
  if(listSel==null||(listSel!=="mes"&&!sh.lists[listSel]))listSel=defaultShopWeek(sh);
  const key=listSel,hasPlan=sh.weeks.some(s=>S.plans[s]);
  let h=`<section class="view compra">${viewHead(monthName(month),"Tu *compra*")}`;
  let pm=null,shP=null;
  if(monthly){pm=pedidoMonth();shP=pm===month?sh:shopping(pm);h+=pedidoHTML(pm,shP)}
  // La lista de la semana (o la despensa del mes, para quien compra cada semana)
  const l=sh.lists[key];
  if(!hasPlan||!l)h+=`<div class="card cblk"><h2>${monthly?"Fresco de la semana":"Compra de la semana"}</h2><p class="small muted" style="margin:6px 0 10px">Aún no hay menú en ${esc(monthName(month))}: planifica alguna semana y aquí aparecerá la compra.</p><button class="btn ghost small" id="goMenu">Ir al mes</button></div>`;
  else{
    const ws=key==="mes"?null:sh.weeks[Number(key)],isCur=ws===weekStartFor(todayISO());
    const title=key==="mes"?"Despensa del mes":monthly?(isCur?"Fresco de esta semana":"Fresco · semana del "+shortDate(ws)):(isCur?"Compra de esta semana":"Compra · semana del "+shortDate(ws));
    const left=l.items.filter(it=>!S.checks[checkKey(month,key,it.pid)]).length;
    h+=`<div class="card cblk"><div class="cbhead"><h2>${esc(title)}</h2><span class="small muted">${esc((SHOP_MODES[l.mode]||"").toLowerCase())}</span></div>
      <p class="small muted" style="margin:2px 0 6px">${!l.items.length?"Nada que comprar":left?`Te quedan ${left} ${left===1?"cosa":"cosas"} · ${eur(l.cost+l.fee)}`:"Todo comprado · "+eur(l.cost+l.fee)}</p>`;
    // Quien compra cada semana: la semana en que toca, también la despensa del mes
    if(!monthly&&key!=="mes"&&Number(key)===mesWeek(sh.weeks)){const lm=sh.lists.mes;if(lm&&lm.items.length&&!shopIsDone(month,lm))h+=`<div class="infobox">🥫 Esta semana toca también la despensa del mes: ${lm.items.length} productos · ${eur(lm.cost+lm.fee)} <button class="btn ghost small" data-oww="mes">Verla</button></div>`}
    h+=shopListHTML(month,sh,key)+`</div>`;
  }
  h+=otherWeeksHTML(sh,key);
  if(hasPlan)h+=compareCard(pm||month);
  // Todo lo secundario, plegado
  h+=`<details class="card cmore"><summary><b>Más opciones</b> <span class="small muted">· compartir, envíos, gasto y precios</span></summary>
    <p class="small muted" style="margin:10px 0 0">${priceLine()}</p>`;
  if(servidorOn())h+=`<button class="btn ghost small" id="shareMenuC" style="margin-top:10px">${ico("users")} ${S.share?"Compartida con alguien de casa":"Compartir con alguien de casa"}</button>`;
  if(monthly&&shP){const lm=shP.lists.mes;if(lm&&lm.items.length&&lm.groups.length===1&&lm.groups[0].sup==="mercadona")h+=orderBlock(lm,"mes")}
  if(l&&key!=="mes"&&l.items.length&&l.groups.length===1&&l.groups[0].sup==="mercadona")h+=orderBlock(l,"semana");
  h+=shopPlanCard(pm||month)+recurringHTML(pm||month);
  h+=`<p class="small" style="margin:12px 0 0"><button class="linkbtn" id="tkLoose">¿Compra improvisada o de otro súper? Sube su ticket</button></p>`;
  // Gasto y resumen
  const spentRow=(m,k,lab,lst)=>{const tkf=Math.round((S.tickets||[]).filter(t=>t.m===m&&t.list===k).reduce((s,t)=>s+(Number(t.food)||0),0)*100)/100,sk=m+"|"+k;   // lo apuntado a mano se suma a los tickets (no los sustituye)
    return `<div class="spend"><span class="small muted"><b>${esc(lab)}</b> · ${tkf?`Con los tickets: ${eur(tkf)} en comida. Apunta solo lo que pagaste sin ticket: se suma.`:`Apunta lo que pagaste sin ticket para comparar con lo previsto (${eur(lst.cost+lst.fee)}).`}</span><input type="number" min="0" step="0.01" data-spent="${esc(sk)}" value="${S.spent[sk]??""}" placeholder="0,00" aria-label="Pagado sin ticket: ${esc(lab)}"></div>`};
  h+=`<details class="card more2"><summary><b>${ico("chart-bar")} Gasto y resumen</b> <span class="small muted">· lo pagado, tickets y presupuesto</span></summary>
    <div class="card"><h2>Lo que he pagado</h2>${monthly&&shP&&shP.lists.mes?spentRow(pm,"mes","Pedido de "+mName(pm),shP.lists.mes):""}${l?spentRow(month,key,key==="mes"?"Despensa del mes":"Semana del "+shortDate(sh.weeks[Number(key)]),l):""}</div>
    <p class="small muted">Básicos (aceite, sal, especias): ${eur(Number(S.home.budget.basics))}.${sh.extrasTotal?` Platos fijos sin receta: ${eur(sh.extrasTotal)}.`:""}</p>
    ${spendingHTML(month)}<div class="card">${reviewHTML(monthReview(month),false)}</div>`;
  const wb=weekBudget(month);
  h+=`<div class="card"><h2>${budgetSet()?"Presupuesto por semana":"Gasto previsto por semana"}</h2><table class="wtable">${sh.weeks.map((s,i)=>S.home.start&&addDays(s,6)<S.home.start?"":`<tr><td>Semana del ${shortDate(s)}${i===mesWeek(sh.weeks)?" (con la compra del mes)":""}</td><td class="${budgetSet()&&sh.perWeek[i]>wb?"up":""}">${eur(sh.perWeek[i])}${budgetSet()?" / "+eur(wb):""}</td></tr>`).join("")}</table></div></details></details>`;
  main.innerHTML=h+`</section>`;
  // Enlaces
  document.getElementById("goMenu")?.addEventListener("click",()=>{tab="menu";render();scrollTo(0,0)});
  main.querySelectorAll("[data-ped]").forEach(b=>b.onclick=()=>{const [a,m]=b.dataset.ped.split("|");
    if(a==="prep"){if(typeof openMonthPrep==="function")openMonthPrep(m)}
    else if(a==="open"){pedOpen=!pedOpen;pedSel=m;render();if(pedOpen)document.getElementById("pedBlk")?.scrollIntoView({block:"start",behavior:"smooth"})}
    else if(a==="guardar"||a==="llegado")pedidoLlegado(m)});
  main.querySelectorAll("[data-oww]").forEach(b=>b.onclick=()=>{listSel=b.dataset.oww;render()});
  main.querySelectorAll("[data-owm]").forEach(b=>b.onclick=()=>{month=b.dataset.owm;pedSel=month;pedOpen=false;listSel=null;render();scrollTo(0,0)});
  main.querySelectorAll(".shopblk").forEach(el=>{const v=el.dataset.blk,i=v.indexOf("|"),m=v.slice(0,i),k=v.slice(i+1);bindShopList(el,m,m===month?sh:shP,k)});
  document.getElementById("shareMenuC")?.addEventListener("click",openShareMenu);
  document.getElementById("tkLoose")?.addEventListener("click",()=>openTicketScan(false,null,{m:todayISO().slice(0,7),key:"suelta"}));
  main.querySelectorAll("[data-splan]").forEach(b=>b.onclick=()=>{const p=SHOP_PLANS.find(x=>x.id===b.dataset.splan),pm2=pm||month;
    S.home.shop.monthMode=p.month;S.home.shop.weekMode=p.week;for(const k of Object.keys(S.modes))if(k.startsWith(pm2+"|"))delete S.modes[k];
    save();render();toast("Hecho: "+p.t.toLowerCase())});
  main.querySelectorAll("[data-usesup]").forEach(b=>b.onclick=()=>{const undo=useSuper(b.dataset.usesup);render();
    toastAction(`Lista con los precios de ${superById(mainSuper()).nombre}: ${eur(monthItems(pm||month).items.reduce((t,i)=>t+i.cost,0))} en ${mName(pm||month)}`,"Deshacer",()=>{undo();render()})});
  main.querySelectorAll("[data-strat]").forEach(b=>b.onclick=()=>{S.home.shop.strategy=b.dataset.strat;save();render();toast(b.dataset.strat==="barato"?"Cada producto, donde sale más barato":"Todo en "+superById(mainSuper()).nombre)});
  main.querySelectorAll("[data-spent]").forEach(i=>i.onchange=()=>{const v=i.value,sk=i.dataset.spent;if(v==="")delete S.spent[sk];else S.spent[sk]=Number(v);save()});
  main.querySelectorAll("[data-saveorder]").forEach(b=>b.onclick=()=>{const kind=b.dataset.saveorder,lst=kind==="mes"?(shP||sh).lists.mes:l;if(!lst)return;const items={};for(const it of lst.items)items[it.pid]=it.packs;S.orders[kind]={items,savedAt:todayISO()};save();render();toast("Pedido guardado")});
  bindReview(main);bindSpending();bindRecurring();
}

/* ---------- Recetas ---------- */
// Recetas por tandas: pintar las 500 de golpe pesa en móviles modestos
let recLimit=36;
let aisleOpen={};   // secciones de la compra abiertas o cerradas (mientras la app está abierta)
function renderRecetas(){
  const a=me();
  const fl={todas:"Todas",fav:"Favoritas",nuevas:"Sin probar",no:"Descartadas",c:"⚡ Hidratos",l:"🥗 Ligeras",kid:"Gustan a niños"};
  if(R.some(r=>r.cap))fl.guarreo="🍔 Caprichos";
  fl.faciles="👌 Fáciles";
  fl.d_vegano="🌱 Veganas";fl.d_vege="🥚 Vegetarianas";
  if(R.some(r=>r.small))fl.pequenas="🥐 Desayunos y meriendas";
  for(const pk of [...new Set(R.filter(r=>r.pack).map(r=>r.pack))])if(SHOP["pack_"+pk])fl["pack_"+pk]=SHOP["pack_"+pk].ico+" "+SHOP["pack_"+pk].t.replace("Pack ","");
  if(R.some(r=>r.sug))fl.comunidad="💡 De la comunidad";
  for(const k of S.home.apps)fl[k]=APP[k];
  let h=`<section class="view">${viewHead(R.filter(hasPhoto).length+" recetas","Tus *recetas*")}${recipeSuggestOn()?`<button class="btn ghost small" id="sugRec" style="margin:4px 0 10px">💡 Sugerir una receta</button>`:""}<div class="field"><input type="text" id="rq" placeholder="Buscar receta o ingrediente" value="${esc(recSearch)}"></div><div class="filters">`+Object.entries(fl).map(([k,v])=>`<button class="btn ${recFilter===k?"":"ghost"} small" data-f="${k}">${v}</button>`).join("")+`</div>`;
  const ms=S.mySug||[];
  if(ms.length)h+=`<details class="card" style="margin-top:0"><summary><b>Mis recetas sugeridas</b> <span class="small muted">(${ms.length})</span></summary>${ms.slice().reverse().map(x=>`<div class="fixed"><span><b>${esc(x.name)}</b><small>${x.code} · ${x.status==="aprobada"?"✅ Aprobada y publicada":"⏳ Enviada el "+esc(shortDate(x.at))+", pendiente de revisar"}</small></span>${x.status==="aprobada"&&x.rid&&RX[x.rid]?`<button class="btn ghost small" data-open="${x.rid}">Ver</button>`:""}</div>`).join("")}</details>`;
  const qn=recSearch.toLowerCase();
  const tried=new Set(S.ratings.map(x=>x.rid));
  const list=R.filter(r=>{
    if(!hasPhoto(r))return false;
    if(qn&&!(r.name.toLowerCase().includes(qn)||r.ing.some(([p])=>P[p].name.toLowerCase().includes(qn))))return false;
    const dp=dishPref(a,r.id);
    if(recFilter.startsWith("pack_"))return r.pack===recFilter.slice(5);
    if(recFilter==="guarreo")return r.cap;
    if(recFilter==="faciles")return r.diff==="facil";
    if(recFilter==="d_vegano")return recipeDiet(r)==="vegano";
    if(recFilter==="d_vege")return ["vegano","vege"].includes(recipeDiet(r));
    switch(recFilter){case "pequenas":return r.small;case "comunidad":return !!r.sug;case "fav":return dp>=1.5;case "nuevas":return !tried.has(r.id);case "no":return dp<=-1;case "c":return r.type==="c";case "l":return r.type==="l";case "kid":return r.kid;case "todas":return true;default:return r.vars.some(v=>v.app===recFilter)}
  });
  if(recFilter.startsWith("pack_")&&SHOP[recFilter]){const on=packsOn().includes(recFilter.slice(5)),v=SHOP[recFilter];
    h+=`<div class="infobox"><b>${v.ico} ${esc(v.t)}</b> · ${esc(v.d)}. ${on?"Sus platos salen en tu menú.":"Gratis. Al añadirlo, sus platos pueden salir en tu menú."} <button class="btn ${on?"ghost":""} small" id="packTog">${on?"Quitar de mi menú":"Añadir a mi menú"}</button></div>`}
  h+=`${recFilter!=="todas"||qn?`<p class="small muted">${list.length} ${list.length===1?"receta":"recetas"}</p>`:""}<div class="rgrid">`;
  for(const r of list.slice(0,recLimit)){const dp=dishPref(a,r.id),can=!!variantFor(r);
    if(!hasPack(r)&&recFilter!=="pack_"+r.pack){h+=`<button class="rtile locked" data-lockpack="${r.pack}"><span class="rtimg">${dishImg(r,"m")}<span class="lock">${SHOP["pack_"+r.pack]?SHOP["pack_"+r.pack].ico+" "+esc(SHOP["pack_"+r.pack].t):"Pack"}</span></span><span class="rtt"><b>${esc(r.name)}</b><small>Gratis: añade el pack a tu menú</small></span></button>`;continue}
    h+=`<button class="rtile ${dp<=-1||!can?"no":""}" data-open="${r.id}"><span class="rtimg">${dishImg(r,"m")}${dp>=1.5?`<span class="rtfav">❤️</span>`:""}<span class="rtbad"><span>⏱ ${recipeTime(r)}′</span>${r.kcal?`<span>🔥 ${r.kcal}</span>`:""}</span></span>
      <span class="rtt"><b>${r.sug?"💡 ":""}${esc(r.name)}</b><small>${r.prot||"?"} g proteína · ${r.type==="c"?"con hidratos":"ligera"}${!can?" · no tienes el aparato":""}${dp<=-1?" · descartada":""}</small></span></button>`;continue;
    h+=`<button class="rcard ${dp<=-1||!can?"no":""}" data-open="${r.id}">${dishImg(r,"s")}<span class="t"><b>${dp>=1.5?"❤️ ":""}${r.sug?"💡 ":""}${esc(r.name)}</b><small>${recipeTime(r)} min · ${r.prot||"?"} g proteína${r.kcal?" · "+r.kcal+" kcal":""}${!can?" · no tienes el aparato":""}${dp<=-1?" · descartada":""}</small></span><span class="pill ${r.type==="c"?"carga":"ligera"}">${r.type==="c"?"⚡":"🥗"}</span></button>`}
  main.innerHTML=h+`</div>${list.length>recLimit?`<button class="btn ghost wide" id="recMore" style="margin:14px 0">Ver más recetas (${list.length-recLimit})</button>`:""}</section>`;
  document.getElementById("recMore")?.addEventListener("click",()=>{recLimit+=36;const y=scrollY;render();scrollTo(0,y)});
  main.querySelectorAll("[data-lockpack]").forEach(b=>b.onclick=()=>{recFilter="pack_"+b.dataset.lockpack;recSearch="";recLimit=36;render();scrollTo(0,0)});
  document.getElementById("packTog")?.addEventListener("click",()=>{const pk=recFilter.slice(5),on=packsOn();S.packs=on.includes(pk)?on.filter(x=>x!==pk):[...on,pk];save();
    redoScreen(()=>toast(S.packs.includes(pk)?"Pack añadido: sus platos ya pueden salir en tu menú":"Pack quitado de tu menú"))});
  main.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{recFilter=b.dataset.f;recLimit=36;render()});
  document.getElementById("sugRec")?.addEventListener("click",openSuggestRecipe);
  const rq=document.getElementById("rq");rq.oninput=()=>{recSearch=rq.value;recLimit=36;clearTimeout(rq._t);rq._t=setTimeout(()=>{render();const x=document.getElementById("rq");x.focus();x.setSelectionRange(x.value.length,x.value.length)},250)};
  bindOpen();
}

/* ---------- Cambios planificados (vacaciones, cambios de turno, imprevistos) ---------- */
const CHANGE_TYPES={vacaciones:"Vacaciones",turno:"Cambio de turno",imprevisto:"Imprevisto",otro:"Otro"};
function changesHTML(p){
  const list=(p.changes||[]).filter(c=>c.to>=todayISO()).sort((a,b)=>a.from.localeCompare(b.from));
  const past=(p.changes||[]).length-list.length;
  return `<h3 style="margin-top:14px">Cambios planificados</h3>
    ${list.length?list.map(c=>`<div class="fixed"><span><b>${esc(CHANGE_TYPES[c.type]||"Cambio")}: ${c.with?"está contigo":"no está"}</b><small>Del ${esc(shortDate(c.from))} (${c.fromMeal==="cena"?"cena":"comida"}) al ${esc(shortDate(c.to))} (${c.toMeal==="comida"?"comida":"cena"})${c.note?" · "+esc(c.note):""}</small></span><button class="btn ghost small" data-delch="${p.id}|${c.id}">Quitar</button></div>`).join(""):`<p class="small muted">Ninguno. Úsalos para vacaciones, cambios de turno o imprevistos.</p>`}
    ${past?`<p class="small muted">${past} ${past===1?"cambio pasado":"cambios pasados"} guardados.</p>`:""}
    <button class="btn ghost small" data-addch="${p.id}">+ Planificar un cambio</button>`;
}
function openChange(pid){
  const p=S.people.find(x=>x.id===pid);
  showDialog(`<div class="mod">${closeBtn}<h2>Planificar un cambio</h2><p class="small muted">${esc(personName(p))} · manda sobre su turno normal durante esas fechas.</p>
    <div class="field"><label>¿Qué es?</label><div class="chips">${Object.entries(CHANGE_TYPES).map(([k,t],i)=>chip("data-cht",k,i===0,t)).join("")}</div></div>
    <div class="field"><label>Durante esas fechas</label><div class="chips">${chip("data-chw","1",true,"Está conmigo")}${chip("data-chw","0",false,"No está conmigo")}</div></div>
    <div class="row"><div class="field" style="flex:1.3"><label for="chF">Desde</label><input type="date" id="chF" value="${todayISO()}"></div>
      <div class="field" style="flex:1"><label for="chFm">Empieza con</label><select id="chFm"><option value="comida">la comida</option><option value="cena">la cena</option></select></div></div>
    <div class="row"><div class="field" style="flex:1.3"><label for="chT">Hasta</label><input type="date" id="chT" value="${addDays(todayISO(),6)}"></div>
      <div class="field" style="flex:1"><label for="chTm">Termina después de</label><select id="chTm"><option value="cena">cenar</option><option value="comida">comer</option></select></div></div>
    <div class="field"><label for="chN">Nota (opcional)</label><input type="text" id="chN" placeholder="Por ejemplo, vacaciones de verano"></div>
    <div class="actions"><button class="btn wide" id="chOk">Guardar cambio</button></div></div>`);
  let type="vacaciones",withMe=true;
  dlg.querySelectorAll("[data-cht]").forEach(b=>b.onclick=()=>{type=b.dataset.cht;dlg.querySelectorAll("[data-cht]").forEach(x=>x.setAttribute("aria-pressed",x===b))});
  dlg.querySelectorAll("[data-chw]").forEach(b=>b.onclick=()=>{withMe=b.dataset.chw==="1";dlg.querySelectorAll("[data-chw]").forEach(x=>x.setAttribute("aria-pressed",x===b))});
  dlg.querySelector("#chOk").onclick=()=>{
    const from=dlg.querySelector("#chF").value,to=dlg.querySelector("#chT").value;
    if(!from||!to||to<from){toast("Revisa las fechas: el final no puede ser antes del inicio");return}
    p.changes=p.changes||[];p.changes.push({id:uid("c"),type,with:withMe,from,to,fromMeal:dlg.querySelector("#chFm").value,toMeal:dlg.querySelector("#chTm").value,note:dlg.querySelector("#chN").value.trim()});
    save();for(const s of Object.keys(S.plans))if(addDays(s,6)>=from&&s<=to)ensureWeek(s);save();
    dlg.close();render();toast("Cambio guardado: el menú y la compra ya lo tienen en cuenta");
  };
}

/* ---------- Perfil ---------- */
let calMonth=null;
// Calendario del mes con los días que cada hijo está contigo (tocar un día lo cambia)
function kidCalendar(k){
  const m=calMonth||month, [y,mm]=m.split("-").map(Number);
  const first=iso(new Date(y,mm-1,1)), n=new Date(y,mm,0).getDate();
  let days=0,h=`<div class="row" style="margin-top:12px"><b>Calendario de ${esc(personName(k))}</b><span class="spacer"></span><button class="btn ghost small" data-cal="-1" aria-label="Mes anterior">‹</button><span class="small" style="text-transform:capitalize">${monthName(m)}</span><button class="btn ghost small" data-cal="1" aria-label="Mes siguiente">›</button></div>
  <div class="cal">${DSHORT.map(d=>`<span class="cal-h">${d.slice(0,1)}</span>`).join("")}${"<span></span>".repeat(dow(first))}`;
  for(let i=0;i<n;i++){const d=addDays(first,i),on=peopleAt(d).includes(k),ov=((S.days[d]||{}).kids||{})[k.id]!=null||!!changeFor(k,d);if(on)days++;
    h+=`<button class="cal-d ${on?"on":""} ${isHoliday(d)?"hol":""} ${ov?"ov":""}" data-kcal="${k.id}|${d}" title="${esc(longDate(d))}${isHoliday(d)?" · "+esc(holidayName(d)):""}">${i+1}</button>`}
  return h+`</div><div class="small muted">${days} días este mes · toca un día para cambiarlo${Object.keys(S.days).some(d=>d.startsWith(m)&&((S.days[d].kids||{})[k.id]!=null))?" · los días con borde los has cambiado tú":""}</div>`;
}
function knowHTML(p){
  const ings=Object.entries(p.tastes.ing).filter(([pid])=>P[pid]);
  const by=v=>ings.filter(([,x])=>Number(x)===v||(v===1&&Number(x)===2));
  const src=k=>p.tastes.src[k]?`<span class="src"> · ${esc(p.tastes.src[k])}</span>`:"";
  const ichips=list=>list.length?`<div class="chips">${list.map(([pid,v])=>`<span class="chip t${v}">${v==2?"❤️ ":""}${esc(P[pid].name)} <button class="reset" data-unI="${p.id}|${pid}" aria-label="Quitar" style="border:0;background:none;padding:0 0 0 4px">✕</button></span>`).join("")}</div>`:`<p class="small muted">Nada todavía.</p>`;
  const dishes=Object.entries(p.tastes.dish).filter(([rid])=>RX[rid]);
  const dl=v=>dishes.filter(([,x])=>v>0?x>=1:x<=-1);
  const dchips=list=>list.length?list.map(([rid])=>`<div class="fixed"><span><b>${esc(RX[rid].name)}</b><small>${esc(p.tastes.src["d:"+rid]||"")}</small></span><button class="btn ghost small" data-unD="${p.id}|${rid}">Quitar</button></div>`).join(""):`<p class="small muted">Nada todavía.</p>`;
  const lr=learned(p), y=isMe(p);
  const le=y?"te":"le", Le=y?"Te":"Le", puede=y?"puedes":"puede";
  const al=p.allergies||[];
  return `<div class="know">
    <div class="row" style="justify-content:space-between"><h3 style="margin:0">${DIETS[dietOf(p)][0]} ${esc(DIETS[dietOf(p)][1])}</h3><button class="btn ghost small" data-edit="dieta">Cambiar dieta</button></div>
    <h3>⚠️ Alergias e intolerancias</h3>${al.length?`<div class="chips">${al.map(a=>`<span class="pill carga">${esc(ALLERGENS[a])}</span>`).join("")}</div>`:`<p class="small muted">Ninguna indicada.</p>`}
    ${algNote(p)}
    <h3>🚫 No ${puede} comer</h3>${ichips(by(-9))}
    <h3>👎 Ingredientes que no ${le} gustan</h3>${ichips(by(-1))}
    <h3>❤️ Ingredientes que ${le} gustan</h3>${ichips(by(1))}
    <h3>Platos que ${le} gustan</h3>${dchips(dl(1))}
    <h3>Platos que no ${le} gustan</h3>${dchips(dl(-1))}
    ${lr.length?`<h3>He notado que…</h3>${lr.map(x=>`<div class="fixed"><span><b>${x.v>0?Le+" gusta":"No "+le+" gusta"} ${esc(P[x.pid].name.toLowerCase())}</b><small>${esc(x.src)}</small></span><span><button class="btn small" data-lok="${p.id}|${x.pid}|${x.v}">Es así</button> <button class="btn ghost small" data-lno="${p.id}|${x.pid}">No</button></span></div>`).join("")}`:""}
    <p class="small muted">${S.ratings.filter(x=>x.who===p.id).length} valoraciones hasta ahora.</p>
    <button class="btn ghost small" data-edit="gustos:${p.id}">Editar alergias e ingredientes</button></div>`;
}
let accOpen=new Set();
// Apartado desplegable del Perfil (recuerda si estaba abierto)
const acc=(id,ic,title,sub,body)=>`<details class="acc" data-acc="${id}" ${accOpen.has(id)?"open":""}><summary><span class="ico">${ICONS[ic]?ico(ic):ic}</span><span class="tx">${title}${sub?`<small>${esc(sub)}</small>`:""}</span></summary><div class="accbody">${body}</div></details>`;
// Una línea con lo esencial de cada persona (para su tarjeta en Perfil)
function personLine(p){
  const al=(p.allergies||[]).length,pr=(p.presence||{}).type;
  return [p.ageRange?ageLabel(p.ageRange)+" años":p.kind==="nino"&&p.age?p.age+" años":p.kind==="adulto"?"adulto":"",
    DIETS[dietOf(p)][1].toLowerCase(),al?al+(al===1?" alergia":" alergias"):"sin alergias",
    !isMe(p)?{siempre:"siempre en casa",alternas:"semanas alternas",findes:"fines de semana alternos",dias:"algunos días",manual:"lo marcas cada semana"}[pr||"siempre"]:"",
    p.trains?"hace deporte":""].filter(Boolean).join(" · ");
}
// Ficha de una persona: todo lo suyo en un solo sitio, en 3 pestañas
let personTab="comida";
function openPerson(pid){
  const p=S.people.find(x=>x.id===pid);if(!p)return;
  const draw=()=>{
    const RV={2:"❤️",1:"👍",rare:"🙂","-1":"👎"},hist=historyOf(p,20),y=isMe(p);
    let body="";
    if(personTab==="comida")body=knowHTML(p)+`<details style="margin-top:12px"><summary class="small"><b>Historial</b> <span class="muted">(${hist.length} ${hist.length===1?"comida reciente":"comidas recientes"})</span></summary>
      ${hist.length?`<table class="wtable">${hist.map(x=>`<tr><td>${DSHORT[dow(x.date)]} ${shortDate(x.date)} · ${x.meal}</td><td style="text-align:left;padding-left:8px">${esc(x.name)}${x.note?` <span class="small muted">${esc(x.note)}</span>`:""}</td><td>${x.v!=null?RV[x.v]:""}</td></tr>`).join("")}</table>`:`<p class="small muted">Aún no hay comidas pasadas.</p>`}</details>`;
    if(personTab==="cuando"){
      if(y)body=`<p class="small">Tú estás siempre en casa para el menú. Lo que cambia de cada día (comes fuera, no cocinas…) se marca en el Menú tocando «Cambiar este día».</p>${smallSummary(p)}<button class="btn ghost small" data-edit="familia">Cambiar desayunos, almuerzos y meriendas</button>`;
      else body=(comedorKids().includes(p)?comedorCard(p):"")+presenceEditor(p)+`${smallSummary(p)}<button class="btn ghost small" data-edit="familia" style="margin-top:4px">Desayunos, almuerzos y meriendas</button>${kidCalendar(p)}${changesHTML(p)}`}
    if(personTab==="deporte"){
      const ad=p.kind==="adulto";
      body=`${ad?`<h3>Objetivos</h3><p class="small">${esc(p.goals.map(g=>GOALS[g][0]).join(", ")||"Sin indicar")}</p><button class="btn ghost small" data-edit="objetivos:${p.id}">Cambiar objetivos</button>`:""}
        <h3 style="margin-top:14px">Deporte</h3><p class="small">${p.trains?esc(p.sports.map(s=>SPORTS[s]).join(", ")||"Hace deporte")+" · "+Object.values(p.train||{}).flat().length+" sesiones a la semana":(y?"No entrenas":"No hace deporte")}</p>
        <button class="btn ghost small" data-edit="entreno:${p.id}">${p.trains?"Cambiar días y horas":"Indicar deporte"}</button>`}
    const inv=!y&&p.kind==="adulto"&&servidorOn();
    showDialog(`<div class="mod person">${closeBtn}<div class="row" style="gap:12px;align-items:center"><span class="pav">${esc((p.name||"?").trim().charAt(0).toUpperCase())}</span><div><h2 style="margin:0">${esc(y?(p.name||"Tú"):personName(p))}</h2><div class="small muted">${esc(personLine(p))}</div></div></div>
      ${inv?`<button class="btn ghost small" data-invite="${esc(p.id)}" style="margin:10px 0 0">${ico("mail-forward")} ${p.joined?"Reenviar invitación":"Que rellene sus preferencias"}</button>`:""}
      <div class="segtab" role="tablist" style="margin-top:12px">${[["comida","Comida"],["cuando",y?"Comidas del día":"Cuándo está"],["deporte","Deporte y objetivos"]].map(([k,t])=>`<button role="tab" data-ptab="${k}" aria-selected="${personTab===k}">${t}</button>`).join("")}</div>
      <div class="pbody">${body}</div></div>`,true);
    dlg.querySelectorAll("[data-ptab]").forEach(b=>b.onclick=()=>{personTab=b.dataset.ptab;draw()});
    bindPersonStuff(dlg,draw);bindComedorCards(dlg,draw);
    if(personTab==="cuando"&&!y){const sy=dlg.scrollTop;bindPresence(dlg,p,()=>{draw();dlg.scrollTop=sy})}
  };
  draw();
}
// Cuándo está contigo (custodia) y qué comidas hace en casa: se cambia en su ficha, sin ir a otra pantalla
const PTYPES=[["siempre","Siempre"],["alternas","Semanas alternas"],["findes","Fines de semana alternos"],["dias","Días concretos"],["manual","Lo marco cada semana"]];
function presenceEditor(k){
  const pr=k.presence||{type:"siempre"},aw=k.away||{};
  let h=`<div class="field"><label>¿Cuándo está contigo?</label><div class="chips">${PTYPES.map(([v,t])=>chip("data-pp",v,pr.type===v,t)).join("")}</div></div>`;
  if(pr.type==="alternas"||pr.type==="findes"){const t=turnInfo(pr);
    h+=`<div class="field"><label>Un día en que empieza su turno contigo (el día del cambio)</label><input type="date" data-pf="anchor" value="${esc(t.anchor)}"></div>
      <div class="row"><div class="field" style="flex:1"><label>Ese día llega para</label><select data-pf="arrive"><option value="comida" ${t.arrive==="comida"?"selected":""}>la comida</option><option value="cena" ${t.arrive==="cena"?"selected":""}>la cena</option></select></div>
      <div class="field" style="flex:1"><label>El último día se va</label><select data-pf="leave"><option value="cena" ${t.leave==="cena"?"selected":""}>después de cenar</option><option value="comida" ${t.leave==="comida"?"selected":""}>después de comer</option></select></div></div>
      <div class="okbox small">${esc(turnText(k))}</div>`}
  if(pr.type==="dias")h+=`<div class="field"><label>Días que está contigo</label>${dayPills("data-pday",pr.days||[])}</div>`;
  if(pr.type!=="manual")h+=`<div class="field"><label>Cuando está contigo, ¿qué comidas hace en casa?</label>
    <table class="mealgrid"><tr><th></th>${DSHORT.map(d=>`<th>${d}</th>`).join("")}</tr>
    ${["comida","cena"].map(m=>`<tr><td>${m==="comida"?"Comida":"Cena"}</td>${DSHORT.map((_,i)=>{const home=!(aw[m]||[]).includes(i);return `<td><button type="button" class="mg" data-paway="${m}|${i}" aria-pressed="${home}" aria-label="${m} ${DAYS[i]}: ${home?"en casa":"fuera"}">${home?"✓":""}</button></td>`}).join("")}</tr>`).join("")}</table>
    <div class="chips" style="margin-top:8px">${chip("data-pawq","cole",(aw.comida||[]).join()==="0,1,2,3,4"&&!(aw.cena||[]).length,k.kind==="nino"?"Come en el cole entre semana":"Entre semana solo cena")}${chip("data-pawq","todo",!(aw.comida||[]).length&&!(aw.cena||[]).length,"Todas en casa")}</div>
    <label class="row small" style="margin-top:6px"><input type="checkbox" data-pf="awayhol" ${k.awayHolidays?"":"checked"} style="width:auto"> Los festivos come en casa</label></div>`;
  return h;
}
function bindPresence(root,k,redraw){
  const done=()=>{k.mealsSet=true;save();replanFrom(todayISO());save();redraw()};
  root.querySelectorAll("[data-pp]").forEach(b=>b.onclick=()=>{const v=b.dataset.pp,fri=addDays(mondayOf(todayISO()),4);
    k.presence={...(k.presence||{}),type:v,anchor:(k.presence||{}).anchor||fri,arrive:(k.presence||{}).arrive||(v==="findes"?"cena":"comida"),leave:(k.presence||{}).leave||"cena"};done()});
  root.querySelectorAll("[data-pf]").forEach(i=>i.onchange=()=>{const f=i.dataset.pf;if(f==="awayhol")k.awayHolidays=!i.checked;else k.presence[f]=i.value;done()});
  root.querySelectorAll("[data-pday]").forEach(b=>b.onclick=()=>{const d=Number(b.dataset.pday),ds=k.presence.days||[];k.presence.days=ds.includes(d)?ds.filter(x=>x!==d):[...ds,d];done()});
  root.querySelectorAll("[data-paway]").forEach(b=>b.onclick=()=>{const [m,d]=b.dataset.paway.split("|"),n=Number(d);k.away=k.away||{};const ds=k.away[m]||[];k.away[m]=ds.includes(n)?ds.filter(x=>x!==n):[...ds,n];done()});
  root.querySelectorAll("[data-pawq]").forEach(b=>b.onclick=()=>{k.away=b.dataset.pawq==="cole"?{comida:[0,1,2,3,4],cena:[]}:{};done()});
}
// Desayunos, almuerzos y meriendas de una persona, en una línea
function smallSummary(p){
  if(!p.smallSet)return `<p class="small muted" style="margin:8px 0 4px">Desayunos, almuerzos y meriendas: sin indicar (de momento no los planifico).</p>`;
  const t=Object.keys(SMALL).filter(m=>((p.smallMeals||{})[m]||[]).some(x=>x!=="no")).map(m=>SMALL[m][1].toLowerCase());
  return `<p class="small" style="margin:8px 0 4px">${t.length?"Hace "+t.join(", "):"No hace desayuno, almuerzo ni merienda en casa"}.</p>`;
}
// Botones de la ficha de una persona (también sirven en el Perfil)
function bindPersonStuff(root,redraw){
  const q=s=>root.querySelectorAll(s),find=id=>S.people.find(p=>p.id===id),again=()=>{save();redraw()};
  q("[data-edit]").forEach(b=>b.onclick=()=>{if(dlg.open)dlg.close();openWizard(b.dataset.edit,"perfil");scrollTo(0,0)});
  bindCasa(root);
  q("[data-addch]").forEach(b=>b.onclick=()=>openChange(b.dataset.addch));
  q("[data-delch]").forEach(b=>b.onclick=()=>{const [pp,cid]=b.dataset.delch.split("|");const p=find(pp);const c=(p.changes||[]).find(x=>x.id===cid);p.changes=p.changes.filter(x=>x.id!==cid);save();
    if(c)for(const s of Object.keys(S.plans))if(addDays(s,6)>=c.from&&s<=c.to)ensureWeek(s);again();toast("Cambio quitado")});
  q("[data-cal]").forEach(b=>b.onclick=()=>{const [yy,m]=(calMonth||month).split("-").map(Number);calMonth=iso(new Date(yy,m-1+Number(b.dataset.cal),1)).slice(0,7);redraw()});
  q("[data-kcal]").forEach(b=>b.onclick=()=>{const [id,d]=b.dataset.kcal.split("|"),k=find(id);const o=S.days[d]=S.days[d]||{};o.kids=o.kids||{};
    const ruleOn=presentByRule(k,d),nowOn=peopleAt(d).includes(k);
    if(!nowOn===ruleOn)delete o.kids[id];else o.kids[id]=!nowOn;
    save();if(S.plans[weekStartFor(d)])ensureWeek(weekStartFor(d));again()});
  q("[data-unI]").forEach(b=>b.onclick=e=>{e.preventDefault();const [pp,pid]=b.dataset.uni.split("|");setIng(find(pp),pid,0);redraw()});
  q("[data-unD]").forEach(b=>b.onclick=()=>{const [pp,rid]=b.dataset.und.split("|");setDish(find(pp),rid,null);redraw()});
  q("[data-lok]").forEach(b=>b.onclick=()=>{const [pp,pid,v]=b.dataset.lok.split("|");setIng(find(pp),pid,Number(v),"Aprendido de tus valoraciones");redraw()});
  q("[data-lno]").forEach(b=>b.onclick=()=>{const [pp,pid]=b.dataset.lno.split("|");find(pp).tastes.ignore[pid]=true;again()});
}
function renderPerfil(){
  const fav=Object.values(me().tastes.dish).filter(v=>v>=1.5).length, rated=S.ratings.filter(x=>x.who===me().id).length;
  let h=`<section class="view"><div class="phero"><button class="avatar ${S.avatar&&owns(S.avatar)?"emo":""}" id="avBtn" aria-label="Cambiar avatar">${S.avatar&&owns(S.avatar)?SHOP[S.avatar].ico:esc((me().name||"T").trim().charAt(0).toUpperCase())}</button>
    <div><div class="veb">Tu perfil</div><h1 class="vh">Hola, <em>${esc(me().name||"tú")}</em></h1>
    <p>${S.people.length>1?`${S.people.length} en casa · `:""}${budgetSet()?eur(S.home.budget.month)+" al mes":"sin presupuesto"} · ${esc(chosenSupers().map(s=>superById(s).nombre).join(", "))}</p>
    ${rated||fav?`<p class="small muted" style="margin:2px 0 0">${rated} ${rated===1?"plato valorado":"platos valorados"} · ${fav} ${fav===1?"favorito":"favoritos"}</p>`:""}</div></div>`;
  // Lo primero: tu semana normal (quién está, entrenos, tápers y si se repiten cenas)
  h+=`<button class="pnormal" id="pNormal"><span class="ico">🗓️</span><span style="flex:1;min-width:0"><b>Tu semana normal</b><small>${esc(semanaResumen())}</small></span>${ico("chevron-right")||"›"}</button>`;
  h+=`<button class="pnormal" id="pPausa"><span class="ico">⏸</span><span style="flex:1;min-width:0"><b>${pausaViva()?"Táper en pausa":"Pausar Táper"}</b><small>${pausaViva()?"Volver o cambiar las fechas":"Una semana, un mes o los días que quieras"}</small></span>${ico("chevron-right")||"›"}</button>`;
  // 1. Personas: una tarjeta por persona; al tocarla, su ficha
  h+=acc("personas","users-group","Personas",S.people.map(p=>isMe(p)?"tú":personName(p)).join(", "),
    `<div class="plist">${S.people.map(p=>`<button class="prow" data-person="${esc(p.id)}"><span class="pav">${esc((p.name||"?").trim().charAt(0).toUpperCase())}</span><span class="pt"><b>${esc(isMe(p)?(p.name||"Tú")+" (tú)":personName(p))}</b><small>${esc(personLine(p))}</small>${!isMe(p)&&p.kind==="adulto"&&servidorOn()?`<em class="pinv ${p.joined?"ok":""}">${p.joined?"✓ Rellena lo suyo en su móvil":ico("mail-forward")+" Invítale a rellenar sus preferencias"}</em>`:""}</span>${ico("chevron-right")||"›"}</button>`).join("")}</div>
    <button class="btn ghost small" data-edit="familia" style="margin-top:8px">${ico("plus")||"+"} Añadir o quitar personas</button>`);
  // 2. Tu casa y tu menú
  const items=[["aparatos","Aparatos",Object.entries(APP).filter(([k])=>S.home.apps.includes(k)).map(([,v])=>v).join(", ")],
    ["cocina","Cómo cocinas",(S.home.cookMode==="lote"?"Por lotes":"Cada día")+((repRule("comida").days||1)>1||(repRule("cena").days||1)>1?" · repites platos":"")+" · "+S.fixed.length+" platos fijos"],
    ["dificultad","Dificultad de los platos",{facil:"Solo fáciles",moderada:"Fáciles y moderados",dificil:"Todas"}[maxDiff()]],
    ["plan","Planificación",(S.home.start&&S.home.start>todayISO()?"Empieza el "+shortDate(S.home.start)+" · ":"")+{diaria:"Cada día",semanal:"Cada semana",quincenal:"Cada dos semanas",mensual:"Cada mes"}[S.home.planFreq]+", "+DAYS[S.home.planDay].toLowerCase()+" a las "+S.home.planTime],
    ["zona","Supermercados y código postal",[chosenSupers().map(s=>superById(s).nombre).join(", ")+(cheapestMode()?" (lo más barato)":""),S.home.cp,S.home.municipio].filter(Boolean).join(" · ")||"Sin indicar"],
    ["compra","Compra y presupuesto",budgetSet()?eur(S.home.budget.month)+" al mes":"Sin presupuesto"]];
  h+=acc("casamenu","home","Tu casa y tu menú","Cocina, planificación, súper y presupuesto",
    `<button class="btn small" id="afinarOpen" style="margin-bottom:8px">${ico("sparkles")} Afinar mi menú</button>
    <div class="settingslist">${items.map(([id,t,d])=>`<button data-edit="${id}">${t}<small>${esc(d)}</small></button>`).join("")}</div>
    <p class="small muted" style="margin:10px 2px 0">${ico("calendar-event")} Festivos: los de Cataluña${munKey()?" y los locales de "+esc(S.home.municipio):""}, solos.</p>`);
  // 5. Avisos
  h+=acc("avisos","bell","Avisos en el móvil",S.notif&&S.notif.on?"Activados":"Desactivados",avisosCard().replace('<div class="card"><h2>Avisos en el móvil</h2>','<div>'));
  // 6. Plato (js/buzon.js)
  h+=acc("plato","run","Plato",ordenActiva()?"Tu menú sigue lo que pide":"Tu app de nutrición",ordenPerfil());
  // 7. Casa compartida y tus datos
  {const cc=casaCard();if(cc)h+=acc("compartir","users","Casa compartida",casaShared()?"Mismo menú y misma compra en varios móviles":"Invita a otro adulto de casa",cc.replace(/<div class="card"><h2>.*?<\/h2>/,"<div>"))}
  h+=acc("datos","lock","Tus datos",`Copia de seguridad y privacidad · versión ${APP_VERSION}`,`<p class="small"><b>${S.casa?"Tus datos están en este móvil y en el servidor de Táper":"Tus datos están solo en este móvil"}.</b> ${S.casa?(S.recov?"Activaste la copia de recuperación"+(casaShared()?" y compartes la casa.":"."):"Es porque compartes la casa."):"Si borras los datos del navegador o pierdes el móvil, se pierden, salvo que tengas una copia."}</p>
    ${recovCard()}${trBox()}
    <button class="btn ghost small" id="trBring" style="margin-bottom:8px">Traer mis datos de otro móvil</button>
    <div class="actions"><button class="btn ghost" id="exp">Exportar copia</button><button class="btn ghost" id="imp">Importar copia</button></div><input type="file" id="impFile" accept="application/json,.json" hidden>
    <details class="more"><summary>Empezar de cero</summary><p class="small muted">Guardo tus datos en este móvil, la app vuelve a la primera pantalla y, cuando quieras, los recuperas tal cual.</p>
      <div class="actions"><button class="btn small" id="fresh">Empezar de cero (guardando mis datos)</button>${snapshot()?`<button class="btn ghost small" id="restoreSnap">Recuperar mis datos del ${esc(new Date(snapshot().at).toLocaleString("es-ES",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}))}</button>`:""}</div></details>
    <h3 style="margin-top:14px">Privacidad</h3>
    <p class="small">Tu familia, gustos, menús y compra se quedan en tu móvil salvo que actives la copia de recuperación, compartas la casa o pases tus datos de Safari a la app. No hay cuenta ni contraseña. Solo sale lo necesario para lo que uses (avisos, precios de tu zona, tickets, compartir) a un servidor propio de Táper, y no se vende ni se comparte.</p>
    <details class="more"><summary>Ver el detalle</summary><ul class="small" style="margin:6px 0 6px 18px;padding:0">
      <li><b>Avisos:</b> el texto de tus próximos avisos, para mandártelos a su hora.</li>
      <li><b>Código postal:</b> para saber qué precios de supermercado te tocan.</li>
      <li><b>Tickets:</b> los productos y precios del ticket, sin tu nombre, para corregir precios. La foto no se guarda.</li>
      <li><b>Copia de recuperación (si la activas):</b> familia, alergias, gustos, menús y compra. Se borra sola tras un año sin usarse.</li>
      <li><b>De Safari a la app en iPhone (si das permiso):</b> una copia de todo durante 30 días, que se abre con tu código.</li>
      <li><b>Casa compartida o menú compartido:</b> una copia del menú, la familia y la compra mientras compartas, para que lo vea la otra persona.</li>
      <li><b>Invitaciones y coins:</b> un código anónimo (${esc(S.uid||"")}) con tus coins y a quién invitaste.</li>
      <li><b>Visitas:</b> un recuento anónimo, sin cookies, que puedes quitar aquí abajo.</li></ul></details>
    <label class="row small"><input type="checkbox" id="noStats" ${S.noStats?"":"checked"} style="width:auto"> Contar mis visitas de forma anónima (sin cookies ni datos personales)</label>
    <div class="actions"><button class="btn ghost small" id="newsAll">Ver todas las novedades</button></div>
    <p class="small muted">Versión ${APP_VERSION} · tu código ${esc(S.uid)}</p>`);
  // Al final, los extras: aspecto e invitar; los coins y su tienda, cuando ya hay una compra hecha
  {const cn=firstBuyDone(),cols=Object.keys(ACCENTS).filter(k=>cn||k==="rojo"||owns("tema_"+k)),skins=Object.keys(SHOP).filter(k=>k.startsWith("skin_")&&(cn||owns(k)));
  h+=acc("coins","sparkles",cn?"Aspecto y coins":"Aspecto",cn?"Tema, colores, estéticas y tus coins":"Tema claro u oscuro",`<div class="field"><label>Tema</label><div class="chips">${[["light","Claro"],["dark","Oscuro"],["auto","Como el móvil"]].map(([k,t])=>chip("data-theme-set",k,(S.home.theme||"auto")===k,t)).join("")}</div></div>
    ${cols.length>1?`<div class="field"><label>Color</label><div class="colgrid">${cols.map(k=>{const own=k==="rojo"||owns("tema_"+k),on=(S.accent||"rojo")===k,t=k==="rojo"?"Rojo":SHOP["tema_"+k].t.replace("Tema ","");
      return `<button class="colsw ${on?"on":""} ${own?"":"lock"}" ${own?`data-accent="${k}"`:`data-buyk="tema_${k}"`} aria-label="${esc(t)}${own?"":" · "+SHOP["tema_"+k].c+" coins"}"><span class="dot" style="background:${ACCENTS[k][0]}"></span><small>${esc(t)}</small>${own?"":`<em>🪙 ${SHOP["tema_"+k].c}</em>`}</button>`}).join("")}</div></div>`:""}
    ${skins.length?`<div class="field"><label>Estética</label><div class="chips">${chip("data-skin","",!S.skin,"✨ Normal")}${skins.map(k=>owns(k)?chip("data-skin",k.slice(5),S.skin===k.slice(5),SHOP[k].ico+" "+SHOP[k].t):`<button class="chip lockchip" data-buyk="${k}">${SHOP[k].ico} ${esc(SHOP[k].t)} <em>🪙 ${SHOP[k].c}</em></button>`).join("")}</div>
      <div class="hint">Las estéticas cambian el fondo, las letras y las tarjetas. Con una estética puesta, manda su color. Toca tu inicial arriba para cambiar el avatar.</div></div>`:""}
    ${cn?`<div id="coinsBox">${servidorOn()?`<p class="small muted">Cargando tus coins…</p>`:""}</div>`:""}`);
  h+=acc("invitar","share","Invitar a usar Táper","Tu QR y tu enlace",`<div id="qrBox" style="display:grid;place-items:center;margin:10px 0;background:#fff;border-radius:12px;padding:10px"></div>
      <div class="actions">${servidorOn()?`<button class="btn small" id="shareApp">${ico("share")} Enviar el enlace</button>`:""}<button class="btn ghost small" id="copyApp">Copiar enlace</button></div>`)}
  // Al final, en una línea: sugerencias
  h+=`<div class="pfoot">${recipeSuggestOn()?`<button class="linkbtn" id="sugGen">${ico("message-circle")} Enviar una sugerencia</button>`:""}${recipeSuggestOn()?`<button class="linkbtn" id="sugRec2">${ico("chef-hat")} Sugerir una receta</button>`:""}${surveyOn()?`<button class="linkbtn" id="svProfile">${ico("chart-bar")} Encuesta del mes</button>`:""}</div>`;
  h+=`</section>`;
  main.innerHTML=h;
  const q=s=>main.querySelectorAll(s);
  q("details.acc").forEach(d=>d.addEventListener("toggle",()=>{if(d.open)accOpen.add(d.dataset.acc);else accOpen.delete(d.dataset.acc)}));
  q("[data-person]").forEach(b=>b.onclick=()=>{personTab="comida";openPerson(b.dataset.person)});
  document.getElementById("pNormal").onclick=()=>openSemanaNormal();
  document.getElementById("pPausa").onclick=()=>{if(pausaViva()){tab="hoy";render();scrollTo(0,0)}else openPausa()};
  bindPersonStuff(main,render);
  bindAfinar(main);bindOrdenPerfil();
  document.getElementById("fresh")?.addEventListener("click",()=>{
    showDialog(`<div class="mod">${closeBtn}<h2>¿Empezar de cero?</h2><p>Guardo una copia de todo en este móvil (familia, gustos, menús, compra…) y la app vuelve a la primera pantalla, como si la abrieras por primera vez.</p>
      <p class="small muted">Para volver a tus datos: botón «Recuperar mis datos» en la primera pantalla o aquí, en Perfil › Tus datos. Si ya había otra copia guardada, se sustituye por esta.</p>
      <div class="actions"><button class="btn wide" id="freshOk">Guardar y empezar de cero</button></div></div>`);
    dlg.querySelector("#freshOk").onclick=()=>{if(startFresh()){dlg.close();wiz={i:0,single:null};tab="wizard";render();scrollTo(0,0);toast("Tus datos están guardados. Empieza cuando quieras")}}});
  document.getElementById("restoreSnap")?.addEventListener("click",()=>{if(confirm("¿Recuperar tus datos guardados? Lo que tienes ahora se sustituye.")&&restoreSnapshot()){tab="perfil";render();toast("Datos recuperados")}});
  bindRecov(main,render);
  document.getElementById("exp").onclick=exportBackup;document.getElementById("trBring")?.addEventListener("click",openRecover);
  const f=document.getElementById("impFile");document.getElementById("imp").onclick=()=>f.click();f.onchange=()=>{if(f.files[0])importBackup(f.files[0]);f.value=""};
  document.getElementById("newsAll").onclick=()=>openNews(true);
  q("[data-theme-set]").forEach(b=>b.onclick=()=>{S.home.theme=b.dataset.themeSet;save();applyTheme();render()});
  document.getElementById("avBtn")?.addEventListener("click",()=>{const mine=Object.keys(SHOP).filter(k=>k.startsWith("av_")&&owns(k));
    showDialog(`<div class="mod">${closeBtn}<h2>Tu avatar</h2><div class="avgrid"><button class="avopt ${!S.avatar?"on":""}" data-av="">${esc((me().name||"T").trim().charAt(0).toUpperCase())}</button>${mine.map(k=>`<button class="avopt ${S.avatar===k?"on":""}" data-av="${k}">${SHOP[k].ico}</button>`).join("")}</div>
      ${firstBuyDone()&&servidorOn()?`<button class="btn wide" id="avShop" style="margin-top:12px">🛍️ Más avatares en la tienda</button>`:""}</div>`);
    dlg.querySelectorAll("[data-av]").forEach(b=>b.onclick=()=>{S.avatar=b.dataset.av||null;save();dlg.close();render()});dlg.querySelector("#avShop")?.addEventListener("click",openShop)});
  q("[data-accent]").forEach(b=>b.onclick=()=>{S.accent=b.dataset.accent;save();applyAccent();render()});
  q("[data-buyk]").forEach(b=>b.onclick=()=>servidorOn()?askBuy(b.dataset.buyk):toast("Para comprar hace falta conexión"));
  q("[data-skin]").forEach(b=>b.onclick=()=>{S.skin=b.dataset.skin||null;save();applySkin();render()});
  bindAvisos();
  document.getElementById("svProfile")?.addEventListener("click",openSurvey);
  document.getElementById("sugRec2")?.addEventListener("click",openSuggestRecipe);
  document.getElementById("sugGen")?.addEventListener("click",()=>openSuggestion());
  document.getElementById("noStats").onchange=e=>{S.noStats=!e.target.checked;save();toast(S.noStats?"No se contarán tus visitas":"Gracias: se contarán de forma anónima")};
  const url=shareLink();if(document.getElementById("coinsBox"))fillStats();
  const qrb=main.querySelector("#qrBox");qrb&&qrb.closest("details").addEventListener("toggle",()=>{if(qrb.innerHTML)return;
    loadScript("https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js").then(()=>{const qr=qrcode(0,"M");qr.addData(url);qr.make();qrb.innerHTML=qr.createSvgTag({cellSize:6,margin:2,scalable:true}).replace("<svg ",'<svg style="width:220px;height:220px" ')}).catch(()=>{qrb.textContent=url})});
  document.getElementById("shareApp")?.addEventListener("click",async()=>{try{if(navigator.share){await navigator.share({title:"Táper",text:"Menú semanal, tápers y lista de la compra con precios de Mercadona",url});evento("compartir").then(fillStats)}else{await navigator.clipboard?.writeText(url);toast("Enlace copiado");evento("compartir").then(fillStats)}}catch(e){}});
  document.getElementById("copyApp").onclick=()=>{navigator.clipboard?.writeText(url).then(()=>{toast("Enlace copiado");evento("compartir").then(fillStats)},()=>toast(url))};
}

/* ---------- Navegación y arranque ---------- */
// Cambio de pestaña con transición suave (si el navegador la admite) y vibración breve
document.querySelectorAll("nav.tabs button").forEach(b=>b.onclick=()=>{
  if(tab===b.dataset.tab){scrollTo({top:0,behavior:"smooth"});return}
  try{navigator.vibrate&&navigator.vibrate(8)}catch(e){}
  const go=()=>{
    // Al salir de Semana, el mes vuelve a ser el de hoy (una semana a caballo puede contar en el siguiente)
    if(tab==="semana"&&weekSel===weekStartFor(todayISO()))month=todayISO().slice(0,7);
    if(b.dataset.tab==="semana")goWeek();else tab=b.dataset.tab;
    render();scrollTo(0,0)};
  if(document.startViewTransition&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.startViewTransition(go);else go();
});
function shiftMonth(n){const [y,m]=month.split("-").map(Number);const d=new Date(y,m-1+n,1);month=iso(d).slice(0,7);listSel=null;render()}
document.getElementById("prevM").onclick=()=>shiftMonth(-1);
document.getElementById("bell").onclick=openInbox;
document.getElementById("nextM").onclick=()=>shiftMonth(1);
dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});

/* ---------- Antes de empezar: gastar lo que hay en casa ---------- */
function useUpCard(){
  if(!S.home.start||S.home.start<=todayISO())return "";
  const n=(S.pantry||[]).length;
  return `<div class="hero"><div class="eyebrow">Tu plan empieza el ${esc(longDate(S.home.start).replace(/^\w+, /,""))}</div><h2>Mientras, gasta lo que tienes</h2>
    <p>Dime qué hay en tu despensa, nevera y congelador y te propongo recetas para aprovecharlo, sin comprar casi nada.</p>
    <button class="btn" id="useUp">${n?`Ver ideas con mis ${n} productos`:"¿Qué tengo en casa?"}</button></div>`;
}
// Elegir cuándo empieza el plan (hasta entonces: gastar lo que hay en casa)
function openStartDay(){
  const nextMonth=iso(new Date(new Date().getFullYear(),new Date().getMonth()+1,1));
  showDialog(`<div class="mod">${closeBtn}<h2>¿Cuándo empiezas?</h2><p class="small muted">Hasta ese día no preparo menú ni compra: te ayudo a gastar lo que ya tienes en casa.</p>
    <div class="field"><label for="sdIn">Empezar el plan el</label><input type="date" id="sdIn" min="${todayISO()}" value="${esc(S.home.start&&S.home.start>todayISO()?S.home.start:nextMonth)}"></div>
    <div class="actions"><button class="btn" id="sdOk">Guardar</button>${S.home.start&&S.home.start>todayISO()?`<button class="btn ghost" id="sdNow">Empezar ya</button>`:""}</div></div>`);
  const apply=st=>{if(st&&st>todayISO())setPlanStart(st,null);else{const t=startToday();setPlanStart(t.start,t.from)}
    if(S.home.start)for(const s of Object.keys(S.plans))if(addDays(s,6)<S.home.start)delete S.plans[s];
    ensureHorizon();save();dlg.close();month=(S.home.start||todayISO()).slice(0,7);render();
    toast(S.home.start?"Tu plan empieza el "+longDate(S.home.start).replace(/^\w+, /,""):"Plan en marcha desde hoy")};
  dlg.querySelector("#sdOk").onclick=()=>apply(dlg.querySelector("#sdIn").value);
  dlg.querySelector("#sdNow")?.addEventListener("click",()=>apply(null));
}
function openUseUp(){
  const have=new Set(S.pantry||[]);let step=have.size?1:0;
  const draw=()=>{
    if(step===0){
      const groups={};for(const p of Object.values(P))(groups[p.sec]=groups[p.sec]||[]).push(p);
      showDialog(`<div class="mod">${closeBtn}<h2>¿Qué tienes en casa?</h2><p class="small muted">Toca lo que tengas, aunque sea poco.</p>
        ${[...STORE_ORDER,...Object.keys(groups).filter(g=>!STORE_ORDER.includes(g))].filter(g=>groups[g]).map(g=>`<div class="group"><h3>${esc(g)}</h3><div class="chips">${groups[g].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>chip("data-hv",p.id,have.has(p.id),esc(p.name))).join("")}</div></div>`).join("")}
        <div class="actions sticky"><button class="btn wide" id="hvOk">Ver ideas (${have.size})</button></div></div>`);
      dlg.querySelectorAll("[data-hv]").forEach(b=>b.onclick=()=>{const id=b.dataset.hv;if(have.has(id))have.delete(id);else have.add(id);b.setAttribute("aria-pressed",have.has(id));dlg.querySelector("#hvOk").textContent=`Ver ideas (${have.size})`});
      dlg.querySelector("#hvOk").onclick=()=>{S.pantry=[...have];save();step=1;draw()};
      return;
    }
    // Recetas que más aprovechan lo que hay (sin contar lo básico); primero las que no necesitan nada más
    const ideas=R.filter(r=>variantFor(r)&&canEat(me(),r)&&dishPref(me(),r.id)>-1).map(r=>{
      const main=r.ing.filter(([p])=>!COMMON.has(p)), got=main.filter(([p])=>have.has(p)), miss=main.filter(([p])=>!have.has(p));
      return {r,got:got.length,miss:miss.map(([p])=>p),score:got.length-miss.length*3};
    }).filter(x=>x.got>0).sort((a,b)=>b.score-a.score).slice(0,15);
    showDialog(`<div class="mod">${closeBtn}<h2>Ideas para gastar lo que tienes</h2>
      ${ideas.length?ideas.map(x=>`<button class="alt altimg" data-open3="${x.r.id}">${dishImg(x.r,"s")}<span><b>${esc(x.r.name)}</b><small>${recipeTime(x.r)} min · ${x.miss.length?"te falta: "+esc(x.miss.map(p=>P[p].name.toLowerCase()).join(", ")):"tienes todo"}</small></span></button>`).join(""):`<p class="muted">Con eso aún no sale ningún plato. Añade algo más.</p>`}
      <div class="actions"><button class="btn ghost" id="hvEdit">Cambiar lo que tengo</button></div></div>`);
    dlg.querySelectorAll("[data-open3]").forEach(b=>b.onclick=()=>openRecipe(b.dataset.open3));
    dlg.querySelector("#hvEdit").onclick=()=>{step=0;draw()};
  };
  draw();
}

// Enlace a la ficha del producto en su súper (Mercadona por su código; los demás, el de la tabla de equivalencias)
const prodUrl=it=>it.sup==="mercadona"?(P[it.pid].mid?`https://tienda.mercadona.es/product/${encodeURIComponent(P[it.pid].mid)}/`:null):((((PS||{}).supers||{})[it.sup]||{}).productos||{})[it.pid]?.url||null;
// Pedido online producto a producto (ningún súper deja que otra app llene el carro de golpe), súper por súper
function openOrderSteps(m,l){
  const so=s=>s===mainSuper()?0:1;
  const its=l.items.slice().sort((a,b)=>so(a.sup)-so(b.sup)||a.sup.localeCompare(b.sup)||STORE_ORDER.indexOf(P[a.pid].sec)-STORE_ORDER.indexOf(P[b.pid].sec)||P[a.pid].name.localeCompare(P[b.pid].name));
  const withLink=its.filter(it=>prodUrl(it)),noLink=its.filter(it=>!prodUrl(it));
  const done=it=>!!S.checks[checkKey(m,l.key,it.pid)];
  let i=Math.max(0,withLink.findIndex(it=>!done(it)));
  const draw=()=>{
    const left=withLink.filter(it=>!done(it));
    if(i>=withLink.length||!left.length){
      showDialog(`<div class="mod">${closeBtn}<h2>${left.length?"Casi está":"¡Pedido listo!"}</h2>
        <p>${withLink.length-left.length} de ${withLink.length} productos añadidos al carro.</p>
        ${left.length?`<p class="small">Te faltan: ${esc(left.map(it=>P[it.pid].name).join(", "))}.</p><button class="btn wide" id="osBack">Ir a los que faltan</button>`:""}
        ${noLink.length?`<p class="small muted">Búscalos a mano: ${esc(noLink.map(it=>it.packs+" × "+P[it.pid].name+" ("+(superById(it.sup).nombre||it.sup)+")").join(", "))}.</p>`:""}
        <p class="small muted">Cuando termines el pedido, márcalo en Compra con «Ya he hecho el pedido».</p>
        <div class="actions"><button class="btn ghost wide" data-x>Cerrar</button></div></div>`);
      dlg.querySelector("#osBack")?.addEventListener("click",()=>{i=withLink.indexOf(left[0]);draw()});
      return;
    }
    const it=withLink[i],p=P[it.pid],url=prodUrl(it),sn=superById(it.sup).nombre||it.sup,sx=it.sup!=="mercadona"&&PS&&PS.supers[it.sup]?PS.supers[it.sup].productos[it.pid]:null;
    showDialog(`<div class="mod ostep">${closeBtn}<div class="small muted">Producto ${i+1} de ${withLink.length} · ${withLink.length-left.length} añadidos</div>
      <div class="osbar"><i style="width:${Math.round((withLink.length-left.length)/withLink.length*100)}%"></i></div>
      <div class="osimg">${prodImg(it.pid)}</div>
      <h2 style="text-align:center;margin:6px 0 2px">${it.packs} × ${esc(p.name)}</h2>
      ${sx?`<p class="small" style="text-align:center;margin:2px 0">En ${esc(sn)}: ${esc(sx.nombre)}</p>`:""}
      <p class="small muted" style="text-align:center;margin:0">${eur(it.cost)} · ${esc(p.sec)}${done(it)?" · ✓ ya añadido":""}</p>
      <a class="btn wide" id="osOpen" href="${esc(url)}" target="_blank" rel="noopener" style="margin-top:14px">${ico("shopping-cart")} Abrir en ${esc(sn)}</a>
      <button class="btn wide" id="osOk" style="margin-top:8px">✓ Añadido, siguiente</button>
      <div class="actions"><button class="btn ghost" id="osPrev" ${i===0?"disabled":""}>Anterior</button><button class="btn ghost" id="osSkip">Saltar</button></div></div>`);
    dlg.querySelector("#osOk").onclick=()=>{S.checks[checkKey(m,l.key,it.pid)]=true;S.checkedAt=S.checkedAt||{};S.checkedAt[checkKey(m,l.key,it.pid)]=todayISO();snapBought(checkKey(m,l.key,it.pid),it);save();
      const nx=withLink.findIndex((x,j)=>j>i&&!done(x));i=nx<0?withLink.length:nx;draw()};
    dlg.querySelector("#osSkip").onclick=()=>{i++;draw()};
    dlg.querySelector("#osPrev").onclick=()=>{i=Math.max(0,i-1);draw()};
  };
  dlg.addEventListener("close",()=>{if(tab==="compra")render()},{once:true});
  draw();
}

// Al empezar: lo que ya hay en casa no se compra (se marca como cogido en la primera lista donde sale)
function openHaveAtHome(){
  const m=(S.home.start&&S.home.start>todayISO()?S.home.start:todayISO()).slice(0,7),sh=shopping(m);
  const order=["mes",...sh.weeks.map((_,i)=>String(i)).filter(i=>{const s=sh.weeks[Number(i)];return !(S.home.start&&addDays(s,6)<S.home.start)})];
  const first={};for(const k of order){const l=sh.lists[k];if(!l)continue;for(const it of l.items)if(!first[it.pid])first[it.pid]=k}
  const pids=Object.keys(first);if(!pids.length){toast("Aún no hay lista de la compra");return}
  const have=new Set(S.atHome||[]);
  const groups={};for(const pid of pids)(groups[P[pid].sec]=groups[P[pid].sec]||[]).push(pid);
  showDialog(`<div class="mod">${closeBtn}<h2>¿Qué tienes ya en casa?</h2><p class="small muted">Toca lo que ya tengas y no lo pongo en tu primera compra. Solo salen cosas que vas a necesitar.</p>
    ${[...STORE_ORDER,...Object.keys(groups).filter(g=>!STORE_ORDER.includes(g))].filter(g=>groups[g]).map(g=>`<div class="group"><h3>${secIco(g)} ${esc(g)}</h3><div class="chips">${groups[g].sort((a,b)=>P[a].name.localeCompare(P[b].name)).map(pid=>chip("data-ah",pid,have.has(pid),esc(P[pid].name))).join("")}</div></div>`).join("")}
    <div class="actions sticky"><button class="btn wide" id="ahOk">Guardar (${have.size})</button></div></div>`);
  dlg.querySelectorAll("[data-ah]").forEach(b=>b.onclick=()=>{const id=b.dataset.ah;if(have.has(id))have.delete(id);else have.add(id);b.setAttribute("aria-pressed",have.has(id));dlg.querySelector("#ahOk").textContent=`Guardar (${have.size})`});
  dlg.querySelector("#ahOk").onclick=()=>{
    S.checkedAt=S.checkedAt||{};S.bought=S.bought||{};
    for(const pid of pids){const k=checkKey(m,first[pid],pid);if(have.has(pid)){if(!S.checks[k]){S.checks[k]=true;S.checkedAt[k]=todayISO();snapBought(k,(sh.lists[first[pid]].items||[]).find(it=>it.pid===pid))}}else if((S.atHome||[]).includes(pid)){delete S.checks[k];delete S.checkedAt[k];delete S.bought[k]}}
    S.atHome=[...have];S.pantry=[...new Set([...(S.pantry||[]),...have])];save();dlg.close();render();
    toast(have.size?`Apuntado: ${have.size} ${have.size===1?"cosa que ya tienes":"cosas que ya tienes"}. Salen tachadas en la compra`:"Guardado")};
}

/* ---------- Centro de avisos (campanita) ---------- */
// Todo lo pendiente de la app en un solo sitio; cada elemento lleva a resolverlo
function inboxItems(){
  const out=[], today=todayISO(), go=(t,fn)=>()=>{dlg.close();tab=t;render();scrollTo(0,0);if(fn)setTimeout(fn,60)};
  // Avisos del móvil: bloqueados, sin activar, o el móvil no puede recibirlos
  try{
    if(notifBlocked())out.push({ico:"🔕",t:"Tus avisos están bloqueados",s:"Te enseño cómo activarlos en 4 toques",go:()=>openPermHelp()});
    else if(avisosOn()&&!(S.notif&&S.notif.on))out.push({ico:"🔔",t:"Activa los avisos",s:"Para saber qué descongelar, qué cocinar y cuándo planificar",go:()=>{dlg.close();enableAvisos().catch(e=>toast("No se ha podido: "+e.message))}});
    else if(avisosOn()&&S.notif&&S.notif.on&&"Notification" in window&&Notification.permission==="default")out.push({ico:"🔔",t:"Vuelve a activar los avisos",s:"Este móvil aún no te ha dado permiso",go:()=>{dlg.close();enableAvisos().catch(e=>toast("No se ha podido: "+e.message))}});
    // Activados, pero el último aviso no llegó (el servicio push lo rechazó) o no hay forma de hablar con el servidor
    else if(avisosOn()&&S.notif&&S.notif.on&&S.notifProblem&&S.notifProblem!=="permiso")out.push({ico:"⚠️",t:"Los avisos no te están llegando",s:S.notifProblem==="servidor"?"No consigo hablar con el servidor de avisos. Toca para reintentarlo":"El último aviso no se pudo entregar. Toca para reactivarlos",
      go:()=>{dlg.close();subscribeHere().then(()=>{S.notifProblem=null;save();render();toast("Avisos reactivados")}).catch(e=>toast("No se ha podido: "+e.message))}});
    else if(!avisosOn()&&isIOS()&&!isStandalone())out.push({ico:"📲",t:"Instala Táper para recibir avisos",s:"En iPhone solo llegan con la app en la pantalla de inicio",go:()=>{dlg.close();
      showDialog(`<div class="mod">${closeBtn}<h2>Instala Táper</h2><ol class="steps"><li>Toca <b>Compartir</b> (el cuadrado con la flecha ↑)</li><li>Toca <b>Añadir a pantalla de inicio</b></li><li>Abre Táper desde su icono nuevo</li></ol>${trBox()}</div>`)}});
    else if(!avisosOn()&&!isIOS())out.push({ico:"🔕",t:"Este navegador no recibe avisos",s:"Abre Táper con Chrome e instálala para recibirlos",go:()=>{dlg.close();tab="perfil";render()}});
  }catch(e){}
  // Lo que falta saber de la familia (desayunos y meriendas de cada uno, comidas en casa): un solo aviso
  try{const sm=S.people.filter(k=>!k.smallSet&&(k.id==="yo"||(k.presence||{}).type!=="manual")),ml=others().filter(k=>!k.mealsSet&&(k.presence||{}).type!=="manual");
    const nm=ps=>{const n=ps.map(p=>isMe(p)?"ti":personName(p));return n.length>1?n.slice(0,-1).join(", ")+" y "+n.slice(-1):n[0]||""};
    if(sm.length||ml.length)out.push({ico:"🥐",t:sm.length?(sm.length===1&&isMe(sm[0])?"¿Desayunas, almuerzas y meriendas?":"¿Qué se desayuna y merienda en casa?"):`¿Qué comidas hace${ml.length>1?"n":""} ${nm(ml)} en casa?`,
      s:sm.length?`Lo de ${nm(sm)}: te propongo opciones sanas${ml.length?" (y qué comidas hace"+(ml.length>1?"n ":" ")+nm(ml)+" en casa)":""}`:"Comida y cena de cada día: así no cocino de más",go:()=>{dlg.close();openWizard("familia");scrollTo(0,0)}})}catch(e){}
  try{const zona=()=>{dlg.close();openWizard("zona","hoy");scrollTo(0,0)};
    if(S.onboarded&&!S.home.cpNo&&!/^\d{5}$/.test(S.home.cp||""))out.push({ico:"📍",t:"¿Pones tu código postal?",s:"Es opcional: ahora ves precios de referencia. Con él, los de tu zona, quién te reparte y tus festivos",go:zona,
      btns:[["Ponerlo",zona],["Así está bien",()=>{S.home.cpNo=true;save();render();toast("Vale. Puedes ponerlo en Perfil › Tu casa y tu menú")}]]})}catch(e){}
  try{for(const x of ticketDue())if(!laterHidden("tk|"+x.k))out.push({ico:"📸",t:`Sube el ticket de ${x.title}`,s:"Sé lo que has gastado y afino los precios",go:()=>{dlg.close();askTicket(x.m,x.key)},
    btns:[["Subirlo",()=>{dlg.close();askTicket(x.m,x.key)}],["⏰ Mañana",()=>remindTomorrow("tk|"+x.k,"📸 Sube el ticket","Una foto y afino los precios")]]})}catch(e){}
  // Reparte y congela: desde el día de la compra hasta 3 días después, si quedan bolsas sin marcar
  try{for(const m of [today.slice(0,7),nextMonthOf(today.slice(0,7))]){const sh=shopping(m);
    for(const key of Object.keys(sh.bags||{})){const pend=bagsPending(sh,key),ws=sh.weeks[key==="mes"?mesWeek(sh.weeks):Number(key)];if(!pend.length||!ws)continue;
      const day=deliveryDate(ws),tag="frz|"+m+"|"+key;if(day>today||addDays(day,3)<today||laterHidden(tag)||(day===today&&!shopStarted(m,sh.lists[key])))continue;
      const t=`Reparte y congela: ${pend.length} ${pend.length===1?"bolsa":"bolsas"}`,s=`Una bolsa por plato con su día (${[...new Set(pend.map(b=>P[b.pid].name.toLowerCase()))].slice(0,3).join(", ")}…)`;
      out.push({ico:"🧊",t,s,go:()=>{dlg.close();month=m;tab="compra";listSel=key;render();scrollTo(0,0)},
        btns:[["✓ Ya está",()=>{S.bags=S.bags||{};for(const b of pend)S.bags[b.id]=todayISO();save();render();toast("Bolsas apuntadas como congeladas")}],["⏰ Mañana",()=>remindTomorrow(tag,"🧊 "+t,s)]]})}}}catch(e){}
  try{for(const r of shopDueNow())out.push({id:"shop|"+r.m+"|"+r.key,ico:"🛒",t:r.title.replace("🛒 ",""),s:r.body,go:()=>openShopReminder(r),
    btns:[["✓ Ya está",()=>{markShopDone(r.m,r.key);render();askTicket(r.m,r.key)}],["⏰ Mañana",()=>{S.shopSnooze=S.shopSnooze||{};S.shopSnooze[shopKey(r.m,r.key)]=addDays(todayISO(),1);save();render();toast("Te lo recuerdo mañana")}]]})}catch(e){}
  try{const nx=monthPrepDue();if(nx&&!laterHidden("mprep|"+nx))out.push({id:"mprep",ico:"📋",t:`Prepara ${mName(nx)}`,s:"5 preguntas y te dejo el menú y el pedido del mes listos",go:()=>{dlg.close();openMonthPrep(nx)},
    btns:[["Prepararlo",()=>{dlg.close();openMonthPrep(nx)}],["⏰ Mañana",()=>remindTomorrow("mprep|"+nx,`📋 Prepara ${mName(nx)}`,"5 preguntas y te dejo el menú y el pedido del mes")]]})}catch(e){}
  try{const n=pendingMeals().length;if(n)out.push({id:"rate",ico:"⭐",t:n===1?"1 comida por valorar":`${n} comidas por valorar`,s:`Así aprendo lo que ${S.people.length>1?"os":"te"} gusta`,go:()=>{dlg.close();openRateDialog(true)}})}catch(e){}
  try{for(const {d,i,s} of pendingSports().reverse())out.push({ico:"🏃",t:`¿Hiciste ${(SPORTS[s.type]||s.type).toLowerCase()}${d===today?" hoy":" el "+longDate(d)}?`,s:`A las ${sessTime(s)} · para recalcular lo que te conviene comer`,go:go("menu"),
    btns:[["Sí",()=>withRecalc(()=>setSport(d,i,"si"))],["No",()=>withRecalc(()=>setSport(d,i,"no"))]]})}catch(e){}
  try{const x=thawPending();if(x)out.push({ico:"❄️",t:`¿Pasaste ${x.th.join(" y ")} a la nevera anoche?`,s:`Para ${x.r.name.toLowerCase()} (${x.sl.meal} de hoy)`,go:go("menu"),
    btns:[["Sí",()=>answerThaw(x.sl.id,"si")],["No, se me olvidó",()=>answerThaw(x.sl.id,"no")]]})}catch(e){}
  try{const st=weekStartFor(today),nx=addDays(st,7);
    for(const s of [st,nx]){if(S.home.start&&addDays(s,6)<S.home.start)continue;const wk=S.plans[s];
      // La semana generada al darse de alta cuenta como planificada (weekDone): no se pide justo después del alta
      if(!weekDone(s)){if(s===nx&&daysBetween(today,s)>2)continue;if(laterHidden("plan|"+s))continue;
        const open=()=>{dlg.close();goWeek(s);render();openWeekPlanner(s)};
        out.push({id:"plan|"+s,ico:"🗓️",t:`Planifica la semana del ${shortDate(s)}`,s:"Entrenos, quién está, platos y compra",go:open,
          btns:[["Planificar",open],["⏰ Mañana",()=>remindTomorrow("plan|"+s,`🗓️ Planifica la semana del ${Number(s.slice(8))}`,"5 minutos: quién está, entrenos y platos")]]})}}}catch(e){}
  try{const st=weekStartFor(today);if(budgetSet()&&S.plans[st]&&weekCost(st)>weekFoodTarget(st,true)+0.5)out.push({ico:"💶",t:"Esta semana te pasas del presupuesto",s:`${eur(weekCost(st))} de ${eur(weekFoodTarget(st,true))}`,go:()=>{dlg.close();openSacrifice(st)}})}catch(e){}
  try{const ups=Object.keys(P).filter(rise);if(ups.length)out.push({ico:"📈",t:ups.length===1?"1 producto ha subido de precio":`${ups.length} productos han subido de precio`,s:ups.slice(0,3).map(p=>P[p].name.toLowerCase()).join(", "),go:go("compra")})}catch(e){}
  try{const old=freezerState().filter(e=>e.days>FREEZER_MONTHS*30),s=old.map(e=>P[e.pid].name.toLowerCase()).join(", ");
    if(old.length&&!laterHidden("freezer"))out.push({ico:"🧊",t:"Gasta esto pronto",s,go:go("congelador"),
      btns:[["Verlo",go("congelador")],["⏰ Mañana",()=>remindTomorrow("freezer|"+today,"🧊 Gasta esto pronto","Lleva más de 3 meses congelado: "+s)]]})}catch(e){}
  try{if(reviewCard())out.push({ico:"📊",t:"Resumen del mes pasado",s:"Cómo fue el presupuesto y qué ajustar",go:()=>{showDialog(`<div class="mod">${closeBtn}<div class="rate" id="rvCard">${reviewHTML(monthReview(prevMonth()),true)}</div></div>`);bindReview(dlg);dlg.querySelectorAll("[data-rvset],[data-rvfix],[data-rvok]").forEach(b=>b.addEventListener("click",()=>dlg.close()))}})}catch(e){}
  try{if(surveyCard())out.push({ico:"📋",t:"Encuesta del mes",s:"Un minuto",go:()=>{dlg.close();openSurvey()}})}catch(e){}
  try{if(S.home.start&&S.home.start>today)out.push({ico:"🥫",t:`Tu plan empieza el ${shortDate(S.home.start)}`,s:"Mientras, ideas para gastar lo que tienes",go:()=>{dlg.close();openUseUp()}})}catch(e){}
  return out;
}
// La campanita ya no se enseña: lo pendiente sale en Hoy (inboxItems sigue siendo la fuente)
function renderBell(){const b=document.getElementById("bell");if(b)b.hidden=true}
function openInbox(){
  const items=inboxItems();
  let next=[];try{if(avisosOn()&&S.notif&&S.notif.on)next=buildSchedule().slice(0,5)}catch(e){}
  const row=(x,i)=>`<button class="alt altimg inbox" data-ib="${i}"><span class="ibico">${x.ico}</span><span><b>${esc(x.t)}</b><small>${esc(x.s||"")}</small></span></button>`;
  showDialog(`<div class="mod" id="inboxDlg">${closeBtn}<h2>Avisos</h2>
    ${items.length?items.map((x,i)=>x.btns?`<div class="ibq">${row(x,i)}<div class="actions ibacts">${x.btns.map(([l],k)=>`<button class="btn small${k?" ghost":""}" data-ibb="${i}|${k}">${esc(l)}</button>`).join("")}</div></div>`:row(x,i)).join(""):`<div class="empty" style="box-shadow:none;background:var(--surface-2)"><h2>Todo al día</h2><p>No tienes nada pendiente.</p></div>`}
    ${next.length?`<h3 style="margin-top:16px">Próximos avisos en el móvil</h3>${next.map(a=>`<div class="fixed"><span>${esc(a.title)}<small>${esc(new Date(a.t).toLocaleString("es-ES",{weekday:"long",hour:"2-digit",minute:"2-digit"}))}</small></span></div>`).join("")}`
      :`<p class="small muted" style="margin-top:14px">${avisosOn()?"Activa los avisos en el móvil desde Perfil para que te lleguen aunque no tengas la app abierta.":""}</p>`}</div>`);
  dlg.querySelectorAll("[data-ib]").forEach(b=>b.onclick=()=>items[Number(b.dataset.ib)].go());
  // Contestar sin salir: si la respuesta no abre otra ventana, se vuelve a la lista ya sin ese aviso
  dlg.querySelectorAll("[data-ibb]").forEach(b=>b.onclick=()=>{const [i,k]=b.dataset.ibb.split("|").map(Number);items[i].btns[k][1]();
    if(dlg.open&&dlg.querySelector("#inboxDlg"))openInbox()});
}

/* ---------- Instalar la app ---------- */
let installPrompt=null;
const isStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;if(S.onboarded&&["hoy","semana"].includes(tab))render()});
addEventListener("appinstalled",()=>{installPrompt=null;toast("¡Táper instalada! Ábrela desde el icono de tu pantalla");render()});
function installCard(){
  if(isStandalone()||(S.installHidden&&S.installHidden>todayISO()))return "";
  const ua=navigator.userAgent, samsung=/SamsungBrowser/i.test(ua), ios=/iPhone|iPad/i.test(ua), inApp=/(FBAN|FBAV|Instagram|Line|wv\)|GSA\/)/i.test(ua);
  let how;
  if(installPrompt)how=`<button class="btn" id="doInstall">📲 Instalar Táper</button>`;
  else if(inApp)how=`<p class="small">Estás en un navegador integrado. Toca <b>⋮</b> y elige <b>«Abrir en Chrome»</b>; allí aparecerá el botón para instalarla.</p>`;
  else if(samsung)how=`<p class="small">Toca el menú <b>≡</b> › <b>Añadir página a</b> › <b>Pantalla de inicio</b>.</p>`;
  else if(ios)how=`<p class="small">Toca <b>Compartir</b> (el cuadrado con la flecha) › <b>Añadir a pantalla de inicio</b>.</p>${trBox()}`;
  else how=`<p class="small">En Chrome, toca <b>⋮</b> › <b>Instalar aplicación</b> (o <b>Añadir a pantalla de inicio</b> › <b>Instalar</b>).</p>`;
  return `<div class="rate"><h3>📲 Instala Táper en tu móvil</h3><p class="small muted">Tendrás su icono en la pantalla de inicio, funcionará sin conexión y te llegarán los avisos.</p>${how}
    <button class="btn ghost small" id="hideInstall" style="margin-top:6px">Ahora no</button></div>`;
}
function bindInstall(){
  document.getElementById("doInstall")?.addEventListener("click",async()=>{if(!installPrompt)return;installPrompt.prompt();const r=await installPrompt.userChoice;installPrompt=null;if(r.outcome!=="accepted")render()});
  document.getElementById("hideInstall")?.addEventListener("click",()=>{S.installHidden=addDays(todayISO(),7);save();render()});
}

/* ---------- Contador anónimo de uso y sugerencias ---------- */
let CFG={};
// GoatCounter: cuenta aperturas de la app sin cookies ni datos personales (se puede desactivar en Perfil)
function startCounter(){
  if(!CFG.goatcounter||S.noStats||location.hostname==="localhost"||location.hostname==="127.0.0.1")return;
  window.goatcounter={path:"/app",title:"Táper v"+APP_VERSION,no_onload:false};
  const s=document.createElement("script");s.async=true;s.dataset.goatcounter=CFG.goatcounter;s.src="https://gc.zgo.at/count.js";document.head.appendChild(s);
  if(!S.installCounted&&matchMedia("(display-mode: standalone)").matches){S.installCounted=true;save();
    setTimeout(()=>{try{window.goatcounter.count&&window.goatcounter.count({path:"instalada",title:"App instalada",event:true})}catch(e){}},3000)}
}
// Enlace al formulario de sugerencias con la versión de la app y el código de usuario ya rellenados
// Sugerencias dentro de la app: se envían por detrás al formulario (con la versión y el código, sin que se vea Google)
const SUG_TYPES=[["Mejora","bulb","Una idea para mejorar"],["Fallo","alert-triangle","Algo no funciona bien"],["Receta nueva","chef-hat","Un plato que echas de menos"],["Otra cosa","message-circle","Cualquier otra cosa"]];
function openSuggestion(type){
  let tp=type||"Mejora";
  const draw=()=>{const cur=SUG_TYPES.find(x=>x[0]===tp);
    showDialog(`<div class="mod">${closeBtn}<h2>Cuéntanos</h2><p class="small muted">Lo leemos todo. Así mejora Táper.</p>
      <div class="sugtypes">${SUG_TYPES.map(([k,ic,d])=>`<button class="sugt ${k===tp?"on":""}" data-sgt="${esc(k)}">${ico(ic)}<b>${esc(k)}</b><small>${esc(d)}</small></button>`).join("")}</div>
      <div class="field"><label for="sgTxt">${tp==="Fallo"?"¿Qué ha pasado? ¿Dónde?":tp==="Receta nueva"?"¿Qué plato? Si sabes cómo se hace, cuéntalo":"Cuéntanos"}</label><textarea id="sgTxt" rows="5" placeholder="${tp==="Fallo"?"Por ejemplo: en Compra, al tocar… no pasa nada":"Escribe aquí"}"></textarea></div>
      <div class="field"><label for="sgC">Tu nombre o correo (opcional, por si queremos responderte)</label><input id="sgC" type="text" value="${esc(me().name||"")}" autocomplete="email"></div>
      <div class="actions"><button class="btn wide" id="sgOk">Enviar</button></div></div>`);
    dlg.querySelectorAll("[data-sgt]").forEach(b=>b.onclick=()=>{const t=dlg.querySelector("#sgTxt").value,c=dlg.querySelector("#sgC").value;tp=b.dataset.sgt;draw();dlg.querySelector("#sgTxt").value=t;dlg.querySelector("#sgC").value=c});
    dlg.querySelector("#sgOk").onclick=async()=>{const txt=dlg.querySelector("#sgTxt").value.trim();if(txt.length<3){toast("Escribe algo antes de enviar");dlg.querySelector("#sgTxt").focus();return}
      const c=CFG.sugerenciasEnvio.campos,fd=new URLSearchParams();
      fd.append(c.tipo,tp);fd.append(c.texto,txt);fd.append(c.contacto,[dlg.querySelector("#sgC").value.trim(),S.uid].filter(Boolean).join(" · "));fd.append(c.version,String(APP_VERSION));
      try{await fetch(CFG.sugerenciasEnvio.url,{method:"POST",mode:"no-cors",body:fd})}catch(e){toast("Sin conexión: inténtalo más tarde");return}
      showDialog(`<div class="mod">${closeBtn}<h2>¡Gracias!</h2><p>Nos ha llegado tu ${tp==="Fallo"?"aviso":tp==="Receta nueva"?"receta":"sugerencia"}. ${tp==="Fallo"?"Lo miramos lo antes posible.":"La tendremos en cuenta."}</p><div class="actions"><button class="btn wide" data-x>Cerrar</button></div></div>`)};
  };
  draw();
}
function suggestUrl(){if(!CFG.sugerencias)return null;let u=CFG.sugerencias.replace(/(entry\.\d+=)0(&|$)/,"$1"+APP_VERSION+"$2");
  const c=CFG.sugerenciasEnvio&&CFG.sugerenciasEnvio.campos&&CFG.sugerenciasEnvio.campos.contacto;if(c)u+="&"+c+"="+encodeURIComponent((me().name?me().name+" · ":"")+S.uid);return u}

/* ---------- Sugerir una receta ---------- */
// Se envía al formulario de sugerencias como "Receta nueva", con el texto ordenado para leerlo de un vistazo
const recipeSuggestOn=()=>!!(CFG.sugerenciasEnvio&&CFG.sugerenciasEnvio.url);
function openSuggestRecipe(){
  showDialog(`<div class="mod">${closeBtn}<h2>Sugerir una receta</h2><p class="small muted">Dinos qué receta te gustaría ver en Táper; con el nombre basta. Si encaja (rápida, sencilla y con productos del súper), la añadiremos para todos.</p>
    <div class="field"><label for="srN">¿Qué receta te gustaría?</label><input type="text" id="srN" placeholder="Por ejemplo, pollo al limón con arroz"></div>
    <details style="margin:6px 0 10px"><summary class="small"><b>Añadir detalles (opcional)</b></summary>
    <div class="field"><label for="srI">Ingredientes</label><textarea id="srI" rows="3" placeholder="Uno por línea, con cantidades si las sabes" style="width:100%;border:1.5px solid var(--line);background:var(--bg);border-radius:10px;padding:10px 12px;font:inherit;color:inherit"></textarea></div>
    <div class="field"><label for="srP">¿Cómo se hace?</label><textarea id="srP" rows="4" placeholder="Los pasos, como se lo explicarías a un amigo" style="width:100%;border:1.5px solid var(--line);background:var(--bg);border-radius:10px;padding:10px 12px;font:inherit;color:inherit"></textarea></div>
    <div class="row"><div class="field" style="flex:1"><label for="srT">Tiempo aprox. (min)</label><input type="number" id="srT" min="1" max="240"></div>
      <div class="field" style="flex:1.3"><label for="srA">Aparato</label><select id="srA"><option value="Sin indicar">Sin indicar</option>${Object.entries(APP).map(([k,v])=>`<option value="${esc(v)}">${esc(v)}</option>`).join("")}</select></div></div>
    <label class="row small"><input type="checkbox" id="srK" style="width:auto"> Suele gustar a niños</label></details>
    ${me().name?`<label class="row small" style="margin-top:10px"><input type="checkbox" id="srSign" checked style="width:auto"> Firmar como <b>${esc(me().name)}</b> (saldrá «Sugerida por ${esc(me().name)}»)</label>`:""}
    <div class="field" style="margin-top:10px"><label for="srC">Correo, por si queremos responderte (opcional)</label><input type="text" id="srC" inputmode="email"></div>
    <div class="actions"><button class="btn" id="srSend">Enviar receta</button></div></div>`);
  dlg.querySelector("#srSend").onclick=async()=>{
    const v=id=>dlg.querySelector(id).value.trim();
    if(!v("#srN")){toast("Escribe el nombre de la receta");return}
    const code="R-"+Math.random().toString(36).slice(2,6).toUpperCase();
    const sign=dlg.querySelector("#srSign")?.checked?me().name:"";
    const txt=`CÓDIGO: ${code}
USUARIO: ${S.uid}${sign?" · "+sign:" (anónimo)"}
RECETA: ${v("#srN")}

INGREDIENTES:
${v("#srI")||"(sin indicar)"}

CÓMO SE HACE:
${v("#srP")||"(sin indicar)"}

Tiempo: ${v("#srT")||"?"} min · Aparato: ${v("#srA")} · ${dlg.querySelector("#srK").checked?"Gusta a niños":"Sin indicar si gusta a niños"}`;
    const c=CFG.sugerenciasEnvio.campos, fd=new URLSearchParams();
    fd.append(c.tipo,CFG.sugerenciasEnvio.tipoReceta||"Receta nueva");fd.append(c.texto,txt);fd.append(c.contacto,[sign,v("#srC"),S.uid].filter(Boolean).join(" · "));fd.append(c.version,String(APP_VERSION));
    try{await fetch(CFG.sugerenciasEnvio.url,{method:"POST",mode:"no-cors",body:fd})}catch(e){toast("Sin conexión: inténtalo más tarde");return}
    S.mySug=S.mySug||[];S.mySug.push({code,name:v("#srN"),at:todayISO(),status:"enviada"});save();
    dlg.close();render();toast("¡Gracias! Receta enviada (código "+code+")");
  };
}

// ¿Alguna receta sugerida por esta persona ya está publicada? Avisa y la marca como aprobada
function checkApprovedSuggestions(){
  const mine=(S.mySug||[]).filter(x=>x.status==="enviada");if(!mine.length)return null;
  const done=[];for(const x of mine){const r=R.find(r=>r.sug===x.code);if(r){x.status="aprobada";x.rid=r.id;x.approvedAt=todayISO();done.push({x,r})}}
  if(!done.length)return null;
  for(const {r} of done)setDish(me(),r.id,2,"Es tu receta sugerida");
  save();
  try{if("Notification" in window&&Notification.permission==="granted")navigator.serviceWorker?.ready.then(reg=>reg.showNotification("🎉 Tu receta ya está en Táper",{body:done.map(d=>d.r.name).join(", "),icon:"icons/icon-192.png"}))}catch(e){}
  return done;
}
function showApproved(done){
  showDialog(`<div class="mod">${closeBtn}<h2>🎉 ¡Tu receta ya está en Táper!</h2>
    <p>Gracias por sugerirla. Ya está disponible para todos y te la propondré en tus menús.</p>
    ${done.map(({r})=>`<button class="alt" data-open3="${r.id}"><b>${esc(r.name)}</b><small>${recipeTime(r)} min · ${r.prot||"?"} g proteína</small></button>`).join("")}</div>`);
  dlg.querySelectorAll("[data-open3]").forEach(b=>b.onclick=()=>openRecipe(b.dataset.open3));
}

/* ---------- Encuesta de satisfacción mensual ---------- */
// Las opciones deben coincidir exactamente con las del formulario de Google
const SURVEY_FEATURES=["Menú semanal automático","Recetas y modo cocina","Lista de la compra y enlaces a supermercados (p. ej. Mercadona)","Precios actualizados",
  "Presupuesto y resumen del mes","Escáner de tickets","Adaptación a mis entrenos","Gustos y valoraciones","Planificación con la familia","Tápers y cocina por lotes","Avisos y notificaciones"];
const SURVEY_PAY=["De 1 a 3 €","De 4 a 6 €","De 7 a 9 €"];
const surveyOn=()=>!!(CFG.encuesta&&CFG.encuesta.url&&CFG.encuesta.campos&&CFG.encuesta.campos.estrellas);
function surveyCard(){
  if(!surveyOn()||!S.onboarded||S.noSurvey)return "";
  const m=todayISO().slice(0,7);S.surveys=S.surveys||{};
  if(S.surveys[m]||new Date().getDate()>12||(S.surveyLater&&S.surveyLater>todayISO()))return "";
  // Solo a quien lleva al menos una semana usándola
  const first=Object.keys(S.plans).sort()[0];if(!first||daysBetween(first,todayISO())<7)return "";
  return `<div class="rate"><h3>📋 Encuesta del mes · 1 minuto</h3><p class="small muted">Nos ayuda a mejorar Táper. Es anónima.</p>
    <div class="actions"><button class="btn small" id="svGo">Responder</button><button class="btn ghost small" id="svLater">Ahora no</button><button class="btn ghost small" id="svNever">No volver a preguntar</button></div></div>`;
}
function openSurvey(){
  const a={stars:0,like:new Set(),dislike:new Set(),pay:null,text:""};
  const keep=()=>{const t=dlg.querySelector("#svTxt");if(t)a.text=t.value};
  const draw=()=>{
    showDialog(`<div class="mod">${closeBtn}<h2>Encuesta del mes</h2>
      <h3 style="margin-top:12px">¿Cuántas estrellas le darías a Táper?</h3>
      <div class="chips">${[1,2,3,4,5].map(n=>`<button class="chip" data-st="${n}" style="font-size:1.3rem" aria-label="${n} estrellas">${n<=a.stars?"★":"☆"}</button>`).join("")}</div>
      <h3 style="margin-top:14px">¿Qué es lo que más te gusta?</h3><div class="chips">${SURVEY_FEATURES.map((f,i)=>chip("data-lk",i,a.like.has(f),esc(f))).join("")}</div>
      <h3 style="margin-top:14px">¿Y lo que menos?</h3><div class="chips">${SURVEY_FEATURES.map((f,i)=>chip("data-dk2",i,a.dislike.has(f),esc(f))).join("")}</div>
      <h3 style="margin-top:14px">Si tuvieras que pagar cada mes, ¿cuánto pagarías como máximo?</h3><div class="chips">${SURVEY_PAY.map((p,i)=>chip("data-py",i,a.pay===p,esc(p))).join("")}</div>
      <div class="field" style="margin-top:14px"><label for="svTxt">¿Algo más? (opcional)</label><input type="text" id="svTxt" value="${esc(a.text)}"></div>
      <div class="actions"><button class="btn" id="svSend">Enviar</button></div></div>`);
    dlg.querySelectorAll("[data-st]").forEach(b=>b.onclick=()=>{keep();a.stars=Number(b.dataset.st);draw()});
    const tog=(set,f)=>{if(set.has(f))set.delete(f);else set.add(f)};
    dlg.querySelectorAll("[data-lk]").forEach(b=>b.onclick=()=>{keep();tog(a.like,SURVEY_FEATURES[b.dataset.lk]);draw()});
    dlg.querySelectorAll("[data-dk2]").forEach(b=>b.onclick=()=>{keep();tog(a.dislike,SURVEY_FEATURES[b.dataset.dk2]);draw()});
    dlg.querySelectorAll("[data-py]").forEach(b=>b.onclick=()=>{keep();a.pay=SURVEY_PAY[b.dataset.py];draw()});
    dlg.querySelector("#svSend").onclick=async()=>{
      keep();a.text=a.text.trim();
      if(!a.stars){toast("Elige las estrellas");return}
      const c=CFG.encuesta.campos, fd=new URLSearchParams();
      fd.append(c.estrellas,String(a.stars));for(const f of a.like)fd.append(c.gusta,f);for(const f of a.dislike)fd.append(c.disgusta,f);
      if(a.pay&&c.pagaria)fd.append(c.pagaria,a.pay);if(a.text&&c.comentario)fd.append(c.comentario,a.text);if(c.version)fd.append(c.version,String(APP_VERSION));
      // Google Forms no deja leer la respuesta (no-cors): si no hay error de red, se da por enviada
      try{await fetch(CFG.encuesta.url,{method:"POST",mode:"no-cors",body:fd})}catch(e){toast("Sin conexión: vuelve a intentarlo más tarde");return}
      S.surveys=S.surveys||{};S.surveys[todayISO().slice(0,7)]={stars:a.stars,at:todayISO()};save();dlg.close();render();toast("¡Gracias por responder!")};
  };
  draw();
}
function bindSurvey(){
  document.getElementById("svGo")?.addEventListener("click",openSurvey);
  document.getElementById("svLater")?.addEventListener("click",()=>{S.surveyLater=addDays(todayISO(),3);save();render()});
  document.getElementById("svNever")?.addEventListener("click",()=>{S.noSurvey=true;save();render();toast("No volveré a preguntar. Puedes responder desde Perfil")});
}

/* ---------- Novedades y actualización automática ---------- */
let NEWS=null;
function openNews(all){
  const list=(NEWS||[]).filter(n=>all||n.version>(S.seenVersion||0)).sort((a,b)=>b.version-a.version);
  if(!list.length)return;
  showDialog(`<div class="mod">${closeBtn}<h2>${all?"Novedades":"🎉 Táper se ha actualizado"}</h2>
    ${list.map(n=>`<h3 style="margin-top:12px">${esc(n.titulo)} <span class="small muted">· ${esc(longDate(n.fecha).replace(/^\w+, /,""))}</span></h3><ul class="small">${n.cambios.map(c=>`<li>${esc(c)}</li>`).join("")}</ul>`).join("")}
    <div class="actions"><button class="btn" data-x>¡Entendido!</button></div></div>`);
  if(!all){S.seenVersion=APP_VERSION;save()}
}
// Al volver a la app comprueba si hay versión nueva y, si la hay, se recarga sola
async function checkUpdate(){
  try{const n=await getJSON("data/novedades.json",true);const last=Math.max(...n.versiones.map(v=>v.version));
    if(last>APP_VERSION&&!sessionStorage.getItem("taper-reload-"+last)){sessionStorage.setItem("taper-reload-"+last,"1");location.reload()}}catch(e){}
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){checkUpdate();
  // Al volver de los ajustes del móvil: si ya hay permiso, se activan los avisos
  if(avisosOn()&&Notification.permission==="granted"&&dlg.open&&dlg.querySelector("#permRetry"))enableAvisos().catch(()=>{});else if(tab==="perfil")render();renderBell()}});
async function getJSON(url,fresh){const r=await fetch(url,{cache:fresh?"no-store":"no-cache"});if(!r.ok)throw new Error(url+": "+r.status);return r.json()}
// «Entrando en Táper»: la pantalla de entrada va contando lo que hace y se quita cuando la app está lista
const entryT0=performance.now();let entryTimer=null;
function entryMsgs(){
  const msgs=S.onboarded?["Abriendo tu táper…","Trayendo los precios de esta semana…","Poniendo al día tu menú…","Casi listo…"]:["Abriendo tu táper…","Preparando la cocina…"];
  let i=0;entryTimer=setInterval(()=>{const x=document.getElementById("entryTxt");if(!x||++i>=msgs.length)return clearInterval(entryTimer);x.classList.remove("in");void x.offsetWidth;x.textContent=msgs[i];x.classList.add("in")},700);
}
// Se queda al menos un momento para que se lea (y no parpadee); luego se desvanece
const entryReady=()=>new Promise(r=>setTimeout(r,Math.max(0,1300-(performance.now()-entryT0))));
function hideEntry(){const ov=document.getElementById("entry");clearInterval(entryTimer);if(!ov||ov.classList.contains("out"))return;ov.classList.add("out");setTimeout(()=>ov.remove(),350)}
async function boot(){
  entryMsgs();
  try{
    const [prods,recs]=await Promise.all([getJSON("data/productos.json"),getJSON("data/recetas.json")]);
    setProducts(prods.productos);setRecipes(recs.recetas);
  }catch(e){main.innerHTML=`<section class="view"><div class="empty"><h2>No se han podido cargar las recetas</h2><p>Comprueba la conexión y vuelve a abrir la app.</p></div></section>`;return}
  try{FEST=await getJSON("data/festivos.json")}catch(e){FEST=null}
  try{SUPERS=(await getJSON("data/supermercados.json")).supermercados}catch(e){SUPERS=[{id:"mercadona",nombre:"Mercadona",estado:"activo"}]}
  await loadMyPhotos();
  try{DISHPHOTOS=await getJSON("data/fotos_platos.json")}catch(e){DISHPHOTOS={}}
  PR=loadSavedPrices();
  // Precios de la zona del usuario: el almacén que corresponde a su código postal (si aún no está, los de la zona principal)
  try{ZONES=await getJSON("data/zonas.json",true)}catch(e){ZONES=null}
  const wh=ZONES&&S.home.cp?ZONES.cp[S.home.cp]:null;
  zoneMissing=!!(ZONES&&S.home.cp&&!wh);
  const prUrl=wh&&wh!==ZONES.principal?`data/precios/${wh}.json`:"data/precios.json";
  if(PR&&PR.codigo_postal_almacen&&wh&&PR.codigo_postal_almacen!==wh)PR=null;
  // Código postal sin precios propios: se pide solo al servidor (una vez por código postal)
  if(zoneMissing&&/^\d{5}$/.test(S.home.cp)&&S.zoneAsked!==S.home.cp){
    getJSON("data/config.json",true).then(c=>{if(c&&c.avisos&&c.avisos.url)return fetch(c.avisos.url.replace(/\/$/,"")+"/zona",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({cp:S.home.cp})})})
      .then(r=>{if(r&&r.ok){S.zoneAsked=S.home.cp;save()}}).catch(()=>{})}
  try{const fresh=await getJSON(prUrl+"?t="+Date.now(),true);
    if(fresh&&fresh.productos){PR=fresh;prOffline=false;try{localStorage.setItem("taper-precios",JSON.stringify(PR))}catch(e){}}}
  catch(e){prOffline=!!PR}
  try{PS=JSON.parse(localStorage.getItem("taper-precios-supers")||"null")}catch(e){PS=null}
  try{const f=await getJSON("data/precios_supers.json?t="+Date.now(),true);if(f&&f.supers){PS=f;try{localStorage.setItem("taper-precios-supers",JSON.stringify(PS))}catch(e){}}}catch(e){}
  try{AJ=JSON.parse(localStorage.getItem("taper-ajustes")||"null")}catch(e){AJ=null}
  try{NEWS=(await getJSON("data/novedades.json",true)).versiones}catch(e){NEWS=null}
  try{CFG=await getJSON("data/config.json",true)}catch(e){CFG={}}
  try{if(CFG.avisos&&CFG.avisos.url){const a=await (await fetch(CFG.avisos.url.replace(/\/$/,"")+"/ajustes",{cache:"no-store"})).json();if(a&&a.productos){AJ=a;try{localStorage.setItem("taper-ajustes",JSON.stringify(AJ))}catch(e){}}}}catch(e){}
  // Al abrir, la semana actual y la siguiente tienen menú si ya se había planificado alguna
  if(S.onboarded){
    // Al abrir no se cambia ningún plato ya planificado: solo se rellenan los huecos vacíos (y lo que no se pueda comer por alergias)
    ensureHorizon();for(const s of Object.keys(S.plans))if(addDays(s,6)>=todayISO())ensureWeek(s);save();
    // Si el plan aún no ha empezado, el Menú abre directamente en el mes en que empieza
    if(S.home.start&&S.home.start>todayISO()&&!weeksInMonth(month).some(s=>addDays(s,6)>=S.home.start))month=S.home.start.slice(0,7);
    // Mes nuevo con presupuesto: solo se calcula si llega (se enseña en el Menú); el menú no se rehace solo, solo si lo pides
    if(budgetSet()&&!(S.budgetInfo&&S.budgetInfo[budgetMonths()[0]])){try{checkBudget()}catch(e){console.error(e)}}}
  await entryReady();
  render();hideEntry();miraBuzon();publicaMenu();
  // Tras actualizar: explica qué ha mejorado (no a quien acaba de empezar); y avisa si su receta sugerida ya está
  const approved=checkApprovedSuggestions();
  if(approved)showApproved(approved);
  else if(S.onboarded&&NEWS&&(S.seenVersion||0)<APP_VERSION)openNews(false);
  else if(!S.onboarded){S.seenVersion=APP_VERSION;save()}
  checkUpdate();startCounter();
  await mergeLater();
  if(avisosOn()&&S.notif&&S.notif.on){shareWithSW().catch(()=>{});queueSyncAvisos()}
  trackOnBoot();checkAvisos();applyAccent();applySkin();if(servidorOn())loadStats().then(()=>{applyAccent();applySkin()}).catch(()=>{});
  {const u=new URLSearchParams(location.search),k=["hecho","si","no","abrir"].find(x=>u.get(x));if(k){notifAction(k,u.get(k));history.replaceState(null,"",location.pathname)}}
  checkSharedTicket().then(t=>{if(!t)casaOnBoot().then(j=>{if(!j&&!shareOnBoot())setTimeout(()=>openRateDialog(),1500)})});
  navigator.serviceWorker&&navigator.serviceWorker.addEventListener("message",e=>{if(!e.data||!e.data.tipo)return;if(e.data.tipo==="aplazado")mergeLater();else notifAction(e.data.tipo,e.data.tag)});watchPermission();checkTransferOnBoot();queueTransfer();
}
boot().catch(e=>console.error(e)).finally(hideEntry);
if("serviceWorker" in navigator&&location.protocol!=="file:")navigator.serviceWorker.register("sw.js").catch(()=>{});
