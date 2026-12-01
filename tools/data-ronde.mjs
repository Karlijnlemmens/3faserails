#!/usr/bin/env node
/* De data-ronde: alles wat uit de productdata gebouwd wordt, in de vaste volgorde,
 * en daarna de controles. Eén commando in plaats van vijf die je in de juiste
 * volgorde moet onthouden (zie docs/WERKWIJZE.md, E).
 *
 * Gebruik, vanuit de hoofdmap van het project:
 *     node tools/data-ronde.mjs
 *         bouwt opnieuw uit wat er in vergelijker/data/ staat en draait de controles
 *     node tools/data-ronde.mjs ~/Downloads/export.xlsx catalogus --aanvullen
 *         knipt eerst de export naar vergelijker/data/bron/catalogus.csv (drie
 *         kolommen, geen prijzen - de repo is openbaar) en doet dan hetzelfde;
 *         zonder --aanvullen vervangt de export het hele csv-bestand
 *
 * De stappen, in deze volgorde omdat elke stap van de vorige leest:
 *   1. knip-export.py          export.xlsx → data/bron/<naam>.csv   (alleen met een export)
 *   2. bouw-data.py            data/bron/*.csv + families.json → data/armaturen.json
 *   3. bouw-armaturen-data.py  armaturen.json → armaturen-data.js  (presenters.html)
 *   4. maak-catalogus-data.mjs alle csv's → catalogus-data.js      (codezoeker)
 *   5. bouw-tool.py            armaturen.json + index-template.html → vergelijking.html
 *   6. controleer-alles.mjs    de vijf controles
 *
 * Het script stopt bij de eerste stap die misgaat en zegt welke. Wat er NIET door
 * gaat: een presenter-PDF (tools/maak-presenters.mjs, met alle bron-PDF's), de
 * rail-figuren (tools/maak-rail-figuren.mjs) en een werkboek van een collega
 * (tools/schoon-werkboek.py eerst).
 *
 * Eindigt met de afsluitcode van de stap die faalde, of 0.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const python = ['python3', 'python'].find(p => !spawnSync(p, ['--version']).error) || 'python3';

const arg = process.argv.slice(2);
const vlaggen = arg.filter(a => a.startsWith('--'));
const los = arg.filter(a => !a.startsWith('--'));
if(los.length === 1 || los.length > 2 || vlaggen.some(v => v !== '--aanvullen')){
  console.error('Gebruik: node tools/data-ronde.mjs [<export.xlsx> <naam> [--aanvullen]]');
  process.exit(1);
}
if(los.length === 2 && !existsSync(los[0])){
  console.error('Export niet gevonden: ' + los[0]);
  process.exit(1);
}

const stappen = [];
if(los.length === 2) stappen.push(['knippen van de export', python, ['vergelijker/knip-export.py', los[0], los[1], ...vlaggen]]);
stappen.push(
  ['productdata bouwen (armaturen.json)',       python,          ['vergelijker/bouw-data.py']],
  ['armaturen-data.js bouwen',                  python,          ['vergelijker/bouw-armaturen-data.py']],
  ['catalogus-data.js bouwen',                  process.execPath, ['tools/maak-catalogus-data.mjs']],
  ['vergelijking.html bouwen',                  python,          ['vergelijker/bouw-tool.py']],
  ['controles',                                 process.execPath, ['tools/controleer-alles.mjs']],
);

console.log('Data-ronde: ' + stappen.length + ' stappen\n');
let n = 0;
for(const [naam, cmd, args] of stappen){
  n++;
  console.log('--- ' + n + '/' + stappen.length + '  ' + naam);
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit' });
  if(r.error || r.status !== 0){
    console.error('\nGestopt bij stap ' + n + ' (' + naam + ')' + (r.error ? ': ' + r.error.message : ', afsluitcode ' + r.status) + '.');
    console.error('Wat erna komt is niet gedaan; los dit eerst op en draai het script opnieuw.');
    process.exit(r.status || 1);
  }
  console.log('');
}
console.log('Data-ronde klaar: alle ' + stappen.length + ' stappen goed.');
console.log('Kijk met "git status" wat er veranderd is voordat je commit.');
