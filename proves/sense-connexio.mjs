// Prova amb l'Edge (sense finestra): obrir el control, quedar-se sense servidor, recarregar, apuntar i recuperar la connexió.
//   npm run test:navegador            contra el servidor de proves
//   npm run test:navegador -- google  contra el Google simulat
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { creaMagatzem, creaServidor } from "../eines/servidor.mjs";
import { creaGoogle, servidorGoogle } from "../eines/google-simulat.mjs";

const edge = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
if (!edge) { console.error("No trobo l'Edge"); process.exit(1); }
const cfg = JSON.parse(await readFile(new URL("../public/data/cursa.json", import.meta.url), "utf8"));
const ambGoogle = process.argv.includes("google");
const PORT = ambGoogle ? 5187 : 5189, DEPURA = ambGoogle ? 9337 : 9339, base = `http://localhost:${PORT}`;
let llegeixPassos, CODI, creats;
if (ambGoogle) {
  const g = await creaGoogle(); g.ctx.prepara();
  CODI = g.codis().punts["sant-pere"];
  llegeixPassos = () => g.envia({ accio: "organitzacio", codi: g.codis().organitzacio }).passos;
  creats = () => [[creaServidor(null, `http://localhost:${PORT - 1}/exec`), PORT], [servidorGoogle(g), PORT - 1]];
} else {
  const passos = []; CODI = "CODI"; llegeixPassos = () => passos;
  const magatzem = creaMagatzem({ cfg, passos, codis: { organitzacio: "ORG", punts: { "sant-pere": CODI } } });
  creats = () => [[creaServidor(magatzem), PORT]];
}
const engega = () => Promise.all(creats().map(([s, p]) => new Promise((si) => s.listen(p, "127.0.0.1", () => si(s)))));
const atura = (ss) => Promise.all(ss.map((s) => new Promise((si) => { s.close(si); s.closeAllConnections(); })));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const perfil = await mkdtemp(path.join(os.tmpdir(), "live-edge-"));
const nav = spawn(edge, ["--headless", "--disable-gpu", "--no-first-run", `--user-data-dir=${perfil}`, `--remote-debugging-port=${DEPURA}`, "about:blank"], { stdio: "ignore" });
let servidor = await engega();
try {
  let pagina;
  for (let i = 0; i < 50 && !pagina; i++) { await espera(200); pagina = await fetch(`http://127.0.0.1:${DEPURA}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === "page")).catch(() => null); }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let n = 0; const esperen = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); esperen.get(d.id)?.(d); };
  const cdp = (method, params = {}) => new Promise((r) => { esperen.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (expression) => { const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
  const fins = async (expr, que) => { for (let i = 0; i < 60; i++) { if (await js(expr).catch(() => false)) return; await espera(250); } throw new Error(`No ha passat: ${que}`); };
  const apunta = (d) => js(`for (const t of [...'${d}', 'apunta']) [...document.querySelectorAll('#teclat button')].find(b => (b.dataset.t ?? b.textContent) === t).click()`);
  const estat = () => js("document.querySelector('#estat').textContent");

  await cdp("Page.navigate", { url: `${base}/control/#punt=sant-pere&codi=${CODI}` });
  await fins("document.querySelector('#estat')?.textContent === 'Tot enviat'", "connectar");
  await fins("navigator.serviceWorker.controller !== null", "activar la memòria cau");
  await apunta(12);
  await fins("localStorage['live-cua'] === '[]'", "enviar el primer dorsal");
  console.log("✔ amb connexió s'envia a l'instant");

  await atura(servidor);
  await cdp("Page.reload", { ignoreCache: false });
  await fins("document.querySelector('#punt')?.textContent === 'Sant Pere de Rodes'", "obrir la pàgina sense connexió");
  console.log("✔ sense connexió la pàgina s'obre");
  await apunta(34); const apuntat = Date.now(); await apunta(205);
  await espera(500);
  assert.equal(await estat(), "2 per enviar");
  assert.equal(llegeixPassos().length, 1);
  await cdp("Page.reload");
  await fins("document.querySelector('#estat')?.textContent === '2 per enviar'", "conservar la cua en recarregar");
  console.log("✔ els passos es guarden encara que es tanqui la pàgina");

  await espera(3000);
  servidor = await engega();
  await fins("document.querySelector('#estat')?.textContent === 'Tot enviat'", "enviar en tornar la connexió");
  assert.deepEqual(llegeixPassos().map((p) => p.dorsal), [12, 34, 205]);
  assert.ok(Math.abs(Date.parse(llegeixPassos()[1].hora) - apuntat) < 1500, "l'hora ha de ser la de prémer, no la d'enviar");
  console.log("✔ en tornar la connexió s'envien sols, amb l'hora bona i sense repetits");
  ws.close();
} finally {
  nav.kill();
  await atura(servidor).catch(() => {});
  await espera(500);
  await rm(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
}
process.exit(0);
