# Releases

*Wat de collega's hebben. `main` is werk; `release` is de versie waarmee de
binnendienst werkt en wordt alleen bijgewerkt als de gebruiker het zegt (zie
`docs/WERKWIJZE.md`, D). Nieuwste bovenaan.*

## Hoe een release gaat

Alleen als de gebruiker zegt "zet dit op release":

```
node tools/controleer-alles.mjs --pdf        # moet groen zijn
git tag release-2026-12 <commit>             # een tweede in dezelfde maand: release-2026-12-b
git push origin release-2026-12
git push origin <commit>:release
```

De tag gaat alleen vanaf een laptop: de cloudsessie van Claude pusht branches, geen
tags (de tussenlaag naar GitHub weigert die met een 403). De branches kunnen dus uit
de cloud, de tag zet je daarna zelf in de kloon op je laptop
(`C:\Users\KarlijnLemmens\3faserails`, remote `https://github.com/Karlijnlemmens/3faserails.git`).

Daarna een blok hieronder: de tag, de datum, de commit, en per tool in gewone taal
wat collega's merken. Niet wat er in de code veranderde — dat staat in de
commits — maar wat ze op het scherm en in de PDF zien.

## release-2026-12-u — 18-12-2026 — `69ee761`

**Lichtlijn**: in lijn met de Handleiding Lichtlijn PRX V1.1, een kortsluitadvies per
voedingsgroep, de blindplaten zoals de bestellijst ze telt, en geen nep-lijnen meer uit
een DIALux-tekening met meer gebouwen.

- **Montagepunten volgens de handleiding.** Minstens één per 2,3 m, het eerste 50–500 mm
  van de kop, gelijk verdeeld, plus één extra per module met noodpakket. Set, verstelbare
  beugel en damwandhaak gaan per punt mee; de lijnpagina zegt hoe ze verdeeld zijn. Dat
  zijn er minder dan eerst (de magazijntekening 179 → 155 sets) en minder dan het
  Excel-werkboek V6 telt, dat lengte/2 + 1 rekent (een lijn van 43,284 m: 20 in de tool,
  23 in het werkboek). Of de tool de handleiding blijft volgen ligt nog bij de gebruiker.
- **Damwandhaak** standaard de KDW-haak Ø 3,0 mm (1024783) uit de handleiding; Ø 4,0
  (1088204, het werkboek) blijft te kiezen, en een project van vóór 7 december houdt Ø 4,0.
- **Kortsluitadvies per voedingsgroep.** Uit de drivertabel van de handleiding: past een
  groep niet op een B10, dan zegt de tool welke automaat wel past, of dat de modules over
  de fasen of over een apart gevoed deel moeten. Doorgeluste lijnen tellen samen, een
  middenvoeding of doorvoerstuk knipt de groep. De draagrail moet ook **kortsluitvast**
  zijn (kennisblad: B16 tot 94,74 m, C16 tot 68,76 m; B10 en C10 afgeleid tot 94,74 m,
  open punt 45): de tool raadt geen automaat aan waarop de rail dat niet is. Boven 94,74 m
  zegt hij dat het niet bekend is en dat je eerst een deel apart voedt. Het advies staat
  ook op de lijnpagina in de PDF.
- **Nood en sensoren.** Noodmodules krijgen de melding dat ze een ongeschakelde nood-L
  nodig hebben. Een aan/uit-sensor schakelt hoogstens 600 W, gerekend met het wattage van
  de gekozen module, en in een samen geschakelde ruimte over alle lijnen van de master.
- **Zelfbouw** (eindkap + feed-in-kabel) krijgt twee eindkappen, met de opmerking dat de
  eindconnector eruit moet. De legenda verklaart FO en MV en volgt de aansluiting.
- **De blindplaten apart.** Het scherm en de lijnpagina zeiden "18 blindplaten, waarvan 4
  met nood"; nu "14 blindplaten (kunststof)" en apart "4 blindplaten + Maximus", zoals de
  bestellijst (die was al goed) en het werkboek ze tellen. Een plaat met sensor krijgt ook
  een eigen regel, en één armatuur of draagprofiel staat in het enkelvoud.
- **Alle armaturenlijsten van de DXF.** Een tekening met twee gebouwen heeft twee
  armaturenlijsten; de tool las alleen de eerste, en een Hermes en twee Skylines van 1,5 m
  uit de tweede werden op hun lengte twee korte lichtlijnen. Nu leest hij alle lijsten
  (5 → 3 lijnen in die tekening), en bij Armaturen komen de 61 overige armaturen met naam
  en aantal in plaats van 53 × "armatuur zonder naam". Heeft de tekening een lijst, dan
  raadt de tool niet meer op de lengte: een armatuur dat in geen lijst staat, of zonder
  indexnummer in een tekening van meer gebouwen, wordt gemeld en niet als lichtlijn gelezen.
- Kleiner: het importverslag van "Materialen per lijn" zegt alleen "volgens de
  handleiding" als het aantal montagepunten verschilt; doorlussen noemt waar de
  feed-out-kabel vandaan komt.

Open punten 38–45 (verschillen tussen handleiding, artikellijst en kennisblad) blijven
staan; de tool doet wat erbij staat.

Niets anders verandert: de tien andere echte tekeningen houden hun lijnen, en het
armaturenboek, de railtool, de presenters en de PDF van de andere tools zijn gelijk aan
release t.

## release-2026-12-t — 17-12-2026 — `4593195`

**Lichtlijn**: een lijn uit de DIALux-tekening wordt nooit meer uitgerekt, en de
lijnpagina meet vanaf een wand die er echt staat.

- **Zo lang als getekend.** Staat er in de as van een lijn alleen een wand ver weg
  (meer dan twee units voorbij de laatste module) en eindigt er geen lijn ernaast op
  dezelfde plek, dan is de lijn zo lang als getekend: de armaturen en blindplaten
  van de tekening met de koppen en de marge. In de magazijntekening met de
  mezzanine liepen L6, L7 en L8 (drie korte lijnen) tot de wand 60 m verderop
  (71,991 m); nu zijn ze 13,308 m, 6 BU. De bestellijst was al goed en blijft gelijk.
  De melding zegt welke wand verderop staat en welke lengte je invult als de lijn
  toch tot die wand moet.
- **Het overzicht op ware grootte.** In het overzicht van de tekening staan de
  armaturen en blindplaten van een DXF-lijn op hun echte maat, op de plek waar de
  lijnpagina ze zet. Drie modules worden niet meer over 72 m verdeeld.
- **Geen muur waar geen wand staat.** Loopt een lijn aan een kant niet tot een
  wand, dan tekent de lijnpagina daar geen muur maar "wand +58,683 m" (de wand
  verderop) of "geen wand". De maten onder de tekening en in de profieltabel lopen
  vanaf een echte wand, en de pagina zegt vanaf welke: L9 begint 3,151 m vanaf de
  linkerwand (eerst 0,965 m vanaf een muur die er niet was), L6 tot L8 worden
  gemeten vanaf de muur onder.
- **Ook als je de lengte invult.** De lijn ligt dan tegen de wand die er staat en
  groeit naar de vrije kant, nooit door een wand; past de lengte niet in de ruimte,
  dan zegt een melding hoeveel de lijn door de wand zou lopen. Lijnpagina en
  overzicht zetten haar op dezelfde plek.
- **Nooit door een wand of de rand van de ruimte.** Een kant zonder wand stopt bij
  een schuine eindwand of een binnenwand in de as; wat de opbouw dan tekortkomt gaat
  naar de andere kant. Een rechte wand heet niet meer "niet loodrecht".
- **Eerlijker verslag.** "Muur tot muur" alleen tussen twee echte wanden (niet bij
  de wand van de lijn ernaast of waar een gesplitste rij verdergaat); "zonder wand
  ervoor" wordt de maat tot de wand verderop; geen valse melding "geen wand
  loodrecht" bij twee schuine wanden.
- Kleiner: twee lijnen op één getekende lijn krijgen elk hun nummer bij hun eigen
  stuk (of samen "1/2"); een lijn ×2 uit de lijst die op de tekening aan een andere
  kant vrij is, wordt gesplitst; "muur" links valt niet meer half buiten de tekening.

Open punt 37 blijft staan: of twee units (3,056 m) de juiste grens is. Een wand op
3,057 m maakt een kant vrij (L9 van de magazijntekening, de wand op 3,375 m: 31,461 m
in plaats van 33,647 m); de bestellijst en de maten kloppen in beide gevallen.

Niets anders verandert: de andere echte tekeningen houden hun lengtes en
bestellijsten, en het armaturenboek, de railtool, de presenters en de PDF van de
andere tools zijn gelijk aan release s.

## release-2026-12-s — 16-12-2026 — `94f433f`

**Lichtlijn**: twee even lange lijnen uit de DIALux-tekening krijgen dezelfde lengte,
ook in een L-vormige ruimte.

- **Een verre wand is niet meer vanzelf het eind van de lijn.** Liep de as van een
  lijn door in de andere poot van een L-vormige ruimte, dan rekende de tool tot de
  wand daar: in de derde testtekening werd lijn 1 24,8 m en de even lange lijn 2
  19,2 m. Ligt de wand meer dan twee units (3,056 m) voorbij de laatste module en
  eindigt een lijn ernaast in dezelfde ruimte op dezelfde plek (binnen 0,764 m) bij
  een wand, dan eindigt deze lijn daar ook. Nu zijn beide lijnen 19,241 m.
- **Drie of meer lijnen naast elkaar** krijgen samen dezelfde wand: de lijn die zijn
  wand van de buurlijn nam, geeft die door aan de volgende.
- **Alleen een wand van de eigen ruimte telt.** Een schuine eindwand liet een lijn
  niet meer doorlopen tot de wand van de ruimte ernaast (18,5 m in een hal van
  14,9 m wordt weer 14,992 m).
- **Is er geen lijn ernaast** die op dezelfde plek eindigt, dan loopt de lijn tot die
  verre wand, zoals eerst. De melding zegt in beide gevallen welke wand de tool nam
  en welke maat je invult als het anders moet. Die afstand wordt niet meer
  gespiegeld naar een kant zonder wand; daar komt 0,5 m.
- De tool vraagt dit na in open punt 37: of twee units de juiste grens is, of een
  halve unit de juiste speling voor "op dezelfde plek", en of een lijn zonder buurlijn
  tot de verre wand moet lopen.

Niets anders verandert: de vier eerdere echte tekeningen houden hun lengtes, en het
armaturenboek, de railtool, de presenters en de PDF zijn gelijk aan release r.

## release-2026-12-r — 16-12-2026 — `7976014`

**Armaturenboek**: de offerte inladen.

- **Knop "Armaturen uit de offerte inladen"**, naast de Excel-knop. Kies de
  Distrilight-offerte (PDF): de projectnaam komt uit "Uw Referentie", de
  installateur uit "Offerte aan" (alleen in een leeg veld; staat er al iets, dan
  blijft dat staan en zegt de melding het), en elke CODE-regel van de offerte met de
  artikelen eronder komt als regel in het boek, met het aantal uit de offerte. Het
  woord CODE gaat eraf: "CODE A1" wordt "A1"; "NV1" en "LICHTLIJNEN" blijven zo.
- **Eén CODE, één armatuur.** Het eerste artikel onder een CODE is het armatuur, de
  rest zijn accessoires (de driver onder het paneel), net als achter de + in de
  Excel-lijst. Bij de lichtlijnen komt alleen de LED-module (4090-L-HO en zijn
  varianten) in het boek; profielen, feed-in, klemmen, blindplaten en de Maximus
  worden overgeslagen en de melding zegt hoeveel.
- **De omschrijving als controle.** De naam komt uit de catalogus op de artikelcode.
  Wijkt de omschrijving in de offerte woord voor woord af, dan komt hetzelfde
  keuzevenster als bij Excel, nu met "Offerte" als bron; staat de code niet in de
  catalogus (de LED-module van de lichtlijn), dan komt de omschrijving uit de offerte
  en vraagt de melding om die na te kijken.
- Werkt op meer pagina's, en op een offerte die als PDF uit een ander programma
  komt (de omschrijving over meer regels, het aantal in het midden van de rij). Een
  scan zonder tekst, een beveiligde PDF of een PDF zonder de kolomkop (Aantal,
  Productcode, Omschrijving) geeft een duidelijke melding.

**Lichtlijn** (uit `820f758`, na release q): een railspot, een 3-fase- of
track-armatuur en een GU10-lamp uit de DXF staan niet meer bovenaan bij inbouw,
maar tussen pendel en nood met een gewone letter; een tweede noodarmatuur naast een
NV die je zelf al had gezet wordt NV2.

Niets anders verandert: Excel inladen, de presenters, de PDF en de railtool zijn
gelijk aan release q.

## release-2026-12-q — 16-12-2026 — `38705b0`

**Lichtlijn** (en de gedeelde armatuurherkenning): de armaturen uit de DIALux-tekening
staan in stap 3 op de volgorde van het boek, met hun CODE.

- **De volgorde van het boek.** Maakt de tool het project uit een DXF, dan komen de
  armaturen die niet bij de lichtlijn horen (een Hermes, een PICTO, een Port-M) bij
  Armaturen in stap 3 in de vaste volgorde van boven naar beneden: eerst inbouw
  (downlight, paneel, bandraster, inlegarmatuur, spot), dan opbouw (opbouwarmatuur,
  plafonnière, wandarmatuur, TL waterdicht), dan pendel, dan noodverlichting, dan
  buitenverlichting (portiek, gevel, straatverlichting, breedstraler). Binnen een soort
  blijft de volgorde van de tekening.
- **De CODE staat er al.** Per verschillend armatuur de volgende letter van het alfabet
  (A, B, C …), noodverlichting krijgt NV en buitenverlichting BV; een tweede nood- of
  buitenarmatuur NV2 / BV2. Een CODE die je zelf al in het boek had gezet wordt
  overgeslagen. Alles blijft per regel met de hand te veranderen.
- **De soort uit de catalogus.** De tool leest de soort uit de catalogusnaam van de
  artikelcode (of uit de naam in de tekening als de code onbekend is): het eerste
  montagewoord in de naam telt, dus een "Portiek Port-M … noodverlichting" is
  buitenverlichting en een "DOT inbouw noodarmatuur" noodverlichting; de
  opbouwuitvoering van een bandraster of downlight staat bij opbouw. Een accessoire,
  batterij of driver krijgt geen soort. Het verslag onder de knop zegt welke CODE elk
  armatuur kreeg; wat de tool niet thuis kan brengen staat tussen pendel en nood met
  een gewone letter. Aannames (highbay hangt, bulkhead is buiten, railspot is een
  spot) staan in `docs/OPEN-PUNTEN.md`, punt 35.
- Niets anders verandert: de Excel-lijst houdt haar eigen volgorde, het armaturenboek en
  de railtool vullen zoals altijd.

## release-2026-12-p — 16-12-2026 — `840cc72`

Alleen de **Lichtlijn**: de tekening uit DIALux (DXF) inlezen zonder de lijst.

- **Een project uit de tekening alleen.** De knop "Tekening (PDF of DXF) inlezen" in stap 2
  neemt nu ook de DXF die DIALux evo exporteert. Is het project nog leeg (geen lijn met
  een lengte of een naam), dan bouwt de tool het hele project uit de tekening: de
  ruimtes met hun naam uit de tekening, per ruimte de lichtlijnen muur tot muur (de
  wand die loodrecht op de lijn staat), de module uit de armaturenlijst van de tekening
  (een code die niet in de artikellijst staat wordt gemeld; tot je de module kiest telt die lijn niet mee), het patroon zoals getekend (om en
  om, of "zelf vormgeven" als het geen vast patroon is), de Maximus-blokjes als
  blindplaat met nood, en de sensoren op de middelpunten van de BEG-cirkels — met de
  standaardkeuze: één BEG Master per lijn, de rest Slave, op een DALI-lijn de DALI-master.
  Staat er al een project, dan koppelt de tekening zoals bij een PDF: sensoren en lengte
  nagemeten, de lijnen in de tekening op nummer bij de lijnen in het project.
- **Het verslag zegt per lijn wat er past.** Na het inlezen staat per lijn de maat muur
  tot muur en of de getekende modules erin passen met plug & play: past, er kan minder
  in (met het getal), krap (minder dan 0,5 m tot de muur), of te veel — dan houdt de
  lijn de opbouw van de tekening en staat erbij hoeveel er met plug & play passen, met
  het advies de lijn langer te maken (de maat muur tot muur nameten). In het
  klantproject van december: lijn 1 is 75,17 m muur tot muur, 25 modules getekend,
  24 passen. Lijnen zonder nummer op de tekening krijgen hun nummer op hun plek in de
  ruimte; een rij door een tussenmuur of een rij met twee nummers wordt twee lijnen.
  UO-modules (2039 mm) en noodmodules (-N/-NA) komen goed over.
- **DWG wordt geweigerd met een duidelijke melding.** Een DWG is een gesloten formaat;
  de tool vraagt de tekening uit DIALux als DXF te exporteren. Een binaire DXF krijgt
  dezelfde vraag: opslaan als DXF in tekstvorm (ASCII), zoals DIALux hem exporteert.
- **Alles blijft met de hand aanpasbaar.** Wat uit de tekening komt staat in de gewone
  lijneditor: sensor verschuiven, blindplaat erbij, lengte anders. Een sensor die op de
  tekening op een plaat met nood staat, zet de tool op de dichtstbijzijnde vrije plaat en
  zegt dat in het verslag. Dezelfde tekening twee keer inlezen verandert niets.
- **Het boek.** Bij een project uit een DXF zegt de overzichtspagina dat de lengte van
  elke lijn de maat muur tot muur uit de tekening is, en noemt de bestandsnaam van de
  tekening. De PDF's van de bestaande projecten veranderen niet.

Wat nog bij de gebruiker ligt: welke blindplaat bij een lijn uit de tekening nood of
sensor krijgt als de tekening het niet zegt (open punt 34 in `docs/OPEN-PUNTEN.md`),
en de vraag of lijn 1 van het klantproject 24 of 25 modules moet tellen.

PDF-regressie: alle acht gelijk aan release-2026-12-o. De tag `release-2026-12-p` zet je
zelf op `840cc72`'s releasecommit vanaf de laptop (zie boven).

## release-2026-12-o — 15-12-2026 — `7ccb8cd`

Alleen de **Lichtlijn**: de afstand tot de muur, de sensorregels, en een reparatie van
de opgeslagen projectbestanden. (De gebruiker vroeg om "2026-12-n", maar die letter
heeft de DLC-release van 10-12 al; vandaar de o.)

- **Opgeslagen projectbestanden openen weer.** Sinds release-2026-12-m opende elk met
  Ctrl+S of "Project opslaan" bewaard lichtlijnbestand leeg, met de melding "Cannot
  access 'SELECTIE' before initialization" (melding 5 in `docs/MELDINGEN.md`). Zo'n
  bestand is niet weg: in deze versie opent het gewoon, met de lijnen, de sensoren en
  de ruimtes erin. "Verder waar je gebleven was" werkte al.
- **Afstand tot de muur: minstens 0,25 m per kant, het liefst 0,5 m.** De tool houdt
  nu 0,25 m aan als ondergrens (was 0,5 m), dus er past meer in een lijn: in 39,2 m
  muur tot muur 25 BU om en om in plaats van 23. Onder de 0,25 m blijft het een fout,
  met het vinkje "bewust toegestaan" als uitweg. Tussen 0,25 en 0,5 m zegt een let-op
  dat 0,5 m de voorkeur heeft en dat een blindplaat eruit kan; het boek drukt dat bij
  de lijn af. Een lijst uit Excel krijgt haar lengte zoals voorheen met 0,5 m per kant.
- **Sensoren: de chip "Sensor".** Vooraan in het palet staat één chip die zelf kiest:
  de BEG Master zolang de lijn er geen heeft, daarna de BEG Slave, en op een lijn met
  DALI-modules de BEG Master DALI-2. De zes losse chips blijven ernaast.
- **Eén master per lijn, of per ruimte.** Elke lijn schakelt apart: één master, de rest
  slave. Bij een ruimte staat een vinkje "Samen geschakeld (één master in de ruimte)";
  aangevinkt geldt de regel voor alle lijnen van die ruimte samen. De let-ops zeggen
  de regel: twee masters op een lijn of in een samen geschakelde ruimte (met de weg,
  ook bij een lijn ×3), een slave zonder master in de groep, en een aan/uit-master op
  een lijn met DALI-modules (ook als die DALI-lijn een andere lijn van de samen
  geschakelde ruimte is).
- **De werktekening vult sensoren aan.** Staan op de tekening meer sensoren dan de lijn
  heeft (een lijn met de hand gemaakt, of een lijst zonder sensoren), dan zet de tool
  ze erbij met de standaardkeuze en zegt het verslag welke soort erbij kwam. Minder
  getekend dan de lijn heeft blijft een verschil in het verslag.

PDF-regressie: alle acht gelijk aan release-2026-12-n (de demo-lijnen houden hun 0,5 m
speling). De tag `release-2026-12-o` zet je zelf op `7ccb8cd`'s releasecommit vanaf de
laptop (zie boven).

## release-2026-12-n — 10-12-2026 — `a2df93e`

Alleen de **DLC specials** (ook het Pragmalux-blad), de foto's:

- **Een tweede hoofdfoto.** Er is een zesde vak, "6 · Hoofdfoto 2", recht onder foto 1
  in dezelfde kolom. Bij een lange tabel bleef daar wit over; nu kan daar een tweede
  aanzicht van het product. Het gedraagt zich precies als foto 1 (kolombreedte, te hoog
  wordt smaller en gecentreerd, uitsnede, slepen om te wisselen, gaat mee in de
  opgeslagen special). Leeg blijft het weg en verandert er niets aan het blad. De foto's
  onderaan (3, 4|5, 2) beginnen een goot onder de laatste foto rechtsboven.
- **Uitzoomen in de uitsnede.** De zoomschuif loopt nu van 25 % tot 300 %; onder 100 %
  staat de foto kleiner dan het vak en blijft er wit omheen. Slepen en de pijltjestoetsen
  zetten hem dan in dat wit.
- **De vorm van het vak kiezen.** Nieuwe schuif "Vorm van het vak" in de uitsnede, van
  staand 2:5 via vierkant tot liggend 5:2, met de naam ernaast ("liggend 3:2") en
  "Zoals de foto" om terug te gaan. Het vak krijgt die vorm op zijn gewone plek binnen
  dezelfde randen (1 en 6 de kolombreedte, 3 de tabelbreedte, 4 en 5 samen één rij, de
  afmetingen altijd heel); de foto staat erin met zoom en verschuiven, en "Hele foto
  tonen" past hem er dan heel in met wit waar de vormen verschillen. Een vorm bij 4 of 5
  maakt de rij; de ander gaat er heel in mee tenzij hij zelf een vorm heeft.

PDF-regressie: alle acht gelijk aan release-2026-12-m (een special zonder foto in vak 6
en zonder gekozen vorm of zoom tekent als voorheen). De tag `release-2026-12-n` zet je
zelf op `a2df93e`'s releasecommit vanaf de laptop (zie boven).

## release-2026-12-m — 9-12-2026 — `0e79037`

Alleen de **Lichtlijn**: de werktekening van de installateur inlezen, en lijnen in dat
overzicht kiezen en samen bewerken.

- **"Werktekening (PDF) inlezen"**, de knop bij Ruimtes en lijnen: de tool leest de
  tekening van de installateur (de rode lichtlijnen, de gele armaturen en sensoren, de
  labels L1, L2, …), koppelt per nummer aan de lijnen van het project, zet de sensoren
  op de blindplaat waar ze getekend staan en meldt wat afwijkt — op project 10160 is
  elke lijn op de tekening ruim 2 m korter dan de lijst rekent, en dat staat nu als
  let-op bij de lijn ("controleer de maat muur tot muur voor er besteld wordt"). Nood
  staat niet op de tekening en blijft zoals de lijst zegt. Een label dat per letter is
  gezet (CAD-exports) en een lijn in meer stukken worden goed gelezen; een beveiligde
  PDF geeft een Nederlandse melding. De tekening gaat mee in het projectbestand.
- **"Spiegel"** bij een lijn zet de invoer aan het andere eind; sensoren, nood en
  tussenstukken gaan mee.
- **Het overzicht van de werktekening** staat op het scherm boven de ruimtes en als
  eerste pagina van het Installatieoverzicht in de PDF ("Overzicht van de
  lichtlijnen"), met bij elke lijn het nummer uit dit boek aan de invoerkant, en elke
  lijn getekend zoals ze in het project staat: armaturen geel, blindplaten grijs, nood
  groen, sensoren donker, een tussenstuk als kleine stip. Wat je in de lijneditor
  verandert, staat er meteen. Twee lijnen op één getekende lijn (8 en 9 op 10160) liggen
  naast elkaar en zijn elk aan te klikken; nummers die over elkaar zouden vallen
  schuiven uit elkaar.
- **Lijnen kiezen en samen bewerken:** klik op een lijn in het overzicht (of op haar
  tab) om haar te kiezen, Ctrl+klik of Shift+klik om er meer te kiezen of er een af te
  halen; "Zelfde lijnen erbij" kiest alle lijnen die precies zo zijn als de actieve
  (lengte, patroon, module, sensoren, nood, tussenstukken, montage, blindplaat — niet
  naam, ruimte of aantal). De lijneditor zegt in zijn kop voor hoeveel lijnen de
  wijziging geldt, en elke wijziging daar — velden, vinkjes, Spiegel, slepen en klikken
  in de tekening — gaat naar alle gekozen lijnen; waar het op een lijn niet kan (geen
  blindplaat op die plek, een sensor erop, een vast patroon) blijft die lijn zoals ze
  was en zegt een melding bij hoeveel lijnen dat zo was. Naam, ruimte en aantal blijven
  van de actieve lijn alleen; "Alleen deze lijn" laat de rest los. De keuze wordt niet
  opgeslagen: een geopend project begint weer met één lijn.

PDF-regressie: alleen de lichtlijn anders (de overzichtspagina van de werktekening in
het demoboek, nog steeds 26 pagina's), de andere zeven gelijk aan release-2026-12-l.
De tag `release-2026-12-m` zet je zelf op `0e79037`'s releasecommit vanaf de laptop
(zie boven).

## release-2026-12-l — 7-12-2026 — `f7b91be`

Alleen de **Lichtlijn**, naar aanleiding van de terugkoppeling van een installateur
(materiaallijst en tekening liepen uiteen, de maten van de klant klopten niet, er was
geen plan met maten vanaf de muur) en de lijst "Materialen per lijn" van de binnendienst:

- **0,5 m vrij van de muur, aan beide kanten.** Past dat niet, dan geeft de lijn een
  foutmelding en telt hij nergens mee (niet in de nummering, de bestellijst of de PDF)
  tot je een blindplaat weghaalt, de lijn korter maakt of per lijn het vinkje "Minder
  dan 0,5 m vanaf de muur bewust toegestaan" zet; dan blijft er een let-op staan.
- **Maten vanaf de muur** in de tekening op het scherm en in de PDF: de muren staan
  erin, elke positie heeft zijn afstand vanaf de muur, en de tabel "Draagprofielen in
  volgorde" kreeg de kolom "Vanaf de muur (m)". De installateur kan de lijn zo uitzetten
  zonder zelf te rekenen.
- **Onderdelen van deze lijn** in de PDF: onder elke lijntekening de artikelcodes met
  aantallen van die lijn, zodat tekening en lijst niet meer uiteen kunnen lopen.
- **Versie en datum**: het boek draagt "versie 1 van 7-12-2026" op elke pagina en in de
  bestandsnaam (`… - v1.pdf`); elke volgende export van hetzelfde project telt op, zodat
  iedereen ziet of hij de laatste heeft.
- **Een nieuwe lijn begint leeg** en heet "Nieuwe lijn" tot er een lengte in staat; een
  lijn zonder lengte of met een fout krijgt geen nummer en staat nergens in mee.
- **De UO-module (Highlum, 2039 mm)** is te kiezen bij de module ("UO (2039 mm, met
  halve blindplaat)"): hij krijgt altijd zijn halve blindplaat van 1015 mm erachter en
  neemt samen 2 units in; de damwandhaak van 3,0 mm (1024783) staat in de artikellijst.
- **"Materialen per lijn uit Excel inladen"**, de knop onder de ruimtes: kies het Excel
  (of csv) van het project en de tool vult projectgegevens, ruimtes en lijnen in, leidt
  per lijn de lengte, de module, het patroon, de sensoren, nood, tussenstukken en
  montage af uit de aantallen, rekent elke lijn na en zet het verslag boven de ruimtes:
  "klopt met de lijst" of per code wat de lijst zegt en wat de tool uitrekent. De
  posities van sensoren en nood zijn een nette verdeling (de lijst weet niet waar ze
  zitten); versleep ze als het anders moet. Gemeten op project 10160: 17 kolommen → 6
  lijnen, alles gelijk behalve de montagepunten van de lijnen van 22 units (lijst 18,
  tool 19, de tool rondt naar boven).

PDF-regressie: alleen de lichtlijn anders (26 in plaats van 25 pagina's, de onderdelen
per lijn), de andere zeven gelijk aan release-2026-12-k.

## release-2026-12-k — 2-12-2026 — `3cc6758`

Alleen de **Bandrasters**: de drie berekende waarden in de intake — de bestaande
lichtstroom, het vermogen en de lichtstroom van het alternatief — zijn nu invoervelden.
Wat je typt wint; zolang je niets typt staat de berekening grijs in het veld, en waar
vroeger "Gegevens ontbreken" stond kun je de waarde nu zelf invullen. Een ingevuld veld
heeft een blauwe rand, leegmaken is terug naar de berekening. De berekening rekent met
het getypte door (een getypt vermogen geeft de berekende lichtstroom), en productblad,
RFQ en het zijpaneel nemen de ingevulde waarde over. PDF-regressie: 8 gelijk aan
release-2026-12-j.

## release-2026-12-j — 2-12-2026 — `4bb5bd4`

Alleen de **Lichtlijn**, de tekening op het scherm in de stijl van de railconfigurator:
hetzelfde lichtblauwe vlak erachter, de armaturen geel met een donkerblauwe rand
(alsof ze aan staan), de blindplaten lichtgrijs, de draagprofielen in één blauw met
hun lengte in units ("3 units", "2 units", "1 unit") in plaats van millimeters — ook op
het korte laatste stuk, en overal even groot. De naden (waar een tussenstuk kan vallen)
en het kruisje op een blindplaat verschijnen pas als de muis boven de tekening staat
of je een chip sleept. Alles blijft werken zoals het was. De PDF is ongewijzigd
(PDF-regressie: 8 gelijk aan release-2026-12-i).

## release-2026-12-i — 2-12-2026 — `77b44ff`

Drie tools krijgen hetzelfde **donkerblauwe zijpaneel** als de railconfigurator, en de
lichtlijn maakt het projectenboek:

- **Lichtlijn**: rechts het live overzicht (lijnen, ruimtes, armaturen, lichtplan, de
  materiaallijst, waarschuwingen, de knoppen). Links een nieuwe stap 3 "Projectboek"
  met dezelfde blokken als de laatste stap van de railconfigurator: briefing met
  contactpersonen, lichtplan, armaturen uit Excel, de armatuurregels, armaturenlijst aan
  of uit. De PDF is nu het volledige projectenboek: voorblad, introductie,
  lichtberekening en lichtplan, de lichtlijnpagina's, hoofdstuk Armaturen met
  armaturenlijst, het PRX-Line familieblad, de presenters, achterpagina's. De
  bestandsnaam is die van het projectenboek (`PB<nr> - installateur - naam.pdf`). Een
  eerder opgeslagen lichtlijnproject opent gewoon, met een leeg projectboek.
- **Bandrasters**: hetzelfde paneel rechts met de open positie in cijfers, de RFQ-lijst
  (klikken is bewerken), de open velden en alle knoppen; "Alles wissen" is nieuw. De
  tekening staat links onder de intake. De PDF's zijn ongewijzigd.
- **Railconfigurator en Armaturenboek**: geen zichtbaar verschil; het paneel komt nu uit
  één gedeeld bestand (`zijpaneel.css`).

Op een smal scherm (onder 980 px) zakt het paneel onder het formulier en blijft een
knoppenbalk onderin staan, zoals in de railconfigurator. PDF-regressie: alleen de
lichtlijn anders (25 in plaats van 16 pagina's), de rest gelijk aan release-2026-12-h.

## release-2026-12-h — 2-12-2026 — `5daee3c`

Alleen de **Bandrasters**, een reeks verbeteringen van de gebruiker van 2 december:

- **De RFQ is één liggend blad**: alle posities onder elkaar, elke specificatie in een
  eigen kolom (de kolommen van de schets, met IP en UGR erbij), altijd 8 pt, een cel
  loopt over regels door. Boven de tabel alleen Date en Reference (het projectnummer);
  geen projectnaam, installateur, fabrikant of contactpersoon. Rustige opmaak: titel,
  logo en een dunne lijn, lichtblauwe tabelkop, de prijskolom licht oranje omdat de
  fabrikant die invult. Geen omschrijving en geen basisarmatuur meer in de RFQ
  (Flexcore komt er niet in). De Excel-knop blijft, met dezelfde kop en kolommen.
- **De productcode maakt de tool zelf**: `RFQ dd-mm-jjjj_N.P` - de dag van exporteren,
  het volgnummer van die dag (nieuw veld in de projectkaart, standaard 1) en het
  product; twee posities met hetzelfde product (ander aantal, andere ruimte) delen een
  code. Het vrije veld "Product code" is weg. Het bestand heet `RFQ_dd-mm-jjjj_N.pdf`.
- **Aansluiting volgt de sturing**: zodra je de sturing kiest en de aansluiting nog
  leeg is, staat er GST18i3 chassis, bij DALI GST18i5 - gewoon te wijzigen.
- **Plenum** vraagt nu ook de zijde (één kant / beide kanten) en een afmeting in mm
  (niet verplicht). **IP-klasse** is een nieuw veld rechts; **UGR** volgt uit de
  optiek. Beide staan ook op het productblad, en vallen weg als ze leeg zijn.
- De foto van **Hook-Over Metal Ceiling** is de gecorrigeerde versie (zonder het losse
  stukje profiel in het plafond). Geen CCT in de lijst Lichtkleur, en dat blijft zo.

Verder alles gelijk aan release-2026-12-g (PDF-regressie van de andere tools: gelijk).

## release-2026-12-g — 1-12-2026 — `40cb686`

Alleen de **Lichtlijn**: in het installatieoverzicht is de lange tabel "Opbouw van de
lijn" (een regel per positie) weg. Onder de tekening blijven de montageregel, de
aansluiting, de legenda en de korte tabel met de draagprofielen in volgorde. Het
voorbeeldboek is 16 in plaats van 17 pagina's. Verder alles gelijk aan
release-2026-12-f (PDF-regressie: 5 gelijk, alleen de lichtlijn anders).

## release-2026-12-f — 1-12-2026 — `a25e4b4`

Alleen de **Lichtlijn**: het lengteveld laat zich weer in één keer intypen. Het stopte
na één cijfer, omdat elke toetsaanslag het formulier opnieuw opbouwde; nu blijft het
veld staan en volgt alleen de tekening elke toetsaanslag. Hetzelfde voor een getypte
modulecode. Verder is alles gelijk aan release-2026-12-e (PDF-regressie: 6 gelijk,
0 anders).

## release-2026-12-e — 1-12-2026 — `7c0acc2`

De **DLC specials** maken nu ook een **Pragmalux-blad**, en de **Lichtlijn** is op drie
punten bijgewerkt. Armaturenboek, railtool, presenters en vergelijker zijn gelijk aan
release-2026-12-d (PDF-regressie tegen release: 5 gelijk, alleen de lichtlijn anders).

- **DLC specials**: in de kaart Kop staat een vinkje **"Pragmalux-artikel"**. Aangevinkt
  komt de special eruit in de Pragmalux-huisstijl: navy kop met het woordmerk, de titel
  in kapitalen (bijvoorbeeld "Noodverlichting Track" dun en NORMA vet), de grijze lijn
  onder BESTELGEGEVENS en PRODUCTGEGEVENS, de Pragmalux-voetregel; de tabel en de vijf
  foto's staan op dezelfde plek als op het DLC-blad. Typ je op zo'n blad de
  **artikelcode**, dan komt de omschrijving uit de catalogus (dezelfde als in het
  armaturenboek) en vult de tool de lege gegevens met wat de productdata van dat artikel
  kent (wattage, lumen, kelvin, Ra, UGR, IP, IK, dimbaar, maten, …). Een regel onder de
  code zegt wat waarvandaan kwam. Plakken werkt zoals altijd en vult alleen wat nog leeg
  is: flikkerwaarden en certificaten komen er gewoon bij. Uit, of bij een oudere special,
  blijft alles het DLC-blad. Let op: de noodverlichting (Norma, Dot, Skyline) staat wel in
  de catalogus maar niet in de productdata; daar komt alleen de omschrijving vanzelf
  (`docs/OPEN-PUNTEN.md`, punt 30). De omschrijving van een Pragmalux-special zonder
  bekende code begint met "Pragmalux -" (punt 29).
- **Lichtlijn**: de tekening staat op het scherm en in de PDF altijd op één regel,
  geschaald naar de lengte (bij een smalle BU elk vijfde nummer); het voorbeeld van 25 BU
  is 17 in plaats van 18 pagina's. De BEG-melders staan vooraan in de sensorrij. Elke
  blindplaat heeft een × om hem eruit te halen, en met het blokje "Blindplaat" uit de
  sleeprij zet je er een bij als hij nog past; de lijn wordt dan "zelf vormgeven".
  Doorlussen is een vinkje per lijn, "Doorgelust vanuit de vorige lijn": alleen die lijn
  krijgt de elektro feed-out 1006390 erbij, verder niets (regel van de binnendienst).

## release-2026-12-d — 1-12-2026 — `02ae293`

De **Lichtlijn** is geen placeholder meer: het tabblad opent de lichtlijnconfigurator,
gebouwd op de oude PRX-Line omdat het nieuwe lichtlijnsysteem er nog niet is (het
tabblad heet daarom "in ontwikkeling"). Alle andere tools en PDF's zijn gelijk aan
release-2026-12-c (PDF-regressie: 4 gelijk, 0 anders).

- **Lichtlijn**: per ruimte de lijnen, doorlopend genummerd (bedrijfshal 1 lijn 1 t/m
  4, bedrijfshal 2 lijn 5 t/m 11). Per lijn de beschikbare lengte, het patroon (vol,
  om en om, 1 armatuur op 2 of 3 blindplaten, of zelf vormgeven door posities aan te
  klikken; aan de uiteinden altijd een armatuur), de module uit de artikellijst,
  plug & play of zelfbouw, de montage en het soort blindplaat. Nood sleep je op een
  armatuur (de noodvariant van de module) of op een blindplaat (blindplaat + Maximus);
  een sensor (Esylux Basic, DUO DALI, Slave, BEG Master, Master DALI-2, Slave) op een
  blindplaat; een fase-onderbreking of middenvoeding tussen twee posities. De tool
  rekent het aantal BU, de draagprofielen, de montagepunten en de artikelcodes uit en
  waarschuwt (middenvoeding vanaf 50 m, te veel modules per sensor, slave zonder
  master, DALI-sensor zonder DALI). De PDF: voorblad, bestelgegevens, onderdelen per
  ruimte, installatieoverzicht per lijn met tekening en opbouwtabel, het familieblad
  van de PRX-Line. Project opslaan en Ctrl+S zoals in de andere tools.
- Let op: de montagepunten ronden naar boven (minstens één per 2 m), waar het oude
  werkboek 20,35 als 20 nam. Zie `docs/OPEN-PUNTEN.md`, punt 24.

## release-2026-12-c — 1-12-2026 — `8a30511`

Dezelfde inhoud als release-2026-12-b, maar de drie nieuwe bladen (Juno, Skyline,
Essence G2) zijn gecomprimeerd: samen 3,2 → 1,4 MB. Een boek met die bladen wordt
dus kleiner; wat erop staat is gelijk.

## release-2026-12-b — 1-12-2026 — `cd4affc`

Nieuwe en vernieuwde Pragmalux-bladen; de codezoeker kent de Juno-accessoires.

- **Armaturenboek en railtool**: de **Juno** vluchtroute-noodarmatuur heeft een eigen
  blad. De negen armatuurcodes (2036161 en de pijlversies) en de zeven accessoires
  (pictogrammen, ophangketting, vlagbevestiging, batterij) worden herkend en krijgen
  het blad in het boek; de accessoires vullen nu ook hun naam in bij een getypte code.
- **Skyline**: het blad is versie 1.7, met het tussenstuk en de eindkap met easy air
  sensor module erop. De codes zaten al in de codezoeker.
- **Downlight Essence G2**: het blad is versie 1.6 (vier pagina's).
- Verder niets: alle andere PDF's zijn gelijk aan release-2026-12.

## release-2026-12 — 1-12-2026 — `258561b`

De eerste release met een tag. Voor de collega's verandert er **niets** aan de
tools: elke pagina en elke PDF is gelijk aan die van 13 november (gemeten met de
PDF-regressie: 3 gelijk, 0 anders). Wat erbij kwam is hoe we eraan werken —
`docs/WERKWIJZE.md`, de docs in twee lagen, de lijst open punten, de
meldingenlijst, `tools/data-ronde.mjs` — en dit bestand.

## 13-11-2026 — `ff7c90a`, zonder tag

`release` stond tot 1-12-2026 op `ff7c90a` (13-11-2026), gelijk aan `main` op dat
moment. Wat erin zat ten opzichte van oktober:

- **Bandrasters**: de nieuwe opzet uit de lijst van de binnendienst van 6 november
  (plafondtypes, basisfamilies, strookmaten per buislengte, de vervolgvragen voor
  aansluiting, sensor, nood en plenum) en de definitieve foto's van 13 november.
- **Presenters**: de Orion heeft een eigen blad.
- **Catalogus**: de Storm G3-reeks met accessoires in de codezoeker.
