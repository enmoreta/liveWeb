// Directe públic: buscar i seguir corredors, i la classificació provisional
import { cursaDe, durada, hora, horaCurta, nomDe, posaInscrits, coincideix } from "./logica.js";
import { classifica, previst } from "./classificacio.js";
import { $, esc, llegeix, desa, llegeixDirecte, parametres } from "./comu.js";

const SEGUITS = "live-seguits";
let cfg, dades = null, curses = [], rebut = 0, desfase = 0, errors = 0, temporitzador;
let cursa = null, punt = "general", tots = false, buscat = Number(parametres().dorsal) || null;
const ara = () => Date.now() + desfase;
const seguits = () => llegeix(SEGUITS, []).filter(Number.isInteger);
const km = (n) => String(n).replace(".", ",");

let carregant = false;
async function actualitza() {
  if (carregant) return;
  carregant = true;
  clearTimeout(temporitzador);
  try {
    dades = await llegeixDirecte();
    // Les dades poden tenir fins a mig minut: el rellotge de l'aparell només es corregeix si va molt desviat (o a la simulació)
    const d = dades.ara - Date.now();
    desfase = Math.abs(d) > 180000 ? d : 0;
    rebut = Date.now(); errors = 0;
    if (dades.obert) posaInscrits(cfg, Object.entries({ ...dades.curses, ...dades.noms }).map(([d]) => ({ dorsal: Number(d), cursa: dades.curses?.[d], nom: dades.noms?.[d] })));
    if (dades.obert) curses = classifica(cfg, dades);
    pinta();
  } catch { errors++; pintaEstat(); }
  carregant = false;
  clearTimeout(temporitzador);
  // Cada minut, no tots alhora; si falla, cada cop més espaiat
  if (!document.hidden) temporitzador = setTimeout(actualitza, Math.min(300000, 50000 * 2 ** errors) + Math.random() * 20000);
}

function pintaEstat() {
  const e = $("#estat"), min = Math.floor((Date.now() - rebut) / 60000);
  e.textContent = !rebut ? (errors ? "Sense connexió" : "Carregant…") : !dades.obert ? "" : min < 3 ? hora(dades.ara) : `Dades de fa ${min} min`;
  e.title = dades?.obert ? "Hora de les últimes dades" : "";
  e.className = `estat ${!rebut ? (errors ? "mal" : "") : !dades.obert ? "" : min < 3 ? "be" : "avis"}`;
}

function fitxa(dorsal) {
  const de = cursaDe(cfg, dorsal), c = curses.find((x) => x.cursa.id === de?.id), x = c?.corredors.find((y) => y.dorsal === dorsal);
  const segueix = seguits().includes(dorsal);
  const botons = `<div class="accions"><button class="boto petit ${segueix ? "" : "fosc"}" data-segueix="${dorsal}" aria-pressed="${segueix}">${segueix ? "★ Deixa de seguir" : "☆ Segueix"}</button><button class="boto petit" data-comparteix="${dorsal}">Comparteix</button>${segueix ? "" : `<button class="boto petit" data-tanca>Tanca</button>`}</div>`;
  const cap = `<h2><span class="dors">${dorsal}</span><span class="qui">${esc(nomDe(cfg, dorsal))}${de ? `<small><i style="background:${de.color}"></i>${esc(de.nom)}</small>` : ""}</span></h2>`;
  if (!de) return `<article class="targeta fitxa">${cap}<p>Aquest dorsal no és de cap cursa amb seguiment. La Mini i la Marxa no en tenen.</p><div class="accions"><button class="boto petit" data-tanca>Tanca</button></div></article>`;
  if (!x || x.ultim < 0) return `<article class="targeta fitxa">${cap}<p>${ara() < c.inici ? `La cursa surt a les ${horaCurta(c.inici)}.` : "Encara sense cap pas registrat."}</p>${botons}</article>`;
  const fi = x.ultim === c.ruta.length - 1, p = previst(c, x, ara()), total = c.cursa.km;
  const punts = c.ruta.map((r, i) => ({ ...r, km: r.curses[de.id].km, t: x.temps[i], pos: x.posicions[i] }));
  return `<article class="targeta fitxa">${cap}
  <p class="gran">${fi ? `Ha arribat! ${durada(x.temps.at(-1))}` : `${esc(punts[x.ultim].nom)} · ${durada(x.temps[x.ultim])}`}</p>
  <p>Posició provisional: <b>${x.posicio}</b>${p ? ` · ${p.punt.tipus === "arribada" ? "arribada prevista" : `previst a ${esc(p.punt.nom)}`} cap a les <b>${horaCurta(p.hora)}</b>` : ""}</p>
  <div class="cami" aria-hidden="true"><span style="width:${(punts[x.ultim].km / total) * 100}%"></span>${punts.map((q) => `<i class="${q.t !== null ? "fet" : ""}" style="left:${(q.km / total) * 100}%"></i>`).join("")}</div>
  <table><thead><tr><th>Control</th><th>Hora</th><th>Temps</th><th>Pos.</th></tr></thead><tbody>${punts.map((q, i) => `<tr class="${q.t === null ? "pendent" : ""}"><td>${esc(q.nom)} <small>km ${km(q.km)}</small></td>${q.t === null ? `<td colspan="3">${i < x.ultim ? "sense registre" : ""}</td>` : `<td>${hora(c.inici + q.t)}</td><td>${durada(q.t)}</td><td>${q.pos}</td>`}</tr>`).join("")}</tbody></table>${botons}</article>`;
}

function classificacio() {
  const c = curses.find((x) => x.cursa.id === cursa), i = c.ruta.findIndex((p) => p.id === punt);
  const general = i < 0;
  const llista = general ? c.corredors.filter((x) => x.ultim >= 0) : c.corredors.filter((x) => x.temps[i] !== null).sort((a, b) => a.posicions[i] - b.posicions[i]);
  const filtres = `<div class="filtres" role="group" aria-label="Control"><button class="boto petit ${general ? "fosc" : ""}" data-punt="general">General</button>${c.ruta.map((p, k) => `<button class="boto petit ${k === i ? "fosc" : ""}" data-punt="${p.id}">${esc(p.curt)} <small>${c.corredors.filter((x) => x.temps[k] !== null).length}</small></button>`).join("")}</div>`;
  if (!llista.length) return `${filtres}<p class="targeta">${ara() < c.inici ? `La ${esc(c.cursa.nom)} surt a les ${horaCurta(c.inici)}.`.replace("La Exprés", "L'Exprés") : "Encara no hi ha cap pas registrat."}</p>`;
  const s = new Set(seguits());
  return `${filtres}<div class="taula"><table><thead><tr><th>Pos.</th><th>${ambNoms() ? "Corredor" : "Dorsal"}</th>${general ? "<th>Últim control</th>" : ""}<th>Temps</th></tr></thead><tbody>${(tots ? llista : llista.slice(0, 30)).map((x) => {
    const k = general ? x.ultim : i;
    return `<tr data-obre="${x.dorsal}" tabindex="0" class="${s.has(x.dorsal) ? "seguit" : ""}"><td>${general ? x.posicio : x.posicions[i]}</td><td class="corredor"><b>${x.dorsal}</b>${s.has(x.dorsal) ? " ★" : ""}${nomDe(cfg, x.dorsal) ? ` <span>${esc(nomDe(cfg, x.dorsal))}</span>` : ""}</td>${general ? `<td>${esc(c.ruta[k].curt)}</td>` : ""}<td>${durada(x.temps[k])}</td></tr>`;
  }).join("")}</tbody></table></div>${llista.length > 30 ? `<button class="boto petit mes" data-tots>${tots ? "Mostra'n menys" : `Mostra'ls tots (${llista.length})`}</button>` : ""}`;
}

function pinta() {
  pintaEstat();
  if (!dades) return;
  $("#dorsal").placeholder = ambNoms() ? "Nom, cognoms o dorsal" : "Dorsal";
  $("#tancat").hidden = dades.obert; $("#cos").hidden = !dades.obert;
  if (!dades.obert) {
    const dia = new Date(`${cfg.dia}T12:00:00`).toLocaleDateString("ca", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    $("#tancat").innerHTML = `<img src="/img/logo-cursa.svg" alt="" width="120" height="120"><h1>Trail Balcó de l'Empordà</h1><p>Aquí podràs seguir en directe la Trail i l'Exprés el dia de la cursa, <b>${dia}</b>.</p><p><a class="boto fosc" href="https://trail.balcoemporda.cat/">Web de la cursa</a></p>`;
    return;
  }
  cursa ??= cursaDe(cfg, buscat)?.id ?? cfg.curses[0].id;
  const fitxes = [...new Set([...(buscat ? [buscat] : []), ...seguits()])];
  $("#fitxes").innerHTML = fitxes.map(fitxa).join("");
  $("#curses").innerHTML = cfg.curses.map((c) => `<button data-cursa="${c.id}" aria-current="${c.id === cursa}">${esc(c.nom)} <small>${km(c.km)} km</small></button>`).join("");
  $("#classificacio").innerHTML = classificacio();
}

const ambNoms = () => Object.keys(dades?.noms ?? {}).length > 0;
const troba = (t) => Object.values(cfg.inscrits ?? {}).filter((c) => c.nom && coincideix(c.nom, t)).sort((a, b) => a.nom.localeCompare(b.nom, "ca"));
function resultats() {
  const t = $("#dorsal").value.trim();
  if (t.length < 2 || /^\d+$/.test(t)) { $("#resultats").innerHTML = ""; return; }
  const l = troba(t);
  $("#resultats").innerHTML = !ambNoms() ? `<p>Ara mateix només es pot buscar per dorsal.</p>` : !l.length ? `<p>No hi ha cap corredor amb aquest nom. Prova-ho amb el dorsal: potser no vol sortir amb el nom.</p>`
    : `<ul>${l.slice(0, 8).map((c) => `<li><button data-obre="${c.dorsal}"><b>${c.dorsal}</b> ${esc(c.nom)} <small>${esc(cursaDe(cfg, c.dorsal)?.nom ?? "")}</small></button></li>`).join("")}</ul>${l.length > 8 ? `<p>N'hi ha ${l.length - 8} més: escriu també el cognom.</p>` : ""}`;
}

function obre(d) { $("#dorsal").value = ""; $("#resultats").innerHTML = ""; buscat = d; const de = cursaDe(cfg, d); if (de && de.id !== cursa) { cursa = de.id; punt = "general"; } pinta(); $("#cercador").scrollIntoView({ behavior: "smooth" }); }

document.addEventListener("click", async (e) => {
  const b = e.target.closest("button, tr[data-obre]"); if (!b) return;
  const d = b.dataset;
  if (d.obre) obre(Number(d.obre));
  else if (d.cursa) { cursa = d.cursa; punt = "general"; tots = false; pinta(); }
  else if (d.punt) { punt = d.punt; tots = false; pinta(); }
  else if ("tots" in d) { tots = !tots; pinta(); }
  else if ("tanca" in d) { buscat = null; history.replaceState(null, "", location.pathname); pinta(); }
  else if (d.segueix) { const n = Number(d.segueix), l = seguits(); desa(SEGUITS, l.includes(n) ? l.filter((x) => x !== n) : [...l, n]); if (buscat === n) buscat = null; pinta(); }
  else if (d.comparteix) {
    const url = `${location.origin}/#dorsal=${d.comparteix}`;
    if (navigator.share) navigator.share({ title: `${nomDe(cfg, d.comparteix) || `Dorsal ${d.comparteix}`} · Trail Balcó de l'Empordà`, url }).catch(() => {});
    else try { await navigator.clipboard.writeText(url); b.textContent = "Enllaç copiat"; } catch { b.textContent = "No s'ha pogut copiar"; }
  }
});
// El servidor refà les dades cada mig minut com a molt: prémer-lo més sovint no serviria de res
$("#actualitza").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  if (b.disabled || !cfg) return;
  b.disabled = true; b.classList.add("gira");
  await Promise.all([actualitza(), new Promise((r) => setTimeout(r, 600))]);
  b.classList.remove("gira");
  setTimeout(() => (b.disabled = false), 5000);
});
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("tr[data-obre]")) obre(Number(e.target.dataset.obre)); });
$("#cercador").addEventListener("submit", (e) => { e.preventDefault();
  const t = $("#dorsal").value.trim(), l = troba(t), n = /^\d{1,4}$/.test(t) ? Number(t) : l.length === 1 ? l[0].dorsal : 0;
  if (n) { obre(n); $("#dorsal").blur(); } else resultats();
});
$("#dorsal").addEventListener("input", () => { if (dades?.obert) resultats(); });
addEventListener("hashchange", () => { const n = Number(parametres().dorsal); if (n && dades?.obert) obre(n); });
document.addEventListener("visibilitychange", () => { if (document.hidden) clearTimeout(temporitzador); else if (cfg && Date.now() - rebut > 45000) actualitza(); else if (cfg) temporitzador = setTimeout(actualitza, 30000); });

pintaEstat();
try { cfg = await fetch("/data/cursa.json").then((r) => r.json()); actualitza(); setInterval(pintaEstat, 15000); }
catch { errors = 1; pintaEstat(); }
