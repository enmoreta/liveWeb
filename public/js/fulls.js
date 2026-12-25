// Fulls per imprimir: el del QR, amb instruccions, i la graella de paper de reserva
import { horaCurta } from "./logica.js";
import { esc } from "./comu.js";
import { qrSvg } from "./qr.js";

export const enllacControl = (origen, punt, codi) => `${origen}/control/#punt=${punt.id}&codi=${codi}`;
const km = (n) => String(n).replace(".", ",");

// «Trail: km 6,5 · temps de tall 10:35»
const dades = (cfg, p, sortides) => cfg.curses.filter((c) => p.curses[c.id]).map((c) => {
  const x = p.curses[c.id], inici = Date.parse(sortides[c.id] ?? c.sortida);
  return `<li><i style="background:${c.color}"></i><b>${esc(c.nom)}</b> ${p.tipus === "acces" ? `sortida a les ${horaCurta(inici)}` : `km ${km(x.km)}${x.tall ? ` · temps de tall ${horaCurta(inici + x.tall * 60000)}` : ""}`}</li>`;
}).join("");
const cap = (cfg, p, text) => `<header><img src="/img/logo-cursa.svg" alt=""><div><h1>${esc(p.nom)}</h1><p>${esc(cfg.nom)} · ${text}</p></div></header>`;

export const fullsQr = (cfg, codis, sortides, origen) => cfg.punts.map((p) => `<section class="full">${cap(cfg, p, "Control de pas")}
<div class="qr">${qrSvg(enllacControl(origen, p, codis[p.id]))}<div><p class="gran">Escaneja'l amb la càmera del mòbil</p><ul class="talls">${dades(cfg, p, sortides)}</ul></div></div>
<ol>
<li><b>Obre'l abans de pujar, amb cobertura.</b> A dalt hi ha de dir «${esc(p.nom)}» i «Tot enviat». Un cop obert, també funciona sense connexió.</li>
<li><b>Passa un corredor:</b> escriu el dorsal i prem <b>Apunta</b>. L'hora es posa sola.</li>
<li><b>T'has equivocat?</b> Prem <b>Desfés</b>, al costat del dorsal, i torna'l a apuntar bé.</li>
${p.tipus === "arribada" ? "" : `<li><b>Algú plega aquí?</b> Escriu el dorsal, prem <b>Retirat</b> i avisa l'organització.</li>`}
<li><b>Sense cobertura, continua igual.</b> Hi dirà «per enviar» i s'enviarà sol quan torni. No esborris l'historial ni les dades del navegador.</li>
<li><b>En acabar,</b> obre la pàgina amb cobertura i no la tanquis fins que digui «Tot enviat».</li>
<li><b>Porta el mòbil carregat i una bateria.</b> Si falla, fes servir la graella de paper.</li>
</ol>
<p class="contacte">Telèfon de l'organització: <span></span></p>
<p class="nota">Qui té aquest codi pot apuntar passos: no el publiquis ni en facis fotos per compartir.</p></section>`).join("");

const COLUMNES = 3, FILES = 28;
export const graelles = (cfg, sortides) => cfg.punts.map((p) => {
  // Prou fulls perquè hi càpiguen tots els dorsals de les curses que hi passen
  const total = cfg.curses.filter((c) => p.curses[c.id]).reduce((t, c) => t + c.dorsals[1] - c.dorsals[0] + 1, 0);
  const fulls = Math.ceil(total / (COLUMNES * FILES));
  const taula = `<table><thead><tr><th>Dorsal</th><th>Hora</th><th>Ret.</th></tr></thead><tbody>${"<tr><td></td><td></td><td></td></tr>".repeat(FILES)}</tbody></table>`;
  return Array.from({ length: fulls }, (_, i) => `<section class="full graella">${cap(cfg, p, `Graella de paper · full ${i + 1} de ${fulls}`)}
<ul class="talls">${dades(cfg, p, sortides)}</ul><p>Un corredor per línia, per ordre de pas. Hora amb minuts i segons (10:32:05). Si es retira aquí, una creu a «Ret.»</p>
<div class="columnes">${taula.repeat(COLUMNES)}</div><p class="contacte">Voluntari: <span></span></p></section>`).join("");
}).join("");
