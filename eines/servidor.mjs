// Servidor de proves: serveix public/ i fa el paper del full de Google. No és per al dia de la cursa.
//   npm run prova                    una cursa inventada, com si ara fossin les 11:15 del dia de la cursa
//   npm run prova -- --hora 12:30    a una altra hora
//   npm run buit                     sense cap pas (els que hi afegeixis es guarden a dades-prova/)
//   npm run google                   només les pantalles, connectades al full de Google de data/servidor.json
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { randomInt } from "node:crypto";
import path from "node:path";
import { aplicaOp, esHora, horaDelDia } from "../public/js/logica.js";
import { dadesDirecte } from "../public/js/operacions.js";
import { simula, inscritsInventats } from "./simulacio.mjs";

const arrel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tipus = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json" };

// Codis inventats: un per control i un per a l'organització (sense lletres que es confonguin)
export const nouCodi = (n = 6) => Array.from({ length: n }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[randomInt(31)]).join("");

export function creaMagatzem({ cfg, codis, passos = [], sortides = {}, inscrits = [], ara = () => Date.now(), desa = async () => {} }) {
  const versio = String(inscrits.length);
  const corredors = (v) => (v === versio ? {} : { corredors: { versio, llista: inscrits.map(({ public: _, ...c }) => c) } });
  const visibles = () => { const t = new Date(ara()).toISOString(); return passos.filter((p) => !p.id.startsWith("simulat-") || p.hora <= t); };
  async function aplica(ops, punt) {
    const fetes = [], errors = [];
    for (const op of Array.isArray(ops) ? ops.slice(0, 500) : []) {
      let error;
      if (op.op === "sortida" && !punt) {
        error = cfg.curses.some((c) => c.id === op.cursa) && esHora(op.hora) ? null : "Hora de sortida incorrecta";
        if (!error) sortides[op.cursa] = op.hora;
      } else error = aplicaOp(cfg, passos, op, punt);
      if (error) errors.push({ opId: op.opId, error }); else fetes.push(op.opId);
    }
    if (fetes.length) await desa({ passos, sortides });
    return { fetes, errors };
  }
  return {
    directe: () => ({ ...dadesDirecte(cfg, visibles(), sortides, inscrits, true), ara: ara() }),
    async control({ punt, codi, ops, versioCorredors }) {
      if (!Object.hasOwn(codis.punts, punt ?? "") || codis.punts[punt] !== codi) return { status: 401, cos: { error: "Codi de control incorrecte" } };
      const fet = await aplica(ops, punt);
      const tots = visibles();
      const actius = tots.filter((p) => !p.anullat);
      return { status: 200, cos: { ara: ara(), ...fet, ...corredors(versioCorredors), passos: tots.filter((p) => p.punt === punt), sortits: [...new Set(actius.filter((p) => p.punt === "sortida").map((p) => p.dorsal))], retirats: [...new Set(actius.filter((p) => p.tipus === "retirat").map((p) => p.dorsal))] } };
    },
    async organitzacio({ codi, ops, versioCorredors }) {
      if (codis.organitzacio !== codi) return { status: 401, cos: { error: "Codi d'organització incorrecte" } };
      const fet = await aplica(ops, null);
      return { status: 200, cos: { ara: ara(), ...fet, ...corredors(versioCorredors), passos: visibles(), sortides, codis: codis.punts } };
    },
  };
}

// Sense magatzem, les pantalles van contra el full de Google. `google` canvia l'adreça de data/servidor.json.
export function creaServidor(magatzem, google = magatzem ? "" : null) {
  const base = path.join(arrel, "public");
  const json = (res, status, cos) => res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }).end(JSON.stringify(cos));
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://x");
      if (google !== null && url.pathname === "/data/servidor.json") return json(res, 200, { google });
      if (magatzem && url.pathname.startsWith("/api/")) {
        if (url.pathname === "/api/directe") return json(res, 200, magatzem.directe());
        const accio = { "/api/control": "control", "/api/organitzacio": "organitzacio" }[url.pathname];
        if (!accio || req.method !== "POST") return json(res, 404, { error: "No trobat" });
        let cos = "";
        for await (const tros of req) if ((cos += tros).length > 1e6) return json(res, 413, { error: "Massa dades" });
        let dades;
        try { dades = JSON.parse(cos); } catch { return json(res, 400, { error: "Petició incorrecta" }); }
        const r = await magatzem[accio](dades ?? {});
        return json(res, r.status, r.cos);
      }
      let ruta = decodeURIComponent(url.pathname);
      if (!ruta.endsWith("/") && !path.extname(ruta)) return res.writeHead(301, { location: ruta + "/" }).end();
      if (ruta.endsWith("/")) ruta += "index.html";
      const fitxer = path.join(base, path.normalize(ruta));
      if (!fitxer.startsWith(base + path.sep)) return res.writeHead(403).end();
      if (!existsSync(fitxer)) return res.writeHead(404, { "content-type": tipus[".html"] }).end(await readFile(path.join(base, "404.html")));
      res.writeHead(200, { "content-type": tipus[path.extname(fitxer)] ?? "application/octet-stream", "cache-control": "no-cache" }).end(await readFile(fitxer));
    } catch (e) {
      console.error(e);
      if (!res.headersSent) json(res, 500, { error: "Error del servidor" });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.on("uncaughtException", (e) => {
    if (e.code === "EADDRINUSE") console.error(`Ja hi ha un servidor de proves engegat (port ${e.port}). Atura'l amb Ctrl+C al terminal on el vas engegar i torna-ho a provar.`);
    else console.error(e);
    process.exit(1);
  });
  const args = process.argv.slice(2);
  const simulacio = args.includes("--simulacio");
  const opcio = (nom) => (args.includes(nom) ? args[args.indexOf(nom) + 1] : null);
  const cfg = JSON.parse(await readFile(path.join(arrel, "public", "data", "cursa.json"), "utf8"));
  if (args.includes("--google")) {
    const { google } = JSON.parse(await readFile(path.join(arrel, "public", "data", "servidor.json"), "utf8"));
    if (!google) { console.error("Falta l'adreça del full a public/data/servidor.json"); process.exit(1); }
    creaServidor(null).listen(5183, "127.0.0.1", () => console.log("Pantalles connectades al full de Google.\nEls enllaços són al full, a la pestanya «Enllaços».\n\nPer aturar-ho: Ctrl+C"));
    await new Promise(() => {});
  }
  const dir = path.join(arrel, "dades-prova");
  await mkdir(dir, { recursive: true });
  const fCodis = path.join(dir, "codis.json"), fDades = path.join(dir, "passos.json");
  let codis = existsSync(fCodis) ? JSON.parse(await readFile(fCodis, "utf8")) : { organitzacio: nouCodi(8), punts: {} };
  for (const p of cfg.punts) codis.punts[p.id] ??= nouCodi();
  await writeFile(fCodis, JSON.stringify(codis, null, 2));
  // El rellotge de la simulació: les pantalles agafen l'hora del servidor, així que també s'hi posen
  const text = opcio("--hora") ?? (simulacio ? "11:15" : null);
  const inici = text && horaDelDia(cfg, text);
  if (text && !inici) { console.error(`L'hora «${text}» no és correcta. Exemple: --hora 11:15`); process.exit(1); }
  const desfase = inici ? Date.parse(inici) - Date.now() : 0;
  const desats = !simulacio && existsSync(fDades) ? JSON.parse(await readFile(fDades, "utf8")) : { passos: [], sortides: {} };
  let cua = Promise.resolve();
  const magatzem = creaMagatzem({
    cfg, codis, sortides: desats.sortides, passos: simulacio ? simula(cfg) : desats.passos, inscrits: simulacio ? inscritsInventats(cfg) : [], ara: () => Date.now() + desfase,
    desa: simulacio ? undefined : (d) => (cua = cua.then(() => writeFile(fDades, JSON.stringify(d, null, 1)))),
  });
  const port = Number(process.env.PORT ?? 5183);
  creaServidor(magatzem).listen(port, "127.0.0.1", () => {
    const u = `http://localhost:${port}`;
    console.log(`${simulacio ? `Cursa simulada, són les ${text}` : "Sense simulació"}\n\nDirecte públic\n  ${u}/\n\nOrganització\n  ${u}/organitzacio/#codi=${codis.organitzacio}\n\nControls`);
    for (const p of cfg.punts) console.log(`  ${p.nom.padEnd(22)} ${u}/control/#punt=${p.id}&codi=${codis.punts[p.id]}`);
    console.log("\nPer aturar-ho: Ctrl+C");
  });
}
