// Directe públic: buscar i seguir corredors, i la classificació provisional
import { cursaDe, durada, hora, horaCurta, nomDe, posaInscrits, coincideix } from "./logica.js";
import { classifica, estima, previst } from "./classificacio.js";
import { $, esc, llegeix, desa, llegeixDirecte, parametres } from "./comu.js";

const SEGUITS = "live-seguits";
let perfils = {};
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

// El perfil de la cursa amb els controls i, en verd, el tros fet fins a l'últim control on se l'ha vist
function cami(punts, ultim, cursa) {
  const total = cursa.km, perfil = perfils[cursa.id], fins = punts[ultim].km;
  if (!perfil) return `<div class="cami" aria-hidden="true"><span style="width:${(fins / total) * 100}%"></span>${punts.map((q) => `<i class="${q.t !== null ? "fet" : ""}" style="left:${(q.km / total) * 100}%"></i>`).join("")}</div>`;
  const alt = (k) => { const i = Math.max(1, perfil.findIndex((p) => p[0] >= k)), [a, b] = [perfil[i - 1], perfil[i]]; return a[1] + ((b[1] - a[1]) * (k - a[0])) / (b[0] - a[0]); };
  const cim = perfil.reduce((m, p) => (p[1] > m[1] ? p : m)), base = Math.min(...perfil.map((p) => p[1])) - 60;
  const x = (k) => (k / total) * 100, y = (e) => 100 - ((e - base) / (cim[1] - base)) * 100;
  const traç = (ps) => ps.map(([k, e], i) => `${i ? "L" : "M"}${x(k).toFixed(2)} ${y(e).toFixed(2)}`).join("");
  const fet = [...perfil.filter((p) => p[0] < fins), [fins, alt(fins)]];
  return `<div class="perfil" aria-hidden="true"><div class="dibuix"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="fons" d="${traç(perfil)}L100 100L0 100Z"/><path class="fons-fet" d="${traç(fet)}L${x(fins).toFixed(2)} 100L0 100Z"/><path class="ratlla" d="${traç(perfil)}"/><path class="ratlla-feta" d="${traç(fet)}"/></svg>
  <small class="cim" style="left:${x(cim[0])}%">${cim[1]} m</small>${punts.map((q) => `<i class="${q.t !== null ? "fet" : ""}" style="left:${x(q.km)}%;top:${y(alt(q.km))}%"></i>`).join("")}</div>
  <div class="noms">${punts.map((q) => `<small class="${q.km === total ? "final" : q.km === 0 ? "inici" : ""}" style="left:${x(q.km)}%">${esc(q.curt)}</small>`).join("")}</div></div>`;
}

const aprox = (ms) => { const m = Math.round(ms / 60000); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };

function fitxa(dorsal) {
  const de = cursaDe(cfg, dorsal), c = curses.find((x) => x.cursa.id === de?.id), x = c?.corredors.find((y) => y.dorsal === dorsal);
  const segueix = seguits().includes(dorsal);
  const botons = `<div class="accions"><button class="boto petit ${segueix ? "" : "fosc"}" data-segueix="${dorsal}" aria-pressed="${segueix}">${segueix ? "★ Deixa de seguir" : "☆ Segueix"}</button><button class="boto petit" data-comparteix="${dorsal}">Comparteix</button>${segueix ? "" : `<button class="boto petit" data-tanca>Tanca</button>`}</div>`;
  const cap = `<h2><span class="dors">${dorsal}</span><span class="qui">${esc(nomDe(cfg, dorsal))}${de ? `<small><i style="background:${de.color}"></i>${esc(de.nom)}</small>` : ""}</span></h2>`;
  if (!de) return `<article class="targeta fitxa">${cap}<p>Aquest dorsal no és de cap cursa amb seguiment. La Mini i la Marxa no en tenen.</p><div class="accions"><button class="boto petit" data-tanca>Tanca</button></div></article>`;
  const sol = (html) => `<article class="targeta fitxa">${cap}${html}${botons}</article>`;
  if (ara() < c.inici) return sol(`<p>${x?.sortit ? "Ja ha passat pel control de sortida. " : ""}La cursa surt a les ${horaCurta(c.inici)}.</p>`);
  // El control de sortida se'n pot haver deixat algun: no es pot assegurar que no hagi sortit
  if (!x?.sortit) return sol(`<p class="gran">No consta a la sortida</p><p>No ha passat pel control de sortida. Segurament no ha pres la sortida.</p>`);
  const fi = x.ultim === c.ruta.length - 1, p = previst(c, x, ara(), perfils[de.id]), estimats = estima(c, x, perfils[de.id]);
  const punts = [{ nom: "Sortida", curt: "Sortida", km: 0, t: 0, pos: "" }, ...c.ruta.map((r, i) => ({ ...r, km: r.curses[de.id].km, t: x.temps[i], pos: x.posicions[i], est: estimats[i] !== null && (x.temps[i] !== null || c.inici + estimats[i] > ara()) ? estimats[i] : null }))];
  const on = punts[x.ultim + 1];
  return `<article class="targeta fitxa">${cap}
  <p class="gran">${x.retirat ? `<span class="retirada">Retirada</span> ${esc(on.nom)}` : fi ? `Ha arribat! ${durada(on.t)}` : x.ultim < 0 ? "En cursa" : `${esc(on.nom)} · ${durada(on.t)}`}</p>
  <p>${x.retirat ? "Ha deixat la cursa." : x.ultim < 0 ? "Ha sortit i encara no consta al primer control." : `Posició provisional: <b>${x.posicio}</b>`}${p ? ` · ${p.punt.tipus === "arribada" ? "arribada prevista" : `previst a ${esc(p.punt.nom)}`} cap a les <b>${horaCurta(p.hora)}</b>` : ""}</p>
  ${cami(punts, x.ultim + 1, c.cursa)}
  <table><thead><tr><th>Control</th><th>Hora</th><th>Temps</th><th>Estimat</th><th>Pos.</th></tr></thead><tbody>${punts.map((q, i) => `<tr class="${q.t === null ? "pendent" : ""}"><td><span class="llarg">${esc(q.nom)}</span><span class="curt">${esc(q.curt)}</span> <small>km ${km(q.km)}</small></td>${q.t === null ? (i <= x.ultim ? `<td colspan="4">sense registre</td>` : `<td>${q.est ? `≈ ${horaCurta(c.inici + q.est)}` : ""}</td><td></td><td>${q.est ? `≈ ${aprox(q.est)}` : ""}</td><td></td>`) : `<td>${hora(c.inici + q.t)}</td><td>${durada(q.t)}</td><td class="estimat">${q.est ? `≈ ${aprox(q.est)}` : ""}</td><td>${q.pos}</td>`}</tr>`).join("")}</tbody></table>${estimats.some((e) => e !== null) ? `<p class="nota">Estimat a partir del temps que porta, la distància i el desnivell. Quan ja hi han passat tres corredors, segons el que han trigat ells en aquell tram. És orientatiu.</p>` : ""}${botons}</article>`;
}

function classificacio() {
  const c = curses.find((x) => x.cursa.id === cursa), i = c.ruta.findIndex((p) => p.id === punt);
  const general = i < 0;
  const llista = general ? (ara() < c.inici ? [] : c.corredors.filter((x) => x.sortit)) : c.corredors.filter((x) => x.temps[i] !== null).sort((a, b) => a.posicions[i] - b.posicions[i]);
  const filtres = `<div class="filtres" role="group" aria-label="Control"><button class="boto petit ${general ? "fosc" : ""}" data-punt="general">General</button>${c.ruta.map((p, k) => `<button class="boto petit ${k === i ? "fosc" : ""}" data-punt="${p.id}">${esc(p.curt)} <small>${c.corredors.filter((x) => x.temps[k] !== null).length}</small></button>`).join("")}</div>`;
  if (!llista.length) return `${filtres}<p class="targeta">${ara() < c.inici ? `La ${esc(c.cursa.nom)} surt a les ${horaCurta(c.inici)}.`.replace("La Exprés", "L'Exprés") : "Encara no hi ha cap pas registrat."}</p>`;
  const s = new Set(seguits());
  return `${filtres}<div class="taula"><table><thead><tr><th>Pos.</th><th>${ambNoms() ? "Corredor" : "Dorsal"}</th>${general ? "<th>Últim control</th>" : ""}<th>Temps</th></tr></thead><tbody>${(tots ? llista : llista.slice(0, 30)).map((x) => {
    const k = general ? x.ultim : i;
    return `<tr data-obre="${x.dorsal}" tabindex="0" class="${s.has(x.dorsal) ? "seguit" : ""}"><td>${general ? x.posicio ?? "–" : x.posicions[i]}</td><td class="corredor"><b>${x.dorsal}</b>${s.has(x.dorsal) ? " ★" : ""}${nomDe(cfg, x.dorsal) ? ` <span>${esc(nomDe(cfg, x.dorsal))}</span>` : ""}</td>${general ? `<td>${esc(c.ruta[k]?.curt ?? "Sortida")}${x.retirat ? ` <span class="retirada">Retirada</span>` : ""}</td>` : ""}<td>${k < 0 || (general && x.retirat) ? "" : durada(x.temps[k])}</td></tr>`;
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
try {
  // Sense el perfil, la fitxa ensenya una barra
  [cfg, perfils] = await Promise.all([fetch("/data/cursa.json").then((r) => r.json()), fetch("/data/perfils.json").then((r) => r.json()).catch(() => ({}))]);
  actualitza(); setInterval(pintaEstat, 15000); }
catch { errors = 1; pintaEstat(); }
