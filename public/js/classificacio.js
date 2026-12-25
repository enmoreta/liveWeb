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

// Quantes vegades més es triga fins al punt j que fins a l'i: el que han trigat els que ja han fet el tram, si són tres
// o més; si no, segons el perfil. null si no hi ha ni una cosa ni l'altra.
function proporcio(c, i, j, perfil, compta) {
  const raons = c.corredors.filter((x) => x.temps[i] !== null && x.temps[j] !== null && x.temps[j] > x.temps[i] && compta(x)).map((x) => x.temps[j] / x.temps[i]);
  if (raons.length >= 3) return mediana(raons);
  const km = (k) => c.ruta[k].curses[c.cursa.id].km;
  return perfil ? esforc(perfil, km(j)) / esforc(perfil, km(i)) : null;
}

// Temps estimat a cada punt, des del control anterior on consta. Al primer no n'hi ha: encara no se sap a quin ritme va.
// Als punts on ja ha passat, és l'estimació d'abans de passar-hi: només hi compten els que hi havien arribat primer.
export function estima(c, corredor, perfil) {
  const estimats = c.ruta.map(() => null);
  let i = -1, t = null;
  c.ruta.forEach((_, j) => {
    const real = corredor.temps[j];
    if (i >= 0 && t !== null && !(corredor.retirat && real === null)) {
      const r = proporcio(c, i, j, perfil, (x) => x !== corredor && (real === null || x.temps[j] < real));
      estimats[j] = r === null ? null : t * r;
    }
    if (real !== null) { i = j; t = real; } else if (estimats[j] !== null) { i = j; t = estimats[j]; }
  });
  return estimats;
}

// Quan hauria de passar pel punt següent. Si l'hora ja ha passat no se'n diu cap: només serviria per amoïnar qui l'espera.
export function previst(c, corredor, ara, perfil) {
  const j = corredor.ultim + 1;
  if (j < 1 || j >= c.ruta.length || corredor.retirat) return null;
  const t = estima(c, corredor, perfil)[j];
  return t !== null && c.inici + t > ara ? { punt: c.ruta[j], hora: c.inici + t } : null;
}
