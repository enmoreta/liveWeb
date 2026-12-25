# El full de Google

Rep els passos dels controls i serveix els resultats. S'ha de crear **amb el compte de l'associació**. Els noms dels botons poden variar una mica.

## Crear-lo

1. Entra a <https://sheets.new> amb el compte de l'associació. Posa-li nom: «Controls de pas 2027».
2. **Extensions → Apps Script**. Esborra el que hi hagi i enganxa-hi tot el contingut de `google/Codi.gs`. Desa-ho.
3. Torna al full i recarrega la pàgina. Al cap d'uns segons surt un menú nou, **Cursa**. Tria **Prepara el full**.
4. Google demana permís. Com que el codi és nostre i no l'ha revisat Google, pot dir que «no ha verificat l'aplicació»: **Configuració avançada → Ves a…**. Comprova que només demana accés a **aquest** full. Si no fa res més, torna a triar **Prepara el full**.
5. Han de sortir les pestanyes **Passos**, **Registre** i **Enllaços**.

## Publicar-lo

1. A Apps Script: **Desplega → Desplegament nou**. A la roda dentada, **Aplicació web**.
2. Executa com a: **jo**. Qui hi té accés: **qualsevol persona** (no «qualsevol persona amb un compte de Google»). Hi pot arribar tothom, però sense codi no es pot llegir ni apuntar res.
3. **Desplega** i copia l'adreça que acaba en `/exec`.
4. Obre-la en una finestra d'incògnit. Ha de sortir `{"funciona":true,"preparat":true,…}`. Si demana entrar a Google, l'accés del pas 2 no està bé.
5. Posa-la a `public/data/servidor.json`: `{ "google": "https://script.google.com/macros/s/…/exec" }`

## Provar-lo

`npm run google` i obre els enllaços de la pestanya **Enllaços**. Quan la web sigui publicada, canvia allà l'adreça de la cel·la B1 i tots els enllaços canvien sols.

## Durant la cursa

- El full es pot mirar, però **no s'hi ha de corregir res a mà**: es fa des de la pantalla d'organització.
- No comparteixis el full amb els voluntaris: a **Enllaços** hi ha el codi de l'organització. A cadascú, només el seu enllaç.
- **Registre** guarda cada cosa rebuda, per si s'hagués de refer.
- Després de les proves, **Cursa → Arxiva els passos i comença de zero**. No esborra res: ho guarda en una altra pestanya.

## Canviar el codi

Enganxa el `Codi.gs` nou, desa i ves a **Desplega → Gestiona els desplegaments → llapis → Versió: nova**. Així l'adreça no canvia. Amb un «Desplegament nou» sí que canviaria.

Cal fer-ho si canvien els punts de control. Si només canvien els dorsals, els km o els talls, no.
