// Perquè les pantalles s'obrin sense connexió. Amb connexió, sempre la versió nova; si no respon en 4 segons, la guardada.
const NOM = "live-v17";
const FITXERS = ["/", "/js/directe.js", "/js/classificacio.js", "/control/", "/organitzacio/", "/css/live.css", "/js/comu.js", "/js/logica.js", "/js/operacions.js", "/js/control.js", "/js/organitzacio.js", "/js/fulls.js", "/js/qr.js", "/data/cursa.json", "/data/perfils.json", "/data/servidor.json", "/img/logo-cursa.svg"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(NOM).then((c) => c.addAll(FITXERS)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== NOM).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  e.respondWith((async () => {
    const cau = await caches.open(NOM);
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(4000) });
      if (r.ok) await cau.put(url.pathname, r.clone());
      return r;
    } catch {
      return (await cau.match(url.pathname)) ?? Response.error();
    }
  })());
});
