import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { codiGoogle } from "../eines/codi-google.mjs";
import { creaGoogle } from "../eines/google-simulat.mjs";
import { creaMagatzem } from "../eines/servidor.mjs";
import { simula } from "../eines/simulacio.mjs";

const cfg = JSON.parse(await readFile(new URL("../public/data/cursa.json", import.meta.url), "utf8"));
const nou = async () => { const g = await creaGoogle(); g.ctx.prepara(); return g; };
const afegir = (id, punt, dorsal, tipus = "pas") => ({ op: "afegir", opId: `op-${id}`, pas: { id: `identificador-${id}`, punt, dorsal, hora: "2027-02-21T09:07:32.000Z", tipus } });
const pla = (x) => JSON.parse(JSON.stringify(x));

test("google/Codi.gs està al dia (si falla: npm run codi-google)", async () => {
  assert.equal((await readFile(new URL("../google/Codi.gs", import.meta.url), "utf8")).replaceAll("\r\n", "\n"), await codiGoogle());
});

test("sense preparar ho diu, i preparar dues vegades no canvia els codis", async () => {
  const g = await creaGoogle();
  assert.equal(g.envia({ accio: "control", punt: "sortida", codi: "x" }).status, 503);
  g.ctx.prepara(); const c = g.codis(); g.ctx.prepara();
  assert.deepEqual(g.codis(), c);
  assert.match(c.organitzacio, /^[A-HJKMNP-Z2-9]{8}$/);
  assert.equal(new Set(Object.values(c.punts)).size, 5);
});

test("els codis dolents i les peticions trencades es rebutgen", async () => {
  const g = await nou(), c = g.codis();
  assert.equal(g.envia({ accio: "control", punt: "sortida", codi: c.punts.arribada, ops: [afegir(1, "sortida", 5)] }).status, 401);
  assert.equal(g.envia({ accio: "control", punt: "constructor", codi: undefined }).status, 401);
  assert.equal(g.envia({ accio: "organitzacio", codi: c.punts.sortida }).status, 401);
  assert.equal(g.envia({ accio: "altra", codi: c.organitzacio }).status, 404);
  assert.equal(g.envia("{").status, 400);
  assert.equal(g.envia("null").status, 404);
  assert.equal(g.pestanya("Passos").getLastRow(), 1);
});

test("un pas queda al full amb l'hora d'aquí, i repetir l'enviament no el duplica", async () => {
  const g = await nou(), codi = g.codis().punts["sant-pere"], ops = [afegir(1, "sant-pere", 57)];
  for (let i = 0; i < 2; i++) assert.deepEqual(g.envia({ accio: "control", punt: "sant-pere", codi, ops }).fetes, ["op-1"]);
  assert.equal(g.pestanya("Passos").getLastRow(), 2);
  assert.deepEqual(pla(g.pestanya("Passos").files[1]).slice(0, 5), ["10:07:32", "57", "Sant Pere de Rodes", "Ha passat", ""]);
  assert.equal(g.pestanya("Registre").getLastRow(), 3);
});

test("arxivar no perd res", async () => {
  const g = await nou(), codi = g.codis().organitzacio;
  g.envia({ accio: "organitzacio", codi, ops: [afegir(1, "sortida", 5), { op: "sortida", opId: "s", cursa: "trail", hora: "2027-02-21T08:10:00Z" }] });
  g.ctx.arxiva();
  const r = g.envia({ accio: "organitzacio", codi });
  assert.deepEqual([r.passos, r.sortides], [[], {}]);
  assert.equal(g.pestanyes.find((p) => /^Passos 20/.test(p.nom)).getLastRow(), 2);
});

test("una fila espatllada a mà no atura la resta, i reordenar el full no barreja les correccions", async () => {
  const g = await nou(), codi = g.codis().organitzacio;
  g.envia({ accio: "organitzacio", codi, ops: [afegir(1, "sortida", 5), afegir(2, "sortida", 6), afegir(3, "sortida", 7)] });
  const f = g.pestanya("Passos").files;
  [f[1], f[3]] = [f[3], f[1]]; f[2][1] = "sis";
  const r = g.envia({ accio: "organitzacio", codi, ops: [{ op: "anullar", opId: "a", id: "identificador-1" }] });
  assert.deepEqual(r.passos.map((p) => [p.dorsal, p.anullat]), [[7, false], [5, true]]);
  assert.deepEqual(f.slice(1).map((x) => [x[1], x[4]]), [["7", ""], ["sis", ""], ["5", "Sí"]]);
});

test("caben més de 1.000 passos", async () => {
  const g = await nou(), codi = g.codis().organitzacio;
  for (let i = 0; i < 4; i++) g.envia({ accio: "organitzacio", codi, ops: Array.from({ length: 400 }, (_, j) => afegir(`${i}-${j}`, "sortida", j + 1)) });
  assert.equal(g.envia({ accio: "organitzacio", codi }).passos.length, 1600);
});

test("una cursa sencera dona el mateix al full de Google que al servidor de proves", async () => {
  const g = await nou(), codis = g.codis();
  const m = creaMagatzem({ cfg, codis: { organitzacio: codis.organitzacio, punts: codis.punts } });
  const tots = simula(cfg).map((p, i) => ({ ...p, id: `passada-${i}-xx` })).sort((a, b) => a.hora.localeCompare(b.hora));
  for (let i = 0; i < tots.length; i += 40) for (const { id: punt } of cfg.punts) {
    const ops = tots.slice(i, i + 40).filter((p) => p.punt === punt).map((pas, j) => ({ op: "afegir", opId: `${i}-${j}`, pas }));
    const a = g.envia({ accio: "control", punt, codi: codis.punts[punt], ops }), b = (await m.control({ punt, codi: codis.punts[punt], ops })).cos;
    assert.deepEqual({ ...a, ara: 0, corredors: 0 }, pla({ ...b, ara: 0, corredors: 0 }));
  }
  const ops = [{ op: "corregir", opId: "c", id: tots[3].id, dorsal: 99, hora: "2027-02-21T07:59:00.000Z" }, { op: "anullar", opId: "a", id: tots[9].id }, { op: "sortida", opId: "s", cursa: "expres", hora: "2027-02-21T08:05:00.000Z" }, { op: "sortida", opId: "z", cursa: "cap", hora: "x" }];
  const a = g.envia({ accio: "organitzacio", codi: codis.organitzacio, ops }), b = (await m.organitzacio({ codi: codis.organitzacio, ops })).cos;
  assert.equal(a.passos.length, tots.length);
  assert.deepEqual({ ...a, ara: 0, corredors: 0 }, pla({ ...b, ara: 0, corredors: 0 }));
});
