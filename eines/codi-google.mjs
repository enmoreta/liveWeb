// Fa google/Codi.gs, el fitxer que s'enganxa al full de Google: els punts de cursa.json + operacions.js + google/full.js
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const llegeix = (f) => readFile(new URL(`../${f}`, import.meta.url), "utf8").then((t) => t.replaceAll("\r\n", "\n"));

export async function codiGoogle() {
  const cfg = JSON.parse(await llegeix("public/data/cursa.json"));
  const punts = cfg.punts.map(({ id, nom }) => ({ id, nom }));
  return `/**
 * Controls de pas del Trail Balcó de l'Empordà. Fitxer generat amb «npm run codi-google»: no l'editis aquí.
 * @OnlyCurrentDoc
 */

const CFG = ${JSON.stringify({ curses: cfg.curses.map((c) => c.id), punts }, null, 2)};

${(await llegeix("public/js/operacions.js")).replace(/^export /gm, "")}
${await llegeix("google/full.js")}`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeFile(new URL("../google/Codi.gs", import.meta.url), await codiGoogle());
  console.log("Fet: google/Codi.gs");
}
