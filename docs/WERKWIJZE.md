# Werkwijze

*Vastgelegd 1-12-2026 na een doorlichting van de hele suite (zes tools, 50 commits,
alle docs en controlescripts). Dit is hoe we eraan werken; `CLAUDE.md` is de kaart
van wat er staat. Een nieuwe sessie leest beide.*

De suite wordt gebouwd in Claude-sessies, door de binnendienst zelf, zonder
ontwikkelaar ernaast. Dat werkt zolang drie dingen vast liggen: wat "klaar" is, waar
een vraag staat die nog niemand beantwoord heeft, en welke versie de collega's
hebben. Daar gaan de acht afspraken hieronder over.

## A. Per sessie: één opdracht, één meetlat

1. Begin met `CLAUDE.md`, dan `docs/<tool>.md` van de tool waar het over gaat
   (eerst het deel "How it works now", de rest als je het waarom nodig hebt), en
   `docs/OPEN-PUNTEN.md` als de wijziging aan een open punt raakt.
2. Draai `node tools/controleer-alles.mjs` **vóór** je iets wijzigt; alles moet
   groen zijn, anders is de eerste klus dat.
3. Eén onderwerp per sessie. Een tweede wens die onderweg opkomt gaat naar
   `docs/MELDINGEN.md`, niet in dezelfde commit.
4. Meet eerst op de echte data (een script in de scratchpad dat de echte code
   draait, of Playwright), wijzig dan, meet opnieuw.
5. **Klaar als**:
   - `node tools/controleer-alles.mjs` groen is, `--pdf` erbij als er iets aan een
     PDF kan veranderen;
   - de regel die gevonden is een proef heeft in `tools/controleer-logica.mjs`
     (of een van de andere controles), en die proef **één keer bewust rood** is
     geweest;
   - `docs/<tool>.md` bijgewerkt is: het "How it works now"-deel zegt hoe het nu
     is, het logboek eronder zegt wat er veranderd is en wat er gemeten is;
   - de commit in het Nederlands zegt wat er voor de gebruiker verandert en wat
     het gemeten effect is;
   - een beantwoord open punt uit `docs/OPEN-PUNTEN.md` is gehaald.

## B. Docs in twee lagen

Elk `docs/<tool>.md` heeft twee delen:

- **How it works now** — hoe de tool vandaag werkt, in de tegenwoordige tijd, met
  de namen van de functies en waar je moet zijn voor een veelvoorkomende wijziging.
  Dit deel wordt **herschreven** als de tool verandert, zodat het kort blijft.
- **Background and history** — het waarom: wat het was, wat er gemeten is, waarom
  het zo is geworden. Dit deel groeit alleen; er gaat geen zin uit.

Een wijziging werkt beide bij: de nieuwe werking boven, de reden en de meting
onder. `docs/gedeeld.md` doet hetzelfde voor de gedeelde bestanden.

## C. Eén lijst open punten

`docs/OPEN-PUNTEN.md`: alles wat de tools nog niet zeker weten, met wie het moet
beantwoorden en wat de tool intussen doet ("volgt", "indicatief", leeg, een
waarschuwing). Een nieuw "Nog vast te leggen" in de code krijgt daar een regel; een
antwoord haalt de regel weg en komt als wijziging met proef in de tool.

## D. Releases met een naam

- `main` is werk. Elke commit erop is af (zie A), maar collega's werken er niet van.
- `release` is wat de collega's gebruiken. Hij wordt alleen bijgewerkt als jij het
  zegt, en dan in één keer: `release` naar de gekozen commit van `main`, een tag
  `release-JJJJ-MM` (of `-MM-b` voor een tweede in dezelfde maand), en een blok in
  `docs/RELEASES.md` dat zegt wat collega's merken.
- Een melding van een collega noemt de release waarmee hij werkte (de tag staat
  in `docs/RELEASES.md`); zo weet je welke versie je moet nakijken.

De commando's staan in `docs/RELEASES.md`.

## E. Een vaste data-ronde

Een nieuwe prijslijst, een lijst van de binnendienst, een nieuwe presenter: altijd
dezelfde stappen, in dezelfde volgorde, met één commando:

```
node tools/data-ronde.mjs
```

Zonder argumenten bouwt het alles opnieuw uit wat er in `vergelijker/data/` staat
en draait daarna de controles. Met een export erbij knipt het die eerst
(`node tools/data-ronde.mjs ~/Downloads/export.xlsx catalogus --aanvullen`). Het
script stopt bij de eerste stap die misgaat en zegt welke. Wat het doet staat
bovenin het script; de handleiding voor wie het op een laptop doet is
`vergelijker/HANDLEIDING-familie-toevoegen.md`.

Een presenter-PDF gaat niet door dit script maar door `node tools/maak-presenters.mjs`
(met **alle** bron-PDF's in `presenters-bron/`, zie `docs/gedeeld.md`); een
werkboek van een collega eerst door `python3 tools/schoon-werkboek.py`.

## F. Een nieuwe tool begint met een opdracht

Intake en snoerenplan zijn nog placeholders (de lichtlijn is in december 2026 gebouwd
op het oude systeem, naar `docs/OPDRACHT-lichtlijn.md`). Elk begint met
`docs/OPDRACHT-<tool>.md` naar `docs/OPDRACHT-SJABLOON.md`: wat de binnendienst nu
doet (met een echt voorbeeldbestand), wat de tool moet opleveren, de bronnen, wat
"klaar" is, en wat er *niet* in komt. Pas als dat staat wordt er gebouwd. De
optimalisatie-opdracht van september (`docs/OPTIMALISATIE-OPDRACHT.md`) is het
voorbeeld van hoe zo'n opdracht eruitziet en hoe goed het werkte.

## G. Meldingen op één plek

Wat collega's melden of wensen komt in `docs/MELDINGEN.md`: datum, wie, tool,
release, wat. Een sessie begint dan met "pak melding 7". Een melding die gedaan is
krijgt de commit erbij en blijft staan — dat is ook de geschiedenis van wat
collega's belangrijk vonden.

## H. De omgeving

- De cloudomgeving installeert `pdfjs-dist` en Ghostscript bij het starten, zodat
  alle vijf controles draaien en een nieuw presenter-PDF gecomprimeerd kan worden
  (`node tools/comprimeer-presenters.mjs`, dan `maak-presenters.mjs`). Op een
  laptop: `npm install --global pdfjs-dist` en Ghostscript installeren.
- Ontbreekt het toch, dan zegt `controleer-alles` **OVERGESLAGEN** bij de
  presenters in plaats van MIS: niet rood, maar ook niet bewezen.

## Wat we niet doen

Zie "Hard rules" in `CLAUDE.md`: niets verzinnen, geen bijna-passende artikelnummers,
geen runtimebestand verhuizen, geen geschiedenis herschrijven, geen prijslijst in de
repo, geen `release` zonder dat de gebruiker het zegt.
