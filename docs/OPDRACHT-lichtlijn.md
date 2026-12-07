# Opdracht: lichtlijn

*Opgesteld 1-12-2026 uit de vraag van de gebruiker en het rekenwerkboek van de
binnendienst (`docs/bronnen/lichtlijn/`). Er komt binnenkort een nieuw
lichtlijnsysteem; om het ontwerp van de tool alvast te kunnen beoordelen is hij
gebouwd op de **oude** lichtlijn (Pragmalux PRX-Line). Zie `docs/WERKWIJZE.md`, F.*

## Wat de binnendienst nu doet

Een lichtlijn wordt met de hand gerekend in `Lichtlijn_Materialen_V6.xlsm`: per lijn
(kolom L1 … L25, met verdieping en ruimte erboven) vult de binnendienst zelf de
aantallen in — draagprofielen van 1, 2 en 3 bouweenheden (BU, 1 BU = 1528 mm),
invoer en afdekking, montagemateriaal, de LED-modules (gekozen uit een verborgen
artikellijst van 295 codes), blindplaten en de blindplaten met sensor. Onderaan
staan controles: de BU van de profielen moet gelijk zijn aan de BU van modules plus
blindplaten, de lengte van de profielen aan die van modules plus blindplaten, en
het aantal montagepunten aan "lengte / 2 + 1". Een macro slaat het blad als PDF op.

Wat misgaat: alles is handwerk (het patroon om en om, de verdeling in profielen,
de montagepunten), een lijn die niet uitkomt valt pas op aan een rode check, en er
komt niets uit voor de installateur — geen tekening waar welke module, blindplaat,
sensor of noodmodule zit, geen volgorde van de profielen.

Het voorbeeld staat in `docs/bronnen/lichtlijn/`: het werkboek zonder beelden en
macro's (`Lichtlijn_Materialen_V6.xlsx`, door `tools/schoon-werkboek.py`), de
artikellijst als `artikellijst.csv`, het ingevulde voorbeeld als
`voorbeeld-berekening.csv` (ruimte A: twee lijnen van 25 BU om en om met drie
sensoren; ruimte B: één lijn van 16 BU met één module op twee blindplaten), en de
vijf kennisbladen uit het werkboek als jpg (sensor aan/uit, sensor DALI,
kortsluitvast, configuratie, montage-opties).

## Wat de tool moet opleveren

Voor de **installateur** en de binnendienst, in de **Distrilight**-huisstijl, zoals
het projectenboek van de railconfigurator:

1. voorblad;
2. **Bestelgegevens**: alle onderdelen van het project bij elkaar (artikelnummer,
   omschrijving, aantal);
3. **Onderdelen per ruimte**: dezelfde tabel per ruimte, met de lijnen die erin
   liggen;
4. **Installatieoverzicht per lijn**: de lijn getekend van invoer tot afdekking,
   elke positie genummerd (module, module met nood, blindplaat, blindplaat met
   sensor, fase-onderbreking, middenvoeding), de draagprofielen in volgorde met
   hun lengte, de montagepunten, en een tabel "Opbouw van de lijn" met per positie
   de afstand vanaf het begin, wat er zit en het artikelnummer;
5. het familieblad van de PRX-Line (`presenters/lichtlijn-prxline.js`) en de vaste
   achterpagina's.

De gebruiker vult in (of laadt de lijst "Materialen per lijn" in, waaruit de tool
ruimtes, lijnen, modules, sensoren en montage haalt en elke lijn narekent): de
projectgegevens; de ruimtes, met per ruimte de lijnen
(de nummering loopt door: bedrijfshal 1 lijn 1 t/m 4, bedrijfshal 2 lijn 5 t/m 11);
per lijn hoeveel identieke lijnen er zijn, de beschikbare lengte, het patroon (vol, om en om, 1 armatuur op
2 blindplaten, 1 op 3), de module (kelvin, bundel, opaal, HO, DALI), de aansluiting
(plug & play met invoer en afdekking, of zelfbouw met feed-in en afsluitkap), de
montage (opbouw, ketting 2 m, staalkabel 2 of 4 m, met verstelbare beugel en
damwandhaak) en het soort blindplaat. Daarna **sleept** hij nood op een armatuur (de
noodvariant van de module) of op een blindplaat (blindplaat + Maximus) en een
sensor (Esylux Basic, Esylux DUO DALI, Esylux Slave, BEG Master / Master DALI-2 /
Slave voor grote hoogte) op een blindplaat, en een fase-onderbreking of middenvoeding tussen twee posities.

De tool leidt af: het aantal BU dat in de lengte past, met aan beide kanten
0,5 m vrij van de muur (minder is een fout, alleen met een bewust vinkje toe te
staan; aan beide uiteinden altijd een armatuur, dus het aantal is 1 modulo de
patroonlengte), de werkelijke lengte
en wat er overblijft, de verdeling in profielen van 3 → 2 → 1 BU per stuk tussen de
onderbrekingen, de artikelcodes van modules met en zonder nood, de blindplaten,
de montagepunten (minstens één per 2 m, dus ⌈lengte / 2⌉ + 1) en het
montagemateriaal per punt, en de waarschuwingen (middenvoeding vanaf 50 m, te
veel modules per sensor, DALI-sensor op een niet-DALI lijn, slave zonder master,
een noodvariant die niet in de artikellijst staat).

Wat er **niet** in komt: de UO/Highlum-modules van 2039 mm en de blindplaten van
505 en 1015 mm (de regels voor hun combinaties zijn alleen als twee tekeningen
bekend), de kortsluitvastheid per automaat (alleen als noot), een lichtberekening,
prijzen.

## Bronnen

- `docs/bronnen/lichtlijn/artikellijst.csv` → `lichtlijn-data.js` via
  `node tools/maak-lichtlijn-data.mjs` (`controleer-suite.mjs` bewaakt de
  vingerafdruk). Een code die er niet in staat bestaat voor de tool niet.
- De kennisbladen uit het werkboek (jpg) voor de regels: "iedere 2 meter min. 1
  ophangbeugel (lengte/2 + 1)", "middenvoeding v.a. 50 m", "max. armaturen per
  sensor 60 W: 10 stuks / 115 W: 5 stuks, max. 600 W per sensor", "bij modules met
  noodverlichting een extra montagekit vanwege het gewicht" (familieblad).
- Het familieblad `presenters/lichtlijn-prxline.js` (al in de repo).
- Project 10160 (december 2026): de materialenlijst van de binnendienst
  (`voorbeeld-materialen-per-lijn.xlsx`, de bron van de Excel-import) en de
  werktekening van de installateur (`voorbeeld-werktekening.pdf`, de bron van het
  inlezen van de tekening: rode lijnen, gele armatuursymbolen, labels L1 t/m L17,
  geen maten).

## Wat met de andere tools gedeeld wordt

`pdf-huisstijl.js` (voorblad, kopbalk, tabellen), `project-opslag.js` (opslaan,
Ctrl+S, de balk bij het heropenen), `melding.js`, `info-teken.js`,
`presenters-data.js` + `presenters/` (het familieblad en de achterpagina's),
`pdf-verkleinen.js` (het boek onder 10 MB). Nieuw en alleen van deze tool:
`lichtlijn-data.js` en de rekenkern in `lichtlijn.html`.

## Klaar als

- het voorbeeld uit `docs/bronnen/lichtlijn/voorbeeld-berekening.csv` uit de tool
  komt zoals het met de hand gemaakt is, met de verschillen opgesomd in
  `docs/lichtlijn.md`;
- de rekenregels als proef in `tools/controleer-logica.mjs` staan, elk één keer
  bewust rood geweest;
- de tabbladenrij in elke pagina het tabblad Lichtlijn als `in-ontwikkeling` heeft
  (werkt, maar wacht op het nieuwe systeem);
- `docs/lichtlijn.md` bestaat in de twee lagen van `docs/WERKWIJZE.md` (B);
- `node tools/controleer-alles.mjs --pdf` groen.

## Open vragen

Zie `docs/OPEN-PUNTEN.md`, lichtlijn: de afronding van de montagepunten (het
werkboek rondt 20,35 af naar 20, de tool naar boven naar 21), wat de "extra
montagekit" bij een noodmodule precies is, de UO-modules, en het nieuwe systeem
zelf (artikellijst en regels).
