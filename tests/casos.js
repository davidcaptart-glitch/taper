/* Táper · casos sueltos: situaciones concretas que el mes simulado puede no pisar según el azar.
   Cada caso parte de la casa de David y Lukas (tests/casa-david.js) con el menú de noviembre hecho. */
"use strict";
const { cargarApp, informe } = require("./harness.js");
const { crearCasa, fecha, hueco, lukasEsperado, sumaDias } = require("./casa-david.js");
const T = informe("Casos sueltos");

function casa(hoy = "2026-11-01T10:00:00") {
  const app = cargarApp({ semilla: 7, hoy }); crearCasa(app); app.ev("ensureHorizon();save()");
  return app;
}
// run.js los reparte en varios procesos (PARTE="0/3"): cada uno hace los suyos; sin PARTE, todos
const [PARTE, PARTES] = (process.env.PARTE || "0/1").split("/").map(Number); let nCaso = 0;
function caso(id, nombre, f) {
  if (nCaso++ % PARTES !== PARTE) return;
  T.def(id, nombre);
  try { f() } catch (e) { T.falla(id, nombre, "el caso ha lanzado un error: " + e.message + " | " + String(e.stack).split("\n").slice(1, 3).join(" | ")) }
}

/* 1. Una cena que repite el plato de la víspera ya está hecha: no hay que descongelar nada para ella */
caso("descongelar", "Avisos: no se pide descongelar para una cena que repite un plato ya cocinado", () => {
  const app = casa(), { ev } = app;
  // Viernes 13 y sábado 14: David solo (no es fin de semana de Lukas); el viernes no hay táper (el sábado se cocina)
  const rid = ev(`R.find(r=>!r.small&&!r.cap&&r.fridge>=2&&r.ing.some(([p])=>P[p].thaw)&&candidates(slotFor("2026-11-13","cena")).includes(r)).id`);
  ev(`(function(){const wk=S.plans["2026-11-09"];wk.slots["2026-11-13|cena"]={recipe:"${rid}",locked:true};wk.slots["2026-11-14|cena"]={recipe:"${rid}",rep:"2026-11-13|cena"};save()})()`);
  const valida = ev(`(function(){const s="2026-11-09",wk=S.plans[s],sl=buildSlots(s),x=sl.find(o=>o.id==="2026-11-14|cena"),keep=wk.slots[x.id];delete wk.slots[x.id];const ok=repeatOk(wk,x,"2026-11-13|cena",sl);wk.slots[x.id]=keep;return ok})()`);
  T.ok("descongelar", "Avisos: no se pide descongelar para una cena que repite un plato ya cocinado", valida, "la cena repetida de prueba no cumple las reglas de la app (repeatOk): el caso está mal planteado");
  const rx = ev(`RX["${rid}"]`), carne = ev(`RX["${rid}"].ing.filter(([p])=>P[p].thaw).map(([p])=>P[p].name).join(", ")`);
  for (const [cuando, cocinar] of [["2026-11-13T08:00:00", false], ["2026-11-13T20:45:00", true]]) {
    app.reloj(cuando);
    if (cocinar) ev(`markCooked(slotFor("2026-11-13","cena"))`);
    const malos = ev(`buildSchedule().filter(a=>a.tag==="thaw|2026-11-14|cena").map(a=>a.title+": "+a.body)`);
    T.ok("descongelar", "Avisos: no se pide descongelar para una cena que repite un plato ya cocinado", !malos.length,
      `${fecha(cuando.slice(0, 10))} ${cuando.slice(11, 16)}${cocinar ? " (ya cocinado el viernes)" : ""}: sale «${malos[0]}» para la cena del sábado 14, que repite «${rx.name}» del viernes (${carne} ya está cocinado)`);
  }
});

/* 2. Si Lukas viene la noche de una cena repetida, la repetida se quita (con niños no se repite) */
caso("repetida-lukas", "Cenas: si Lukas viene la noche de una cena repetida, deja de ser repetida al recalcular", () => {
  const app = casa(), { ev } = app;
  const rid = ev(`R.find(r=>!r.small&&!r.cap&&r.fridge>=2&&r.kid&&candidates(slotFor("2026-11-13","cena")).includes(r)).id`);
  ev(`(function(){const wk=S.plans["2026-11-09"];wk.slots["2026-11-13|cena"]={recipe:"${rid}"};wk.slots["2026-11-14|cena"]={recipe:"${rid}",rep:"2026-11-13|cena"};save()})()`);
  app.reloj("2026-11-10T09:00:00");
  ev(`(function(){const o=S.days["2026-11-14"]=S.days["2026-11-14"]||{};o.kids={k1:{comida:false,cena:true}};const st=weekStartFor("2026-11-14");save();ensureWeek(st);save()})()`);
  const v = ev(`S.plans["2026-11-09"].slots["2026-11-14|cena"]`) || {};
  T.ok("repetida-lukas", "Cenas: si Lukas viene la noche de una cena repetida, deja de ser repetida al recalcular", !v.rep && v.recipe !== rid,
    `sáb 14/11 cena con Lukas: sigue ${v.rep ? "repitiendo" : "con"} «${ev(`RX["${v.recipe}"]&&RX["${v.recipe}"].name`)}» del viernes`);
  T.ok("repetida-lukas", "Cenas: si Lukas viene la noche de una cena repetida, deja de ser repetida al recalcular", ev(`slotFor("2026-11-14","cena").kids.length`) === 1, "la cena del sábado 14 no cuenta a Lukas");
});

/* 3. El mismo ticket dos veces no cuenta dos veces */
caso("ticket-doble", "Tickets: subir dos veces el mismo ticket no lo cuenta dos veces", () => {
  const app = casa("2026-11-03T18:00:00"), { ev } = app;
  const tk = { date: "2026-11-03", total: 12.5, super: "mercadona", fact: "2345-012-555555", lines: [{ qty: 1, desc: "LECHE", amount: 5.5, food: true, pid: "leche" }, { qty: 1, desc: "HUEVOS", amount: 7, food: true, pid: "huevos" }] };
  app.ctx.__tk = tk;
  ev(`saveTicket(JSON.parse(JSON.stringify(__tk)),"2026-11-03",{m:"2026-11",key:"0"})`);
  const p1 = ev(`paidOf("2026-11").total`);
  ev(`saveTicket(JSON.parse(JSON.stringify(__tk)),"2026-11-03",{m:"2026-11",key:"0"})`);
  T.ok("ticket-doble", "Tickets: subir dos veces el mismo ticket no lo cuenta dos veces", ev("S.tickets.length") === 1 && ev(`paidOf("2026-11").total`) === p1 && p1 === 12.5,
    `tras subirlo dos veces: ${ev("S.tickets.length")} tickets, pagado ${ev(`paidOf("2026-11").total`)} (una vez: ${p1})`);
});

/* 4. «Guardarlo así» dos veces no duplica las bolsas del pedido */
caso("pedido-doble", "Pedido: guardarlo dos veces no duplica las bolsas ni lo que hay en casa", () => {
  const app = casa(), { ev } = app;
  app.reloj("2026-11-03T10:00:00");
  ev(`S.pedido={"2026-11":{entrega:"2026-11-03",estado:"llegado",at:"2026-11-01"}};save()`);
  ev(`__p=shopping("2026-11").lists.mes.items.filter(it=>pedBagged(it.pid)).map(it=>pedBagPlan("2026-11",it));storePedido("2026-11",__p)`);
  const n1 = ev("S.bolsas.length"), st1 = JSON.stringify(ev("despensaState().stock"));
  ev(`storePedido("2026-11",__p)`);
  T.ok("pedido-doble", "Pedido: guardarlo dos veces no duplica las bolsas ni lo que hay en casa", n1 > 0 && ev("S.bolsas.length") === n1 && JSON.stringify(ev("despensaState().stock")) === st1,
    `bolsas: ${n1} y luego ${ev("S.bolsas.length")}`);
});

/* 5. Festivo entre semana (martes 8 de diciembre): Lukas no tiene cole y come en casa; esa comida se cocina */
caso("festivo", "Festivos: el martes 8 de diciembre Lukas come en casa y la comida se cocina", () => {
  const app = casa("2026-11-24T17:00:00"), { ev } = app;
  ev(`ensureHorizon();genWeekFromScratch("2026-12-07");save()`);
  const esta = ev(`peopleAt("2026-12-08","comida").some(p=>p.id==="k1")`), st = ev(`mealState("2026-12-08","comida")`), sl = ev(`slotFor("2026-12-08","comida")`);
  T.ok("festivo", "Festivos: el martes 8 de diciembre Lukas come en casa y la comida se cocina", esta === lukasEsperado(app, "2026-12-08", "comida") && esta && st === "cocinar" && sl && sl.kids.length === 1,
    `mar 8/12 comida: Lukas ${esta ? "está" : "no está"}, la comida es «${st}»`);
  // La víspera ya no deja táper (al día siguiente se cocina)
  T.ok("festivo", "Festivos: el martes 8 de diciembre Lukas come en casa y la comida se cocina", ev(`slotFor("2026-12-07","cena").tupper.length`) === 0, "la cena del lunes 7 sigue dejando táper para un día que se cocina");
});

/* 6. Sobras: un plato de 1 día de nevera con raciones de más caduca al día siguiente */
caso("sobras", "Sobras: un plato de 1 día cocinado con raciones de más se avisa y caduca a su día", () => {
  const app = casa(), { ev } = app;
  app.reloj("2026-11-05T20:30:00");
  const rid = ev(`R.find(r=>!r.small&&!r.cap&&r.fridge===1&&candidates(slotFor("2026-11-05","cena")).includes(r)).id`);
  ev(`S.plans["2026-11-02"].slots["2026-11-05|cena"]={recipe:"${rid}",locked:true,manual:true};save();const x=slotFor("2026-11-05","cena");markCooked(x,cookPortions(x)+2)`);
  const ver = d => { app.reloj(d + "T22:00:00"); const x = ev(`cookedLeftovers().find(y=>y.key==="2026-11-05|cena")`); return x ? { ...x, w: ev(`leftoverWhen(cookedLeftovers().find(y=>y.key==="2026-11-05|cena"))`) } : null };
  const j = ver("2026-11-05"), v = ver("2026-11-06"), s = ver("2026-11-07");
  T.ok("sobras", "Sobras: un plato de 1 día cocinado con raciones de más se avisa y caduca a su día", j && j.expires === "2026-11-06" && v && v.w.cls === "warn" && s && s.w.cls === "bad",
    `jueves: ${j && j.portions + " rac, caduca " + j.expires} · viernes: ${v && v.w.txt} · sábado: ${s && s.w.txt}`);
  T.ok("sobras", "Sobras: un plato de 1 día cocinado con raciones de más se avisa y caduca a su día", v && Math.abs(v.portions - 2) < 0.01, `el viernes (comido ya el táper) quedan ${v && v.portions} raciones y deberían quedar 2`);
});

/* 7. Antes de la primera compra (lunes 2; el fresco y el pedido llegan el martes 3): ni un plato con cosas que no hay,
      ni postre; si apuntas lo que tienes en casa, sale un plato con eso */
caso("primer-dia", "Primer día: antes de la primera compra, «Aún no has comprado: usa lo que tengas» o un plato con lo que hay en casa", () => {
  const N = "Primer día: antes de la primera compra, «Aún no has comprado: usa lo que tengas» o un plato con lo que hay en casa";
  const app = casa(), { ev } = app, id = "2026-11-02|cena";
  const v0 = ev(`S.plans["2026-11-02"].slots["${id}"]`) || {};
  T.ok("primer-dia", N, ev(`casaSlot(S.plans["2026-11-02"].slots["${id}"])`), `lun 2/11 cena, sin nada en casa: ${v0.recipe ? "«" + ev(`RX["${v0.recipe}"].name`) + "»" : JSON.stringify(v0)}`);
  T.ok("primer-dia", N, !ev(`monthUses("2026-11").some(u=>u.date==="2026-11-02"&&u.pid)`), "la compra pide cosas para el lunes 2, que llegan el martes 3");
  // Apunta en «En casa › Añadir» lo que lleva un plato que encaja (con un poco de margen)
  const rid = ev(`(function(){const sl=slotFor("2026-11-02","cena"),wk=S.plans["2026-11-02"],ss=buildSlots("2026-11-02");return candidates(sl).filter(r=>r.kid&&!kidClash(wk,ss,sl,r.id))[0].id})()`);
  app.reloj("2026-11-01T18:00:00");
  ev(`(function(){const sl=slotFor("2026-11-02","cena");for(const [pid,q] of slotIng(RX["${rid}"],sl))despensaData().adj.push(newAdj(pid,q*1.2+P[pid].env*0));save();ensureWeek("2026-11-02");save()})()`);
  const v = ev(`S.plans["2026-11-02"].slots["${id}"]`) || {}, miss = ev(`(function(){const sl=slotFor("2026-11-02","cena"),v=S.plans["2026-11-02"].slots["${id}"];return RX[v.recipe]?missingFor(RX[v.recipe],sl,homeInv(sl)||{}):["(sin receta)"]})()`);
  T.ok("primer-dia", N, v.recipe && !miss.length, () => `tras apuntar lo que hay en casa, lun 2/11 cena: ${v.recipe ? "«" + ev(`RX["${v.recipe}"].name`) + "», falta " + miss.join(", ") : "sigue sin plato"}`);
});

/* 8. Lo ya comprado no se rehace: «Rehacer esta semana», rehacerla entera, el menú del comedor; y si lo cambias tú, lo que falta va a la compra */
caso("comprado", "Días ya comprados: no se rehacen y, si cambias uno a mano, lo que falta va a la próxima compra y se dice", () => {
  const N = "Días ya comprados: no se rehacen y, si cambias uno a mano, lo que falta va a la próxima compra y se dice";
  const app = casa(), { ev } = app;
  app.reloj("2026-11-03T09:00:00");
  ev(`markShopDone("2026-11","mes");markShopDone("2026-11","0")`);
  app.reloj("2026-11-04T09:00:00");
  T.ok("comprado", N, ev("boughtUntil()") === "2026-11-09", `el martes 3 se compró lo de hasta el lunes 9 y boughtUntil dice ${ev("boughtUntil()")}`);
  const foto = () => JSON.stringify(Object.entries(ev(`S.plans["2026-11-02"].slots`)).filter(([k]) => k >= "2026-11-04").sort());
  const antes = foto(), l9 = ev(`S.plans["2026-11-09"].slots["2026-11-09|cena"]`).recipe;
  ev(`genWeekFromScratch("2026-11-02");ensureWeek("2026-11-02",true);genWeekFromScratch("2026-11-09");save()`);
  T.ok("comprado", N, foto() === antes && ev(`S.plans["2026-11-09"].slots["2026-11-09|cena"]`).recipe === l9, "rehacer la semana cambia platos de días ya comprados (4 al 9)");
  // El comedor dice que el lunes 9 comió lo mismo que su cena (ya comprada): no se cambia
  ev(`(function(){const t=recipeTypes(RX["${l9}"]);S.comedor={k1:{"2026-11-09":{txt:"prueba",tipos:t}}};save();comedorReplan(["2026-11-09"])})()`);
  T.ok("comprado", N, ev(`S.plans["2026-11-09"].slots["2026-11-09|cena"]`).recipe === l9, "el menú del comedor cambia la cena del lunes 9, ya comprada");
  // Cambiar plato el jueves 5: primero lo que sale de casa; si eliges uno al que le falta algo, va a la próxima compra (la del martes 10)
  const alt = ev(`alternatives(slotFor("2026-11-05","cena"),40).map(a=>a.miss?a.miss.length:-1)`);
  T.ok("comprado", N, alt.every((n, i) => !i || n >= alt[i - 1]), `las alternativas de un día ya comprado no van primero las que salen de casa: ${alt.join(",")}`);
  const r = ev(`(function(){const sl=slotFor("2026-11-05","cena"),inv=homeInv(sl)||{},wk=S.plans["2026-11-02"],ss=buildSlots("2026-11-02"),x=candidates(sl).find(r=>!kidClash(wk,ss,sl,r.id)&&missingFor(r,sl,inv).length),a=x&&{r:x,miss:missingFor(x,sl,inv)};if(!a)return null;const add=setSlotRecipe(sl,a.r.id);return {rid:a.r.id,add,miss:a.miss,xb:(S.extraBuy||{})["2026-11"]||{}}})()`);
  T.ok("comprado", N, r && r.add.length && r.miss.every(p => (r.xb["1"] || {})[p] > 0), () => `cambiar a mano la cena del jueves 5 por uno al que le falta algo: añadido ${JSON.stringify(r && r.add)}, en la compra del martes 10: ${JSON.stringify(r && r.xb)}`);
});

/* 9. Sobras con «Cambiar plato › Con sobras»: el domingo sobra y el lunes se come; no se compra otra vez, no se ofrece pasado y se gasta */
caso("con-sobras", "Sobras: «Con sobras» se queda en el menú, no se compra otra vez, se gasta al comerla y no se ofrece pasada", () => {
  const N = "Sobras: «Con sobras» se queda en el menú, no se compra otra vez, se gasta al comerla y no se ofrece pasada";
  const app = casa(), { ev } = app, coc = "2026-11-08|cena", sid = "2026-11-09|cena";
  app.reloj("2026-11-08T20:30:00");
  const rid = ev(`R.find(r=>!r.small&&!r.cap&&r.fridge>=3&&r.kid&&candidates(slotFor("2026-11-08","cena")).includes(r)&&candidates(slotFor("2026-11-09","cena")).includes(r)).id`);
  ev(`S.plans["2026-11-02"].slots["${coc}"]={recipe:"${rid}",locked:true,manual:true};save();const x=slotFor("2026-11-08","cena");markCooked(x,cookPortions(x)+3)`);
  app.reloj("2026-11-09T09:00:00");
  // Lo que ofrece «Con sobras» (openSwap) y lo que hace al tocarlo
  // (lo que ya tiene comida prevista, el táper de hoy, no se ofrece: free)
  const of = ev(`cookedLeftovers().filter(x=>x.free>=0.25&&x.expires>="2026-11-09"&&x.key!=="${sid}").map(x=>x.key)`);
  const p0 = ev(`(cookedLeftovers().find(x=>x.key==="${coc}")||{}).free`) || 0;
  T.ok("con-sobras", N, of.includes(coc), `el lunes 9, «Con sobras» no ofrece lo que sobró el domingo: ${of.join(", ")}`);
  ev(`(function(){const x=cookedLeftovers().find(y=>y.key==="${coc}"),wk=S.plans["2026-11-09"];wk.slots["${sid}"]={recipe:x.rid,rep:x.key,sobra:true,locked:true,manual:true};save();
    ensureHorizon();for(const s of Object.keys(S.plans))if(addDays(s,6)>=todayISO())ensureWeek(s);save();safetyAll()})()`);
  const v = ev(`S.plans["2026-11-09"].slots["${sid}"]`) || {};
  T.ok("con-sobras", N, v.sobra && v.rep === coc && v.recipe === rid, () => `tras recalcular, la cena del lunes 9 ya no son las sobras: ${JSON.stringify(v)}`);
  T.ok("con-sobras", N, !ev(`monthUses("2026-11").some(u=>u.slot&&u.slot.id==="${sid}")`), "la compra vuelve a pedir lo de las sobras del lunes 9");
  const pl = ev(`slotFor("2026-11-09","cena").portions`);
  T.ok("con-sobras", N, ev(`(cookedLeftovers().find(x=>x.key==="${coc}")||{}).free`) < 0.25 || p0 - pl > 0.24, "con las sobras ya puestas para el lunes, «Con sobras» las sigue ofreciendo enteras");
  app.reloj("2026-11-09T23:00:00");
  const x1 = ev(`cookedLeftovers().find(x=>x.key==="${coc}")`), p1 = x1 ? x1.portions : 0;
  T.ok("con-sobras", N, Math.abs(Math.max(0, p0 - pl) - p1) < 0.26, `comido el táper y cenadas las sobras (${pl} raciones) quedan ${p1} de ${p0} libres`);
  // Pasada la fecha, no se ofrece
  app.reloj(`2026-11-${String(8 + ev(`RX["${rid}"].fridge`) + 1).padStart(2, "0")}T09:00:00`);
  const d = app.ahora().slice(0, 10), of2 = ev(`cookedLeftovers().filter(x=>x.free>=0.25&&x.expires>="${d}").map(x=>x.key)`);
  T.ok("con-sobras", N, !of2.includes(coc), `el ${fecha(d)}, ya caducado, «Con sobras» sigue ofreciendo lo del domingo 8`);
});

/* 10. Alguien que «está siempre» (la abuela, que come lo del táper en casa): en cada comida y en las raciones */
caso("siempre", "Familia: alguien que está siempre come en cada comida y cuenta en las raciones", () => {
  const N = "Familia: alguien que está siempre come en cada comida y cuenta en las raciones";
  const app = casa(), { ev } = app;
  ev(`(function(){S.people.push({...defaultAdult(),id:"a2",name:"Abuela",ageRange:"65+",age:ageOf("65+"),tupper:true,presence:{type:"siempre"},mealsSet:true});save();
    for(const s of Object.keys(S.plans))genWeekFromScratch(s);save()})()`);
  let n = 0;
  for (let d = "2026-11-02"; d <= "2026-11-30"; d = sumaDias(d, 1)) for (const meal of ["comida", "cena"]) {
    const esta = ev(`peopleAt("${d}","${meal}").some(p=>p.id==="a2")`); n++;
    T.ok("siempre", N, esta, `${fecha(d)} ${meal}: la abuela no está`);
    const st = ev(`mealState("${d}","${meal}")`);
    if (st === "cocinar") { const sl = ev(`slotFor("${d}","${meal}")`), f = ev(`(function(){const sl=slotFor("${d}","${meal}");return Math.round((sl.eaters.concat(sl.tupper).reduce((t,a)=>t+adultFactor(a,sl),0)+sl.kids.reduce((t,k)=>t+kidFactor(k,sl),0)+sl.guests)*100)/100})()`);
      T.ok("siempre", N, sl && sl.eaters.some(p => p.id === "a2") && Math.abs(sl.portions - f) < 0.01 && sl.portions >= ev(`adultFactor(S.people.find(p=>p.id==="a2"),slotFor("${d}","${meal}"))`) + 1 - 0.01, () => `${fecha(d)} ${meal}: la abuela no cuenta en las raciones (${sl && sl.portions})`) }
    if (st === "taper") { const prev = ev(`slotFor(addDays("${d}",-1),"cena")`);
      if (prev) T.ok("siempre", N, prev.tupper.some(p => p.id === "a2"), () => `${fecha(d)} comida de táper: la cena de la víspera no hace táper para la abuela`) }
  }
  T.ok("siempre", N, n === 58, `se han mirado ${n} comidas`);
});

/* 11. Cambios de un día por comidas: S.days[d].kids[id] = {comida, cena} */
caso("dia-comidas", "Cambios de un día: solo a comer o solo a cenar se respeta en quién come y en las raciones", () => {
  const N = "Cambios de un día: solo a comer o solo a cenar se respeta en quién come y en las raciones";
  const app = casa(), { ev } = app;
  const cambia = (d, o) => ev(`(function(){const x=S.days["${d}"]=S.days["${d}"]||{};x.kids=x.kids||{};x.kids.k1=${JSON.stringify(o)};const st=weekStartFor("${d}");save();ensureWeek(st);save()})()`);
  for (const [d, o] of [["2026-11-07", { comida: true, cena: false }], ["2026-11-12", { comida: false, cena: true }], ["2026-11-14", { comida: true, cena: false }]]) {
    cambia(d, o);
    for (const meal of ["comida", "cena"]) {
      const esta = ev(`peopleAt("${d}","${meal}").some(p=>p.id==="k1")`), esp = lukasEsperado(app, d, meal);
      T.ok("dia-comidas", N, esta === esp && esp === o[meal], `${fecha(d)} ${meal}: Lukas ${esta ? "está" : "no está"} (puesto ${o[meal] ? "sí" : "no"})`);
      if (ev(`mealState("${d}","${meal}")`) === "cocinar") { const sl = ev(`slotFor("${d}","${meal}")`), dav = ev(`adultFactor(me(),slotFor("${d}","${meal}"))`);
        T.ok("dia-comidas", N, sl.kids.some(k => k.id === "k1") === o[meal] && (o[meal] ? sl.portions > dav + sl.tupper.length * 0 + 0.01 : true), () => `${fecha(d)} ${meal}: el hueco ${sl.kids.length ? "cuenta" : "no cuenta"} a Lukas (${sl.portions} raciones)`) }
    }
  }
});

/* ---------- Primer día y ajustes de una familia nueva (v125) ---------- */
// Ana (31-50) y Leo (6-9), recién hecho el alta el 23 de diciembre por la mañana, comprando en tienda y sin presupuesto
function casaNueva({ cp = "08784", cole = false, hoy = "2026-12-23T10:00:00" } = {}) {
  const app = cargarApp({ semilla: 7, hoy });
  app.ev(`(function(){const s=defaultState();s.onboarded=true;s.home.cp="${cp}";s.home.municipio="${cp ? "Piera" : ""}";s.home.budget.month=0;s.home.budget.week=null;
    s.home.shop.monthMode="tienda";s.home.shop.weekMode="tienda";s.home.weekTpl=[0,1,2,3,4,5,6].map(()=>({comida:"cocinar",cena:"cocinar"}));
    Object.assign(s.people[0],{name:"Ana",ageRange:"31-50"});
    s.people.push({...defaultAdult(),id:"k1",name:"Leo",kind:"nino",ageRange:"6-9",age:ageOf("6-9"),factor:factorForAge(ageOf("6-9")),goals:["sano"],tupper:false,presence:{type:"siempre"},away:{comida:${cole ? "[0,1,2,3,4]" : "[]"}},mealsSet:true,smallSet:true});
    S=mergeState(s);const t=startToday();setPlanStart(t.start,t.from);save()})()`);
  app.ponPrecios(); app.ev("ensureHorizon();save()");
  return app;
}

caso("sin-presupuesto", "Gasto: sin presupuesto nunca dice «te pasaste» y separa lo que se come de lo que sobra", () => {
  const N = "Gasto: sin presupuesto nunca dice «te pasaste» y separa lo que se come de lo que sobra";
  const { ev } = casaNueva();
  for (const m of ["2026-12", "2027-01"]) {
    const rv = ev(`monthReview("${m}")`), h = ev(`reviewHTML(monthReview("${m}"),false)`);
    T.ok("sin-presupuesto", N, rv.noBudget && rv.ok, `${m}: el resumen compara con un presupuesto que no existe`);
    T.ok("sin-presupuesto", N, !/pasaste|por encima/i.test(h), `${m}: el resumen dice que se ha pasado`);
    T.ok("sin-presupuesto", N, Math.abs(rv.eaten + rv.stock + rv.fees - rv.forecast) < 7 || rv.stock === 0, `${m}: comido ${rv.eaten} + sobra ${rv.stock} no suma lo previsto ${rv.forecast}`);
  }
  ev(`S.home.budget.month=60;save()`);
  T.ok("sin-presupuesto", N, /por encima/.test(ev(`reviewHTML(monthReview("2027-01"),false)`)), "con 60 € de tope, enero debería avisar de que va por encima");
});

caso("probar-presupuesto", "Presupuesto: enseñar qué cambia no toca nada; aplicarlo deja justo lo enseñado", () => {
  const N = "Presupuesto: enseñar qué cambia no toca nada; aplicarlo deja justo lo enseñado";
  const app = casaNueva(), { ev } = app, foto = () => ev(`JSON.stringify([S.home,S.plans,S.budgetInfo])`), antes = foto();
  ev(`__t=null;(function(){const w=shopPart(S.home);w.budget.month=150;globalThis.__t=tryHome(w)})()`);
  T.ok("probar-presupuesto", N, foto() === antes, "calcular la vista previa ha cambiado la casa o el menú");
  const t = ev(`__t`);
  T.ok("probar-presupuesto", N, t.changes.length > 0, "con 150 € no cambia ningún plato");
  T.ok("probar-presupuesto", N, Math.abs(t.months[0].tope - 75) < 0.01, `en diciembre cuentan 2 de 4 semanas: tope ${t.months[0].tope}, esperado 75`);
  ev(`__t.apply()`);
  for (const x of t.months) T.ok("probar-presupuesto", N, Math.abs(ev(`shopping("${x.m}").total`) - x.despues) < 0.01, `${x.m}: se enseñó ${x.despues} y al aplicarlo sale ${ev(`shopping("${x.m}").total`)}`);
  T.ok("probar-presupuesto", N, t.changes.every(c => (ev(`(S.plans[weekStartFor("${c.id.slice(0, 10)}")].slots["${c.id}"]||{}).recipe`) || null) === c.despues), "algún plato no es el que se enseñó");
});

caso("alta-limpia", "Primer día: ni tickets, ni congelar, ni descongelar lo que aún no se ha comprado", () => {
  const N = "Primer día: ni tickets, ni congelar, ni descongelar lo que aún no se ha comprado";
  const app = casaNueva(), { ev } = app;
  ev(`S.notif={on:true,v2:true,types:Object.fromEntries(Object.keys(NOTIF_TYPES).map(k=>[k,true]))};save()`);
  T.ok("alta-limpia", N, ev(`ticketDue().length`) === 0, "pide el ticket sin haber comprado");
  T.ok("alta-limpia", N, !ev(`thawPending()`) && !ev(`inboxItems().some(x=>/congela|nevera anoche/i.test(x.t))`), "pide congelar o descongelar el día del alta");
  T.ok("alta-limpia", N, !ev(`buildSchedule().some(a=>a.tag.startsWith("tk|")||(a.tag.startsWith("frz|")&&new Date(a.t).getDate()===23))`), "programa avisos de ticket o de congelar para hoy sin compra");
  T.ok("alta-limpia", N, !ev(`thawTonight().length`) && !ev(`buildSchedule().some(a=>a.tag.startsWith("thaw|2026-12-24"))`), "pide descongelar para mañana algo que no se ha comprado");
  // Al marcar la compra, sí
  const f = ev(`freshNow()`);
  ev(`markShopDone("${f.m}","${f.key}")`);
  T.ok("alta-limpia", N, ev(`ticketDue().some(x=>x.key==="${f.key}")`), "con la compra hecha no pide el ticket");
});

caso("sin-cp", "Código postal: es opcional, y sin él hay menú, compra y precios de referencia", () => {
  const N = "Código postal: es opcional, y sin él hay menú, compra y precios de referencia";
  const { ev } = casaNueva({ cp: "" });
  T.ok("sin-cp", N, ev(`cpValid("")&&cpValid("08784")&&!cpValid("087")`), "la validación no acepta vacío o acepta uno a medias");
  T.ok("sin-cp", N, ev(`shopping("2027-01").total`) > 0, "sin código postal no hay compra");
  T.ok("sin-cp", N, /referencia/.test(ev(`priceLine()`)), "no dice que los precios son de referencia");
});

caso("cole", "Comedor: quien come en el cole no cuenta a mediodía y Hoy ofrece subir su menú", () => {
  const N = "Comedor: quien come en el cole no cuenta a mediodía y Hoy ofrece subir su menú";
  const app = casaNueva({ cole: true }), { ev } = app;
  T.ok("cole", N, !ev(`peopleAt("2027-01-13","comida").some(p=>p.id==="k1")`) && ev(`peopleAt("2027-01-13","cena").some(p=>p.id==="k1")`), "miércoles 13 de enero: Leo debería estar solo a cenar");
  T.ok("cole", N, /Sube el de enero/.test(ev(`comedorHoyCard()`)), "Hoy no ofrece subir el menú del cole");
  ev(`(function(){const k=S.people[1],m=comedorMes(k);S.comedorNo={["k1|"+m]:true};save()})()`);
  T.ok("cole", N, ev(`comedorHoyCard()`) === "", "tras «Ahora no» sigue saliendo");
  T.ok("cole", N, casaNueva().ev(`comedorHoyCard()`) === "", "sale para un niño que come en casa");
});

caso("recuperar", "Recuperación: el código devuelve en otro móvil la familia, las alergias y el menú", () => {
  const N = "Recuperación: el código devuelve en otro móvil la familia, las alergias y el menú";
  const a = casaNueva();
  a.ev(`S.people[1].allergies=["huevo"];S.casa={id:"ABC234",k:longKey(),rev:3};S.recov=true;S.secret="s";save()`);
  const cod = a.ev(`recCode()`), nube = a.copia(`sharedPart(S)`), planes = a.ev(`JSON.stringify(S.plans)`);
  const b = cargarApp({ semilla: 9, hoy: "2026-12-23T12:00:00" });
  b.ctx.__cod = cod; b.ctx.__nube = nube;
  T.ok("recuperar", N, b.ev(`parseRecCode(__cod.toLowerCase().replace(/-/g," "))`)?.id === "ABC234", "el código escrito con espacios y en minúsculas no se entiende");
  T.ok("recuperar", N, b.ev(`parseRecCode("ABC234-CORTO")`) === null, "acepta un código incompleto");
  b.ev(`adoptCasa({...parseRecCode(__cod),rev:3,estado:__nube},"yo")`);
  T.ok("recuperar", N, b.ev(`S.onboarded&&me().name==="Ana"&&S.people[1].name==="Leo"&&S.people[1].allergies.join()==="huevo"`), "no vuelven la familia o las alergias");
  T.ok("recuperar", N, b.ev(`JSON.stringify(S.plans)`) === planes, "el menú no es el mismo");
  T.ok("recuperar", N, !("secret" in nube) && !("casa" in nube), "la copia lleva datos que son solo del móvil");
});

caso("permisos", "Datos: sin permiso no se sube nada en iPhone, y entrar en una casa guarda copia de lo que había", () => {
  const N = "Datos: sin permiso no se sube nada en iPhone, y entrar en una casa guarda copia de lo que había";
  const app = casaNueva(), { ev, ctx } = app; let subidas = 0;
  ctx.navigator.userAgent = "iPhone"; ctx.setTimeout = f => { f(); return 0 }; ctx.fetch = async u => { if (/traspaso/.test(u)) subidas++; return { status: 200, ok: true, json: async () => ({}) } };
  ev(`CFG={avisos:{url:"http://prueba"}}`);
  T.ok("permisos", N, ev(`needsTransfer()`), "el caso no simula Safari en iPhone");
  ev(`queueTransfer()`); T.ok("permisos", N, subidas === 0, "sube la copia sin permiso");
  ev(`S.trOk=true;queueTransfer()`); T.ok("permisos", N, subidas === 1, "con permiso no sube la copia");
  T.ok("permisos", N, ev(`saveSnapshot()&&snapshot().estado.people.length`) === 2, "no guarda la copia en el móvil");
});

/* ---------- Compra y precios creíbles (v126) ---------- */
caso("cantidades", "Cantidades: la lista dice lo que se compra y lo que se usará, sin decimales y sin pasarse", () => {
  const N = "Cantidades: la lista dice lo que se compra y lo que se usará, sin decimales y sin pasarse";
  const { ev, copia } = casaNueva();
  T.ok("cantidades", N, ev(`buyTxt("huevos",1,9.6)`) === "1 docena · usarás 10", `9,6 huevos: «${ev(`buyTxt("huevos",1,9.6)`)}»`);
  T.ok("cantidades", N, ev(`buyTxt("huevos",1,12.3)`) === "1 docena · lo usarás todo", `12,3 huevos: «${ev(`buyTxt("huevos",1,12.3)`)}»`);
  T.ok("cantidades", N, ev(`buyTxt("feta",1,48)`) === "150 g · usarás 50 g", `48 g de feta: «${ev(`buyTxt("feta",1,48)`)}»`);
  for (const x of copia(`["2026-12","2027-01"].flatMap(m=>monthItems(m).items.map(i=>({pid:i.pid,t:buyTxt(i.pid,i.packs,i.q),ud:P[i.pid].unit==="ud"})))`))
    T.ok("cantidades", N, !(x.ud && /\d,\d|½/.test(x.t)) && !/NaN|undefined/.test(x.t), `${x.pid}: «${x.t}»`);
  T.ok("cantidades", N, ev(`P.tofu.sec===P.seitan.sec&&STORE_ORDER.includes(P.tofu.sec)&&!/queso|pizza/i.test(P.tofu.sec)`), "el tofu y el seitán no están en su pasillo");
});

caso("comparar-super", "Comparativa: lo que se enseña es lo que sale al cambiar de súper, y los precios viejos no cuentan", () => {
  const N = "Comparativa: lo que se enseña es lo que sale al cambiar de súper, y los precios viejos no cuentan";
  const app = casaNueva(), { ev, copia } = app, suma = () => ev(`monthItems("2027-01").items.reduce((t,i)=>t+i.cost,0)`);
  const filas = copia(`compareSupers(monthItems("2027-01"))`), antes = suma(), casa = ev(`JSON.stringify([S.home.super,S.home.supers,S.home.shop])`);
  T.ok("comparar-super", N, filas.filter(r => r.ok).length >= 3, "menos de tres súperes comparables");
  for (const r of filas) {
    ev(`__u=useSuper("${r.sid}")`);
    T.ok("comparar-super", N, Math.abs(suma() - r.cost) < 0.01, `${r.sid}: se enseña ${r.cost} y la lista sale por ${suma()}`);
    ev(`__u()`);
    T.ok("comparar-super", N, Math.abs(suma() - antes) < 0.01 && ev(`JSON.stringify([S.home.super,S.home.supers,S.home.shop])`) === casa, `${r.sid}: deshacer no lo deja como estaba`);
    // El fichero de precios se renueva solo: la regla se comprueba con la fecha que tenga cada uno
    T.ok("comparar-super", N, !!r.date, `${r.sid}: sin fecha de precios`);
  }
  // Un súper con precios de hace 15 días: ni se compara ni entra en «cada cosa donde sea más barata»
  ev(`PS.supers.dia.fecha=addDays(todayISO(),-15);S.home.supers=["mercadona","dia","consum"];S.home.shop.strategy="barato";save()`);
  T.ok("comparar-super", N, !ev(`compareSupers(monthItems("2027-01")).find(r=>r.sid==="dia").ok`) && !ev(`chosenSupers().includes("dia")`), "DIA con precios de 15 días sigue contando");
  T.ok("comparar-super", N, !ev(`monthItems("2027-01").items.some(i=>i.sup==="dia")`), "manda comprar en DIA con precios viejos");
  T.ok("comparar-super", N, /No comparo[^<]*DIA/.test(ev(`compareCard("2027-01")`)), "no dice por qué falta DIA");
  ev(`PS.supers.dia.fecha=addDays(todayISO(),-14)`);
  T.ok("comparar-super", N, ev(`chosenSupers().includes("dia")`), "con 14 días justos ya no cuenta");
});

caso("envio-tienda", "Envío o tienda: cuadran pedidos y viajes, y se dice qué compras no llegan al mínimo", () => {
  const N = "Envío o tienda: cuadran pedidos y viajes, y se dice qué compras no llegan al mínimo";
  const { ev, copia } = casaNueva();
  const p = copia(`shopPlans("2027-01")`).plans.find(x => x.id === "online"), n = ev(`Object.values(shopping("2027-01").lists).filter(l=>l.items.length).length`);
  T.ok("envio-tienda", N, p.orders + p.trips === n && p.auto === p.trips, `${p.orders} pedidos + ${p.trips} viajes para ${n} compras (${p.auto} por no llegar al mínimo)`);
  T.ok("envio-tienda", N, !p.auto || /pedido mínimo: esas las haces en tienda/.test(ev(`shopPlanCard("2027-01")`)), "no explica los viajes a la tienda");
});

caso("por-que", "Por qué este plato: cada razón es cierta para ese hueco", () => {
  const N = "Por qué este plato: cada razón es cierta para ese hueco";
  const app = casaNueva({ cole: true }), { ev, copia } = app;
  ev(`S.people[1].allergies=["huevo"];S.comedor={k1:{"2027-01-13":{txt:"Lentejas · Merluza",tipos:["legumbre","pescado"]}}};save();redoFromToday()`);
  const L = copia(`Object.keys(S.plans).flatMap(s=>buildSlots(s).map(sl=>{const v=S.plans[s].slots[sl.id],r=v&&RX[v.recipe];return r?{id:sl.id,w:whyDish(sl,r).map(x=>x[1]),leo:slotPeople(sl).some(p=>p.id==="k1"),huevo:recipeAllergens(r).includes("huevo"),tipos:recipeTypes(r),name:r.name,tup:sl.tupper.length,cost:rationCost(r)}:null})).filter(Boolean)`);
  T.ok("por-que", N, L.length > 30 && L.filter(x => x.w.length).length > L.length * 0.6, `solo ${L.filter(x => x.w.length).length} de ${L.length} platos tienen alguna razón`);
  const nombres = {}; for (const x of L) (nombres[x.name] = nombres[x.name] || []).push(x.id);
  for (const x of L) {
    const al = x.w.some(t => /no lleva huevo/.test(t));
    T.ok("por-que", N, al === x.leo && !(al && x.huevo), `${x.id} ${x.name}: lo del huevo no cuadra`);
    const otro = (x.w.map(t => (t.match(/también va en «(.*)»/) || [])[1]).find(Boolean));
    if (otro) T.ok("por-que", N, (nombres[otro] || []).some(id => ev(`weekStartFor("${id.slice(0, 10)}")===weekStartFor("${x.id.slice(0, 10)}")`)), `${x.id}: «${otro}» no está esa semana`);
    if (x.w.some(t => /táper/.test(t))) T.ok("por-que", N, x.tup > 0, `${x.id}: habla de un táper que no hay`);
  }
  const c = L.find(x => x.id === "2027-01-13|cena");
  T.ok("por-que", N, c.w.some(t => /lo del cole/.test(t)) && !c.tipos.some(t => ["legumbre", "pescado"].includes(t)), "la cena del 13 no dice que evita lo del cole, o lo repite");
  // Qué ha cambiado: solo los platos distintos
  ev(`__a=menuLook()`);
  T.ok("por-que", N, ev(`menuDiff(__a,menuLook()).length`) === 0, "sin rehacer nada dice que hay cambios");
  ev(`(function(){const sl=slotFor("2027-01-14","cena");setSlotRecipe(sl,alternatives(sl,1)[0].r.id)})()`);
  T.ok("por-que", N, ev(`menuDiff(__a,menuLook()).map(x=>x.id).includes("2027-01-14|cena")`), "no detecta el plato cambiado");
  ev(`__b={...__a,dish:{"2027-01-14|cena":"x","2027-01-14|comida":"y","2027-01-13|cena":"z"}}`);
  T.ok("por-que", N, ev(`menuDiff({...__a,dish:{}},__b).map(x=>x.id).join()`) === "2027-01-13|cena,2027-01-14|comida,2027-01-14|cena", "los cambios no salen en orden: día, comida y cena");
});

caso("pestana-semana", "Semana: tiene su pestaña y los avisos abren el día que toca", () => {
  const N = "Semana: tiene su pestaña y los avisos abren el día que toca";
  const { ev } = casaNueva(), html = require("fs").readFileSync(require("path").join(__dirname, "..", "index.html"), "utf8");
  T.ok("pestana-semana", N, (html.match(/data-tab="(\w+)"/g) || []).join() === ["hoy", "semana", "menu", "compra", "despensa"].map(x => `data-tab="${x}"`).join(), "las pestañas no son Hoy, Semana, Mes, Compra y En casa");
  for (const [tag, d] of [["day|2026-12-30", "2026-12-30"], ["cook|2027-01-05|cena", "2027-01-05"], ["thaw|2026-12-28|cena", "2026-12-28"]]) {
    ev(`tab="hoy";notifAction("abrir","${tag}")`);
    T.ok("pestana-semana", N, ev(`tab`) === "semana" && ev(`daySel`) === d && ev(`weekSel`) === ev(`weekStartFor("${d}")`), `${tag}: abre ${ev("tab")} en ${ev("daySel")}`);
  }
  ev(`goWeek();syncMenuWeek()`);
  T.ok("pestana-semana", N, ev(`daySel`) === "2026-12-23", "sin fecha no abre en hoy");
});

caso("coins-despues", "Coins: no se enseñan hasta la primera compra hecha y solo pagan cosas estéticas", () => {
  const N = "Coins: no se enseñan hasta la primera compra hecha y solo pagan cosas estéticas";
  const { ev } = casaNueva(), perfil = () => { ev(`renderPerfil()`); return ev(`main.innerHTML`) };
  const visible = h => h.replace(/<details class="more"><summary>Ver el detalle[\s\S]*?<\/details>/, "");   // el detalle de privacidad sí los nombra
  T.ok("coins-despues", N, !ev(`firstBuyDone()`) && /Aspecto/.test(perfil()) && !/coins|🪙/i.test(visible(perfil()).replace(/data-acc="coins"/g, "")), "recién hecho el alta, el perfil ya habla de coins");
  ev(`(function(){const l=Object.values(shopping("2027-01").lists).find(l=>l.items.length>1);__k=l.key;S.checks[checkKey("2027-01",l.key,l.items[0].pid)]=true;save()})()`);
  T.ok("coins-despues", N, !ev(`firstBuyDone()`), "tachar una sola cosa ya cuenta como compra hecha");
  ev(`markShopDone("2027-01",__k)`);
  T.ok("coins-despues", N, ev(`firstBuyDone()`) && /🪙/.test(perfil()), "con una compra hecha siguen sin salir");
  T.ok("coins-despues", N, !ev(`buildSchedule().some(a=>/coins/i.test(a.title+a.body))`), "algún aviso habla de coins");
  T.ok("coins-despues", N, ev(`Object.entries(SHOP).filter(([,v])=>!v.free).every(([k,v])=>/^(skin|av|tema)_/.test(k)&&v.c>0)`), "se vende algo que no es estético");
  // Los packs son gratis y se quitan y ponen
  const r = ev(`R.find(r=>r.pack==="oficina").id`);
  T.ok("coins-despues", N, !ev(`hasPack(RX["${r}"])`) && ev(`(S.packs=["oficina"],hasPack(RX["${r}"]))`), "añadir el pack no lo pone en el menú");
  ev(`S.packs=null;S.owned=["pack_oficina"]`);
  T.ok("coins-despues", N, ev(`hasPack(RX["${r}"])`), "quien lo canjeó con coins lo ha perdido");
});

caso("lista-compartida", "Lista compartida: manda el último cambio, sea de quien sea", () => {
  const N = "Lista compartida: manda el último cambio, sea de quien sea";
  const { ev } = casaNueva();
  ev(`S.share={codigo:"ABCDEF",clave:"x"};save()`);
  ev(`(function(){const l=Object.values(shopping("2027-01").lists).find(l=>l.items.length>3);__l=l;__c=l.items.map(it=>checkKey("2027-01",l.key,it.pid))})()`);
  ev(`markShopDone("2027-01",__l.key)`);
  const h = () => ev(`shareSnapshot().compra.hechas`);
  T.ok("lista-compartida", N, ev(`__c.every(k=>shareSnapshot().compra.hechas[k]&&shareSnapshot().compra.hechas[k][0]===1)`), "«Ya lo he comprado» no llega a la otra persona");
  const k = ev(`__c[0]`), t = h()[k][1];
  T.ok("lista-compartida", N, t > 0, "la marca va sin hora");
  const m = (on, at) => ev(`markOf("${k}",{"${k}":{on:${on},at:${at}}},shareSnapshot().compra.hechas)`);
  T.ok("lista-compartida", N, m(false, t - 1000) === true, "una marca vieja de la otra persona pisa la compra hecha después");
  T.ok("lista-compartida", N, m(false, t + 1000) === false, "lo que la otra persona destacha después no cuenta");
  ev(`delete S.checks["${k}"];save()`);
  T.ok("lista-compartida", N, h()[k][0] === 0 && m(true, t - 1000) === false, "destachar en casa no llega a la otra persona");
});

/* ---------- Pausa (v129) ---------- */
// Casa con las compras de esta semana y del mes hechas de verdad (lo que hay en casa sale de ahí)
const casaComprada = () => {
  const app = casaNueva(), { ev } = app;
  ev(`(function(){for(const m of ["2026-12"]){const sh=shopping(m);for(const k of Object.keys(sh.lists))if(sh.lists[k].items.length)markShopDone(m,k)}})()`);
  return app;
};
const sinCocina = (ev, a, b) => ev(`(function(){let n=0;for(let d="${a}";d<="${b}";d=addDays(d,1)){const s=weekStartFor(d);n+=buildSlots(s).filter(x=>x.date===d).length;for(const m of ["desayuno","almuerzo","merienda"])n+=smallEaters(d,m).length}return n})()`);
const usosEntre = (ev, a, b) => ev(`["2026-12","2027-01","2027-02"].flatMap(m=>monthUses(m)).filter(u=>u.pid&&u.date>="${a}"&&u.date<="${b}").length`);

caso("pausa-22", "Pausa de 22 días: ni menú, ni compra, ni avisos, y vuelve sola el día elegido", () => {
  const N = "Pausa de 22 días: ni menú, ni compra, ni avisos, y vuelve sola el día elegido", { ev, reloj } = casaComprada();
  ev(`ponPausa("2026-12-26",addDays("2026-12-26",22))`);
  T.ok("pausa-22", N, ev(`pausaEstado()`) === "futura" && !ev(`pausaMuda()`), "antes de empezar ya está parado");
  T.ok("pausa-22", N, sinCocina(ev, "2026-12-26", "2027-01-16") === 0 && usosEntre(ev, "2026-12-26", "2027-01-16") === 0, "quedan comidas o ingredientes en los días parados");
  T.ok("pausa-22", N, sinCocina(ev, "2026-12-24", "2026-12-25") > 0 && sinCocina(ev, "2027-01-17", "2027-01-20") > 0, "se ha quitado menú de fuera de la pausa");
  const ini = new Date("2026-12-26T00:00").getTime();
  const av = ev(`buildSchedule()`), dentro = av.filter(a => a.t >= ini);
  T.ok("pausa-22", N, av.some(a => a.t < ini) && dentro.length && dentro.every(a => a.tag.startsWith("pausa|")), "avisos en la pausa: " + dentro.map(a => a.tag).join());
  T.ok("pausa-22", N, new Date(dentro[0].t).toISOString().slice(0, 10) === "2027-01-17", "el aviso de volver sale el " + new Date(dentro[0].t).toISOString());
  reloj("2027-01-05T10:00");
  T.ok("pausa-22", N, ev(`pausaEstado()`) === "activa" && ev(`shopReminders().length`) === 0 && ev(`pendingMeals().length`) === 0 && ev(`monthPrepDue()`) === null, "en plena pausa sigue pidiendo cosas");
  ev(`tab="hoy";renderHoy()`);
  T.ok("pausa-22", N, /en pausa/.test(ev(`main.innerHTML`)) && !/Haz la compra/.test(ev(`main.innerHTML`)), "Hoy no enseña la pausa");
  T.ok("pausa-22", N, ev(`buildSchedule().every(a=>a.tag.startsWith("pausa|"))`), "hay avisos normales en la pausa");
  reloj("2027-01-17T09:00");
  T.ok("pausa-22", N, ev(`pausaEstado()`) === "vuelta", "el día 17 no pide revisar la casa");
});

caso("pausa-vuelta", "Volver con la casa estropeada: lo que ya no está se vuelve a comprar y lo que sigue, no", () => {
  const N = "Volver con la casa estropeada: lo que ya no está se vuelve a comprar y lo que sigue, no", { ev, reloj } = casaComprada();
  ev(`(function(){const sh=shopping("2027-01");markShopDone("2027-01","mes")})()`);
  const total0 = ev(`shopping("2027-01").total`), comprado = ev(`shopping("2027-01").lists.mes.cost`);
  ev(`ponPausa("2026-12-26","2027-01-17")`);
  reloj("2027-01-17T09:00");
  ev(`__c=casaVuelta()`);
  const fresco = ev(`__c.filter(x=>x.pid&&P[x.pid].keep==="fresco"&&VIDA[x.pid]<15)`), seco = ev(`__c.filter(x=>x.pid&&P[x.pid].keep==="despensa")`);
  T.ok("pausa-vuelta", N, fresco.length > 0 && fresco.every(x => !x.queda), "propone que sigue bueno: " + fresco.filter(x => x.queda).map(x => x.t).join());
  T.ok("pausa-vuelta", N, seco.length > 0 && seco.every(x => x.queda), "da por perdido lo de la despensa");
  const pid = ev(`(()=>{const u=new Set(monthUses("2027-01").filter(u=>u.date>="2027-01-17").map(u=>u.pid));return __c.filter(x=>x.pid&&x.queda&&P[x.pid].keep==="despensa"&&u.has(x.pid)).map(x=>x.pid)[0]})()`);
  ev(`cierraPausa("2027-01-17",new Set(__c.map(x=>x.k)))`);
  T.ok("pausa-vuelta", N, ev(`Object.keys(despensaState().stock).length`) === 0, "tras «No queda nada» aún cuenta: " + ev(`Object.keys(despensaState().stock).join()`));
  T.ok("pausa-vuelta", N, ev(`pausaEstado()`) === null && ev(`dishOfMeal("2027-01-17","cena").recipe!=null`), "no hay cena el día que vuelves");
  const falta = ev(`(()=>{const need={};for(const m of ["2027-01"])for(const u of monthUses(m))if(u.pid&&u.date>="2027-01-17"&&u.date<="2027-01-31")need[u.pid]=1;const l=new Set(Object.values(shopping("2027-01").lists).flatMap(l=>l.items.map(i=>i.pid)));return Object.keys(need).filter(p=>!l.has(p))})()`);
  T.ok("pausa-vuelta", N, falta.length === 0, "lo pide el menú y no está en la compra: " + falta.join());
  T.ok("pausa-vuelta", N, ev(`shopDueNow().some(r=>r.key==="mes")`) && ev(`freshNow().day`) === "2027-01-17", "la compra no toca el día que vuelves: " + ev(`freshNow().day`));
  T.ok("pausa-vuelta", N, Math.abs(ev(`shopping("2027-01").antesTotal`) - comprado) < 1.5, `lo pagado antes de la pausa: ${ev(`shopping("2027-01").antesTotal`)} (era ${comprado}, mes ${total0})`);
  // Si se compra otra vez, vuelve a haber de todo y no se pide dos veces
  ev(`markShopDone("2027-01","mes")`);
  T.ok("pausa-vuelta", N, !!pid && ev(`(despensaState().stock["${pid}"]||0)`) > 0 && !ev(`shopDueNow().some(r=>r.key==="mes")`), "la compra nueva no entra en casa");
});

caso("pausa-sigue-todo", "Volver y sigue todo: se queda el menú y no se compra otra vez", () => {
  const N = "Volver y sigue todo: se queda el menú y no se compra otra vez", { ev, reloj } = casaComprada();
  ev(`ponPausa("2026-12-24","2026-12-26")`);
  const antes = ev(`JSON.stringify(Object.fromEntries(Object.entries(Object.assign({},...Object.values(S.plans).map(w=>w.slots))).filter(([k])=>k>="2026-12-26"&&k<"2026-12-28").map(([k,v])=>[k,v.recipe])))`);
  reloj("2026-12-26T09:00");
  const st = ev(`JSON.stringify(despensaState().stock)`);
  ev(`cierraPausa("2026-12-26",new Set())`);
  T.ok("pausa-sigue-todo", N, ev(`JSON.stringify(despensaState().stock)`) === st, "cambia lo que hay en casa sin tirar nada");
  T.ok("pausa-sigue-todo", N, ev(`JSON.stringify(Object.fromEntries(Object.entries(Object.assign({},...Object.values(S.plans).map(w=>w.slots))).filter(([k])=>k>="2026-12-26"&&k<"2026-12-28").map(([k,v])=>[k,v.recipe])))`) === antes, "cambian los platos");
  T.ok("pausa-sigue-todo", N, ev(`shopIsDone("2026-12",shopping("2026-12").lists.mes)`), "la compra del mes hecha se vuelve a pedir");
});

caso("pausa-abierta", "Pausa sin fecha y volver antes: para hasta que tú digas y los platos elegidos a mano vuelven", () => {
  const N = "Pausa sin fecha y volver antes: para hasta que tú digas y los platos elegidos a mano vuelven", { ev, reloj } = casaNueva();
  ev(`__id="2027-01-03|cena";S.plans[weekStartFor("2027-01-03")].slots[__id].locked=true;__r=S.plans[weekStartFor("2027-01-03")].slots[__id].recipe;save();ponPausa("2026-12-24",null)`);
  T.ok("pausa-abierta", N, sinCocina(ev, "2026-12-24", "2027-02-28") === 0, "sin fecha de vuelta sigue habiendo menú");
  const av = ev(`buildSchedule().filter(a=>a.tag.startsWith("pausa|"))`);
  T.ok("pausa-abierta", N, av.length === 1 && av[0].t - Date.parse("2026-12-23") < 30 * 864e5, "el recordatorio no cabe en los 30 días del servidor");
  reloj("2026-12-30T17:00");
  ev(`cierraPausa(null,new Set())`);
  T.ok("pausa-abierta", N, ev(`mealState("2026-12-30","comida")`) === "fuera" && ev(`mealState("2026-12-30","cena")`) === "cocinar", "al volver por la tarde, ese día es solo la cena");
  T.ok("pausa-abierta", N, ev(`S.plans[weekStartFor("2027-01-03")].slots[__id].recipe===__r`), "se pierde el plato elegido a mano");
  T.ok("pausa-abierta", N, sinCocina(ev, "2026-12-24", "2026-12-29") === 0, "los días de pausa cuentan como cocinados");
  // Quitar una pausa que no ha empezado lo deja igual
  const foto = () => ev(`JSON.stringify(Object.values(S.plans).flatMap(w=>Object.entries(w.slots).map(([k,v])=>k+v.recipe).concat(Object.entries(w.small||{}).flatMap(([d,x])=>Object.entries(x).map(([m,v])=>d+m+v.recipe)))).sort())`), f0 = foto();
  ev(`ponPausa("2027-01-02","2027-01-30");quitaPausa()`);
  T.ok("pausa-abierta", N, foto() === f0 && sinCocina(ev, "2027-01-02", "2027-01-05") > 0 && ev(`pausaEstado()`) === null, "quitar la pausa no lo deja como estaba");
});

caso("pausa-olvido", "Volver tarde y un mes entero parado: los días sin abrir la app no cuentan como cocinados", () => {
  const N = "Volver tarde y un mes entero parado: los días sin abrir la app no cuentan como cocinados", { ev, reloj } = casaComprada();
  T.ok("pausa-olvido", N, ev(`masMeses("2027-01-31",1)`) === "2027-02-28" && ev(`masMeses("2026-12-28",1)`) === "2027-01-28", "un mes desde el 31 de enero no es el 28 de febrero");
  ev(`S.home.budget.month=300;save();ponPausa("2026-12-28","2027-02-01")`);
  T.ok("pausa-olvido", N, ev(`shopping("2027-01").total`) < 0.01 && ev(`monthBudget("2027-01")`) === 0, `enero parado cuesta ${ev(`shopping("2027-01").total`)}`);
  reloj("2027-02-10T10:00");
  const st = ev(`JSON.stringify(despensaState().stock)`);
  T.ok("pausa-olvido", N, ev(`pausaEstado()`) === "vuelta" && sinCocina(ev, "2027-02-01", "2027-02-09") === 0, "los nueve días de más cuentan como cocinados");
  ev(`__c=casaVuelta();cierraPausa("2027-02-11",new Set(__c.filter(x=>!x.queda).map(x=>x.k)))`);
  T.ok("pausa-olvido", N, ev(`pausaEstado()`) === null && sinCocina(ev, "2027-02-10", "2027-02-10") === 0 && sinCocina(ev, "2027-02-11", "2027-02-12") > 0, "no empieza el día elegido");
  T.ok("pausa-olvido", N, ev(`freshNow().day`) === "2027-02-11" && ev(`shopReminders().length`) > 0, "la compra no es el día que vuelves");
  T.ok("pausa-olvido", N, st !== "{}" && ev(`Object.keys(despensaState().stock).length`) > 0, "se pierde lo que sí queda en casa");
});

/* Postre: es uno para todos, así que tiene que poder tomarlo cada uno de los que están */
caso("postre-alergias", "Postre: nunca lleva algo que uno de los que comen no puede tomar", () => {
  const N = "Postre: nunca lleva algo que uno de los que comen no puede tomar";
  const DIAS = `Array.from({length:28},(_,i)=>addDays("2026-11-02",i)).flatMap(d=>["comida","cena"].map(m=>({d,m,p:postreFor(d,m),k:postreEaters(d,m).some(p=>p.id==="k1"),yo:postreEaters(d,m).some(isMe)}))).filter(x=>x.p)`;
  const nueva = extra => { const app = casa(); app.ev(`S.home.postre={comida:"yogur",cena:"alterna"};S.days["2026-11-10"]={...(S.days["2026-11-10"]||{}),postre:{cena:"yogur"}};${extra};save()`); return app };
  const pids = (app, f = () => true) => app.copia(DIAS).filter(f).map(x => x.p.pid);
  T.ok("postre-alergias", N, pids(nueva("")).includes("yogur"), "la prueba no pone yogur");
  for (const [que, extra, malo] of [["alergia", `me().allergies=["lacteos"]`, "yogur"], ["vegano", `me().diet="vegano"`, "yogur"], ["no puede plátano", `me().tastes.ing.platano=-9`, "platano"], ["no puede yogur", `me().tastes.ing.yogur=-9`, "yogur"]]) {
    const app = nueva(extra), l = pids(app, x => x.yo), compra = app.copia(`(monthUses("2026-11")||[]).filter(u=>u.postre&&postreEaters(u.date,u.slot.meal).some(isMe)).map(u=>u.pid)`);
    T.ok("postre-alergias", N, l.length > 10 && !l.includes(malo), `${que}: ${l.length} postres, con ${malo}: ${l.filter(x => x === malo).length}`);
    T.ok("postre-alergias", N, compra.length > 0 && !compra.includes(malo), `${que}: la compra trae ${malo} de postre (${compra.length} usos)`);
  }
  // Si el alérgico es Lukas, solo cambia cuando está él, y se dice por qué
  const app = nueva(`S.people.find(p=>p.id==="k1").allergies=["lacteos"]`), con = pids(app, x => x.k), sin = pids(app, x => !x.k);
  T.ok("postre-alergias", N, con.length > 0 && !con.includes("yogur"), "Lukas es alérgico y hay yogur estando él");
  T.ok("postre-alergias", N, sin.includes("yogur"), "sin Lukas en la mesa también se quita el yogur");
  T.ok("postre-alergias", N, app.copia(DIAS).some(x => x.k && /no puede tomar yogur/.test(x.p.por || "")), "no se dice por qué");
  // Al cambiarlo a mano tampoco se ofrece
  const mano = nueva(`me().allergies=["lacteos"]`), v = mano.copia(`Array.from({length:6},()=>{cyclePostre("2026-11-12","cena");return ((S.days["2026-11-12"].postre)||{}).cena||"siempre"})`);
  T.ok("postre-alergias", N, !v.includes("yogur") && v.includes("no") && v.includes("siempre"), v.join(", "));
  T.ok("postre-alergias", N, !mano.errores.length, JSON.stringify(mano.errores[0]));
});
T.fin();
