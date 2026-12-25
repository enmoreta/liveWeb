import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { classifica, esforc, estima, previst } from "../public/js/classificacio.js";
import { dadesDirecte } from "../public/js/operacions.js";
import { horaDelDia } from "../public/js/logica.js";
import { creaGoogle } from "../eines/google-simulat.mjs";
import { simula } from "../eines/simulacio.mjs";

const cfg = JSON.parse(await readFile(new URL("../public/data/cursa.json", import.meta.url), "utf8"));
const h = (t) => horaDelDia(cfg, t);
let n = 0;
const pas = (dorsal, punt, t, extra = {}) => ({ id: `identificador-${++n}`, punt, dorsal, hora: h(t), tipus: "pas", anullat: false, corregit: false, ...extra });
const trail = (passos, sortides = {}) => classifica(cfg, dadesDirecte(cfg, passos, sortides))[0];

test("va davant qui és més lluny i, al mateix punt, qui hi ha arribat abans", () => {
  const c = trail([pas(1, "sant-pere", "10:00"), pas(2, "sant-pere", "09:50"), pas(3, "sant-pere", "10:10"), pas(3, "sant-onofre", "10:40"), pas(4, "sortida", "08:50")]);
  assert.deepEqual(c.corredors.map((x) => [x.dorsal, x.posicio]), [[3, 1], [2, 2], [1, 3], [4, null]]);
  assert.equal(c.corredors[0].posicions[0], 3);
  assert.equal(c.corredors[1].temps[0], 50 * 60000);
});
test("els anul·lats no hi són, val el primer pas i compta l'hora real de sortida", () => {
  const c = trail([pas(1, "sant-pere", "10:05"), pas(1, "sant-pere", "10:00"), pas(2, "sant-pere", "09:50", { anullat: true })], { trail: h("09:10") });
  assert.deepEqual(c.corredors.map((x) => [x.dorsal, x.temps[0]]), [[1, 50 * 60000]]);
});
const perfils = JSON.parse(await readFile(new URL("../public/data/perfils.json", import.meta.url), "utf8"));
test("l'esforç creix amb els km i pujar costa més que baixar", () => {
  assert.ok(esforc([[0, 0], [1, 100]], 1) > esforc([[0, 100], [1, 0]], 1));
  assert.ok(esforc([[0, 100], [1, 0]], 1) > esforc([[0, 0], [1, 0]], 1));
  for (const c of cfg.curses) for (let k = 1; k <= c.km; k++) assert.ok(esforc(perfils[c.id], k) > esforc(perfils[c.id], k - 1));
});
test("temps estimat: del perfil, i dels altres quan ja n'han passat tres", () => {
  const u = (p, d = 1) => { const c = trail(p); return estima(c, c.corredors.find((x) => x.dorsal === d), perfils.trail).map((t) => t && Math.round(t / 60000)); };
  const jo = [pas(1, "sortida", "08:50"), pas(1, "sant-pere", "10:00")];
  assert.deepEqual(u(jo.slice(0, 1)), [null, null, null, null]); // encara no se sap el ritme
  const sol = u(jo);
  assert.equal(sol[0], null); assert.ok(60 < sol[1] && sol[1] < sol[2] && sol[2] < sol[3] && sol[3] < 200, String(sol));
  const altres = [2, 3, 4].flatMap((d) => [pas(d, "sant-pere", "09:40"), pas(d, "sant-onofre", "10:00")]);
  assert.equal(u([...jo, ...altres])[1], 90);
  // En passar-hi, l'estimació d'abans es manté, i les següents surten del temps nou
  const passat = u([...jo, ...altres, pas(1, "sant-onofre", "10:40")]);
  assert.equal(passat[1], 90); assert.ok(passat[2] > 100);
  // A qui s'ha retirat no se li estima res més
  assert.deepEqual(u([...jo, pas(1, "sant-pere", "10:01", { tipus: "retirat" })]), [null, null, null, null]);
  // Un control sense registre no talla l'estimació
  assert.ok(u([...jo, pas(1, "margalla", "11:50")])[3] > 170);
});
test("els retirats van al final i sense posició, i qui només ha sortit hi és", () => {
  const c = trail([pas(1, "sortida", "08:50"), pas(1, "sant-pere", "09:40"), pas(1, "sant-onofre", "10:10", { tipus: "retirat" }), pas(2, "sortida", "08:51"), pas(2, "sant-pere", "09:50"), pas(3, "sortida", "08:52")]);
  assert.deepEqual(c.corredors.map((x) => [x.dorsal, x.posicio, x.retirat, x.sortit]), [[2, 1, false, true], [3, null, false, true], [1, null, true, true]]);
  assert.equal(c.corredors[2].posicions[0], 1); // a Sant Pere hi va passar primer
});
test("l'hora prevista necessita tres corredors i no surt si ja ha passat", () => {
  const p = [pas(9, "sant-pere", "10:00")];
  for (const d of [1, 2, 3]) {
    assert.equal(previst(trail(p), trail(p).corredors.find((x) => x.dorsal === 9), Date.parse(h("10:01"))), null);
    p.push(pas(d, "sant-pere", "09:40"), pas(d, "sant-onofre", "10:00"));
  }
  const c = trail(p), x = c.corredors.find((y) => y.dorsal === 9);
  assert.equal(previst(c, x, Date.parse(h("10:01"))).hora, Date.parse(h("10:30")));
  assert.equal(previst(c, x, Date.parse(h("10:31"))), null);
  // A un retirat ningú no l'ha d'esperar; si després torna a passar per un punt, sí
  const r = trail([...p, pas(9, "sant-pere", "10:05", { tipus: "retirat" })]);
  assert.equal(previst(r, r.corredors.find((y) => y.dorsal === 9), Date.parse(h("10:06"))), null);
  assert.deepEqual(dadesDirecte(cfg, [pas(9, "sant-pere", "10:05", { tipus: "retirat" }), pas(9, "sant-onofre", "10:40")], {}).sensePrevisio, []);
});
test("el directe del full: tancat per defecte, sense identificadors, i des de la memòria cau", async () => {
  const g = await creaGoogle(); g.ctx.prepara();
  assert.equal(g.llegeix({ que: "directe" }).obert, false);
  const passos = simula(cfg).map((p, i) => ({ ...p, id: `passada-${i}-xx` }));
  for (let i = 0; i < passos.length; i += 400) g.envia({ accio: "organitzacio", codi: g.codis().organitzacio, ops: passos.slice(i, i + 400).map((x, j) => ({ op: "afegir", opId: `${i + j}`, pas: x })) });
  g.ctx.obreDirecte();
  const d = g.llegeix({ que: "directe" }), text = JSON.stringify(d);
  const esperat = JSON.parse(JSON.stringify(dadesDirecte(cfg, passos, {})));
  assert.deepEqual({ ...d, ara: 0 }, { ...esperat, ara: 0 });
  assert.ok(!/retirat|passada|codi/i.test(text));
  assert.ok(![g.codis().organitzacio, ...Object.values(g.codis().punts)].some((c) => text.includes(c)));
  assert.ok(text.length < 40000, `massa gran: ${text.length}`);
  // Google limita les lectures de propietats al dia: les visites no n'han de gastar
  const abans = g.lectures.props; for (let i = 0; i < 50; i++) g.llegeix({ que: "directe" });
  assert.equal(g.lectures.props, abans);
  // Passats els 30 segons, un sol visitant ho torna a calcular
  g.cau.delete("directe-fresc"); g.llegeix({ que: "directe" }); const una = g.lectures.props; g.llegeix({ que: "directe" });
  assert.ok(una > abans); assert.equal(g.lectures.props, una);
  g.ctx.arxiva(); assert.equal(g.llegeix({ que: "directe" }).obert, false);
  assert.equal(g.llegeix().funciona, true);
});
