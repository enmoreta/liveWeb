import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { avisos, coincideix, corredors, csv, cursaDe, posaInscrits } from "../public/js/logica.js";
import { creaGoogle } from "../eines/google-simulat.mjs";

const cfgNova = async () => JSON.parse(await readFile(new URL("../public/data/cursa.json", import.meta.url), "utf8"));
const FILES = [
  ["57", "MARIA", "PUIG DE LA FONT", "TRAIL 19K", ""],
  ["58", "Núria", "d'Arc", "Trail Exprés", "Sí"],
  ["142", "PAU", "VILA", "", "no"],
  ["150", "Iu", "Pla", "Exprés", "menor"],
  ["", "", "", "", ""],
  ["57", "Repetit", "Doble", "Trail", "No"],
  ["abc", "Sense", "Dorsal", "Trail", ""],
  ["70", "Ona", "Roca", "Mini", ""],
];
const full = async (files = FILES) => { const g = await creaGoogle(); g.ctx.prepara(); g.pestanya("Corredors").files.push(...files); return g; };
const org = (g, mes = {}) => g.envia({ accio: "organitzacio", codi: g.codis().organitzacio, ...mes });

test("la llista enganxada s'entén: majúscules, curses, repetits i files dolentes", async () => {
  const { llista } = org(await full()).corredors;
  assert.deepEqual(llista, [
    { dorsal: 57, nom: "Maria Puig de la Font", cursa: "trail" }, { dorsal: 58, nom: "Núria d'Arc", cursa: "expres" },
    { dorsal: 142, nom: "Pau Vila", cursa: "" }, { dorsal: 150, nom: "Iu Pla", cursa: "expres" }, { dorsal: 70, nom: "Ona Roca", cursa: "cap" },
  ]);
});
test("la llista només torna a viatjar si ha canviat", async () => {
  const g = await full(), { versio } = org(g).corredors;
  assert.equal(org(g, { versioCorredors: versio }).corredors, undefined);
  g.pestanya("Corredors").files[1][1] = "Marta"; g.ctx.oblida();
  assert.match(org(g, { versioCorredors: versio }).corredors.llista[0].nom, /^Marta/);
});
test("al directe no surt cap nom fins que s'activa, i mai el de qui diu que no", async () => {
  const g = await full();
  g.ctx.obreDirecte();
  assert.deepEqual(g.llegeix({ que: "directe" }).noms, {});
  g.ctx.ensenyaNoms();
  const d = g.llegeix({ que: "directe" });
  // El 57 és repetit i una de les files diu que no: no es publica
  assert.deepEqual(d.noms, { 58: "Núria d'Arc", 70: "Ona Roca" });
  assert.ok(!/Pau|Vila|Iu|Maria|Puig/.test(JSON.stringify(d)));
  g.ctx.amagaNoms(); assert.deepEqual(g.llegeix({ que: "directe" }).noms, {});
  g.ctx.ensenyaNoms(); g.ctx.tancaDirecte(); assert.equal(g.llegeix({ que: "directe" }).noms, undefined);
});
test("la comprovació de la llista diu què s'ha de mirar", async () => {
  const g = await full(); let text = ""; const ui = g.ctx.SpreadsheetApp.getUi(), abans = ui.alert; ui.alert = (t) => (text = t);
  g.ctx.comprovaCorredors(); ui.alert = abans;
  assert.match(text, /7 corredors/); assert.match(text, /repetit: files 7/); assert.match(text, /incorrecte: files 8/); assert.match(text, /número de dorsal\): files 4/);
});
test("la cursa de la llista mana sobre el número, i qui no hi és s'avisa", async () => {
  const cfg = await cfgNova();
  assert.equal(cursaDe(cfg, 58).id, "trail");
  posaInscrits(cfg, [{ dorsal: 58, nom: "Núria", cursa: "expres" }, { dorsal: 70, nom: "Ona", cursa: "cap" }, { dorsal: 142, nom: "=Pau", cursa: "" }]);
  assert.deepEqual([58, 70, 142, 5].map((d) => cursaDe(cfg, d)?.id), ["expres", undefined, "expres", "trail"]);
  assert.deepEqual(avisos(cfg, "sortida", 5, []).map((a) => a.clau), ["fora-llista"]);
  const cs = corredors(cfg, [{ id: "1", punt: "sortida", dorsal: 142, hora: "2027-02-21T07:50:00Z", tipus: "pas" }]);
  assert.match(csv(cfg, cs), /142;'=Pau;Exprés/);
});
test("buscar noms", () => {
  assert.ok(coincideix("Núria Güell de la Riera", "nuria guell"));
  assert.ok(coincideix("Núria Güell de la Riera", "GUE nur"));
  assert.ok(!coincideix("Núria Güell", "uell"));
  assert.ok(!coincideix("Núria Güell", " "));
});
