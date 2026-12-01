# Presenters — `presenters.html`

> Part of the Distrilight tools suite — start from `CLAUDE.md` in the repo root, which
> holds the hard rules, the map of the repo and how to check a change. This file is
> the depth for one tool: read it before you change `presenters.html`.
> The suite's house-style rule — everything Distrilight except these Pragmalux
> presenters — is in `CLAUDE.md`.

## How it works now

**Purpose.** `presenters.html` composes a Pragmalux **product sheet for a product family** from the product
data: pick a family, tick the variants that take part, add sales text and photos, and download the PDF.
Everything is drawn in `bouwBlad()` with `PdfHuisstijl.tekenaar()` (`pdf-huisstijl.js` over
`vendor/pdf-lib.min.js`).

**Data source.** `armaturen-data.js` sets `window.ARMATUREN_DATA`; `bereik`, `kort`, `jaNee` and `dimTekst` (the spelling of the values) come from the shared `productdata.js` since December 2026, because the DLC tool writes a Pragmalux special from the same data. The page reads it as `DATA` and `FAMILIES =
DATA.families`. It is the same product data the vergelijker uses, generated from
`vergelijker/data/armaturen.json` by `python3 vergelijker/bouw-armaturen-data.py` and committed. The data has no
prices, no photos and no accessories, so those come from the user or are left out. `familie()` is the chosen
family, `gekozenVarianten()` its variants minus those in `S.uit[artikelcode]`.

**Live preview.** The right-hand `#voorbeeld` iframe shows the real PDF, not an HTML mock-up: `plan()` debounces
(350 ms) into `ververs()`, which runs `bouwBlad()` and sets the iframe `src` to a blob URL. The export is the
same bytes, so preview and PDF cannot drift.

**Specs.** The `SPECS` table lists every spec the sheet can show (`k` key, `l` label, `bron` family or variant,
`reeks` accessor, `eh` unit, `voor` prefix); `SPECS_STANDAARD` is the default selection for the at-a-glance bar.
`specWaarden()`/`specTekst()` produce the text; a `reeks` spec is summarised across the selected variants by
`reeksSamen()`/`bereik()`/`samen()` into one range ("6-21W"). `specBalk()` draws the bar.

**Product photos.** `armatuur-beelden.js` sets `window.ARMATUUR_BEELDEN` (data URIs); the page copies it into
`BEELDEN`. The `<script>` tag has `onerror="window.ARMATUUR_BEELDEN_ONTBREEKT=true"` so the Productfoto's card
can say the file is missing; the file is written by the tool itself (`schrijfBeeldbestand()`, button
"Beeldbestand opslaan") and dropped in the repo root; never ship it empty. Photos are added per key in the
"Productfoto's" card (`fotoVak`, `zetFoto`, `leesAfbeelding`); `beeldVoorVariant(fam, v)` looks a photo up from
specific to general: `artikelcode`, `basiscode`, `variantSleutel(fam, v)`
(`<familie-id>--<uitvoering>--<kleur>`), `<familie-id>--<kleur>`, `<familie-id>`. Photos go through a canvas,
which is why they must be baked into a `.js` file rather than read from a folder over `file://`.

**Theme.** The sheet is Pragmalux-branded: `bouwBlad()` calls `zetThema('pragmalux')` and passes
`fonts:'pragmalux'` to the `tekenaar`, so only the Pragmalux logo and heading font are embedded; there is no
theme switch. `bladKop()`, `naamDelen()` and `bladVoet()` draw the header, the two-weight name and the footer.

**Settings.** `S` holds the state (`familieId`, `toon` toggles, `uit`, texts, `hero`); `bewaar()` stores it per
family under `BEWAARSLEUTEL` (`'distrilight-presenters-v1'`) in `localStorage`, `haalOp(familieId)` restores it
when `zetFamilie(id)` runs. The photos (`hero`, `extra`) are saved too; when that exceeds the storage quota,
`bewaar()` saves the settings again without them rather than nothing.

**Where to look.**
- `presenters.html` — `SPECS`/`SPECS_STANDAARD`/`reeksSamen` (specs),
  `BEELDEN`/`beeldVoorVariant`/`schrijfBeeldbestand` (photos), `bewaar`/`haalOp`/`BEWAARSLEUTEL` (settings),
  `tekenPaneel` (the panel), `bouwBlad` (the sheet), `plan`/`ververs` (preview).
- `armaturen-data.js` (generated) and `vergelijker/bouw-armaturen-data.py`.
- `armatuur-beelden.js` — written by this tool; `presenters/ag14.js` — the genuine Pragmalux presenter the
  layout follows.
- `pdf-huisstijl.js` — `PdfHuisstijl.tekenaar`, `zetThema`, `THEMAS`.
- `docs/gedeeld.md` — the PDF layer; `tools/familiebladen/` for sheets in the real familieblad layout.

## Background and history

`presenters.html` is the **Presenters** tool: pick a product family and it composes a product sheet from the data — heading, an at-a-glance spec bar, sales text, images, a spec table and the assortment. Its live preview on the right is not an HTML mock-up of the sheet but **the real PDF** in an iframe, regenerated (debounced) on every change, so the preview cannot drift from the export. Settings are kept per family in `localStorage`.

The sheet carries the **Pragmalux** house style, not Distrilight's: every fixture in the data is a Pragmalux product. The layout follows the genuine Pragmalux presenters that are already in the repo (`presenters/ag14.js` is the one for the Essence G2 downlight, the same family the tool generates for) — a deep navy header block with the wordmark, the name set in two weights of Sofia Sans Extra Condensed (fixture type light, product line bold) over a thin rule, light table headers instead of a solid navy bar, and no grey diagonal footer shape (that one is Distrilight's). What the repo does **not** hold is Pragmalux's diamond pattern artwork (`merk/ruitpatroon.png` is Distrilight blue), their icon set (IP/IK/DALI/3CCT badges) or product photography, so the header block stays flat and images come from the user.

**Product photos** live in `armatuur-beelden.js` in the repo root (`window.ARMATUUR_BEELDEN`), as data URIs. That file is not in the repo yet and is deliberately **not** shipped empty — the tool writes it, and an empty copy would compete with the real one. The `<script>` tag carries an `onerror` that sets `window.ARMATUUR_BEELDEN_ONTBREEKT`, so the Productfoto's card can say the file is missing; the "Failed to load resource" line in the console stays, because the browser writes that itself for any file that is not there, `onerror` or not (checked). They cannot be plain files in a folder: opened over `file://` the browser refuses to read a local image back out of a canvas (`SecurityError: Tainted canvases may not be exported`), so it never reaches the PDF — the same reason the presenters and the brand assets are baked into `.js` files. The presenters tool writes that file itself: add photos in its "Productfoto's" card and press **Beeldbestand opslaan**, then drop the download in the repo root. Keys are matched from specific to general — `artikelcode`, `basiscode`, `<familie-id>--<uitvoering>--<kleur>`, `<familie-id>--<kleur>`, `<familie-id>` — so one photo per visually distinct variant covers a whole series (the Essence G2's 72 articles need six, plus one for the series as a whole).

It reads `armaturen-data.js` in the repo root — the same product data the vergelijker uses, wrapped as `window.ARMATUREN_DATA` because `fetch()` is blocked over `file://` and this page, unlike `vergelijking.html`, is not generated. Regenerate it with `python3 vergelijker/bouw-armaturen-data.py` after every change to `vergelijker/data/armaturen.json`; the file is committed.

What the tool can fill in by itself is limited by the data: there are no prices, no product photography and no accessories in `armaturen.json`, so images and sales copy are supplied by the user (paste with Ctrl+V or pick a file) and prices are left out entirely. (For a sheet in the layout of the real Pragmalux familiebladen, for a fixture that has none, there is `tools/familiebladen/` — see `docs/gedeeld.md`.) The spec catalogue is the `SPECS` table in the page; numeric fields (`reeks`) are summarised into one range across the selected variants — a family with 6, 9, 15 and 21 W reads "6-21W", not four separate values.
