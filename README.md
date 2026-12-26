# Live Balcó de l'Empordà — controls de pas

Web perquè els voluntaris apuntin els dorsals als controls i l'organització vegi qui ha passat i qui falta. El públic pot seguir els corredors en directe. Anirà a `live.balcoemporda.cat`.

**Estat:** primera versió, amb les dades en un full de Google. Falta provar-la amb mòbils als avituallaments. Es publica amb GitHub Pages a cada push a `main` (`.github/workflows/pages.yml`), si passen les proves.

**El repositori és públic: no hi pugis mai els codis dels controls, els enllaços que els porten ni cap llista de corredors.** Només són al full de Google.

## Provar-ho

No cal instal·lar res (només Node).

```powershell
cd C:\Codi\LiveBalcoEmporda
npm run prova
```

Surt una cursa inventada, com si fossin les 11:15 del dia de la cursa, i els enllaços de cada pantalla. El temps corre: van passant corredors. Per començar a una altra hora, `npm run prova -- --hora 12:30`. Per aturar-ho, `Ctrl+C`.

`npm run google` engega les pantalles connectades al full de debò: el que s'hi apunta hi queda.

`npm run buit` engega sense cap corredor. En aquest mode els passos es guarden a `dades-prova/passos.json`; per tornar a començar, s'esborra aquest fitxer.

## Pantalles

- **`/`**, el directe públic: buscar i seguir corredors pel dorsal o pel nom, passos, hora prevista i classificació provisional. S'obre i es tanca des del menú **Cursa** del full. Diu qui s'ha retirat (surt al final de la classificació, sense posició), qui ha sortit i encara no ha passat per cap control, i qui no consta a la sortida. Al pròxim control hi posa l'hora i el temps estimats, que surten del temps que porta i de l'esforç (distància i desnivell del perfil) o, si ja hi han passat tres corredors, del que han trigat ells. No diu mai que algú «falta» en un control: només «sense registre».
- **`/demo/`**, el directe amb una cursa inventada, per ensenyar-lo sense obrir el de debò. Demana una clau (a `demo.js` n'hi ha el hash), que només serveix perquè ningú no s'ho confongui: no hi ha cap dada real ni cap connexió amb el full.
- **`/control/`**, per al mòbil dels voluntaris. L'enllaç porta el punt i el codi. Cada pas es desa primer al mòbil amb l'hora de prémer, i s'envia de seguida o quan torna la connexió. Avisa si el dorsal està repetit, no ha sortit, és d'una altra cursa o constava com a retirat. Només demana confirmació si és repetit o retirat: els altres es desen igualment.
- **`/organitzacio/`**, amb codi. Resum per cursa i punt, qui falta, passos per revisar, correccions, hora real de sortida, enllaços dels controls i descàrrega per a l'Excel (CSV).

La primera vegada, cada mòbil ha d'obrir l'enllaç **amb connexió**. Després la pàgina s'obre encara que no n'hi hagi.

## Regles

- La cursa d'un dorsal és la que diu la pestanya **Corredors** del full; si no hi és, la del seu número (`cursa.json`).
- **Falten** a un punt els que han sortit, no s'han retirat i no consten ni en aquell punt ni en cap de posterior.
- **Sense apuntar** són els que no consten en un punt però sí més endavant: el voluntari se'ls va deixar. A cada punt, els que han passat, els que falten, els sense apuntar i els retirats sumen els que han sortit.
- Si algú no consta a la sortida però passa per un control, també compta, i surt a «Per revisar».
- Si un retirat torna a passar per un control, torna a comptar com a corredor en cursa i surt a «Per revisar».
- Si un dorsal té dos passos al mateix punt, val el primer.
- Anul·lar no esborra: el pas es pot recuperar.

## On és cada cosa

- `public/data/cursa.json`: curses, dorsals, punts, km i temps de tall (en minuts). **Els dorsals (Trail 1–100, Exprés 101–300) són provisionals.** Els km i els talls surten de `curses.json` del Trail; si allà canvien, també s'han de canviar aquí.
- `public/js/logica.js`: les regles. Les fan servir les pantalles i el servidor.
- `public/js/directe.js` i `classificacio.js`: el directe públic. El full el serveix des de la memòria cau i es recalcula com a molt cada 30 segons; cada visitant el demana més o menys un cop per minut.
- `public/js/fulls.js`: els fulls per imprimir (a l'organització, «Controls i sortides»): els QR amb instruccions i les graelles de paper. `qr.js` fa els QR dins del navegador, perquè els codis no passin per cap servei extern.
- `public/js/comu.js`, funció `crida`: l'únic lloc que sap on són les dades.
- `public/js/operacions.js`: els canvis als passos. També va dins del full de Google.
- `public/data/servidor.json`: l'adreça del full de Google. Buida, les pantalles van contra el servidor de proves.
- `google/full.js`: el codi del full. `google/Codi.gs` se'n genera amb `npm run codi-google`: no s'edita a mà. Vegeu [google/LLEGEIX-ME.md](google/LLEGEIX-ME.md).
- `public/data/perfils.json`: els perfils d'altitud. Es generen amb `npm run perfils` a partir dels GPX de la web de la Trail; cal repetir-ho si canvia un recorregut.
- `eines/servidor.mjs`: servidor de proves, que ho guarda tot en un fitxer. `public/js/simulacio.js`: la cursa inventada, també la de la demostració.
- `dades-prova/`: codis i passos de prova. No es puja al repositori.

`npm test` comprova les regles. `npm run test:navegador` obre l'Edge i comprova que no es perdi res sense connexió (amb `-- google` al final, ho fa contra una imitació del full de Google).

## Pendent

- Confirmar els dorsals de cada cursa i si hi ha control a l'arribada.
- Provar-ho amb mòbils de debò als tres avituallaments.
- Provar el directe amb moltes visites alhora, i posar-hi l'enllaç des de la web del Trail.
