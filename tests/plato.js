/* Táper · la orden de Plato (js/buzon.js): qué se acepta, cómo cambia el menú y qué se le responde */
"use strict";
const { cargarApp, informe } = require("./harness.js");
const { crearCasa, fecha, sumaDias } = require("./casa-david.js");
const T = informe("Orden de Plato");
const HOY = "2026-11-01";

// Una sola app para todos los casos: cada uno empieza con la misma casa y el mismo menú ya hecho
const app = cargarApp({ semilla: 7, hoy: HOY + "T10:00:00" }); crearCasa(app);
app.ev("ensureHorizon();save();globalThis.__casa=JSON.stringify(S)");
function casa() { app.reloj(HOY + "T10:00:00"); app.ev("S=mergeState(JSON.parse(__casa));safetyNotes=[];save()"); return app }
// Una orden como la que escribe Plato: 14 días, más hidratos los de correr
function orden({ desde = HOY, semana = 40, min = 30, excluidos = [], ronda = 1, barata = [] } = {}) {
  const dias = Array.from({ length: 14 }, (_, i) => {
    const kcal = [2400, 2900, 2600, 3100, 2400, 2600, 3300][i % 7], h = (kcal - 143 * 4 - 75 * 9) / 4;
    return { fecha: sumaDias(desde, i), tipo: "suave", kcal, proteina_g: 143, hidratos_g: h, grasa_g: 75, notas: [],
      comidas: ["comida", "cena"].map(momento => ({ momento, taper: false, kcal: kcal * 0.35, proteina_g: 50, proteina_min_g: min, hidratos_g: h * 0.35, grasa_g: 26, coste_max_eur: semana * 0.05 })) };
  });
  return { esquema: "plato.orden.v1", origen: "plato", versionApp: "0.3.0", generado: `${desde}T09:00:0${ronda}.000Z`, desde, hasta: sumaDias(desde, 13),
    datos: { ronda, dias, presupuesto: { semana_eur: semana }, excluidos, cocina: { minutos_dia: 25 }, tapers_fuera: [], prioridad: ["proteina", "kcal", "coste"], proteina_barata: barata } };
}
const acepta = (app, o, racion = true) => { app.ctx.__o = o; app.ev(`globalThis.__deshacer=sigueOrden(leeOrden(__o),${racion});0`); return app.copia("menuParaPlato()") };
const principales = m => m.datos.dias.flatMap(d => d.platos.filter(p => p.momento === "comida" || p.momento === "cena").map(p => ({ ...p, fecha: d.fecha })));
// run.js reparte los casos en dos procesos (PARTE=0 y PARTE=1); suelto, se hacen todos
let nCaso = 0;
function caso(id, nombre, f) { if (process.env.PARTE && nCaso++ % 2 !== Number(process.env.PARTE)) return; T.def(id, nombre); try { f((c, d) => T.ok(id, nombre, c, d)) } catch (e) { T.falla(id, nombre, "error: " + e.stack.split("\n").slice(0, 3).join(" | ")) } }

caso("leer", "Lo que no es una orden de Plato se rechaza, y lo raro no pasa", ok => {
  const app = casa(), lee = o => { app.ctx.__o = o; return app.copia("leeOrden(__o)") };
  for (const mala of [null, {}, [], { ...orden(), esquema: "plato.orden.v2" }, { ...orden(), generado: "ayer" }, { ...orden(), datos: { dias: "x" } }, { ...orden(), datos: { dias: [] } }]) ok(lee(mala) === null, "se acepta " + JSON.stringify(mala).slice(0, 60));
  const o = orden(); o.datos.dias[0].comidas[0].proteina_min_g = 1e9; o.datos.dias[1].kcal = "muchas"; o.datos.excluidos = [3, "  ", "pollo", "pollo"];
  const r = lee(o); ok(r.dias[0].comidas[0].proteina_min_g <= 150 && r.dias[1].kcal === 0 && r.excluidos.join() === "pollo", "valores sin limpiar: " + JSON.stringify([r.dias[0].comidas[0], r.dias[1].kcal, r.excluidos]));
});
caso("sin-orden", "Sin una orden aceptada, el menú sale igual que siempre", ok => {
  const app = casa();
  ok(app.ev(`buildSlots("2026-11-02").every(s=>ordenPuntos(R[0],s)===0&&candidates(s).length===candidates_(s,{}).length)`), "la orden influye sin estar aceptada");
  ok(app.ev("menuParaPlato()") === null, "se publica un menú sin orden");
});
caso("macros", "El menú llega a la proteína mínima en todas las comidas y se acerca a las calorías", ok => {
  const app = casa(), o = orden(), m = acepta(app, o), ps = principales(m);
  ok(ps.length >= 18, `solo ${ps.length} comidas`);
  for (const p of ps) ok(p.proteina_g >= 30, `${fecha(p.fecha)} ${p.momento}: ${p.nombre} da ${p.proteina_g} g`);
  const pide = ps.reduce((t, p) => t + o.datos.dias.find(d => d.fecha === p.fecha).kcal * 0.35, 0), da = ps.reduce((t, p) => t + p.kcal, 0);
  ok(Math.abs(da / pide - 1) < 0.12, `da el ${Math.round(da / pide * 100)} % de las calorías`);
  ok(m.datos.orden === o.generado && m.datos.cumplimiento.proteina === ps.length, "la respuesta no cuadra con la orden");
});
caso("excluidos", "Lo excluido no sale en los platos nuevos, se escriba como se escriba", ok => {
  const app = casa(), ps = principales(acepta(app, orden({ excluidos: ["champiñón", "Mariscos", "atunes"] })));
  for (const p of ps) { const n = app.ev(`RX["${p.receta}"].ing.map(([x])=>P[x].name).join(", ")`); ok(!p.excluidos.length && !/champi|gamba|langostino|mejill|at[uú]n/i.test(n), `${p.nombre}: ${n}`) }
});
// Lo excluido puede ser una alergia: se mira por todos los caminos que ponen platos, no solo al elegirlos
const LACT = `R.filter(r=>!r.small&&!r.cap&&r.kid&&r.fridge>=2&&recipeAllergens(r).includes("lacteos"))`;
const conLacteos = (app, m) => m.datos.dias.flatMap(d => d.platos.filter(p => p.excluidos.length || app.ev(`recipeAllergens(RX["${p.receta}"]).includes("lacteos")`)).map(p => `${fecha(d.fecha)} ${p.momento}: ${p.nombre}`));
caso("excluidos-hoy", "La comida de hoy con su hora ya pasada tampoco sale con algo excluido", ok => {
  const app = casa(); app.reloj("2026-11-07T16:00:00");
  app.ev(`S.plans["2026-11-02"].slots["2026-11-07|comida"]={recipe:${LACT}[0].id};save()`);
  const m = acepta(app, orden({ desde: "2026-11-07", excluidos: ["lácteos"] })), malos = conLacteos(app, m);
  ok(!malos.length && m.datos.cumplimiento.excluidos === 0, malos.join(" · "));
  ok(app.ev(`safetyNotes.some(n=>n.d==="2026-11-07"&&n.meal==="comida"&&/lácteos/.test(n.who.join()))`), "no se avisa del plato cambiado");
});
caso("excluidos-caminos", "Lo excluido tampoco sale en platos fijos, elegidos a mano, ya comprados, repetidos ni en desayunos", ok => {
  const app = casa();
  app.ev(`(()=>{const l=${LACT};me().smallMeals={desayuno:Array(7).fill("casa"),merienda:Array(7).fill("casa")};S.fixed=[{id:"f1",recipe:l[1].id,dow:4,meal:"cena",who:"todas"}];
    S.plans["2026-11-02"].slots["2026-11-05|cena"]={recipe:l[0].id,locked:true,manual:true};
    for(const s of Object.keys(S.plans))ensureWeek(s);
    const d=R.find(r=>r.small&&r.moments.includes("desayuno")&&recipeAllergens(r).includes("lacteos"));S.plans["2026-11-02"].small["2026-11-04"].desayuno={recipe:d.id,locked:true};
    save();globalThis.__sin=S.plans["2026-11-02"].slots["2026-11-06|cena"].recipe===l[1].id})()`);
  ok(app.ev("__sin"), "la prueba no ha puesto el plato fijo");
  for (const id of ["2026-11-02|cena", "2026-11-03|cena"]) app.ev(`S.plans["2026-11-02"].slots["${id}"]={recipe:${LACT}[2].id};save()`);
  ok(app.ev(`slotNoShop("2026-11-02|cena")`), "la prueba no tiene días fuera de la compra");
  const m = acepta(app, orden({ excluidos: ["lácteos"] })), malos = conLacteos(app, m);
  ok(!malos.length, malos.join(" · "));
  ok(m.datos.dias.some(d => d.platos.some(p => p.momento === "desayuno")), "no hay desayunos: no se prueba nada");
  // Lukas sigue pudiendo comer lácteos: la orden es solo de quien lleva la app
  ok(app.ev(`canEat(S.people.find(p=>p.id==="k1"),${LACT}[0])&&!canEat(me(),${LACT}[0])`), "lo excluido se aplica a quien no es");
});
caso("excluidos-azar", "Muchos menús seguidos, a distintas horas, y ninguno trae lo excluido", ok => {
  for (const [i, hora] of ["10:00", "15:00", "16:30", "22:30"].entries()) { const app = casa(); app.reloj(`2026-11-0${7 + i % 2}T${hora}:00`);
    const m = acepta(app, orden({ desde: `2026-11-0${7 + i % 2}`, excluidos: ["lácteos", "huevo"] })), malos = m.datos.dias.flatMap(d => d.platos.filter(p => p.excluidos.length).map(p => d.fecha + " " + p.nombre));
    ok(principales(m).length >= 18 && !malos.length, `${hora}: ${malos.join(" · ") || "faltan platos"}`) }
});
caso("excluidos-hueco", "Si no queda ningún plato apto se deja el hueco y se avisa en Hoy", ok => {
  const app = casa(), grupos = app.copia("[...new Set(R.map(r=>r.group))]"), m = acepta(app, orden({ excluidos: grupos }));
  ok(!principales(m).length, principales(m).slice(0, 3).map(p => p.nombre).join(" · "));
  ok(/sin plato/.test(app.ev("ordenCard()")), "no se avisa de los huecos");
});
caso("excluidos-ronda", "Al renegociar, si vuelve el menú de antes, lo que ahora se excluye se cambia igual", ok => {
  const app = casa(); acepta(app, orden({ semana: 15 }));
  const real = app.ev("globalThis.__redo=redoFromToday;1"); app.ev("redoFromToday=()=>{}");   // el menú nuevo no abarata: se recupera el de antes
  const m = acepta(app, orden({ semana: 10, ronda: 2, excluidos: ["lácteos", "huevo", "gluten"] })); app.ev("redoFromToday=__redo");
  ok(real && m.datos.cumplimiento.excluidos === 0, `${m.datos.cumplimiento.excluidos} platos con algo excluido`);
});
caso("excluidos-cocinado", "Lo ya cocinado no se borra: se le dice a Plato y se avisa en Hoy; «Deshacer» recupera lo quitado", ok => {
  const app = casa(); app.reloj("2026-11-07T22:30:00");
  app.ev(`S.plans["2026-11-02"].slots["2026-11-07|cena"]={recipe:${LACT}[0].id};S.plans["2026-11-02"].slots["2026-11-08|cena"]={recipe:${LACT}[1].id,locked:true};S.cooked={...(S.cooked||{}),"2026-11-07|cena":{at:"2026-11-07"}};save()`);
  const platos = () => app.ev(`JSON.stringify(Object.entries(S.plans).map(([s,w])=>[s,Object.entries(w.slots).map(([id,v])=>[id,v.recipe]).sort(),w.small]))`), antes = platos(), m = acepta(app, orden({ desde: "2026-11-07", excluidos: ["lácteos"] }));
  const malos = conLacteos(app, m); ok(malos.length === 1 && /sáb 7\/11 cena/.test(malos[0]), malos.join(" · ") || "ha borrado lo cocinado");
  ok(/ya estaba hecho/.test(app.ev("ordenCard()")), "no se avisa en Hoy");
  app.ev("__deshacer()"); ok(platos() === antes && !app.ev("safetyNotes.length"), "deshacer no lo deja como estaba");
});
caso("excluidos-postre", "El postre tampoco lleva lo excluido", ok => {
  const app = casa(); app.ev(`S.home.postre={comida:"yogur",cena:"alterna"};S.days["2026-11-10"]={postre:{cena:"yogur"}};save()`);
  const postres = () => app.copia(`Array.from({length:14},(_,i)=>addDays("2026-11-02",i)).flatMap(d=>["comida","cena"].map(m=>(postreFor(d,m)||{}).pid)).filter(Boolean)`);
  ok(postres().includes("yogur"), "la prueba no pone yogur"); acepta(app, orden({ excluidos: ["lácteos", "plátano"] }));
  const p = postres(); ok(p.length > 5 && !p.includes("yogur") && !p.includes("platano"), p.join());
});
caso("barato", "Con menos presupuesto el menú sale más barato y la proteína mínima no baja", ok => {
  const app = casa(), caro = acepta(app, orden({ semana: 60 })), barato = acepta(app, orden({ semana: 25, ronda: 2, barata: ["huevo", "legumbre", "atun", "pollo"] }));
  ok(barato.datos.coste_eur < caro.datos.coste_eur * 0.9, `de ${caro.datos.coste_eur} a ${barato.datos.coste_eur} €`);
  for (const p of principales(barato)) ok(p.proteina_g >= 30, `${p.nombre}: ${p.proteina_g} g`);
});
caso("rondas", "Al renegociar, el coste no sube nunca, tampoco con un tope imposible", ok => {
  for (const semana of [30, 15]) {
    const app = casa(); let antes = acepta(app, orden({ semana })).datos.coste_eur; const costes = [antes];
    for (const [ronda, x] of [[2, 0.7], [3, 0.5]]) { const m = acepta(app, orden({ semana: semana * x, ronda, barata: ["huevo", "legumbre", "atun", "pollo"] })), c = m.datos.coste_eur; costes.push(c);
      ok(c <= antes, `con ${semana} €: ${costes.join(" → ")}`); ok(m.datos.cumplimiento.proteina === m.datos.cumplimiento.comidas, `ronda ${ronda}: una comida se queda sin su proteína`); antes = c }
    ok(costes[2] < costes[0], `con ${semana} € no baja nada: ${costes.join(" → ")}`);
  }
});
caso("respeta", "Lo elegido a mano no cambia, y «Deshacer» deja el menú y la ración como estaban", ok => {
  const app = casa(), id = "2026-11-05|cena", rid = app.ev(`R.find(r=>!r.small&&!r.cap&&r.fridge>=2&&(r.prot||0)<18).id`);
  app.ev(`S.plans["2026-11-02"].slots["${id}"]={recipe:"${rid}",locked:true};save()`);
  const antes = app.ev("JSON.stringify([S.plans,me().factor])");
  acepta(app, orden());
  ok(app.ev(`S.plans["2026-11-02"].slots["${id}"].recipe`) === rid, "ha cambiado un plato elegido a mano");
  ok(app.ev("JSON.stringify([S.plans,me().factor])") !== antes, "la orden no ha cambiado nada");
  app.ev("__deshacer()");
  ok(app.ev("JSON.stringify([S.plans,me().factor])") === antes && app.ev("!S.orden"), "deshacer no deja todo como estaba");
});
caso("racion", "Al dejar de seguir a Plato la ración vuelve a la de antes, también tras dos órdenes", ok => {
  const app = casa(); acepta(app, orden()); const f = app.ev("me().factor"); acepta(app, orden({ ronda: 2 }));
  ok(f > 1, `la ración no sube (×${f})`); app.ev("quitaOrden()"); ok(app.ev("me().factor") === 1, `se queda en ×${app.ev("me().factor")}`);
});
caso("caduca", "Una orden caducada deja de influir", ok => {
  const app = casa(); acepta(app, orden()); app.reloj("2026-11-16T10:00:00");
  ok(app.ev("ordenActiva()") === null && app.ev(`ordenPuntos(R[0],slotFor("2026-11-17","cena"))`) === 0, "sigue activa");
});
caso("comido", "A Plato le llega lo que ya has comido y comprado, no lo que falta ni lo que te saltaste", ok => {
  const app = casa(); acepta(app, orden()); app.reloj("2026-11-05T17:00:00");
  app.ev(`for(const p of Object.values(S.plans))p.createdAt="2026-10-01";
    globalThis.__d=["2026-11-03","2026-11-04","2026-11-05"].flatMap(d=>["comida","cena"].filter(m=>ordenPlato(d,m)).map(m=>d+"|"+m)).filter(k=>slotEaten(k));0`);
  const claves = app.copia("__d"), otro = app.ev("R.find(r=>!r.small&&!r.cap).id"); ok(claves.join() === "2026-11-03|cena,2026-11-04|comida,2026-11-04|cena,2026-11-05|comida", "la casa ha cambiado: " + claves.join());
  app.ev(`S.meals={["${claves[0]}"]:{status:"otro",rid:"${otro}"},["${claves[3]}"]:{status:"fuera"}};
    S.tickets=[{id:"t",date:"2026-11-02",m:"2026-11",list:"x",super:"mercadona",total:30,food:24.5,lines:[{food:true,amount:2,qty:1,desc:"ARROZ",name:"Arroz"},{food:false,amount:5.5,qty:1,desc:"LEJIA",name:"Lejía"}],checks:[]},{id:"v",date:"2026-08-02",m:"2026-08",list:"x",super:"mercadona",total:9,food:9,lines:[],checks:[]}];S.shopDone={"2026-11|y":"2026-11-04"};S.checks={}`);
  const { comido, compras } = app.copia("menuParaPlato()").datos, de = k => comido.find(c => c.fecha + "|" + c.momento === k);
  ok(de(claves[0]).receta === otro && de(claves[0]).kcal > 0, "no dice el plato que se comió en su lugar");
  ok(de(claves[3])?.estado === "otra" && !de(claves[3]).receta, "no avisa de que se comió otra cosa");
  ok(de(claves[1])?.estado === "otra", "sin la cena no hubo táper, y no lo dice: " + JSON.stringify(de(claves[1])));
  ok(de(claves[2])?.estado === "comido", "falta un plato ya comido");
  ok(!comido.some(c => c.fecha > "2026-11-05" || (c.fecha === "2026-11-05" && c.momento === "cena")), "cuenta comidas que aún no han llegado");
  ok(compras.length === 2 && compras[0].fecha === "2026-11-04" && compras[0].coste_eur === null && compras[1].coste_eur === 24.5 && compras[1].productos.join() === "Arroz", JSON.stringify(compras));
});
caso("privado", "A Plato solo van los platos de quien lleva la app, y la orden no se comparte con la casa", ok => {
  const app = casa(), m = acepta(app, orden()), txt = JSON.stringify(m);
  ok(!/Lukas|David/.test(txt), "aparece un nombre de la familia");
  ok(app.ev("!('orden' in sharedPart(S))&&!('ordenVista' in sharedPart(S))"), "la orden viaja a la casa compartida");
  ok(!app.errores.length, JSON.stringify(app.errores[0]));
});
T.fin();
