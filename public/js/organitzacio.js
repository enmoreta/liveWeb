// Pantalla de l'organització: qui ha passat, qui falta i correccions
import { corredors, resum, csv, cursaDe, hora, horaCurta, horaDelDia, durada, nomDe, posaInscrits, coincideix } from "./logica.js";
import { $, esc, nouId, llegeix, desa, crida, parametres, registraSW } from "./comu.js";
import { enllacControl, fullsQr, graelles } from "./fulls.js";

const CLAU = "live-organitzacio", SORTIDES = "live-sortides-pendents";
if (parametres().codi) desa(CLAU, parametres().codi);
let versioCorredors = null;
let codi = llegeix(CLAU, null), cfg, dades = null, desfase = 0, rebut = 0, pestanya = "resum", cerca = "", filtre = "tots", desplegat = null;
const ara = () => Date.now() + desfase;
const compleix = (d) => !cerca || (/^\d+$/.test(cerca) ? String(d).startsWith(cerca) : coincideix(nomDe(cfg, d), cerca));
const inscritsA = (id) => Object.values(cfg.inscrits ?? {}).filter((c) => cursaDe(cfg, c.dorsal)?.id === id).length;
const nomPunt = (id) => cfg.punts.find((p) => p.id === id)?.nom ?? id;
const quinDia = (iso) => new Date(iso).toLocaleDateString("ca", { day: "numeric", month: "long", timeZone: "Europe/Madrid" });
const nomCursa = (id) => cfg.curses.find((c) => c.id === id)?.nom ?? "Sense cursa";

// Les hores de sortida es guarden aquí fins que el servidor les confirma: a la línia de sortida pot no haver-hi cobertura.
// { cursa: hora }: si es canvia abans d'enviar-la, val l'última.
const pendents = () => llegeix(SORTIDES, {});
const haSortit = (c) => !!dades.sortides[c.id] && Date.parse(dades.sortides[c.id]) !== Date.parse(c.sortida);
const diaDe = (iso) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
// El dia de les hores escrites a mà: el de la cursa o, en una prova, el dia en què s'ha donat la sortida
const diaActual = () => { const c = cfg.curses.find(haSortit); return c ? diaDe(dades.sortides[c.id]) : cfg.dia; };

function rep(r) {
  if (r.corredors) { versioCorredors = r.corredors.versio; posaInscrits(cfg, r.corredors.llista); }
  dades = { ...r, sortides: { ...r.sortides, ...pendents() } }; desfase = r.desfase; rebut = Date.now();
  $("#entrada").hidden = true; $("#cos").hidden = false;
  pinta();
}
let enviant = false;
async function enviaSortides() {
  if (enviant || !codi) return;
  enviant = true;
  try {
    while (Object.keys(pendents()).length) {
      const p = pendents();
      const r = await crida("organitzacio", { codi, versioCorredors, ops: Object.entries(p).map(([cursa, quan]) => ({ opId: nouId(), op: "sortida", cursa, hora: quan })) });
      desa(SORTIDES, Object.fromEntries(Object.entries(pendents()).filter(([c, q]) => q !== p[c])));
      rep(r);
    }
  } catch { pintaEstat(); /* es torna a provar sol */ } finally { enviant = false; }
}
function marcaSortides(noves) {
  desa(SORTIDES, { ...pendents(), ...noves });
  dades.sortides = { ...dades.sortides, ...noves };
  document.activeElement?.blur();
  pinta();
  return enviaSortides();
}

async function actualitza(ops = []) {
  try {
    const r = await crida("organitzacio", { codi, versioCorredors, ops: ops.map((o) => ({ opId: nouId(), ...o })) });
    rep(r);
    return r.errors[0]?.error ?? null;
  } catch (e) {
    if (e.status === 401) { const havia = codi; codi = null; dades = null; localStorage.removeItem(CLAU); $("#cos").hidden = true; $("#entrada").hidden = false; $("#entrada p").textContent = havia ? "Aquest codi no és correcte" : ""; }
    pintaEstat();
    return e.message === "Failed to fetch" || e.name === "TimeoutError" ? "Sense connexió: no s'ha desat" : e.message;
  }
}
function pintaEstat() {
  const e = $("#estat"), s = Math.round((Date.now() - rebut) / 1000);
  e.textContent = !rebut ? "" : s < 60 ? "Al dia" : `Sense dades noves des de fa ${s < 90 ? `${s} s` : `${Math.round(s / 60)} min`}`;
  e.className = `estat ${!rebut ? "" : s < 60 ? "be" : "mal"}`;
}

const etiquetes = (ds) => ds.map((d) => `<button class="num" data-corredor="${d}" title="${esc(nomDe(cfg, d))}">${d}</button>`).join("");
const tall = (p) => (!p.tall ? "" : `<small class="tall ${p.falten.length && p.estatTall !== "lluny" ? p.estatTall : ""}">Tall ${horaCurta(p.tall)}</small>`);

function vistaResum(cs) {
  const alerta = cs.filter((c) => c.alertes.length);
  return resum(cfg, cs, ara(), dades.sortides).map((c) => `<section class="targeta"><h2><i style="background:${c.color}"></i>${esc(c.nom)}<small>Sortida ${horaCurta(c.inici)}</small></h2>
    <dl class="xifres">${inscritsA(c.id) ? `<div><dt>Inscrits</dt><dd>${inscritsA(c.id)}</dd></div>` : ""}<div><dt>Han sortit</dt><dd>${c.sortits}</dd></div><div><dt>En cursa</dt><dd>${c.enCursa.length}</dd></div><div><dt>Arribats</dt><dd>${c.arribats}</dd></div><div><dt>Retirats</dt><dd>${c.retirats}</dd></div></dl>
    <div class="punts">${c.punts.map((p) => {
      const clau = `${c.id}/${p.id}`, obert = desplegat === clau;
      return `<article class="${p.falten.length && p.estatTall === "passat" ? "alarma" : ""}"><h3>${esc(p.nom)}</h3><p>km ${String(p.km).replace(".", ",")} ${tall(p)}</p><p class="gran">${p.passats}<small> han passat</small></p>${p.tipus === "acces" ? "" : p.falten.length ? `<button class="boto petit" data-desplega="${clau}" aria-expanded="${obert}">En falten ${p.falten.length} ${obert ? "▴" : "▾"}</button>${obert ? `<div class="nums">${etiquetes(p.falten)}</div>` : ""}` : `<p class="tots">${p.passats ? "No hi falta ningú" : ""}</p>`}${p.senseApuntar.length ? `<p class="ret-no">${p.senseApuntar.length} sense apuntar, vist${p.senseApuntar.length > 1 ? "os" : ""} més endavant: ${etiquetes(p.senseApuntar)}</p>` : ""}${p.retirats.length ? `<p class="ret">Retirats aquí: ${etiquetes(p.retirats)}</p>` : ""}${p.retiratsAbans ? `<p class="ret-no">${p.retiratsAbans} retirat${p.retiratsAbans > 1 ? "s" : ""} abans</p>` : ""}</article>`;
    }).join("")}</div></section>`).join("") + `<section class="targeta"><h2>Per revisar<small>${alerta.length}</small></h2>${alerta.length ? `<ul class="alertes">${alerta.map((x) => `<li><button class="num" data-corredor="${x.dorsal}">${x.dorsal}</button><span>${nomDe(cfg, x.dorsal) ? `<b>${esc(nomDe(cfg, x.dorsal))}</b> · ` : ""}${esc(nomCursa(x.cursa))}: ${esc(x.alertes.join(" · "))}</span></li>`).join("")}</ul>` : "<p>Res per revisar.</p>"}</section>`;
}

function vistaCorredors(cs) {
  const est = (x) => (x.acabat ? "arribats" : x.retirat ? "retirats" : "en-cursa");
  const l = cs.filter((x) => compleix(x.dorsal) && (filtre === "tots" || filtre === est(x) || filtre === x.cursa));
  const f = [["tots", "Tots"], ...cfg.curses.map((c) => [c.id, c.nom]), ["en-cursa", "En cursa"], ["arribats", "Arribats"], ["retirats", "Retirats"]];
  return `<div class="eines"><input id="cerca" autocomplete="off" placeholder="Dorsal o nom" value="${esc(cerca)}" aria-label="Busca per dorsal o nom"><div class="filtres">${f.map(([k, t]) => `<button class="boto petit ${filtre === k ? "fosc" : ""}" data-filtre="${k}">${t}</button>`).join("")}</div><button class="boto petit" data-excel>Baixa l'Excel (CSV)</button></div>
  <div class="taula"><table><thead><tr><th>Dorsal</th><th>Nom</th><th>Cursa</th>${cfg.punts.map((p) => `<th>${esc(p.curt)}</th>`).join("")}<th>Estat</th></tr></thead><tbody>${l.map((x) => {
    const c = cfg.curses.find((y) => y.id === x.cursa);
    return `<tr data-corredor="${x.dorsal}" tabindex="0"><td><b>${x.dorsal}</b></td><td>${esc(nomDe(cfg, x.dorsal))}</td><td>${esc(nomCursa(x.cursa))}</td>${cfg.punts.map((p) => `<td>${x.aPunt[p.id] ? `<span class="${x.aPunt[p.id].tipus === "retirat" ? "ret" : ""}">${horaCurta(x.aPunt[p.id].hora)}</span>` : c && !p.curses[c.id] ? "·" : ""}</td>`).join("")}<td>${x.acabat ? "Arribat" : x.retirat ? "Retirat" : "En cursa"}${x.alertes.length ? ' <span title="Per revisar">⚠️</span>' : ""}</td></tr>`;
  }).join("")}</tbody></table></div><p class="peu">${l.length} corredors</p>`;
}

function vistaPassos() {
  const l = dades.passos.filter((p) => compleix(p.dorsal)).sort((a, b) => b.hora.localeCompare(a.hora));
  return `<div class="eines"><input id="cerca" autocomplete="off" placeholder="Dorsal o nom" value="${esc(cerca)}" aria-label="Busca per dorsal o nom"><button class="boto petit fosc" data-nou>Afegeix un pas</button></div>
  <div class="taula"><table><thead><tr><th>Hora</th><th>Dorsal</th><th>Nom</th><th>Control</th><th></th></tr></thead><tbody>${l.slice(0, 200).map((p) => `<tr class="${p.anullat ? "anullat" : ""}"><td>${hora(p.hora)}</td><td><b>${p.dorsal}</b></td><td>${esc(nomDe(cfg, p.dorsal))}</td><td>${esc(nomPunt(p.punt))}${p.tipus === "retirat" ? ' · <span class="ret">Retirat</span>' : ""}${p.corregit ? " · corregit" : ""}${p.anullat ? " · anul·lat" : ""}</td><td><button class="boto petit" data-pas="${esc(p.id)}">Corregeix</button></td></tr>`).join("")}</tbody></table></div><p class="peu">${l.length} passos${l.length > 200 ? ", es mostren els 200 últims" : ""}</p>`;
}

// Un sol botó per a les curses que surten alhora
function vistaSortida() {
  const grups = Object.values(Object.groupBy(cfg.curses, (c) => c.sortida));
  return grups.map((g) => {
    const ids = g.map((c) => c.id).join(","), noms = esc(g.map((c) => c.nom).join(" i "));
    if (!g.every(haSortit)) return `<button class="boto fosc surt" data-surt="${ids}">Surt ara<small>${noms}</small></button>`;
    const hores = [...new Set(g.map((c) => hora(dades.sortides[c.id])))], falta = g.some((c) => pendents()[c.id]);
    return `<div class="missatge ${falta ? "avis" : "be"} sortit"><span><b>${noms}: sortida a les ${hores.join(" i ")}</b> · ${quinDia(dades.sortides[g[0].id])}<br>${falta ? "Guardada en aquest aparell. S'enviarà sola: no tanquis la pàgina." : "Enviada"}</span><button class="boto petit" data-desfes="${ids}">Desfés</button></div>`;
  }).join("");
}

function vistaConfiguracio() {
  return `<section class="targeta"><h2>Sortida</h2><p>Prem el botó en el moment de donar la sortida. No demana confirmació: si t'equivoques, prem «Desfés».</p>${vistaSortida()}<p>Per corregir-la a mà, escriu l'hora i prem «Desa»:</p>${cfg.curses.map((c) => `<form class="linia" data-sortida="${c.id}"><label>${esc(c.nom)}<input name="hora" value="${hora(dades.sortides[c.id] ?? c.sortida)}" required></label><button class="boto petit">Desa</button><span role="status">${haSortit(c) ? "" : `Prevista: ${quinDia(c.sortida)}`}</span></form>`).join("")}</section>
  <section class="targeta"><h2>Enllaços dels controls</h2><p>Cada voluntari ha d'obrir el del seu punt. Qui té l'enllaç hi pot apuntar passos: no el publiquis enlloc.</p><ul class="enllacos">${cfg.punts.map((p) => { const u = enllacControl(location.origin, p, dades.codis[p.id]); return `<li><strong>${esc(p.nom)}</strong><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a><button class="boto petit" data-copia="${esc(u)}">Copia</button></li>`; }).join("")}</ul></section>
  <section class="targeta"><h2>Fulls per imprimir</h2><p>Un full per control amb el QR i les instruccions, i graelles de paper per si falla un mòbil. Si canvies els codis, cal tornar a imprimir els QR.</p>${location.protocol === "https:" ? "" : `<p class="missatge avis">Aquests QR només servirien en aquest ordinador. Per imprimir els bons, obre l'organització des de la web publicada.</p>`}<div class="accions esquerra"><button class="boto petit fosc" data-imprimeix="qr">Imprimeix els QR</button><button class="boto petit" data-imprimeix="graelles">Imprimeix les graelles</button></div></section>`;
}

function pinta() {
  pintaEstat();
  for (const b of $("#pestanyes").children) b.setAttribute("aria-current", b.dataset.p === pestanya);
  const actiu = document.activeElement;
  if (pestanya === "configuracio" && $("#vista").contains(actiu) && actiu.tagName === "INPUT") return; // no esborrar el que s'està escrivint
  const cs = corredors(cfg, dades.passos, dades.sortides);
  const teniaCerca = actiu?.id === "cerca", lloc = teniaCerca ? actiu.selectionStart : 0, x = $(".taula")?.scrollLeft ?? 0;
  $("#vista").innerHTML = { resum: () => vistaResum(cs), corredors: () => vistaCorredors(cs), passos: vistaPassos, configuracio: vistaConfiguracio }[pestanya]();
  if ($(".taula")) $(".taula").scrollLeft = x;
  if (teniaCerca) { $("#cerca")?.focus(); $("#cerca")?.setSelectionRange(lloc, lloc); }
}

function obreCorredor(d) {
  const x = corredors(cfg, dades.passos, dades.sortides).find((y) => y.dorsal === d);
  if (!x) return;
  const c = cursaDe(cfg, d), inici = c && Date.parse(dades.sortides[c.id] ?? c.sortida);
  const seus = dades.passos.filter((p) => p.dorsal === d).sort((a, b) => a.hora.localeCompare(b.hora));
  $("#dialeg").innerHTML = `<h2>${d} ${esc(nomDe(cfg, d))} <small>${esc(nomCursa(x.cursa))}</small></h2>${x.alertes.length ? `<p class="missatge avis">${esc(x.alertes.join(" · "))}</p>` : ""}<ul class="passos">${seus.map((p) => `<li class="${p.anullat ? "anullat" : ""}"><b>${horaCurta(p.hora)}</b><span>${esc(nomPunt(p.punt))}${p.tipus === "retirat" ? " · <em>Retirat</em>" : ""}<small>${p.punt === "sortida" || !c ? hora(p.hora) : `${durada(Date.parse(p.hora) - inici)} de cursa`}</small></span><button class="boto petit" data-pas="${esc(p.id)}">Corregeix</button></li>`).join("")}</ul><div class="accions"><button class="boto petit" data-nou="${d}">Afegeix un pas</button><button class="boto petit fosc" data-tanca>Tanca</button></div>`;
  if (!$("#dialeg").open) $("#dialeg").showModal();
}

function obrePas(id, dorsal = "") {
  const p = dades.passos.find((x) => x.id === id);
  $("#dialeg").innerHTML = `<h2>${p ? "Corregeix el pas" : "Afegeix un pas"}</h2><form data-forma="${esc(id ?? "")}"><label>Control${p ? `<output>${esc(nomPunt(p.punt))}</output>` : `<select name="punt">${cfg.punts.map((x) => `<option value="${x.id}">${esc(x.nom)}</option>`).join("")}</select>`}</label><label>Dorsal<input name="dorsal" inputmode="numeric" pattern="[0-9]{1,4}" value="${p?.dorsal ?? dorsal}" required></label><label>Hora<input name="hora" value="${hora(p?.hora ?? ara())}" required></label>${p ? "" : `<label>Què ha fet<select name="tipus"><option value="pas">Ha passat</option><option value="retirat">S'ha retirat</option></select></label>`}<p role="alert" class="mal"></p><div class="accions">${p ? `<button type="button" class="boto petit perill" data-anulla="${esc(p.id)}" data-op="${p.anullat ? "restaurar" : "anullar"}">${p.anullat ? "Recupera el pas" : "Anul·la el pas"}</button>` : ""}<button type="button" class="boto petit" data-tanca>Cancel·la</button><button class="boto petit fosc">Desa</button></div></form>`;
  if (!$("#dialeg").open) $("#dialeg").showModal();
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("button, tr[data-corredor]");
  if (!b) return;
  const d = b.dataset;
  if (d.p) { pestanya = d.p; cerca = ""; pinta(); }
  else if (d.desplega) { desplegat = desplegat === d.desplega ? null : d.desplega; pinta(); }
  else if (d.corredor) obreCorredor(Number(d.corredor));
  else if (d.pas) obrePas(d.pas);
  else if ("nou" in d) obrePas(null, d.nou);
  else if ("tanca" in d) $("#dialeg").close();
  else if (d.filtre) { filtre = d.filtre; pinta(); }
  else if (d.anulla) { const err = await actualitza([{ op: d.op, id: d.anulla }]); if (err) $("#dialeg [role=alert]").textContent = err; else $("#dialeg").close(); }
  else if (d.surt) {
    const quan = new Date(ara()).toISOString();
    marcaSortides(Object.fromEntries(d.surt.split(",").map((id) => [id, quan])));
  }
  else if (d.desfes) {
    if (confirm("Esborrem l'hora de sortida i tornem a la prevista?")) marcaSortides(Object.fromEntries(d.desfes.split(",").map((id) => [id, cfg.curses.find((c) => c.id === id).sortida])));
  }
  else if (d.copia) { try { await navigator.clipboard.writeText(d.copia); b.textContent = "Copiat"; } catch { b.textContent = "No s'ha pogut copiar"; } }
  else if (d.imprimeix) {
    $("#fulls").innerHTML = d.imprimeix === "qr" ? fullsQr(cfg, dades.codis, dades.sortides, location.origin) : graelles(cfg, dades.sortides);
    await Promise.all([...$("#fulls").querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
    print();
  }
  else if ("excel" in d) {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv(cfg, corredors(cfg, dades.passos, dades.sortides), dades.sortides)], { type: "text/csv;charset=utf-8" })), download: `passos-${cfg.dia}.csv` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
});
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("tr[data-corredor]")) obreCorredor(Number(e.target.dataset.corredor)); });
document.addEventListener("input", (e) => { if (e.target.id === "cerca") { cerca = e.target.value.trim(); pinta(); } });
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f));
  if (f.closest("#entrada")) { codi = v.codi.trim().toUpperCase(); desa(CLAU, codi); const err = await actualitza(); if (err && codi) $("#entrada p").textContent = err; return; }
  const pas = dades.passos.find((x) => x.id === f.dataset.forma);
  const quan = horaDelDia({ ...cfg, dia: pas ? diaDe(pas.hora) : diaActual() }, v.hora);
  const avisa = (t) => { ($("[role=alert]", f) ?? $("[role=status]", f)).textContent = t; };
  if (!quan) return avisa("Escriu l'hora així: 10:32 o 10:32:05");
  if (f.dataset.sortida) { marcaSortides({ [f.dataset.sortida]: quan }); return; }
  const p = pas;
  const err = await actualitza([p ? { op: "corregir", id: p.id, dorsal: Number(v.dorsal), hora: quan } : { op: "afegir", pas: { id: nouId(), punt: v.punt, dorsal: Number(v.dorsal), hora: quan, tipus: v.tipus } }]);
  if (err) avisa(err); else $("#dialeg").close();
});

cfg = await fetch("/data/cursa.json").then((r) => r.json());
$("#nom").textContent = cfg.nom;
setInterval(() => { if (rebut) $("#rellotge").textContent = hora(ara()); pintaEstat(); }, 500);
setInterval(() => { if (codi && !document.hidden) actualitza(); }, 15000);
setInterval(enviaSortides, 3000);
document.addEventListener("visibilitychange", () => { if (codi && !document.hidden) actualitza(); });
if (codi) actualitza(); else $("#entrada").hidden = false;
addEventListener("hashchange", () => location.reload()); // l'enllaç amb codi, obert en la mateixa pestanya
registraSW();
