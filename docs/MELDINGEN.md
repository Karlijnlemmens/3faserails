# Meldingen

*Wat collega's melden of wensen, op één plek (zie `docs/WERKWIJZE.md`, G). Een
sessie begint met "pak melding N". Een gedane melding blijft staan, met de commit
erbij. Nieuwste onderaan; het nummer loopt door.*

Noteer per melding: de datum, wie het meldde, welke tool, welke release (de tag uit
`docs/RELEASES.md`, of "main" als het om een nieuwe versie gaat), en wat er gebeurde
of gewenst is — liefst met het projectbestand of een schermafdruk erbij in
`docs/bronnen/meldingen/` (zonder prijzen; een werkboek eerst door
`tools/schoon-werkboek.py`).

| nr | datum | wie | tool | release | melding | status |
|---:|---|---|---|---|---|---|
| 1 | 7-12-2026 | een installateur, via de gebruiker | lichtlijn | — (project zonder de tool, handmatig gerekend) | Op de hoogwerker bleek de materiaallijst anders dan de tekening: een korte lijn te veel, en een stellingpad met 32 modules in de lijst en 31 op de tekening; de maatvoering van de opdrachtgever week af van de werkelijkheid; lijnen moesten worden afgebroken en opnieuw ingedeeld, met slecht uitkomende stekkers en extra slijpwerk aan kappen. Gevraagd: vooraf afstemmen, en een projectietekening met de gehanteerde maatvoering vanaf de wand, zodat de installateur alles kan controleren. | geanalyseerd op 7-12-2026 (zie het gesprek): lijst en tekening komen in de tool uit één berekening; wat nog kan: geen speling of maat vanaf de wand, geen onderdelen per lijn, geen plattegrond/lichtplan in het boek |
| 2 | 8-12-2026 | de review van "lijnen kiezen" (zie `docs/lichtlijn.md`) | lichtlijn | main | Een dubbelklik op de × van een blindplaat in de lijneditor haalt de plaat weg en de tweede klik komt op de positie die onder de muis schuift: bij "zelf vormgeven" wisselt die dan van blindplaat naar armatuur (met een groep gekozen op alle gekozen lijnen). Ouder dan "lijnen kiezen". Mogelijke oplossing: `if(e.detail > 1) return;` in de klik-handlers van `.pos.weg`, `.weghaal` en `.tussen` in `koppelSlepen()`. | open |
| 3 | 8-12-2026 | de review van "lijnen kiezen" | lichtlijn | main | `spiegelLijn()` laat een sensor met een positie voorbij het eind van de lijn (een lijn die na het plaatsen korter werd) niet vallen zoals bij nood en armaturen: de sleutel wordt −1 en de lijn meldt een sensor op "positie 0". Ouder dan "lijnen kiezen". Mogelijke oplossing: in `spiegelLijn()` alleen `keer(i)` tussen 0 en n−1 overnemen, met een proef. | open |
| 4 | 8-12-2026 | de review van "lijnen kiezen" (de browserronde) | lichtlijn | main | Na elke drop in de lijneditor wordt het palet opnieuw getekend voordat `dragend` het document bereikt, zodat `body.sleept` aan blijft en de naadstippen zichtbaar blijven tot de volgende klik. Cosmetisch, ouder dan "lijnen kiezen" (dezelfde listeners in 16c6ab6). | open |
| 5 | 15-12-2026 | de tegenlezing van de sensorregels (de schermronde) | lichtlijn | release-2026-12-m | Elk opgeslagen projectbestand van de lichtlijn (Ctrl+S, "Project opslaan") opende leeg met de melding "Cannot access 'SELECTIE' before initialization": sinds 09d4922 (8-12-2026) zet `herstelProject()` de keuze, maar `let SELECTIE` stond pas na het herstel van het opgeslagen bestand. Het herstel uit de browseropslag ("verder waar je gebleven was") werkte wel, daarom viel het niet op. Een bestand dat zo opende is niet weg: het opent goed in de versie van 15-12-2026. | gedaan op 15-12-2026 op `main` (de declaratie staat vóór het herstel; proef op de volgorde en een browserproef die een bestand opslaat en opent); in een release zodra de gebruiker dat zegt |
