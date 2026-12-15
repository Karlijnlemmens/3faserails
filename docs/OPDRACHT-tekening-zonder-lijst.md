# Opdracht: de lichtlijn uit de tekening alleen (zonder de lijst "Materialen per lijn")

*Plan van 10-12-2026, op de vraag van de gebruiker: "ik wil voor de lichtlijnen dat
hij ook het overzicht al kan maken zonder Excel, enkel gebaseerd op de screenshot of
DWG". Dezelfde dag aangevuld met de DXF van het project en de antwoorden van de
gebruiker, en met een tweede export van dezelfde tekening mét de berekeningsvlakken
en het bereik van de sensoren. Uit te voeren met: "Voer docs/OPDRACHT-tekening-zonder-lijst.md uit." Zie
`docs/WERKWIJZE.md`, F; de huidige tekening-lezer staat in `docs/lichtlijn.md`.*

*Uitgevoerd op 15-12-2026: de DXF-lezer staat in `lichtlijn.html` (`dxfLezen`, `dxfOntleden`,
`lijnenUitTekening`), de uitleg en de metingen op het echte voorbeeld in `docs/lichtlijn.md`
(beide lagen), de proeven op de kunstmatige tekening van `tools/proef-tekening-dxf.mjs` in
`tools/controleer-logica.mjs`. Twee dingen bleken anders dan hieronder gepland: het
indexnummer op `DLX_LUMKEY_IDX` staat op een hoek van de armatuur, niet in zijn midden (de
hoek het dichtst bij de tekst telt), en "klaar als" (de 25 modules van L1 zoals getekend)
is niet gehaald: met plug & play en 0,25 m per kant past L1 24 modules, het verslag en
het zijpaneel zeggen dat de tekening er 25 heeft. Wat open bleef staat bij punt 34 in
`docs/OPEN-PUNTEN.md`.*

## Wat de binnendienst nu doet

Vandaag begint een lichtlijnproject in de tool met de lijst "Materialen per lijn" uit
Excel: die geeft de ruimtes, de lijnen, de lengtes, de module, het patroon, nood en
sensoren. De werktekening (PDF) komt daarna en koppelt op de nummers L1, L2, … aan
die lijnen. Zonder de lijst koppelt de tekening nergens aan: de nummers blijven grijs
en er valt niets te kiezen (zoals de gebruiker zag op 9-12-2026).

Bij een nieuw project is er vaak **alleen de lichtberekening**: de lichtadviseur zet
de lijnen in DIALux, met de modules en de Maximus-noodarmaturen; de lijst wordt dan
pas gemaakt, met de hand, vanaf die tekening. Dat werk moet de tool overnemen: van de
DIALux-tekening naar de lijnen, de bestellijst en het overzicht, in één keer.

Het **echte voorbeeld** is de opslaghal van 10-12-2026: twee ruimtes, boven de
montagehal (L1 t/m L4), onder de opslagruimte (L5 t/m L8). De schermafdruk staat in
`docs/bronnen/lichtlijn/reefman-opslaghal-tekening.png`; de DXF zelf (de export van
DIALux Evo 5.14, 5,0 MB, dezelfde tekening was er ook als DWG, AC1032) **ligt niet in
de repo** — de repo is openbaar en het bestand draagt de naam van de klant; de
gebruiker bewaart hem en geeft hem aan de sessie die dit plan uitvoert. Wat de
gebruiker erbij zei: de streepjes zijn de armaturen (de modules, hier 4090-L-HO); de
ruimte ertussen zijn de blindplaten; de blokjes zijn altijd blindplaten met een
Maximus; de afstand tot de muur is die van het armatuurblokje tot de muur en staat
niet apart in de tekening; de invoer zit links (in de tool om te draaien met
"Spiegel"); het aantal sensoren bepaalt de lichtadviseur; de ruimtenamen staan als
tekst in de tekening, naast teksten van de berekeningsvlakken.

Bij de **tweede export** (dezelfde tekening, nu met de berekeningsvlakken en de
BEG-sensoren) zei de gebruiker: de naam van de ruimte staat gecentreerd in de ruimte,
de namen van de berekeningsvlakken gecentreerd in hun vlak; de cirkels zijn het
bereik van de BEG-sensoren, dus in elk middelpunt staat een sensor op de lijn — de
tool zet hem erin met een melding en laat alles met de hand aanpasbaar; de wand die
telt is de wand **loodrecht op de lichtlijn**. Op de gemarkeerde schermafdruk: geel
de lichtmodules, groen de afstand tot de muur, rood de muur, blauw de blindplaten,
roze de blindplaat met Maximus.

## Wat er in de DXF staat (gemeten op het voorbeeld)

DIALux exporteert gestructureerd, en dat maakt het lezen eenvoudiger dan bij een
PDF. Alles in millimeters (de hal is 75,5 × 75,5 m; `$INSUNITS` zegt 1 = inch, dat
klopt niet en moet genegeerd worden). Alleen `POLYLINE` van twee punten, `TEXT` en
één `ACAD_TABLE`; 690 000 regels, 8 004 entiteiten:

| laag | wat | op het voorbeeld |
|---|---|---|
| `DLX_LUM 1` | de omtrek van elke module: een buitenlijn van 1528 × 65 mm (24 segmenten) en een binnenlijn van 1435 × 61 (16) | 179 modules in 8 rijen: 25, 25, 20, 20, 20, 25, 25, 19 |
| `DLX_LUM 2` | de omtrek van elke Maximus, 320 × 170 mm | 20 stuks: 3, 1, 3, 3, 3, 3, 2, 2 per lijn |
| `DLX_LUMKEY_IDX` | het indexnummer van elk armatuur als tekst in zijn midden ("1" of "2") | 179 × "1", 20 × "2" |
| `DLX_LUMKEY` (`ACAD_TABLE`) | de armaturenlijst: index, fabrikant, artikelnaam, **artikelnummer**, aantal | 1 = PRX LED module HO 1528mm 75W 9150lm 4000K 90D, `4090-L-HO`, 179; 2 = Pragmalux MAXIMUS …, `1027791`, 20 |
| `DLX_TXT` | de lijnnummers L1 t/m L8, hoogte 1812 mm, links van elke lijn | 8 |
| `DLX_DESC` | de namen van ruimtes en berekeningsvlakken, met het vermogen per m² | "Montagehal (2.66 W/m²)", "Opslagruimte (2.76 W/m²)", en "Montage hal 1…5", nog zes "Opslagruimte" (de vlakken) |
| `DLX_CONT` | de wanden als losse segmenten | 142 |
| `DLX_AUX` (tweede export) | het bereik van elke BEG-sensor: een cirkel van 64 segmenten, straal 15,0 / 15,3 / 15,9 m, met het middelpunt op de lijn | 16 cirkels, 2 per lijn; het middelpunt ligt 0 tot 911 mm naast de y van de rij |
| `DLX_CALC` (tweede export) | de berekeningsvlakken als losse segmenten (rechthoeken; de smalle zijn de werkvlakken langs de gangen) | 62 segmenten, 11 vlakken |
| `DLX_OBJ` (tweede export) | de objecten in de ruimte (stellingen) | 14 figuren |
| `DLX_RESKEY` (`ACAD_TABLE`) + `DLX_RESKEY_IDX` (tweede export) | de resultatentabel van de vlakken ("Werkvlak (Montage hal 5)" …) met het indexnummer in elk vlak | 11 |

Per rij (de modules met dezelfde y, gesorteerd op x): de tussenruimte tussen twee
modules is overal 1488 mm — DIALux verdeelt de armaturen gelijkmatig over de lijn —
dus "om en om" (patroon **half**), met een blindplaat van 1528 mm in het echte
systeem. Dat verschil telt op: **L1 heeft 25 modules en 24 blindplaten = 49 BU =
74,872 m**; muur tot muur is volgens de gebruiker 75,17 m (in de DXF 75,35 m op de
binnenkant van de wanden; de eerste module staat 535 mm van de linkerwand, de laatste
955 mm van de rechter). Sinds 10-12-2026 houdt de tool minstens 0,25 m vrij per kant
(was 0,5 m; sinds 15-12-2026 is 0,5 m de voorkeur met een let-op ertussen): 49 BU
laat in 75,17 m 149 mm per kant over, dus de tool zegt 47 BU (24
modules), of met het vinkje "bewust toegestaan" de 49 BU van de tekening met een
let-op — en met plug & play (2 × 25 cm profiel aan de koppen) past 49 BU ook met het
vinkje niet (75,372 m nodig). Precies het verschil tussen tekening en materiaallijst
dat de installateur in melding 1 op de bouw vond — nu vooraf te zien.
De Maximus staat telkens in een tussenruimte (op een blindplaat); op L1 in de
tussenruimtes 3, 31 en 45.

**De ruimtes en hun namen.** De 142 wandsegmenten van `DLX_CONT` aan elkaar geregen
op gedeelde eindpunten geven twee gesloten contouren: de montagehal (8 hoekpunten,
2 576 m², zwaartepunt (40 436, −17 870)) en de opslagruimte (12 hoekpunten, 2 451 m²,
zwaartepunt (42 088, −56 948)); de rest zijn de buitenwanden en losse stukken. De
tekst van `DLX_DESC` het dichtst bij dat zwaartepunt is "Montagehal (2.66 W/m²)" op
1 073 mm en "Opslagruimte (2.76 W/m²)" op 1 226 mm; elke andere tekst staat meer dan
4 m van een zwaartepunt. De elf andere teksten staan in het midden van een
berekeningsvlak van `DLX_CALC` (de segmenten eerst tot rechthoeken rijgen; de
vlakken zijn hier smalle stroken van 0,1 tot 0,2 m bij 36 m langs de gangen en de
werkvlakken bij de stellingen). De regel van de gebruiker klopt dus op de data: **de
ruimtenaam is de `DLX_DESC`-tekst in het zwaartepunt van de gesloten contour, de
andere teksten zijn de vlakken** — zonder keuzevenster.

**De wand die telt.** Loodrecht op de lijn: bij een horizontale rij de verticale
wand die de hoogte van de rij kruist, het dichtst bij de eerste en de laatste
module. Voor L5 (y −43 050, eerste module op x 15 888) is dat de verticale wand op
x 15 157 (van y −37 887 tot −53 556): 731 mm van de module. De hoek van de contour
links daarvan doet er niet toe.

**De sensoren.** Het middelpunt van elke cirkel van `DLX_AUX` hoort bij de rij met
de dichtstbijzijnde y. Langs de rij, in steken van module plus tussenruimte
(1 528 + 1 488 mm) vanaf de eerste module, valt het middelpunt op een blindplaat of
op een module: op L5 op de blindplaten 3 en 27, op L1 op 11 en 43; op L6 (16), L7
(2 en 30) en L8 (34) valt hij op een module, en dan hoort de sensor op de
dichtstbijzijnde blindplaat. Twee sensoren per lijn, zestien in totaal; de soort
(BM/BD/BS …) staat niet in de tekening.

## In welke vorm de tekening binnenkomt

1. **DXF uit DIALux — de vorm om op te bouwen.** De lichtadviseur exporteert hem
   zelf (DIALux Evo: exporteren als DXF); de tekening draagt de maten, de modules,
   de nood, het artikelnummer en de lijnnummers. Een lezer van een paar honderd
   regels vanilla JS, geladen van schijf via het bestandsveld zoals de PDF nu, past
   binnen de regels van de suite (`file://`, geen bibliotheek, geen netwerk). Groot
   bestand maar simpel: 2-puntspolylines, tekst, één tabel; in de browser in een
   fractie van een seconde te lezen.
2. **DXF uit een ander CAD-programma** (de installateur tekent zelf): dezelfde lezer,
   maar zonder de `DLX_`-lagen en de tabel. Dan herkent de tool op vorm en maat
   (figuren van 1528 mm breed in een rij; kleine blokjes ertussen; teksten "L" + cijfer)
   en vraagt de module aan de gebruiker. Tweede stap, als zo'n tekening zich aandient.
3. **PDF (vector)** blijft de weg die er al is, voor een werktekening van de installateur
   zoals 10160 (rode lijnen, gele symbolen). Niet verbreden voor DIALux: daar is de
   DXF beter (maten) en direct te krijgen.
4. **DWG — niet in de tool.** AC1032 (AutoCAD 2018) is binair met gecomprimeerde secties;
   er is geen bruikbare lezer in pure JavaScript. DIALux exporteert net zo goed DXF; wie
   alleen een DWG heeft, zet hem buiten de tool om (de gratis ODA File Converter). De
   tool zegt dat bij een `.dwg`.
5. **Schermafdruk (PNG)** — niet: geen maat, geen tekst, en de DXF is er.

## Wat de tool moet opleveren

Dezelfde documenten als nu (de bestellijst, de onderdelen per lijn, het
Installatieoverzicht met de pagina "Overzicht van de lichtlijnen"), vanaf de DXF:

- **"Tekening (DXF) inlezen"** naast de PDF-knop (of dezelfde knop, op de extensie).
  Heeft het project nog geen lijnen, dan maakt de tool ze: per rij modules met een
  label een lijn, met
  - de **lengte** muur tot muur, langs de rij gemeten op de wanden van `DLX_CONT`:
    aan elke kant de dichtstbijzijnde wand **loodrecht op de lijn** die de hoogte van
    de rij kruist (L5: de verticale wand op 731 mm van de eerste module, niet de
    hoek ervoor); vindt de tool aan een kant geen wand, dan de armatuurlijn plus de
    afstand van de andere kant, met een let-op;
  - het **nummer** = het label (L3 → Lijn 3), gezocht links van de rij op haar hoogte;
    zonder label de volgorde van boven naar beneden, en dat in het verslag;
  - de **invoer links** (de kant van het label), met "Spiegel" om te draaien;
  - de **module** uit de tabel: het artikelnummer van index 1 (`4090-L-HO`) als "code
    uit de lijst" — bestaat hij niet in `lichtlijn-data.js`, dan blijft de module leeg
    met de melding "kies de module", de tool verzint er geen;
  - het **patroon** uit de tussenruimtes: overal ≈ 1 BU (binnen 0,25 BU) is "half",
    ≈ 2 "derde", ≈ 3 "kwart"; anders "zelf vormgeven" met de modules op hun plek;
  - het **aantal modules** zoals getekend; de tool rekent de lijn na met de echte
    blindplaat van 1528 mm en de wandmarge, en zegt in het verslag of dat past
    ("DIALux tekent 25 modules met 1488 mm ertussen; met blindplaten van 1528 mm en
    0,25 m vrij per kant passen er 24"). De gebruiker beslist: minder modules, of de
    marge bewust uit;
  - **nood** op elke blindplaat waar een Maximus (index 2, of een figuur van
    `DLX_LUM 2`) in de tussenruimte staat;
  - de **ruimte**: de rij ligt in een gesloten contour van `DLX_CONT` (de segmenten
    aan elkaar geregen op gedeelde eindpunten); de naam is de tekst van `DLX_DESC`
    het dichtst bij het zwaartepunt van die contour, zonder het vermogen tussen
    haakjes ("Montagehal", "Opslagruimte") — de teksten in het midden van een
    rechthoek van `DLX_CALC` zijn de berekeningsvlakken en tellen niet mee. Lukt de
    contour niet, dan alles in één ruimte, te verdelen met het veld Ruimte, en dat in
    het verslag;
  - **sensoren** uit de middelpunten van de cirkels op `DLX_AUX`: elk middelpunt op
    de rij met de dichtstbijzijnde y, op de blindplaat waar het valt, of op de
    dichtstbijzijnde blindplaat als het op een module valt — met de melding
    "sensor van de tekening op blindplaat 16 gezet (stond op een module)". De soort
    staat niet in de tekening: de tool kiest met `kiesSensor()` zoals de chip
    "Sensor" en de PDF-lezer sinds 10-12-2026 — per lijn één master (de BEG Master,
    op een DALI-lijn de BEG Master DALI-2), de rest BEG Slave; de master op de
    cirkel het dichtst bij het midden van de lijn, zoals bij de lijst. Is de ruimte
    "samen geschakeld" (het vinkje bij de ruimte), dan één master in de ruimte.
    Alles blijft met de hand aanpasbaar. Zonder `DLX_AUX` (de eerste export) geen
    sensoren, en de lichtadviseur sleept ze erin, met "Zelfde lijnen erbij" één
    keer voor de gelijke lijnen van een ruimte.
- **Wat de tekening niet zegt, vult de gebruiker één keer in:** montage, aansluiting,
  blindplaat (kunststof/aluminium), en de module als de code niet in de data staat —
  voor alle lijnen tegelijk met "lijnen kiezen en samen bewerken" (8-12-2026).
- **Het verslag** boven de ruimtes, per lijn: lengte muur tot muur, de afstanden van
  de eerste en laatste module tot de wand, modules en blindplaten zoals getekend, nood,
  de sensoren en waar ze gezet zijn, de ruimte, en wat de tool anders rekent of nog
  mist. Alles wat de tool uit de tekening afleidt, zet hij als gewone waarde in de
  lijn, die de gebruiker daarna verandert zoals elke andere; de tekening schrijft
  niets vast.
- **Het overzicht** op het scherm en in de PDF: zoals nu, de tekening gaat mee in het
  projectbestand (de wanden als vlakken, de rijen als lijnen; niet de 7 782 segmenten).
- Heeft het project al lijnen, dan koppelt de DXF zoals de PDF nu: op de nummers, met
  het verslag van de verschillen.

Niet in deze opdracht: DXF van een ander CAD-programma zonder `DLX_`-lagen (stap 2
hierboven, als een voorbeeld er is), de PNG-weg, het terugschrijven van sensoren naar
de tekening.

## Bronnen

- De DXF van de opslaghal (bij de gebruiker; zie boven) en de DXF-export van 10160
  uit DIALux als die te krijgen is (de tweede tekenstijl, met sensoren). Voor de
  proeven in de repo: een kleine kunstmatige DXF in `tools/` met dezelfde lagen en
  twee rijen, zonder klantgegevens — zoals de kunstmatige PDF-pagina nu.
- De tabel `DLX_LUMKEY` in de DXF voor de artikelnummers; `lichtlijn-data.js` voor
  wat de tool ervan kent.
- De regels van de rekenkern (UNIT 1528 mm, KOP 250 mm, DOORVOER 540 mm, de wandmarge)
  blijven zoals ze zijn; de tekening levert alleen de invoer.

## Wat met de andere tools gedeeld wordt

Alles blijft in `lichtlijn.html`: `dxfLezen()` (de groepscodes naar entiteiten),
`dxfOntleden()` (rijen, Maximus, labels, wanden, ruimtes, de tabel) levert dezelfde
structuur als de PDF-lezer (lijnen, symbolen, labels, vlakken, vak), zodat
`werktekeningToepassen()`, het overzicht en de PDF-pagina niets van de bron hoeven te
weten. Nieuw is één stap ervoor: `lijnenUitTekening()` maakt de lijnen van het
project uit die structuur. Niets is gedeeld met de andere tools; `pdf-lib` blijft de
enige bibliotheek.

## Stappen

1. **De DXF-lezer:** HEADER, TABLES (lagen), ENTITIES (`POLYLINE`/`VERTEX`,
   `LWPOLYLINE`, `LINE`, `TEXT`, `MTEXT`, `INSERT`, `ACAD_TABLE`), met een proef op
   de echte DXF (buiten de repo, 8 004 entiteiten) en de kunstmatige in `tools/`.
2. **Ontleden:** de figuren uit de segmenten (gedeelde eindpunten), de rijen, de
   tussenruimtes, de Maximus per tussenruimte, de labels, de wanden, de gesloten
   contouren met hun zwaartepunt en naam, de vlakken, de cirkels van de sensoren,
   de tabel. Meten: 179 modules, 20 Maximus, 8 labels, 2 contouren (2 576 en
   2 451 m²), 16 sensoren, L1 muur tot muur 75 347 mm, eerste module 535 mm van
   links, L5 731 mm van de wand op x 15 157.
3. **Lijnen uit de tekening:** `lijnenUitTekening()` met het verslag en de knop;
   de controle van het aantal modules tegen de echte blindplaat.
4. **Docs en proeven:** `docs/lichtlijn.md` in beide lagen, elke regel één keer rood,
   `controleer-alles --pdf` groen; open punt 34 bijgewerkt.

## Klaar als

- het voorbeeld uit de tool komt als 8 lijnen in 2 ruimtes (Montagehal L1 t/m L4,
  Opslagruimte L5 t/m L8), lengtes muur tot muur, patroon half, 25/25/20/20/20/25/25/19
  modules zoals getekend met het verslag waar het niet past, 20 nood op de getekende
  plekken, 16 sensoren op de blindplaten van de cirkels (L5 op 3 en 27; L6, L7 en L8
  met de melding voor de sensor die op een module stond), module 4090-L-HO; na het
  kiezen van de sensorsoort en de montage
  een bestellijst en een boek — de verschillen met wat de binnendienst met de hand zou
  maken opgesomd en goedgekeurd;
- een `.dwg` geeft "Exporteer de tekening uit DIALux als DXF; een DWG kan de tool niet
  lezen" in plaats van een fout;
- de rekenregels (rijen uit figuren, patroon uit de tussenruimte, nood uit de Maximus,
  lengte uit de wand loodrecht op de lijn, de ruimte uit het zwaartepunt van de
  contour, de sensoren uit de cirkels met de verschuiving naar de blindplaat) staan
  als proef in
  `tools/controleer-logica.mjs` op de kunstmatige DXF, elk één keer bewust rood
  geweest;
- `docs/lichtlijn.md` in de twee lagen bijgewerkt; `node tools/controleer-alles.mjs
  --pdf` groen.

## Open vragen

1. L1: 49 BU (74,872 m) in 75,17 m muur tot muur laat 149 mm per kant over, minder
   dan de 0,25 m van 10-12-2026, en met plug & play-koppen (2 × 25 cm profiel) past
   het helemaal niet. Wat is de regel: 24 modules, het vinkje "bewust toegestaan"
   (zelfbouw), of tekent DIALux voortaan met 1528 mm tussenruimte? — lichtadviseur /
   binnendienst.
2. Komt er ook een DIALux-export van 10160 als tweede voorbeeld, in de tekenstijl van
   de installateur? — binnendienst.

Beantwoord op 10-12-2026 (niet meer open): de vorm (DXF uit DIALux), muur tot muur
tegen armatuurlijn (de afstand van het armatuur tot de muur is de marge), de blokjes
(altijd Maximus op een blindplaat), de invoer (links), de ruimtenamen (de tekst in
het zwaartepunt van de contour; de teksten in de vlakken zijn de berekeningsvlakken),
de wand (loodrecht op de lijn, ook bij L5), de sensoren (uit de middelpunten van de
cirkels van `DLX_AUX`, met een melding; het aantal en de plek blijven van de
lichtadviseur, alles met de hand aanpasbaar), de sensorsoort (standaard de BEG zonder
DALI, één master per lijn en de rest slave, op een DALI-lijn de DALI-master; samen
geschakeld één master per ruimte — sinds 10-12-2026 in de tool), de marge (minstens
0,25 m per kant, het liefst 0,5 m — 15-12-2026).
