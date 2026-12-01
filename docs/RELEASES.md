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
