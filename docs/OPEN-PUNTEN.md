# Open punten

*Alles wat de tools nog niet zeker weten, op één plek. Per punt: welke tool, wat de
vraag is, wie hem kan beantwoorden, en wat de tool intussen doet. Een antwoord haalt
de regel hier weg en wordt een wijziging met een proef in de tool (zie
`docs/WERKWIJZE.md`, C). Bijgehouden sinds 1-12-2026; de punten hieronder zijn
verzameld uit de docs en uit "Nog vast te leggen" in de code.*

| nr | tool | vraag | wie | intussen |
|---:|---|---|---|---|
| 1 | bandrasters | Strookmaten voor EU (Opaal/Microprismatisch): leeg in de lijst | R&D | geen voorstel, velden leeg |
| 2 | bandrasters | De 30 mm minimale ruimte: rondom elke strook of alleen aan de buitenranden? En de minimale ruimte voor EU (Ledil) en Optic ("??" in de lijst) | Quenn, Elise | waarschuwing onder de strookvelden, blokkeert niets |
| 3 | bandrasters | Flexcore 21/39W = 815 mm: "R&D check" in de lijst | R&D | de maat staat erin, met de noot erbij |
| 4 | bandrasters | Wattage en lumen per basisarmatuur | R&D | de oude rendementsberekening, gemarkeerd "indicatief" |
| 5 | bandrasters | Combinaties die niet in de tabel staan (3 of 4 buizen van 120/150 cm, 2 van 90 cm) | team | geen voorstel |
| 7 | bandrasters | Gelden manueel/zelftest, brandduur en DALI ook bij centrale noodverlichting? | team | de vervolgvragen worden altijd gesteld |
| 8 | bandrasters | "Opbouw" is zowel een plafondtype als een montagekeuze | team | beide bestaan naast elkaar |
| 9 | bandrasters | Wat de special-opties van het plenum zijn, en wat de afmeting van een plenum precies beschrijft (breedte × hoogte? per kant?) | Jose, Christophe | vrij tekstveld voor special; zijde als keuze, afmeting als vrij veld in mm |
| 10 | railtool | Configuratie C: de presenter drukt "1.1 kVA" waar drie fasen bij 16 A ongeveer 11 kVA zouden zijn | Pragmalux | de tekst noemt geen vermogen voor C ("230/400 V · max. 16 A per fase") |
| 11 | railtool | Multi-adapter 3-fase + 400V aftakking (ao02): waarvoor we hem inzetten | binnendienst / Pragmalux | "Nog vast te leggen" in de uitleg |
| 12 | railtool | Schuko-adapter (ao03): de maximale belasting per adapter | Pragmalux | "Nog vast te leggen" in de uitleg |
| 13 | railtool | DALI Rail Adapter 103mm (ao07): op welke rail hij hoort; geen maatschets | Pragmalux | "Nog vast te leggen", controleer voor het meebestellen |
| 14 | railtool | Trekontlasting 2001473/2001466 (ao10): waarin die verschilt van de brug 2001947 en wanneer we welke leveren | binnendienst | "Nog vast te leggen" in de uitleg |
| 15 | railtool | 1-fase inbouwrail: afdekplaat voor een verstelbare hoek — de handleiding zegt er niets over | Nordic / Pragmalux | de tool voegt er geen toe en waarschuwt |
| 16 | railtool | 1-fase rail: de losse pendeldelen zijn *waarschijnlijk* SKB 34-1/-2/-3, SKB 30 en SPW 1 (afgeleid uit codes en omschrijvingen) | Pragmalux | de uitleg beschrijft wat elk deel doet, geen typenaam |
| 17 | railtool | Geen familieblad voor de 1-fase rail | Pragmalux | het 3-fase blad blijft uit het boek bij een 1-fase project |
| 18 | armaturenboek | Olivia heeft nog geen foto en persoonlijke noot | Olivia | alleen contactgegevens, geen blauw vlak |
| 19 | presenters | `armatuur-beelden.js` (productfoto's) bestaat nog niet | binnendienst | de tool meldt dat het bestand ontbreekt |
| 20 | vergelijker | De spots (`spots.csv`) in de vergelijker opnemen: welke families tellen, de lampen eruit | binnendienst | alleen in de codezoeker, niet in de productdata |
| 21 | vergelijker | WP6.4: productdata los laden (`armaturen-data.js`) in plaats van ingebakken — een opgeslagen project toont dan de *huidige* catalogus, niet die van het moment van opslaan | gebruiker beslist | ingebakken; een opgeslagen project is 1,8 MB |
| 22 | vergelijker | 14 families zonder lichtstroom in de prijslijst (LED-strips, modules, spots) | prijslijst | bekend en toegestaan in `controleer-alles` (`DATA_BEKEND = 14`) |
| 23 | presenters | Vier presenters boven 2 MB (ag34 4,6 MB, ag58 3,0, ag54 2,1, ag114 2,1) maken een boek zwaar; comprimeren kan alleen met de bron-PDF's | binnendienst (bron-PDF's) | `pdf-verkleinen.js` houdt het boek onder 10 MB |
| 24 | lichtlijn | Montagepunten: het werkboek rekent lengte/2 + 1 en de collega rondde 20,35 af naar 20; de tool rondt naar boven (21) omdat het kennisblad "minstens één per 2 m" zegt | binnendienst | naar boven afgerond, het verschil staat in `docs/lichtlijn.md` |
| 25 | lichtlijn | De "extra montagekit" bij een module met nood (familieblad, vanwege het gewicht): welk artikel is dat? | Pragmalux | de tool telt één extra set van de gekozen montage per noodmodule |
| 27 | lichtlijn | Het nieuwe lichtlijnsysteem: artikellijst, maten en regels | binnendienst / leverancier | de tool rekent met de PRX-Line |
| 31 | lichtlijn | De werktekening: aan welk eind van een getekende lijn zit de invoer? De tekening zegt het niet en heeft geen maten. | binnendienst / installateur | de tool leest elke lijn vanaf haar label (L1, L2, …), zonder label van links of van boven; "Spiegel" bij de lijn draait hem om |
| 32 | lichtlijn | Zijn alle werktekeningen getekend als die van project 10160 (lichtlijnen rood, armaturen geel, sensoren als klein geel symbool, labels L1 … als tekst, racks blauw)? | binnendienst | de tool herkent op kleur en vorm; een tekening die anders is getekend geeft "Geen lichtlijnen (rode lijnen) gevonden" of een verslag vol afwijkingen — meld hem dan |
| 33 | lichtlijn | De werktekening tekent master en slave met hetzelfde symbool: welke getekende sensor is de master? | binnendienst / installateur | de tool zet de master in het midden en de slaves eromheen, zoals bij de lijst; de gebruiker sleept hem anders als het anders moet |
| 34 | lichtlijn | De lichtlijn uit de DIALux-tekening alleen, zonder de lijst (`docs/OPDRACHT-tekening-zonder-lijst.md`): L1 heeft 25 modules en 24 blindplaten (49 BU, 74,872 m) in 75,17 m muur tot muur: 149 mm per kant, minder dan het minimum van 0,25 m (15-12-2026: minstens 0,25 m per kant, het liefst 0,5 m), en met plug & play-koppen past het helemaal niet — 24 modules, het vinkje "bewust toegestaan" met zelfbouw, of DIALux met 1528 mm tussenruimte; komt er een DIALux-export van 10160 als tweede voorbeeld. Beantwoord op 10-12-2026: de ruimtenaam is de tekst in het zwaartepunt van de contour, de wand loodrecht op de lijn telt (ook bij L5), de sensoren staan in de middelpunten van de cirkels op `DLX_AUX`, de soort kiest de tool zoals de chip "Sensor" (BEG, één master per lijn, DALI-master op een DALI-lijn) | lichtadviseur / binnendienst | sinds 15-12-2026 leest de tool de DXF en maakt er de lijnen van: L1 krijgt 24 modules (47 BU past met plug & play en 0,25 m per kant), het verslag en het zijpaneel zeggen dat de tekening er 25 heeft; wil de lichtadviseur de 25, dan zelfbouw met het vinkje, of DIALux met 1528 mm tussenruimte |
| 35 | lichtlijn / gedeeld | De volgorde van het boek bij vullen uit een document (16-12-2026): highbay en lowbay zijn als pendel gezet (ze hangen), bulkhead als buiten (galerij, portiek), spiegelarmatuur, montagebalk en batten als opbouw, een sporthalarmatuur (Sparta) heeft geen klasse; een 3-fase railspot is inbouw door het woord "spot" (de railarmaturen horen in de railtool); en een tweede noodverlichting of buitenarmatuur krijgt NV2 / BV2 — de gebruiker noemde er één van elk. Klopt dat? | gebruiker (lichtadviseur) | `ARM_KLASSEN` in `armatuur-groepen.js`; de CODE is per regel met de hand te veranderen |
| 29 | dlc | Het Pragmalux-blad (december 2026): de omschrijving begint met "Pragmalux -" naar analogie van "DLC -" — is dat hoe inside sales een Pragmalux-special schrijft? En de regel PROFESSIONAL LIGHTING onder het woordmerk staat in letters (Sofia Sans), omdat `merk/Pragmalux logo licht.png` alleen het woordmerk is | binnendienst / gebruiker | "Pragmalux -" en de regel in letters; beide in `MERKEN` / `M_PRAGMALUX` in `dlc.html` |
| 30 | dlc | Een Pragmalux-special uit de productdata: de noodverlichting (Norma, Dot, Skyline …) staat in de catalogus maar niet in `armaturen-data.js`, dus daar komt alleen de omschrijving en plakt inside sales alles zelf; IK, levensduur en garantie kent de data maar voor vier families | binnendienst / data-ronde | wat de data niet kent blijft leeg, de statusregel onder de artikelcode zegt het |
