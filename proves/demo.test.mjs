import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { demanades } from "../public/js/demo.js";
import { classifica } from "../public/js/classificacio.js";
import { horaDelDia } from "../public/js/logica.js";
import { simula, inscritsInventats } from "../public/js/simulacio.js";

const llegeix = async (f) => (await readFile(new URL(`../public/${f}`, import.meta.url), "utf8")).replaceAll("\r\n", "\n");
test("la demostració té la mateixa pantalla que el directe, i no compta visites ni surt als cercadors", async () => {
  const directe = await llegeix("index.html"), demo = await llegeix("demo/index.html");
  for (const tros of [/<header[\s\S]*?<\/header>/, /<main id="cos"[\s\S]*?<\/main>/]) assert.equal(demo.match(tros)[0], directe.match(tros)[0]);
  assert.ok(!/goatcounter/.test(demo)); assert.match(demo, /noindex/);
});
test("la cursa inventada avança amb el rellotge", async () => {
  const cfg = JSON.parse(await llegeix("data/cursa.json")), passos = simula(cfg), inscrits = inscritsInventats(cfg);
  const a = (h) => classifica(cfg, demanades(cfg, passos, inscrits, Date.parse(horaDelDia(cfg, h)))).flatMap((c) => c.corredors);
  const arribats = (h) => a(h).filter((x) => x.temps.at(-1) !== null).length;
  assert.equal(a("08:50").filter((x) => x.ultim >= 0).length, 0); assert.equal(arribats("09:45"), 0);
  assert.ok(arribats("10:45") > 0 && arribats("10:45") < arribats("12:00"));
  assert.ok(arribats("14:05") > 200 && arribats("14:05") === arribats("20:00"));
  // El que diu la pista de la pàgina
  assert.ok(!a("11:04").find((x) => x.dorsal === 105).retirat); assert.ok(a("11:06").find((x) => x.dorsal === 105).retirat);
  assert.equal(a("14:05").find((x) => x.dorsal === 290), undefined);
});
