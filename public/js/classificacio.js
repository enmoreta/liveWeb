// Classificació provisional i hora prevista, a partir de les dades del directe públic. Sense pantalla ni xarxa.
import { cursaDe, puntsDe } from "./logica.js";

const mediana = (l) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };

// Els retirats conserven la posició als punts on han passat, però no en tenen a la general.
// Per cursa: { cursa, inici (ms), ruta (punts amb pas, sense l'accés a la sortida), corredors ordenats }
export function classifica(cfg, dades) {
  return cfg.curses.map((cursa) => {
    const inici = Date.parse(dades.sortides?.[cursa.id] ?? cursa.sortida);
    const ruta = puntsDe(cfg, cursa.id).filter((p) => p.tipus !== "acces");
    const corredors = dades.corredors.filter(([d]) => cursaDe(cfg, d)?.id === cursa.id).map(([dorsal, ...segons]) => {
      const temps = ruta.map((p) => { const s = segons[dades.punts.indexOf(p.id)]; return s && s * 1000 > inici ? s * 1000 - inici : null; });
      return { dorsal, temps, retirat: dades.sensePrevisio?.includes(dorsal) ?? false, sortit: segons.some(Boolean), ultim: temps.findLastIndex((t) => t !== null), posicions: ruta.map(() => null) };
    });
    // Posició a cada punt, i la general: va davant qui és més lluny i, al mateix punt, qui hi ha arribat abans
    ruta.forEach((_, i) => corredors.filter((c) => c.temps[i] !== null).sort((a, b) => a.temps[i] - b.temps[i] || a.dorsal - b.dorsal).forEach((c, k) => (c.posicions[i] = k + 1)));
    corredors.sort((a, b) => a.retirat - b.retirat || b.ultim - a.ultim || (a.temps[a.ultim] ?? 0) - (b.temps[b.ultim] ?? 0) || a.dorsal - b.dorsal);
    corredors.forEach((c, k) => (c.posicio = c.ultim >= 0 && !c.retirat ? k + 1 : null));
    return { cursa, inici, ruta, corredors };
  });
}

// Esforç des de la sortida fins a un km: la distància, més 1 km per cada 100 m de pujada i per cada 400 m de baixada,
// i una mica de cansament (l'exponent). Només serveix per comparar trams d'una mateixa cursa.
export function esforc(perfil, km) {
  let e = 0;
  for (let i = 1; i < perfil.length && perfil[i - 1][0] < km; i++) {
    const [a, b] = [perfil[i - 1], perfil[i]], part = Math.min(1, (km - a[0]) / (b[0] - a[0])), puja = (b[1] - a[1]) * part;
    e += (b[0] - a[0]) * part + (puja > 0 ? puja / 100 : -puja / 400);
  }
  return e ** 1.06;
}

// Metres pujats des de la sortida fins a un km (tercer valor del perfil), arrodonits a la desena
export function pujada(perfil, km) {
  const i = Math.max(1, perfil.findIndex((p) => p[0] >= km)), [a, b] = [perfil[i - 1], perfil[i]];
  return Math.round((a[2] + ((b[2] - a[2]) * (km - a[0])) / (b[0] - a[0])) / 10) * 10;
}

// Ritme mitjà des de la sortida: "12:30" (minuts i segons per km)
export function ritme(ms, km) {
  const s = Math.round(ms / 1000 / km);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Quan hauria de passar pel control següent: { punt, temps (de cursa), hora }. Surt del temps que porta fins a l'últim
// control, multiplicat pel que s'allarga el tram: segons el que han trigat els que ja l'han fet, si són tres o més, o
// segons el perfil. null abans del primer control, quan encara no se sap el ritme, i si ha arribat o s'ha retirat.
export function previst(c, corredor, perfil) {
  const i = corredor.ultim, j = i + 1;
  if (i < 0 || j >= c.ruta.length || corredor.retirat) return null;
  const raons = c.corredors.filter((x) => x.temps[i] !== null && x.temps[j] !== null && x.temps[j] > x.temps[i]).map((x) => x.temps[j] / x.temps[i]);
  const km = (k) => c.ruta[k].curses[c.cursa.id].km;
  const r = raons.length >= 3 ? mediana(raons) : perfil ? esforc(perfil, km(j)) / esforc(perfil, km(i)) : null;
  return r && { punt: c.ruta[j], temps: corredor.temps[i] * r, hora: c.inici + corredor.temps[i] * r };
}
