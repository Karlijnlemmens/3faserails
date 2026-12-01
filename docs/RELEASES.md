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

Daarna een blok hieronder: de tag, de datum, de commit, en per tool in gewone taal
wat collega's merken. Niet wat er in de code veranderde — dat staat in de
commits — maar wat ze op het scherm en in de PDF zien.

## release-2026-11 — nog niet getagd

`release` staat op `ff7c90a` (13-11-2026), gelijk aan `main` op dat moment. Dat is
de versie die de collega's nu hebben. Hij heeft nog geen tag; de eerste tag komt bij
de volgende release, als de gebruiker die aanwijst. Wat erin zit ten opzichte van
oktober:

- **Bandrasters**: de nieuwe opzet uit de lijst van de binnendienst van 6 november
  (plafondtypes, basisfamilies, strookmaten per buislengte, de vervolgvragen voor
  aansluiting, sensor, nood en plenum) en de definitieve foto's van 13 november.
- **Presenters**: de Orion heeft een eigen blad.
- **Catalogus**: de Storm G3-reeks met accessoires in de codezoeker.
