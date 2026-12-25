// Pantalla dels voluntaris. Cada pas es desa primer al mòbil, amb l'hora de prémer, i després s'envia.
// La cua d'enviaments és al localStorage: sobreviu si es tanca la pàgina o s'apaga el mòbil.
import { aplicaOp, avisos, cursaDe, hora, nomDe, posaInscrits } from "./logica.js";
import { $, esc, nouId, llegeix, desa, crida, parametres, registraSW } from "./comu.js";

const CUA = "live-cua", ACCES = "live-control", REBUTJATS = "live-rebutjats", CORREDORS = "live-corredors";
const p = parametres();
if (p.punt && p.codi) desa(ACCES, { punt: p.punt, codi: p.codi });
const acces = llegeix(ACCES, null);
const ESTAT = `live-estat-${acces?.punt}`;

let cfg, punt, text = "", pendent = null, connexio = "prova", enviant = false;
// L'última resposta del servidor. Amb desfase null encara no sabem l'hora bona: es corregeix en enviar.
let estat = llegeix(ESTAT, { passos: [], sortits: null, retirats: [], desfase: null });

const ara = () => Date.now() + (estat.desfase ?? 0);
const cua = () => llegeix(CUA, []);
const passos = () => {
  const l = structuredClone(estat.passos);
  for (const op of cua()) if (op.punt === punt.id) aplicaOp(cfg, l, op, punt.id);
  return l;
};
const vibra = (v) => navigator.vibrate?.(v);

function afegeixACua(op) {
  desa(CUA, [...cua(), { ...op, opId: nouId(), punt: acces.punt, codi: acces.codi }]);
  pinta();
  envia();
}

async function envia() {
  if (enviant) return;
  enviant = true;
  try {
    // Si el mòbil ha canviat de punt, primer surten els passos que quedaven de l'altre
    const grups = Object.groupBy(cua(), (o) => `${o.punt}|${o.codi}`);
    const actual = `${acces.punt}|${acces.codi}`;
    for (const clau of new Set([...Object.keys(grups), actual])) {
      let ops = (grups[clau] ?? []).slice(0, 200);
      const [quin, codi] = clau.split("|");
      if (ops.some((o) => o.senseHora)) {
        // Apuntats abans de saber l'hora del servidor: ara sí que es pot ajustar
        const { desfase } = await crida("control", { punt: quin, codi });
        desa(CUA, cua().map((o) => (o.senseHora ? { ...o, senseHora: undefined, pas: { ...o.pas, hora: new Date(Date.parse(o.pas.hora) + desfase).toISOString() } } : o)));
        ops = cua().filter((o) => `${o.punt}|${o.codi}` === clau).slice(0, 200);
      }
      const r = await crida("control", { punt: quin, codi, versioCorredors: llegeix(CORREDORS, null)?.versio, ops: ops.map(({ punt: _p, codi: _c, senseHora: _s, ...o }) => o) });
      if (r.errors.length) desa(REBUTJATS, [...llegeix(REBUTJATS, []), ...r.errors.map((e) => ({ ...e, op: ops.find((o) => o.opId === e.opId) }))]);
      if (r.corredors) { desa(CORREDORS, r.corredors); posaInscrits(cfg, r.corredors.llista); }
      const tractades = new Set([...r.fetes, ...r.errors.map((e) => e.opId)]);
      if (clau === actual) { estat = { passos: r.passos, sortits: r.sortits, retirats: r.retirats, desfase: r.desfase }; desa(ESTAT, estat); }
      desa(CUA, cua().filter((o) => !tractades.has(o.opId)));
      if (r.errors.length) missatge(`No s'ha pogut desar: ${r.errors[0].error}. Apunta-ho en paper.`, "mal");
    }
    connexio = "be";
  } catch (e) {
    connexio = e.status === 401 ? "codi" : "sense";
  } finally {
    enviant = false;
    pinta();
  }
  if (connexio === "be" && cua().length) envia();
}

function missatge(t, classe = "") { const m = $("#missatge"); m.textContent = t; m.className = `missatge ${classe}`; }

function apunta(tipus, confirmat = false) {
  const dorsal = Number(text);
  if (!text || dorsal < 1) { missatge("Escriu primer el dorsal", "avis"); vibra(200); return; }
  const quan = pendent?.quan ?? ara(); // l'hora val des de la primera premuda, encara que calgui confirmar
  const av = avisos(cfg, punt.id, dorsal, passos(), estat);
  const repetit = av.find((a) => a.clau === "repetit");
  if (!confirmat && (repetit || tipus === "retirat")) {
    pendent = { tipus, quan };
    $("#confirma p").textContent = tipus === "retirat" ? `El ${dorsal}${nomDe(cfg, dorsal) ? ` (${nomDe(cfg, dorsal)})` : ""} es retira de la cursa?` : `${repetit.text}. El vols tornar a apuntar?`;
    $('#confirma [data-c="si"]').textContent = tipus === "retirat" ? "Sí, es retira" : "Torna'l a apuntar";
    $("#confirma").hidden = false;
    vibra([80, 60, 80]);
    return;
  }
  tancaConfirma();
  const cursa = cursaDe(cfg, dorsal);
  text = "";
  const altres = av.filter((a) => a.clau !== "repetit");
  missatge(`${tipus === "retirat" ? "Retirat" : "Apuntat"}: ${dorsal}${nomDe(cfg, dorsal) ? ` ${nomDe(cfg, dorsal)}` : ""}${cursa ? ` · ${cursa.nom}` : ""} · ${hora(quan)}${altres.length ? `. ${altres.map((a) => a.text).join(". ")}` : ""}`, altres.length ? "avis" : "be");
  vibra(altres.length ? [80, 60, 80] : 40);
  afegeixACua({ op: "afegir", senseHora: estat.desfase === null || undefined, pas: { id: nouId(), punt: punt.id, dorsal, hora: new Date(quan).toISOString(), tipus } });
}
function tancaConfirma() { pendent = null; $("#confirma").hidden = true; }

function tecla(t) {
  if (pendent) { if (t === "apunta") return; tancaConfirma(); }
  if (/^\d$/.test(t)) { if (text.length < 4 && !(text === "" && t === "0")) text += t; }
  else if (t === "esborra") text = text.slice(0, -1);
  else apunta(t === "retirat" ? "retirat" : "pas");
  pintaDorsal();
}

function pintaDorsal() { $("#dorsal").textContent = text; $("#nom").textContent = text ? nomDe(cfg, Number(text)) : ""; }

function pinta() {
  const l = passos().sort((a, b) => b.hora.localeCompare(a.hora));
  const enCua = new Set(cua().map((o) => o.pas?.id ?? o.id));
  $("#comptador").textContent = `${new Set(l.filter((x) => !x.anullat).map((x) => x.dorsal)).size} apuntats`;
  pintaDorsal();
  $("#llista").innerHTML = l.slice(0, 40).map((x) => {
    const c = cursaDe(cfg, x.dorsal);
    return `<li class="${x.anullat ? "anullat" : ""}"><b>${x.dorsal}</b><span><i style="background:${c?.color ?? "#999"}"></i>${esc(nomDe(cfg, x.dorsal) || (c?.nom ?? "Sense cursa"))}${x.tipus === "retirat" ? " · <em>Retirat</em>" : ""}<small>${hora(x.hora)}${enCua.has(x.id) ? " · per enviar" : ""}</small></span><button class="boto petit" data-id="${esc(x.id)}" data-op="${x.anullat ? "restaurar" : "anullar"}" aria-label="${x.anullat ? "Recupera" : "Desfés"} el ${x.dorsal}">${x.anullat ? "Recupera" : "Desfés"}</button></li>`;
  }).join("") || "<li class='buit'>Encara no n'hi ha cap</li>";
  const n = cua().length, e = $("#estat");
  e.textContent = connexio === "codi" ? "Codi incorrecte" : n ? `${n} per enviar` : connexio === "sense" ? "Sense connexió" : connexio === "be" ? "Tot enviat" : "Connectant…";
  e.className = `estat ${connexio === "codi" ? "mal" : n || connexio === "sense" ? "avis" : connexio === "be" ? "be" : ""}`;
}

// Que la pantalla no s'apagui mentre es fa servir
async function desperta() { try { await navigator.wakeLock?.request("screen"); } catch { /* sense bateria o no permès */ } }

function mostraError(titol, t) { $("#error").innerHTML = `<h1>${esc(titol)}</h1><p>${esc(t)}</p>`; $("#error").hidden = false; }

cfg = await fetch("/data/cursa.json").then((r) => r.json()).catch(() => null);
punt = cfg?.punts.find((x) => x.id === acces?.punt);
if (!cfg) mostraError("No s'ha pogut carregar", "Cal connexió la primera vegada que s'obre. Torna-ho a provar.");
else if (!punt) mostraError("Falta l'enllaç del control", "Obre l'enllaç o el QR que t'ha passat l'organització per al teu punt.");
else {
  posaInscrits(cfg, llegeix(CORREDORS, null)?.llista);
  document.title = `${punt.nom} · Control`;
  $("#punt").textContent = punt.nom;
  $("#cos").hidden = false;
  $("#teclat").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) tecla(b.dataset.t ?? b.textContent); });
  $("#confirma").addEventListener("click", (e) => {
    const c = e.target.dataset.c;
    if (c === "si") { apunta(pendent.tipus, true); pinta(); }
    else if (c === "no") { tancaConfirma(); text = ""; pinta(); missatge("Cancel·lat"); }
  });
  $("#llista").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) afegeixACua({ op: b.dataset.op, id: b.dataset.id }); });
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (/^\d$/.test(e.key)) tecla(e.key);
    else if (e.key === "Backspace") tecla("esborra");
    else if (e.key === "Enter" && !e.target.closest("button")) tecla("apunta");
  });
  setInterval(() => { $("#rellotge").textContent = hora(ara()); }, 250);
  setInterval(envia, 15000);
  addEventListener("online", envia);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { envia(); desperta(); } });
  navigator.storage?.persist?.();
  desperta();
  pinta();
  envia();
}
addEventListener("hashchange", () => location.reload()); // un altre enllaç en la mateixa pestanya
registraSW();
