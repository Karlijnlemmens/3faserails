# Handleiding Lichtlijn PRX V1.1 (03-2025, Pragmalux) — wat erin staat

De installatiehandleiding van de fabrikant (5 bladzijden), aangeleverd door de binnendienst
op 17-12-2026 met de opdracht: "Ik wil dat alle info die in de tool gegeven wordt in lijn
is met wat er in de handleiding staat." Het PDF-bestand zelf staat niet in de repo (een
document van de fabrikant); dit zijn de feiten eruit die de tool gebruikt of tegen de
tool zijn gelegd, met de bladzijde. Wat tussen aanhalingstekens staat, staat er letterlijk.

## Blz. 1 — de producten

| module | W | Ta °C | PF | aanloopstroom (mA) | kg |
|---|---|---|---|---|---|
| PRX-Line 1500 60-32W | 32-60 | -20~+50 | ≥0,95 | 350 | 1,9 |
| idem Nood | 32-60 | 0~+50 | ≥0,95 | 350 | 2,3 |
| 1500 60W DALI | 60 | -20~+50 | ≥0,98 | 350 | 1,9 |
| idem Nood | 60 | 0~+50 | ≥0,98 | 350 | 2,3 |
| 1500 HO 75-22W | 22-75 | -20~+50 | ≥0,98 | 350 | 1,9 |
| idem Nood | 22-75 | 0~+50 | ≥0,98 | 350 | 2,3 |
| 1500 HO 75W DALI | 75 | -20~+50 | ≥0,98 | 350 | 1,9 |
| idem Nood | 75 | 0~+50 | ≥0,98 | 350 | 2,3 |
| 2039 UO 115-83W | 115-83 | -20~+50 | ≥0,95 | 750 | 2,6 |
| idem Nood | 115-83 | 0~+50 | ≥0,95 | 750 | 3,0 |
| 2039 UO 110W DALI | 115 (zo in de tabel) | -20~+50 | ≥0,90 | 700 | 2,6 |
| idem Nood | 115 | 0~+50 | ≥0,90 | 700 | 3,0 |

Alle modules IP40, IK02, 220-240 V, 50/60 Hz, Ra ≥ 80. Lengte: 60 W en 75 W 1528 mm,
115 W en 110 W 2039 mm.

**Elektrische specificaties** (230 V) en **maximaal aantal drivers op automaat** — in de
tool `DRIVERS` in `lichtlijn.html`, letterlijk nagelopen door `tools/controleer-logica.mjs`:

| | 60W | 60W DALI | 75W | 75W DALI | 115W | 110W DALI |
|---|---|---|---|---|---|---|
| aanloopstroom Ipeak (A) | 30 | 20,9 | 19 | 25 | 56,4 | 5,1 |
| aanloopstroom Twidth (µs, op 50 % Ipeak) | 200 | 192 | 280 | 230 | 132 | 760 |
| type B 10 A | 12 | 18 | 15 | 12 | 7 | 10 |
| type B 16 A | 19 | 29 | 24 | 20 | 12 | 16 |
| type C 10 A | 20 | 30 | 24 | 20 | 12 | 16 |
| type C 16 A | 32 | 49 | 40 | 34 | 20 | 27 |

**Onderdelen** (nummer in de handleiding, naam, code): 2 Trunking 1528 1BU 1027685;
3 Trunking 3056 2BU 1027692; 4 Trunking 4584 3BU 1027708; 5 Feed-In-Box 250 mm 1027715;
6 End-Box 250 mm 1027722; Through-Box 540 mm 1007458-M1; Middle Feed-In 540 mm
1007472-M2; 7 End-Cap 1006406; 8 Feed in (kabel) 1006376; 9 Feed out (kabel) 1006390;
10 Ceiling mount bracket 1006413; 11 Ceiling mount bracket + hook 1006451; 12 idem + hook
4 cm correction 1044965; 13 Suspension Kit Chain 2 m 1006444; 14/15 Suspension Kit Steel
Wire 2 m 1006420 / 4 m 1006437; KDW hook 1024783; 16 3 Phase Track 1500 1BU 1006307;
17 Blind Cover 1500 1BU 1006314; 18 Blind Cover 1015 1006321; 19 Blind Cover 505 1036342;
20 Aluminium Blind Cover 1500 1BU 1005065.

## Blz. 2 — installatie

- Begin van de lijn: "Optie 1: 5 Feed-In-Box (Standaard)"; "Optie 2: 7 + 8 Eindkap + Kabel".
- Eind van de lijn: "Optie 1: 6 End-Box"; "Optie 2: 7 Eindkap"; "Optie 3: 6 + 9 End-Box +
  Kabel" (de feed-out, om door te lussen naar de volgende lijn).
- "LET OP! Minimaal 1 installatiepunt per 2,3 meter!"
- "LET OP! Indien de module wordt geleverd met een Noodpakket is een extra punt verplicht!"
- De figuur: van de kop van de lijn tot het eerste ophangpunt "50-500mm", daarna
  "max. 2300mm" tussen de punten. Het andere eind staat niet in de figuur.
- Stap 2A plafondbeugel 1006413; 2B ophangset ketting 1006444; 2C ketting + KDW-haak
  1024783 op een damwand; 2D staaldraad 1006420 (2 m) / 1006437 (4 m).

## Blz. 3 — de module

- Stap 6: "Selecteer Fase L1/L2/L3" — de fase kies je op elke module.
- Stap 7B: één montagerichting; de sticker op de module wijst de netzijde aan.
- Fabrieksinstelling dipswitch: 60 W/48 W 1:OFF 2:OFF; 115 W 1:ON 2:ON; 75 W (HO) 1:ON 2:ON 3:ON.
- Lumen bij de hoogste stand (lens 3K / lens 4-6K, opaal 3K / opaal 4-6K): 60 W 8418 / 9150,
  7650 / 8235; 75 W (HO) 12200 / 12990, 11346 / 12081; 115 W 17000 / 18000, 15300 / 16200.
  Bij de laagste stand: 60 W (32 W) 4489 / 4880; 75 W (22 W) 3840 / 4295, 3571 / 3994;
  115 W (83 W) 13000 / 13800.

## Blz. 4 — aansluiten

- 8A Feed-In-Box 1027715 (standaard); 8B Eindkap 1006406 + Feed-In-Kabel 1006376.
- 8C Through-Box 1007458-M1: "Stroomonderbreker / Groep 1" en "Power / Groep 2" — het
  tweede deel van de lijn wordt apart gevoed.
- 8D Middle Feed-In 1007472-M2: "Power / Groep 1" naar de ene kant, "Power / Groep 2"
  naar de andere.
- 9A End-Box 1027722; 9B Eindkap 1006406: "LET OP! Eindconnector moet worden verwijderd!"

## Blz. 5 — het noodpakket

220-240 V, ±600 lm, LiFePo4 3000 mAh, **"1 uur" nominale duur**, laden ≥ 16 uur (de
handleiding zegt ook "> 12 uur" voor de nominale duur), zelftest (functietest elke 30
dagen, autonomietest elke 180 dagen), batterij na 4 jaar vervangen, 0~+50 °C. Schema: N,
L1, L2, L3 en een ongeschakelde fase als nood-L.

## Wat de tool ermee doet (17-12-2026)

- Montagepunten: de regel van blz. 2 (`MONTAGE_KOP_MIN`, `MONTAGE_KOP_MAX`,
  `MONTAGE_TUSSEN_MAX`), plus één per module met noodpakket.
- Zelfbouw: aan het begin eindkap + feed-in-kabel, aan het eind een eindkap — twee
  eindkappen; in de PDF de eindconnector van stap 9B.
- Automaat: per voedingsgroep het aantal drivers tegen de tabel van blz. 1, alleen als
  het nodig is. De lengte van de draagrail per automaat staat niet in de handleiding; die
  komt van het kennisblad Kortsluitvast van Distrilight (`kortsluitvast.jpg`: B16 94,74 m,
  C16 68,76 m; draagprofiel, in BU: 62 BU en 45 BU) en sluit per voedingsgroep een
  automaat uit waarop de rail niet kortsluitvast is. De B10 en de C10 staan er niet op;
  de tool leidt zelf af dat ze minstens 94,74 m houden (hun aanspreekstroom, volgens de
  Icm-tabel van het kennisblad 5 × In bij B en 10 × In bij C, ligt niet boven de 120 A
  kortsluitstroom die het blad bij 94,74 m geeft), en zegt "(afgeleid)" (open punt 45).
  Langer zegt het kennisblad niets: dan noemt de tool het onbekend en raadt ze aan eerst
  te splitsen. De tool zegt erbij dat dat het kennisblad is.
- Doorlussen: de feed-out komt uit de End-Box van de lijn ervoor (blz. 2, eind optie 3);
  eindigt die lijn op een eindkap, of is er geen lijn ervoor, dan een let-op.
- Niet in de tool veranderd, voorgelegd: de omschrijvingen in de artikellijst die van de
  handleiding afwijken (de noodvarianten "3h" tegen "1 uur", enkele lumenwaarden) — zie
  `docs/OPEN-PUNTEN.md`.

## De artikellijst naast de handleiding (17-12-2026)

Niet veranderd in de tool (de omschrijvingen zijn de data van de binnendienst, ze lopen via
de data-ronde); voorgelegd in `docs/OPEN-PUNTEN.md` (38, 39).

**Noodduur.** De handleiding: "1 uur". De lijst: "noodverlichting 3h 600lm" bij de 60 W- en
UO-noodvarianten (-N, 88 codes) en twee HO-varianten (-PN); "1uur" / "1 uur" bij de andere
HO-noodvarianten (-NA, -TN, 60 codes).

**Lumen** — de hoogste (en laagste) waarde in de omschrijving tegen de tabel van blz. 3 bij
dezelfde lichtkleur en optiek (DALI: alleen de hoogste stand). Alleen de groepen die afwijken:

| module | lijst | handleiding | codes |
|---|---|---|---|
| 60 3K lens | 8235 | 8418-4489 | 1: 30120-L |
| 60 3K lens | 8500 | 8418-4489 | 1: 30D25-L |
| 60 3K lens | 9150 | 8418-4489 | 4: 3030-L, 3060-L, 3090-L, 3015-L |
| 60 4-6K lens | 8235 | 9150-4880 | 2: 40120-L, 50120-L |
| 60 4-6K lens | 8235-4392 | 9150-4880 | 1: 65120-L |
| 60 DALI 3K lens | 8235 | 8418 | 1: 30120-L-DA |
| 60 DALI 3K lens | 8500 | 8418 | 1: 30D25-L-DA |
| 60 DALI 3K lens | 9150 | 8418 | 4: 3030-L-DA, 3060-L-DA, 3090-L-DA, 3015-L-DA |
| 60 DALI 4-6K lens | 8235 | 9150 | 3: 40120-L-DA, 50120-L-DA, 65120-L-DA |
| HO 3K lens | 12000-3520 | 12200-3840 | 6: 30120-L-HO, 3015-L-HO, 3030-L-HO, 3060-L-HO, … |
| HO 3K opaal | 11400-3345 | 11346-3571 | 1: 30120-O-L-HO |
| HO 4-6K lens | 12900-3785 | 12990-4295 | 19: 40120-L-HO, 4015-L-HO, 4030-L-HO, 4060-L-HO, … |
| HO 4-6K opaal | 11850-3475 | 12081-3994 | 3: 40120-O-L-HO, 50120-O-L-HO, 65120-O-L-HO |
| HO DALI 3K lens | 12000-3520 | 12200 | 6: 30120-L-DA-HO, 3015-L-DA-HO, 3030-L-DA-HO, 3060-L-DA-HO, … |
| HO DALI 3K opaal | 11400-3345 | 11346 | 1: 30120-O-L-DA-HO |
| HO DALI 4-6K lens | 12900-3785 | 12990 | 18: 40120-L-DA-HO, 4015-L-DA-HO, 4030-L-DA-HO, 4060-L-DA-HO, … |
| HO DALI 4-6K opaal | 11850-3475 | 12081 | 3: 40120-O-L-DA-HO, 50120-O-L-DA-HO, 65120-O-L-DA-HO |
| UO 4-6K lens | 18000-14000 | 18000-13800 | 12: 40120-UO-L, 4030-UO-L, 4060-UO-L, 4090-UO-L, … |
| UO DALI 3K lens | 16400 | 17000 | 4: 30120-UO-L-DA, 3030-UO-L-DA, 3060-UO-L-DA, 3090-UO-L-DA |
| UO DALI 4-6K lens | 17500 | 18000 | 12: 40120-UO-L-DA, 4030-UO-L-DA, 4060-UO-L-DA, 4090-UO-L-DA, … |

Twee kanttekeningen bij die vergelijking: de 110 W DALI (UO) staat niet als eigen rij in de
lumentabel — bij 700 mA (107 W) geeft de handleiding 16000 / 17000, de lijst zit met 16400
/ 17500 tussen 107 en 115 W in; en de optiek D25 (30D25-L) staat niet in de tabel, hier
naast de lens gelegd. Gemeten met een script over alle 145 modules zonder nood in
`lichtlijn-data.js`.
