# El full de Google

Rep els passos dels controls i serveix els resultats. S'ha de crear **amb el compte de l'associació**. Els noms dels botons poden variar una mica.

## Crear-lo

1. Entra a <https://sheets.new> amb el compte de l'associació. Posa-li nom: «Controls de pas 2027».
2. **Extensions → Apps Script**. Esborra el que hi hagi i enganxa-hi tot el contingut de `google/Codi.gs`. Desa-ho.
3. Torna al full i recarrega la pàgina. Al cap d'uns segons surt un menú nou, **Cursa**. Tria **Prepara el full**.
4. Google demana permís. Com que el codi és nostre i no l'ha revisat Google, pot dir que «no ha verificat l'aplicació»: **Configuració avançada → Ves a…**. Comprova que només demana accés a **aquest** full. Si no fa res més, torna a triar **Prepara el full**.
5. Han de sortir les pestanyes **Passos**, **Registre**, **Corredors** i **Enllaços**.

## Publicar-lo

1. A Apps Script: **Desplega → Desplegament nou**. A la roda dentada, **Aplicació web**.
2. Executa com a: **jo**. Qui hi té accés: **qualsevol persona** (no «qualsevol persona amb un compte de Google»). Hi pot arribar tothom, però sense codi no es pot llegir ni apuntar res.
3. **Desplega** i copia l'adreça que acaba en `/exec`.
4. Obre-la en una finestra d'incògnit. Ha de sortir `{"funciona":true,"preparat":true,…}`. Si demana entrar a Google, l'accés del pas 2 no està bé.
5. Posa-la a `public/data/servidor.json`: `{ "google": "https://script.google.com/macros/s/…/exec" }`

## Provar-lo

`npm run google` i obre els enllaços de la pestanya **Enllaços**. Quan la web sigui publicada, canvia allà l'adreça de la cel·la B1 i tots els enllaços canvien sols.

## Fer una prova qualsevol dia

1. **Cursa → Arxiva els passos i comença de zero**, i després **Obre el directe públic**.
2. Apunta uns quants dorsals a l'accés a la sortida.
3. A l'organització, **Controls i sortides → Surt ara**.
4. Apunta passos als altres controls i mira el directe (triga fins a un minut i mig).
5. En acabar, torna a arxivar: es tanca el directe i la sortida torna a ser la prevista.

## Donar la sortida

Una sola persona, amb la pàgina de l'organització oberta des d'abans a **Controls i sortides**, prem **Surt ara** en dir «ja». Marca la Trail i l'Exprés alhora. Si no hi ha cobertura, l'hora queda guardada al mòbil i s'envia sola. Si es prem per error, «Desfés».

## Durant la cursa

- El full es pot mirar, però **no s'hi ha de corregir res a mà**: es fa des de la pantalla d'organització.
- No comparteixis el full amb els voluntaris: a **Enllaços** hi ha el codi de l'organització. A cadascú, només el seu enllaç.
- **Registre** guarda cada cosa rebuda, per si s'hagués de refer.
- Després de les proves, **Cursa → Arxiva els passos i comença de zero**. No esborra res: ho guarda en una altra pestanya.

## Els corredors

A la pestanya **Corredors** s'hi enganxa la llista d'inscrits: dorsal, nom, cognoms i cursa. **No hi enganxis mai DNI, telèfon, correu ni data de naixement.** Sense llista, tot funciona igual però només amb dorsals.

- Enganxa-ho amb **Ctrl+Maj+V** (només valors), a partir de la fila 2.
- **Cursa:** val «Trail», «Exprés», «Trail Exprés»… Si és en blanc, es mira pel número de dorsal. La Mini i la Marxa no tenen seguiment.
- **Públic:** en blanc o «Sí», el nom pot sortir al directe. Amb «No» o qualsevol altra cosa, no hi surt mai: només el dorsal. Posa-hi «No» als menors sense autorització expressa i a qui ho demani.
- **Cursa → Comprova els corredors** diu si hi ha dorsals repetits o files incompletes.
- L'organització i els voluntaris veuen sempre els noms. Els mòbils dels voluntaris en guarden la llista, perquè funcioni sense connexió.
- El públic no en veu cap fins que es tria **Cursa → Ensenya els noms al directe**. Es poden tornar a amagar quan calgui.
- Quan hagi passat la cursa, buida la pestanya.

## El directe públic

- **Cursa → Obre el directe públic** el matí de la cursa. Fins llavors, la web diu que encara no hi ha directe.
- **Cursa → Tanca el directe públic** per amagar-lo. Els canvis poden trigar un parell de minuts a arribar a tothom.
- En arxivar els passos es tanca sol.

## Canviar el codi

Enganxa el `Codi.gs` nou, desa i ves a **Desplega → Gestiona els desplegaments → llapis → Versió: nova**. Així l'adreça no canvia. Amb un «Desplegament nou» sí que canviaria.

Cal fer-ho si canvien els punts de control. Si només canvien els dorsals, els km o els talls, no.
