import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { aplicaOp, avisos, corredors, resum, csv, horaDelDia, hora, durada } from "../public/js/logica.js";
import { creaMagatzem } from "../eines/servidor.mjs";
import { simula } from "../eines/simulacio.mjs";

const cfg = JSON.parse(await readFile(new URL("../public/data/cursa.json", import.meta.url), "utf8"));
let n = 0;
const h = (t) => horaDelDia(cfg, t);
const pas = (punt, dorsal, t, tipus = "pas") => ({ id: `prova-${++n}-xx`, punt, dorsal, hora: h(t), tipus });
const llista = (...ps) => { const l = []; for (const p of ps) assert.equal(aplicaOp(cfg, l, { op: "afegir", pas: p }), null); return l; };
const un = (l, d, s) => corredors(cfg, l, s).find((x) => x.dorsal === d);
const falten = (l, cursa, punt, t = "10:00", s = {}) => resum(cfg, corredors(cfg, l, s), Date.parse(h(t)), s).find((c) => c.id === cursa).punts.find((p) => p.id === punt);

test("hores", () => {
  assert.equal(hora(h("9:05")), "09:05:00");
  assert.equal(h("09:00"), new Date(cfg.curses[0].sortida).toISOString());
  assert.equal(h("25:00"), null);
  assert.equal(h("10:7"), null);
  assert.equal(durada(3725000), "1:02:05");
});

test("repetir una operació no duplica el pas", () => {
  const l = []; const op = { op: "afegir", pas: pas("sortida", 5, "08:50") };
  aplicaOp(cfg, l, op); aplicaOp(cfg, l, op);
  assert.equal(l.length, 1);
});

test("un control no pot tocar els passos d'un altre ni corregir", () => {
  const p = pas("sant-pere", 5, "10:00"); const l = llista(p);
  assert.match(aplicaOp(cfg, l, { op: "anullar", id: p.id }, "margalla"), /altre control/);
  assert.match(aplicaOp(cfg, l, { op: "afegir", pas: pas("sant-pere", 6, "10:00") }, "margalla"), /altre control/);
  assert.match(aplicaOp(cfg, l, { op: "corregir", id: p.id, dorsal: 7, hora: h("10:01") }, "sant-pere"), /desconeguda/);
  assert.equal(aplicaOp(cfg, l, { op: "anullar", id: p.id }, "sant-pere"), null);
  assert.equal(l[0].anullat, true);
});

test("dades incorrectes es rebutgen", () => {
  for (const m of [{ dorsal: 0 }, { dorsal: "5" }, { dorsal: 1.5 }, { hora: "ahir" }, { tipus: "x" }, { punt: "lluna" }, { id: "<b>" }])
    assert.ok(aplicaOp(cfg, [], { op: "afegir", pas: { ...pas("sortida", 5, "09:00"), ...m } }), JSON.stringify(m));
});

test("qui falta: ha sortit i no consta ni aquí ni més endavant", () => {
  const l = llista(pas("sortida", 1, "08:50"), pas("sortida", 2, "08:50"), pas("sortida", 3, "08:50"), pas("sant-pere", 1, "09:50"), pas("sant-onofre", 2, "10:30"));
  assert.deepEqual(falten(l, "trail", "sant-pere").falten, [3]); // el 2 se'l van deixar, però ja és més enllà
  assert.deepEqual(falten(l, "trail", "sant-onofre").falten, [1, 3]);
  assert.match(un(l, 2).alertes.join(), /Sense pas a Sant Pere/);
});

test("un retirat no falta enlloc, tret que torni a passar", () => {
  const l = llista(pas("sortida", 1, "08:50"), pas("sant-pere", 1, "10:10", "retirat"));
  assert.deepEqual(falten(l, "trail", "margalla").falten, []);
  assert.equal(un(l, 1).retirat.punt, "sant-pere");
  aplicaOp(cfg, l, { op: "afegir", pas: pas("sant-onofre", 1, "11:00") });
  assert.equal(un(l, 1).retirat, null);
  assert.deepEqual(falten(l, "trail", "margalla").falten, [1]);
  assert.match(un(l, 1).alertes.join(), /retirat/);
});

test("un corredor no apuntat a la sortida també compta quan passa per un control", () => {
  const l = llista(pas("sant-pere", 150, "10:00"));
  assert.deepEqual(falten(l, "expres", "margalla").falten, [150]);
  assert.match(un(l, 150).alertes.join(), /accés a la sortida/);
});

test("temps de tall, també si la sortida s'endarrereix", () => {
  const l = llista(pas("sortida", 1, "08:50"), pas("sant-pere", 1, "10:40"));
  assert.match(un(l, 1).alertes.join(), /Fora de temps/);
  assert.doesNotMatch(un(l, 1, { trail: h("09:10") }).alertes.join(), /Fora de temps/);
  assert.equal(falten(l, "trail", "sant-pere", "10:10").estatTall, "lluny");
  assert.equal(falten(l, "trail", "sant-pere", "10:25").estatTall, "a-prop");
  assert.equal(falten(l, "trail", "sant-pere", "10:36").estatTall, "passat");
});

test("avisos al control", () => {
  const l = llista(pas("sant-onofre", 1, "10:30"));
  const claus = (d, extra) => avisos(cfg, "sant-onofre", d, l, extra).map((a) => a.clau);
  assert.deepEqual(claus(1, { sortits: [1] }), ["repetit"]);
  assert.deepEqual(claus(150, { sortits: [150] }), ["fora"]);
  assert.deepEqual(claus(999), ["desconegut"]);
  assert.deepEqual(claus(2, { sortits: [1] }), ["sense-sortida"]);
  assert.deepEqual(claus(2, { sortits: null }), []); // encara no ho sabem: no avisem
  l[0].anullat = true;
  assert.deepEqual(claus(1, { sortits: [1] }), []);
});

test("servidor: codis, operacions i aïllament entre punts", async () => {
  const m = creaMagatzem({ cfg, codis: { organitzacio: "ORG", punts: { sortida: "A", margalla: "B" } } });
  assert.equal((await m.control({ punt: "sortida", codi: "B" })).status, 401);
  assert.equal((await m.control({ punt: "constructor", codi: undefined })).status, 401);
  assert.equal((await m.organitzacio({})).status, 401);
  const op = { opId: "o1", op: "afegir", pas: pas("sortida", 9, "08:55") };
  let r = await m.control({ punt: "sortida", codi: "A", ops: [op, { opId: "o2", op: "sortida", cursa: "trail", hora: h("09:10") }] });
  assert.deepEqual(r.cos.fetes, ["o1"]);
  assert.equal(r.cos.errors[0].opId, "o2"); // un control no pot canviar l'hora de sortida
  r = await m.control({ punt: "margalla", codi: "B" });
  assert.deepEqual([r.cos.passos.length, r.cos.sortits], [0, [9]]);
  r = await m.organitzacio({ codi: "ORG", ops: [{ opId: "o3", op: "corregir", id: op.pas.id, dorsal: 10, hora: h("08:56") }] });
  assert.deepEqual([r.cos.passos[0].dorsal, r.cos.passos[0].corregit], [10, true]);
  r = await m.control({ punt: "sortida", codi: "A", ops: [op] }); // reenviat tard: no ha de desfer la correcció
  assert.equal(r.cos.passos[0].dorsal, 10);
});

test("a cada punt, els números sumen els que han sortit", () => {
  const s = simula(cfg);
  for (const t of ["09:30", "10:20", "11:15", "12:30", "15:00"]) {
    const c = corredors(cfg, s.filter((p) => p.hora <= h(t)));
    for (const x of resum(cfg, c, Date.parse(h(t)))) for (const p of x.punts.filter((y) => y.tipus !== "acces"))
      assert.equal(p.passats + p.falten.length + p.senseApuntar.length + p.retirats.length + p.retiratsAbans, x.sortits, `${t} ${x.id} ${p.id}`);
  }
});

test("simulació i Excel", () => {
  const s = simula(cfg); const c = corredors(cfg, s); const r = resum(cfg, c, Date.parse(h("15:00")));
  assert.ok(c.length >= 225);
  for (const x of r) assert.equal(x.sortits, x.arribats + x.retirats + x.enCursa.length);
  const text = csv(cfg, c);
  assert.equal(text.charCodeAt(0), 0xfeff);
  const files = text.trim().split("\r\n");
  assert.equal(files.length, c.length + 1);
  assert.ok(files.every((f) => f.split(";").length === files[0].split(";").length));
});
