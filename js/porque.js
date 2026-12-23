/* Táper · por qué sale cada plato y qué ha cambiado al rehacer el menú.
   Las razones se calculan al enseñarlas, con los datos de ese hueco: solo se dice lo que se puede comprobar. */
"use strict";

function whyDish(sl,r){
  const wk=S.plans[weekStartFor(sl.date)],v=wk&&wk.slots[sl.id];if(!v||v.recipe!==r.id)return [];
  const o=[],add=(e,t)=>o.push([e,t]),people=slotPeople(sl),who=p=>isMe(p)?"ti":personName(p),join=a=>a.length>1?a.slice(0,-1).join(", ")+" y "+a[a.length-1]:a[0]||"";
  if(v.sobra)add("🥡","Son sobras de lo que ya cocinaste: no hay que comprar nada");
  else if(v.rep){const d=v.rep.slice(0,10);add("🍲",`Se cocina el ${DAYS[dow(d)].toLowerCase()} y da para dos días`)}
  else if(v.manual)add("👆","Lo elegiste tú");
  else if(sl.fixed&&sl.fixed.recipe===r.id)add("📌","Es un plato fijo de tu semana");
  // Alergias y dieta de quien lo come
  if(people.every(p=>canEat(p,r))){
    const al={};for(const p of people)for(const a of p.allergies||[])if(ALLERGENS[a])(al[a]=al[a]||[]).push(who(p));
    for(const [a,ps] of Object.entries(al))add("🛡️",`Su receta no lleva ${ALLERGENS[a].split(" (")[0].toLowerCase()} (por ${join(ps)}). Mira la etiqueta`);
    const dt={};for(const p of people)if(dietOf(p)!=="omni")(dt[dietOf(p)]=dt[dietOf(p)]||[]).push(who(p));
    for(const [d,ps] of Object.entries(dt))add(DIETS[d][0],`Encaja con la dieta de ${join(ps)}: ${DIETS[d][1].toLowerCase()}`);
  }
  // El cole: lo que comió ese día y la cena no repite
  const av=cAvoid(sl);if(av&&av.length&&!comedorClash(r,av))add("🏫",`No repite lo del cole de ese día (${join(av.map(t=>CNOUN[t]||t))})`);
  if(sl.tupper.length&&!v.rep&&!v.sobra&&r.fridge>=1&&S.home.cookMode!=="lote")add("🥡",`Sirve para el táper del día siguiente: aguanta ${r.fridge} ${r.fridge===1?"día":"días"} en la nevera`);
  if(sl.need.why.length&&((sl.need.carbs&&r.type==="c")||(sl.need.prot&&(r.prot||0)>=38)))add("💪",`${sl.need.carbs&&r.type==="c"?"Lleva hidratos":"Tiene mucha proteína"}: ${sl.need.why[0]}`);
  const fav=people.filter(p=>dishPref(p,r.id)>=1.5);if(fav.length)add("❤️",`Está entre los favoritos de ${join(fav.map(who))}`);
  // Un paquete que se reparte con otro plato de la semana (ninguno de los dos lo gasta entero)
  if(!v.sobra&&!v.rep){const x=sharedPack(sl,r,wk);if(x)add("♻️",`Aprovecha la compra de ${cleanName(x.pid)}: también va en «${x.r.name}»`)}
  const c=cheapRank(sl,r);if(c)add("💶",`Sale por ${eur(c.cost)} la ración: más barato que ${c.pct} de cada 100 platos que os encajan`);
  if((me().goals||[]).includes("rapido")&&recipeTime(r)<=20)add("⚡",`Se hace en ${recipeTime(r)} minutos, y pediste platos rápidos`);
  if(o.length<4&&(r.group==="pescado"||r.group==="legumbre"))add("⚖️",`Procuro que haya algo de ${r.group} cada semana`);
  return o.slice(0,5);
}
function sharedPack(sl,r,wk){
  let best=null;const mine=slotIng(r,sl);
  for(const o of buildSlots(weekStartFor(sl.date))){const v=wk.slots[o.id],x=v&&RX[v.recipe];if(!x||o.id===sl.id||x.id===r.id||v.rep||v.sobra)continue;
    for(const [pid,q] of slotIng(x,o)){const m=mine.find(([p])=>p===pid);if(!m||COMMON.has(pid)||P[pid].unit==="ud"&&P[pid].env===1)continue;
      const tot=m[1]+q;if(tot>P[pid].env*1.03)continue;   // tiene que caber de verdad en un solo paquete
      const val=price(pid)*(m[1]/P[pid].env);if(val>=0.2&&(!best||val>best.val))best={pid,r:x,val}}}
  return best;
}
// Solo si de verdad está entre lo barato de lo que se puede poner en ese hueco (el 40 % de abajo)
function cheapRank(sl,r){
  const all=candidates(sl);if(all.length<10)return null;const cost=rationCost(r),more=all.filter(x=>rationCost(x)>cost+0.005).length,pct=Math.floor(more/all.length*100);
  return pct>=60?{cost,pct}:null;
}
function whyHTML(sl,r){
  let w=[];try{w=whyDish(sl,r)}catch(e){console.error(e)}
  return w.length?`<div class="infobox whybox"><b>Por qué este plato</b><ul>${w.map(([e,t])=>`<li><span aria-hidden="true">${e}</span><span>${esc(t)}</span></li>`).join("")}</ul></div>`:"";
}

/* ---------- Qué ha cambiado ---------- */
// Foto del menú de hoy en adelante y de lo que cuesta cada mes
function menuLook(){
  const ms=budgetMonths(),today=todayISO(),dish={};
  for(const w of Object.values(S.plans))for(const [id,x] of Object.entries(w.slots||{}))if(id.slice(0,10)>=today&&x&&RX[x.recipe])dish[id]=x.recipe;
  return {ms,tot:ms.map(m=>shopping(m).total),bud:ms.map(m=>budgetSet(m)?monthBudget(m):null),dish};
}
const menuDiff=(a,b)=>[...new Set(Object.keys(a.dish).concat(Object.keys(b.dish)))].filter(id=>a.dish[id]!==b.dish[id]).sort((x,y)=>x.slice(0,10).localeCompare(y.slice(0,10))||y.slice(11).localeCompare(x.slice(11))).map(id=>({id,antes:a.dish[id]||null,despues:b.dish[id]||null}));
// open: cada plato nuevo se puede tocar para ver su ficha (y por qué sale)
function dishChangesHTML(ch,open){
  if(!ch.length)return "";const nm=id=>id?esc(RX[id].name):"sin plato";
  const row=c=>{const d=c.id.slice(0,10),t=`<b>${nm(c.despues)}</b><small>${esc(DSHORT[dow(d)])} ${esc(shortDate(d))}, ${esc(c.id.slice(11))} · antes: ${nm(c.antes)}</small>`;
    return open&&c.despues?`<button class="alt" data-chg="${esc(c.despues)}~${esc(c.id)}">${t}</button>`:`<div class="fixed"><span>${t}</span></div>`};
  return `<details class="more"><summary>Ver qué platos cambian</summary>${ch.slice(0,40).map(row).join("")}${ch.length>40?`<p class="small muted">…y ${ch.length-40} más.</p>`:""}</details>`;
}
// Después de rehacer el menú: cuántos platos han cambiado, cuáles y cuánto cuesta ahora
function showChanges(a){
  const b=menuLook(),ch=menuDiff(a,b);if(!ch.length)return 0;
  showDialog(`<div class="mod">${closeBtn}<h2>Tu menú ha cambiado</h2>
    <p><b>${ch.length===1?"Ha cambiado 1 plato":`Han cambiado ${ch.length} platos`} de ${Object.keys(b.dish).length}.</b> <span class="small muted">Lo ya comprado, cocinado o elegido a mano se queda.</span></p>
    <table class="wtable"><tr><th style="text-align:left">Compra del mes</th><th>Antes</th><th>Ahora</th></tr>${b.ms.map((m,i)=>`<tr><td>${esc(mesCap(m))}</td><td>${eur(a.tot[i])}</td><td><b>${eur(b.tot[i])}</b></td></tr>`).join("")}</table>
    ${dishChangesHTML(ch,true)}<p class="small muted">Toca un plato para ver por qué sale.</p>
    <div class="actions"><button class="btn wide" data-x>Entendido</button></div></div>`);
  dlg.querySelectorAll("[data-chg]").forEach(x=>x.onclick=()=>{const [rid,sid]=x.dataset.chg.split("~");openRecipe(rid,sid)});
  return ch.length;
}
