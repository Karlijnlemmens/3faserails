# DLC specials — `dlc.html`

> Part of the Distrilight tools suite — start from `CLAUDE.md` in the repo root, which
> holds the hard rules, the map of the repo and how to check a change. This file is
> the depth for one tool: read it before you change `dlc.html`.

## How it works now

**Purpose.** `dlc.html` makes a one-page **DLC product sheet** for a fixture that is *not* in the product data:
inside sales pastes the supplier's specification text, adds up to six photos, names the fixture and downloads
the PDF. With **"Pragmalux-artikel"** ticked in the Kop card the same sheet comes out in the **Pragmalux house
style** instead (`S.merk`, see below). The whole sheet is drawn by `bouwBlad()` with `PdfHuisstijl.tekenaar()`
(from `pdf-huisstijl.js`, over `vendor/pdf-lib.min.js`) and shown as the real PDF in the `#voorbeeld` iframe
(`ververs()`, debounced through `plan()`).

**House style: two brands, one sheet.** `S.merk` is `'dlc'` (default, and anything that is not `'pragmalux'`)
or `'pragmalux'`; `MERKEN` holds what differs per brand and `bladMerk(S)` picks the entry. **DLC**: a black header
band baked in as `MERK_BEELDEN.dlcKopbalk` (`merk/dlc-kopbalk.jpg`), Poppins headings, Helvetica tables
(`fonts:'distrilight', tekstFont:'helvetica'`), the omschrijving starts with `DLC -`. **Pragmalux** (since
December 2026, after the user's template): `fonts:'pragmalux'` and `zetThema('pragmalux')`, so `cond:true`
headings are Sofia Sans Extra Condensed and the tables Open Sans, in the navy of the Pragmalux theme; the header
is drawn, not an image — one navy polygon (full-width band plus the logo block on the right with the
house-style slant of 34 on 70) with the white wordmark `pmLicht` on it and the line PROFESSIONAL LIGHTING set
in type under it, because the logo file is the wordmark alone; the title is set in capitals (SPECIAL); the
section headings BESTELGEGEVENS and PRODUCTGEGEVENS keep the DLC sheet's size, baselines and distance to the
table (nothing of that in `M_PRAGMALUX`), and each gets the template's grey rule under it, exactly on the
first hairline of its table (`sectieLijn` = `naSectiekop` − `lijnBoven`; `sectieLijnRechts()`: across the
whole grid, or only as wide as the table when photo 1 stands beside it on page 1); the footer is the Pragmalux line
"©<jaar> Pragmalux - PDL Lighting B.V. …", right-aligned and wrapped at `voetBreedte`; and the omschrijving
starts with `Pragmalux -`. **The table, the section headings and the photo grid are the same on both
sheets** (photo 1 starts at the same height; `hoofdfotoPlek()` takes an optional third argument for another
top, unused for now). Every position on the sheet comes from the `M` table at the top of `bouwBlad()`;
`M_PRAGMALUX` holds only what the Pragmalux sheet changes (header, titles, the section rule, footer, colours)
and is laid over `M` inside `bouwBlad()` as `m`. The `y` values in both are
**baselines**, and the local `tekst()` helper inside `bouwBlad()` converts a baseline to pdf-lib's box top.
Change `M` or `M_PRAGMALUX`, not the drawing code, when a measurement is off. The tick is a plain checkbox
(`#merkPragmalux`) in the Kop card; a saved special carries `S.merk`, and `herstelSpecial()` makes an older
special (no `merk`) a DLC sheet.

**Fields.** `SCHEMA` is the catalogue of fields in fixed groups (Algemeen, the four groups of the supplied
design, Sensoren, Afmetingen); `S.velden[id] = {l, w}` holds label and value. An empty field is left off the
sheet and a group with no filled field disappears with its heading. Within a group a field can be emptied,
renamed or added; the groups themselves are fixed.

**Photos: six slots on one grid.** `BEELDVAKKEN` lists the slots (`hoofdfoto` 1, `afmetingen` 2, `toepassing`
3, `detail1` 4, `detail2` 5, and since December 2026 `hoofdfoto2` 6, a second main photo); the pair `PAAR =
['detail1','detail2']` is always laid out as twins, and `HOOFDVAKKEN = ['hoofdfoto','hoofdfoto2']` are the two
that an older special's loose row never fills. The sheet has two zones: `hoofdfotoPlek(v, heel)` puts photo 1
beside the specification table (top zone) and `hoofdfoto2Plek(v, heel, hoofd)` puts photo 6 one gutter under it
(or on photo 1's own place when there is no photo 1), by exactly the rules of photo 1 — full column width, too
tall gets narrower and centred, only just too tall loses some background, `heel` shows all of it; at their
tallest (twice `hoofdMaxH`) the two stay above the footer of both sheets, so photo 6 never shrinks for the page
(a check proves it). `onderzoneBoven()` finds where the bottom zone starts (under the table and under the last
photo of the top zone — 6, else 1 — whichever is lower) and `onderzone(v, boven, onderGrens, moet, heel)` lays
out 3 on the left under the table and 4|5 with 2 under them on the right, or returns nothing when the zone does
not fit so that `bouwBlad()` moves it whole to a new page. The grid numbers (columns, gutter, maximum heights)
sit in `FOTO`. `metUitsnede()` and `beeldVullend()` crop a photo to its slot; `plaatsBeeld(S, sleutel, uri)`
sets a slot, `wisselBeelden(S, van, naar)` swaps two (drag one slot onto another in the panel),
`beeldenNaarVakken(S)` moves an older special's loose image row into the empty slots 2–5 and leaves the rest in
`S.beelden` ("Nog niet geplaatst"). `werkMiniaturenBij()` renders the panel thumbnails the way the photos land
on the sheet. On the Pragmalux sheet `sectieLijnRechts()` shortens a section rule on page 1 when photo 1 or 6
stands in the right column.

**Crop editor.** The user steers what is *in* a slot and, since December 2026, the slot's *shape* — never its
place or the grid. `S.uitsnede[id] = {x, y, zoom, heel, vorm?}` exists only for slots the user adjusted;
`uitsnedeNorm(u)` clamps x and y to 0–1, zoom to `UITSNEDE_ZOOM_MIN`–`UITSNEDE_ZOOM` (0.25–3; below 1 the photo
is smaller than the cover size and white remains around it) and `vorm` (the slot's width/height) to
`UITSNEDE_VORM` (0.4–2.5), keeping `vorm` only when it was chosen; `uitsneden(S)` returns the normalised set and
makes the pair a row when either has `heel` or a `vorm` (the other goes in whole unless it has a `vorm` of its
own); `rasterVormen(fotoVorm, snede)` gives the layout per slot the photo's shape or the chosen `vorm`, and in
the latter case flags the slot as `heel` so the grid gives it exactly that shape on its usual place;
`uitsnedeMaat(iw, ih, b, h, u)` gives the drawn size (cover × zoom, or with `heel` and a `vorm` the photo fitted
whole and centred), `uitsnedeAutomatisch(u)` says whether a choice equals the default, `vormTekst(v)` names a
shape ("liggend 3:2", "vierkant", "staand 1:1,4"). The ✂ button opens `uitsnedeBewerker(id)` under the slots:
"Vorm van het vak" (a logarithmic slider from staand 2:5 to liggend 5:2 with "Zoals de foto" to drop it), pan
(drag or arrow keys; with the photo smaller than the slot it moves the photo within the white), zoom (slider
from 25 % to 300 % with a dpi readout), "Hele foto tonen" (`heel`: the slot takes the photo's shape instead of
cropping, or with a `vorm` the whole photo fitted in that shape; not offered for `afmetingen`, which is always
whole) and "Automatisch". The editor needs the slot's real drawn shape, which `bouwBlad()` records in `kaders`;
until the sheet has drawn a new shape it shows a slot of the expected shape. A slot without an entry in
`S.uitsnede` goes through the automatic layout unchanged. The crop belongs to the photo: a new photo drops it, a
swap takes it along.

**A Pragmalux article comes from the catalogue and the product data.** On a Pragmalux sheet the Bestelgegevens
card asks for the article code (`#artikelcode`); on every change it runs `vulUitProductdata(S, code)` and
`autoOmschrijving()` takes the omschrijving from the catalogue. The omschrijving is `catalogusNaam(code)` from
`armatuur-rij.js` over `catalogus-data.js` — the same lookup the armaturenboek and the railtool use, exact
match only — and falls back to the `Pragmalux - …` build when the code is unknown. The product data is
`armaturen-data.js`, reached through `Productdata.variantVanCode(code)` in the shared `productdata.js` (also
exact); `productgegevensUit(fam, v)` turns a family and variant into `{velden, extra, naam}` in the presenters'
spelling (`Productdata.bereik`, `dimTekst`): merk, categorie (the armatuurtype), wattage, lumen, kelvin, cri,
UGR, IP, IK, dimbaar + type (only when the data has a dimprotocol — `geen` is "Nee", nothing stays empty),
driver, levensduur, garantie, kleur, sensor (only `true`), noodverlichting with autonomie from `1u`/`3u`, the
dimensions (`afmetingUitData()` reads the data's own `60x60cm`, `150cm`, `Ø340`; `lengte_cm` and
`buitenmaat_mm` win), and three extra rows for what has no fixed field (Uitvoering, Optiek, Zaagmaat). The name
is filled only when the family names its productlijn (`fam.lijn`: "LED Downlight" thin, "Essence" bold).
`vulUitProductdata()` fills **empty fields only**, remembers in `S.uitData` what it put where, and when the code
changes it first removes what still stands unchanged from the previous code — a value the user typed or edited
is never touched. A status line under the code (`tekenArtikelStand()`) says what came from where, or that the
code is unknown. The paste reader stays as it is and also fills empty fields only, so the extra data (flicker
values for Frisse Scholen, certificates) is pasted on top. On a DLC sheet none of this runs.

**Paste reader.** The textarea's paste runs `verwerk()`, which calls `leesIn(S, tekst)`; the parsing is `LEZER =
SpecLezer.maak({veldmap: VELDMAP, sectie: SECTIE, ...})` from the shared `spec-lezer.js`. `VELDMAP` maps label
spellings (regexes) to field ids and is **this tool's own** — the vergelijker has a separate one, so a new
supplier wording goes into both. The `_negeer` entry swallows EAN/GTIN/barcode labels so they are recognised but
never filled. `leesMaten()` and `maatInMm(waarde, label)` fill length/width/height/diameter only when the label
and a unit are unambiguous and convert to mm; a bare number is listed under "vul zelf aan" instead. Lines the
reader cannot place are shown in the panel for the user to fill by hand.

**Name and automatic description.** `S.titelDun` is the fixture name (the thin top line); it starts empty, the
panel rings it amber, and the PDF download refuses (a `Melding.letop` focusing `titelDun`) until it is filled.
While `S.omschrijvingAuto` is true, `autoOmschrijving(S)` builds the omschrijving as `DLC - <naam> <IP> <IK> <W>
<lm> <K> <UGR> <afmetingen>` (`Pragmalux - …` on a Pragmalux sheet: `MERKEN[..].voorvoegsel`) from the fields,
only reshaping values (never completing them), and
`werkOmschrijvingBij()` keeps the textarea current on every `plan()`. Typing in the omschrijving sets
`omschrijvingAuto` false; "Weer automatisch" sets it back. `herstelSpecial()` sets it false for a saved special
that predates the flag.

**Saving.** `S` is the whole state (`leegBlad()` is the empty one, `SPECIAL_VERSIE` its format version).
"Special opslaan" runs `slaSpecialOp()`: it bakes `S` into a self-contained copy of `dlc.html` between the
`__PROJECT_DATA_START__`/`__PROJECT_DATA_END__` markers (read back as `OPGESLAGEN_SPECIAL` and restored by
`herstelSpecial()` via `ProjectOpslag.controleer`), with the panel and the preview stripped so photos are stored
once. Ctrl+S is bound by `ProjectOpslag.koppel`. There is no separate open button or JSON file: the saved
`.html` is the project.

**Where to look.**
- `dlc.html` — `SCHEMA` (fields and groups), `VELDMAP`/`SECTIE`/`LEZER` (paste reader), `leesMaten`/`maatInMm`
  (dimensions), `MERKEN`/`bladMerk` (the two brands), `afmetingUitData`/`productgegevensUit`/`vulUitProductdata`/
  `tekenArtikelStand` (a Pragmalux article from the product data), `autoOmschrijving`/`werkOmschrijvingBij` (description),
  `BEELDVAKKEN`/`HOOFDVAKKEN`/`PAAR`/`FOTO` (slots and grid), `uitsnedeNorm`/`uitsneden`/`rasterVormen`/`uitsnedeMaat`/`vormTekst`/`uitsnedeBewerker`
  (crop), `leegBlad`/`herstelSpecial`/`slaSpecialOp` (state and saving), `tekenPaneel` (the panel),
  `M`/`M_PRAGMALUX`/`sectieLijnRechts`/`hoofdfotoPlek`/`hoofdfoto2Plek`/`onderzoneBoven`/`onderzone`/`bouwBlad` (the sheet),
  `plan`/`ververs` (preview).
- `spec-lezer.js` — the shared paste parser (`SpecLezer.maak`).
- `productdata.js` — `Productdata.variantVanCode`, `bereik`, `dimTekst` (shared with the presenters);
  `catalogus-data.js` + `catalogusNaam()` in `armatuur-rij.js` — the omschrijving; `armaturen-data.js` — the
  product data.
- `pdf-huisstijl.js` — `PdfHuisstijl.tekenaar`, the drawing layer; `merk-data.js` — `MERK_BEELDEN.dlcKopbalk`.
- `project-opslag.js`, `melding.js`, `info-teken.js` — saving, notes, info icons.
- `tools/controleer-logica.mjs` — runs the grid, crop, migration, reader, the two brands and the fill from the
  product data (on the real catalogue and product data) on the real code cut from `dlc.html`; `tools/pdfbaseline.mjs` has a `dlc` scenario (the DLC sheet with the inside-sales example
  and two canvas-drawn photos), so `controleer-alles --pdf` catches a change to the DLC sheet;
  `tools/vergelijk.mjs` compares test sheets.
- `docs/gedeeld.md` — the PDF layer and the shared scripts.

## Background and history

`dlc.html` is the **DLC specials** tool: paste a supplier's specification text for a fixture that is *not* in the product data, add photos, and it produces a DLC product sheet. Unlike the rest of the suite this one carries the **DLC** house style, taken from the supplied design (`DLC Productblad.indd`, example Norma Track) — a black header band with the DLC wordmark, Poppins for the headings and Helvetica for the tables. Every measurement in the `M` table at the top of `bouwBlad()` was read out of that PDF rather than eyeballed, and `y` there is a **baseline**, not a box top (`tekst()` converts) — that is what keeps the measured numbers usable as-is.

**The photos go in five slots** (`BEELDVAKKEN`, numbered as in the user's sketch of September 2026) laid out in **two zones on one grid** (`hoofdfotoPlek()`, `onderzoneBoven()`, `onderzone()`; the numbers in `FOTO`, all measured on the sheet). **Top zone:** the specifications left, 1 Hoofdfoto right beside them. **Bottom zone:** everything else, always *under* the specifications and under photo 1 — 3 Toepassing left, 4 Detail 1 and 5 Detail 2 side by side on the right with 2 Afmetingen under them. The bottom zone starts on one line across the page, so 3 and 4|5 always start together: one gutter under photo 1 (the right column then reads as one evenly spaced stack 1, 4|5, 2) or 24 pt under the table's last rule, whichever is lower. The grid: two columns, the table (35.4–288.4) and the photo column from one column gap further to the right edge of the DLC logo (323.8–559.9); that gap equals the left margin and the logo edge sits at the same margin from the right, so the page is symmetric. Photo 3 sits exactly under the table; 1, 4|5 and 2 exactly under each other. Photo 1 starts at the cap height of BESTELGEGEVENS (141), so image and data begin on one line. Each photo gets the full column width and the height its own shape gives it, with one gutter (12 pt) between photos, also between 4 and 5. Too tall: the hoofdfoto and the drawing get narrower and centred (nothing is cut off a product or a dimension drawing), unless the hoofdfoto is only just too tall (≤ 8 %, a 3:4 portrait), where losing some background beats edges 7 pt off those below; the details and the toepassing are cropped (`metUitsnede` + `beeldVullend`). 4 and 5 are twins — same width and height, the height following their average shape within 4:5 portrait to 4:3 landscape. The bottom of 3 lands on the bottom of 2 (or of 4|5) when that costs at most a third of cropping and keeps it no taller than square, so the zone closes as one block — a landscape 3:2 beside 4|5 + 2 needs 26–30 %, which is why the limit is a third and not a quarter. If the bottom zone no longer fits on the page (the drawing may shrink by a quarter first), it moves **as a whole** to the top of a new page rather than breaking across two. `controleer-logica.mjs` checks the grid on the real functions, including a sweep over 29,160 combinations of table length and photo shapes (3 and 4|5 start together, nothing touches the table, photo 1 or the footer, 3 stays under the table). The panel shows the five slots in the same arrangement; an image is set by clicking (file picker), Ctrl+V or dropping a file on the slot, and **dragging an image onto another slot swaps the two**. A file dropped next to a slot is swallowed rather than letting the browser open it and leave the special. **Older specials** had a hoofdfoto plus a row of images at the bottom: `beeldenNaarVakken()` moves that row, in legend order, into the empty slots 2–5 when the special is opened, and whatever does not fit stays in `S.beelden`, shown under "Nog niet geplaatst" to drag into a slot or remove — it is not drawn on the sheet. `controleer-logica.mjs` checks the migration and the swap on the real code.

**The name comes first, and the description follows from it** (October 2026). The thin top line (`titelDun`) is the fixture's name and starts empty — it used to say "LED Noodverlichting" — so the Kop card is now the first card, its field ringed amber with "vul eerst in" while empty, and **Download PDF refuses without a name** (a note that focuses the field; "Special opslaan" still works, it only keeps the work). Then the specifications are pasted, and while `S.omschrijvingAuto` is on, `autoOmschrijving()` writes the omschrijving in inside sales' own format: `DLC - <naam> <IP> <IK> <wattage> <lumen> <kleurtemperatuur> <UGR> <afmetingen>`, e.g. `DLC - Norma Track IP20 IK02 15W 1500lm 3000K UGR<19 30x60x60cm`. `plan()` keeps it in step with every change (`werkOmschrijvingBij()`, which updates the textarea without rebuilding the panel). Values are only put in shape ("15 W" → "15W", "IP 65" → "IP65", "3000 K" → "3000K", "<19" → "UGR<19"), never completed; a value that does not fit the usual pattern goes in as written. **UGR carries its sign only when the specification gives one** — "19" stays "UGR19"; the free-text reader used to put a "<" in front of every UGR it found in a sales text, and no longer does. Dimensions: a round fixture gives the diameter in mm with the height behind it in cm, `Ø200x8cm` (or `Ø200` without a height); otherwise length × width × height **in cm**, whatever of the three is there (`30x60x60cm`, `150x4,5cm`). The fields themselves stay in mm. Without a name the description stays empty. Typing in the omschrijving switches the automatic off (your text stays, also when the name changes) and "Weer automatisch" switches it back; with it on, the supplier's own description line (his brand and type) is not taken over. A special restored from before this — which has no `omschrijvingAuto` — keeps its own text: opening must not change a sheet. **The supplier's EAN is never read in**: the reader still recognises the label (`_negeer` in `VELDMAP`: EAN, EAN-code, EAN-13, GTIN, barcode), so it does not turn up as "vul zelf aan", and the panel says it was skipped on purpose; the EAN field itself stays for a code typed by hand. **Dimensions are read in only when they are unambiguous** (`leesMaten()`, `maatInMm()`): the label itself (not "inbouwdiameter", the cut-out, nor "lengte kabel"), always with a unit — in the value ("4,5 cm", "1.200 mm", where a dot before three digits is a thousands separator) or in the supplier's label ("Hoogte (mm) H") — converted to mm. A bare number is not filled in but listed under "vul zelf aan" (it might be cm); "Afmetingen: 600x600x45 mm" is split only when the order is given ("Afmetingen (LxBxH)"), and "Ø200x80 mm" is diameter × height. The paste handling itself sits in `leesIn()`, so `controleer-logica.mjs` runs it on the real code: EAN in every spelling, the dimension rules, the description (including the example above), the supplier description only with the automatic off, and the restore of an older special — fifteen deliberate faults, all caught.

**The user steers what is in a slot, never the grid** (`S.uitsnede`, `uitsnedeNorm()`, `uitsneden()`, `uitsnedeMaat()`; the controls in `uitsnedeBewerker()`). The automatic layout sometimes crops what the user wants to show — measured: up to 36 % of a portrait toepassing, 25–39 % of a detail whose shape differs from its twin, always centred — so every filled slot has a ✂ button that opens a crop editor under the five slots: the slot in its real shape from the last drawing (`kaders`, filled by `bouwBlad()`), the photo in it as it will land on the sheet, and the part that falls off shown dimmed around it. Four controls. **Verschuiven** (drag, or the arrow keys, Shift for bigger steps) picks which part stays in the slot. **Inzoomen** (100–300 %, also + and −) comes with a sharpness readout (≈ dpi on the sheet, red below 150). **Hele foto tonen** cuts nothing: the slot takes the photo's shape within the same grid and edges — photo 1 gets narrower and stays centred; 3 keeps the table width, or as a portrait gets narrower, left under the table, with its bottom on a bottom on the right when that costs at most a third; 4|5 become one row of equal height whose widths follow their shapes and add up to exactly the column (4 on the left edge, 5 on the right, at most as tall as the column is wide), which is why heel on 4 or 5 applies to the pair. 2 Afmetingen is always whole and has no heel switch. **Automatisch** puts the slot back to what the tool does by itself. Pan and zoom never move or resize a slot: x and y are clamped to 0–1 (object-position semantics — point x of the photo lands on point x of the slot) and zoom to 1–3, so the slot is always covered, and the values are rounded to 1/10000. The crop belongs to the photo: a new photo in a slot, or emptying it, drops it (`plaatsBeeld()`); swapping two slots takes it along (`wisselBeelden()`); a photo dragged to the unplaced row loses it. A slot without a choice is absent from `S.uitsnede`, and then `bouwBlad()` takes exactly the old drawing path — five test sheets (every shape, a 3:4 hoofdfoto, the bottom zone moving to page 2) compare equal on content with the version before the controls (`tools/vergelijk.mjs`). The filled slots in the panel show each photo as it lands on the sheet (`werkMiniaturenBij()`: a small JPEG in the slot's shape with the crop applied), so a cut-off edge shows without hunting through the preview. `controleer-logica.mjs` checks the clamping, the pair rule, that a photo always covers its slot (1,800 cases), the heel layouts, that without heel the grid is exactly the old one and with everything heel nothing is cropped and every slot has its photo's shape (104,976 combinations each), and that the crop follows the photo; each of those checks was made to fail once on purpose.

The header band is a JPEG lifted from the supplied PDF and baked in as `merk/dlc-kopbalk.jpg` → `MERK_BEELDEN.dlcKopbalk`. The catalogue is the fifty-four fields the suppliers we buy from actually publish, in seven groups — the four of the supplied design plus `Algemeen` (brand, category, EAN, packaging, lamp holder), `Sensoren` and `Afmetingen` (length, width, height and diameter, in mm as the supplier sheets give them, so a number is copied as-is). **A field with no value is left off the sheet, and a group whose fields are all empty disappears with its heading**, so a sparse special still comes out looking like the reference. Field groups are fixed (that is what makes the sheet recognisable); within a group fields can be emptied, renamed or added. The DLC tool has its **own** `VELDMAP` — it shares the reader with the vergelijker but not the field map — so a label spelling added in one does not reach the other; keep the two in step when a supplier turns up a new wording (the housing colour is the worked example: `kleur behuizing` / `behuizingskleur` / `kastkleur` / `housing colour` / `body colour` / `finish`). **An empty field is left off the sheet, and a group whose fields are all empty disappears with its heading.** A special is a one-off, so "Special opslaan" saves it the same way `armaturenboek.html`/`index.html`/`vergelijking.html` save a project: it bakes the current state into a self-contained copy of `dlc.html` itself (`slaSpecialOp()`), which reopens fully filled in when double-clicked — there is no separate "Openen" button or JSON file. The saved copy leaves out the panel and the preview: the tool rebuilds both from `S` when it opens, and in the file they were only a second copy of every photo (a third with the crop editor open) and a `blob:` address that cannot load from disk — measured with five test photos, 1,073 kB → 584 kB, and no console error on opening.

**A Pragmalux-artikel gets a Pragmalux sheet** (December 2026, asked for by the user with a template of the
Pragmalux sheet: navy band with the wordmark top right, SPECIAL, BESTELGEGEVENS with a grey rule, the Pragmalux
footer line; "the rest may stay as in the current tool"). A tick "Pragmalux-artikel" in the Kop card sets
`S.merk`; `MERKEN` carries what differs per brand and `bladMerk(S)` is the one place that decides — a special
from before the tick has no `merk` and stays DLC, as does anything that is not exactly `'pragmalux'`. The sheet
is the same `bouwBlad()`: the table, the five photo slots, the crop editor and the saving are untouched, which
the new `dlc` scenario of `pdfbaseline.mjs` proves — the DLC sheet with the inside-sales example and two
canvas-drawn photos compares **GELIJK** on content before and after (`vergelijk.mjs`, 1 page, same fingerprint).
What the Pragmalux sheet changes sits in `M_PRAGMALUX`, laid over `M`, and every number in it was measured on
the template (A4 at 2.376 px/pt): the band 17.7 high over the full width; the logo block's left edge from
(415.7; 18) to (434.7; 56.8) — a slope of 0.49, the suite's own 34-on-70 cut, so it is drawn as one polygon
rather than lifted as a JPEG like the DLC band; the white wordmark from x 448.6 to 560.5, 13.9 to 36.2 high,
which is exactly `merk/Pragmalux logo licht.png` (ratio 5.27 — the wordmark alone), with PROFESSIONAL LIGHTING
under it from 497.4 to 560.1 (cap height 4.7) that is **not** in the file and is therefore set in Sofia Sans
Extra Condensed ExtraBold at 7.2 pt with 0.55 pt tracking, right-aligned on the wordmark; SPECIAL with capitals
27.8 high on baseline 126.7, which with Sofia's cap height of 0.655 em is 42 pt (the template's letters are a
tenth narrower than Sofia's — its face is not ours, the suite's stand-in for Pragmalux's heading font stays);
BESTELGEGEVENS with capitals 12.2 high on 170.4, so 18.5 pt, and the grey rule (#D2D4D8 on the template, the
theme's `line` here) 19 under its baseline, where the table's own first hairline lands as well (`naSectiekop`
26.1 = 19 + `lijnBoven` 7.1); the footer rule on 786 from 29.9 to 561.8 and the two right-aligned lines of 6.5
pt under it (pitch 8.4, first baseline 799.5, wrapped at 400 so the break falls where the template breaks). Two
deliberate deviations: the template's left margin is 42.5, but the table keeps its 35.4 (the rest stays as it
is), so the titles, the section rules and the table share one left edge at 35.4–36 and the rules end on the
grid's right edge 559.9 instead of 552.5 — titles, rule and table on one line is worth more than seven points;
and with photo 1 beside the table the section rule stops at the table's edge (288.4), because a full-width
rule would cut through the photo that begins at the heading's cap height. The name line above SPECIAL is
Sofia Light 24 pt on 97 (the template has no name). Group and column headings on the Pragmalux sheet are Open
Sans Bold rather than the condensed face, which is unreadable at 6 pt. Measured on the result with the same
script as on the template: band bottom 17.7, slant (416.2; 18.6)→(434.8; 56.5), wordmark 448.3–561.7 ×
13.5–41.3, SPECIAL baseline 126.1, BESTELGEGEVENS 158.1–169.9, rule 188.9, footer rule 786.0 and text
794.0–800.8 / 802.5–809.2 — all within half a point of the template. `controleer-logica.mjs` checks the
brand choice (new = DLC, restore without `merk` = DLC, `'Pragmalux'` with a capital = DLC), the Pragmalux
omschrijving, which logo and image each brand embeds, the slant, the coincidence of hairline and section rule,
the photo top against the cap height, the rule ends and the footer position, and that `hoofdfotoPlek()` takes
the given top and otherwise the old one; the prefix and the hairline check were made to fail once on purpose
(a dash that is not a hyphen; 26.2 instead of 26.1). Open: whether inside sales writes a Pragmalux special as
"Pragmalux - …", and whether the typeset PROFESSIONAL LIGHTING passes — `docs/OPEN-PUNTEN.md` 29.

**The section headings align as on the DLC sheet** (December 2026, the user on seeing the first Pragmalux
sheet: "bestelgegevens en productgegevens mag op dezelfde manier uitgelijnd worden als DLC presenter"). The
template sets BESTELGEGEVENS at 18.5 pt on baseline 170.4 with the rule 19 under it, and photo 1 then began on
that heading's cap height (158.2); the first version followed that. Now the Pragmalux sheet takes `sectiePt`,
`sectiekop`, `naSectiekop` and the photo top from `M` — 9 pt on 147.5, the table 13.6 under it, photo 1 on
141 — so a DLC special and a Pragmalux special of the same fixture have their headings, tables and photos in
the same places; only the face differs (Sofia Sans Extra Condensed ExtraBold in navy against Poppins Bold).
The template's grey rule stays, moved up to 6.5 under the heading baseline, which is exactly where the
table's first hairline lands (`naSectiekop` 13.6 − `lijnBoven` 7.1), so under BESTELGEGEVENS the grey rule
runs on under the dark hairline to the grid's right edge (or the table's edge beside photo 1) and under
PRODUCTGEGEVENS it stands alone. The `fotoBoven` override is gone; `hoofdfotoPlek()` keeps its optional third
argument. `controleer-logica.mjs` now checks that none of the four heading measures is in `M_PRAGMALUX` and
that the rule offset equals `naSectiekop` − `lijnBoven`; the DLC sheet compares GELIJK as before.

**A Pragmalux article fills itself from the catalogue and the product data** (December 2026, the user: "bij de
pragmalux presenters hebben we al bestaande artikelen, dus die mag uit dezelfde database halen als
armaturenboek om vervolgens de omschrijving in te vullen; de info die die dan heeft kan hij ook al invullen bij
productgegevens — maar vaak pakken mensen deze als er aanvullende info is zoals flikkerwaardes bij Frisse
Scholen, dus het kopiëren-plakken moet blijven"). Two sources, both exact on the code and never a near miss:
`catalogus-data.js` (6,167 codes, the armaturenboek's lookup, through the same `catalogusNaam()`) gives the
omschrijving — on a Pragmalux sheet `autoOmschrijving()` now returns that text when the code is known, so the
special carries the same description as the armaturenboek would; `armaturen-data.js` (219 families, 3,710
variants, all of them in the catalogue too) gives the product data. The lookup and the spelling of the values
moved out of `presenters.html` into the new shared `productdata.js` (`variantVanCode`, `bereik`, `kort`,
`jaNee`, `DIMNAMEN`, `dimTekst`), so "max. 6W" and "DALI-2" are written once; the presenters take them from
there, and the new `presenters` scenario of `pdfbaseline.mjs` (the Essence family) compares GELIJK before and
after the move. What the data knows per field is in `productgegevensUit()`: measured on the whole data set,
the variants carry wattage (3,689), kelvin (3,694), lumen (3,550), IP (1,752), kleur (1,538), UGR (1,347),
optiek (1,165), dimprotocol (1,183), buitenmaat (1,084), cri (836), afmeting (2,232), driver (406),
noodverlichting (439), sensor (265, only ever `true`), lengte_cm (193); only four families carry IK, cri_min,
levensduur and garantie. Two things the data has are deliberately left out: `afmetingen_tekst` ("Ø195
Buitenmaat - Gatmaat Ø180") mixes an outer size and a cut-out under one label, and `afmeting` is only read in
its three unambiguous shapes. Nothing is completed: no dimprotocol means no "Nee", no sensor flag means an
empty field. Measured in the browser on the Essence downlight 1046747: 13 values filled (merk, categorie,
wattage, lumen, kelvin, Ra, UGR, IP, IK, levensduur, garantie, diameter, zaagmaat), the name "LED Downlight /
Essence" from the productlijn, the omschrijving from the catalogue, the cursor back in the code field; typing a
Norma emergency fixture next (1043098, in the catalogue but not in the product data) removed those 13 again
and kept the catalogue's description — the emergency range is the first place where only the omschrijving
comes, see `docs/OPEN-PUNTEN.md` 30. The fill is undone per value, not per sheet: `S.uitData` keeps what came
from which code, and only a value that still equals what the data wrote is cleared, so an edited lumen or a
wattage typed before the code stays (checked in `controleer-logica.mjs` on the real catalogue and data: the
Essence values to the letter, dimbaar and nood only when stated, fill-empty-only, same code twice, the undo on
an unknown code, the omschrijving against `CATALOGUS`, and the DLC sheet untouched — three of them made to
fail once on purpose: "IP 54", and filling over a typed value). `controleer-suite.mjs` now requires
`productdata.js` where `Productdata.` is used, `armaturen-data.js` under `variantVanCode`, and
`catalogus-data.js` + `armatuur-rij.js` under `catalogusNaam()`, and forbids a second `variantVanCode()`.

**A second main photo under photo 1** (December 2026, the user with a screenshot of a special whose table runs
the whole page: "ik wil dat het mogelijk is om ook een afbeelding in het groene vlak te kunnen plaatsen, dus dat
er bijvoorbeeld 2 hoofdfotos zijn"). The green area was the white under photo 1: with a long table the bottom
zone starts 24 pt under the table's last rule, so on that sheet the right column stood empty from the bottom of
photo 1 down to where the table ended — a white gap about the size of photo 1 itself, beside the specifications.
A sixth slot,
`hoofdfoto2` (6 · Hoofdfoto 2), fills it: `hoofdfoto2Plek()` is `hoofdfotoPlek()` moved one gutter under photo
1, so a second product view behaves exactly as the first (column width, narrower and centred when too tall, the
8 % background rule, `heel`, the crop editor, the thumbnails, swapping by drag, the saved special). Photo 1 at
its tallest ends at 436, photo 6 then at 743; the footer line of the Pragmalux sheet is the lower of the two at
786, so the pair always stays 23 pt above the onderGrens of 766 and photo 6 never has to shrink — a check in
`controleer-logica.mjs` guards that sum against `M.voetY` and `M_PRAGMALUX.voetY`, so lowering a footer or
raising `hoofdMaxH` fails it before a sheet overflows. The bottom zone now starts a gutter under the last photo
of the top zone (`onderzoneBoven()` gets photo 6 when it is there), so with a short table the right column is one
even stack 1, 6, 4|5, 2, and with a long table nothing changes but the filled space. An older special's loose row
still goes into 2–5 only (`HOOFDVAKKEN`): a second main photo is a choice, not a leftover. The panel shows the
sixth slot under slot 1 in the same grid, the counter reads n/6, and the Pragmalux section rules stay short beside
photo 6 as they are beside photo 1. Without a photo in slot 6 every sheet is byte-for-byte what it was: the PDF
regression against the previous commit reports 8 equal, 0 different, and the logic check grew from 868 to 878
(the legend, a leeg blad with six slots, the old row never landing in 6, 1 and 6 swapping like any pair, photo 6's
place with and without photo 1, its shape rules against photo 1's, the footer sum, and the bottom zone under 6;
the gutter check was made to fail once on purpose by dropping the gutter).

**Zoom out, and choose the slot's shape** (December 2026, the user with a screenshot of the crop editor on a
dimension drawing in Detail 2: "dat je ook verder kunt uitzoomen ipv enkel inzoomen, dat het om de foto dus meer
wit wordt; en dat je de vorm van de uitsnede kunt aanpassen, dus meer rechthoekig bijvoorbeeld, dat je de lengte
en breedte kunt veranderen van de uitsnede"). Two additions to `S.uitsnede[id]`, both absent unless chosen, so
every existing special and every slot without a choice draws exactly as before (the PDF regression against the
previous commit: 8 equal, 0 different). **Zoom below 100 %**: `zoom` now runs from `UITSNEDE_ZOOM_MIN` (0.25) to
3 instead of 1 to 3; the cover size stays the reference, so 50 % is half the size that just fills the slot, and
the sides that fall short leave white — a portrait photo in a landscape slot is still cut top and bottom at
50 % until it is small enough, which is what a zoom does. The object-position rule holds in both directions
(point x of the photo on point x of the slot), so pan works unchanged and the drag in the editor only flips its
sign where the photo is smaller than the slot (`schuif()`). **The slot's shape** (`vorm`, width/height,
`UITSNEDE_VORM` 0.4–2.5): the layout already knew how to give a slot a shape other than its default — that is
what `heel` does with the photo's own shape — so `rasterVormen()` feeds the chosen `vorm` into `hoofdfotoPlek()`
and `onderzone()` as if it were the photo's shape with `heel` on: foto 1 and 6 get the column width (narrower
and centred when taller than `hoofdMaxH`), 3 the table width (narrower when portrait), 4|5 one row whose widths
follow the shapes and add up to the column, 2 always whole. The slot's place, its edges and the gutters do not
move. Inside that shape the photo is drawn with cover × zoom and pan as before (a chosen `vorm` always takes the
`uitsnedeMaat()` path in `bouwBlad()`), and `heel` with a `vorm` fits the whole photo in the slot, centred, white
where the shapes differ. The pair rule grew with it: a `vorm` on 4 or 5 makes the row, the other goes in whole
unless it has its own `vorm` — a `vorm` is never overwritten by the partner's choice, also not by "Hele foto
tonen" on the partner (`bewaar()` keeps `uitsnedeVan()` of the other and only sets `heel`). The editor shows the
shape on a logarithmic slider (as far left is as much narrower as right is wider), names it with `vormTekst()`
("zoals de foto: liggend 3:2" while automatic), and rebuilds its frame from the expected shape until the sheet
has drawn it, so dragging the slider shows the frame change at once. Measured on the user's case: Detail 2's
drawing (3:4) in a liggend 2:1 slot at 50 % stands 75 pt wide with 37 pt of white either side instead of filling
a portrait twin. `controleer-logica.mjs` went from 878 to 895 checks: the new bounds and the absent `vorm`, the
names, the pair rule with a `vorm` on either side, `rasterVormen()`, the grid with a chosen shape on 1, 3 and
4|5, the 3,000-case sweep now also at 25 % and 50 % (covered from 100 % up, white on at least one side and
never half outside below), 50 % at x = 0 / y = 1, and heel in a square slot; the sweep was made to fail once on
purpose by flipping the sign of x for a photo smaller than its slot.
