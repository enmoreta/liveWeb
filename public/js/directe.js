// Directe públic: buscar i seguir corredors, i la classificació provisional
import { cursaDe, durada, hora, horaCurta, nomDe, posaInscrits, coincideix } from "./logica.js";
import { classifica, previst, ritme } from "./classificacio.js";
import { $, esc, llegeix, desa, llegeixDirecte, parametres } from "./comu.js";

// A /demo/ les dades són inventades (demo.js) i no es demana res al servidor
const demo = "demo" in document.body.dataset;
let font = demo ? null : llegeixDirecte;
const SEGUITS = demo ? "live-seguits-demo" : "live-seguits";
const TAULA = "live-taula", NOTA = "≈ Estimació per al pròxim control, segons el temps que porta, la distància i el desnivell. Es torna a calcular cada cop que en passa un.";
let triat = null; // el punt del perfil que ensenya l'etiqueta, "dorsal:punt"
let perfils = {};
let cfg, dades = null, curses = [], rebut = 0, desfase = 0, errors = 0, temporitzador;
let cursa = null, punt = "general", tots = false, buscat = Number(parametres().dorsal) || null;
const ara = () => Date.now() + desfase;
const seguits = () => llegeix(SEGUITS, []).filter(Number.isInteger);
const km = (n) => String(n).replace(".", ",");

let carregant = false;
async function actualitza() {
  if (carregant || !font) return;
  carregant = true;
  clearTimeout(temporitzador);
  try {
    dades = await font();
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

// El perfil de la cursa amb els controls i, en verd (o grana, si s'ha retirat), el tros fet fins a l'últim control on se l'ha vist
function cami(punts, ultim, cursa, retirat, dorsal, triat, etiqueta) {
  const total = cursa.km, perfil = perfils[cursa.id], fins = punts[ultim].km;
  if (!perfil) return `<div class="cami ${retirat ? "plega" : ""}" aria-hidden="true"><span style="width:${(fins / total) * 100}%"></span>${punts.map((q) => `<i class="${q.t !== null ? "fet" : ""}" style="left:${(q.km / total) * 100}%"></i>`).join("")}</div>`;
  const alt = (k) => { const i = Math.max(1, perfil.findIndex((p) => p[0] >= k)), [a, b] = [perfil[i - 1], perfil[i]]; return a[1] + ((b[1] - a[1]) * (k - a[0])) / (b[0] - a[0]); };
  const cim = perfil.reduce((m, p) => (p[1] > m[1] ? p : m)), base = Math.min(...perfil.map((p) => p[1])) - 60;
  const x = (k) => (k / total) * 100, y = (e) => 100 - ((e - base) / (cim[1] - base)) * 100;
  const traç = (ps) => ps.map(([k, e], i) => `${i ? "L" : "M"}${x(k).toFixed(2)} ${y(e).toFixed(2)}`).join("");
  const fet = [...perfil.filter((p) => p[0] < fins), [fins, alt(fins)]];
  return `<div class="perfil ${retirat ? "plega" : ""}"><div class="dibuix"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path class="fons" d="${traç(perfil)}L100 100L0 100Z"/><path class="fons-fet" d="${traç(fet)}L${x(fins).toFixed(2)} 100L0 100Z"/><path class="ratlla" d="${traç(perfil)}"/><path class="ratlla-feta" d="${traç(fet)}"/></svg>
  <small class="cim" style="left:${x(cim[0])}%">${cim[1]} m</small>${punts.map((q, i) => `<button data-q="${dorsal}:${i}" aria-pressed="${i === triat}" aria-label="${esc(q.nom)}" style="left:${x(q.km)}%;top:${y(alt(q.km))}%"><i class="${q.t !== null ? "fet" : ""}"></i></button>`).join("")}${etiqueta}</div>
  <div class="noms" aria-hidden="true">${punts.map((q, i) => `<small class="${i === triat ? "triat " : ""}${q.km === total ? "final" : q.km === 0 ? "inici" : ""}" style="left:${x(q.km)}%">${esc(q.curt)}</small>`).join("")}</div></div>`;
}

function fitxa(dorsal) {
  const de = cursaDe(cfg, dorsal), c = curses.find((x) => x.cursa.id === de?.id), x = c?.corredors.find((y) => y.dorsal === dorsal);
  const segueix = seguits().includes(dorsal);
  const botons = (abans = "") => `<div class="accions">${abans}<button class="boto petit ${segueix ? "" : "fosc"}" data-segueix="${dorsal}" aria-pressed="${segueix}">${segueix ? `★ <span class="llarg">Deixa de seguir</span><span class="curt">Seguint</span>` : "☆ Segueix"}</button><button class="boto petit" data-comparteix="${dorsal}">Comparteix</button>${segueix ? "" : `<button class="boto petit" data-tanca aria-label="Tanca"><span class="llarg">Tanca</span><span class="curt">✕</span></button>`}</div>`;
  const cap = `<h2><span class="dors">${dorsal}</span><span class="qui">${esc(nomDe(cfg, dorsal))}${de ? `<small><i style="background:${de.color}"></i>${esc(de.nom)}</small>` : ""}</span></h2>`;
  if (!de) return `<article class="targeta fitxa">${cap}<p>Aquest dorsal no és de cap cursa amb seguiment. La Mini i la Marxa no en tenen.</p><div class="accions"><button class="boto petit" data-tanca>Tanca</button></div></article>`;
  const sol = (html) => `<article class="targeta fitxa">${cap}${html}${botons()}</article>`;
  if (ara() < c.inici) return sol(`<p>${x?.sortit ? "Ja ha passat pel control de sortida. " : ""}La cursa surt a les ${horaCurta(c.inici)}.</p>`);
  // El control de sortida se'n pot haver deixat algun: no es pot assegurar que no hagi sortit
  if (!x?.sortit) return sol(`<p class="gran">No consta a la sortida</p><p>No ha passat pel control de sortida. Segurament no ha pres la sortida.</p>`);
  const fi = x.ultim === c.ruta.length - 1, p = previst(c, x, perfils[de.id]);
  const punts = [{ nom: "Sortida", curt: "Sortida", km: 0, t: 0, pos: "" }, ...c.ruta.map((r, i) => ({ ...r, km: r.curses[de.id].km, t: x.temps[i], pos: x.posicions[i]}))];
  const on = punts[x.ultim + 1];
  // Sense el perfil no hi ha punts per tocar: es veu la taula
  const perfil = perfils[de.id], q = triat?.startsWith(`${dorsal}:`) ? Number(triat.split(":")[1]) : -1, taula = !perfil || llegeix(TAULA, false);
  return `<article class="targeta fitxa">${cap}
  <p class="gran">${x.retirat ? `<span class="retirada">Retirada</span> ${esc(on.nom)}` : fi ? `Ha arribat! ${durada(on.t)}` : x.ultim < 0 ? "En cursa" : `${esc(on.nom)} · ${durada(on.t)}`}</p>
  <p>${x.retirat ? "Ha deixat la cursa." : x.ultim < 0 ? "Ha sortit i encara no consta al primer control." : `Posició provisional: <b>${x.posicio}</b>`}</p>
  ${cami(punts, x.ultim + 1, c.cursa, x.retirat, dorsal, q, q < 0 ? "" : etiqueta(c, x, punts, q, p))}
  ${taula ? `<table><thead><tr><th>Control</th><th>Hora</th><th>Temps</th><th>Pos.</th></tr></thead><tbody>${punts.map((q, i) => `<tr class="${q.t === null ? "pendent" : ""}"><td><span class="llarg">${esc(q.nom)}</span><span class="curt">${esc(q.curt)}</span> <small>km ${km(q.km)}</small></td>${q.t === null ? (p && i === x.ultim + 2 ? `<td>≈ ${hora(p.hora)}</td><td>≈ ${durada(p.temps)}</td><td></td>` : `<td colspan="3">${i <= x.ultim ? "sense registre" : ""}</td>`) : `<td>${hora(c.inici + q.t)}</td><td>${durada(q.t)}</td><td>${q.pos}</td>`}</tr>`).join("")}</tbody></table>${p ? `<p class="nota">${NOTA}</p>` : ""}` : ""}
  ${botons(perfil ? `<button class="boto petit temps" data-taula aria-expanded="${taula}">${taula ? `<span class="llarg">Amaga els temps</span><span class="curt">Amaga</span>` : `<span class="llarg">Mostra tots els temps</span><span class="curt">Temps</span>`}</button>` : "")}</article>`;
}

// L'etiqueta del punt triat al perfil, amb el mínim perquè es vegin diversos corredors alhora. Al pròxim control, l'estimació
function etiqueta(c, x, punts, i, p) {
  const q = punts[i], previsio = p && i === x.ultim + 2, files = (l) => `<dl>${l.map(([nom, valor]) => `<dt>${nom}</dt><dd>${valor}</dd>`).join("")}</dl>`;
  const dins = i === 0 ? files([["Hora", hora(c.inici)]])
    : q.t !== null ? files([["Temps", durada(q.t)], ["Ritme", `${ritme(q.t, q.km)} <small>min/km</small>`], ["Posició", q.pos]])
    : previsio ? files([["Temps", `≈ ${durada(p.temps)}`], ["Hora", `≈ ${hora(p.hora)}`]])
    : `<p>${i <= x.ultim ? "Sense registre" : x.retirat ? "No hi ha passat" : "Encara no hi ha passat"}</p>`;
  return `<div class="etiqueta ${i === 0 ? "inici" : previsio ? "previsio" : ""}" style="--x:${(q.km / c.cursa.km) * 100}%" aria-live="polite">${dins}</div>`;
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
  pintaFitxes(fitxes.map(fitxa).join(""));
  $("#curses").innerHTML = cfg.curses.map((c) => `<button data-cursa="${c.id}" aria-current="${c.id === cursa}">${esc(c.nom)} <small>${km(c.km)} km</small></button>`).join("");
  $("#classificacio").innerHTML = classificacio();
}

// Només si ha canviat, i sense perdre el focus del teclat
let fitxesPintades = null;
function pintaFitxes(html) {
  if (html === fitxesPintades) return;
  const q = document.activeElement?.dataset.q;
  $("#fitxes").innerHTML = fitxesPintades = html;
  $("#fitxes").classList.toggle("diverses", $("#fitxes").childElementCount > 1);
  if (q) $(`[data-q="${q}"]`)?.focus({ preventScroll: true });
}
function tria(clau) { if (clau !== triat) { triat = clau; pinta(); } }
// Sense repintar la fitxa: si es fes en prémer un botó, el botó canviaria sota el dit i el toc es perdria
function amagaEtiqueta() {
  if (!triat) return;
  triat = null; fitxesPintades = null;
  $(".etiqueta")?.remove(); $(".perfil .triat")?.classList.remove("triat"); $("[data-q][aria-pressed=true]")?.setAttribute("aria-pressed", "false");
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
  else if (d.q) tria(d.q);
  else if ("taula" in d) { desa(TAULA, !llegeix(TAULA, false)); pinta(); }
  else if ("tots" in d) { tots = !tots; pinta(); }
  else if ("tanca" in d) { buscat = null; history.replaceState(null, "", location.pathname); pinta(); }
  else if (d.segueix) { const n = Number(d.segueix), l = seguits(); desa(SEGUITS, l.includes(n) ? l.filter((x) => x !== n) : [...l, n]); if (buscat === n) buscat = null; pinta(); }
  else if (d.comparteix) {
    const url = `${location.origin}${location.pathname}#dorsal=${d.comparteix}`;
    if (navigator.share) navigator.share({ title: `${nomDe(cfg, d.comparteix) || `Dorsal ${d.comparteix}`} · Trail Balcó de l'Empordà`, url }).catch(() => {});
    else try { await navigator.clipboard.writeText(url); b.textContent = "Enllaç copiat"; } catch { b.textContent = "No s'ha pogut copiar"; }
  }
});
// L'etiqueta només es veu al punt: amb el ratolí, mentre hi és a sobre; amb el dit, fins que es toca un altre lloc.
// No pot ser pointerover: salta sol en repintar la fitxa sota un ratolí aturat
document.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const q = e.target.closest?.("[data-q]"); if (q) tria(q.dataset.q); else amagaEtiqueta(); });
document.addEventListener("pointerdown", (e) => { if (!e.target.closest("[data-q]")) amagaEtiqueta(); });
document.documentElement.addEventListener("mouseleave", amagaEtiqueta);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") amagaEtiqueta(); });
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
  if (demo) font = await (await import("./demo.js")).prepara(cfg, () => actualitza());
  actualitza(); setInterval(pintaEstat, 15000);
}
catch { errors = 1; pintaEstat(); }
