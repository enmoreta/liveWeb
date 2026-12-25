// Peces compartides per les pantalles
export const $ = (s, dins = document) => dins.querySelector(s);
export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const nouId = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""));

export const llegeix = (clau, defecte) => { try { return JSON.parse(localStorage.getItem(clau)) ?? defecte; } catch { return defecte; } };
export const desa = (clau, valor) => localStorage.setItem(clau, JSON.stringify(valor));

// L'única peça que sap on són les dades: el full de Google si data/servidor.json en porta l'adreça, o el servidor de proves.
let google = null;
const adreca = async () => (google ??= (await fetch("/data/servidor.json").then((r) => r.json())).google ?? "");
export async function crida(accio, dades) {
  await adreca();
  const abans = Date.now();
  // A Google s'hi envia com a text: amb una altra capçalera, el navegador demanaria un permís previ que Google no contesta
  const r = await fetch(google || `/api/${accio}`, { method: "POST", headers: { "content-type": google ? "text/plain;charset=utf-8" : "application/json" }, body: JSON.stringify({ accio, ...dades }), signal: AbortSignal.timeout(google ? 40000 : 12000) });
  const cos = await r.json();
  const viatge = Date.now() - abans;
  if (!r.ok || cos.error) throw Object.assign(new Error(cos.error ?? "Error del servidor"), { status: cos.status ?? r.status });
  // Diferència entre el rellotge del servidor i el d'aquest aparell. Google pot trigar segons a respondre i no se sap en quin
  // moment ha mirat l'hora: si la diferència hi cap, el rellotge de l'aparell es dona per bo.
  const diferencia = Math.round(cos.ara - (abans + viatge / 2));
  return { ...cos, desfase: Math.abs(diferencia) <= viatge / 2 + 500 ? 0 : diferencia };
}

// El directe públic: només lectura i sense codi
export async function llegeixDirecte() {
  await adreca();
  const r = await fetch(google ? `${google}?que=directe` : "/api/directe", { signal: AbortSignal.timeout(30000) });
  const d = await r.json();
  if (typeof d.obert !== "boolean") throw new Error("Resposta incorrecta");
  return d;
}

// Paràmetres de l'enllaç (#punt=…&codi=…): després del # no s'envien al servidor ni surten als registres
export const parametres = () => Object.fromEntries(new URLSearchParams(location.hash.slice(1)));

export function registraSW() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
}
