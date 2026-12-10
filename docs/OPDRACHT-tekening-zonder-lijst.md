# Opdracht: de lichtlijn uit de tekening alleen (zonder de lijst "Materialen per lijn")

*Plan van 10-12-2026, op de vraag van de gebruiker: "ik wil voor de lichtlijnen dat
hij ook het overzicht al kan maken zonder Excel, enkel gebaseerd op de screenshot of
DWG". Uit te voeren met: "Voer docs/OPDRACHT-tekening-zonder-lijst.md uit." Zie
`docs/WERKWIJZE.md`, F; de huidige tekening-lezer staat in `docs/lichtlijn.md`.*

## Wat de binnendienst nu doet

Vandaag begint een lichtlijnproject in de tool met de lijst "Materialen per lijn" uit
Excel: die geeft de ruimtes, de lijnen, de lengtes, de module, het patroon, nood en
sensoren. De werktekening (PDF) komt daarna en koppelt op de nummers L1, L2, … aan
die lijnen. Zonder de lijst koppelt de tekening nergens aan: de nummers blijven grijs
en er valt niets te kiezen (zoals de gebruiker zag op 9-12-2026).

Bij een nieuw project is er vaak **alleen een tekening**: de installateur of de
lichtontwerper tekent de lijnen in CAD, met de blindplaten (en de Maximus-nood erop)
als blokjes. De lijst wordt dan pas gemaakt — met de hand, vanaf de tekening. Dat is
het werk dat de tool over moet nemen: van de tekening naar de lijnen, de bestellijst
en het overzicht, in één keer.

Het **echte voorbeeld** ligt in `docs/bronnen/lichtlijn/`:
`reefman-opslaghal-tekening.png` (project LB12343KL, de schermafdruk van de DWG).
Twee ruimtes: boven de montagehal (L1 t/m L4), onder de opslagruimte (L5 t/m L8).
Elke ruimte vier lijnen; de lijnen zijn gestreept getekend; de blokjes zijn de
blindplaten met de Maximus ertussen, om en om met de armaturen (patroon "half");
sensoren staan niet op de tekening en moeten in de tool nog geplaatst worden. Het
DWG zelf (`LB12343KL - Reefman - Opslaghal - lichtlijn.dwg`, AutoCAD 2018, AC1032)
ligt niet in de repo: zie hieronder waarom de tool het niet leest.

## In welke vorm de tekening binnenkomt

Vier vormen zijn bekeken; de volgorde is de aanbeveling.

1. **DXF (tekst, "AutoCAD 2000/2010 DXF") — de vorm om op te bouwen.** Elke CAD
   slaat een tekening met één handeling als DXF op ("Opslaan als" → DXF). Het is een
   tekstbestand met de echte coördinaten (in de eenheid van de tekening, `$INSUNITS`,
   meestal mm), de lagen, de lijntypes (gestreept), de teksten (L1 t/m L8) en de
   blokken (`INSERT` van een blok "blindplaat" of "Maximus"). Een lezer van een paar
   honderd regels vanilla JS, geladen van schijf via het bestandsveld (zoals de PDF nu),
   past binnen de regels van de suite: `file://`, geen bibliotheek, geen netwerk. De
   lengtes zijn **echte maten**, dus de tool hoeft niet te schatten.
2. **PDF (vector) — de tweede vorm, met de bestaande lezer.** De tool leest al een
   werktekening als PDF, maar herkent lijnen op kleur (rood) en armaturen op geel, zoals
   op 10160 getekend. Deze tekening is anders: zwarte gestreepte lijnen en blokjes. De
   lezer kan daar breder in worden (gestreept lijntype aan de hand van de lengte en de
   herhaling van de streepjes, de blokjes als kleine gesloten vierkanten, het label Lx
   aan het begin). Nadeel: een PDF heeft **geen maat**; de schaal moet van een getekende
   maatlijn komen of van één maat die de gebruiker intypt ("de hal is 48,0 m breed").
3. **DWG — niet in de tool.** Het bestand van dit project is AC1032 (AutoCAD 2018):
   een binair formaat met gecomprimeerde secties, waarvan de specificatie onvolledig
   is. Er bestaat geen bruikbare lezer in pure JavaScript; de bibliotheken die het
   kunnen (LibreDWG, de ODA-converter) zijn programma's op een laptop, geen
   `<script src>`. Wie alleen een DWG heeft, laat hem door de tekenaar als DXF opslaan,
   of zet hem zelf om met de gratis ODA File Converter — buiten de tool.
4. **Schermafdruk (PNG) — als laatste redmiddel, later.** Rechte gestreepte lijnen zijn
   in een canvas te vinden, maar de labels niet (geen tekstherkenning zonder netwerk),
   de blokjes onzeker, en er is geen maat. Het zou een invoer worden waarbij de
   gebruiker de nummers en één maat zelf toevoegt. Niet in deze opdracht; wel als de
   DXF in de praktijk niet te krijgen blijkt.

**Eerste vraag aan de installateur/tekenaar dus: kun je de tekening ook als DXF
leveren?** Zo ja, dan is dit de weg; de PDF-weg blijft als tweede voor wie alleen een
PDF heeft.

## Wat de tool moet opleveren

Dezelfde documenten als nu (de bestellijst, de onderdelen per lijn, het
Installatieoverzicht met de pagina "Overzicht van de lichtlijnen"), maar dan **vanaf
de tekening**:

- **De lijnen uit de tekening.** Een knop "Lijnen uit de tekening maken" (alleen als
  het project nog geen lijnen heeft, anders koppelt de tekening zoals nu): per getekende
  lijn met een label een lijn in het project, met
  - de **lengte** uit de coördinaten (DXF) of uit de schaal (PDF), als getekende lengte
    muur tot muur — met de 0,5 m wandmarge van de tool erover, tenzij de tekenaar al
    de armatuurlijn tekent (open vraag 1);
  - het **nummer** = het label (L3 → Lijn 3), de **invoer** aan de kant van het label
    (open punt 31 blijft; "Spiegel" draait hem om);
  - de **ruimte**: de gesloten contour waar de lijn in ligt (de wanden op de
    wandlaag) wordt "Ruimte 1, 2, …"; de gebruiker hernoemt (Montagehal, Opslag). Lukt
    de contour niet, dan komt alles in één ruimte en verdeelt de gebruiker (dat kan al:
    het veld Ruimte bij de lijn);
  - het **patroon** uit de blokjes: de blokjes zijn de blindplaten; hun steek gedeeld
    door 1528 mm (één BU) zegt of het "half" (om en om), "derde" of "kwart" is, en als
    het niet uitkomt wordt het "zelf vormgeven" met de blokjes als blindplaten en de rest
    armatuur;
  - **nood** op elk blokje dat een Maximus-blok is (DXF: de bloknaam; PDF: het symbool),
    anders op geen enkel, met een let-op "nood niet van de tekening gelezen";
  - **sensoren**: niet van de tekening (ze staan er niet op). De lijn krijgt er geen; de
    gebruiker sleept ze erin — met "Zelfde lijnen erbij" één keer voor de vier gelijke
    lijnen van een ruimte.
- **Wat de tekening niet zegt, vult de gebruiker één keer in:** de module (kelvin,
  bundel, opaal, DALI, HO/UO), de montage, de aansluiting en de blindplaat. De tool
  verzint die niet: een lijn zonder module telt niet mee, precies als nu, en het verslag
  zegt "kies de module voor de 8 lijnen". De gebruiker kiest alle lijnen (Ctrl+klik of
  "Zelfde lijnen erbij") en zet de module in de lijneditor voor allemaal tegelijk — dat
  is wat "lijnen kiezen en samen bewerken" van 8-12-2026 hiervoor klaarzet.
- **Het verslag** boven de ruimtes, per lijn: lengte, ruimte, patroon, aantal
  blindplaten en nood zoals gelezen, en wat nog ontbreekt. Een tekening zonder labels
  nummert van links naar rechts en van boven naar beneden, en zegt dat.
- **Het overzicht** op het scherm en in de PDF: zoals nu, met de lijnen zoals ze in het
  project staan; de tekening gaat mee in het projectbestand.

Niet in deze opdracht: de PNG-weg, het lezen van maatlijnen in een PDF, en het
tekenen van de sensoren terug in de CAD-tekening.

## Bronnen

- De DXF van dit project (te vragen aan de tekenaar) → `docs/bronnen/lichtlijn/`,
  naast de schermafdruk; en de DXF van 10160 als tweede voorbeeld, zodat de lezer
  op twee tekenstijlen gemeten wordt.
- De tekenconventie van de tekenaar: de naam van de laag van de lichtlijnen, van de
  wanden, en van de blokken (blindplaat, Maximus). De lezer mag daar niet van
  afhangen (een andere tekenaar kiest andere namen) — hij herkent op vorm en maat en
  gebruikt een naam alleen als hij die vindt — maar het voorbeeld zegt waar hij op
  moet letten.
- De regels van de rekenkern (UNIT 1528 mm, KOP 250 mm, DOORVOER 540 mm, de wandmarge)
  blijven zoals ze zijn; de tekening levert alleen de invoer.

## Wat met de andere tools gedeeld wordt

Alles blijft in `lichtlijn.html`: de DXF-lezer (`dxfLezen()`, `dxfOntleden()`) levert
dezelfde structuur als de PDF-lezer (`werktekeningLezen()` → `werktekeningOntleden()`:
lijnen, symbolen, labels, vlakken, vak), zodat `werktekeningToepassen()`, het overzicht
en de PDF-pagina niets hoeven te weten van de bron. Nieuw is één stap ervoor:
`lijnenUitTekening()` maakt de lijnen van het project uit die structuur; daarna loopt
alles als bij een tekening op een project uit de lijst. Niets hiervan is gedeeld met de
andere tools; `pdf-lib` blijft de enige bibliotheek.

## Stappen

1. **De bron binnenhalen:** de DXF van LB12343KL (en van 10160) in
   `docs/bronnen/lichtlijn/`, met de antwoorden op de open vragen hieronder.
2. **De DXF-lezer:** de secties HEADER (`$INSUNITS`), TABLES (lagen) en ENTITIES
   (LINE, LWPOLYLINE, POLYLINE, TEXT, MTEXT, INSERT, CIRCLE), naar de structuur van de
   PDF-lezer; proeven op de echte DXF en op een kleine kunstmatige (zoals nu de
   kunstmatige PDF-pagina). Meten: de lengte van L1 tegen de maat in CAD.
3. **Lijnen uit de tekening:** `lijnenUitTekening()` met ruimte, lengte, patroon en
   nood; het verslag; de knop. Meten op het voorbeeld: 8 lijnen, 2 ruimtes, patroon
   half, het aantal blindplaten per lijn tegen de tekening geteld.
4. **De PDF-weg verbreden:** gestreepte zwarte lijnen en blokjes herkennen, de schaal
   uit één ingetypte maat; dezelfde proeven op de PDF-export van dezelfde tekening.
5. **Docs en proeven:** `docs/lichtlijn.md` in beide lagen, elke regel één keer rood,
   `controleer-alles --pdf` groen; de open punten bijgewerkt.

## Klaar als

- het voorbeeld (`reefman-opslaghal-tekening.png`, straks de DXF) uit de tool komt als
  8 lijnen in 2 ruimtes met de lengtes van de tekening, patroon half, nood op de
  blokjes, en na het kiezen van de module en het slepen van de sensoren een
  bestellijst en een boek — de verschillen met wat de binnendienst met de hand zou
  maken opgesomd en goedgekeurd;
- een DWG geeft de melding "Sla de tekening op als DXF (of PDF); een DWG kan de tool
  niet lezen" in plaats van een fout;
- de rekenregels (lengte uit coördinaten, patroon uit de steek van de blokjes, de
  ruimte uit de contour) staan als proef in `tools/controleer-logica.mjs`, elk één keer
  bewust rood geweest;
- `docs/lichtlijn.md` in de twee lagen bijgewerkt; `node tools/controleer-alles.mjs
  --pdf` groen.

## Open vragen

1. Is de getekende lijn de maat **muur tot muur** of al de **armatuurlijn** (waar de
   0,5 m per kant al vanaf is)? — installateur / tekenaar.
2. Kan de tekenaar **DXF** leveren (en in welke eenheid: mm?), of alleen DWG/PDF? —
   installateur / tekenaar.
3. Zijn de blokjes **altijd** blindplaten met een Maximus, of soms een kale blindplaat?
   Staat dat als apart blok in de tekening? — tekenaar.
4. Aan welk eind zit de **invoer** (open punt 31)? — binnendienst / installateur.
5. Hoeveel **sensoren** per lijn en waar: komt dat van de lichtberekening, of kiest de
   binnendienst dat (de regel "hoogstens 10 modules per sensor" van de tool)? —
   binnendienst.
6. Hoe heten de **ruimtes** in de tekening (staat de naam als tekst in de contour, zoals
   "Montagehal")? Dan kan de tool hem overnemen. — tekenaar.
