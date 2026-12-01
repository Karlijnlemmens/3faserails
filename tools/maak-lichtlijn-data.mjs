#!/usr/bin/env node
/* Bouwt lichtlijn-data.js uit docs/bronnen/lichtlijn/artikellijst.csv: de artikellijst
 * van het PRX-Line lichtlijnsysteem zoals die in het rekenwerkboek van de binnendienst
 * stond (Lichtlijn_Materialen_V6, blad Artikellijst, december 2026). Per groep de
 * artikelcode, de omschrijving, de lengte in mm en, waar het blad die geeft, het aantal
 * bouweenheden (BU; 1 BU = 1528 mm).
 *
 * De groepen: draagprofielen, elektrisch (invoer, afdekking, kappen, feed-in/out,
 * doorvoerstuk, middenvoeding), montage, modules (alle LED-modules, 295 codes),
 * blindplaten en sensoren (blindplaat + sensor). De lichtlijntool (lichtlijn.html)
 * kent alleen wat hier staat: een combinatie die niet in de lijst voorkomt wordt niet
 * aangeboden, en een noodvariant die er niet is wordt niet verzonnen.
 *
 * Gebruik, vanuit de hoofdmap van het project:
 *     node tools/maak-lichtlijn-data.mjs
 *
 * controleer-suite.mjs rekent de vingerafdruk in de kop na en meldt het als het bestand
 * niet meer bij de csv hoort. Alleen code, omschrijving, lengte en BU gaan mee; de lijst
 * had geen prijzen (de repo is openbaar).
 *
 * Waarom een .js en geen fetch van de csv: de tools draaien vanaf schijf (file://), en
 * daar blokkeert de browser fetch() van een lokaal bestand. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BRON = 'docs/bronnen/lichtlijn/artikellijst.csv';
const vinger = tekst => createHash('sha256').update(tekst.replace(/\r\n/g, '\n'), 'utf8').digest('hex').slice(0, 16);

const bron = readFileSync(join(root, BRON), 'utf8');
const regels = bron.split(/\r?\n/).filter(Boolean);
const kop = regels.shift().split(';');
if(kop.join(';') !== 'groep;artikelcode;omschrijving;lengte_mm;bu')
  throw new Error('onverwachte kolommen in ' + BRON + ': ' + kop.join(';'));

const data = {};
const gezien = new Set();
for(const r of regels){
  const [groep, code, oms, mm, bu] = r.split(';');
  if(!groep || !code) throw new Error('onleesbare regel: ' + r.slice(0, 80));
  const c = code.trim();
  if(gezien.has(c)) throw new Error('artikelcode twee keer in de lijst: ' + c);
  gezien.add(c);
  const item = {code: c, oms: (oms || '').replace(/\s+/g, ' ').trim()};
  if(mm !== '' && mm !== undefined) item.mm = Number(mm);
  if(bu === '1/3') item.bu = 1/3;
  else if(bu === '2/3') item.bu = 2/3;
  else if(bu !== '' && bu !== undefined) item.bu = Number(bu);
  (data[groep] = data[groep] || []).push(item);
}
for(const g of ['draagprofielen', 'elektrisch', 'montage', 'modules', 'blindplaten', 'sensoren_nood'])
  if(!data[g] || !data[g].length) throw new Error('groep ontbreekt in de lijst: ' + g);

writeFileSync(join(root, 'lichtlijn-data.js'),
  '/* Gegenereerd door tools/maak-lichtlijn-data.mjs uit ' + BRON + ' - niet met de hand\n'
  + '   aanpassen. De artikellijst van het PRX-Line lichtlijnsysteem: per groep code, omschrijving,\n'
  + '   lengte (mm) en bouweenheden (bu). bron-vingerafdruk artikellijst.csv=' + vinger(bron) + ' */\n'
  + 'window.LICHTLIJN_DATA = ' + JSON.stringify(data) + ';\n');
console.log('lichtlijn-data.js geschreven - ' + gezien.size + ' artikelcodes in '
  + Object.keys(data).length + ' groepen (' + data.modules.length + ' modules).');
