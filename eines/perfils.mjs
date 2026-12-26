// Genera public/data/perfils.json a partir dels GPX de la web de la Trail (no els modifica):
//   npm run perfils
// Cada perfil és una llista de [km, altitud, metres pujats des de la sortida]. Els km i la pujada s'ajusten a la distància
// i al desnivell oficials, que són a curses.json de la mateixa web.
import { readFile, writeFile } from "node:fs/promises";

const tracks = process.argv[2] ?? new URL("../../TrailBalcoEmporda/data/tracks", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
const cfg = JSON.parse(await readFile(new URL("../public/data/cursa.json", import.meta.url), "utf8"));
const oficials = JSON.parse(await readFile(`${tracks}/../curses.json`, "utf8")).curses;
const TRAMS = 160, rad = Math.PI / 180, R = 6371;

const perfils = {};
for (const c of cfg.curses) {
  const gpx = await readFile(`${tracks}/${c.id}.gpx`, "utf8");
  const punts = [...gpx.matchAll(/<trkpt[^>]*?lat="([\d.-]+)"[^>]*?lon="([\d.-]+)"[^>]*>([\s\S]*?)<\/trkpt>/g)].map((m) => ({ lat: +m[1], lon: +m[2], ele: +(/<ele>([\d.-]+)/.exec(m[3])?.[1] ?? NaN) })).filter((p) => !Number.isNaN(p.ele));
  let km = 0;
  const tot = punts.map((p, i) => { if (i) { const a = punts[i - 1]; km += Math.hypot((p.lat - a.lat) * rad * R, (p.lon - a.lon) * rad * R * Math.cos(p.lat * rad)); } return [km, p.ele]; });
  if (Math.abs(km / c.km - 1) > 0.1) throw new Error(`${c.nom}: el GPX fa ${km.toFixed(1)} km i la cursa ${c.km}`);
  let j = 0;
  perfils[c.id] = Array.from({ length: TRAMS + 1 }, (_, i) => {
    const k = (km * i) / TRAMS;
    while (j < tot.length - 2 && tot[j + 1][0] < k) j++;
    const [a, b] = [tot[j], tot[j + 1]], f = b[0] > a[0] ? Math.min(1, (k - a[0]) / (b[0] - a[0])) : 0;
    return [Number(((c.km * i) / TRAMS).toFixed(3)), Math.round(a[1] + (b[1] - a[1]) * f)];
  });
  const oficial = oficials.find((o) => o.slug === c.id).desnivell;
  let puja = 0;
  const pujades = perfils[c.id].map((p, i, l) => (puja += i ? Math.max(0, p[1] - l[i - 1][1]) : 0));
  if (Math.abs(puja / oficial - 1) > 0.25) throw new Error(`${c.nom}: el GPX puja ${puja} m i la cursa ${oficial}`);
  perfils[c.id].forEach((p, i) => p.push(Math.round((pujades[i] / puja) * oficial)));
  console.log(`${c.nom}: puja ${puja} m (oficial, ${oficial}), ${km.toFixed(2)} km, de ${Math.min(...perfils[c.id].map((p) => p[1]))} a ${Math.max(...perfils[c.id].map((p) => p[1]))} m`);
}
await writeFile(new URL("../public/data/perfils.json", import.meta.url), JSON.stringify(perfils) + "\n");
