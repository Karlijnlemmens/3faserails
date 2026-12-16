#!/usr/bin/env node
/* Maakt de proefoffertes voor tools/controleer-logica.mjs: dezelfde offerte (de opmaak
   van een Distrilight-offerte van december 2026, met een verzonnen installateur,
   verzonnen prijzen en één omschrijving die van de catalogus afwijkt) uit drie
   verschillende PDF-makers, zodat de lezer (pdf-lezer.js, offerte-lezer.js) bewezen is
   op drie manieren waarop tekst in een PDF kan staan:
     tools/proef-offerte.pdf             Chromium (Playwright) uit HTML: Type0-fonts
                                         (Identity-H) met ToUnicode, de tekst per stuk
                                         gepositioneerd, twee pagina's met de tabelkop
                                         op beide (A5, zodat hij overloopt)
     tools/proef-offerte-helvetica.pdf   pdf-lib met het standaardfont Helvetica: geen
                                         ToUnicode, WinAnsi, één pagina
     tools/proef-offerte-libreoffice.pdf LibreOffice uit dezelfde HTML (alleen als
                                         soffice op deze machine staat)
   Gebruik, vanuit de hoofdmap:  node tools/maak-proef-offerte.mjs
   De PDF's staan in git; dit script hoeft alleen opnieuw te draaien als de proefoffer-
   te verandert. Playwright en LibreOffice zijn alleen hier nodig, nooit in de tools. */
import { writeFileSync, existsSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ---- de offerte zelf (alles verzonnen behalve de artikelen) ---- */
export const PROEF_OFFERTE = {
  nummer: '3127224', datum: '15-12-2026', geldig: '14-01-2027', debiteur: '16158', levering: 'Palletvervoer',
  referentie: 'Proefproject Goes', betaling: 'Nader te bepalen',
  aan: ['Proef Installatietechniek B.V.', 'Kloosterweg 16', '4421 PV  KAPELLE', 'Nederland'],
  regels: [
    ['1', '-', 'CODE A1', '', ''],
    ['3', 'WSF1092393-PH-ST3', 'Pragmalux LED Downlight Mondial IP54 facet wit standaard 13,5-25,5W 1700-3200lm 3000K-3500K-4000K 3-CCT CRI>90 UGR<19 60D BØ226 - GØ200-210 +Philips driver incl.3P snoer', '8720391097268', '10,00'],
    ['1', '-', 'CODE A2', '', ''],
    ['3', 'WF1036357-ST3', 'Pragmalux LED Downlight Mondial PIR IP54 facet wit 13-18W 1450-2100lm 3000K-3500K-4000K 3-CCT UGR<19 60D BØ176 - GØ150-160 +LED Driver incl.3P aansluitsnoer', '8720391098371', '10,00'],
    ['1', '-', 'CODE B', '', ''],
    ['12', '1000930', 'Pragmalux LED Paneel 60x60cm Sigma G2 IP44 38W 3000K-4000K 2-CCT UGR<19 (4x14W) Excl. Driver', '8720391000930', '10,00'],
    ['12', '4396326-900-GST3', 'Philips Driver Xitanium 40W/m 900mA 44V DS I 230V incl. DC Kabel incl.3P aansluitsnoer', '8720391048741', '10,00'],
    ['1', '-', 'CODE C - NV', '', ''],
    ['2', '2028548-N', 'Pragmalux LED Plafonnière / Wandarmatuur Lumio-M Wit Ø335 IP65 IK10 7,5-19W 850-2400lm 2700K-3000K-4000K 3-CCT + noodmodule 3uur autotest', '8721432028630', '10,00'],
    ['1', '-', 'CODE D', '', ''],
    ['2', '1029085-S', 'Pragmalux LED Plafonnière / Wandarmatuur Polo G3 IP64 12W 3000K-6000K 3-CCT 1000-1100lm Ø280 (2x18W) +Bewegingssensor', '8720391030821', '10,00'],
    ['1', '-', 'CODE E', '', ''],
    ['2', '1000480', 'Pragmalux LED TL Waterdicht Armatuur Hermes IP66 150cm 30-53W 3000K-6000K 3-CCT 4150-7700lm 5x2,5mm Doorvoerbedrading (2x58W)', '8720391000480', '10,00'],
    ['1', '-', 'LICHTLIJNEN', '', ''],
    ['2', '1027692', 'Pragmalux PRX-Line draagprofiel aluminium 2BU 3056mm wit 7x2,5mm2', '8720391027692', '10,00'],
    ['6', '1027708', 'Pragmalux PRX-Line draagprofiel aluminium 3BU 4584mm wit 7x2,5mm2', '8720391027708', '10,00'],
    ['2', '1027715', 'Pragmalux PRX-Line draagprofiel elektro feed-in box 250mm 7x2,5mm2 wit', '8720391027715', '10,00'],
    ['2', '1027722', 'Pragmalux PRX-Line draagprofiel afsluitbox 250mm excl. bedrading wit', '8720391027722', '10,00'],
    ['20', '1006444', 'Pragmalux PRX-Line pendelset 1x bevestigingsklembeugel incl. 200cm staal kettingophanging', '8720391006444', '10,00'],
    ['20', '1044365', 'Pragmalux PRX-Line verstelbare bevestigingsbeugel met een varkensstaartje t.b.v. kettingophanging excl. Ketting', '8720391044365', '10,00'],
    ['2', '1088204', 'PRX-Line damwandhaak hard verzinkte draad Ø 4.0mm 30D hoek', '8720391088204', '10,00'],
    ['12', '4090-L-HO', 'Pragmalux PRX-Line LED module HO 1525mm dipswitch 75-220W 12500-3765lm 4000K 50D gr', '8720391082981', '10,00'],
    ['6', '1006314', 'Pragmalux PRX-Line blindplaat afdekking 1528mm kunststof wit', '8720391006314', '10,00'],
    ['4', '1005065-M', 'Pragmalux PRX Lichtlijn blindplaat + Noodverlichting Maximus IP65 6,5-10W 1000-1500lm LiFePO4 1uur Zelftest', '8721432039698', '10,00'],
    ['1', '-', 'NV1', '', ''],
    ['2', '1036571', 'Pragmalux DOT PLUS inbouw noodarmatuur, niet-continu, 2,4W 280-330lm, 1h autotest, open ruimte en gang lens, Ø95x33,5mm, met pasring Ø145mm, wit', '8720391036571', '10,00'],
  ],
};
const totaal = (aantal, prijs) => prijs ? (Number(aantal) * Number(prijs.replace(',', '.'))).toFixed(2).replace('.', ',') : '0,00';
const esc = s => String(s).replace(/[&<>]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'})[c]);

/* ---- de HTML (voor Chromium en LibreOffice) ---- */
export function proefOfferteHtml(o = PROEF_OFFERTE){
  const rij = r => `<tr><td class="r">${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td><td class="r">${r[4] ? '€ ' + esc(r[4]) : '€ 0,00'}</td><td class="r">€ ${esc(totaal(r[0], r[4]))}</td></tr>`;
  return `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>Offerte ${esc(o.nummer)}</title>
<style>
@page{size:A5; margin:12mm 10mm;}
body{font-family:"Liberation Sans", Arial, sans-serif; font-size:7.5pt; color:#000; margin:0;}
h1{font-size:18pt; margin:0; text-align:right;}
.kop{display:flex; justify-content:space-between; margin-bottom:8mm;}
.kop table{border-collapse:collapse;} .kop td{padding:0 6mm 1mm 0; vertical-align:top;}
.aan{border:0.4pt solid #000; padding:2mm 3mm; min-width:45mm;}
.aan b{display:block; margin-bottom:1mm;}
table.regels{border-collapse:collapse; width:100%;}
table.regels th{text-align:left; border-bottom:0.6pt solid #000; padding:1mm 1.5mm; font-size:8pt;}
table.regels td{padding:0.8mm 1.5mm; vertical-align:top;}
table.regels .r, table.regels th.r{text-align:right;}
thead{display:table-header-group;}
.voet{margin-top:8mm; border-top:0.4pt solid #000; padding-top:2mm; font-size:6.5pt;}
</style></head><body>
<div class="kop"><div><h1 style="text-align:left">OFFERTE</h1><div><b>Offertenummer:</b> ${esc(o.nummer)}</div>
<table><tr><td>Offertedatum:</td><td>${esc(o.datum)}</td></tr><tr><td>Offerte geldig t/m:</td><td>${esc(o.geldig)}</td></tr>
<tr><td>Debiteuren nr:</td><td>${esc(o.debiteur)}</td></tr><tr><td>Leveringswijze:</td><td>${esc(o.levering)}</td></tr>
<tr><td>Uw Referentie:</td><td>${esc(o.referentie)}</td></tr><tr><td>Betalingsconditie:</td><td>${esc(o.betaling)}</td></tr></table></div>
<div class="aan"><b>Offerte aan:</b>${o.aan.map(r => '<div>' + esc(r) + '</div>').join('')}</div></div>
<table class="regels"><thead><tr><th class="r">Aantal</th><th>Productcode</th><th>Omschrijving</th><th>Ean</th><th class="r">Prijs p. st.</th><th class="r">Totaal</th></tr></thead>
<tbody>${o.regels.map(rij).join('\n')}</tbody></table>
<div class="voet">Distrilight - POL Lighting Group B.V. · Hastelweg 269 · 5652CV Eindhoven · Telefoon: +31 (0)40 - 209 49 00<br>
Al onze aanbiedingen zijn voor de verkoop en levering van producten onderworpen aan onze algemene voorwaarden.</div>
</body></html>`;
}

/* ---- pdf-lib met Helvetica: zelf uitgezet, zoals een rapportgenerator dat doet ---- */
export async function proefOffertePdfLib(o = PROEF_OFFERTE){
  const L = require(join(root, 'vendor/pdf-lib.min.js'));
  const doc = await L.PDFDocument.create();
  const font = await doc.embedFont(L.StandardFonts.Helvetica), vet = await doc.embedFont(L.StandardFonts.HelveticaBold);
  const page = doc.addPage([595.28, 841.89]);
  const H = page.getHeight();
  const tekst = (t, x, y, f = font, g = 7.5) => page.drawText(t, {x, y:H - y, size:g, font:f});
  const rechts = (t, x2, y, f = font, g = 7.5) => tekst(t, x2 - f.widthOfTextAtSize(t, g), y, f, g);
  tekst('OFFERTE', 330, 50, vet, 18); tekst('Offertenummer:', 330, 64, vet, 7.5); tekst(o.nummer, 400, 64);
  const links = [['Offertedatum:', o.datum], ['Offerte geldig t/m:', o.geldig], ['Debiteuren nr:', o.debiteur], ['Leveringswijze:', o.levering], ['Uw Referentie:', o.referentie], ['Betalingsconditie:', o.betaling]];
  links.forEach(([k, v], i) => { tekst(k, 40, 95 + i * 13, vet); tekst(v, 120, 95 + i * 13); });
  page.drawRectangle({x:330, y:H - 150, width:220, height:60, borderWidth:0.5, borderColor:L.rgb(0, 0, 0)});
  tekst('Offerte aan:', 336, 103, vet);
  o.aan.forEach((r, i) => tekst(r, 336, 116 + i * 10));
  /* de tabel: Aantal rechts uitgelijnd op 62, Productcode op 70, Omschrijving op 160 (tot 365), Ean op 370, prijzen rechts */
  const K = {aantal:62, code:70, oms:160, omsEind:366, ean:372, prijs:490, totaal:555};
  let y = 200;
  tekst('Aantal', 40, y, vet, 8); tekst('Productcode', K.code, y, vet, 8); tekst('Omschrijving', K.oms, y, vet, 8); tekst('Ean', K.ean, y, vet, 8);
  rechts('Prijs p. st.', K.prijs, y, vet, 8); rechts('Totaal', K.totaal, y, vet, 8);
  page.drawLine({start:{x:40, y:H - y - 4}, end:{x:555, y:H - y - 4}, thickness:0.6});
  y += 14;
  const wikkel = t => { const uit = []; let regel = ''; t.split(' ').forEach(w => { const p = regel ? regel + ' ' + w : w; if(font.widthOfTextAtSize(p, 7.5) > K.omsEind - K.oms){ uit.push(regel); regel = w; } else regel = p; }); if(regel) uit.push(regel); return uit; };
  o.regels.forEach(r => {
    const regels = wikkel(r[2]);
    rechts(r[0], K.aantal, y); tekst(r[1], K.code, y); tekst(regels[0], K.oms, y); if(r[3]) tekst(r[3], K.ean, y);
    rechts('€ ' + (r[4] || '0,00'), K.prijs, y); rechts('€ ' + totaal(r[0], r[4]), K.totaal, y);
    regels.slice(1).forEach((t, i) => tekst(t, K.oms, y + 9 * (i + 1)));
    y += 9 * regels.length + 3;
  });
  tekst('Distrilight - POL Lighting Group B.V.   Hastelweg 269   5652CV Eindhoven', 40, 790, font, 6.5);
  tekst('Al onze aanbiedingen zijn voor de verkoop en levering van producten onderworpen aan onze algemene voorwaarden.', 40, 800, font, 6.5);
  return doc.save();
}

async function hoofd(){
  const html = proefOfferteHtml();
  writeFileSync(join(root, 'tools/proef-offerte-helvetica.pdf'), await proefOffertePdfLib());
  console.log('tools/proef-offerte-helvetica.pdf (pdf-lib, Helvetica)');
  try{
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.setContent(html, {waitUntil:'load'});
    const pdf = await page.pdf({preferCSSPageSize:true, printBackground:false});
    await browser.close();
    writeFileSync(join(root, 'tools/proef-offerte.pdf'), pdf);
    console.log('tools/proef-offerte.pdf (Chromium)');
  }catch(e){ console.log('Chromium overgeslagen: ' + e.message.split('\n')[0]); }
  const soffice = ['/usr/bin/soffice', '/usr/bin/libreoffice', '/Applications/LibreOffice.app/Contents/MacOS/soffice', 'C:\\Program Files\\LibreOffice\\program\\soffice.exe'].find(p => existsSync(p));
  if(soffice){
    const map = mkdtempSync(join(tmpdir(), 'proef-offerte-'));
    writeFileSync(join(map, 'offerte.html'), html);
    try{
      execFileSync(soffice, ['--headless', '--convert-to', 'pdf:writer_web_pdf_Export', '--outdir', map, join(map, 'offerte.html')], {stdio:'pipe', timeout:120000});
      writeFileSync(join(root, 'tools/proef-offerte-libreoffice.pdf'), readFileSync(join(map, 'offerte.pdf')));
      console.log('tools/proef-offerte-libreoffice.pdf (LibreOffice)');
    }catch(e){ console.log('LibreOffice overgeslagen: ' + e.message.split('\n')[0]); }
    rmSync(map, {recursive:true, force:true});
  } else console.log('LibreOffice overgeslagen: geen soffice gevonden');
}
if(process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) hoofd();
