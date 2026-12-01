#!/usr/bin/env node
/* Zet presenter-PDF's om naar de bestanden die de Railconfigurator inleest.
 *
 * Gebruik:
 *   1. Zet de presenter-PDF's in de map  presenters-bron/  met de groeps-id of de
 *      groepsnaam als bestandsnaam, bijvoorbeeld:
 *          presenters-bron/ag01.pdf        (op id)
 *          presenters-bron/Punto.pdf       (op naam - hoofdletters maken niet uit)
 *          presenters-bron/rail.pdf        (de 3-Fase Rail presenter)
 *   2. Draai vanuit de hoofdmap van het project:
 *          node tools/maak-presenters.mjs
 *
 * Het script schrijft dan  presenters/<id>.js  per presenter en werkt de lijst in
 * presenters-data.js bij. Draai het opnieuw zodra er een presenter bijkomt of wijzigt.
 *
 * Geen npm-pakketten nodig - alleen Node zelf.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bronDir = join(root, 'presenters-bron');
const uitDir = join(root, 'presenters');
const dataBestand = join(root, 'presenters-data.js');

/* Moet minstens gelijk blijven aan ARM_GROEPEN in index.html (alle ag*-ids moeten
 * hier ook staan). 'achterpaginas' is geen armatuurtype maar de vaste achterpagina's
 * die altijd, ongevraagd, achteraan de eind-PDF komen (zie assembleFinalPdf in
 * index.html) - net als 'rail' krijgt hij geen codestempel en staat hij niet in het
 * armaturenboek. De 'lichtlijn-*'-ids horen niet bij ARM_GROEPEN en worden nergens
 * in index.html gebruikt - ze staan hier zodat hun presenter-PDF's alvast
 * gecomprimeerd en ingebakken worden voor de nog te bouwen lichtlijn.html. */
const GROEPEN = [
  ['rail', '3-Fase Rail'],
  ['lichtlijn-prxline', 'Lichtlijn PRX-Line'], /* standaard lichtlijn */
  ['lichtlijn-uniline', 'Lichtlijn PRX-Uniline'],
  ['lichtlijn-retroline', 'Lichtlijn Retroline PRX'],
  ['ag01', 'Punto'], ['ag02', 'Piccolo'], ['ag03', 'Dio'], ['ag04', 'Alto'],
  ['ag05', 'Skyline'], ['ag06', 'Arda'], ['ag07', 'Orion'], ['ag08', 'Notra'],
  ['ag09', 'Ario'], ['ag10', 'Lustra'], ['ag11', 'Fendi'], ['ag12', 'Altoflood'],
  ['ag13', 'Paneel Essence G3'], ['ag14', 'Downlight Essence G2'], ['ag15', 'Mondial Pir'],
  ['ag16', 'Bandraster Miro'], ['ag17', 'Downlight Essence Pir'], ['ag18', 'Downlight Essence Ugr'],
  ['ag19', 'Downlight Fora IP65'], ['ag20', 'Downlight Mado'], ['ag21', 'Downlight Mondial'],
  ['ag22', 'Downlight Spectre'], ['ag23', 'In-/Opbouw Downlight Luna G2'], ['ag24', 'Mondial Nood'],
  ['ag25', 'Mondial Opbouw Pendel'], ['ag26', 'Mondial Track'], ['ag27', 'Opbouw Downlight Relio'],
  ['ag28', 'Paneel Conto'], ['ag29', 'Paneel Easy G2'], ['ag30', 'Paneel Flexcore'],
  ['ag31', 'Paneel Modul'], ['ag32', 'Paneel Optic'], ['ag33', 'Paneel Rondix'],
  ['ag34', 'Paneel Sigma G2 IP44'], ['ag35', 'Paneel Wingar'],
  ['ag36', 'BRIQ'], ['ag37', 'Inbouwspot Alpha'], ['ag38', 'Inbouwspot Apollo Round'],
  ['ag39', 'Lumio'], ['ag40', 'Noodverlichting Dot'], ['ag41', 'Noodverlichting Uni'],
  ['ag42', 'Waterdicht Hermes'],
  ['ag43', 'Module Mico'],
  ['ag44', 'Neo'],
  ['ag45', 'Auva G2'], ['ag46', 'Auva G2 Anticorrosie'], ['ag47', 'Breedstraler Auva G3'],
  ['ag48', 'Bulkhead Ovalo'], ['ag49', 'Bulkhead Venus G2'], ['ag50', 'Facio'],
  ['ag51', 'Gevelarmatuur Mura'], ['ag52', 'Gevelarmatuur Rocq'], ['ag53', 'Waterdicht Value V3'],
  ['ag54', 'Wandarmatuur Blocq'], ['ag55', 'Parono'], ['ag56', 'Waterdicht Essence G3 IP66'],
  ['ag57', 'Waterdicht Hera IP66'], ['ag58', 'Plano IP54'], ['ag59', 'Re-Light'],
  ['ag60', 'Spiegelarmatuur Aqualis Rond'], ['ag61', 'Spiegelarmatuur Aqualis Vierkant'],
  ['ag62', 'Spiegelarmatuur Softshine'], ['ag63', 'Squalo Mini IP65'], ['ag64', 'Spiegelarmatuur Spigo'],
  ['ag65', 'Sparta UGR'], ['ag66', 'Gevelarmatuur Deca'], ['ag67', 'Gevelarmatuur Squalo'],
  ['ag68', 'Highbay Clean IP69K G2'], ['ag69', 'Batten Essence'], ['ag70', 'Batten Lumea'],
  ['ag71', 'Highbay Storm G3'], ['ag72', 'Lowbay Copa G2'], ['ag73', 'Montagebalk Linea'],
  ['ag74', 'Moon'], ['ag75', 'Noodverlichting Dot IP65'], ['ag76', 'Noodverlichting Dot Plus'],
  ['ag77', 'Noodverlichting Dot XL'], ['ag78', 'Noodverlichting Kit'], ['ag79', 'Noodverlichting Maximus'],
  ['ag80', 'Noodverlichting Norma'], ['ag81', 'Noodverlichting Picto'], ['ag82', 'Paneel Sigma G2 IP65'],
  ['ag83', 'Pendelarmatuur Circo'], ['ag84', 'Polo G3'], ['ag85', 'Portiekarmatuur Port M'],
  ['ag86', 'Spot Scopa'], ['ag87', 'Spot Vita'], ['ag88', 'Wandarmatuur Qube IP65'],
  ['ag89', 'Sparta Pro'], ['ag90', 'Dura'], ['ag91', 'Highbay Lineo'],
  ['ag92', 'Opbouwspot Cubo'], ['ag93', 'Opbouwspot Kaja'], ['ag94', 'Opbouwspot Penda'],
  ['ag95', 'Portiekarmatuur Port S'], ['ag96', 'Sirius'], ['ag97', 'Sparta Eco'],
  ['ag98', 'Spot Adjusto G2'], ['ag99', 'Spot Casso'], ['ag100', 'Spot Fasio'],
  ['ag101', 'Spot Pico'], ['ag102', 'Spot Ponto'], ['ag103', 'Spot Projecto'],
  ['ag104', 'Spot Squadro'], ['ag105', 'Straatverlichting Strada'], ['ag106', 'Waterdicht Essence Classic G2'],
  ['ag107', 'Waterdicht Essence Slim'], ['ag108', 'Waterdicht Typhoon'], ['ag109', 'Pendelarmatuur Orion'],
  ['ag110', 'Spot Vapor IP65'],
  /* productlancering september 2026 */
  ['ag111', 'Highbay Essence IP65'], ['ag112', 'Highbay Clean HACCP G3'], ['ag113', 'LED Half-inbouwspot Ario'],
  ['ag114', 'Eclipse'], ['ag115', 'Titandisc'], ['ag116', 'Aludisc'], ['ag117', 'Soladisc IP65'],
  ['ag118', 'Soladisc IP44'], ['ag119', 'Waterdicht Cyclone'], ['ag120', 'Portiekarmatuur Port-Nova'], ['ag121', 'Rondisc'],
  ['ag122', 'Opus'], ['ag123', 'Wandarmatuur Verto'],
  ['ag124', 'Zena Rond'], ['ag125', 'Zena Rond 2V'], ['ag126', 'Zena Vierkant'], ['ag127', 'Zena Vierkant 2V'],
  ['ag128', 'Valento'], ['ag129', 'Wandarmatuur Waldo'],
  /* december 2026 */
  ['ag130', 'Noodverlichting Juno'],
  ['achterpaginas', 'AB Achterpaginas'],
  /* Het hoofdstukblad "Lichtberekening" van het totale projectboek: het armaturenboek zet
     het vóór een ingeladen lichtplan, direct na de introductie. Net als 'achterpaginas'
     een vast ontworpen blad zonder codestempel, geen armatuurtype. */
  ['lichtberekening', 'AB Lichtberekening'],
];
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const opNaam = new Map();
for (const [id, naam] of GROEPEN) { opNaam.set(id, id); opNaam.set(norm(naam), id); }

if (!existsSync(bronDir)) {
  console.error('De map "presenters-bron" bestaat niet.\n'
    + 'Maak hem aan en zet er de presenter-PDF\'s in, bijvoorbeeld presenters-bron/Punto.pdf\n'
    + 'Geldige namen: ' + GROEPEN.map(([id, n]) => id + ' (' + n + ')').join(', '));
  process.exit(1);
}

const pdfs = readdirSync(bronDir).filter((f) => extname(f).toLowerCase() === '.pdf');
if (!pdfs.length) { console.error('Geen PDF-bestanden gevonden in ' + bronDir); process.exit(1); }

mkdirSync(uitDir, { recursive: true });

const gedaan = [];
const overgeslagen = [];
for (const bestand of pdfs) {
  const id = opNaam.get(norm(basename(bestand, extname(bestand))));
  if (!id) { overgeslagen.push(bestand); continue; }
  const pad = join(bronDir, bestand);
  const bytes = readFileSync(pad);
  if (bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
    overgeslagen.push(bestand + ' (lijkt geen PDF)');
    continue;
  }
  const b64 = bytes.toString('base64');
  const uit = join(uitDir, id + '.js');
  writeFileSync(uit,
    '/* ' + bestand + ' - automatisch gegenereerd door tools/maak-presenters.mjs. Niet met de hand aanpassen. */\n'
    + 'window.PRESENTER_DATA = window.PRESENTER_DATA || {};\n'
    /* Bracket-notatie, niet .puntnotatie: een id met een koppelteken (bv. 'lichtlijn-prxline')
       zou anders als aftrekking geparsed worden ('window.PRESENTER_DATA.lichtlijn - prxline'),
       een syntax error. */
    + "window.PRESENTER_DATA['" + id + "'] = '" + b64 + "';\n");
  gedaan.push({ id, bestand, mb: (statSync(pad).size / 1048576).toFixed(1) });
}

/* presenters-data.js herschrijven: de lijst met beschikbare presenters. Dat is wat er
   nu geschreven is PLUS wat er al in presenters/ stond: de bron-PDF's staan niet in de
   repo, dus wie één nieuw blad inbakt heeft de andere 130 niet op schijf, en een lijst
   die alleen de nieuwe noemde liet de rest uit de tool vallen. Een presenter weghalen
   doe je door presenters/<id>.js te verwijderen. */
const alGebakken = readdirSync(uitDir).filter((f) => extname(f) === '.js').map((f) => basename(f, '.js'));
const ids = [...new Set([...alGebakken, ...gedaan.map((g) => g.id)])].sort();
const naamVan = Object.fromEntries(GROEPEN);
writeFileSync(dataBestand,
`/* Welke presenter-PDF's beschikbaar zijn voor de PDF-export van de Railconfigurator.

   Dit bestand wordt gegenereerd door tools/maak-presenters.mjs - pas het niet met de
   hand aan. Zet de PDF's in presenters-bron/ en draai:

       node tools/maak-presenters.mjs

   De presenters zelf staan als los bestand in presenters/<id>.js en worden pas
   ingeladen op het moment dat er een PDF wordt gemaakt (zie presenterData() in
   index.html). Zo blijft de tool snel openen, ook met tientallen MB aan presenters.

   PRESENTER_DATA blijft bestaan voor presenters die je liever direct hier inplakt;
   die worden bij het openen al meegeladen en gaan voor op het losse bestand.

   De lijst is wat er in presenters/ staat. 'ag44' (Neo) ontbreekt bewust: die
   presenter was een lege export (twee pagina's zonder tekenopdrachten, 42 MB) en is
   weggegooid; de tool waarschuwt dat hij ontbreekt in plaats van blanco pagina's in
   te voegen. Terugzetten door het juiste familieblad als ag44 in te bakken. */
window.PRESENTER_FILES = [
${ids.map((id) => `  '${id}',   /* ${naamVan[id] || id} */`).join('\n')}
];
window.PRESENTER_DATA = window.PRESENTER_DATA || {};
`);

console.log('Klaar. ' + gedaan.length + ' presenter(s) geschreven naar presenters/:');
for (const g of gedaan) console.log('  ' + g.id.padEnd(6) + (naamVan[g.id] || '').padEnd(14) + g.mb + ' MB   <- ' + g.bestand);
const ontbreekt = GROEPEN.filter(([id]) => !ids.includes(id));
if (ontbreekt.length) console.log('\nNog geen presenter voor: ' + ontbreekt.map(([id, n]) => n + ' (' + id + ')').join(', '));
if (overgeslagen.length) console.log('\nOvergeslagen (naam hoort bij geen enkele groep): ' + overgeslagen.join(', '));
