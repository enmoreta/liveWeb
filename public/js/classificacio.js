// Classificació provisional i hora prevista, a partir de les dades del directe públic. Sense pantalla ni xarxa.
import { cursaDe, puntsDe } from "./logica.js";

const mediana = (l) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };

// Per cursa: { cursa, inici (ms), ruta (punts amb pas, sense l'accés a la sortida), corredors ordenats }
export function classifica(cfg, dades) {
  return cfg.curses.map((cursa) => {
    const inici = Date.parse(dades.sortides?.[cursa.id] ?? cursa.sortida);
    const ruta = puntsDe(cfg, cursa.id).filter((p) => p.tipus !== "acces");
    const corredors = dades.corredors.filter(([d]) => cursaDe(cfg, d)?.id === cursa.id).map(([dorsal, ...segons]) => {
      const temps = ruta.map((p) => { const s = segons[dades.punts.indexOf(p.id)]; return s && s * 1000 > inici ? s * 1000 - inici : null; });
      return { dorsal, temps, sensePrevisio: dades.sensePrevisio?.includes(dorsal) ?? false, ultim: temps.findLastIndex((t) => t !== null), posicions: ruta.map(() => null) };
    });
    // Posició a cada punt, i la general: va davant qui és més lluny i, al mateix punt, qui hi ha arribat abans
    ruta.forEach((_, i) => corredors.filter((c) => c.temps[i] !== null).sort((a, b) => a.temps[i] - b.temps[i] || a.dorsal - b.dorsal).forEach((c, k) => (c.posicions[i] = k + 1)));
    corredors.sort((a, b) => b.ultim - a.ultim || (a.temps[a.ultim] ?? 0) - (b.temps[b.ultim] ?? 0) || a.dorsal - b.dorsal);
    corredors.forEach((c, k) => (c.posicio = c.ultim >= 0 ? k + 1 : null));
    return { cursa, inici, ruta, corredors };
  });
}

// Quan hauria de passar pel punt següent, segons el que han trigat els que ja hi han passat. Cal que n'hi hagi tres;
// si l'hora prevista ja ha passat no se'n diu cap, perquè només serviria per amoïnar qui l'espera.
export function previst(c, corredor, ara) {
  const i = corredor.ultim, j = i + 1;
  if (i < 0 || j >= c.ruta.length || corredor.sensePrevisio) return null;
  const raons = c.corredors.filter((x) => x.temps[i] !== null && x.temps[j] !== null && x.temps[j] > x.temps[i]).map((x) => x.temps[j] / x.temps[i]);
  if (raons.length < 3) return null;
  const quan = c.inici + corredor.temps[i] * mediana(raons);
  return quan > ara ? { punt: c.ruta[j], hora: quan } : null;
}
