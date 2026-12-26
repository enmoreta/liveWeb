// Demostració del directe: la cursa inventada, amb el rellotge a la carta. No llegeix ni escriu res al full de Google.
// La clau només evita que algú ho confongui amb la cursa de debò. No protegeix res: aquí no hi ha cap dada real.
import { $, llegeix, desa } from "./comu.js";
import { horaDelDia, horaCurta } from "./logica.js";
import { dadesDirecte } from "./operacions.js";
import { simula, inscritsInventats } from "./simulacio.js";

const CLAU = "live-demo", RESUM = "2a97516c354b68848cdbd8f54a226a0a55b21ed138e207ad6c5cbb9c00aa5aea";
const resum = async (t) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t.trim().toLowerCase()))), (b) => b.toString(16).padStart(2, "0")).join("");

async function demanaClau() {
  if (llegeix(CLAU, null) === RESUM) return;
  $("#porta").hidden = false; $("#porta input").focus();
  await new Promise((obre) => $("#porta form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if ((await resum($("#porta input").value)) !== RESUM) { $("#porta [role=alert]").textContent = "Aquesta clau no és correcta"; $("#porta input").select(); return; }
    desa(CLAU, RESUM); $("#porta").hidden = true; obre();
  }));
}

export const demanades = (cfg, passos, inscrits, t) => ({ ...dadesDirecte(cfg, passos.filter((p) => Date.parse(p.hora) <= t), {}, inscrits, true), ara: t });

// Torna la funció que dona les dades del moment triat. `canvia` torna a pintar la pàgina.
export async function prepara(cfg, canvia) {
  await demanaClau();
  const passos = simula(cfg), inscrits = inscritsInventats(cfg), instant = (h) => Date.parse(horaDelDia(cfg, h));
  const primer = instant("08:40"), ultim = instant("14:05"), barra = $("#moment"), rellotge = $("#hora-demo"), boto = $("#avanca");
  let base = instant("10:45"), des = Date.now(), avanca = false; // avançant, un segon és un minut de cursa
  const ara = () => Math.min(ultim, base + (Date.now() - des) * (avanca ? 60 : 1));
  const mostra = () => {
    const t = ara();
    barra.value = Math.round((t - primer) / 60000); rellotge.textContent = horaCurta(t); barra.setAttribute("aria-valuetext", horaCurta(t));
    boto.textContent = avanca ? "⏸ Atura" : "▶ Avança"; boto.setAttribute("aria-pressed", avanca);
  };
  const posa = (t, corre = false) => { base = t; des = Date.now(); avanca = corre; mostra(); canvia(); };
  barra.max = (ultim - primer) / 60000;
  barra.addEventListener("input", () => posa(primer + barra.value * 60000));
  boto.addEventListener("click", () => posa(!avanca && ara() >= ultim ? primer : ara(), !avanca));
  $("#moments").addEventListener("click", (e) => { const h = e.target.closest("button")?.dataset.moment; if (h) posa(instant(h)); });
  setInterval(() => { if (avanca && ara() >= ultim) posa(ultim); else if (avanca) { mostra(); canvia(); } else mostra(); }, 1000);
  $("#controls-demo").hidden = false; document.body.classList.add("oberta"); mostra();
  return () => demanades(cfg, passos, inscrits, ara());
}
