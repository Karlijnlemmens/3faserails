# Opdracht: <tool>

*Sjabloon voor een nieuwe tool (lichtlijn, intake, snoerenplan) of een grote
verbouwing. Kopieer naar `docs/OPDRACHT-<tool>.md`, vul in, en geef het aan een
sessie met: "Voer docs/OPDRACHT-<tool>.md uit." Het voorbeeld van een uitgevoerde
opdracht is `docs/OPTIMALISATIE-OPDRACHT.md`. Zie `docs/WERKWIJZE.md`, F.*

## Wat de binnendienst nu doet

Beschrijf het huidige werk stap voor stap, zoals het vandaag gaat: welk bestand
of welke mail komt binnen, wat er dan met de hand gebeurt (Excel, Word, rekenen,
opzoeken), wat eruit gaat en naar wie. Noem wat er misgaat of lang duurt.

Leg een **echt voorbeeld** in `docs/bronnen/<tool>/`: het binnenkomende bestand en
wat er nu uitgaat (zonder prijzen; een werkboek eerst door
`tools/schoon-werkboek.py`). Daar wordt de tool tegen gemeten.

## Wat de tool moet opleveren

- Voor wie het document is (installateur, klant, fabrikant, collega) en in welke
  huisstijl (Distrilight, of Pragmalux voor een presenter).
- Wat erin staat, pagina voor pagina, en in welke volgorde.
- Wat de gebruiker invult en wat de tool zelf afleidt.
- Wat er **niet** in komt.

## Bronnen

Welke gegevens de tool nodig heeft en waar die vandaan komen: een prijslijst
(door `vergelijker/knip-export.py`), een lijst van de binnendienst, een
handleiding van de fabrikant, een ontwerp van de huisstijl. Wat een bron niet
zegt blijft leeg — de tool verzint niets.

## Wat met de andere tools gedeeld wordt

Welke bestaande delen de tool gebruikt (de armaturenregel, de briefingpagina, het
lichtplan, de contactpersonen, de PDF-laag, het opslaan van een project) en wat
nieuw is. Nieuw gedeeld gedrag komt in een gedeeld `.js`-bestand, niet in de
pagina.

## Klaar als

Concreet en meetbaar, bijvoorbeeld:

- het voorbeeld uit `docs/bronnen/<tool>/` komt uit de tool zoals het nu met de
  hand gemaakt wordt (de verschillen opgesomd en goedgekeurd);
- de rekenregels staan als proef in `tools/controleer-logica.mjs`, elk één keer
  bewust rood geweest;
- de tabbladenrij in elke pagina heeft het tabblad zonder `binnenkort`;
- `docs/<tool>.md` bestaat in de twee lagen van `docs/WERKWIJZE.md` (B);
- `node tools/controleer-alles.mjs --pdf` groen.

## Open vragen

Wat nog van wie moet komen voordat het af is. Deze gaan ook naar
`docs/OPEN-PUNTEN.md`.
