#!/usr/bin/env node
/* Tests voor de rekenkern van de tools - zonder testrunner, zonder build.
 *
 * Gebruik, vanuit de hoofdmap van het project:
 *     node tools/controleer-logica.mjs
 *
 * Hoe dit kan zonder de code op te knippen: een tool is één HTML-bestand, maar de
 * functies die rekenen staan gewoon op het hoogste niveau van zijn <script> (of, voor
 * wat gedeeld is, in een los .js-bestand). Dit script snijdt precies die declaraties
 * eruit, plakt er export-regels achter en
 * importeert dat als module via een data:-URL. Zo draait de ECHTE code van de tool,
 * niet een kopie die uit de pas kan lopen - en hoeft er niets aan de tools zelf te
 * veranderen om ze te kunnen testen.
 *
 * Eindigt met afsluitcode 1 zodra een test faalt. Alleen Node nodig.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { runInNewContext } from 'node:vm';
import { bladRijen } from './werkboek.mjs';
import { maakProefDxf, PROEF_DXF } from './proef-tekening-dxf.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/* Eén declaratie uit de broncode halen: vanaf de regel waarop hij begint, net zolang
   regels erbij tot het geheel als javascript te ontleden valt. Haakjes tellen werkt
   hier niet - een reguliere expressie als /^\d+([.,]\d+)?$/ zit vol haakjes die niets
   openen, en function f(a){...} is al "in balans" na zijn parameterlijst. De ontleder
   van Node weet dat allemaal wel. */
function snijUit(tekst, naam){
  const regels = tekst.split('\n');
  let start = regels.findIndex(r => new RegExp('^(?:const|let|(?:async\\s+)?function)\\s+' + naam + '\\b').test(r));
  /* Anders een ingesprongen declaratie, zoals een hulpfunctie binnen de tekenlaag van
     pdf-huisstijl.js - alleen bruikbaar als die niets uit zijn omgeving nodig heeft. */
  if(start < 0) start = regels.findIndex(r => new RegExp('^\\s+(?:const|let|(?:async\\s+)?function)\\s+' + naam + '\\b').test(r));
  if(start < 0) throw new Error('niet gevonden in de broncode: ' + naam);
  for(let eind = start; eind < Math.min(regels.length, start + 400); eind++){
    const stuk = regels.slice(start, eind + 1).join('\n');
    try{ new Function(stuk); return stuk; }catch(err){ /* nog niet af */ }
  }
  throw new Error('geen einde gevonden voor: ' + naam);
}

async function laadUit(bestand, namen, extra = '', ookUit = []){
  const bron = readFileSync(join(root, bestand), 'utf8');
  const code = namen.map(n => snijUit(bron, n)).join('\n') + '\n' + extra
             + '\nexport {' + namen.concat(ookUit).join(', ') + '};\n';
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
}

/* ---------------------------------------------------------------- testraam ---- */
let gedaan = 0, mis = 0;
function is(wat, gekregen, verwacht){
  gedaan++;
  const a = JSON.stringify(gekregen), b = JSON.stringify(verwacht);
  if(a !== b){ mis++; console.log('  MIS  ' + wat + '\n       gekregen ' + a + ', verwacht ' + b); }
}

/* ============================ armatuurherkenning ============================ */
{
  const m = await laadUit('armatuur-groepen.js',
    ['ARM_GROEPEN', 'ARM_STOPWOORDEN', 'ARM_GETAL', 'ARM_CODE', 'armTokens', 'ARM_GROEP_TOKENS',
     'ARM_VOCAB', 'armSchoon', 'armZinvolleTokens', 'ARM_TYPEWOORDEN', 'ARM_TUSSENWOORDEN',
     'ARM_NAAMWOORDEN', 'armNaamZone', 'ARM_SOORT', 'armSoorten', 'ARM_GROEP_SOORT', 'armBeginSoorten',
     'armBesteGroep', 'matchArmGroep', 'ARM_SCHRIJFWIJZE', 'armSuggestie',
     'ARM_SERIES', 'armSerieKeuze', 'armKeuzeBlijft',
     'ARM_KLASSEN', 'ARM_KLASSE_LEEG', 'ARM_LOS', 'armKlasseUitTekst', 'armMontageKlasse', 'armLetter', 'armVolgorde'],
    /* armSuggestie() rekent met bewerkAfstand() uit zoeken.js, dat de tools ook laden */
    readFileSync(join(root, 'zoeken.js'), 'utf8'), ['bewerkAfstand']);
  const groep = (t) => { const g = m.matchArmGroep(t); return g ? g.id : null; };

  /* De montageklasse en de volgorde van het boek (de gebruiker, 16-12-2026): inbouw,
     opbouw, pendel, nood (NV), buiten (BV), per armatuur de volgende letter. */
  console.log('montageklasse en CODE-volgorde');
  const klasse = t => m.armMontageKlasse(t);
  is('het eerste klassewoord in de naam wint: een portiek met noodfunctie is buiten, een Dot die wordt ingebouwd is nood, een opbouw downlight is opbouw, een in-/opbouw downlight inbouw, een opbouwspot opbouw, een inbouwspot Uni inbouw',
    ['Pragmalux LED Portiek Port-M PKVW IP66 IK10 2,75-5W DALI noodverlichting', 'Pragmalux DOT inbouw noodarmatuur, niet-continu, 1 Watt', 'Pragmalux LED Opbouw Downlight Mado 205 Mat IP40 12W',
     'Pragmalux LED Inbouw/Opbouw Downlight Luna G2 IP44 8W/12W', 'Pragmalux Opbouwspot Penda Rond Kantelbaar wit RAL9003', 'DLC Inbouwspot Uni 8.5W 3000K 680lm'].map(klasse),
    ['buiten', 'nood', 'opbouw', 'inbouw', 'opbouw', 'inbouw']);
  is('de woorden van de gebruiker: downlight, paneel, bandraster, inlegarmatuur en spot zijn inbouw; opbouwarmatuur, plafonnière, wandarmatuur en TL waterdicht opbouw; pendelarmatuur pendel; noodverlichting (Uni, Picto, Dot Plus, Dot XL) nood; portiek, gevel, straatverlichting en breedstraler buiten',
    ['Pragmalux LED Downlight Spectre SR IP54 13W Ø145 Buitenmaat', 'Pragmalux LED Paneel 60x60cm Sigma G2 IP44 38W Excl. LED Driver', 'LED Panel 60x60', 'Pragmalux LED Bandrasterarmatuur 1720x147 inbouw 38W', 'Pragmalux LED Inlegarmatuur Modul 60x60cm 30W', 'DLC LED Spot Juni 8W 4000K',
     'LED Opbouwarmatuur Opus 1300mm', 'Pragmalux LED Plafonnière / Wandarmatuur Polo G3 IP64 12W', 'Pragmalux LED Wandarmatuur Blocq', 'Pragmalux LED TL Waterdicht Armatuur Hermes IP66 150cm 30-53W',
     'Pragmalux LED Pendelarmatuur Circo Ø600mm', 'Pragmalux UNI vluchtroute noodarmatuur', 'Pragmalux PICTO vluchtroute noodarmatuur zelf test IP65 opbouw', 'Dot plus', 'DOTXL', 'noodverlichting',
     'Pragmalux LED Portiek Port-M PKVW IP66', 'Pragmalux LED Gevelarmatuur Deca IP65', 'Pragmalux LED Straatverlichting Strada 40W', 'Pragmalux LED Breedstraler Auva G3 IP66'].map(klasse),
    ['inbouw', 'inbouw', 'inbouw', 'inbouw', 'inbouw', 'inbouw', 'opbouw', 'opbouw', 'opbouw', 'opbouw', 'pendel', 'nood', 'nood', 'nood', 'nood', 'nood', 'buiten', 'buiten', 'buiten', 'buiten']);
  is('aangevuld uit de catalogus: floodlight, bulkhead, grondspot en "Buiten Wandlamp" zijn buiten (niet "Buitenmaat"), hanglamp en highbay pendel, spiegelarmatuur en montagebalk opbouw; een los "nood" telt niet (bandraster + Nood, wandarmatuur NOOD); een module, driver, batterij, convertor of component is niets, waar het woord ook staat (de LED module UNI is geen Uni, de Juno batterij geen Juno, de Squalo-schroefset geen gevelarmatuur)',
    ['Pragmalux LED Floodlight Auva IP66 50-150W Muursteun', 'Pragmalux LED Bulkhead Venus G2 IP65 8W-18W', 'DLC Grondspot Styx 100mm x D110mm', 'DLC Cannoli Buiten Wandlamp Antraciet', 'DLC Esra Hanglamp Opaal Glas 3-spot', 'Pragmalux LED Highbay Storm G3 100W', 'Pragmalux LED Spiegelarmatuur Spigo LED module 600mm', 'Pragmalux LED Montagebalk Linea 60cm',
     'Pragmalux LED Bandraster Opaal 295x1560mm 43W + driver + Nood', 'DLC Led Wandarmatuur FR 19W 2370 lm zwart NOOD', 'Pragmalux LED Gevelarmatuur Squalo component schroefset voor Nood',
     'Pragmalux PRX-component LED module UNI 1528mm dipswitch', 'Pragmalux LED Strip 24V LED Driver Max. 35W', 'Pragmalux batterij voor Picto noodarmatuur', 'Pragmalux Skyline component track adaptor set', 'Opvulring buitenmaat Ø190 gat Ø125 wit', 'Pragmalux Juno batterij LiFePO4 3,2V 3300mAh', 'Pragmalux convertor voor Venus noodarmatuur', 'Pragmalux LED Plafonnière / Pendelarmatuur Eclipse-S/M/L component noodmodule 3uur zelftest'].map(klasse),
    ['buiten', 'buiten', 'buiten', 'buiten', 'pendel', 'pendel', 'opbouw', 'opbouw', 'inbouw', 'opbouw', '', '', '', '', '', '', '', '', '']);
  is('een montagewoord wint van een familiewoord, waar het ook staat: de opbouwuitvoering van een bandraster, een paneel-opbouwset, een Downlight Mondial Opbouw en een Essence-opbouwframe zijn opbouw; "Excl. LED Driver" achter een paneel maakt het geen driver; een plafonnière/pendelarmatuur (Eclipse) is opbouw, het eerste woord',
    ['Pragmalux LED Bandrasterarmatuur 11x150cm opbouw 28W 3400lm 3000K UGR<16 Matt', 'Pragmalux LED Paneel Opbouwset Sigma G2/G3 30x60cm', 'Pragmalux LED Downlight Mondial Opbouw IP54 13W 3000K', 'Pragmalux LED Downlight Essence G2 opbouwframe IP54 PC Ø150x80(H) Wit', 'Pragmalux LED Paneel 60x60cm Sigma G2 IP44 38W 3000K-4000K 2-CCT UGR<19 (4x14W) Excl. LED Driver', 'Pragmalux LED Plafonnière / Pendelarmatuur Eclipse-S Wit Ø290 IP40'].map(klasse),
    ['opbouw', 'opbouw', 'opbouw', 'opbouw', 'inbouw', 'opbouw']);
  is('zegt de naam niets, dan de naam van het herkende type: Hermes → Waterdicht Hermes → opbouw, Port M → Portiekarmatuur → buiten, Sigma → Paneel → inbouw, Circo → Pendelarmatuur → pendel, Juno → Noodverlichting → nood; Punto en een onbekende naam blijven leeg',
    ['Hermes', 'Port M', 'SIGMA', 'Circo', 'Juno', 'Punto', 'Blabla 123'].map(klasse), ['opbouw', 'buiten', 'inbouw', 'pendel', 'nood', '', '']);
  is('elk woord uit ARM_KLASSEN wijst alleen zijn klasse aan (de tegenlezing van 16-12-2026: 21 woorden konden weg zonder dat een proef het zag)',
    ['Plafonnière Polo', 'plafond armatuur', 'Wandlamp Cannoli', 'LED TL armatuur 150cm', 'Batten Lumea', 'Montagebalk Linea', 'Spiegelarmatuur Spigo',
     'Pendant Esra', 'Hanglamp Esra', 'Lowbay Copa', 'Highbay Storm',
     'Vluchtweg armatuur', 'Vluchtroute armatuur', 'nood unit', 'Maximus', 'Norma', 'Notra', 'Uni', 'Juno', 'Picto', 'Dot', 'DotXL', 'Dot plus',
     'Schijnwerper 50W', 'Floodlight 50W', 'Breedstraler 50W', 'Paaltop armatuur', 'Lichtmast 6m', 'mast 6m', 'Bollard 80cm', 'Bolder 80cm', 'Grondspot Styx', 'Bulkhead Venus', 'Straatverlichting Strada', 'Gevelarmatuur Deca', 'Portiek Port-M', 'Buitenlamp',
     'Inlegarmatuur Modul', 'Bandraster Miro', 'Panel 60x60', 'Paneel Sigma', 'Downlight Zone', 'In-/Opbouw Downlight Luna G2',
     'LED module 1528mm', 'LED driver 35W', 'Accessoire ring', 'Component set', 'Reserveonderdeel kap', 'Convertor nood'].map(klasse),
    ['opbouw', 'opbouw', 'opbouw', 'opbouw', 'opbouw', 'opbouw', 'opbouw',
     'pendel', 'pendel', 'pendel', 'pendel',
     'nood', 'nood', 'nood', 'nood', 'nood', 'nood', 'nood', 'nood', 'nood', 'nood', 'nood', 'nood',
     'buiten', 'buiten', 'buiten', 'buiten', 'buiten', 'buiten', 'buiten', 'buiten', 'buiten', 'buiten', 'buiten', 'buiten', 'buiten', 'buiten',
     'inbouw', 'inbouw', 'inbouw', 'inbouw', 'inbouw', 'inbouw',
     '', '', '', '', '', '']);
  is('een railspot, een 3-fase- of track-armatuur en een GU10-LEDspot (een lamp) zijn geen inbouwspot: geen klasse (de tegenlezing van 16-12-2026: 319 railspots stonden bovenaan bij inbouw); een UNI 3 Fase track noodarmatuur en de Notra track blijven nood (hun naam staat eerder)',
    ['Pragmalux LED 3-Fase Railspot Punto 24W 3300lm 3000K CRI>90 38D zwart RAL9005', 'Pragmalux LED Downlight 3-Fase Mado Mat 12W 3000K', 'Pragmalux Mondial Track', 'Philips Master Value LEDspot PAR16 GU10 5.5W 930 36D', 'Pragmalux UNI 3 Fase track noodarmatuur, zelf test', 'Pragmalux Notra track noodverlichting 4.8W', 'DLC LED Spot Juni 8W 4000K'].map(klasse),
    ['', '', '', '', 'nood', 'nood', 'inbouw']);
  is('"Luna G2" zonder code krijgt via het type In-/Opbouw Downlight Luna G2 dezelfde klasse als de catalogusnaam "Inbouw/Opbouw Downlight Luna G2": inbouw (de tegenlezing van 16-12-2026)', [klasse('Luna G2'), klasse('Pragmalux LED Inbouw/Opbouw Downlight Luna G2 IP44 8W/12W')], ['inbouw', 'inbouw']);
  /* de catalogus zelf (6167 omschrijvingen op 16-12-2026): per klasse een ondergrens
     die alleen omhoog mag, en wat als nood telt is klein en alleen noodverlichting */
  {
    const venster = {};
    new Function('window', readFileSync(join(root, 'catalogus-data.js'), 'utf8'))(venster);
    const namen = Object.values(venster.CATALOGUS).map(String);
    const tel = {}; namen.forEach(n => { const k = klasse(n) || 'leeg'; tel[k] = (tel[k] || 0) + 1; });
    is('de catalogus per klasse: minstens 2700 inbouw, 1050 opbouw, 120 pendel, 40 nood, 190 buiten; hoogstens 2000 zonder klasse (accessoires, drivers, componenten, railarmaturen)',
      [tel.inbouw >= 2700, tel.opbouw >= 1050, tel.pendel >= 120, tel.nood >= 40, tel.buiten >= 190, tel.leeg <= 2000, namen.length >= 6000], [true, true, true, true, true, true, true]);
    is('geen railspot of 3-fase-armatuur in de catalogus heeft een klasse', namen.filter(n => /railspot|3-fase railspot/i.test(n) && klasse(n) !== ''), []);
    is('geen catalogusnaam met "opbouw" (en zonder "inbouw") is inbouw: de opbouwuitvoering van een bandraster, paneel of downlight staat bij opbouw (de tegenlezing van 16-12-2026: het waren er 73)',
      namen.filter(n => /opbouw/i.test(n) && !/inbouw/i.test(n) && klasse(n) === 'inbouw'), []);
    is('geen accessoire, batterij, convertor of component van een familie krijgt de klasse van die familie',
      namen.filter(n => /accessoire|batterij|convertor|component/i.test(n) && klasse(n) !== ''), []);
    is('elke catalogusnaam die nood is noemt een noodarmatuur, een vluchtroute of een naam van de noodverlichting; geen downlight met noodmodule zit erbij',
      namen.filter(n => klasse(n) === 'nood').filter(n => !/nood ?(armatuur|verlichting)|vluchtroute/i.test(n) || /downlight|paneel/i.test(n)), []);
  }
  is('de letters: A, Z, AA, AB', [0, 25, 26, 27].map(m.armLetter), ['A', 'Z', 'AA', 'AB']);
  const vo = m.armVolgorde([{n:'Pragmalux PICTO vluchtroute noodarmatuur'}, {n:'Pragmalux LED TL Waterdicht Armatuur Hermes'}, {n:'Sigma'}, {n:'Port M'}, {n:'Pragmalux UNI vluchtroute noodarmatuur'}, {n:'Punto'}, {n:'Pendelarmatuur Circo'}], r => r.n, ['A']);
  is('armVolgorde: inbouw, opbouw, pendel, zonder klasse, nood, buiten; de letters lopen door en slaan de A over die al in het boek staat; de tweede nood is NV2; de buiten BV',
    vo.map(x => [x.code, x.klasse, x.regel.n.split(' ').pop()]),
    [['B', 'inbouw', 'Sigma'], ['C', 'opbouw', 'Hermes'], ['D', 'pendel', 'Circo'], ['E', '', 'Punto'], ['NV', 'nood', 'noodarmatuur'], ['NV2', 'nood', 'noodarmatuur'], ['BV', 'buiten', 'M']]);
  is('staat NV al in het boek, dan wordt de eerste nood NV2 en een gebruikte B overgeslagen (C na A)', m.armVolgorde([{n:'Downlight Zone'}, {n:'Downlight Spectre'}, {n:'Picto'}], r => r.n, ['nv', ' B ']).map(x => x.code), ['A', 'C', 'NV2']);
  is('binnen een klasse blijft de volgorde van het document: twee downlights in de volgorde waarin ze kwamen, A en B',
    m.armVolgorde([{n:'Downlight Zone'}, {n:'Downlight Spectre'}], r => r.n, []).map(x => x.code + ' ' + x.regel.n), ['A Downlight Zone', 'B Downlight Spectre']);

  console.log('armatuurherkenning');
  /* De twee fouten die aanleiding waren voor de naam-achter-het-soortwoord-regel. */
  is('Lumio achter twee soortwoorden',
    groep('Pragmalux LED Plafonnière / Wandarmatuur Lumio-M Wit Ø335 IP65 IK10 7,5-19W 850-2400lm '
        + '2700K-3000K-4000K 3-CCT UGR<23 + DALI2 & noodmodule DALI 3uur autotest'), 'ag39');
  is('Mondial Opbouw wint van Downlight Mondial',
    groep('Pragmalux LED Downlight Mondial Opbouw IP54 hoogglans wit standaard 25,5W 3050-3200lm '
        + '3-CCT CRI>90 UGR<19 60D BØ226 - GØ200-210 +Philips DALI2 driver'), 'ag25');
  /* Het soortwoord telt mee als het onderscheidend is. */
  is('Pendelarmatuur Orion is niet Orion', groep('Pragmalux LED Pendelarmatuur Orion wit 30W'), 'ag109');
  /* De Storm G3 uit aanvullingen.csv (oktober 2026): de naam die de catalogus nu invult,
     krijgt de presenter van de Storm G3. */
  is('Storm G3 1065281-120D: de Storm-presenter',
    groep('Pragmalux LED Highbay Storm G3 100-200W 3000K-5000K 3CCT 17000-34000lm 120D 0-10V Dimbaar Zwart (250-400W)'), 'ag71');
  is('Gevelarmatuur Squalo is niet Squalo Mini', groep('Pragmalux LED Gevelarmatuur Squalo IP65 zwart 20W'), 'ag67');
  is('Squalo Mini blijft Squalo Mini', groep('Pragmalux LED Squalo Mini IP65 zwart 10W'), 'ag63');
  /* Sigma G2: IP44 (ag34) of IP65 (ag82), op de IP-klasse - de volledige naam zoals de
     gebruiker hem aanleverde, of alleen het type met de klasse, ook met een spatie of
     streepje ertussen ("IP 65", "IP-65"). */
  is('Sigma G2 IP65, volledige naam',
    groep('Pragmalux LED Paneel 30x120cm Sigma G2 IP65 CRI>90 37W 3000K-4000K 2-CCT 5000-5050lm UGR<19 '
        + '+IP65 Driver (2x28W/2x36W)'), 'ag82');
  is('Sigma G2 IP44, volledige naam',
    groep('Pragmalux LED Paneel 30x60cm Sigma G2 IP44 9-20W 3000K-4000K 2-CCT 1050-2500lm UGR<19 +Driver (2x14W)'), 'ag34');
  is('Sigma op de IP-klasse, ingetypt',
    ['Sigma IP65', 'sigma ip65', 'SIGMA IP 65', 'Sigma IP-65', 'IP65 Sigma', 'Sigma IP44', 'sigma ip 44', 'Sigma G2'].map(groep),
    ['ag82', 'ag82', 'ag82', 'ag82', 'ag82', 'ag34', 'ag34', 'ag34']);
  is('IP-klasse los getypt, ook bij andere types', ['Fora IP 65', 'Dot IP-65', 'Clean IP 69K'].map(groep), ['ag19', 'ag75', 'ag68']);
  /* De Dot-reeks aaneen geschreven, zoals het blad van de Dot XL zelf doet ("De DOTXL is
     ..."): eerst herkende de tool er niets in. En de Dot XL is zelf IP65. */
  is('DOTXL, DOTPLUS en DOTIP65 aaneen geschreven',
    ['Noodverlichting DOTXL', 'Pragmalux LED noodverlichting DOTXL wit 3W 3uur', 'DotXL autotest', 'Dotxl-SA',
     'Noodverlichting DOTPLUS', 'Noodverlichting DOTIP65'].map(groep), ['ag77', 'ag77', 'ag77', 'ag77', 'ag76', 'ag75']);
  is('los geschreven blijft het zoals het was, en Dot XL IP65 is de Dot XL',
    ['Noodverlichting Dot XL', 'Dot-XL', 'Noodverlichting Dot', 'Dot Plus', 'Dot IP65', 'DOT XL IP65'].map(groep),
    ['ag77', 'ag77', 'ag40', 'ag76', 'ag75', 'ag77']);
  /* De naam staat vóór het soortwoord: dan niet afknippen. */
  is('Mondial Opbouw Pendel zonder merknaam', groep('Mondial Opbouw Pendel wit 25,5W'), 'ag25');
  /* Ruis mag niet meetellen. */
  is('kleur, wattage en code eruit', groep('Punto 15W zwart 3000K DALI 2001234'), 'ag01');
  is('UGR-waarde is geen type', groep('Pragmalux LED Paneel Optic 60x60 36W 4000K UGR<19'), 'ag32');
  is('niets herkenbaars geeft niets', groep('Onbekend armatuur 12W'), null);
  is('lege tekst geeft niets', groep(''), null);

  /* Elke groep moet zichzelf terugvinden in een omschrijving van eigen naam plus ruis.
     Waar twee groepen dezelfde naam dragen (Essence) mag de tool weigeren te kiezen -
     dat is beter dan de verkeerde presenter in het boek. */
  let raak = 0, geweigerd = 0, fout = [];
  m.ARM_GROEPEN.forEach(g => {
    const uit = groep('Pragmalux LED ' + g.naam + ' wit 15W 3000K DALI 2001234');
    if(uit === g.id) raak++;
    else if(uit === null) geweigerd++;
    else fout.push(g.naam + ' -> ' + uit);
  });
  is('elke groepsnaam komt bij zichzelf uit (of nergens)', fout, []);
  console.log('  ' + raak + ' van de ' + m.ARM_GROEPEN.length + ' groepen herkend, '
            + geweigerd + ' te dubbelzinnig om te kiezen.');

  /* De soort vooraan spreekt de groep tegen: dan valt die groep af. Alle vijf zijn
     echte omschrijvingen uit de catalogus die de verkeerde presenter kregen. */
  is('een paneel Essence G2 is geen downlight',
    groep('Pragmalux LED Paneel 60x60cm Essence G2 34W 4000K UGR<19 (4x14W) Excl. LED Driver'), 'ag13');
  is('een paneel Clean is geen highbay',
    groep('Pragmalux LED Paneel 60x60cm Clean IP65 Prisma 39W 3000K 4236lm UGR<19'), null);
  /* Sinds september 2026 heeft de Highbay Essence een eigen blad; vóór die tijd gaf dit
     null, en dat was goed: de waterdichte Essence is het niet. */
  is('een highbay Essence is de Highbay Essence IP65, geen waterdichte Essence',
    groep('Pragmalux LED Highbay Essence IP65 100-200W 3000K-5000K 3CCT 15500-32000lm 90D Zwart'), 'ag111');

  /* De productlancering van september 2026 (productupdate_9-26.xlsx). */
  is('Clean HACCP G3 is de G3', groep('Pragmalux LED Highbay Clean HACCP G3 IP66&IP69K C4 100-200W 3000K-5000K 3CCT 18500-38000lm 90D 0-10V Dimbaar Grijs RAL9006 (250-400W)'), 'ag112');
  is('Clean HACCP G2 blijft de G2', groep('Pragmalux LED Highbay Clean HACCP G2 100W 4000K 13500lm 90D Wit 0-10V Dimbaar'), 'ag68');
  is('Clean HACCP zonder generatie blijft de G2', groep('Pragmalux LED Highbay Clean HACCP 100W 4000K 14000lm 90D Wit - 1-10V Dimbaar (250W)'), 'ag68');
  is('getypt: Clean G3 en Clean HACCP', [groep('Clean G3'), groep('Clean HACCP'), groep('Highbay Clean')], ['ag112', 'ag68', 'ag68']);
  is('de LED-Ario is de LED Half-inbouwspot Ario',
    groep('Pragmalux LED Half-inbouwspot Ario zaagmaat Ø70 zwart RAL9004 12W 850-900lm 2700-3000-4000K 3CCT CRI95 36° incl.Osram DALI2 driver'), 'ag113');
  is('de Ario met GU10-fitting blijft de Ario GU10',
    groep('Pragmalux Half-inbouwspot Ario zaagmaat Ø70 zwart RAL9004 - Incl. GU10 Fitting en junction box'), 'ag09');
  is('alleen "Ario" blijft de GU10, met de LED als tweede keuze',
    [groep('Ario zwart'), m.armSerieKeuze('ag09').keuzes.map(k => k.id)], ['ag09', ['ag09', 'ag113']]);
  is('"half afgeschermd" maakt van een Aludisc geen Ario',
    groep('Pragmalux LED Plafonnière / Wandarmatuur Aludisc-M Zwart half afgeschermd Ø340 IP66 IK10 C4 10-23W 750-1800lm 3000K-3500K-4000K 3-CCT'), 'ag116');
  /* Een IP-klasse is geen naam: op "wandarmatuur" en "IP65" werden de Titandisc, de
     Soladisc, de Facio en de Parono de Qube IP65, en de Cyclone HT werd op
     "waterdicht" en "IP66" de Essence G3 IP66. */
  is('een Titandisc IP65 is de Titandisc, geen Qube IP65',
    groep('Pragmalux LED Plafonnière / Wandarmatuur Titandisc-M Grijs Ø360 IP65 IK10 7-14W 690-1500lm 3000K-3500K-4000K 3-CCT'), 'ag115');
  is('een Eclipse is de Eclipse',
    groep('Pragmalux LED Plafonnière / Pendelarmatuur Eclipse-L Wit Ø430 IP40 IK08 13-32W 1400-4000lm 3000K-3500K-4000K 3-CCT'), 'ag114');
  is('een Soladisc IP65 is de Soladisc IP65 (geen Qube, geen Titandisc)',
    groep('Pragmalux LED Plafonnière / Wandarmatuur Soladisc IP65 IK10 Ø370 7-14W 700-1600lm 3000-3500-4000K'), 'ag117');
  /* De Soladisc-S/M/L is een ander armatuur (IP44) met een eigen blad (ag118): de IP65-groep
     eist "IP65" (vereist), anders wees "Soladisc" alleen al het IP65-blad aan. */
  is('een Soladisc-M IP44 krijgt het IP44-blad, niet het IP65-blad',
    groep('Pragmalux LED Plafonnière / Wandarmatuur Soladisc-M Wit Ø340 IP44 IK10 7-14W 700-1600lm 3000K-3500K-4000K 3-CCT'), 'ag118');
  is('getypt: Soladisc IP 65 is de IP65, een kale Soladisc de IP44', [groep('Soladisc IP 65'), groep('Soladisc wit')], ['ag117', 'ag118']);
  is('een Facio IP65 is de Facio', groep('Pragmalux LED Wandarmatuur Facio IP65 Up/Down 6W 500lm 2700K'), 'ag50');
  is('een Cyclone HT IP66 is de Cyclone, geen Essence G3 IP66',
    groep('Pragmalux LED TL Waterdicht Armatuur Cyclone HT IP66 150cm 42W 4000K 7000lm Alu+PC 3x2,5mm Doorvoerbedrading'), 'ag119');
  is('de Qube zelf blijft de Qube', [groep('Wandarmatuur Qube IP65'), groep('Qube')], ['ag88', 'ag88']);
  /* De Port-Nova (oktober 2026) heeft een eigen blad; de Port-M en Port-S PKVW houden het hunne. */
  is('een Port-Nova is de Port-Nova, en Port-M en Port-S blijven wat ze waren',
    [groep('Pragmalux LED Portiek Port-Nova Wit IP65 IK10 3-6W 360-780lm 3000K-3500K-4000K 3-CCT + draadloos sensor'),
     groep('Port Nova 6W'), groep('Pragmalux LED Portiek Port-M PKVW IP66 IK10 2,75-5W 295-570lm 2700K-4000K 3-CCT'),
     groep('Pragmalux LED Portiek Port-S PKVW IP66 IK10 2,75-5W 275-600lm 2700K-4000K 3-CCT'), groep('Nova')],
    ['ag120', 'ag120', 'ag85', 'ag95', null]);
  /* De Rondisc (oktober 2026) heeft een eigen blad; de Rondix (een paneel)
     blijft de Rondix - de twee namen schelen één letter. */
  is('een Rondisc is de Rondisc, een Rondix blijft de Rondix',
    [groep('Pragmalux LED Plafonnière / Wandarmatuur Rondisc Wit Ø348 IP44 IK10 6-12W 650-1500lm 3000K-4000K 2-CCT + bewegingssensor'),
     groep('Rondisc 12W'), groep('Paneel Rondix'), groep('Rondix')],
    ['ag121', 'ag121', 'ag33', 'ag33']);
  /* Opus en Verto (oktober 2026) hebben elk een eigen blad. De afstandsbediening en de
     PIR-sensor heten "Batten Lumea IP44 /Opbouwarmatuur Opus" en blijven bij de Lumea,
     waar ze al hoorden; de Qube blijft de enige wandarmatuur met IP65. */
  is('een Opus is de Opus en een Verto de Verto, de gedeelde accessoires blijven Lumea',
    [groep('Pragmalux LED Opbouwarmatuur Opus prisma up/down 160x1495mm 35-60W 4750-8700lm 3000K-4000K 2CCT UGR<19 wit RAL9003 + PIR sensor'),
     groep('Opus 1300'),
     groep('Pragmalux LED Wandarmatuur Verto 60 Up/Down IP40 IK06 Ø60x170mm 2x5W 730-800lm 2700-3000-4000K 3CCT CRI90 70° Wit RAL9016 DALI2'),
     groep('Verto zwart'),
     groep('Pragmalux LED Batten Lumea IP44 /Opbouwarmatuur Opus accessoire afstandsbediening'),
     groep('Pragmalux LED Batten Lumea IP44 /Opbouwarmatuur Opus component PIR sensor'),
     groep('Wandarmatuur Qube IP65')],
    ['ag122', 'ag122', 'ag123', 'ag123', 'ag70', 'ag70', 'ag88']);
  /* De Zena (oktober 2026): vier bladen, elk met zijn eigen codes - rond en vierkant,
     enkel en 2V. Per blad de codes die erop staan, met de omschrijving uit de spotlijst
     van de binnendienst (vergelijker/data/bron/spots.csv). */
  const spotOms = Object.fromEntries(['catalogus.csv', 'spots.csv', 'wandarmaturen.csv', 'opbouwarmaturen.csv', 'noodverlichting-skyline.csv'].reverse()
    .flatMap(f => readFileSync(join(root, 'vergelijker/data/bron/' + f), 'utf8').split(/\r?\n/).slice(1).filter(Boolean))
    .map(r => r.match(/^([^,]*),[^,]*,(.*)$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^"|"$/g, '')]));
  const zenaBladen = {ag124: ['4608082', '4608099', '4608143', '4608211'], ag125: ['4605968', '4606170', '4606187'],
                      ag126: ['4608105', '4608112', '4608150', '4608228'], ag127: ['4606194', '4606200', '4606446']};
  is('Zena: elke code van een blad krijgt dat blad',
    Object.entries(zenaBladen).map(([id, codes]) => [id, codes.map(c => groep(spotOms[c] || ''))]),
    Object.entries(zenaBladen).map(([id, codes]) => [id, codes.map(() => id)]));
  /* Valento, Waldo en het nieuwe Ario-blad (half-inbouwspot én 1- en 3-fase railspot, versie
     14072026): elke code uit de bestelgegevens krijgt dat blad. Bij de Valento ook de tien
     enkele (rond en vierkant single): die staan niet in de tabel, wel op de foto's en in de
     maattekening. */
  const reeks = (...c) => c;
  const bladen = {
    ag128: reeks('2027008', '2027015', '2027022', '2027039', '2027046', '2027053', '2027060', '2027077', '2027084', '2027091',
                 '2027152', '2027169', '2027176', '2027183', '2027190', '2027206', '2027213', '2027220', '2027237', '2027244',
                 '2027251', '2027268', '2027275', '2027282', '2027299',
                 '2026957', '2026964', '2026971', '2026988', '2026995', '2027107', '2027114', '2027121', '2027138', '2027145'),
    ag129: reeks('2026605', '2026612', '2026629', '2026636', '2026643', '2026650', '2026667', '2026674', '2026681', '2026698'),
    ag09: reeks('2028111', '2028128', '2028135', '2028142', '2028159', '2028166', '2028173', '2028180', '2028197', '2028203',
                '2036314', '2036307', '2036291', '2036284', '2028210', '2028227', '2028234', '2028241'),
  };
  is('Valento (35), Waldo (10), Ario half-inbouw + railspot (18): elke code zijn blad',
    Object.entries(bladen).map(([id, codes]) => [id, codes.length, codes.filter(c => groep(spotOms[c] || '') !== id)]),
    [['ag128', 35, []], ['ag129', 10, []], ['ag09', 18, []]]);
  /* Juno (december 2026): het blad "Juno Noodarmatuur" (V1.4 02112026). De negen codes uit de
     noodverlichtingslijst - de kale 2036161 en de acht pijlversies - krijgen het blad, en de
     accessoires uit aanvullingen.csv (pictogrammen, ketting, vlagbeugel, batterij) ook: ze
     staan op het blad. Getypt: "Juno" alleen, en de hele omschrijving. */
  const junoOms = Object.fromEntries(readFileSync(join(root, 'vergelijker/data/bron/aanvullingen.csv'), 'utf8').split(/\r?\n/).slice(1).filter(Boolean)
    .map(r => r.match(/^([^,]*),[^,]*,(.*)$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^"|"$/g, '')]));
  const junoCodes = ['2036161', '2036161-EB', '2036161-EL', '2036161-EO', '2036161-ER', '2036161-DB', '2036161-DL', '2036161-DO', '2036161-DR'];
  const junoAcc = ['2036208', '2036215', '2036192', '2036178', '2036321', '2036185', '2036222'];
  /* Skyline V1.7 (november 2026): het blad noemt de sensor-tussenstukken en -eindkappen
     (easy air sensor module), die al in de noodverlichtingslijst stonden; ze horen bij het
     Skyline-blad, zoals de andere accessoires. */
  is('Skyline: tussenstuk en eindkap met sensormodule krijgen het Skyline-blad',
    ['2019744', '2019751', '2027985', '2027992'].map(c => groep(spotOms[c] || '')), ['ag05', 'ag05', 'ag05', 'ag05']);
  is('Juno: de 9 armaturen en de 7 accessoires krijgen het Juno-blad, ook getypt',
    [junoCodes.filter(c => groep(spotOms[c] || '') !== 'ag130'), junoAcc.filter(c => groep(junoOms[c] || '') !== 'ag130'),
     groep('Juno'), groep('Noodverlichting Juno pijl links'), groep('Pragmalux Juno vluchtroute noodarmatuur 4,5W 40lm LiFePO4 3uur wit dubbelzijdig pijl rechts')],
    [[], [], 'ag130', 'ag130', 'ag130']);
  /* Getypt, ook met de Engelse namen van de bladen; alleen "Zena" is de ronde, zoals
     "Ario" de GU10. Zonder de zoekterm won de langste naam, Vierkant 2V. */
  is('Zena getypt: rond, 2V, vierkant, Engels, en kaal de ronde',
    ['Zena rond zwart', 'Zena rond 2V', 'zena vierkant wit', 'Zena vierkant 2v', 'Zena', 'Zena 2V', 'Zena Round White',
     'Zena MR16 Spot Square 2V Black', 'Inbouwspot met bladveren Zena Rond'].map(groep),
    ['ag124', 'ag125', 'ag126', 'ag127', 'ag124', 'ag125', 'ag124', 'ag127', 'ag124']);
  /* Paneel en bandraster zijn één soort: de Flexcore-presenter heet zelf zo. */
  is('bandraster Flexcore houdt de Flexcore-presenter',
    groep('Pragmalux LED Bandrasterarmatuur Flexcore Microprisma 185x1542mm 26-36W 3600-4800lm'), 'ag30');
  /* Een soortwoord alleen wijst niets aan; er moet een naamwoord raken. */
  is('Polo is niet Qube omdat beide wandarmatuur zijn',
    groep('Pragmalux LED Plafonnière / Wandarmatuur Polo IP64 8W 3000K 650lm Ø180 (1x18W)'),
    m.ARM_GROEPEN.find(g => g.naam === 'Polo G3').id);
  /* sinds september 2026 met een eigen blad; daarvoor null, en dat was goed */
  is('Aludisc is de Aludisc, geen Qube', groep('Pragmalux LED Plafonnière / Wandarmatuur Aludisc-M Zwart Ø340 IP66 IK10'), 'ag116');
  is('een bandraster zonder naam is geen Miro',
    groep('Pragmalux LED Bandraster Opaal 295x1560mm 43W 6000lm 4000K wit RAL9003'), null);

  /* Een tikfout krijgt een voorstel, een echte productnaam die de tabel niet kent niet. */
  const sug = (t) => { const x = m.armSuggestie(t); return x ? [x.suggestie, x.groep.id] : null; };
  is('verwisseling telt als één fout', m.bewerkAfstand('mondail', 'mondial', 2), 1);
  is('Esence wordt Essence', sug('Esence G2 downlight 9W'), ['Essence', 'ag14']);
  is('Mondail wordt Mondial', sug('Mondail opbouw'), ['Mondial', groep('Mondial opbouw')]);
  is('Lumoi wordt Lumio', sug('Plafonniere Lumoi'), ['Lumio', 'ag39']);
  is('Horizon wordt niet Orion', sug('Pragmalux LED Highbay Horizon 100W 4000K 14000lm'), null);
  is('Area wordt niet Arda', sug('Pragmalux LED Straatverlichting Area 100W 4000K 14000lm'), null);
  is('herkend geeft geen suggestie', sug('Punto 15W zwart'), null);

  /* Een serie met meer presenters: de Mondial kan ook de opbouw-/pendeluitvoering
     zijn, of PIR, nood of track. De herkenning kiest de gewone; het armaturenboek
     maakt van het label een keuzelijst. */
  const mondial = groep('Pragmalux LED Downlight Mondial IP54 facet wit 6-19,5W 3-CCT');
  is('een Mondial wordt de gewone Mondial', mondial, 'ag21');
  is('met de opbouw/pendel als tweede keuze', m.armSerieKeuze(mondial).keuzes.map(k => k.id).slice(0, 2), ['ag21', 'ag25']);
  is('elke keuze in een serie is een echte groep', m.ARM_SERIES.flatMap(x => x.keuzes)
    .filter(([id]) => !m.ARM_GROEPEN.some(g => g.id === id)).map(([id]) => id), []);
  {
    /* een keuze zonder presenterbestand zou een lege plek in het boek geven */
    const venster = {};
    new Function('window', readFileSync(join(root, 'presenters-data.js'), 'utf8'))(venster);
    is('elke keuze in een serie heeft een presenter', m.ARM_SERIES.flatMap(x => x.keuzes)
      .filter(([id]) => !venster.PRESENTER_FILES.includes(id)).map(([id]) => id), []);
  }
  is('Punto staat alleen', m.armSerieKeuze(groep('Punto 15W zwart')), null);
  is('keuze blijft als alleen de kleur verandert',
    m.armKeuzeBlijft('ag25', 'Mondial facet wit 9W', 'Mondial facet zwart 9W'), true);
  is('keuze vervalt als de naam iets anders wordt', m.armKeuzeBlijft('ag25', 'Mondial 9W', 'Punto 15W'), false);
  is('keuze vervalt als de naam zelf PIR aanwijst', m.armKeuzeBlijft('ag25', 'Mondial 9W', 'Mondial PIR 9W'), false);
  is('een keuze buiten een serie blijft altijd', m.armKeuzeBlijft('ag01', 'Punto', 'Mondial'), true);

  /* De meting over de hele catalogus: alle artikelen van één Pragmalux-familie horen
     bij dezelfde presenter uit te komen. Een familie die over twee groepen valt is
     een aanwijzing voor een verkeerde herkenning - op de drie na die hieronder
     staan, waar de tabel echt twee presenters heeft voor wat de prijslijst één
     serie noemt. De ondergrens mag omhoog, nooit omlaag. En een suggestie mag op
     geen enkel echt artikel afgaan: dat zou een bestaande naam "verbeteren". */
  const data = JSON.parse(readFileSync(join(root, 'vergelijker/data/armaturen.json'), 'utf8'));
  let eens = 0, zonder = 0, onterecht = 0; const gesplitst = [];
  for(const f of data.families){
    if(!/pragmalux/i.test(f.merk || '')) continue;
    const ids = new Set();
    for(const v of f.varianten){
      const g = m.matchArmGroep(v.omschrijving || '');
      if(g) ids.add(g.id); else if(m.armSuggestie(v.omschrijving || '')) onterecht++;
    }
    if(!ids.size) zonder++; else if(ids.size === 1) eens++; else gesplitst.push(f.naam);
  }
  /* De Clean HACCP is in de prijslijst één serie, maar de G3 heeft een eigen blad
     (september 2026); net zo de Soladisc: S/M/L (IP44) en IP65 elk een eigen blad. */
  is('families die over groepen vallen', gesplitst.sort(),
    ['LED Highbay Clean HACCP', 'LED Paneel Sigma', 'LED Plafonnière / Wandarmatuur Soladisc', 'LED Portiek Port PKVW',
     'LED TL Waterdicht Armatuur Essence Classic']);
  /* September 2026: de Soladisc, de Titandisc en de Cyclone HT verloren hun presenter
     (de Qube IP65 en de Essence G3 IP66, op niets dan het soortwoord en de IP-klasse -
     geen presenter is beter dan de verkeerde), de Clean HACCP valt terecht in tweeën,
     en de Highbay Essence, Titandisc, Aludisc, Eclipse en Soladisc IP65 kregen hun eigen
     blad. Oktober 2026: de Port-Nova en de Rondisc kregen hun eigen blad, daarna de Opus
     en de Verto (154 -> 157). */
  is('families met één presenter: ondergrens 157', eens >= 157, true);
  is('geen suggestie op een echt artikel', onterecht, 0);
  console.log('  catalogus: ' + eens + ' families eenduidig, ' + gesplitst.length + ' gesplitst, '
            + zonder + ' zonder presenter.');
}

/* ============================ armatuurregel ============================ */
{
  /* Het armaturenboek en de railtool maken hetzelfde boek, via armatuur-rij.js. Hier
     de regels die daar vastliggen: welke presenter een regel krijgt, wanneer de
     uploadknop verschijnt, wat er op een presenter gestempeld wordt, de kolommen van
     de armaturenlijst en het verplaatsen van een regel. */
  const r = await laadUit('armatuur-rij.js',
    ['specialPresenterId', 'armGroepVanRij', 'armTypeOnbekend', 'armEigenPresenters', 'armWisselRijen',
     'STEMPELSTIJLEN', 'stempelZwart', 'armBoekGroepen', 'armLijstKolommen', 'STEMPEL_SPECIAL', 'armSlotLeeg',
     'armAccessoires', 'ARM_LIJST_KOLOMMEN', 'STEMPEL_OPMERKING', 'stempelPresenter', 'stempelOpmerkingRegels'],
    readFileSync(join(root, 'zoeken.js'), 'utf8') + '\n' + readFileSync(join(root, 'armatuur-groepen.js'), 'utf8')
    + '\nconst window = globalThis; globalThis.PRESENTER_DATA = {};'
    + '\nconst PDFLib = {rgb: (r, g, b) => [r, g, b]};'
    + '\nconst PdfHuisstijl = {presenterAanwezig: id => !!globalThis.PRESENTER_DATA[id]};');
  const D = globalThis.PRESENTER_DATA;
  const rij = (x) => Object.assign({aanduiding:'', name:'', code:'', groep:'', qty:0}, x);
  const id = (g) => g ? g.id : null;

  console.log('\narmatuurregel');
  is('een herkende naam', id(r.armGroepVanRij(rij({name:'Punto 15W zwart'}), 'arm01', false)), 'ag01');
  is('een keuze in het label wint van de naam', id(r.armGroepVanRij(rij({name:'Mondial 9W', groep:'ag25'}), 'arm01', false)), 'ag25');
  is('bewust geen presenter', r.armGroepVanRij(rij({name:'Punto', groep:'-'}), 'arm01', false), null);
  D.sparm03 = 'eigen-pdf';
  const eigen = r.armGroepVanRij(rij({name:'Punto 15W'}), 'arm03', false);
  is('een eigen PDF wint op elke regel, ook als de naam herkend wordt', [eigen.id, eigen.special], ['sparm03', true]);
  is('special zonder PDF valt terug op de naam', id(r.armGroepVanRij(rij({name:'Punto'}), 'arm04', true)), 'ag01');
  is('special zonder PDF en zonder herkenbare naam: niets', r.armGroepVanRij(rij({name:'Iets eenmaligs'}), 'arm04', true), null);
  /* Welke regels meetellen - voor beide tools hetzelfde. De railtool eiste een aantal:
     zonder aantal geen armaturenlijst en geen presenters, ook met het vinkje aan. */
  is('meetellen: iets ingevuld, ook zonder aantal',
    [rij({}), rij({aanduiding:'A1'}), rij({name:'Punto 15W'}), rij({code:'2001111'}), rij({codeDali:'2001111-DA'}),
     rij({qty:4}), rij({name:'   ', code:' '}), rij({qty:0, groep:'ag01'}), null].map(r.armSlotLeeg),
    [true, false, false, false, false, false, true, true, true]);

  /* Accessoires (een opbouwset bij een Mondial): eigen artikelcode en naam, geen eigen
     CODE, geen presenter; in de armaturenlijst direct onder hun armatuur. */
  const mondial = rij({aanduiding:'H1', name:'Mondial opbouw 19W', code:'2013254', qty:24,
    accessoires:[{code:'2013261', name:'Mondial opbouwset zwart', qty:24}, {code:'', name:'  ', qty:0},
                 {code:'2013278', name:'Mondial pendelset', qty:0}]});
  is('accessoires: alleen de ingevulde', r.armAccessoires(mondial).map(a => a.code), ['2013261', '2013278']);
  is('een regel met alleen een accessoire telt mee', r.armSlotLeeg(rij({accessoires:[{code:'2013261', name:'', qty:0}]})), false);
  is('een leeg accessoire telt niet', r.armSlotLeeg(rij({accessoires:[{code:' ', name:'', qty:0}]})), true);
  const lijst = r.armLijstKolommen([{s:mondial}, {s:rij({aanduiding:'H2', name:'Punto 15W', code:'2001111', qty:8})}],
    x => x.s.code, x => x.s.name);
  is('accessoires direct onder hun armatuur, zonder eigen CODE, aantal alleen als ingevuld',
    lijst.regels.map(g => (g.vervolg ? '  ' : '') + g.waarden.join(' | ')),
    ['H1 | 2013254 | Mondial opbouw 19W | 24',
     '   | 2013261 | Mondial opbouwset zwart | 24',
     '   | 2013278 | Mondial pendelset | ',
     'H2 | 2001111 | Punto 15W | 8']);
  const alleenAcc = r.armLijstKolommen([{s:rij({name:'Mondial opbouw', accessoires:[{code:'', name:'Opbouwset', qty:5}]})}],
    x => (x.s.code || '').trim(), x => x.s.name);
  const verplaatst = {arm01: mondial, arm02: rij({aanduiding:'H2'})};
  r.armWisselRijen(verplaatst, 'arm01', 'arm02');
  is('↑/↓ neemt de accessoires mee', [verplaatst.arm01.accessoires, verplaatst.arm02.accessoires.length], [undefined, 3]);
  is('een accessoire met aantal toont de kolom Aantal; zonder code blijft de cel leeg (geen "volgt")',
    [alleenAcc.cols.map(c => c.h), alleenAcc.regels.map(g => g.waarden.slice(0, 2)), (alleenAcc.regels[1] || {waarden:[]}).waarden[2]],
    [['Artikelcode', 'Omschrijving', 'Aantal'], [['', 'Mondial opbouw'], ['', 'Opbouwset']], '5']);

  /* Welke kolommen er in de armaturenlijst komen, per kolom uit te vinken; Omschrijving
     blijft altijd, en de vrijgekomen breedte gaat naar Omschrijving */
  const tweeRijen = [{s:mondial}, {s:rij({aanduiding:'H2', name:'Punto 15W', code:'2001111', qty:8})}];
  const metKeuze = keuze => { const l = r.armLijstKolommen(tweeRijen, x => x.s.code, x => x.s.name, keuze);
    return [l.cols.map(c => c.h).join('/'), l.cols.reduce((t, c) => t + c.w, 0), l.regels[1].waarden.join(' | ')]; };
  is('kolommen uitvinken: aantal, artikelcode, code; geen keuze of {} is alles',
    [metKeuze(), metKeuze({}), metKeuze({aantal:false}), metKeuze({artikel:false}), metKeuze({code:false, aantal:true}),
     metKeuze({code:false, artikel:false, aantal:false})],
    [['Code/Artikelcode/Omschrijving/Aantal', 515, ' | 2013261 | Mondial opbouwset zwart | 24'],
     ['Code/Artikelcode/Omschrijving/Aantal', 515, ' | 2013261 | Mondial opbouwset zwart | 24'],
     ['Code/Artikelcode/Omschrijving', 515, ' | 2013261 | Mondial opbouwset zwart'],
     ['Code/Omschrijving/Aantal', 515, ' | Mondial opbouwset zwart | 24'],
     ['Artikelcode/Omschrijving/Aantal', 515, '2013261 | Mondial opbouwset zwart | 24'],
     ['Omschrijving', 515, 'Mondial opbouwset zwart']]);
  is('de vinkjes zijn Code, Artikelcode en Aantal', r.ARM_LIJST_KOLOMMEN.map(k => k.k), ['code', 'artikel', 'aantal']);

  /* De stempel met opmerkingen, op een nagebootste pagina: wat er getekend wordt, waar.
     Letters van 0,6 korps breed. Zonder opmerkingen precies wat het altijd was. */
  const tekenen = (codes, zwart, special, opm) => {
    const getekend = [];
    const pagina = {getSize: () => ({width: 595.28, height: 841.89}),
      drawText: (t, o) => getekend.push({t, x: +o.x.toFixed(2), y: +o.y.toFixed(2), size: o.size, rood: o.color[1] < 0.5})};
    r.stempelPresenter(pagina, codes, '#FFFFFF', zwart, {widthOfTextAtSize: (t, k) => t.length * k * 0.6}, special, opm);
    return getekend;
  };
  const rechts = 595.28 - 145.4, b1 = 841.89 - 35.5 - 11 * 0.78;
  const codeOp = (t, i, extra = 0) => ({t, x: +(rechts - t.length * 6.6).toFixed(2), y: +(b1 - i * 13 - extra).toFixed(2), size: 11, rood: false});
  is('zonder opmerkingen: de codes rechts uitgelijnd onder elkaar, zoals altijd',
    [tekenen(['CODE A', 'B'], false, false), tekenen(['CODE A', 'B'], false, false, ['', ''])],
    [[codeOp('CODE A', 0), codeOp('B', 1)], [codeOp('CODE A', 0), codeOp('B', 1)]]);
  /* De opmerking: rood, 7,5 pt, op de basislijn van zijn code, en alle opmerkingen
     eindigen op één lijn een tussenruimte links van de breedste code */
  const lijn = rechts - 'CODE A'.length * 6.6 - r.STEMPEL_OPMERKING.tussen;
  const opmOp = (t, y, k = 7.5) => ({t, x: +(lijn - t.length * k * 0.6).toFixed(2), y: +y.toFixed(2), size: k, rood: true});
  is('een opmerking naast zijn code, alle opmerkingen op één lijn rechts',
    tekenen(['CODE A', 'B'], false, false, ['Niet IK10', 'zwart']),
    [codeOp('CODE A', 0), opmOp('Niet IK10', b1), codeOp('B', 1), opmOp('zwart', b1 - 13)]);
  is('ook als de breedste code niet de eerste is', tekenen(['B', 'CODE A'], false, false, ['zwart', 'Niet IK10']),
    [codeOp('B', 0), opmOp('zwart', b1), codeOp('CODE A', 1), opmOp('Niet IK10', b1 - 13)]);
  /* Een lange opmerking loopt door op een volgende regel; de code eronder schuift mee */
  const ruimte = 250 - 'CODE A'.length * 6.6 - r.STEMPEL_OPMERKING.tussen;
  const lang = 'Let op: dit armatuur wordt zonder bevestigingsbeugel geleverd, die apart bestellen';
  const gewikkeld = r.stempelOpmerkingRegels(lang, {widthOfTextAtSize: (t, k) => t.length * k * 0.6}, ruimte);
  const getekendLang = tekenen(['CODE A', 'B'], false, false, [lang, '']);
  is('een lange opmerking: regels binnen de ruimte, samen weer de hele tekst, de volgende code eronder',
    [gewikkeld.length, gewikkeld.every(g => g.tw <= ruimte), gewikkeld.map(g => g.tekst).join(' '),
     getekendLang[getekendLang.length - 1]],
    [3, true, lang, codeOp('B', 1, 2 * 9)]);
  const heelLang = Array(30).fill('woordje').join(' ');
  const krimp = r.stempelOpmerkingRegels(heelLang, {widthOfTextAtSize: (t, k) => t.length * k * 0.6}, 150);
  /* Een blad met minder ruimte naast de stempel (de Zena: de titel staat op die hoogte)
     geeft zijn eigen breedte mee; de opmerking blijft daarbinnen */
  const smal = tekenen(['R2'], false, false, [lang]);
  const smalZena = []; r.stempelPresenter({getSize: () => ({width: 595.28, height: 841.89}),
    drawText: (t, o) => smalZena.push(o.x)}, ['R2'], '#1A253C', false, {widthOfTextAtSize: (t, k) => t.length * k * 0.6}, false, [lang], 175);
  is('stempelbreedte: de Zena houdt de opmerking binnen 175 pt, gewoon mag 250',
    [Math.min(...smal.map(g => g.x)) < rechts - 175, Math.min(...smalZena) >= rechts - 175 - 0.01],
    [true, true]);
  is('de breedte komt uit de groep', r.armBoekGroepen([{g:{id:'ag124', stempelKleur:'#1A253C', stempelBreedte:175}, rijen:[{s:rij({aanduiding:'R1'})}]}])
    .map(x => [x.kleur, x.breedte]), [['#1A253C', 175]]);
  is('te lang voor drie regels: kleiner, tot 6 pt', [krimp[0].grootte, krimp.length > 3], [6, true]);
  /* het rood hangt af van de kop: helderder op de donkere balk (witte stempel) */
  const roodVan = (zwart, kleur) => { let c; r.stempelPresenter({getSize: () => ({width: 595, height: 842}),
    drawText: (t, o) => { if(t === 'x') c = o.color; }}, ['A'], kleur, zwart, {widthOfTextAtSize: (t, k) => t.length * k}, false, ['x']); return c; };
  is('rood: helder op de donkere kop, het gewone op een lichte', [roodVan(false, '#FFFFFF'), roodVan(true, '#FFFFFF'), roodVan(false, '#1F5FA3')],
    [r.STEMPEL_OPMERKING.opDonker, r.STEMPEL_OPMERKING.opLicht, r.STEMPEL_OPMERKING.opLicht]);
  is('niets of spaties is geen opmerking', [r.stempelOpmerkingRegels('', null, 100), r.stempelOpmerkingRegels('   ', null, 100)], [[], []]);

  is('uploadknop bij een onherkend type', r.armTypeOnbekend(rij({}), 'Onbekend armatuur 12W', false), true);
  is('geen uploadknop bij een herkend type', r.armTypeOnbekend(rij({}), 'Punto 15W', false), false);
  is('uploadknop bij special', r.armTypeOnbekend(rij({}), 'Punto 15W', true), true);
  is('geen uploadknop bij bewust geen presenter', r.armTypeOnbekend(rij({groep:'-'}), 'Onbekend', false), false);

  const g = {id:'ag01', stempelKleur:undefined};
  const boek = [{g, rijen:[{s:rij({aanduiding:'A'})}, {s:rij({aanduiding:' A '})}, {s:rij({aanduiding:'B', stempel:'zwart'})}]}];
  is('stempel: unieke codes onder elkaar, zwart als een regel erom vraagt', r.armBoekGroepen(boek),
    [{id:'ag01', code:['A', 'B'], opmerking:['', ''], kleur:'#FFFFFF', breedte:null, zwart:true, special:false}]);
  is('wit is de standaard', r.stempelZwart(rij({})), false);
  /* Een special is meestal een DLC-blad: daar valt de stempel op wit papier. */
  is('special: standaard zwart', r.stempelZwart(rij({}), true), true);
  is('special: zelf op wit gezet blijft wit', r.stempelZwart(rij({stempel:'wit'}), true), false);
  is('special gaat mee naar het boek',
    r.armBoekGroepen([{g:{id:'sparm03', special:true}, rijen:[{s:rij({aanduiding:'S1'})}]}]),
    [{id:'sparm03', code:['S1'], opmerking:[''], kleur:'#FFFFFF', breedte:null, zwart:true, special:true}]);
  /* De opmerking uit kolom L (of zelf getypt) gaat met zijn code naar de presenter */
  is('opmerkingen per code: samengevoegd als het er meer zijn, een opmerking zonder code achteraan',
    r.armBoekGroepen([{g, rijen:[{s:rij({aanduiding:'A', opmerking:'Niet IK10'})}, {s:rij({aanduiding:'B'})},
      {s:rij({aanduiding:'A', opmerking:' Niet  IK10 '})}, {s:rij({aanduiding:'C', opmerking:'zwart'})},
      {s:rij({aanduiding:'C', opmerking:'3000K'})}, {s:rij({name:'Punto', opmerking:'zonder code'})}]}]).map(x => [x.code, x.opmerking]),
    [[['A', 'B', 'C', ''], ['Niet IK10', '', 'zwart · 3000K', 'zonder code']]]);
  is('een regel met alleen een opmerking telt mee', [r.armSlotLeeg(rij({opmerking:'Niet IK10'})), r.armSlotLeeg(rij({opmerking:'  '}))],
    [false, true]);

  /* De plek op een special tegen de kop van het DLC-blad, gemeten op een blad uit
     dlc.html: balk over de hele breedte tot y 23,7, het schuine logovlak met zijn
     linkerrand van x 444,8 (y 24) tot 468,3 (y 57,4). Hoofdletters Poppins Bold 11 pt:
     0,47 onder basislijn, 7,7 hoog; regels 13 pt, onderstok 2,5. Tot drie codes onder
     elkaar mag geen letter de balk of het vlak raken, met minstens een goot (12 pt)
     ertussen. De Pragmalux-plek (449,9 / 27,2) haalt dat niet - zo is het misgegaan. */
  const vrijVanKop = (rechts, basislijn, regels) => {
    const boven = basislijn + 0.47, onder = basislijn + 0.47 + 7.7 + 2.5 + (regels - 1) * 13;
    const vlakRand = y => 444.8 + (468.3 - 444.8) * (Math.min(Math.max(y, 24), 57.4) - 24) / (57.4 - 24);
    const naastVlak = Math.min(vlakRand(boven), vlakRand(onder)) - rechts;
    return Math.round(Math.min(boven - 23.7, onder < 24 ? Infinity : naastVlak) * 10) / 10;
  };
  const SP = r.STEMPEL_SPECIAL, rechtsSP = 595.28 - SP.marge;
  is('special: een goot onder de balk en naast het logovlak, ook met drie codes',
    [1, 2, 3].map(n => vrijVanKop(rechtsSP, SP.basislijn, n) >= 11.9), [true, true, true]);
  is('special: rechts op de DLC-lijn van de goot tussen detail 4 en 5', Math.round(rechtsSP * 100) / 100, 435.85);
  is('de oude plek raakte het logovlak', vrijVanKop(595.28 - 145.4, 27.2, 1) < 0, true);

  const zonder = r.armLijstKolommen([{s:rij({name:'x'})}], () => '123', () => 'x');
  is('lijst zonder codes en aantallen: alleen Artikelcode en Omschrijving',
    zonder.cols.map(c => c.h + ':' + c.w), ['Artikelcode:90', 'Omschrijving:425']);
  const met = r.armLijstKolommen([{s:rij({aanduiding:'A', qty:3})}], () => '123', () => 'Punto');
  is('lijst met code en aantal, in de volgorde van het armaturenboek', met.cols.map(c => c.h), ['Code', 'Artikelcode', 'Omschrijving', 'Aantal']);
  is('de waarden in die volgorde', met.waarden({s:rij({aanduiding:' A ', qty:3})}), ['A', '123', 'Punto', '3']);

  const st = {arm01:rij({name:'een'}), arm02:rij({name:'twee'})};
  D.sparm01 = 'pdf-een';
  r.armWisselRijen(st, 'arm01', 'arm02');
  is('verplaatsen wisselt de inhoud', [st.arm01.name, st.arm02.name], ['twee', 'een']);
  is('en neemt de eigen PDF mee', [D.sparm01, D.sparm02], [undefined, 'pdf-een']);
  is('alle eigen PDF\'s gaan mee met opslaan', Object.keys(r.armEigenPresenters(['arm01', 'arm02', 'arm03'])), ['sparm02', 'sparm03']);
}

/* ============================ contactpersonen ============================ */
{
  /* De briefingpagina van het armaturenboek zet de gekozen projectuitwerker,
     accountmanager en commerciële binnendienst onder "Contactgegevens", en onder
     "Onze specialist" het blauwe vlak van een projectuitwerker met een persoonlijke
     noot. De gegevens staan in medewerkers.js, de foto's in medewerker-fotos.js. */
  const venster = {};
  new Function('window', readFileSync(join(root, 'medewerkers.js'), 'utf8'))(venster);
  new Function('window', readFileSync(join(root, 'medewerker-fotos.js'), 'utf8'))(venster);
  const M = venster.MEDEWERKERS, F = venster.MEDEWERKER_FOTOS;
  console.log('\ncontactpersonen');

  const alle = venster.MEDEWERKER_ROLLEN.flatMap(r => M[r.lijst].map(p => ({rol:r.id, p})));
  is('elke medewerker heeft naam, functie, telefoon en e-mail',
    alle.filter(({p}) => !(p.naam && p.functie && p.tel && /^[^@\s]+@distrilight\.com$/.test(p.email)))
      .map(({p}) => p.id), []);
  is('ids zijn uniek binnen hun lijst', venster.MEDEWERKER_ROLLEN.flatMap(r => {
    const ids = M[r.lijst].map(p => p.id); return ids.filter((x, i) => ids.indexOf(x) !== i); }), []);
  is('telefoonnummers in de schrijfwijze van de bron', alle.filter(({p}) =>
    ![p.tel, p.mobiel].filter(Boolean).every(n => /^0\d{2} \d{3} \d{2} \d{2}$/.test(n))).map(({p}) => p.id), []);
  /* de tool zet de aanhalingstekens er zelf omheen */
  is('een noot zonder eigen aanhalingstekens aan begin of eind', M.projectuitwerkers
    .filter(p => p.noot && /^["\u201c\u201d]|["\u201c\u201d]$/.test(p.noot.trim())).map(p => p.id), []);
  is('elke projectuitwerker met een noot heeft een foto',
    M.projectuitwerkers.filter(p => p.noot && !F[p.id]).map(p => p.id), []);
  const bronFotos = readdirSync(join(root, 'docs/bronnen/medewerkers')).filter(f => /\.jpe?g$/i.test(f))
    .map(f => f.replace(/\.jpe?g$/i, '')).sort();
  is('medewerker-fotos.js is gebouwd uit docs/bronnen/medewerkers', Object.keys(F).sort(), bronFotos);
  is('en de foto\'s zijn dezelfde bytes', bronFotos.filter(id =>
    F[id] !== 'data:image/jpeg;base64,' + readFileSync(join(root, 'docs/bronnen/medewerkers', id + '.jpg')).toString('base64')), []);
  is('geen foto zonder medewerker', Object.keys(F).filter(id => !M.projectuitwerkers.some(p => p.id === id)), []);

  /* de keuze: de echte functies uit contactpersonen.js, die het armaturenboek en de
     railtool allebei gebruiken */
  const t = await laadUit('contactpersonen.js', ['CONTACT', 'medewerkerVan', 'contactPersonen', 'contactRegels', 'specialist'],
    'const window = ' + JSON.stringify({MEDEWERKERS:M, MEDEWERKER_ROLLEN:venster.MEDEWERKER_ROLLEN}) + ';');
  const keuze = {projectuitwerker:'', accountmanager:'', binnendienst:''};
  is('niets gekozen: geen contactblok (en in de railtool geen extra pagina)', t.contactPersonen(keuze), []);
  Object.assign(keuze, {projectuitwerker:'christophe', accountmanager:'tiemen', binnendienst:'hilde'});
  is('de gekozen drie in de volgorde van de pagina', t.contactPersonen(keuze).map(x => x.p.naam),
    ['Christophe Canoy', 'Tiemen Hasselo', 'Hilde van den Oever']);
  is('de regels van Christophe, met mobiel', t.contactRegels(t.medewerkerVan('projectuitwerker', 'christophe')),
    [['T', '040 209 49 26 (Direct)'], ['T', '040 209 49 00 (Algemeen)'], ['M', '062 714 11 90'], ['E', 'christophe@distrilight.com']]);
  is('Christophe krijgt het blauwe vlak', !!t.specialist(keuze), true);
  Object.assign(keuze, {projectuitwerker:'olivia'});
  is('Olivia nog niet: alleen contactgegevens', t.specialist(keuze), null);
  Object.assign(keuze, {projectuitwerker:'bestaat-niet', accountmanager:''});
  is('een id dat er niet meer is telt als niet gekozen', t.contactPersonen(keuze).map(x => x.p.naam), ['Hilde van den Oever']);
  /* de kolommen passen naast elkaar binnen de breedte van het blauwe vlak */
  is('drie kolommen binnen de pagina', t.CONTACT.kolomX[2] + t.CONTACT.kolomB <= t.CONTACT.kaartX + t.CONTACT.kaartB + 40, true);
  is('Christophe als binnendienst heeft een andere functie', t.medewerkerVan('binnendienst', 'christophe').functie,
    'Hoofd Commerciële Binnendienst');
}

/* =============== de introductiepagina: altijd één pagina =============== */
{
  /* De echte keuze- en tekencode uit briefing.js en contactpersonen.js, met een tekenlaag
     die niets tekent en tekst ruw opmeet (een halve punt per teken per pt). Dat is genoeg
     om de keuze te toetsen; de echte maten liggen in de browserproef. Een zelfgemaakte
     need() telt hoe vaak het echte tekenen een nieuwe pagina zou beginnen. */
  const venster = {};
  new Function('window', readFileSync(join(root, 'medewerkers.js'), 'utf8'))(venster);
  const cp = readFileSync(join(root, 'contactpersonen.js'), 'utf8');
  const b = await laadUit('briefing.js',
    ['BRIEF', 'briefMaten', 'INTRO_STANDEN', 'INTRO_TEKST_MIN', 'introStand', 'tekenBriefing',
     'briefRegels', 'briefOpsomming', 'BRIEF_VELDEN', 'briefingOpenVelden', 'briefNamen', 'briefGroepen',
     'briefBronnen', 'briefVraagSlot', 'briefInhoud', 'briefSegTekst', 'briefTekstSeg', 'briefTekst', 'briefUitTekst',
     'briefIntroInhoud'],
    'const window = ' + JSON.stringify({MEDEWERKERS:venster.MEDEWERKERS, MEDEWERKER_ROLLEN:venster.MEDEWERKER_ROLLEN}) + ';\n'
    + ['CONTACT', 'kaartMaten', 'medewerkerVan', 'contactPersonen', 'contactRegels', 'specialist', 'tekenContactpersonen']
      .map(n => snijUit(cp, n)).join('\n'), ['CONTACT', 'kaartMaten']);
  console.log('\nintroductiepagina');
  const meet = (s, pt) => String(s).length * pt * 0.5;
  const wrapBreedte = (s, maxB, pt) => { const r = []; let cur = '';
    String(s).split(/\s+/).filter(Boolean).forEach(w => { const k = cur ? cur + ' ' + w : w;
      if(cur && meet(k, pt) > maxB){ r.push(cur); cur = w; } else cur = k; });
    if(cur) r.push(cur); return r; };
  const grens = 842 - 64;
  /* de echte tekening, met een need() die telt in plaats van een pagina te beginnen */
  const echt = async (keuze, stand) => {
    let y = 0, nieuw = 0, laagst = 0;
    const plek = {haal:() => y, zet:(v) => { y = v; laagst = Math.max(laagst, v); }};
    const niets = () => {};
    const HS = {C:{}, H:842, MB:64, meet, wrapBreedte, text:(x, yt, pt, s) => meet(s, pt), rect:niets, circle:niets, poly:niets,
      metUitsnede:niets, beeldVullend:niets, need:(h) => { if(y + h > grens) nieuw++; }};
    await b.tekenBriefing(HS, keuze, plek, stand);
    return {nieuw, laagst};
  };
  const HS = {C:{}, H:842, MB:64, meet, wrapBreedte, text:(x, yt, pt, s) => meet(s, pt), rect(){}, circle(){}, poly(){},
    metUitsnede(){}, beeldVullend(){}, need(){}};
  const basis = {proj:'1260307 Sportcomplex', soort:'vergelijking', projectuitwerker:'karlijn', accountmanager:'luuk-eerden', binnendienst:'christophe'};
  const gevallen = {
    kort: Object.assign({}, basis, {soort:'lichtberekening', bestek:'Bestek E-01'}),
    sport: Object.assign({}, basis, {bestek:'Bijlage 3 - 251041_E-ruimtestaat_verlichtingseisen en lichtschakelingen',
      armaturenboek:'Bijlage 5 - 251041_Armaturenboek', email:'Offerte aanvraag 1260307 Nieuwbouw Sportcomplex Schagen'}),
    veel: Object.assign({}, basis, {bestek:Array.from({length:6}, (_, i) => 'Bijlage ' + i + ' - 251041_E-ruimtestaat verlichtingseisen deel ' + i).join('\n'),
      tekeningen:Array.from({length:5}, (_, i) => 'E-0' + i + ' Plattegrond verdieping ' + i + ' verlichting en noodverlichting').join('\n'),
      email:'Offerte aanvraag 1260307 Nieuwbouw Sportcomplex Schagen'}),
    enorm: Object.assign({}, basis, {briefEigen:true, briefTekst:'**De vraag:**\n' + 'Een heel lange zin over het project. '.repeat(200)}),
  };
  /* alle standen in de volgorde waarin de tool ze probeert: INTRO_STANDEN, en daarna de
     tekst in stappen van 5% kleiner tot INTRO_TEKST_MIN */
  const laatste = b.INTRO_STANDEN[b.INTRO_STANDEN.length - 1], volgorde = b.INTRO_STANDEN.slice();
  for(let tk = Math.round((laatste.tekst - .05) * 100) / 100; tk >= b.INTRO_TEKST_MIN; tk = Math.round((tk - .05) * 100) / 100)
    volgorde.push(Object.assign({}, laatste, {tekst:tk}));
  const gekozen = {};
  for(const [naam, keuze] of Object.entries(gevallen)){
    const stand = await b.introStand(HS, keuze);
    gekozen[naam] = stand;
    /* de eerste stand die past, en wat ervoor komt past niet */
    const i = volgorde.findIndex(s => JSON.stringify(s) === JSON.stringify(stand));
    const pastEerder = [];
    for(const s of volgorde.slice(0, i)) if(!(await echt(keuze, s)).nieuw) pastEerder.push(JSON.stringify(s));
    const r = await echt(keuze, stand);
    is('introductie "' + naam + '": in de gekozen stand geen tweede pagina, en geen ruimere stand die ook past',
      [i >= 0, r.nieuw, r.laagst <= grens, pastEerder], [true, 0, true, []]);
  }
  /* Elke lengte, van één zin tot een volle pagina, met en zonder blauw vlak: nooit een
     tweede pagina. Zonder vlak eindigt de pagina op de contactgegevens, en dan kijkt
     need() verder vooruit dan waar de laatste regel begint - dat moet het opmeten ook. */
  const mis = [];
  for(const wie of ['karlijn', 'olivia']) for(let n = 1; n <= 90; n++){
    const keuze = Object.assign({}, basis, {projectuitwerker:wie, briefEigen:true,
      briefTekst:'**De vraag:**\n' + 'Een zin over het project en wat er gevraagd wordt. '.repeat(n)});
    const stand = await b.introStand(HS, keuze), r = await echt(keuze, stand);
    if(r.nieuw && mis.length < 5) mis.push(wie + ' ' + n + ': ' + JSON.stringify(stand));
  }
  is('elke lengte van de briefing, met en zonder blauw vlak: één pagina (180 gevallen)', mis, []);
  is('wat past blijft zoals het ontwerp', gekozen.kort, {krap:0, kaart:1, tekst:1});
  is('het sportcomplex: alleen het blauwe vlak wat kleiner, de tekst blijft', [gekozen.sport.tekst, gekozen.sport.kaart < 1], [1, true]);
  is('een lange briefing: pas na het kleinste vlak een kleinere tekst', [gekozen.veel.kaart, gekozen.veel.tekst < 1], [.75, true]);
  is('ook een eigen tekst van pagina\'s lang blijft één pagina, zo klein als nodig', [gekozen.enorm.tekst < .8, gekozen.enorm.tekst >= b.INTRO_TEKST_MIN], [true, true]);
  /* de standen lopen van ruim naar krap: het wit eerst, dan het vlak, dan de tekst */
  is('standen van ruim naar krap', b.INTRO_STANDEN.every((s, i, a) => !i ||
    (s.krap >= a[i-1].krap && s.kaart <= a[i-1].kaart && s.tekst <= a[i-1].tekst)), true);
  is('de eerste stand is het ontwerp', b.INTRO_STANDEN[0], {krap:0, kaart:1, tekst:1});
  /* verkleind houdt het vlak zijn breedte en de briefing zijn randen: alles blijft uitgelijnd */
  const k = b.kaartMaten(.8), m = b.briefMaten(.8);
  is('een kleiner vlak: alles in het vlak op schaal, de breedte van de pagina blijft',
    [k.foto.maat, k.citaatPt, k.h, b.CONTACT.kaartB], [b.CONTACT.kaart.foto.maat * .8, b.CONTACT.kaart.citaatPt * .8, b.CONTACT.kaart.h * .8, 525]);
  is('een kleinere tekst: de randen en breedtes van de briefing blijven', [m.pt, m.gaten.regel, m.x, m.breedte, m.blok.x, m.blok.b, m.kopPt],
    [b.BRIEF.pt * .8, b.BRIEF.gaten.regel * .8, b.BRIEF.x, b.BRIEF.breedte, b.BRIEF.blok.x, b.BRIEF.blok.b, b.BRIEF.kopPt]);
  is('op schaal 1 precies het ontwerp', [b.kaartMaten(1) === b.CONTACT.kaart, b.briefMaten(1) === b.BRIEF], [true, true]);
}

/* ========================== bandrasterberekening =========================== */
{
  /* P.instellingen staat in de tool op het projectobject; hier zetten we alleen dat
     stukje neer, met de waarden die leegProject() ook gebruikt. */
  const m = await laadUit('bandrasters.html',
    ['LICHTBRON', 'OPTIEK_OUD', 'OPTIEK_NIEUW', 'getal', 'lumenSleutel', 'optiekFactor',
     'lumenOud', 'wattNieuw', 'lumenNieuw', 'lumenOudBerekend', 'wattNieuwBerekend', 'lumenNieuwBerekend', 'ontbreektOud',
     'VERPLICHT_OUD', 'ANDERS_VELDEN', 'lezerLinks', 'ANDERS', 'VERVOLG', 'vervolgMist', 'zichtbareStappen'],
    'const P = {instellingen:{efficacy:140, maxWatt:60}};');

  const positie = (oud, nieuw) => ({oud, nieuw});
  console.log('\nbandrasterberekening');

  /* Het voorbeeld uit de werkmap zelf (project 7633): 1x TL5-35W achter Prisma bij
     4000K/80+ geeft 2230 lm bestaand, en microprismatisch 16 W / 2130 lm. */
  const p7633 = positie(
    {lichtbron:'TL5-35W', cri:'80+', kleurtemp:'4000K', aantalLb:'1', optiek:'Prisma'},
    {optiek:'Microprismatisch UGR<19'});
  is('7633 bestaande lichtstroom', m.lumenOud(p7633), 2230);
  is('7633 vermogen alternatief',  m.wattNieuw(p7633), 16);
  is('7633 lichtstroom alternatief', m.lumenNieuw(p7633), 2130);
  /* December 2026: de drie uitgerekende waarden zijn ook zelf in te vullen; wat getypt is
     wint, leeg is berekend, en de berekening zelf blijft apart beschikbaar (placeholder). */
  const eigen = positie({...p7633.oud, lumen:'3000'}, {...p7633.nieuw, watt:'20'});
  is('zelf ingevuld wint: lichtstroom bestaand 3000, vermogen 20, en de lichtstroom van het alternatief volgt het getypte vermogen',
    [m.lumenOud(eigen), m.wattNieuw(eigen), m.lumenNieuw(eigen)], [3000, 20, 20 * 140 * 0.95 / 10 * 10]);
  is('de berekening zelf blijft apart: 2230 uit de tabel, en 22 W uit de getypte 3000 lm', [m.lumenOudBerekend(eigen), m.wattNieuwBerekend(eigen)], [2230, 22]);
  const eigenLm = positie(p7633.oud, {...p7633.nieuw, lumen:'2500'});
  is('alleen de lichtstroom van het alternatief getypt: het vermogen blijft berekend', [m.wattNieuw(eigenLm), m.lumenNieuw(eigenLm)], [16, 2500]);
  is('leeg of onzin is berekend', [m.lumenOud(positie({...p7633.oud, lumen:''}, p7633.nieuw)), m.lumenOud(positie({...p7633.oud, lumen:'abc'}, p7633.nieuw))], [2230, 2230]);
  is('zelf ingevuld terwijl de berekening niet lukt: de waarde telt, en lichtopbrengst staat niet meer open',
    (p => [m.lumenOud(p), m.ontbreektOud(p).includes('lichtopbrengst')])(positie({...p7633.oud, lichtbron:'', lumen:'1800'}, p7633.nieuw)), [1800, false]);

  /* Twee buizen doet het dubbele. */
  const twee = positie({...p7633.oud, aantalLb:'2'}, p7633.nieuw);
  is('twee buizen verdubbelt', m.lumenOud(twee), 4460);

  /* De aftopping op 60 W uit P.instellingen moet gelden. */
  const veel = positie({...p7633.oud, aantalLb:'8'}, p7633.nieuw);
  is('vermogen wordt afgetopt', m.wattNieuw(veel), 60);

  /* Ontbrekende gegevens geven niets terug in plaats van een half getal - de tool
     toont dan "Gegevens ontbreken" in plaats van een verzonnen waarde. */
  is('zonder lichtbron geen uitkomst',
    m.lumenOud(positie({...p7633.oud, lichtbron:''}, p7633.nieuw)), null);
  is('zonder optiek geen uitkomst',
    m.lumenOud(positie({...p7633.oud, optiek:''}, p7633.nieuw)), null);
  /* 5000K wordt in de tool niet aangeboden: de lumentabel heeft er geen kolom voor,
     dus de opzoeking loopt dood op "gegevens ontbreken" in plaats van een gok. */
  is('5000K geeft geen lichtstroom',
    m.lumenOud(positie({...p7633.oud, kleurtemp:'5000K'}, p7633.nieuw)), null);
  /* Een buis waarvoor die combinatie niet bestaat (TL5 bij 90+) net zo. */
  is('TL5-35W bij CRI 90+ bestaat niet',
    m.lumenOud(positie({...p7633.oud, cri:'90+'}, p7633.nieuw)), null);
}

/* ============ bandrasters: de nieuwe opzet uit de lijst van de binnendienst ============ */
{
  /* November 2026: de lijst van de binnendienst (docs/bronnen/bandraster_lijst.xlsx)
     vervangt de keuzes van het oude werkboek - plafondtypes, vier basisarmaturen met een
     tabel van strookmaten, en vervolgvragen bij aansluiting, sensor, nood en plenum. */
  const m = await laadUit('bandrasters.html',
    ['LICHTBRON', 'OPTIEK_OUD', 'OPTIEK_NIEUW', 'PLAFONDTYPE', 'BASIS', 'LENGTEKLASSE', 'STROOK_RIJEN', 'STROOK',
     'MATEN_INDICATIEF', 'STURING', 'ANDERS', 'VERVOLG', 'MONTAGE', 'zoekEn', 'EN_KLEURTEMP', 'EN_CRI', 'getal',
     'volgtLinks', 'rechts', 'lezerLinks', 'lezerRechts', 'zichtbareStappen', 'vervolgMist', 'stapEn', 'stap',
     'aansluitTekst', 'sensorTekst', 'noodTekst', 'plenumTekst', 'sturingNaam', 'plafondTekst', 'strookVoorstel',
     'strookRuimte', 'RAND', 'leegLichtvlak', 'lichtvlakken', 'strookVlakken', 'lichtvlakTekst', 'lumenSleutel',
     'optiekFactor', 'lumenOud', 'wattNieuw', 'lumenNieuw', 'lumenOudBerekend', 'wattNieuwBerekend', 'lumenNieuwBerekend', 'VERPLICHT_OUD', 'VERPLICHT_NIEUW', 'ANDERS_VELDEN',
     'ontbreektOud', 'ontbreektNieuw', 'vervolgLeeg', 'leegConcept', 'herstelConcept', 'herstelKeuzes',
     'basisNaam', 'basisEn', 'ralNummer', 'rfqVelden', 'figuurVormen', 'strookTekst',
     'ipWaarde', 'ugrVanOptiek', 'AANSLUITING_BIJ_STURING', 'aansluitVoorstel', 'stelAansluitingVoor', 'zetRechts',
     'vandaag', 'rfqKop', 'datumRfq', 'rfqVolgnr', 'rfqBasis', 'rfqCode', 'rfqBestandsnaam', 'RFQ_KOLOMMEN', 'rfqCel',
     'rfqRegels', 'rfqStukken', 'rfqOpmaak', 'RFQ_PDF', 'LIJST', 'rfqSleutel', 'rfqNummers'],
    'const P = {instellingen:{efficacy:140, maxWatt:60}, project:{nr:"P.12551", naam:"Kantoor Klant BV", inst:"Installateur BV", ' +
    'datum:"2026-11-19", rfqNr:"1", fabrikant:"Fabrikant BV", contact:"Binnendienst"}, posities:[]};', ['P']);
  console.log('\nbandrasters: plafondtypes, stroken en vervolgvragen');
  /* een positie: leeg concept met wat er ingevuld is, links (oud) en rechts (nieuw) */
  const positie = (oud, nieuw, volgt) => {
    const c = m.leegConcept();
    Object.assign(c.oud, oud); Object.assign(c.nieuw, nieuw); Object.assign(c.volgt, volgt || {});
    return c;
  };

  /* De strooktabel tegen de lijst zelf, rij voor rij: kolom D het buistype (T8/T5, naar
     beneden doorgetrokken), E het wattage ("2x18W", "14/24W"), F de lengte, en per
     basisarmatuur A (strookbreedte, "2x40mm") en B (lengte, "560mm"; "1068mnm" is een
     tikfout in de lijst). EU (Opaal/Microprismatisch) is daar leeg. */
  const rijen = bladRijen(join(root, 'docs/bronnen/bandraster_lijst.xlsx'), 1);
  const kolom = l => l.charCodeAt(0) - 65;
  const families = {'EU (Ledil)':['I', 'J'], 'Flexcore':['K', 'L'], 'Optic':['M', 'N'], 'EU (Opaal/Microprismatisch)':['G', 'H']};
  const mmVan = s => { const x = /(\d+)\s*m+n*m/.exec(String(s)); return x ? +x[1] : null; };
  let type = '', getoetst = 0;
  const fout = [], combis = {};
  for(const rij of rijen){
    if(/^T[58]$/.test((rij[kolom('D')] || '').trim())) type = rij[kolom('D')].trim();
    const watt = (rij[kolom('E')] || '').trim(), lengte = /^(\d+)cm/.exec((rij[kolom('F')] || '').trim());
    if(!type || !/W$/.test(watt) || !lengte) continue;
    const buizen = /^(\d)x/.test(watt) ? +watt[0] : 1;
    (combis[lengte[1]] = combis[lengte[1]] || []).push(buizen);
    const lampen = watt.replace(/^\dx/, '').replace(/W$/, '').split('/').map(w => (type === 'T8' ? 'TL8-' : 'TL5-') + w + 'W');
    for(const [fam, [kA, kB]] of Object.entries(families)){
      const a = (rij[kolom(kA)] || '').trim(), b = (rij[kolom(kB)] || '').trim();
      const stroken = /^(\d)x/.test(a) ? +a[0] : 1;
      for(const lamp of lampen){
        getoetst++;
        const v = m.strookVoorstel(positie({lichtbron:lamp, aantalLb:String(buizen)}, {basis:fam}));
        const verwacht = a ? {a:mmVan(a), b:mmVan(b), n:stroken} : null;
        const kreeg = v.reden ? null : {a:v.a, b:v.b, n:v.n};
        if(JSON.stringify(kreeg) !== JSON.stringify(verwacht))
          fout.push(fam + ' ' + buizen + 'x' + lamp + ': ' + JSON.stringify(kreeg) + ' tegen ' + JSON.stringify(verwacht));
      }
    }
  }
  is('strooktabel = de lijst, elke buis x elke basisarmatuur', fout, []);
  is('getoetst: ondergrens 96 (24 lamp-en-aantal-regels x 4 basisarmaturen)', getoetst >= 96, true);
  is('alleen de combinaties uit de lijst', Object.fromEntries(Object.entries(m.STROOK_RIJEN).map(([k, v]) => [k, v.join(',')])),
    Object.fromEntries(Object.entries(combis).map(([k, v]) => [k, Array.from(new Set(v)).sort().join(',')])));

  const v = (lamp, n, fam, stroken) => {
    const r = m.strookVoorstel(positie({lichtbron:lamp, aantalLb:String(n)}, {basis:fam, stroken:stroken || ''}));
    return r.reden ? r.reden : r.n + 'x ' + r.a + 'x' + r.b;
  };
  is('voorbeelden: 2x TL8-18W Optic, 1x TL5-21W Flexcore, 4x TL8-18W Flexcore (2 stroken)',
    [v('TL8-18W', 2, 'Optic'), v('TL5-21W', 1, 'Flexcore'), v('TL8-18W', 4, 'Flexcore')], ['2x 40x560', '1x 86x815', '2x 86x545']);
  is('geen voorstel: niet in de tabel, EU Opaal (volgt), geen lamp',
    [v('TL8-36W', 3, 'Optic'), v('TL8-18W', 1, 'EU (Opaal/Microprismatisch)'), v('', 1, 'Optic')],
    ['3 × TL8-36W staat niet in de strooktabel', 'strookmaten van EU (Opaal/Microprismatisch) volgen via R&D', 'kies eerst de bestaande lamp']);
  /* In de schets van de lijst is A de breedte van een strook (de korte kant) en B de lengte.
     De tool noemt de lengte eerst, zoals overal (lengte x breedte), met de letters erbij -
     "86 x 1068" las alsof ze waren omgedraaid (de gebruiker: "kijk ook goed wat A en B de
     afmetingen betekenen"). En de lengte van de strook gaat langs de lengte van het armatuur. */
  const vF = m.strookVoorstel(positie({lichtbron:'TL5-28W', aantalLb:'2'}, {basis:'Flexcore'}));
  is('A is de breedte, B de lengte: 2 stroken, elk 1068 mm lang (B) en 86 mm breed (A)',
    [m.strookTekst(vF), m.strookTekst(m.strookVoorstel(positie({lichtbron:'TL8-18W', aantalLb:'1'}, {basis:'Optic'})))],
    ['2 stroken, elk 1068 mm lang (B) en 86 mm breed (A)', '1 strook, 560 mm lang (B) en 40 mm breed (A)']);
  is('de lengte (B) van de strook ligt langs de lengte van het armatuur, de breedte (A) erdwars',
    m.lichtvlakken(positie({lichtbron:'TL5-28W', aantalLb:'2', lengte:'1200', breedte:'300'}, {basis:'Flexcore'})).map(f => f.l + ' x ' + f.b),
    ['1068 x 86', '1068 x 86']);
  /* "Kunnen 2/3/4 oude T8/T5 in een strook zijn": minder stroken mag, meer dan de tabel niet */
  is('aantal stroken: 1 gekozen bij 2 buizen, 5 bij 4 buizen telt niet', [v('TL5-28W', 2, 'Optic', '1'), v('TL8-18W', 4, 'Optic', '5')],
    ['1x 40x1120', '4x 40x560']);

  /* de stroken naast elkaar in de breedte, elk midden in de lengte, gelijke tussenruimtes */
  const p2 = positie({lichtbron:'TL8-18W', aantalLb:'2', lengte:'600', breedte:'600'}, {basis:'Optic'});
  const rond = vl => vl.map(f => [f.l, f.b, Math.round(f.x*10)/10, Math.round(f.y*10)/10].join(' '));
  is('2 stroken in 600 x 600: 560 x 40, x 20, y met drie gelijke tussenruimtes', rond(m.lichtvlakken(p2)), ['560 40 20 173.3', '560 40 20 386.7']);
  p2.nieuw.lichtvlakken = [{l:'', b:'', x:'', y:''}, {l:'', b:'60', x:'', y:''}, {l:'999', b:'', x:'', y:''}];
  is('een getypte maat wint, een vlak voorbij het aantal stroken telt niet', rond(m.lichtvlakken(p2)), ['560 40 20 166.7', '560 60 20 373.3']);
  is('als tekst voor blad en RFQ', m.lichtvlakTekst(positie({lichtbron:'TL5-28W', aantalLb:'2', lengte:'1200', breedte:'300'}, {basis:'Flexcore'}), 'x', ''),
    '2x 1068 x 86');
  /* zonder voorstel de oude afleiding, over de lengte */
  is('Anders als basisarmatuur: de oude afleiding', rond(m.lichtvlakken(positie({lichtbron:'TL8-18W', aantalLb:'2', lengte:'600', breedte:'600'},
    {basis:m.ANDERS}))), ['570 570 15 15']);

  /* 30 mm rond elke strook (EU Opaal en Flexcore), bij Optic en EU Ledil geen regel */
  const ruimte = (fam, breedte) => {
    const r = m.strookRuimte(positie({lichtbron:'TL8-36W', aantalLb:'2', lengte:'1200', breedte:String(breedte)}, {basis:fam}));
    return r ? (r.past ? 'past' : 'past niet, ' + r.nodig) : null;
  };
  is('Flexcore 2 x 86: 250 mm te smal (262 nodig), 270 mm past; Optic: geen controle',
    [ruimte('Flexcore', 250), ruimte('Flexcore', 270), ruimte('Optic', 250)], ['past niet, 262', 'past', null]);

  /* De tekening: stroken naast elkaar geven een maatketen over de breedte (rand, strook,
     tussenruimte, strook, rand) in plaats van een maat per strook vanaf de bovenkant. */
  const fig = m.figuurVormen(positie({lichtbron:'TL5-28W', aantalLb:'2', lengte:'1200', breedte:'300', hoogte:'80'}, {basis:'Flexcore'}), 340, 300, 10);
  is('tekening: de breedteketen toont de twee strookbreedtes', fig.vormen.filter(x => x.t === 'tekst' && x.s === '86').length, 2);

  /* vervolgvragen: tekst voor het blad en de RFQ */
  const vol = positie({
    sturing:'DALI', aansluiting:'Stekerbaar', aansluitMerk:'Wieland', aansluitAders:'5+2 (BST)', aansluitBrandklasse:'Cca',
    sensor:'Ja', sensorPlaats:'Extern', sensorVerbinding:'Bedraad', sensorSoort:'Beweging + daglicht',
    nood:'Centraal', noodTest:'Manueel', noodDuur:'1 uur', noodDali:'Nee', plenum:'Ja', plenumSoort:'Standaard',
    plafondtype:'Hook-On Metal Ceiling'}, {});
  const r = m.lezerRechts(vol);
  is('vervolgvragen in het Nederlands (productblad)',
    [m.aansluitTekst(r, false), m.sensorTekst(r, false), m.noodTekst(r, false), m.plenumTekst(r, false), m.plafondTekst(r, false, false)],
    ['Stekerbaar, Wieland, 5+2 (BST) aders, brandklasse Cca', 'Ja, extern, bedraad, beweging + daglicht', 'Centraal, manueel, 1 uur',
     'Ja, standaard', 'Hook-On Metal Ceiling']);
  is('en in het Engels (RFQ), met (special) bij het plafondtype',
    [m.aansluitTekst(r, true), m.sensorTekst(r, true), m.noodTekst(r, true), m.plenumTekst(r, true), m.plafondTekst(r, true, true)],
    ['Plug-in, Wieland, 5+2-pole (BST), fire class Cca', 'Yes, external, wired, motion + daylight', 'Central battery, manual test, 1h',
     'Yes, standard', 'Hook-On Metal Ceiling (special)']);
  const snoer = m.lezerLinks(positie({aansluiting:'Snoer', aansluitSnoer:'Eurosnoer', aansluitLengte:'2.5', nood:'Geen', sensor:'Nee', plenum:'Nee'}));
  is('snoer, en de nee-antwoorden', [m.aansluitTekst(snoer, false), m.aansluitTekst(snoer, true), m.noodTekst(snoer, false), m.sensorTekst(snoer, true), m.plenumTekst(snoer, false)],
    ['Snoer, Eurosnoer, 2,5 m', 'Cord, Euro plug, 2.5 m', 'Geen', 'No', 'Nee']);
  is('in de RFQ-kolommen', m.rfqVelden(vol).filter(x => ['Ceiling type', 'Dimming', 'Emergency', 'Connector', 'Plenum', 'Sensor'].includes(x[0])).map(x => x[1]),
    ['Hook-On Metal Ceiling (special)', 'DALI', 'Central battery, manual test, 1h', 'Plug-in, Wieland, 5+2-pole (BST), fire class Cca', 'Yes, standard',
     'Yes, external, wired, motion + daylight']);
  /* Een verborgen stap telt niet als open, een zichtbare wel; "Anders:" vraagt zijn tekst. */
  const half = positie({aansluiting:'Stekerbaar', aansluitMerk:m.ANDERS, sensor:'Nee', sensorPlaats:'', nood:'Decentraal', plenum:'Ja',
    sturing:m.ANDERS});
  is('wat er nog open staat: alleen zichtbare stappen',
    m.ontbreektOud(half).filter(x => /^(aansluiting|sensor|nood|plenum|sturing)/.test(x)),
    ['sturing: anders', 'aansluiting: merk', 'aansluiting: aders', 'aansluiting: brandklasse', 'nood: test', 'nood: duur', 'nood: dali',
     'plenum: uitvoering', 'plenum: zijde']);

  /* Een project van voor de nieuwe opzet: omzetten wat eenduidig is, de rest zichtbaar laten. */
  const oudProject = {
    oud:{plafondtype:'Systeemplafond', sturing:'Pushdim-Switchdim', aansluiting:'RA-steker snoer 2m', sensor:'Sensor Daglicht',
         nood:'Ja, 3 uur DALI autotest', ventilatie:'Ja'},
    nieuw:{basis:'Flexcore bandraster', sturing:'Aan-Uit+Dipswitch', aansluiting:'GST18-3 male chassis + splitter', nood:'Geen Nood',
           sensor:'Geen Sensor', ventilatie:'Nee', lichtvlakken:[{l:'', b:'', x:'', y:''}]},
    volgt:{sturing:false, aansluiting:false, nood:false, sensor:false, ventilatie:false},
  };
  const h = m.herstelConcept(oudProject), velden = ['plafondtype', 'plafondAnders', 'sturing', 'sturingAnders', 'aansluiting', 'aansluitSnoer',
    'aansluitLengte', 'aansluitingWas', 'sensor', 'sensorSoort', 'nood', 'noodWas', 'noodTest', 'noodDuur', 'noodDali', 'plenum'];
  const toon = z => velden.filter(k => z[k]).map(k => k + '=' + z[k]).join('; ');
  is('oud project, links', toon(h.oud), 'plafondtype=Anders:; plafondAnders=Systeemplafond; sturing=PushDim; aansluiting=Snoer; aansluitSnoer=Schuko; '
    + 'aansluitLengte=2; sensor=Ja; sensorSoort=Daglicht; noodWas=Ja, 3 uur DALI autotest; noodTest=Autotest; noodDuur=3 uur; noodDali=Ja; plenum=Ja');
  is('oud project, rechts (losgeknipt)', [h.nieuw.basis, toon(h.nieuw)].join(' | '),
    'Flexcore | sturing=Anders:; sturingAnders=Aan-Uit+Dipswitch; aansluitingWas=GST18-3 male chassis + splitter; sensor=Nee; nood=Geen; plenum=Nee');
  is('geen ventilatie meer, en wat rechts los was blijft los', ['ventilatie' in h.oud, 'ventilatie' in h.volgt, h.volgt.plenum, h.volgt.noodTest, h.volgt.aansluitSnoer],
    [false, false, false, false, false]);
  is('de oude aansluiting die niet past telt als open, niet stil in de RFQ', m.ontbreektNieuw(h).includes('aansluiting'), true);
  is('nog een keer herstellen verandert niets', JSON.stringify(m.herstelConcept(h)), JSON.stringify(h));

  /* December 2026, de RFQ naar de schets van de gebruiker (RFQ_24-11-2026_1.pdf): een
     liggende tabel, geen klantinformatie, de productcode uit datum, volgnummer en regel,
     geen basisarmatuur (Flexcore) in de RFQ, de connector die bij de sturing hoort, het
     plenum met zijde en afmeting, IP en UGR als kolom. */
  console.log('\nbandrasters: de RFQ naar de schets van 24 november 2026');
  const d = m.datumRfq(m.vandaag());
  is('datumRfq: dd-mm-jjjj', [m.datumRfq('2026-11-24'), /^\d{2}-\d{2}-\d{4}$/.test(d)], ['24-11-2026', true]);
  is('de kop: alleen de dag van vandaag en het projectnummer - geen RFQ-nummer, fabrikant, contactpersoon, projectnaam of installateur',
    m.rfqKop(), {date:d, ref:'P.12551'});
  m.P.project.rfqNr = '3';
  is('het volgnummer uit de projectkaart', m.rfqBasis(), 'RFQ ' + d + '_3');
  m.P.project.rfqNr = '';
  is('zonder volgnummer: 1', [m.rfqVolgnr(), m.rfqBasis()], [1, 'RFQ ' + d + '_1']);
  m.P.project.rfqNr = '1';
  is('de bestandsnaam zoals de schets heette', m.rfqBestandsnaam('.pdf'), 'RFQ_' + d + '_1.pdf');
  is('de kolommen: die van de schets, met IP en UGR, zonder omschrijving en basisarmatuur',
    m.RFQ_KOLOMMEN.map(k => k.h),
    ['Qty', 'Product code', 'Unit price', 'Type', 'Ceiling type', 'Length (mm)', 'Width (mm)', 'Height (mm)',
     'Light aperture (mm)', 'Watt', 'Lumens', 'IP', 'UGR', 'Optics', 'Kelvin', 'CRI (Ra)', 'Dimming', 'Emergency',
     'Connector', 'RAL housing', 'Plenum', 'Sensor', 'Remarks']);
  is('elke kolom met veld wijst naar een regel van rfqVelden', m.RFQ_KOLOMMEN.filter(k => k.veld && !m.rfqVelden(vol).some(v => v[0] === k.veld)).map(k => k.h), []);
  const flex = positie({lengte:'1200', breedte:'300', hoogte:'50', montage:'Inleg', plafondtype:'Lay-On Ceiling', kleurtemp:'4000K', cri:'80+',
    lichtbron:'TL8-36W', aantalLb:'2', optiek:'Opaal', kleur:'Wit (RAL 9016)', sturing:'DALI', aansluiting:'GST18i5 chassis', nood:'Geen', sensor:'Nee', plenum:'Nee',
    aantal:'26'}, {basis:'Flexcore', optiek:'Microprismatisch UGR<19', ip:'IP44', prijs:''});
  /* hetzelfde product twee keer (een andere ruimte, een ander aantal) draagt dezelfde code;
     een positie die in één kolom verschilt is het volgende product */
  const flex6 = m.herstelConcept(JSON.parse(JSON.stringify(flex))); flex6.oud.aantal = '6';
  const aanuit = m.herstelConcept(JSON.parse(JSON.stringify(flex))); aanuit.oud.sturing = 'Aan-Uit'; aanuit.oud.aansluiting = 'GST18i3 chassis';
  const prijs = m.herstelConcept(JSON.parse(JSON.stringify(flex))); prijs.nieuw.prijs = '12,50';
  m.P.posities = [flex, aanuit, flex6, prijs];
  is('productnummers: 1, 2, 1, 1 - aantal en prijs tellen niet mee, de sturing wel', m.rfqNummers(), [1, 2, 1, 1]);
  const regels = m.rfqRegels();
  is('vier regels, met getallen als getal en de code per product', [regels.length, regels[0][0], regels[0][5], regels[1][1], regels[2][1]],
    [4, 26, 1200, 'RFQ ' + d + '_1.2', 'RFQ ' + d + '_1.1']);
  is('Flexcore staat nergens in de RFQ', regels[0].some(v => /Flexcore/.test(String(v))), false);
  is('IP en UGR in hun kolom: IP zonder voorvoegsel, UGR uit de naam van de optiek', [regels[0][11], regels[0][12]], ['44', '<19']);
  is('ipWaarde: "IP44", " 54 " en leeg', [m.ipWaarde(positie({}, {ip:'IP44'})), m.ipWaarde(positie({}, {ip:' 54 '})), m.ipWaarde(positie({}, {}))], ['44', '54', '']);
  is('ugrVanOptiek: uit de lijst, en niets zonder UGR', m.OPTIEK_NIEUW.map(o => m.ugrVanOptiek(o.naam)), ['<22', '<19', '<19', '<19', '', '<19', '<19']);
  m.P.posities = [];
  /* de connector die bij de sturing hoort - alleen de twee die de schets bewijst */
  is('GST18i3 bij elke sturing, GST18i5 bij DALI, niets bij Anders',
    m.STURING.map(s => m.aansluitVoorstel(s.naam)).concat(m.aansluitVoorstel(m.ANDERS), m.aansluitVoorstel('')),
    ['GST18i3 chassis', 'GST18i5 chassis', 'GST18i3 chassis', 'GST18i3 chassis', 'GST18i3 chassis', 'GST18i3 chassis', 'GST18i3 chassis', 'GST18i3 chassis', '', '']);
  const a1 = positie({sturing:'DALI'});
  is('links DALI gekozen, aansluiting leeg: ingevuld, en rechts volgt mee',
    [m.stelAansluitingVoor(a1, 'links'), a1.oud.aansluiting, m.rechts(a1, 'aansluiting')], [true, 'GST18i5 chassis', 'GST18i5 chassis']);
  const a2 = positie({sturing:'Aan-Uit', aansluiting:'Snoer'});
  is('een gekozen aansluiting blijft staan', [m.stelAansluitingVoor(a2, 'links'), a2.oud.aansluiting], [false, 'Snoer']);
  const a3 = positie({sturing:m.ANDERS, sturingAnders:'KNX'});
  is('Anders: geen voorstel, de aansluiting blijft open', [m.stelAansluitingVoor(a3, 'links'), a3.oud.aansluiting, m.ontbreektOud(a3).includes('aansluiting')], [false, '', true]);
  const a4 = positie({sturing:'Aan-Uit', aansluiting:'GST18i3 chassis'}, {sturing:'DALI'}, {sturing:false});
  is('rechts losgeknipt naar DALI terwijl rechts nog de GST18i3 van links volgt: blijft, want die staat er',
    [m.stelAansluitingVoor(a4, 'rechts'), m.rechts(a4, 'aansluiting')], [false, 'GST18i3 chassis']);
  const a5 = positie({sturing:'Aan-Uit'}, {sturing:'DALI'}, {sturing:false});
  is('rechts DALI en links nog geen aansluiting: rechts krijgt GST18i5, los van links',
    [m.stelAansluitingVoor(a5, 'rechts'), a5.nieuw.aansluiting, a5.volgt.aansluiting, a5.oud.aansluiting], [true, 'GST18i5 chassis', false, '']);
  /* plenum: zijde en afmeting */
  const pl = m.lezerLinks(positie({plenum:'Ja', plenumSoort:'Standaard', plenumZijde:'Beide kanten', plenumMaat:'100 x 50'}));
  is('plenum met zijde en afmeting, Nederlands en Engels', [m.plenumTekst(pl, false), m.plenumTekst(pl, true)],
    ['Ja, standaard, beide kanten, 100 x 50 mm', 'Yes, standard, both sides, 100 x 50 mm']);
  const pl2 = m.lezerLinks(positie({plenum:'Ja', plenumSoort:'Special', plenumSpecial:'met rooster', plenumZijde:'Eén kant'}));
  is('special en één kant, zonder afmeting', m.plenumTekst(pl2, true), 'Yes, special: met rooster, one side');
  is('de zijde telt als open, de afmeting niet', m.vervolgMist('plenum', m.lezerLinks(positie({plenum:'Ja', plenumSoort:'Standaard'}))), ['plenum: zijde']);
  /* de opmaak van de tabel: nooit midden in een woord, en de maat zakt pas als het moet.
     Een nagebootste meter: 4 pt per teken op 8 pt, vet 10% breder. */
  const meet = (t, pt, o) => String(t).length * 4 * pt / 8 * (o && o.bold ? 1.1 : 1);
  is('stukken: na een - / _ en op spaties', m.rfqStukken('Self-contained, self-test 3h'), ['Self-', 'contained,', 'self-', 'test', '3h']);
  const vol2 = [[8, 'RFQ 24-11-2026_1.1', '', 'Inlay', 'Hook-Over Metal Ceiling (special)', 1500, 100, 30, '1120 x 40', 16, 2130, '44', '<19',
    'Microprismatic', '4000K', 'CRI 80', 'DALI', 'Self-contained, self-test, 3h, DALI', 'GST18i5 chassis', '9016',
    'Yes, standard, both sides, 100 x 50 mm', 'Yes, integrated, wired, motion + daylight', 'Opmerking van de binnendienst']];
  const pad = m.RFQ_PDF.pad;
  const o = m.rfqOpmaak(vol2, 810, meet, pad);
  const som = b => Math.round(b.reduce((a, x) => a + x, 0));
  const breedsteStuk = (j, pt) => Math.max(...m.RFQ_KOLOMMEN[j].h.split(' ').map(w => meet(w, o.kopPt, {bold:true})),
    ...(m.RFQ_KOLOMMEN[j].heel ? [meet(vol2[0][j], pt)] : m.rfqStukken(vol2[0][j]).map(w => meet(w, pt))));
  is('een volle regel op 810 pt: de hele breedte gebruikt, 8 pt, de kop op 7',
    [som(o.breedtes), o.pt, o.kopPt], [810, 8, 7]);
  is('geen kolom smaller dan zijn breedste stuk plus de marge', m.RFQ_KOLOMMEN.filter((k, j) => o.breedtes[j] < breedsteStuk(j, o.pt) + 2 * pad).map(k => k.h), []);
  is('de productcode breekt niet', o.breedtes[1] >= meet('RFQ 24-11-2026_1.1', o.pt) + 2 * pad, true);
  const ruim = m.rfqOpmaak(vol2, 2000, meet, pad);
  is('met ruimte over: 8 pt, elke waarde op één regel en de rest naar Remarks',
    [ruim.pt, m.RFQ_KOLOMMEN.filter((k, j) => !k.rest && ruim.breedtes[j] < Math.min(k.max, meet(vol2[0][j], 8) + 2 * pad)).map(k => k.h), ruim.breedtes[22] > 400],
    [8, [], true]);
  const krap = m.rfqOpmaak(vol2, 300, meet, pad);
  is('op 300 pt past het niet: dan naar verhouding op 8 pt, en de breedte klopt nog', [krap.pt, som(krap.breedtes)], [8, 300]);
  const leeg = m.rfqOpmaak([[2, 'RFQ 24-11-2026_1.1', '', 'Inlay', 'Lay-On Ceiling', 600, 300, 50, '560 x 40', 10, 1300, '', '', 'Diffuser', '3000K', 'CRI 80', 'On-Off', 'No', 'GST18i3 chassis', '9016', 'No', 'No', '']], 810, meet, pad);
  is('een gewone regel: elke waarde op één regel', m.RFQ_KOLOMMEN.filter((k, j) => !k.rest && leeg.breedtes[j] < Math.min(k.max, meet(String(leeg[j] || ''), 8) + 2 * pad)).map(k => k.h), []);
  /* De EU-bandraster kan geen CCT, dus CCT is geen keuze in de tool (de gebruiker,
     2 december 2026): alleen vaste kleuren in de lijst, en de ingebakken lijst is
     wat hij was. */
  is('geen CCT of schakelbare kleurtemperatuur in de lijst Lichtkleur',
    m.LIJST.kleurtemp.filter(k => /cct|tunable|schakelbaar|-/i.test(k)), []);
  is('de lijst Lichtkleur: vaste kleuren', m.LIJST.kleurtemp, ['2700K', '3000K', '4000K', '6500K']);
}

/* ===================== bandrasters: de foto's bij de keuzes ===================== */
{
  /* Sinds 13 november 2026 staat de definitieve set foto's in bandraster-beelden.js, en is
     de kaart "Foto's" uit de tool weg - en daarmee de teller die liet zien welke keuze nog
     geen foto had. Dit neemt het over: elke naam waar het formulier een foto bij kan
     tonen, tegen het beeldbestand, met de echte beeldVoor() van de tool. Wordt een keuze
     hernoemd, dan is ze anders stil haar foto kwijt, en blijft de oude naam als wees in
     het bestand staan. */
  const venster = {};
  runInNewContext(readFileSync(join(root, 'bandraster-beelden.js'), 'utf8'), {window: venster});
  const beelden = venster.BANDRASTER_BEELDEN || {};
  globalThis.__bandrasterBeelden = beelden;
  const m = await laadUit('bandrasters.html',
    ['ANDERS', 'VERVOLG', 'PLAFONDTYPE', 'BASIS', 'OPTIEK_OUD', 'OPTIEK_NIEUW', 'aansluitFotoNaam',
     'fotoNaam', 'fotoSleutel', 'beeldVoor'],
    'const BEELDEN = globalThis.__bandrasterBeelden;');
  delete globalThis.__bandrasterBeelden;
  console.log('\nbandrasters: de foto\'s bij de keuzes');

  /* Waar het formulier om een foto vraagt (fotoBij): plafondtype, basisarmatuur, optiek
     (oud en nieuw), aansluiting - de naam bouwt de tool zelf, per steker en per merk - en
     de uitvoering van het plenum. */
  const stap = (vraag, id) => m.VERVOLG[vraag].find(s => s.id === id).opties.map(o => o[0]).filter(o => o !== m.ANDERS);
  const aansluiting = [];
  for(const a of stap('aansluiting', 'aansluiting')){
    const extra = a === 'Stekerbaar' ? stap('aansluiting', 'aansluitMerk').map(x => ({aansluitMerk:x}))
                : a === 'Snoer'      ? stap('aansluiting', 'aansluitSnoer').map(x => ({aansluitSnoer:x})) : [{}];
    extra.forEach(e => { const w = Object.assign({aansluiting:a}, e); aansluiting.push(m.aansluitFotoNaam(k => w[k])); });
  }
  const uniek = namen => namen.filter((n, i) => namen.findIndex(x => m.fotoSleutel(x) === m.fotoSleutel(n)) === i);
  const vragen = {
    plafond:     m.PLAFONDTYPE.map(p => p.naam),
    basis:       m.BASIS.map(b => b.naam),
    optiek:      uniek(m.OPTIEK_OUD.concat(m.OPTIEK_NIEUW).map(o => o.naam)),
    aansluiting: uniek(aansluiting),
    plenum:      stap('plenum', 'plenumSoort'),
  };
  const met = [], zonder = [];
  for(const [soort, namen] of Object.entries(vragen))
    for(const n of namen) (m.beeldVoor(soort, n) ? met : zonder).push(soort + ': ' + n);
  /* Twee keuzes hebben geen foto, en zo is de set aangeleverd ("dit zijn de foto's zoals
     ze zijn"): A-symmetrisch had er in het oude werkboek ook geen, en bij geen aansluiting
     valt niets te zien. Deze lijst mag alleen korter worden, de ondergrens alleen omhoog. */
  const ZONDER_FOTO = ['optiek: A-symmetrisch', 'aansluiting: Geen (direct driver)'];
  is('elke keuze heeft een foto, op de twee bekende na', zonder.filter(n => !ZONDER_FOTO.includes(n)), []);
  is('ten minste 31 van de ' + (met.length + zonder.length) + ' keuzes hebben een foto', met.length >= 31, true);
  /* Andersom: elke foto hoort bij een keuze. */
  const wezen = [];
  for(const [soort, tabel] of Object.entries(beelden))
    for(const k of Object.keys(tabel))
      if(!(vragen[soort] || []).some(n => m.fotoSleutel(n) === m.fotoSleutel(k))) wezen.push(soort + ': ' + k);
  is('elke foto in het beeldbestand hoort bij een keuze', wezen, []);
  /* De PDF-laag sluit alleen jpeg en png in (sluitBeeldIn() in pdf-huisstijl.js; iets
     anders valt stil van het productblad), en de set is op hoogstens 900 px gemaakt. */
  const maat = buf => {
    if(buf.length > 24 && buf.readUInt32BE(0) === 0x89504E47) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
    if(buf[0] !== 0xFF || buf[1] !== 0xD8) return null;
    for(let i = 2; i + 9 < buf.length;){
      if(buf[i] !== 0xFF) return null;
      const mk = buf[i + 1];
      if(mk >= 0xC0 && mk <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(mk)) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return null;
  };
  const vreemd = [];
  for(const [soort, tabel] of Object.entries(beelden))
    for(const [k, uri] of Object.entries(tabel)){
      const x = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(uri);
      const bw = x ? maat(Buffer.from(x[2], 'base64')) : null;
      if(!bw || Math.max(...bw) > 900) vreemd.push(soort + ': ' + k + (bw ? ' ' + bw.join('x') : ' (geen jpeg of png)'));
    }
  is('elke foto is een jpeg of png van hoogstens 900 px', vreemd, []);
}

/* ======================= specificaties uitlezen ======================= */
{
  /* spec-lezer.js is geen module maar een IIFE die zichzelf op window zet; hier
     zetten we dat window zelf neer en halen de lezer er weer af. De VELDMAP en
     FRAGMENTEN komen uit de echte template van de vergelijker. */
  const lezer = readFileSync(join(root, 'spec-lezer.js'), 'utf8');
  const m = await laadUit('vergelijker/index-template.html',
    ['SECTIE', 'VELDMAP', 'FRAGMENTEN', 'VRIJE_TEKST', 'parseGetal', 'mm', 'zaagTekst',
     'naarBladvelden'],
    'const window = {};\n' + lezer + '\n'
    + 'const LEZER = window.SpecLezer.maak({veldmap:VELDMAP, sectie:SECTIE, kop:true,\n'
    + '                                     fragmenten:FRAGMENTEN, vrijeTekst:VRIJE_TEKST});\n'
    + 'const ONTHTML = window.SpecLezer.ontHtml;',
    ['LEZER', 'ONTHTML']);
  const lees = (t) => m.LEZER.lees(t);

  console.log('\nspecificaties uitlezen');

  /* Een gewone leverancierstabel: label en waarde, al dan niet met een kopregel
     erboven. Die kopregel is de omschrijving van het armatuur. */
  {
    const r = lees('Inbouwdownlight met microprismatische afdekking voor kantoren\n'
      + 'Vermogen: 15 W\nLichtstroom: 1650 lm\nKleurtemperatuur: 3000 K\nDimbaar: Ja, DALI');
    is('kopregel wordt de omschrijving', r.uit.omschrijving,
      'Inbouwdownlight met microprismatische afdekking voor kantoren');
    is('tabel vult de velden', m.naarBladvelden(r.uit),
      {omschrijving:'Inbouwdownlight met microprismatische afdekking voor kantoren',
       vermogen:'15 W', lumen:'1650 lm', cct:'3000 K', aansturing:'DALI', dimbaar:'Ja'});
  }

  /* Een rij losse waarden zonder ook maar één label - zo levert een deel van de
     leveranciers zijn blad aan. Dit was de aanleiding voor de fragmentronde:
     hiervoor belandde de hele regel als omschrijving in het blad. */
  {
    const r = lees('600x600 mm, Visible profile ceiling version, Staal, Wit, Signaalwit (RAL9003), '
      + 'Voedingsunit met DALI-interface, 3600 lm, 26 W, 140 lm/W, 4000 K, (0.38, 0.38) SDCM \u22643, '
      + 'UGR19, Bundelhoek 90\u00b0, Microprismatische lens, Polystyreen, '
      + 'IP 20/44 | Bescherming tegen vingers, bescherming tegen draden, spatwaterdicht, '
      + 'IK02 | 0,2 J standaard, Veiligheidsklasse II, Insteekconnector, 4-polig, SC | Veiligheidskabel');
    is('waardenrij vult het blad', m.naarBladvelden(r.uit),
      {vermogen:'26 W', lumen:'3600 lm', rendement:'140 lm/W', cct:'4000 K', ip:'IP 20/44',
       ik:'IK02, 0,2 J standaard', ugr:'UGR19',
       montage:'Visible profile ceiling version', kleur:'Signaalwit (RAL9003)',
       aansluiting:'Insteekconnector, 4-polig',
       bundel:'90\u00b0', optiek:'Microprismatische lens',
       aansturing:'Voedingsunit met DALI-interface', dimbaar:'Ja',
       afmetingen:'600\u00d7600 mm'});
    is('waardenrij wordt geen omschrijving', r.uit.omschrijving, undefined);
    /* IP en IK staan sinds kort op het blad zelf, niet meer alleen in de
       bewaarde velden - vandaar dat ze hierboven in naarBladvelden() staan. */
    is('IP-klasse uit de rij',   r.uit.ip,    'IP 20/44');
    is('UGR uit de rij',         r.uit.ugr,   'UGR19');
    /* Een tweede treffer schuift aan bij de eerste in plaats van te verdwijnen. */
    is('slagvastheid plus de energie', r.uit.ik, 'IK02, 0,2 J standaard');
    is('aansluiting plus polen', r.uit.aansluiting, 'Insteekconnector, 4-polig');
    /* RAL is preciezer dan "Wit" en overschrijft dat binnen dezelfde ronde. */
    is('RAL wint van de kleurnaam', r.uit.kleur, 'Signaalwit (RAL9003)');
    /* Een behuizingskleur achter een eigen label komt er net zo goed uit. */
    is('behuizingskleur als label',
      m.naarBladvelden(lees('Behuizingskleur: Zwart (RAL9005)').uit).kleur, 'Zwart (RAL9005)');
    /* Wat nergens onder valt blijft zichtbaar in plaats van stilletjes te verdwijnen. */
    is('de rest blijft zichtbaar', r.onbekend,
      ['Bescherming tegen vingers', 'bescherming tegen draden', 'spatwaterdicht',
       'SC', 'Veiligheidskabel']);
  }

  /* Een zin met komma's erin is geen waardenrij: die hoort de omschrijving te
     blijven. Dat is waar de drempels in fragmentStukken() voor zijn. */
  {
    const zin = 'Inbouwdownlight, rond, met microprismatische afdekking voor kantoren';
    const r = lees(zin + '\nVermogen: 15 W');
    is('een zin met komma\'s blijft de omschrijving', r.uit.omschrijving, zin);
  }

  /* Het blad dat label en waarde om en om op een eigen regel zet - de vorm waarin
     de meeste leveranciers hun tabel plakken. Hier hoort niets in `onbekend` te
     eindigen: elk label op dit blad staat in de VELDMAP. */
  {
    const blad = [
      'Elektrisch', 'Wattage', '8W/17W', 'Spanning', '220-240V',
      'Frequentie (Hz)', '50/60Hz',
      'Max. armaturen per stroomonderbreker', 'B10: 30, B16: 47, C10: 50, C16: 80',
      'Lichttechniek', 'Soort lichtbron', 'LED',
      'Luminous flux', '580/620/1220/1300lm',
      'Armatuur effici\u00ebntie LED', '73/78/72/76lm/W',
      'Kleur temperatuur', '3000/4000K', 'Kleurweergave (CRI)', 'Ra>80',
      'MacAdams factor', 'SDCM: 3', 'Levensduur', 'L80/B20>50,000',
      'Lichtverdeling', 'Direct', 'Optiek', 'Glas', 'UGR', 'UGR<22/25',
      'Fotobiologische veiligheid', 'RG 1', 'ULOR (<1%)', 'Ja',
      'Controle/dimmen', 'Type', 'Fase afsnijding',
      'Bescherming', 'Isolatieklasse', 'Klasse II', 'IK Klasse', 'IK06',
      'IP Klasse', 'IP65',
      'Energie en goedkeuringen', 'Bevat een lichtbron met energieclasse', 'E/E/E/E',
      'Materiaal en afwerking', 'Behuizing', 'Aluminium',
      'Montage/Aansluiting', 'Montage', 'Paal, wand, sokkel of aardstaaf, Buiten',
      'Model', '\u00d860', 'Kabel', 'Kabel 2x1mm\u00b2 5,0m',
      'Afmetingen', 'Lengte (mm) L', '342', 'Breedte (mm) W', '182',
      'Hoogte (mm) H', '144', 'Gewicht (kg) bruto/netto', '2.55 / 2.02',
      'Verpakking', 'Packaging dimensions (mm)', '340 x 190 x 200',
    ].join('\n');
    const r = lees(blad);
    is('label-boven-waarde vult het blad', m.naarBladvelden(r.uit),
      {vermogen:'8W/17W', lumen:'580/620/1220/1300lm', rendement:'73/78/72/76lm/W',
       cct:'3000/4000K',
       ip:'IP65', ik:'IK06', ugr:'UGR<22/25', cri:'Ra>80',
       montage:'Paal, wand, sokkel of aardstaaf, Buiten', aansluiting:'Kabel 2x1mm\u00b2 5,0m',
       optiek:'Glas',
       levensduur:'L80/B20>50,000', aansturing:'Fase afsnijding', dimbaar:'Ja',
       afmetingen:'342\u00d7182 \u00d7 H144'});
    /* "Optiek" is zowel een kopje als een veldnaam; wat eronder staat beslist. */
    is('Optiek als veldnaam, niet als kopje', r.uit.optiek, 'Glas');
    /* "Type" telt alleen als dimwijze onder een dimsectie. */
    is('Type onder Controle/dimmen is de aansturing', r.uit.aansturing, 'Fase afsnijding');
    /* Een waarde met dubbele punten erin blijft heel: dit is \u00e9\u00e9n opgave,
       geen vier losse paren. */
    is('waarde met dubbele punten blijft heel', r.uit._zekering,
      'B10: 30, B16: 47, C10: 50, C16: 80');
    /* Het haakje is versiering: "ULOR (<1%)" is een label, geen waarde. */
    is('haakje met cijfers maakt het nog geen waarde', r.uit._ulor, 'Ja');
    is('dit blad laat niets liggen', r.onbekend, []);
  }

  /* Hetzelfde blad in het Engels - zo levert een deel van de leveranciers aan.
     De kopjes tellen mee: zonder "Control/dimming" als kopje valt "Type" terug op
     het armatuurtype, en komt "Trailing edge" als Type op het blad te staan. */
  {
    const blad = [
      'Electrical', 'Wattage', '8W/17W', 'Voltage', '220-240V',
      'Frequency (Hz)', '50/60Hz',
      'Max. luminaires per circuit breaker', 'B10: 30, B16: 47, C10: 50, C16: 80',
      'Photometrics', 'Light source', 'LED',
      'Luminous flux', '580/620/1220/1300lm',
      'Luminaire efficacy', '73/78/72/76lm/W',
      'Colour temperature', '3000/4000K', 'Colour rendering (CRI)', 'Ra>80',
      'MacAdam', 'SDCM: 3', 'Lifetime', 'L80/B20>50,000',
      'Light distribution', 'Direct', 'Optic', 'Glass', 'UGR', 'UGR<22/25',
      'Photobiological safety', 'RG 1', 'ULOR (<1%)', 'Yes',
      'Control/dimming', 'Type', 'Trailing edge',
      'Protection', 'Protection class', 'Class II', 'IK Class', 'IK06',
      'IP Class', 'IP65',
      'Energy and approvals', 'Contains a light source with energy class', 'E/E/E/E',
      'Material and finish', 'Housing', 'Aluminium',
      'Mounting/Connection', 'Mounting', 'Pole, wall, base or ground spike, Outdoor',
      'Model', '\u00d860', 'Cable', 'Cable 2x1mm\u00b2 5.0m',
      'Dimensions', 'Length (mm) L', '342', 'Width (mm) W', '182',
      'Height (mm) H', '144', 'Weight (kg) gross/net', '2.55 / 2.02',
      'Packaging', 'Packaging dimensions (mm)', '340 x 190 x 200',
    ].join('\n');
    const r = lees(blad);
    is('engels blad vult het blad', m.naarBladvelden(r.uit),
      {vermogen:'8W/17W', lumen:'580/620/1220/1300lm', rendement:'73/78/72/76lm/W',
       cct:'3000/4000K',
       ip:'IP65', ik:'IK06', ugr:'UGR<22/25', cri:'Ra>80',
       montage:'Pole, wall, base or ground spike, Outdoor', aansluiting:'Cable 2x1mm\u00b2 5.0m',
       optiek:'Glass',
       levensduur:'L80/B20>50,000', aansturing:'Trailing edge', dimbaar:'Ja',
       afmetingen:'342\u00d7182 \u00d7 H144'});
    is('Type onder Control/dimming is de dimwijze', r.uit.type, undefined);
    is('Optic als veldnaam, niet als kopje', r.uit.optiek, 'Glass');
    is('engels blad laat niets liggen', r.onbekend, []);
  }

  /* Een rij losse waarden in het Engels. */
  {
    const r = lees('600x600 mm, Visible profile ceiling version, Steel, White, Signal white (RAL9003), '
      + 'Power supply with DALI interface, 3600 lm, 26 W, 140 lm/W, 4000 K, (0.38, 0.38) SDCM \u22643, '
      + 'UGR19, Beam angle 90\u00b0, Micro-prismatic lens, Polystyrene, '
      + 'IP 20/44 | Protection against fingers, IK02 | 0.2 J standard, '
      + 'Safety class II, Plug connector, 4-pole');
    is('engelse waardenrij vult het blad', m.naarBladvelden(r.uit),
      {vermogen:'26 W', lumen:'3600 lm', rendement:'140 lm/W', cct:'4000 K', ip:'IP 20/44',
       ik:'IK02, 0.2 J standard', ugr:'UGR19',
       montage:'Visible profile ceiling version', kleur:'Signal white (RAL9003)',
       aansluiting:'Plug connector, 4-pole',
       bundel:'90\u00b0', optiek:'Micro-prismatic lens',
       aansturing:'Power supply with DALI interface', dimbaar:'Ja',
       afmetingen:'600\u00d7600 mm'});
    is('engelse klasse-aanduiding', r.uit._klasse, 'Safety class II');
    is('engelse materialen schuiven aan', r.uit._materiaal, 'Steel, Polystyrene');
  }

  /* En de keerzijde: een Engelse zin met komma's is GEEN waardenrij. "Recessed"
     en "prismatic" passen allebei op een patroon, maar midden in een zinsdeel -
     daarom telt alleen een patroon dat het hele stuk beslaat. */
  {
    const zin = 'Recessed downlight, round, with a micro-prismatic diffuser for offices';
    const r = lees(zin + '\nPower: 15 W');
    is('engelse zin blijft de omschrijving', r.uit.omschrijving, zin);
    is('en de regel eronder wordt gewoon gelezen', r.uit.vermogen, '15 W');
  }

  /* Een waardenrij zoals hij echt binnenkomt: als een zin getypt, met een punt
     erachter en een dubbele spatie er per ongeluk in. Allebei lieten ze de hele
     regel eerst op stuk vallen - de dubbele spatie omdat die voor een geplakte
     tabelregel doorging, de punt omdat "IK08." nergens meer op past. */
  {
    const r = lees('LED-armatuur, grijze spuitgietpolycarbonaat behuizing, '
      + 'heldere polycarbonaat afdekking met prismastructuur, 2200 lm, 19 W, '
      + '1270 \u00d7 113 \u00d7 106 mm,  IP65, IK08.');
    is('zinsvorm vult het blad', m.naarBladvelden(r.uit),
      {type:'LED-armatuur', vermogen:'19 W', lumen:'2200 lm', ip:'IP65', ik:'IK08',
       optiek:'heldere polycarbonaat afdekking met prismastructuur',
       afmetingen:'1270\u00d7113\u00d7106 mm'});
    /* De punt van de zin hoort niet bij de waarde. */
    is('punt aan het eind gaat eraf', r.uit.ik, 'IK08');
    /* Het materiaal staat hier in een zinsdeel, niet als los woord. */
    is('materiaal uit een zinsdeel', r.uit._materiaal, 'grijze spuitgietpolycarbonaat behuizing');
    is('optiek gaat voor materiaal', r.uit.optiek, 'heldere polycarbonaat afdekking met prismastructuur');
    is('zinsvorm laat niets liggen', r.onbekend, []);
  }

  /* < en > op dezelfde regel zijn geen HTML. "UGR<19, Ra>80" werd "UGR80":
     alles tussen de tekens gold als tag. Een tag begint met een letter of een /. */
  {
    is('< en > op \u00e9\u00e9n regel zijn geen tag',
      m.ONTHTML('UGR<19, Ra>80.'), 'UGR<19, Ra>80.');
    /* Echte opmaak gaat er wel uit - zo komt het binnen uit een webpagina. */
    is('echte opmaak gaat er wel uit',
      m.ONTHTML('<span class="w">50.000 uur</span>'), '50.000 uur');
    is('levensduur uit geplakte opmaak',
      lees('Levensduur: <span class="w">50.000 uur</span>').uit.levensduur, '50.000 uur');
    const r = lees('LED paneel, 3600 lm, 26 W, 4000 K, UGR<19, Ra>80.');
    is('UGR blijft heel', r.uit.ugr, 'UGR<19');
    is('kleurweergave blijft heel', r.uit.cri, 'Ra>80');
  }

  /* Montage, aansluiting en noodverlichting staan sinds kort op het blad zelf. */
  {
    const blad = (t,k) => m.naarBladvelden(lees(t).uit)[k];
    is('montage uit een tabelrij',
      blad('\tMontage\tPaal, wand, sokkel of aardstaaf', 'montage'), 'Paal, wand, sokkel of aardstaaf');
    is('engels mounting', blad('Mounting\tSurface', 'montage'), 'Surface');
    is('de kabel is de aansluiting',
      blad('Kabel\tKabel 2x1mm\u00b2 5,0m', 'aansluiting'), 'Kabel 2x1mm\u00b2 5,0m');
    is('noodmodule', blad('Noodverlichting: Noodmodule 3 uur autotest', 'nood'),
      'Noodmodule 3 uur autotest');
    is('noodmodule los in een waardenrij',
      blad('LED Downlight, 15 W, 1650 lm, IP44, Noodmodule 3 uur zelftest.', 'nood'),
      'Noodmodule 3 uur zelftest');
    /* Dimbaar en aansturing zijn twee rijen: of er gedimd kan worden, en waarmee.
       Noemt de leverancier er maar \u00e9\u00e9n, dan volgt de ander eruit. */
    is('aansturing vult zijn eigen rij',
      blad('Controle/dimmen\nAansturing\tDALI', 'aansturing'), 'DALI');
    is('en maakt het armatuur dimbaar',
      blad('Controle/dimmen\nAansturing\tDALI', 'dimbaar'), 'Ja');
    is('aan-uit is niet dimbaar', blad('Aansturing: Aan-uit', 'dimbaar'), 'Nee');
    /* Een bewegingsmelder als aansturing zegt niets over dimmen: dan leeg. */
    is('een melder zegt niets over dimmen', blad('Aansturing: BM', 'dimbaar'), undefined);
    /* "Dimbaar: ja, DALI" noemt allebei; het protocol hoort in zijn eigen rij. */
    is('protocol achter "ja" schuift door', blad('Dimbaar: Ja, DALI', 'aansturing'), 'DALI');
    is('sensor uit een label', blad('Sensor: Bewegingssensor 360\u00b0', 'sensor'), 'Bewegingssensor 360\u00b0');
    is('sensor los in een waardenrij',
      blad('LED paneel, 26 W, 3600 lm, 4000 K, DALI-2, Bewegingssensor, IP20', 'sensor'),
      'Bewegingssensor');
  }

  /* Het gradenteken zegt dat het om de lichtbundel gaat. */
  {
    const blad = (t) => m.naarBladvelden(lees(t).uit).bundel;
    /* Zo komt het uit een tabel van een leverancier: label en waarde met een tab
       ertussen, en een spatie voor het teken. */
    is('tabelrij met het gradenteken', blad('\tLichtbundel\t90 \u00b0'), '90\u00b0');
    is('label met dubbele punt',       blad('Bundelhoek: 60\u00b0'), '60\u00b0');
    is('engels label',                 blad('Beam angle\t120 \u00b0'), '120\u00b0');
    is('kaal in een waardenrij',
      blad('LED Downlight, 15 W, 1650 lm, 90\u00b0, IP44, IK03'), '90\u00b0');
    is('een bereik blijft een bereik',
      blad('LED Downlight, 15 W, 1650 lm, 60-90\u00b0, IP44, IK03'), '60-90\u00b0');
    /* Maar een temperatuur draagt hetzelfde teken en is geen bundel. */
    is('omgevingstemperatuur is geen bundel',
      blad('Omgevingstemperatuur: -20\u00b0C tot +40\u00b0C\nVermogen: 15 W'), undefined);
    is('graden Celsius in een rij ook niet',
      blad('LED Downlight, 15 W, 1650 lm, 25 \u00b0C, IP44, IK03'), undefined);
  }

  /* \u00d8 zegt dat het om de diameter gaat, en die hoort bij de afmetingen. */
  {
    const blad = (t) => m.naarBladvelden(lees(t).uit).afmetingen;
    is('\u00d8 in een waardenrij',
      blad('LED Downlight, 15 W, 1650 lm, 3000 K, \u00d8150, IP20'), '\u00d8150');
    is('spatie achter de \u00d8 gaat eruit',
      blad('LED paneel, 26 W, 3600 lm, \u00d8 226 mm, IP20, IK02'), '\u00d8226 mm');
    is('\u00d8 met hoogte achter een label',
      blad('Afmetingen: \u00d8226 x 80(H) mm'), '\u00d8226 x 80(H) mm');
    is('buitenmaat is ook de maat',
      blad('Buitenmaat: \u00d8150x80(H)'), '\u00d8150x80(H)');
    is('los diameterlabel wordt \u00d8',
      blad('Diameter: 226 mm'), '\u00d8226');
    /* "Inbouwdiameter" is in het vak het GAT, niet de maat van het armatuur. */
    is('inbouwdiameter is de zaagmaat',
      blad('Inbouwdiameter: \u00d8200'), 'cut-out \u00d8200');
    /* En dan houden de buitenmaat en de zaagmaat elkaar niet weg. */
    is('buitenmaat en zaagmaat naast elkaar',
      blad('LED Downlight, 15 W, 1650 lm, \u00d8226, zaagmaat \u00d8200-210, IP44'),
      '\u00d8226 \u2014 cut-out \u00d8200-210');
    /* Een kaal getal is geen maat: dat kan van alles zijn. */
    is('kaal getal wordt geen maat',
      blad('LED Downlight, 15 W, 1650 lm, 226, IP44'), undefined);
  }

  /* Een bestekregel zoals de binnendienst hem uit een bestek plakt: korte,
     Nederlandse labels, niet de schrijfwijze van een leverancierstabel.
     Leverancier en Toepassing zijn rijen op het blad die geen enkel label
     hadden - die waren dus alleen met de hand te vullen. */
  {
    const bestek = [
      'Fabricaat: Glamox', 'Montage: Inbouw / Opbouw', 'Type: D70-R195 G2',
      'Uitvoering: LED', 'Schakeling: Dali/ Dim', 'Reflector: Zilvermat (SM)',
      'Lumen: 2220LM', 'Kleur temp: 4000K', 'Locatie: Gangen', 'Kleur: Wit',
    ].join('\n');
    const r = lees(bestek);
    is('bestekregels vullen het blad', m.naarBladvelden(r.uit),
      {leverancier:'Glamox', toepassing:'Gangen', type:'D70-R195 G2',
       lumen:'2220LM', cct:'4000K', montage:'Inbouw / Opbouw', kleur:'Wit',
       optiek:'Zilvermat (SM)', aansturing:'Dali/ Dim', dimbaar:'Ja'});
    /* "Reflector" is de optiek, en die heeft sinds kort een eigen rij. "Uitvoering"
       heeft er geen, maar wordt wel gelezen - anders meldt de tool hem als
       onbekend en gaat de gebruiker zoeken naar een fout die er niet is. */
    is('uitvoering wordt gelezen zonder eigen rij', r.uit._uitvoering, 'LED');
    is('de reflector is de optiek', r.uit.optiek, 'Zilvermat (SM)');
    is('een bestek laat niets liggen', r.onbekend, []);
  }

  /* Een verkooptekst in plaats van een blad: alles in lopende tekst, de opgave
     half achter een label en half midden in een zin. Zo levert een deel van de
     leveranciers zijn bestekpositie aan. Hiervoor kwam er twee rijen uit - de
     rest liep als bijzin mee in "lifespan:" of stond nergens.

     De drie stukken die dit aankan staan hieronder los uit elkaar getrokken;
     deze proef is de hele tekst zoals hij binnenkomt. */
  {
    const verkoop =
      'The Panel IP65 CR is a range of backlit LED panels tested by 3rd party to ensure '
      + 'they meet ISO 14644-1 Class 3-9 cleanroom classification. Ideal for healthcare, '
      + 'hospitals, laboratories and pharmaceutical industry, it meets the IFS requirements '
      + 'by offering impact resistant cover and good cleanability. Easy-to-clean luminaires '
      + 'with a high protection class to avoid vapors and dust entry. Low glaring UGR<19. '
      + 'RG0, 100-degree beam angle, optical system: prismatic diffuser with powder coating '
      + 'finish. Tp(b) rated diffuser that may not burn at a speed of more than 50mm per '
      + 'minute. Light color temperature: 4000K Cool White, total system power: 37W, '
      + 'total fixture output: 4400lm, efficacy: 119lm/W, Ra80 typical, LED chromaticity: '
      + '3 step MacAdam ellipse (SDCM3), lifespan: 100,000 hours at 70% of the original '
      + 'output (L70B50), operating voltage: 220-240V / 50-60Hz, low flicker, DALI-2 '
      + 'dimmable IP65 driver, electrical protection: Class I. Degree of Protection: IP65 '
      + '(both front and back) - able to protect against water jets. Nominal size: '
      + '595x595mm, Loop in / loop out wiring with accessory box, safety cables included, '
      + '34mm nominal height, White color frame, weight: 2.2kg. For using EM kits '
      + '0046600-01 please order connector 0047523.';
    const r = lees(verkoop), b = m.naarBladvelden(r.uit);
    /* Achter een Engels label - de schrijfwijzen die een verkooptekst gebruikt. */
    is('total system power is het vermogen',  b.vermogen, '37W');
    is('total fixture output is de lichtstroom', b.lumen, '4400lm');
    is('light color temperature is de kleurtemperatuur', b.cct, '4000K Cool White');
    /* En midden in een zin, waar geen label bij staat. */
    is('UGR uit de lopende tekst',            b.ugr, 'UGR<19');
    is('kleurweergave uit de lopende tekst',  b.cri, 'Ra80');
    is('100-degree is de bundelhoek',         b.bundel, '100\u00b0');
    is('DALI-2 uit de lopende tekst',         b.aansturing, 'DALI-2');
    is('en daarmee is hij dimbaar',           b.dimbaar, 'Ja');
    is('de kleur staat bij het woord kleur',  b.kleur, 'White');
    is('de optiek krijgt zijn eigen rij',     b.optiek,
      'prismatic diffuser with powder coating finish');
    /* "efficacy: 119lm/W, Ra80 typical" - het rendement houdt op bij lm/W, en de
       Ra die erachter stond komt in zijn eigen rij terecht. */
    is('het rendement houdt op bij lm/W',     b.rendement, '119lm/W');
    /* De levensduur hield op waar de volgende opgave begon; hiervoor slikte hij
       de netspanning, "low flicker" en de driver er alledrie bij in. */
    is('de levensduur houdt op bij het volgende label',
      b.levensduur, '100,000 hours at 70% of the original output (L70B50)');
    /* De omschrijving is de tekst tot de eerste opgave. */
    is('de verkooptekst blijft de omschrijving',
      /^The Panel IP65 CR is a range/.test(b.omschrijving||''), true);
    /* En wat nergens onder viel blijft zichtbaar: de bestelaanwijzing achterin is
       precies wat de binnendienst moet lezen. */
    is('de losse zinnen blijven zichtbaar', r.onbekend,
      ['Tp(b) rated diffuser that may not burn at a speed of more than 50mm per minute',
       'For using EM kits 0046600-01 please order connector 0047523.']);
  }

  /* Stuk 1: een waarde houdt op aan het eind van zijn zin. Wat erachter stond
     verdwijnt niet - het wordt een eigen regel en komt in `onbekend`. */
  {
    const r = lees('Gewicht: 2.2kg. For using EM kits 0046600-01 please order connector 0047523.');
    is('de waarde houdt op bij de punt', r.uit._gewicht, '2.2kg');
    is('en de zin erachter blijft zichtbaar', r.onbekend,
      ['For using EM kits 0046600-01 please order connector 0047523.']);
    /* Maar een punt zonder spatie hoort bij het getal, en die mag niet knippen. */
    is('een punt in een getal knipt niet',
      lees('Levensduur: 50.000 uur L80B10').uit.levensduur, '50.000 uur L80B10');
    is('en een komma in een getal ook niet',
      lees('Levensduur: L80/B20>50,000').uit.levensduur, 'L80/B20>50,000');
  }

  /* Stuk 2: een nieuw label achter een punt begint een nieuw paar. Zonder deze
     knip liep de waarde van het vorige label door tot het volgende BEKENDE label
     en slikte er hele zinnen bij in. */
  {
    const r = lees('Type: LED paneel. Vermogen: 26 W. Lichtstroom: 3600 lm');
    is('een label achter een punt is een nieuw paar', m.naarBladvelden(r.uit),
      {type:'LED paneel', vermogen:'26 W', lumen:'3600 lm'});
    /* Een gewone zin met een punt erin valt niet uit elkaar: er volgt geen label. */
    const zin = 'Inbouwdownlight voor kantoren. Geschikt voor systeemplafonds';
    is('een zin zonder label blijft heel', lees(zin + '\nVermogen: 15 W').uit.omschrijving, zin);
  }

  /* Stuk 3: de lopende-tekstronde vult alleen wat de gewone ronde leeg liet. */
  {
    const r = lees('Lichtstroom: 1650 lm\nDe armatuur geeft 3600 lm bij 26 W.');
    is('het label wint van de lopende tekst', r.uit.lumen, '1650 lm');
    is('en wat leeg was wordt wel gevuld', r.uit.vermogen, '26W');
    /* "119lm/W" is het rendement, niet de lichtstroom. */
    is('lm/W is geen lichtstroom', lees('Een efficiency van 119lm/W.').uit.lumen, undefined);
  }

  /* Een echt label weet meer dan een patroon en wordt niet overschreven. */
  {
    const r = lees('Lichtstroom: 1650 lm\nWit, 3600 lm, 26 W, 4000 K, IP20, UGR<19');
    is('het label wint van de waardenrij', r.uit.lumen, '1650 lm');
  }
}

/* ==================== waarden uit de productdata ==================== */
{
  const m = await laadUit('vergelijker/index-template.html',
    ['typeVan','CODEINDEX','codeIndex','codeKlopt','artikelVoorWoord','rendementVan','ugrVan','criVan',
     'nieuwePositie','AKKOORD','REF_VELDEN','PDF_VERBORGEN'],
    readFileSync(join(root, 'zoeken.js'), 'utf8'));

  console.log('\nwaarden uit de productdata');

  /* De familienaam geldt voor de hele serie, de uitgelezen naam voor dit ene
     artikel. Dezelfde afweging als bij ipVan(): de familienaam blijft staan
     zolang die al zegt wat de omschrijving zegt. */
  is('rijkere familienaam blijft staan',
    m.typeVan({naam:'LED TL Waterdicht Armatuur Essence Classic G3 IP66'},
              {type:'Essence Classic G3'}),
    'LED TL Waterdicht Armatuur Essence Classic G3 IP66');
  is('preciezere omschrijving wint',
    m.typeVan({naam:'LED Downlight Luna G2'},
              {type:'LED Inbouw/Opbouw Downlight Luna G2'}),
    'LED Inbouw/Opbouw Downlight Luna G2');
  is('dezelfde naam verandert niets',
    m.typeVan({naam:'LED Downlight Essence G2'}, {type:'LED Downlight Essence G2'}),
    'LED Downlight Essence G2');
  /* Hoofdletters en dubbele spaties uit de prijslijst mogen niet uitmaken. */
  is('hoofdletters en spaties tellen niet mee',
    m.typeVan({naam:'LED Paneel Essence G3'}, {type:'paneel  essence g3'}),
    'LED Paneel Essence G3');
  is('zonder uitgelezen naam blijft de familienaam',
    m.typeVan({naam:'LED Downlight Mondial'}, {}), 'LED Downlight Mondial');
  is('zonder familienaam wint de uitgelezen naam',
    m.typeVan({}, {type:'LED Downlight Mondial'}), 'LED Downlight Mondial');

  /* Het rendement staat niet in de prijslijst maar volgt uit de lichtstroom
     gedeeld door het vermogen. Bij een dipswitch-armatuur zijn dat allebei
     bereiken, en die horen per stand bij elkaar. */
  is('lichtstroom gedeeld door vermogen',
    m.rendementVan({vermogen_w:{min:26,max:26}, lichtstroom_lm:{min:3600,max:3600}}),
    '138 lm/W');
  is('de uiteinden van een dipswitch horen bij elkaar',
    m.rendementVan({vermogen_w:{min:50,max:70}, lichtstroom_lm:{min:7279,max:10191}}),
    '146 lm/W');
  is('verschillen ze, dan is het een bereik',
    m.rendementVan({vermogen_w:{min:50,max:80}, lichtstroom_lm:{min:8000,max:12500}}),
    '156-160 lm/W');
  /* Staat er alleen een bovengrens, dan is dat de stand waar het getal bij hoort. */
  is('alleen een bovengrens rekent met die grens',
    m.rendementVan({vermogen_w:{min:null,max:6}, lichtstroom_lm:{min:null,max:690}}),
    '115 lm/W');
  /* Ontbreekt een van de twee, dan valt er niets te delen en blijft de rij leeg -
     een rendement verzinnen is erger dan een lege rij. */
  is('zonder lichtstroom geen rendement',
    m.rendementVan({vermogen_w:{min:26,max:26}}), '');
  is('zonder vermogen geen rendement',
    m.rendementVan({lichtstroom_lm:{min:3600,max:3600}}), '');
  is('nul watt levert geen deling op',
    m.rendementVan({vermogen_w:{min:0,max:0}, lichtstroom_lm:{min:3600,max:3600}}), '');

  /* UGR en kleurweergave staan in de omschrijving van het artikel zélf en
     daarnaast bij de familie. Het artikel gaat voor: de Sigma noemt op elke
     regel UGR<19 en had die rij toch leeg, omdat er voor die serie geen blok in
     de overlay stond. */
  is('het artikel gaat voor de familie',
    m.ugrVan({ugr:'<22'}, {ugr:'<19'}), 'UGR<19');
  is('zonder opgave bij het artikel telt de familie',
    m.ugrVan({ugr:'<22'}, {}), 'UGR<22');
  is('zegt geen van beide iets, dan niets',
    m.ugrVan({}, {}), '');
  /* Een waterdicht armatuur heeft die opgave niet; dan hoort er geen kale
     "UGR" op het blad te staan. */
  is('geen familie en geen artikel', m.ugrVan(null, null), '');
  /* Het teken hoort bij het getal en wordt getoond zoals het er staat. */
  is('het teken blijft staan', m.ugrVan({}, {ugr:'<=22'}), 'UGR\u226422');

  /* Bij de kleurweergave verschillen de twee bronnen van vorm: de prijslijst
     schrijft ">90", de overlay een ondergrens. Allebei zeggen ze iets anders,
     dus allebei worden ze getoond zoals ze bedoeld zijn. */
  is('het teken uit de omschrijving blijft staan',
    m.criVan({cri_min:80}, {cri:'>90'}), 'CRI>90');
  is('de ondergrens uit de overlay is een ondergrens',
    m.criVan({cri_min:80}, {}), 'CRI\u226580');
  is('zonder opgave niets', m.criVan({}, {}), '');
  /* cri_min 0 bestaat niet, maar null en undefined moeten wel onderscheiden
     worden van "niets ingevuld" - anders komt er "CRIundefined" te staan. */
  is('een familie zonder cri_min levert niets', m.criVan({cri_min:null}, {}), '');

  /* Zoeken op artikelnummer. artikelVoorWoord() is het stuk dat beslist wélk
     artikel een getypt nummer aanwijst; zoekFamilies() eromheen leest de
     globale DATA en valt daarom buiten deze controle. */
  const fam = {varianten:[
    {artikelcode:'1000152'}, {artikelcode:'1000152-DA'}, {artikelcode:'1000152-S'},
    {artikelcode:'WO1046761', basiscode:'WO1046761', barcode:'8712345678901'},
  ]};
  is('een exacte code wijst dat artikel aan',
    m.artikelVoorWoord(fam,'1000152')?.artikelcode, '1000152');
  is('code met uitvoering wijst die uitvoering aan',
    m.artikelVoorWoord(fam,'1000152-da')?.artikelcode, '1000152-DA');
  is('de barcode telt ook mee',
    m.artikelVoorWoord(fam,'8712345678901')?.artikelcode, 'WO1046761');
  /* Een artikelnummer moet een-op-een kloppen. Een half nummer wijst niets aan:
     een bijna-treffer aanbieden betekent het verkeerde artikel offreren. */
  is('een half nummer wijst niets aan',
    m.artikelVoorWoord(fam,'100015'), null);
  is('een begin van een code wijst niets aan',
    m.artikelVoorWoord(fam,'wo10467'), null);
  /* Een basiscode hoort bij meerdere uitvoeringen en kiest er dus geen. */
  is('een basiscode kiest geen uitvoering',
    m.artikelVoorWoord({varianten:[{artikelcode:'X-DA',basiscode:'X'}]},'x'), null);
  /* Zonder cijfer is het geen artikelnummer; anders wees "wit" het eerste het
     beste artikel aan en kreeg je dat in plaats van een vrije keuze. */
  is('een woord zonder cijfer wijst niets aan',
    m.artikelVoorWoord(fam,'wit'), null);
  is('een nummer dat niet bestaat wijst niets aan',
    m.artikelVoorWoord(fam,'9999999'), null);

  /* Leverancier en artikelnummer staan wel op het blad in de tool - de
     binnendienst moet de positie kunnen terugzoeken - maar niet op de PDF die
     naar buiten gaat. Een sleutel die in REF_VELDEN niet bestaat verbergt niets
     en valt nergens op, vandaar de derde controle. */
  const bladsleutels = m.REF_VELDEN.map(r => r[0]);
  is('de leverancier blijft van de PDF', m.PDF_VERBORGEN.includes('leverancier'), true);
  is('het artikelnummer blijft van de PDF', m.PDF_VERBORGEN.includes('artikelnummer'), true);
  is('elke verborgen sleutel is een echte rij',
    m.PDF_VERBORGEN.filter(k => !bladsleutels.includes(k)), []);

  /* De akkoordronde: de binnendienst schrijft haar voorstel op, de manager zet
     er een vinkje of een kruisje bij, en pas daarna wordt het artikel gekozen.
     Die drie velden reizen mee in het opgeslagen projectbestand - dat is de
     hele uitwisseling - dus ze horen bij de vorm die nieuwePositie() neerzet.
     Een positie zonder die sleutels zou na opslaan en heropenen leeg terugkomen
     zonder dat iemand dat merkt. */
  const pos = m.nieuwePositie('A1');
  is('een nieuwe positie kent de akkoordvelden',
    ['voorstel','akkoord','reactie'].map(k => pos[k]), ['','','']);
  /* De lege staat is "nog niet beoordeeld" en staat vooraan: dat is wat een
     positie is zolang niemand ernaar gekeken heeft. */
  is('nog niet beoordeeld is de eerste stand', m.AKKOORD[0][0], '');
  is('en er zijn er drie', m.AKKOORD.map(x => x[0]), ['','ja','nee']);
  /* Intern overleg hoort niet op het blad en dus ook niet in de PDF - dezelfde
     reden als bij PDF_VERBORGEN, maar hier hoeft er niets verborgen te worden
     omdat het nooit een rij is geweest. */
  is('het overleg staat niet op het blad',
    ['voorstel','akkoord','reactie'].filter(k => bladsleutels.includes(k)), []);
}

/* ============================== zoeken =============================== */
{
  const zoek = readFileSync(join(root, 'zoeken.js'), 'utf8');
  /* zoeken.js is een gewoon script met functies op het hoogste niveau; zo
     laden we het als module, net als armatuur-groepen.js hierboven. */
  const z = await import('data:text/javascript;base64,' + Buffer.from(zoek
    + '\nexport {zoekNormaal, zoekWoorden, codeSleutel, lijktCode, bevatWoord, maatLezingen, bewerkAfstand, besteSuggestie};\n')
    .toString('base64'));

  console.log('\nzoeken');

  /* Invoer gelijktrekken: accenten, hoofdletters, maten en eenheden. */
  is('accenten eraf', z.zoekNormaal('Plafonnière'), 'plafonniere');
  is('maat met spaties en \u00d7', z.zoekNormaal('60 x 60 \u00d7 10'), '60x60x10');
  is('getal en eenheid aan elkaar', z.zoekNormaal('4000 K 26 W'), '4000k 26w');
  /* Een woord met een cijfer mag niet achter een ander cijfer beginnen. */
  is('15w vindt geen 115W', z.bevatWoord('led 115w', '15w'), false);
  is('4000k vindt het in een reeks', z.bevatWoord('3000k-4000k', '4000k'), true);
  is('zonder cijfer mag het midden in een woord', z.bevatWoord('microprismatisch', 'prisma'), true);
  is('600x600 is ook 60x60', z.maatLezingen('600x600').includes('60x60'), true);
  is('120x30 is ook 30x120', z.maatLezingen('120x30').includes('30x120'), true);
  /* Een artikelnummer herkennen, en een meetwaarde niet. */
  is('een artikelnummer lijkt een code', z.lijktCode('1043227-tc-da'), true);
  is('een lichtstroom niet', z.lijktCode('13000lm'), false);
  /* Suggesties: tikfouten in woorden, nooit in nummers. */
  is('een letter te veel', z.besteSuggestie('sigmaa', ['sigma','essence']), 'sigma');
  is('een letter verwisseld', z.besteSuggestie('essense', ['sigma','essence']), 'essence');
  is('nooit bij een nummer', z.besteSuggestie('104322', ['1043227']), null);
  is('te ver weg is geen suggestie', z.besteSuggestie('xyzzy', ['sigma']), null);

  /* De familiezoeker van de vergelijker, op de echte catalogus. Elke regel hier
     gaf vóór deze ronde 0 families - behalve de laatste drie, die moeten nul
     blijven: een artikelnummer klopt een-op-een of het wijst niets aan. */
  const v = await laadUit('vergelijker/index-template.html',
    ['FAMILIETEKST','ARTIKELTEKST','familieTekst','artikelTekst','CODEINDEX','codeIndex','codeKlopt',
     'artikelVoorWoord','artikelenBijWoord','zoekFamilies','SUGGESTIEWOORDEN','zoekSuggestie',
     'REEKSWOORDEN','LOSSE_WOORDEN','GEEN_REEKSBEGIN','reeksWoorden','reeksZoekterm'],
    zoek + '\n' + readFileSync(join(root, 'armatuur-groepen.js'), 'utf8') + '\nconst DATA = null;');
  const F = JSON.parse(readFileSync(join(root, 'vergelijker/data/armaturen.json'), 'utf8')).families;
  const eerste = (q) => { const r = v.zoekFamilies(q, F)[0]; return r ? r.fam.naam : null; };
  const lijst = (q) => v.zoekFamilies(q, F);
  for(const [q, fam] of [
    ['sigma dali', 'LED Paneel Sigma'], ['sigma 60x60', 'LED Paneel Sigma'],
    ['sigma 600x600', 'LED Paneel Sigma'], ['sigma g2', 'LED Paneel Sigma'],
    ['sigma zwart', 'LED Paneel Sigma'], ['sigma 4000 K', 'LED Paneel Sigma'],
    ['mondial verdiept', 'LED Downlight Mondial'], ['mondial zwart dali', 'LED Downlight Mondial'],
  ]) is('"' + q + '" vindt ' + fam, eerste(q), fam);
  /* Een artikel moet alle woorden dekken; wat terugkomt past ook echt. */
  const dali = lijst('sigma dali')[0];
  is('"sigma dali" geeft alleen DALI-artikelen',
    dali.passend.every(a => /dali/i.test(a.dimprotocol || a.omschrijving)), true);
  is('en niet de hele familie', dali.passend.length < dali.fam.varianten.length, true);
  is('plafonniere zonder accent = met accent',
    lijst('plafonniere').length, lijst('plafonni\u00e8re').length);
  is('plafonniere vindt iets', lijst('plafonniere').length > 0, true);
  /* Artikelnummers: met spaties, zonder streepjes, en het aangewezen artikel. */
  for(const q of ['1043227-TC-DA', '1043227 TC DA', '1043227TCDA'])
    is('"' + q + '" wijst 1043227-TC-DA aan', lijst(q)[0]?.art?.artikelcode, '1043227-TC-DA');
  /* 4030-P-HO en 4030-PHO zijn twee artikelen die alleen een streepje schelen. */
  is('4030-PHO precies', lijst('4030-PHO').map(x => x.art?.artikelcode), ['4030-PHO']);
  is('4030pho wijst geen van beide aan', lijst('4030pho').every(x => !x.art), true);
  is('maar vindt ze wel allebei', lijst('4030pho').length, 2);
  is('een half nummer vindt niets', lijst('104322').length, 0);
  is('een onbekend nummer vindt niets', lijst('9999999').length, 0);
  /* Een tikfout geeft een suggestie, geen stille correctie. */
  is('sigmaa vindt niets', lijst('sigmaa').length, 0);
  is('maar stelt sigma voor', v.zoekSuggestie('sigmaa', F), 'sigma');
  is('esence stelt essence voor', v.zoekSuggestie('esence', F), 'essence');
  is('geen suggestie bij een nummer', v.zoekSuggestie('104322', F), null);

  /* De akkoordronde: uit de reactie van de manager (in gewone zinnen) haalt de
     tool een zoekopdracht die de binnendienst met één klik in de zoeker zet. */
  for(const [zin, term] of [
    ['nee, dit moet de Mondial verdiept worden', 'mondial verdiept'],
    ['Neem liever de Sigma DALI', 'sigma dali'],
    ['Nee, te duur. Essence G2 inbouw is beter', 'essence g2 inbouw'],
    ['Luna G2 met sensor', 'luna g2'],
    ['Moet een downlight worden, wit', null],
    ['Geen idee, bel me even', null],
    ['nee rond de 3000 lumen moet het zijn', null],
  ]) is('reactie "' + zin + '"', v.reeksZoekterm(zin, F), term);
}

/* ============================ zoeken in de railtool ============================ */
{
  /* De artikelzoeker en de onderdelen zochten de invoer als één stuk tekst:
     "rail wit" en "wit rail" vonden niets, "t-stuk" ook niet (het heet
     T-koppelstuk), en Onderdelen zocht niet op artikelnummer. */
  const r = await laadUit('index.html', ['parts', 'RAIL_SYNONIEMEN', 'onderdeelTekst', 'allArticles',
    'artikelRijTekst'], readFileSync(join(root, 'zoeken.js'), 'utf8'), ['zoekWoorden', 'tekstPast']);
  const artikelen = (q) => r.allArticles.filter(a =>
    r.tekstPast(r.artikelRijTekst(a), r.zoekWoorden(q), r.RAIL_SYNONIEMEN)).map(a => a.name);
  const onderdelen = (q) => r.parts.filter(p =>
    r.tekstPast(r.onderdeelTekst(p), r.zoekWoorden(q), r.RAIL_SYNONIEMEN)).map(p => p.name);

  console.log('\nzoeken in de railtool');
  is('rail wit vindt de witte rails', artikelen('rail wit'),
    ['Rail 1m Wit', 'Rail 2m Wit', 'Rail 3m Wit', 'Rail 4m Wit', 'Rail beugel + snelspanner Wit']);
  is('de volgorde van de woorden telt niet', artikelen('wit rail'), artikelen('rail wit'));
  is('3 m met spatie is 3m', artikelen('rail 3 m'), ['Rail 3m Wit', 'Rail 3m Zwart', 'Rail 3m Grijs']);
  is('t-stuk vindt het T-koppelstuk', artikelen('t-stuk').every(n => /^T-Koppelstuk/.test(n)), true);
  is('en vindt er iets', artikelen('t-stuk').length > 0, true);
  is('een artikelnummer precies', artikelen('2000766'), ['Rail 1m Wit']);
  /* Een tabel die meefiltert mag een half nummer tonen: hier wijst niets een
     artikel aan, je ziet de rijen die ermee beginnen. */
  is('een begin van een nummer filtert mee', artikelen('20007').length, 6);
  is('maar niet midden in een nummer', artikelen('00766'), []);
  is('onderdelen vindt een artikelnummer', onderdelen('2000766'), ['Rail']);
  is('onderdelen vindt een uitvoering', onderdelen('rail 3m'), ['Rail']);
  is('stekker is de schuko-adapter', onderdelen('stekker'), ['Schuko Adapter']);
}

/* ====================== presenters in de vergelijker ====================== */
{
  /* families.json noemde met de hand een presenter bij 3 van de 209 Pragmalux-
     families; de rest eindigde als "Nog geen presenter voor ...". presenterVan()
     valt nu terug op dezelfde herkenning als het armaturenboek. */
  const m = await laadUit('vergelijker/index-template.html',
    ['FAMILIEGROEP', 'familieGroep', 'presenterVan', 'presenterNaam'],
    readFileSync(join(root, 'armatuur-groepen.js'), 'utf8'),
    ['ARM_GROEPEN', 'ARM_GROEP_SOORT', 'armSoorten', 'armTokens']);
  const venster = {};
  new Function('window', readFileSync(join(root, 'presenters-data.js'), 'utf8'))(venster);
  const beschikbaar = new Set(venster.PRESENTER_FILES || []);
  const data = JSON.parse(readFileSync(join(root, 'vergelijker/data/armaturen.json'), 'utf8'));
  const leeg = {presenter: ''};
  const soortVan = id => m.ARM_GROEP_SOORT.get(m.ARM_GROEPEN.find(g => g.id === id)) || new Set();

  console.log('\npresenters in de vergelijker');
  let fams = 0, arts = 0, alle = 0; const tegenspraak = [], anderMerk = [];
  for(const f of data.families){
    const pragma = /pragmalux/i.test(f.merk || '');
    const famSoort = m.armSoorten(m.armTokens(f.armatuurtype || ''));
    let raak = false;
    for(const v of f.varianten){
      const {id} = m.presenterVan(leeg, f, v);
      if(pragma) alle++;
      if(!id) continue;
      if(!pragma && !f.presenter) anderMerk.push(f.naam);
      if(beschikbaar.has(id)){ raak = true; if(pragma) arts++; }
      /* de soort van de familie en die van de presenter mogen elkaar niet tegenspreken */
      const gs = soortVan(id);
      if(famSoort.size && gs.size && ![...gs].some(x => famSoort.has(x)))
        tegenspraak.push(f.naam + ' -> ' + m.presenterNaam(id));
    }
    if(raak && pragma) fams++;
  }
  is('geen presenter van een andere soort (paneel achter downlight e.d.)', [...new Set(tegenspraak)], []);
  is('geen Pragmalux-presenter bij een ander merk', [...new Set(anderMerk)], []);
  /* gemeten bij de invoering: 152 families, 2760 artikelen; mag omhoog, niet omlaag */
  is('families met een presenter: ondergrens 150', fams >= 150, true);
  console.log('  ' + fams + ' Pragmalux-families en ' + arts + ' van de ' + alle
            + ' artikelen hebben een presenter (was 3 families, 47 artikelen).');

  const fam = naam => data.families.find(f => f.naam === naam);
  const art = (f, code) => f.varianten.find(v => v.artikelcode === code);
  const pir = fam('LED Downlight Essence PIR');
  is('Essence PIR krijgt de PIR-presenter', m.presenterVan(leeg, pir, pir.varianten[0]).id, 'ag17');
  const sigma = fam('LED Paneel Sigma');
  const ip65 = sigma.varianten.find(v => /IP65/.test(v.omschrijving));
  const gewoon = sigma.varianten.find(v => /Sigma G2 IP44/.test(v.omschrijving));
  is('een Sigma-artikel krijgt de Sigma G2 IP44', m.presenterNaam(m.presenterVan(leeg, sigma, gewoon).id), 'Paneel Sigma G2 IP44');
  is('een Sigma IP65 krijgt die van de IP65', m.presenterNaam(m.presenterVan(leeg, sigma, ip65).id), 'Paneel Sigma G2 IP65');
  /* Over de hele familie: elk G2-artikel krijgt het blad van zijn eigen IP-klasse.
     Gemeten: 48 keer IP65, 53 keer IP44 (de 16 Sigma G3 IP54 hebben geen eigen blad). */
  const sigmaG2 = sigma.varianten.filter(v => /Sigma G2\s+(Zwart\s+)?IP(44|65)/.test(v.omschrijving));
  const sigmaMis = sigmaG2.filter(v => m.presenterVan(leeg, sigma, v).id !== (/IP65/.test(v.omschrijving) ? 'ag82' : 'ag34'));
  is('elke Sigma G2 krijgt het blad van zijn IP-klasse', sigmaMis.map(v => v.artikelcode), []);
  is('Sigma G2-artikelen gemeten: ondergrens 101', sigmaG2.length >= 101, true);
  is('zonder artikel en oneens: geen', m.presenterVan(leeg, sigma, null).id, null);
  is('herkend staat erbij', m.presenterVan(leeg, sigma, gewoon).bron, 'herkend');
  is('families.json wint', m.presenterVan(leeg, pir, pir.varianten[0]).bron, 'familie');
  is('zelf gekozen wint van alles', m.presenterVan({presenter: 'ag01'}, pir, pir.varianten[0]), {id: 'ag01', bron: 'handmatig'});
  is('geen presenter is een keuze', m.presenterVan({presenter: '-'}, pir, pir.varianten[0]), {id: null, bron: 'geen'});
}

/* ======================= lichtlijn: het projectboek ======================= */
{
  /* December 2026: de lichtlijn maakt het projectenboek met dezelfde gedeelde scripts
     als de railconfigurator. P.boek is wat die scripts "st" noemen; de projectgegevens
     van stap 1 worden erin gespiegeld, en een opgeslagen project van voor het boek
     opent gewoon met een leeg boek. */
  const armRij = readFileSync(join(root, 'armatuur-rij.js'), 'utf8');
  const m = await laadUit('lichtlijn.html',
    ['PROJECT_VERSIE', 'vandaag', 'ruimteNummer', 'leegRuimte', 'volgnummer', 'leegLijn', 'herstelDamwand', 'lengteMm', 'ARMATUREN', 'leegArmSlot', 'leegBoek', 'boekBijwerken',
     'leegProject', 'P', 'herstelProject', 'projectPayload', 'projectLeeg', 'lijnenLeeg', 'totaalArmaturen', 'SELECTIE'],
    snijUit(armRij, 'armSlotLeeg') + '\n' + snijUit(armRij, 'armAccessoires') + '\n' + snijUit(armRij, 'specialPresenterId') + '\n' + snijUit(armRij, 'armEigenPresenters') + '\n'
    + snijUit(readFileSync(join(root, 'briefing.js'), 'utf8'), 'BRIEF_VELDEN') + '\n'
    + 'const Lichtplan = {zetPdf(){}, get pdf(){ return null; }}; const window = {};');
  console.log('\nlichtlijn: het projectboek');
  /* de tegenlezing van 15-12-2026: herstelProject() zet SELECTIE en draait bij het openen
     van een opgeslagen projectbestand op het hoogste niveau; staat "let SELECTIE" daar
     pas achter, dan is het een ReferenceError en opent elk bestand leeg */
  const llBron = readFileSync(join(root, 'lichtlijn.html'), 'utf8');
  is('"let SELECTIE" staat vóór het herstel van een opgeslagen project (anders opent elk projectbestand leeg)', [llBron.indexOf('let SELECTIE = new Set();') > 0, llBron.indexOf('let SELECTIE = new Set();') < llBron.indexOf('if(OPGESLAGEN_PROJECT){'), /SELECTIE = new Set\(\[P\.actief\]\)/.test(llBron)], [true, true, true]);
  const leeg = m.leegProject();
  is('een leeg project heeft een leeg boek: briefing aan, lichtberekening, lijst aan, twaalf lege sloten',
    [leeg.boek.soort, leeg.boek.toonBriefing, leeg.boek.toonLijst, Object.keys(leeg.boek.armaturen).length, m.ARMATUREN.length, leeg.boek.lichtplan],
    ['lichtberekening', true, true, 12, 12, null]);
  m.P.project.naam = 'Magazijn'; m.P.project.nr = 'P.1'; m.P.project.inst = 'Inst'; m.P.project.datum = '2026-12-02';
  is('boekBijwerken spiegelt de projectgegevens van stap 1 in het boek',
    (b => [b.proj, b.projNr, b.installateur, b.datum])(m.boekBijwerken()), ['Magazijn', 'P.1', 'Inst', '2026-12-02']);
  is('de payload draagt het boek, met de gespiegelde naam', m.projectPayload().boek.proj, 'Magazijn');
  m.herstelProject({project:{nr:'P.2'}, boek:{bestek:'Bestek B', toonBriefing:false,
    armaturen:{arm01:{aanduiding:'A', name:'Punto', code:'2001111', groep:'', qty:3}, arm14:{aanduiding:'', name:'Dio', code:'', groep:'', qty:1}}}});
  is('herstellen: boekvelden over de lege heen, sloten gemergd, een slot voorbij de twaalf erbij en op volgorde',
    [m.P.boek.bestek, m.P.boek.toonBriefing, m.P.boek.armaturen.arm01.qty, m.P.boek.armaturen.arm02.qty, m.ARMATUREN.map(a => a.id).slice(-2), m.totaalArmaturen()],
    ['Bestek B', false, 3, 0, ['arm12', 'arm14'], 4]);
  is('en de projectgegevens van stap 1', [m.P.project.nr, m.boekBijwerken().projNr], ['P.2', 'P.2']);
  /* de damwandhaak (review 17-12-2026): een lijn opgeslagen vóór 7-12-2026 heeft geen
     damwandType en had altijd 1088204 (Ø 4,0); de nieuwe standaard Ø 3,0 is voor nieuwe lijnen */
  is('een opgeslagen lijn zonder damwandType houdt Ø 4,0, een opgeslagen keuze blijft, een nieuwe lijn krijgt Ø 3,0',
    (m.herstelProject({lijnen:[{id:'l90', lengte:'10', damwand:true}, {id:'l91', lengte:'10', damwand:true, damwandType:'3.0'}]}), [m.P.lijnen.map(l => l.damwandType), m.leegLijn().damwandType]), [['4.0', '3.0'], '3.0']);
  is('een project zonder boek (van voor december 2026) opent met een leeg boek',
    (m.herstelProject({project:{nr:'P.3'}, lijnen:[]}), [m.P.boek.bestek, m.P.boek.toonBriefing, m.ARMATUREN.length]), ['', true, 12]);
  is('leeg: pas met een bron, een lichtplan of een armatuur niet meer', [
    (m.herstelProject({}), m.projectLeeg()),
    (m.herstelProject({boek:{tekeningen:'E-01'}}), m.projectLeeg()),
    (m.herstelProject({boek:{lichtplan:[{naam:'plan.pdf', paginas:2}]}}), m.projectLeeg()),
    (m.herstelProject({boek:{armaturen:{arm03:{aanduiding:'', name:'Dio', code:'', groep:'', qty:0}}}}), m.projectLeeg()),
    (m.herstelProject({werktekening:{naam:'w.pdf', lijnen:[]}}), m.projectLeeg()),
  ], [true, false, false, false, false]);
  m.herstelProject({werktekening:{naam:'w.pdf', vak:{x0:0, y0:0, x1:10, y1:10}, lijnen:[{x1:0, y1:0, x2:10, y2:0, len:10, labels:[{tekst:'L1', nummer:1}], symbolen:[]}]}, lijnen:[{id:'l1', ruimte:'r1', lengte:'20', werktekening:{labels:['L1'], lengteMm:9000, modules:3, sensoren:0, gespiegeld:true}}], ruimtes:[{id:'r1', naam:'A'}]});
  is('de werktekening gaat mee in het project: in de payload en terug, per lijn ook (en zonder lijnen is het geen werktekening)',
    [m.P.werktekening.naam, m.P.werktekening.lijnen.length, m.P.lijnen[0].werktekening.gespiegeld, m.projectPayload().werktekening.naam, (m.herstelProject({werktekening:{naam:'kapot'}}), m.P.werktekening)],
    ['w.pdf', 1, true, 'w.pdf', null]);
  m.SELECTIE.add('l1'); m.SELECTIE.add('l2');
  m.herstelProject({lijnen:[{id:'l1', ruimte:'r1'}, {id:'l2', ruimte:'r1'}], ruimtes:[{id:'r1', naam:'A'}], actief:'l2'});
  is('review 8-12-2026: een hersteld project ("Verder waar je gebleven was", of een bestand) begint met de keuze op de actieve lijn alleen - de id\'s van het bestand vielen samen met wat ervoor gekozen was, en de editor bewerkte stilletjes een groep',
    [[...m.SELECTIE], m.P.actief, m.P.lijnen.map(l => l.id)], [['l2'], 'l2', ['l1', 'l2']]);
  is('lijnenLeeg: alleen een werktekening is nog geen lijn (de Excel-import vraagt dan niet), een lijn met lengte of een ruimtenaam wel',
    [(m.herstelProject({werktekening:{naam:'w.pdf', vak:{x0:0, y0:0, x1:1, y1:1}, lijnen:[{x1:0, y1:0, x2:1, y2:0, len:1, labels:[], symbolen:[]}]}}), m.lijnenLeeg()),
     (m.herstelProject({lijnen:[{id:'l1', ruimte:'r1', lengte:'20'}], ruimtes:[{id:'r1', naam:''}]}), m.lijnenLeeg()),
     (m.herstelProject({lijnen:[{id:'l1', ruimte:'r1', lengte:''}], ruimtes:[{id:'r1', naam:'Hal'}]}), m.lijnenLeeg())],
    [true, false, false]);
}

/* ======================= armaturenboek: totaal projectboek ======================= */
{
  /* Het lichtplan komt direct na de introductie, achter het hoofdstukblad
     "Lichtberekening"; daarna pas het hoofdstuk Armaturen, de presenters en de
     achterpagina's. boekDelen() in armaturenboek.html bepaalt die volgorde. */
  /* lichtplanDelen() staat in lichtplan.js, gedeeld met de railtool */
  const lpDelen = snijUit(readFileSync(join(root, 'lichtplan.js'), 'utf8'), 'lichtplanDelen');
  const m = await laadUit('armaturenboek.html', ['boekDelen'], lpDelen);
  const r = await laadUit('index.html', ['railBoekDelen'], lpDelen);
  console.log('totaal projectboek');
  const kort = d => d.bron === 'eigen' ? 'eigen ' + d.van + '-' + d.tot : d.bron;
  /* voorblad (0) + introductie (1) = 2; dan hoofdstukblad Armaturen en armaturenlijst = 4 */
  is('met lichtplan: na de introductie', m.boekDelen(2, 4, true).map(kort),
    ['eigen 0-2', 'lichtberekening', 'lichtplan', 'eigen 2-4', 'presenters', 'achterpaginas']);
  is('zonder lichtplan: het gewone boek', m.boekDelen(2, 4, false).map(kort),
    ['eigen 0-4', 'presenters', 'achterpaginas']);
  is('introductie over twee pagina\'s', m.boekDelen(3, 5, true).map(kort)[0], 'eigen 0-3');
  is('niets na de introductie: geen leeg stuk', m.boekDelen(2, 2, true).map(kort),
    ['eigen 0-2', 'lichtberekening', 'lichtplan', 'presenters', 'achterpaginas']);
  /* De lichtlijn (december 2026): dezelfde regel, met het familieblad van de PRX-Line
     tussen de eigen pagina's en de presenters van de armaturen. Voorblad + introductie
     (2), dan bestelgegevens, onderdelen per ruimte, installatieoverzicht, hoofdstuk
     Armaturen en armaturenlijst (6). */
  const ll = await laadUit('lichtlijn.html', ['lichtlijnBoekDelen'], lpDelen);
  is('lichtlijn met lichtplan: na de introductie, het familieblad voor de presenters', ll.lichtlijnBoekDelen(2, 6, true).map(kort),
    ['eigen 0-2', 'lichtberekening', 'lichtplan', 'eigen 2-6', 'lichtlijn', 'presenters', 'achterpaginas']);
  is('lichtlijn zonder lichtplan', ll.lichtlijnBoekDelen(2, 6, false).map(kort), ['eigen 0-6', 'lichtlijn', 'presenters', 'achterpaginas']);
  /* De railtool: dezelfde regel. Met contactpersonen voorblad + introductie (2), anders
     alleen het voorblad (1); daarna Bestelgegevens, Installatieoverzicht enz. */
  is('railtool met introductie', r.railBoekDelen(2, 6, true).map(kort),
    ['eigen 0-2', 'lichtberekening', 'lichtplan', 'eigen 2-6', 'rail', 'presenters', 'achterpaginas']);
  is('railtool zonder introductie: na het voorblad', r.railBoekDelen(1, 5, true).map(kort).slice(0, 4),
    ['eigen 0-1', 'lichtberekening', 'lichtplan', 'eigen 1-5']);
  is('railtool zonder lichtplan: zoals voorheen', r.railBoekDelen(1, 5, false).map(kort),
    ['eigen 0-5', 'rail', 'presenters', 'achterpaginas']);

  /* Sinds oktober 2026 kunnen er meer lichtplannen in: st.lichtplan is een lijst. Een
     project van daarvoor heeft er één, als {naam, paginas}; dat moet als lijst van één
     terugkomen, en geen lichtplan blijft leeg. */
  const lp = await laadUit('lichtplan.js', ['lichtplanLijst']);
  const a = {naam:'BG.pdf', paginas:4}, b = {naam:'1e verdieping.pdf', paginas:6};
  is('oud project: één lichtplan wordt een lijst van één', lp.lichtplanLijst(a), [a]);
  is('nieuw project: de lijst zoals hij is', lp.lichtplanLijst([a, b]), [a, b]);
  is('geen lichtplan: een lege lijst', [lp.lichtplanLijst(null), lp.lichtplanLijst(undefined), lp.lichtplanLijst([])], [[], [], []]);
  is('een kapotte regel valt weg', lp.lichtplanLijst([a, null, {paginas:2}]), [a]);
}

/* ============== het projectenboek onder de 10 MB: pdf-verkleinen.js ============== */
{
  /* Boven de grens maakt PdfVerkleinen de foto's lichter. Een vlakke afbeelding staat
     in een PDF vaak met PNG-voorspellers opgeslagen; die moeten precies terug, anders
     wordt de foto rommel. En een /Decode die iets doet (kleuren omkeren) mag niet door
     de JPEG-omzetting heen, een neutrale ([0 1] per kleur, van Ghostscript) wel. */
  console.log('pdf verkleinen');
  const v = await laadUit('pdf-verkleinen.js', ['pngOntvoorspel', 'decodeNeutraal', 'verkleinInStappen']);
  /* een kleine RGB-afbeelding van 4x3, elke rij met een andere voorspeller gecodeerd */
  const kol = 4, kl = 3, rij = kol * kl;
  const pix = Uint8Array.from({length: rij * 5}, (_, i) => (i * 37 + (i >> 3) * 11) & 255);
  const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return (pa <= pb && pa <= pc) ? a : pb <= pc ? b : c; };
  const gecodeerd = [];
  for(let r = 0; r < 5; r++){
    gecodeerd.push(r);   /* rij r met voorspeller r: geen, links, boven, gemiddelde, Paeth */
    for(let x = 0; x < rij; x++){
      const o = pix[r * rij + x], a = x >= kl ? pix[r * rij + x - kl] : 0, b = r ? pix[(r - 1) * rij + x] : 0,
            c = r && x >= kl ? pix[(r - 1) * rij + x - kl] : 0;
      const voorspeld = [0, a, b, (a + b) >> 1, paeth(a, b, c)][r];
      gecodeerd.push((o - voorspeld) & 255);
    }
  }
  is('PNG-voorspellers (alle vijf) gaan precies terug', Array.from(v.pngOntvoorspel(Uint8Array.from(gecodeerd), kol, kl)), Array.from(pix));
  is('een neutrale /Decode mag, een die iets doet niet',
    [v.decodeNeutraal(null, 3), v.decodeNeutraal([0, 1, 0, 1, 0, 1], 3), v.decodeNeutraal([0, 1], 1),
     v.decodeNeutraal([1, 0], 1), v.decodeNeutraal([0, 255], 1), v.decodeNeutraal([0, 1], 3), v.decodeNeutraal([NaN], 1)],
    [true, true, true, false, false, false, false]);
  /* Welke stap wint (verkleinInStappen), met nep-stappen die alleen een grootte hebben:
     [de grootte die eruit komt, de stappen die gezet zijn]. Het boek (altijd = false) blijft
     onder de grens onaangeroerd; een lichtplan bij het inladen (altijd = true) krijgt de
     eerste stap altijd en de volgende alleen zolang het boven de grens zit. */
  const proef = async (grootte, doel, uitkomsten, altijd) => {
    const gezet = [];
    const r = await v.verkleinInStappen({length: grootte}, doel, uitkomsten.length,
      async i => { gezet.push(i); return uitkomsten[i] == null ? null : {length: uitkomsten[i]}; }, altijd);
    return [r.length, gezet];
  };
  is('het boek onder de grens: niets gedaan', await proef(8, 10, [6, 5, 4, 3], false), [8, []]);
  is('het boek erboven: de eerste stap die eronder komt wint', await proef(14, 10, [12, 9, 7, 5], false), [9, [0, 1]]);
  is('het boek: haalt geen stap het, dan de kleinste', await proef(30, 10, [25, null, 20, 22], false), [20, [0, 1, 2, 3]]);
  is('een lichtplan onder de grens: alleen de eerste stap', await proef(4, 5, [3, 2, 1, 1], true), [3, [0]]);
  is('een lichtplan waar de eerste stap niets doet, blijft zoals het is', await proef(4, 5, [null, 2, 1, 1], true), [4, [0]]);
  is('een lichtplan erboven: verder tot het eronder zit', await proef(12, 5, [8, 6, 4, 3], true), [4, [0, 1, 2]]);
}

/* ============== de naam uit de catalogus bij een ingetypte artikelcode ============== */
{
  /* Typ je in het armaturenboek of de railtool alleen de artikelcode, dan komt de
     volledige naam uit de catalogus (catalogus-data.js, gebouwd uit catalogus.csv). Een
     artikelcode telt één-op-één of niet: een code die er bijna op lijkt is een ander
     artikel. En een zelf getypte naam wordt nooit overschreven. */
  console.log('naam uit de catalogus');
  const venster = {};
  new Function('window', readFileSync(join(root, 'catalogus-data.js'), 'utf8'))(venster);
  const CAT = venster.CATALOGUS;
  /* uit catalogus.csv en de lijsten van de binnendienst - spots, wandarmaturen, de
     Valento, noodverlichting met de Skyline, en losse aanvullingen - die alleen voor het
     opzoeken zijn (zie tools/maak-catalogus-data.mjs) */
  const bronCodes = ['catalogus.csv', 'spots.csv', 'wandarmaturen.csv', 'opbouwarmaturen.csv', 'noodverlichting-skyline.csv', 'aanvullingen.csv'].flatMap(f => readFileSync(join(root, 'vergelijker/data/bron/' + f), 'utf8')
    .split(/\r?\n/).slice(1).filter(Boolean).map(r => r.split(',')[0].trim().toUpperCase()));
  is('elke artikelcode uit de bronnen staat erin, en niets anders', Object.keys(CAT).sort(), [...new Set(bronCodes)].sort());
  is('codes: ondergrens 6167 (5283, 499 spots, 80 wandarmaturen, 35 Valento, 248 noodverlichting en Skyline, 22 aanvullingen)', Object.keys(CAT).length >= 6167, true);
  const r0 = c => Object.prototype.hasOwnProperty.call(CAT, c) ? CAT[c] : null;
  /* De spots die in een echte projectlijst niets vonden (oktober 2026), en de uitgefaseerde
     die op verzoek van de binnendienst niet zijn meegenomen */
  is('de spotlijst: Ario 1-fase railspot en Zena gevonden',
    ['2036284', '4608105', '4608112'].map(c => r0(c)),
    ['Pragmalux 1-fase Railspot Ario zwart RAL9004 - Incl. GU10 Fitting',
     'Pragmalux Inbouwspot Zena Vierkant Kantelbaar wit RAL9003 - Incl. GU10 Fitting',
     'Pragmalux Inbouwspot Zena Vierkant Kantelbaar Zwart RAL9004 - Incl. GU10 Fitting']);
  is('de Valento uit die projectlijst gevonden', ['2026995', '2027152'].map(c => r0(c)),
    ['Pragmalux opbouwarmatuur Valento rond single kantelbaar Ø65 bronze RAL7048 - incl. GU10 Fitting',
     'Pragmalux opbouwarmatuur Valento rechthoek dubbel kantelbaar Ø65 zwart RAL9004 - incl. GU10 Fitting']);
  is('de wandarmaturenlijst: Waldo (ook uit die projectlijst), Pareto en Qube gevonden',
    ['2026650', '2026490', '2000513'].map(c => r0(c)),
    ['Pragmalux wandarmatuur Waldo Rechthoek up/down zwart RAL9004 - incl. GU10 Fitting',
     'Pragmalux wandarmatuur Pareto 54 Rond up/down Ø54x254mm bronze RAL7048 - incl. GU10 fitting',
     'Pragmalux LED wandarmatuur IP65 Qube Up/Down wit 6W 2x160lm 2700K CRI>80 instelbare lichtbundel - fase dimbaar']);
  /* Staat een code in meer bronnen met een andere omschrijving, dan wint catalogus.csv.
     Bij het toevoegen gold dat voor één code: de lijst zegt 6,5-14W. */
  is('in meer bronnen: de catalogus wint', r0('2032491-WS'),
    'Pragmalux LED Plafonnière / Wandarmatuur Soladisc IP65 IK10 Ø370 7-14W 700-1600lm 3000-3500-4000K 3-CCT + draadloos sensor');
  is('uitgefaseerd niet meegenomen', ['9011482', '4309324', '70811800', '72139100'].map(c => r0(c)), [null, null, null, null]);
  /* Eind oktober 2026, de gebruiker: "1065281-120D Storm G3 laad de volledige naam niet". Het
     armatuur stond in geen van de lijsten (alleen de kap en de sensoren van de Storm G3).
     Daarna gaf de binnendienst de hele Storm G3-reeks met de accessoires; wat nog ontbrak (15
     codes) staat in aanvullingen.csv. De 90D heeft het kale nummer, 60D en 120D een uitgang;
     een bundel die er niet is, vindt niets. De veiligheidskabel heeft een komma in de
     omschrijving en staat daarom tussen aanhalingstekens. */
  is('de Storm G3-reeks: elke bundel zijn eigen artikel, een die er niet is niets',
    [r0('1065281-120D'), r0('1065281'), r0('1089102-60D'), r0('1065281-90D'), r0('1089102-30D')],
    ['Pragmalux LED Highbay Storm G3 100-200W 3000K-5000K 3CCT 17000-34000lm 120D 0-10V Dimbaar Zwart (250-400W)',
     'Pragmalux LED Highbay Storm G3 100-200W 3000K-5000K 3CCT 17000-34000lm 90D 0-10V Dimbaar Zwart (250-400W)',
     'Pragmalux LED Highbay Storm G3 100-200W 3000K-5000K 3CCT 17000-34000lm 60D Zwart DALI2 (250-400W)', null, null]);
  is('een komma in de omschrijving', r0('1065397'), 'Pragmalux LED Highbay Storm G3 veiligheidskabel 0,5 meter');
  const r = await laadUit('armatuur-rij.js', ['catalogusNaam', 'armNaamUitCode', 'boekBestandsnaam']);
  /* De naam van het projectenboek (oktober 2026): AB met alleen armaturen, PB met een
     lichtplan erin - en in de railtool altijd PB. Verder dezelfde vorm als het armaturenboek
     al had: nummer zonder "P.", de installateur, de projectnaam. De installateur voluit:
     eerst alleen het eerste woord, en dan stond er "Klein" in plaats van "Klein Poelhuis"
     (eind oktober 2026, de gebruiker). */
  const project = {proj:'Nieuwbouw Sportcomplex Schagen', projNr:'P.11673LS', installateur:'Lemmens Elektro B.V.'};
  is('alleen armaturen: AB, met een lichtplan of uit de railtool: PB',
    [r.boekBestandsnaam(project, false), r.boekBestandsnaam(project, true)],
    ['AB11673LS - Lemmens Elektro B.V. - Nieuwbouw Sportcomplex Schagen.pdf', 'PB11673LS - Lemmens Elektro B.V. - Nieuwbouw Sportcomplex Schagen.pdf']);
  is('de installateur voluit, met dubbele spaties enkel en zonder tekens die een bestandsnaam niet mag hebben',
    [r.boekBestandsnaam({projNr:'P.12001', installateur:'Klein Poelhuis', proj:'Kantoor Hengelo'}, true),
     r.boekBestandsnaam({installateur:'  Van der  Velden: Elektro/Techniek  '}, false)],
    ['PB12001 - Klein Poelhuis - Kantoor Hengelo.pdf', 'AB - Van der Velden Elektro Techniek.pdf']);
  is('zonder gegevens een gewone naam, zonder nummer gewoon AB of PB vooraan',
    [r.boekBestandsnaam({}, false), r.boekBestandsnaam({proj:''}, true), r.boekBestandsnaam({proj:'Hal 2/3: oost'}, true)],
    ['armaturenboek.pdf', 'projectboek.pdf', 'PB - Hal 2 3 oost.pdf']);
  const dura = 'Pragmalux LED Plafonnière / Wandarmatuur Dura-M Wit Ø340 IP64 IK10 max.18W 1725-2075lm 2200K-2700K 2-CCT + Casambi driver';
  is('een code uit de catalogus geeft de omschrijving (dubbele spaties enkel)',
    [r.catalogusNaam('1084459-CA', CAT), r.catalogusNaam(' 1084459-ca ', CAT), r.catalogusNaam('1047515', CAT).startsWith('Pragmalux LED Inbouw')],
    [dura, dura, true]);
  /* De Sparta Pro 1043890 bestaat alleen als -PH en -PH-DA: het kale nummer en een andere
     uitgang zijn een ander artikel (of geen). Hier stond eerst de Dura 1084459, tot de hele
     Dura-lijst erbij kwam. */
  is('geen bijna-treffer: het basisartikel of een andere uitgang is iets anders',
    [r.catalogusNaam('1043890', CAT), r.catalogusNaam('1043890-DA', CAT), r.catalogusNaam('1084459-C', CAT), r.catalogusNaam('', CAT)],
    [null, null, null, null]);
  /* Oktober 2026: de volledige Dura-lijst (208 artikelen, 192 nieuw) staat in de catalogus,
     met het voorbeeld waarmee om deze functie gevraagd werd. */
  is('1084459-SN geeft de naam uit het voorbeeld van de vraag', r.catalogusNaam('1084459-SN', CAT),
    'Pragmalux LED Plafonnière / Wandarmatuur Dura-M Wit Ø340 IP64 IK10 8-18W 750-2075lm 2200K-2700K 2-CCT + bewegingssensor + noodmodule 1uur autotest');
  /* Oktober 2026: de noodverlichting (Dot, Dot Plus, DotXL, Dot IP65, Juno, Maximus, Norma,
     Picto, UNI, batterijen, convertors en vier DLC-noodarmaturen) en de hele Skyline-reeks:
     250 regels uit de lijst van de binnendienst, waarvan 248 nieuw. Een DLC-code mag spaties
     hebben ("DLC Track Noodarmatuur Wit"); een spatie achter de code in de lijst telt niet. */
  is('noodverlichting en Skyline: de code geeft de naam uit de lijst',
    [r.catalogusNaam('1005195', CAT), r.catalogusNaam('1005195-ST3', CAT), r.catalogusNaam('dlc track noodarmatuur wit', CAT),
     r.catalogusNaam('DLC-VTVA-MH4', CAT), r.catalogusNaam('1027838-TO-PH-SR-NA', CAT), r.catalogusNaam('1036557', CAT)],
    ['Pragmalux DOTXL opbouw noodarmatuur, niet-continu, 3 Watt 230-270lumen, LifePO4 1h, open ruimte en gang lens, ø155x46mm, wit, zelf test',
     'Pragmalux DOTXL opbouw noodarmatuur, niet-continu, 3 Watt 230-270lumen, LifePO4 1h, open ruimte en gang lens, ø155x46mm, wit, zelf test – (SP) 3P-aansluitsnoer',
     'DLC track noodarmatuur, (niet-)continu, 3,4 Watt 210lumen, 1h, open ruimte en gang lens, 142x142x39mm, wit, zelf test',
     'DLC track noodarmatuur, (niet-)continu, 3,4 Watt 210lumen, 1h, open ruimte en gang lens, 142x142x39mm, zwart, zelf test',
     'Pragmalux Skyline 1,5m 44W 6400lm 2CCT 3000-4000K opaal wit RAL9016 +Philips SR driver + track adaptor+noodmodule 1uur zelftest',
     'TCI driver component MP 70/1400 SVM SLIM- Skyline']);
  is('Skyline-artikelen in de catalogus: ondergrens 197', Object.values(CAT).filter(o => /\bSkyline\b/.test(o)).length >= 197, true);
  is('Dura-artikelen in de catalogus: ondergrens 208', Object.values(CAT).filter(o => /\bDura-[SM]\b/.test(o)).length >= 208, true);
  const K = {'A1':'Armatuur een', 'B2':'Armatuur twee'};
  is('lege naam: invullen', r.armNaamUitCode({name:''}, 'a1', K), {soort:'gevuld', naam:'Armatuur een'});
  is('eigen naam: blijft staan', r.armNaamUitCode({name:'Punto 15W wit'}, 'A1', K), {soort:'eigen naam'});
  is('automatische naam, andere bekende code: de nieuwe naam',
    r.armNaamUitCode({name:'Armatuur een', naamUitCatalogus:'Armatuur een'}, 'B2', K), {soort:'gevuld', naam:'Armatuur twee'});
  is('automatische naam, onbekende code: de oude naam weg',
    r.armNaamUitCode({name:'Armatuur een', naamUitCatalogus:'Armatuur een'}, 'X9', K), {soort:'gewist', naam:''});
  is('aangepaste automatische naam telt als eigen naam',
    r.armNaamUitCode({name:'Armatuur een, wit', naamUitCatalogus:'Armatuur een'}, 'B2', K), {soort:'eigen naam'});
  is('onbekende code zonder naam, special en leeg',
    [r.armNaamUitCode({name:''}, 'X9', K).soort, r.armNaamUitCode({name:''}, 'Special', K).soort, r.armNaamUitCode({name:''}, '  ', K).soort],
    ['onbekend', 'leeg', 'leeg']);
}

/* ===================== tabelcellen: een te lang woord ===================== */
{
  /* Een woord breder dan zijn kolom liep de volgende kolom in (de armaturenlijst:
     "Trappenhuizen/gangen(opbouw)" dwars door het artikelnummer). breekWoord() in
     pdf-huisstijl.js breekt het af; hier met een tekenaantal als breedtemaat, zodat
     de uitkomst niet van het lettertype afhangt. */
  const m = await laadUit('pdf-huisstijl.js', ['breekWoord']);
  console.log('tabelcellen');
  const tot = n => t => t.length <= n;
  is('past het, dan heel', m.breekWoord('Horeca', tot(14)), ['Horeca']);
  is('na een schuine streep', m.breekWoord('Trappenhuizen/gangen(opbouw)', tot(14)), ['Trappenhuizen/', 'gangen(opbouw)']);
  is('vóór een haakje, niet midden in het woord', m.breekWoord('gangen(opbouw)', tot(13)), ['gangen', '(opbouw)']);
  is('na een streepje', m.breekWoord('ZSF1092386-tc-da', tot(12)), ['ZSF1092386-', 'tc-da']);
  is('geen breekplek: midden in het woord', m.breekWoord('ABCDEFGHIJKLMNOPQRST', tot(8)), ['ABCDEFGH', 'IJKLMNOP', 'QRST']);
  is('geen snipper vooraan', m.breekWoord('A/BCDEFGHIJKLMNOP', tot(8))[0].length > 2, true);
  const proef = ['Trappenhuizen/gangen(opbouw)', 'ZSF1092386-tc-da-extra-lang', 'kantoor_verdieping_2(noord)', 'x'.repeat(40), 'a-b-c-d-e-f-g-h-i-j'];
  const fout = [];
  for(const w of proef) for(const n of [4, 7, 10, 15]){
    const stukken = m.breekWoord(w, tot(n));
    if(stukken.join('') !== w) fout.push(w + '/' + n + ': tekens kwijt');
    if(stukken.some(st => st.length > n)) fout.push(w + '/' + n + ': stuk te breed');
  }
  is('niets kwijt en elk stuk past', fout, []);
}

/* ================== voorblad: de projectnaam binnen de balk ================== */
{
  /* Oktober 2026, de gebruiker: "de titel moet ten alle tijden in het blauw vak staan in
     titelblad, dus eerst afbreken en als hij dan nog niet red dan lettertype kleiner
     maken". titelOpmaak() uit pdf-huisstijl.js met een breedtemaat zonder lettertype:
     elk teken 0,6 keer de korpsgrootte, op 20 pt dus 21 tekens per regel van 260 pt.
     wrapBreedte() is de oude regel, met dezelfde maat. */
  const breedte = (t, maat) => String(t).length * maat * 0.6;
  const m = await laadUit('pdf-huisstijl.js', ['TITEL', 'titelOpmaak', 'titelStukken', 'breekWoord', 'wrapBreedte'],
    'const meet = (t, maat) => String(t).length * maat * 0.6;');
  console.log('voorblad: projectnaam');
  const op = naam => { const o = m.titelOpmaak(naam, breedte); return [o.maat].concat(o.regels); };
  is('de naam van de gebruiker: afgebroken na de _ en blijft 20 pt', op('Bouwpartners_Kasteelpark-V3'), [20, 'Bouwpartners_', 'Kasteelpark-V3']);
  is('met spaties ervoor: het lange woord breekt in stukken, de rest op spaties',
    op('Nieuwbouw Bouwpartners_Kasteelpark-V3 fase 2'), [20, 'Nieuwbouw', 'Bouwpartners_', 'Kasteelpark-V3 fase 2']);
  is('vóór een haakje', op('Kantoorgebouw(renovatie)'), [20, 'Kantoorgebouw', '(renovatie)']);
  is('geen breekplek in het woord: kleiner, niet midden in het woord', op('Bouwpartnerskasteelparkversie3'), [14, 'Bouwpartnerskasteelparkversie3']);
  is('vier regels op 20 pt passen niet: een halve punt kleiner is genoeg',
    op('Renovatie kantoorpand Weena 120 te Rotterdam aan de Nieuwe Maas'), [19.5, 'Renovatie kantoorpand', 'Weena 120 te Rotterdam', 'aan de Nieuwe Maas']);
  is('een lange naam: 15 pt, op vier regels, niets valt weg',
    op('Nieuwbouw 48 appartementen Parkzicht fase 2 blok A en B met ondergrondse parkeergarage en bergingen'),
    [15, 'Nieuwbouw 48 appartementen', 'Parkzicht fase 2 blok A en B', 'met ondergrondse', 'parkeergarage en bergingen']);
  is('ook op 12 pt geen breekplek: dan pas midden in het woord', op('x'.repeat(80)), [12, 'x'.repeat(36), 'x'.repeat(36), 'x'.repeat(8)]);
  is('op 20 pt de regels op 128, 164 en 200', (o => [o.boven, o.stap])(m.titelOpmaak('Renovatie kantoorpand', breedte)), [128, 36]);
  /* wat op 20 pt al paste: dezelfde regels als de oude regel */
  const pasten = ['Renovatie kantoorpand Weena 120 te Rotterdam', 'Projectnaam', 'Gemeentehuis Utrecht', 'A', 'Kantoor 1-12 en de gangen van blok B'];
  is('wat al paste, precies zoals het was', pasten.map(n => op(n).slice(1)), pasten.map(n => m.wrapBreedte(n, 260, 20, {}).slice(0, 3)));
  /* En altijd binnen de balk, zonder dat er iets wegvalt: honderden namen, van kort tot heel
     lang. De balk zelf, zoals omslag() hem tekent: y 99 tot 226, rechts de schuine kant van
     x 378 bovenaan naar 34 pt per 70 pt hoogte naar binnen; een regel loopt van y tot y + maat. */
  const rechts = y => 378 - (y - 99) * 34 / 70;
  const fout = [];
  const woorden = ['Renovatie', 'kantoorpand', 'Bouwpartners_Kasteelpark-V3', 'P24-0815_Gemeente_Utrecht_Stadskantoor', 'te', 'Rotterdam', '(fase', '2)',
    'Bouwpartnerskasteelparkversie3', 'verlichtingsplan/def', 'a', 'blok-A/B'];
  for(let n = 1; n <= 300; n++){
    const naam = Array.from({length: 1 + n % 23}, (_, i) => woorden[(n * 7 + i * 5) % woorden.length]).join(' ');
    const o = m.titelOpmaak(naam, breedte);
    o.regels.forEach((r, i) => { const y = o.boven + i * o.stap;
      if(y < 99 || y + o.maat > 226) fout.push(naam + ': regel ' + (i + 1) + ' boven of onder de balk uit');
      if(45 + breedte(r, o.maat) > rechts(y + o.maat)) fout.push(naam + ': regel ' + (i + 1) + ' de schuine kant uit'); });
    if(o.regels.join('').replace(/\s/g, '') !== naam.replace(/\s/g, '')) fout.push(naam + ': tekst kwijt');
  }
  is('300 namen: altijd binnen de balk en niets kwijt', fout, []);
}

/* ========================== DLC: de zes fotovakken ========================== */
{
  const m = await laadUit('dlc.html', ['BEELDVAKKEN', 'HOOFDVAKKEN', 'beeldenNaarVakken', 'beeldOp', 'schrijfBeeld', 'plaatsBeeld',
                                      'wisselBeelden', 'FOTO', 'hoofdfotoPlek', 'hoofdfoto2Plek', 'onderzoneBoven', 'onderzone',
                                      'UITSNEDE_ZOOM', 'uitsnedeNorm', 'uitsnedeAutomatisch', 'uitsnedeVan',
                                      'zetUitsnede', 'PAAR', 'uitsneden', 'uitsnedeMaat', 'M', 'M_PRAGMALUX', 'SCHEMA', 'leegBlad',
                                      'UITSNEDE_ZOOM_MIN', 'UITSNEDE_VORM', 'rasterVormen', 'VORM_NAMEN', 'vormTekst']);
  console.log('DLC: fotovakken');
  const vakken = S => m.BEELDVAKKEN.map(v => S[v.id] || '-').join('');
  is('de legenda van de schets, met de tweede hoofdfoto erachter', m.BEELDVAKKEN.map(v => v.nr + ' ' + v.label),
    ['1 Hoofdfoto', '2 Afmetingen', '3 Toepassing', '4 Detail 1', '5 Detail 2', '6 Hoofdfoto 2']);
  is('een leeg blad heeft elk vak, leeg', m.BEELDVAKKEN.map(v => m.leegBlad()[v.id]), ['', '', '', '', '', '']);

  /* Een special van voor de vijf vakken: hoofdfoto plus een rij beelden onderaan. De
     rij gaat in de volgorde van de legenda in de lege vakken; de hoofdfoto blijft, en
     de tweede hoofdfoto (6) wordt nooit uit die rij gevuld. */
  const oud = m.beeldenNaarVakken({hoofdfoto: '1', beelden: ['A', 'B', 'C', 'D', 'E', 'F']});
  is('oude rij in vak 2 t/m 5, nooit in 6', vakken(oud), '1ABCD-');
  is('wat niet past blijft over, niets kwijt', oud.beelden, ['E', 'F']);
  is('ook een vijfde beeld gaat niet in 6', m.beeldenNaarVakken({hoofdfoto: '1', beelden: ['A', 'B', 'C', 'D', 'E']}).beelden, ['E']);
  is('zonder hoofdfoto blijft vak 1 leeg', vakken(m.beeldenNaarVakken({beelden: ['A']})), '-A----');
  is('een gevuld vak wordt overgeslagen',
    vakken(m.beeldenNaarVakken({afmetingen: 'x', beelden: ['A', 'B']})), '-xAB--');
  is('een nieuwe special blijft zoals hij is',
    vakken(m.beeldenNaarVakken({hoofdfoto: '1', detail2: '5', hoofdfoto2: '6', beelden: []})), '1---56');

  /* slepen: twee vakken wisselen, een niet-geplaatst beeld valt uit de rij */
  const S = {hoofdfoto: '1', afmetingen: 'A', toepassing: 'B', detail1: '', detail2: 'D', beelden: ['E', 'F']};
  is('vak naar vak wisselt', vakken(m.wisselBeelden(S, 'afmetingen', 'toepassing')), '1BA-D-');
  is('rest naar leeg vak', [vakken(m.wisselBeelden(S, 'rest1', 'detail1')), S.beelden], ['1BAFD-', ['E']]);
  is('rest naar vol vak wisselt terug', [vakken(m.wisselBeelden(S, 'rest0', 'hoofdfoto')), S.beelden], ['EBAFD-', ['1']]);
  is('op zichzelf: niets', vakken(m.wisselBeelden(S, 'detail2', 'detail2')), 'EBAFD-');
  is('onbekend vak raakt niets', [vakken(m.wisselBeelden(S, 'hoofdfoto', 'onder')), S.beelden], ['EBAFD-', ['1']]);
  is('hoofdfoto en tweede hoofdfoto wisselen als elk ander vak', vakken(m.wisselBeelden(S, 'hoofdfoto', 'hoofdfoto2')), '-BAFDE');

  /* Het raster (FOTO): gemeten op het blad - BESTELGEGEVENS begint op 141 pt, de
     rechterrand van het DLC-logo ligt op 560,25, de tabel loopt van 35,4 tot 288,4. */
  const F = m.FOTO, r1 = x => Math.round(x * 10) / 10, A4B = 595.28, onder = 786.9;
  console.log('DLC: fotoraster');
  is('kolomgat = linkermarge', r1(F.rechts - (F.links + F.linksB)), r1(F.links));
  is('rechtermarge = linkermarge (en de logorand)', r1(A4B - (F.rechts + F.rechtsB)), r1(F.links));
  const rand = p => [r1(p.x), r1(p.x + p.b)];
  const volle = [r1(F.rechts), r1(F.rechts + F.rechtsB)], tabel = [r1(F.links), r1(F.links + F.linksB)];

  /* bovenzone: foto 1 naast de specificaties */
  const h43 = m.hoofdfotoPlek(4/3);
  is('foto 1 begint op BESTELGEGEVENS en vult de kolom', [h43.y, rand(h43)], [141, volle]);
  const staand = m.hoofdfotoPlek(2/3);
  is('staande 2:3 wordt smaller, gecentreerd, niet gesneden',
    [r1(staand.h), staand.snijden, r1(staand.x - F.rechts) === r1(F.rechts + F.rechtsB - staand.x - staand.b)],
    [F.hoofdMaxH, false, true]);
  const bijna = m.hoofdfotoPlek(3/4);
  is('staande 3:4 houdt de kolombreedte, wat achtergrond eraf', [rand(bijna), bijna.snijden], [volle, true]);

  /* foto 6, de tweede hoofdfoto (december 2026): een goot onder foto 1, verder als foto 1 */
  const hOnder = h43.y + h43.h;
  const h6 = m.hoofdfoto2Plek(4/3, false, h43);
  is('foto 6 begint een goot onder foto 1 en vult de kolom', [r1(h6.y), rand(h6)], [r1(hOnder + F.goot), volle]);
  is('foto 6 zonder foto 1: op de plek van foto 1', m.hoofdfoto2Plek(4/3, false, null), h43);
  is('geen foto 6 zonder beeld', m.hoofdfoto2Plek(0, false, h43), null);
  const zelfde = (a, b) => JSON.stringify({...a, y: 0}) === JSON.stringify({...b, y: 0});
  is('staand, net te hoog en heel: precies als foto 1', [2/3, 3/4, 16/9].map(v => zelfde(m.hoofdfoto2Plek(v, false, h43), m.hoofdfotoPlek(v)))
    .concat([zelfde(m.hoofdfoto2Plek(3/4, true, h43), m.hoofdfotoPlek(3/4, true))]), [true, true, true, true]);
  is('foto 6 volgt een smallere foto 1 niet: eigen breedte, zelfde kolom', rand(m.hoofdfoto2Plek(4/3, false, staand)), volle);
  /* Op hun grootst (twee keer hoofdMaxH) blijven 1 en 6 samen boven de voet van beide
     bladen: foto 6 hoeft dus nooit te krimpen en hoofdfoto2Plek() doet dat ook niet. */
  const laagste = F.boven + 2 * F.hoofdMaxH + F.goot;
  is('1 en 6 op hun hoogst blijven boven de voet (DLC en Pragmalux)',
    [laagste <= m.M.voetY - 20, laagste <= m.M_PRAGMALUX.voetY - 20], [true, true]);

  /* onderzone: altijd onder de specificaties en onder de bovenzone (foto 1, of 6) */
  is('korte tabel: een goot onder foto 1', r1(m.onderzoneBoven(250, h43)), r1(hOnder + F.goot));
  is('met foto 6: een goot onder foto 6', r1(m.onderzoneBoven(250, h6)), r1(h6.y + h6.h + F.goot));
  is('lange tabel: 24 pt onder de tabel', r1(m.onderzoneBoven(500, h43)), 524);
  is('zonder foto 1 (of op een volgende pagina): onder de tabel', m.onderzoneBoven(200, null), 224);

  const alle = {toepassing: 3/2, detail1: 1, detail2: 4/3, afmetingen: 2};
  const z = m.onderzone(alle, 330, onder, false).plek;
  is('3, 4 en 5 beginnen op één lijn', [z.toepassing.y, z.detail1.y, z.detail2.y], [330, 330, 330]);
  is('3 onder de tabel, 4|5 en 2 onder foto 1',
    [rand(z.toepassing), [rand(z.detail1)[0], rand(z.detail2)[1]], rand(z.afmetingen)], [tabel, volle, volle]);
  is('overal dezelfde goot',
    [z.afmetingen.y - (z.detail1.y + z.detail1.h), z.detail2.x - (z.detail1.x + z.detail1.b)].map(r1), [F.goot, F.goot]);
  is('4 en 5 een tweeling', [z.detail1.b, z.detail1.h], [z.detail2.b, z.detail2.h]);
  is('tweeling volgt de gemiddelde vorm', r1(z.detail1.h / z.detail1.b), r1(1 / Math.sqrt(4/3)));
  is('3 sluit onderaan af met 2', r1(z.toepassing.y + z.toepassing.h), r1(z.afmetingen.y + z.afmetingen.h));
  const lang = m.onderzone({detail1: 1/3, detail2: 1/3}, 330, onder, false).plek.detail1;
  is('tweeling hoogstens 4:5 staand', Math.round(lang.h / lang.b * 100) / 100, F.tweeling[1]);
  is('staande toepassing hoogstens vierkant', r1(m.onderzone({toepassing: 2/3}, 330, onder, false).plek.toepassing.h), F.toepMaxH);
  is('ook niet hoger om uit te lijnen',
    m.onderzone({toepassing: 2/3, detail1: 3/4, afmetingen: 1}, 330, onder, false).plek.toepassing.h <= F.toepMaxH, true);
  is('past niet: de hele zone naar een nieuwe pagina', m.onderzone(alle, 700, onder, false), null);
  const vers = m.onderzone(alle, 97.35, onder, true);
  is('op een verse pagina past hij altijd', vers && vers.onder <= onder, true);

  /* De proef over de hele breedte: elke tabellengte, elke vormcombinatie. Wat er ook
     komt: 3 en 4|5 beginnen samen, niets raakt de tabel, foto 1 of de voet, 3 staat
     onder de tabel en de rest onder foto 1. */
  const vormen = [0, 1/2, 2/3, 3/4, 1, 4/3, 3/2, 16/9, 3];
  let proeven = 0, fout = [];
  for(const hf of [0, 2/3, 1, 4/3, 16/9]) for(const tabelOnder of [150, 260, 330, 420, 520, 620, 700, 760]){
    const hoofd = m.hoofdfotoPlek(hf);
    const boven = m.onderzoneBoven(tabelOnder, hoofd);
    for(const a3 of vormen) for(const a4 of vormen) for(const a2 of vormen){
      const v = {toepassing: a3, detail1: a4, detail2: a4 && 1.2, afmetingen: a2};
      const zone = m.onderzone(v, boven, onder, false) || m.onderzone(v, 97.35, onder, true);
      const nieuw = !m.onderzone(v, boven, onder, false);
      const P = zone.plek, top = nieuw ? 97.35 : boven;
      proeven++;
      const mis = [];
      if(P.toepassing && P.detail1 && P.toepassing.y !== P.detail1.y) mis.push('3 en 4 niet op één lijn');
      Object.entries(P).forEach(([id, p]) => {
        if(p.y + p.h > onder + 0.01) mis.push(id + ' over de voet');
        if(p.y < top - 0.01) mis.push(id + ' boven de zonelijn');
        if(!nieuw && p.y < tabelOnder + F.naTabel - 0.01) mis.push(id + ' raakt de tabel');
        if(!nieuw && hoofd && p.x + p.b > F.rechts && p.y < hoofd.y + hoofd.h + F.goot - 0.01) mis.push(id + ' raakt foto 1');
      });
      if(P.toepassing && (r1(P.toepassing.x) !== tabel[0] || r1(P.toepassing.b) !== F.linksB)) mis.push('3 niet onder de tabel');
      if(mis.length && fout.length < 5) fout.push(JSON.stringify({hf, tabelOnder, a3, a4, a2}) + ': ' + mis.join(', '));
    }
  }
  is('raster houdt over ' + proeven + ' combinaties', fout, []);

  /* ---- de uitsnede per vak: de gebruiker stuurt de inhoud, de tool houdt het raster ---- */
  console.log('DLC: uitsnede');
  const AUTO = {x: .5, y: .5, zoom: 1, heel: false}, HEEL = {x: .5, y: .5, zoom: 1, heel: true};
  is('niets gekozen: wat de tool zelf doet', [m.uitsnedeNorm(), m.uitsnedeAutomatisch(m.uitsnedeNorm({}))], [AUTO, true]);
  is('altijd binnen de grenzen', [m.uitsnedeNorm({x: -1, y: 2, zoom: 9}), m.uitsnedeNorm({zoom: .1}).zoom],
    [{x: 0, y: 1, zoom: m.UITSNEDE_ZOOM, heel: false}, m.UITSNEDE_ZOOM_MIN]);
  is('uitzoomen mag tot een kwart, niet verder', [m.UITSNEDE_ZOOM_MIN, m.uitsnedeNorm({zoom: .5}).zoom], [.25, .5]);
  /* de eigen vorm van het vak (december 2026): alleen aanwezig als hij gekozen is */
  is('vorm binnen staand 2:5 en liggend 5:2', [m.uitsnedeNorm({vorm: 9}).vorm, m.uitsnedeNorm({vorm: .1}).vorm, m.uitsnedeNorm({vorm: 1.5}).vorm],
    [m.UITSNEDE_VORM[1], m.UITSNEDE_VORM[0], 1.5]);
  is('geen vorm gekozen, of rommel: geen vorm', ['vorm' in m.uitsnedeNorm({vorm: 0}), 'vorm' in m.uitsnedeNorm({vorm: '3'}), 'vorm' in m.uitsnedeNorm({vorm: -2})], [false, false, false]);
  is('hele foto houdt zijn vorm', m.uitsnedeNorm({heel: true, vorm: 1.5, zoom: 2}), {...HEEL, vorm: 1.5});
  is('een vorm alleen is al een keuze', [m.uitsnedeAutomatisch(m.uitsnedeNorm({vorm: 1})), m.uitsnedeAutomatisch(m.uitsnedeNorm({zoom: .5}))], [false, false]);
  is('de vorm in woorden', [1, 1.5, 2/3, 1.37, 1/1.37, 16/9, .4].map(m.vormTekst),
    ['vierkant', 'liggend 3:2', 'staand 2:3', 'liggend 1,4:1', 'staand 1:1,4', 'liggend 16:9', 'staand 2:5']);
  is('rommel uit een bestand telt niet', m.uitsnedeNorm({x: '0', y: null, zoom: NaN, heel: 'ja'}), AUTO);
  is('afgerond, geen rekenruis in het bestand', m.uitsnedeNorm({zoom: 1 + .1 + .1, x: 1/3}), {x: .3333, y: .5, zoom: 1.2, heel: false});
  is('hele foto: geen zoom, geen verschuiving', m.uitsnedeNorm({heel: true, x: 0, zoom: 2}), HEEL);
  {
    const T = {};
    m.zetUitsnede(T, 'toepassing', {x: 0});
    const gezet = JSON.stringify(T.uitsnede);
    m.zetUitsnede(T, 'toepassing', {x: .5});
    is('bewaard, en terug op automatisch weer weg', [gezet, T.uitsnede], ['{"toepassing":{"x":0,"y":0.5,"zoom":1,"heel":false}}', {}]);
    const K = {uitsnede: 'kapot'};
    m.zetUitsnede(K, 'detail1', {zoom: 2});
    is('een kapotte uitsnede uit een bestand wordt hersteld', [K.uitsnede.detail1.zoom, m.uitsnedeVan({uitsnede: [1]}, 'detail1')], [2, AUTO]);
  }
  /* 4 en 5 staan als paar in één rij: hele foto bij de een geldt ook voor de ander */
  {
    const P = {hoofdfoto: 'a', detail1: 'b', detail2: 'c', uitsnede: {detail1: {zoom: 2}, detail2: {heel: true}}};
    is('hele foto bij 5 geldt ook voor 4', [m.uitsneden(P).detail1, m.uitsneden(P).detail2, m.uitsneden(P).hoofdfoto], [HEEL, HEEL, AUTO]);
    const E = {detail1: 'b', detail2: '', uitsnede: {detail2: {heel: true}}};
    is('een leeg vak telt niet mee', [m.uitsneden(E).detail1, 'detail2' in m.uitsneden(E)], [AUTO, false]);
    /* een eigen vorm bij de een maakt de rij ook: de ander gaat er heel in, een eigen vorm blijft */
    const V = {detail1: 'b', detail2: 'c', uitsnede: {detail1: {vorm: 2, zoom: 1.5}}};
    is('eigen vorm bij 4: 4 houdt vorm en zoom, 5 heel', [m.uitsneden(V).detail1, m.uitsneden(V).detail2], [{x: .5, y: .5, zoom: 1.5, heel: false, vorm: 2}, HEEL]);
    const W = {detail1: 'b', detail2: 'c', uitsnede: {detail1: {heel: true}, detail2: {vorm: 1, zoom: .5}}};
    is('heel bij 4 en eigen vorm bij 5: beide blijven', [m.uitsneden(W).detail1, m.uitsneden(W).detail2], [HEEL, {x: .5, y: .5, zoom: .5, heel: false, vorm: 1}]);
  }
  /* Wat het raster krijgt: de vorm van de foto, of de gekozen vorm - en dan telt het vak als heel */
  {
    const r = m.rasterVormen({hoofdfoto: 1.5, detail1: 1, detail2: 0, toepassing: 4/3},
      {hoofdfoto: m.uitsnedeNorm({vorm: 2.5, zoom: 2}), detail1: m.uitsnedeNorm({heel: true}), toepassing: m.uitsnedeNorm({zoom: 2})});
    is('eigen vorm: het vak krijgt die vorm en telt als heel', [r.vorm.hoofdfoto, r.heel.hoofdfoto], [2.5, true]);
    is('heel zonder vorm: de vorm van de foto', [r.vorm.detail1, r.heel.detail1], [1, true]);
    is('alleen zoom: raster als vanouds', [r.vorm.toepassing, r.heel.toepassing, r.vorm.detail2], [4/3, false, 0]);
    /* en het raster met die vorm: precies de heel-regels, met de gekozen vorm */
    const breed = m.hoofdfotoPlek(2.5, true), smal = m.hoofdfotoPlek(.4, true);
    is('foto 1 liggend 5:2: de kolom breed, 94,4 hoog', [rand(breed), r1(breed.h), breed.snijden], [volle, r1(F.rechtsB / 2.5), false]);
    is('foto 1 staand 2:5: zo hoog als mag, smaller en gecentreerd', [r1(smal.h), r1(smal.b), Math.abs((smal.x - F.rechts) - (F.rechts + F.rechtsB - smal.x - smal.b)) < 1e-6], [F.hoofdMaxH, r1(F.hoofdMaxH * .4), true]);
    const vk = m.onderzone({toepassing: 1}, 330, onder, false, {toepassing: true}).plek.toepassing;
    is('toepassing vierkant: 253 bij 253 onder de tabel', [r1(vk.b), r1(vk.h), r1(vk.x)], [F.linksB, F.linksB, F.links]);
    const rij = m.onderzone({detail1: 2, detail2: 1}, 330, onder, false, {detail1: true, detail2: true}).plek;
    is('4 liggend 2:1 naast 5 vierkant: één rij, breedtes naar vorm, samen de kolom',
      [r1(rij.detail1.h) === r1(rij.detail2.h), r1(rij.detail1.b / rij.detail1.h), r1(rij.detail1.b + rij.detail2.b + F.goot)], [true, 2, r1(F.rechtsB)]);
  }

  /* Waar de foto in zijn vak komt. Wat er ook gekozen is: het vak is helemaal bedekt, punt
     x van de foto valt op punt x van het vak, en zonder keuze is het precies wat
     beeldVullend() in pdf-huisstijl.js doet (gecentreerd). */
  {
    let n = 0; const mis = [];
    const dicht = (a, b) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
    for(const [iw, ih] of [[1400, 700], [800, 1200], [1200, 1200], [1400, 788], [333, 1400]])
      for(const [b, h] of [[236.1, 236.1], [112.05, 140], [253, 168.7], [61.1, 91.7], [253, 253]])
        for(const x of [0, .25, .5, 1]) for(const y of [0, .5, 1]) for(const zoom of [.25, .5, 1, 1.5, 3]) for(const heel of [false, true]){
          const u = m.uitsnedeNorm({x, y, zoom, heel}), q = m.uitsnedeMaat(iw, ih, b, h, u);
          n++;
          const fout = [];
          if(u.zoom >= 1){
            if(q.x > 1e-9 || q.y > 1e-9 || q.x + q.b < b - 1e-9 || q.y + q.h < h - 1e-9) fout.push('vak niet bedekt');
          } else {
            /* uitgezoomd: minstens één kant korter dan het vak (daar komt wit), en per
               richting óf het vak bedekt óf de foto erbinnen - nooit half erbuiten */
            if(q.b > b - 1e-9 && q.h > h - 1e-9) fout.push('geen wit eromheen');
            const binnenOfOver = (p0, pl, vl) => pl >= vl ? p0 <= 1e-9 && p0 + pl >= vl - 1e-9 : p0 >= -1e-9 && p0 + pl <= vl + 1e-9;
            if(!binnenOfOver(q.x, q.b, b) || !binnenOfOver(q.y, q.h, h)) fout.push('foto half buiten het vak');
          }
          if(!dicht(q.s, Math.max(b / iw, h / ih) * u.zoom)) fout.push('schaal');
          if(!dicht(q.x + u.x * q.b, u.x * b) || !dicht(q.y + u.y * q.h, u.y * h)) fout.push('punt x valt niet op punt x');
          if(fout.length && mis.length < 5) mis.push(JSON.stringify({iw, ih, b, h, u}) + ': ' + fout.join(', '));
        }
    is('foto bedekt zijn vak vanaf 100%, valt erbinnen daaronder, over ' + n + ' gevallen', mis, []);
    const klein = m.uitsnedeMaat(1400, 700, 236.1, 236.1, m.uitsnedeNorm({zoom: .5, x: 0, y: 1}));
    is('op 50% half zo groot als dekkend, x = 0 links, y = 1 onder', [r1(klein.b), klein.x, r1(klein.y + klein.h)], [r1(236.1), 0, 236.1]);
    /* heel met een eigen vorm: de hele foto passend in het vak, in het midden */
    const pas = m.uitsnedeMaat(1400, 700, 236.1, 236.1, m.uitsnedeNorm({heel: true, vorm: 1}));
    is('heel in een vierkant vak: een liggende 2:1 raakt links en rechts, wit boven en onder', [r1(pas.x), r1(pas.b), r1(pas.y), r1(pas.y + pas.h)], [0, 236.1, r1((236.1 - 118.05) / 2), r1(236.1 - (236.1 - 118.05) / 2)]);
    const c = m.uitsnedeMaat(1400, 700, 236.1, 236.1, AUTO);
    is('zonder keuze gecentreerd als beeldVullend', [c.x, c.y], [-(c.b - 236.1) / 2, -(c.h - 236.1) / 2]);
    const l = m.uitsnedeMaat(1400, 700, 236.1, 236.1, m.uitsnedeNorm({x: 0})), r = m.uitsnedeMaat(1400, 700, 236.1, 236.1, m.uitsnedeNorm({x: 1}));
    is('x = 0 toont de linkerrand, x = 1 de rechterrand', [l.x, r1(r.x + r.b)], [0, 236.1]);
  }

  /* Hele foto: het vak neemt de vorm van de foto aan, binnen hetzelfde raster */
  {
    const vorm = p => p.b / p.h, gelijk = (a, b) => Math.abs(a - b) < 1e-6;
    const hd = m.hoofdfotoPlek(3/4, true);
    is('foto 1 heel: een staande 3:4 wordt smaller in plaats van bijgesneden',
      [hd.snijden, gelijk(vorm(hd), 3/4), r1(hd.h), r1(hd.x - F.rechts) === r1(F.rechts + F.rechtsB - hd.x - hd.b)],
      [false, true, F.hoofdMaxH, true]);
    is('foto 1 zonder heel blijft zoals hij was', m.hoofdfotoPlek(3/4, false), m.hoofdfotoPlek(3/4));
    /* het Pragmalux-blad geeft zijn eigen bovenkant mee; zonder blijft het de oude */
    is('foto 1 begint waar het blad zegt, anders op de oude plek', [m.hoofdfotoPlek(4/3, false, 158.2).y, m.hoofdfotoPlek(4/3).y], [158.2, F.boven]);

    const paar = m.onderzone({detail1: 16/9, detail2: 2/3}, 330, onder, false, {detail2: true}).plek;
    is('4|5 heel: één rij, even hoog, elk in zijn eigen vorm',
      [paar.detail1.snijden, paar.detail2.snijden, paar.detail1.h === paar.detail2.h,
       gelijk(vorm(paar.detail1), 16/9), gelijk(vorm(paar.detail2), 2/3)], [false, false, true, true, true]);
    is('4|5 heel: samen precies de kolom, met één goot ertussen',
      [rand(paar.detail1)[0], rand(paar.detail2)[1], r1(paar.detail2.x - paar.detail1.x - paar.detail1.b)], [volle[0], volle[1], F.goot]);
    const smal = m.onderzone({detail1: 1/3, detail2: 1/3}, 330, onder, false, {detail1: true}).plek;
    is('twee heel smalle: hoogstens zo hoog als de kolom breed, randen blijven staan',
      [r1(smal.detail1.h), rand(smal.detail1)[0], rand(smal.detail2)[1], smal.detail2.x - smal.detail1.x - smal.detail1.b > F.goot],
      [r1(F.rechtsB), volle[0], volle[1], true]);
    const een4 = m.onderzone({detail1: 2/3}, 330, onder, false, {detail1: true}).plek.detail1;
    const een5 = m.onderzone({detail2: 2/3}, 330, onder, false, {detail2: true}).plek.detail2;
    is('één detail heel: zijn halve kolom, aan zijn eigen rand',
      [rand(een4)[0], r1(een4.b), rand(een5)[1], r1(een5.b), gelijk(vorm(een4), 2/3)],
      [volle[0], r1((F.rechtsB - F.goot) / 2), volle[1], r1((F.rechtsB - F.goot) / 2), true]);

    const ligt = m.onderzone({toepassing: 3/2, detail1: 1, detail2: 1, afmetingen: 2}, 330, onder, false, {toepassing: true}).plek.toepassing;
    is('3 heel, liggend: de volle tabelbreedte, de eigen hoogte',
      [ligt.snijden, rand(ligt), r1(ligt.h)], [false, tabel, r1(F.linksB / (3/2))]);
    const staat = m.onderzone({toepassing: 2/3}, 330, onder, false, {toepassing: true}).plek.toepassing;
    is('3 heel, staand: hoogstens vierkant, smaller, links onder de tabel',
      [r1(staat.h), r1(staat.x), gelijk(vorm(staat), 2/3)], [F.toepMaxH, F.links, true]);
    /* rechts 4|5 (vierkant, 112 hoog) + goot + 2 (2:1, 118 hoog) = onderkant op 242 */
    const lijn = m.onderzone({toepassing: 2/3, detail1: 1, detail2: 1, afmetingen: 2}, 330, onder, false, {toepassing: true}).plek;
    is('3 heel, staand: onderkant op die van 2 als dat met hoogstens een derde kleiner kan',
      [r1(lijn.toepassing.y + lijn.toepassing.h), gelijk(vorm(lijn.toepassing), 2/3)],
      [r1(lijn.afmetingen.y + lijn.afmetingen.h), true]);
    const kort = m.onderzone({toepassing: 2/3, detail1: 2, detail2: 2}, 330, onder, false, {toepassing: true}).plek.toepassing;
    is('maar niet als dat meer dan een derde kost', r1(kort.h), F.toepMaxH);

    /* Zonder heel precies het oude raster, over de hele proef hierboven; met alles heel
       nergens iets bijgesneden en elk vak in de vorm van zijn foto, binnen dezelfde
       kolommen en randen. */
    const niets = {hoofdfoto: false, afmetingen: false, toepassing: false, detail1: false, detail2: false};
    const alles = {hoofdfoto: true, afmetingen: true, toepassing: true, detail1: true, detail2: true};
    let gelijkOud = 0, heelProef = 0; const anders = [], heelFout = [];
    for(const hf of [0, 2/3, 3/4, 1, 4/3, 16/9]) for(const tabelOnder of [150, 260, 330, 420, 520, 620, 700, 760]){
      const hoofdH = m.hoofdfotoPlek(hf, true);
      const boven = m.onderzoneBoven(tabelOnder, m.hoofdfotoPlek(hf));
      const bovenH = m.onderzoneBoven(tabelOnder, hoofdH);
      if(hoofdH && (hoofdH.snijden || !gelijk(vorm(hoofdH), hf) || hoofdH.x < F.rechts - 1e-9 || hoofdH.x + hoofdH.b > F.rechts + F.rechtsB + 1e-9))
        heelFout.push('foto 1 ' + hf);
      for(const a3 of vormen) for(const a4 of vormen) for(const a5 of [0, 2/3, 1.2]) for(const a2 of vormen){
        const v = {toepassing: a3, detail1: a4, detail2: a5, afmetingen: a2};
        if(JSON.stringify(m.onderzone(v, boven, onder, false)) !== JSON.stringify(m.onderzone(v, boven, onder, false, niets))
           && anders.length < 5) anders.push(JSON.stringify(v));
        gelijkOud++;
        const z = m.onderzone(v, bovenH, onder, false, alles) || m.onderzone(v, 97.35, onder, true, alles);
        const nieuw = !m.onderzone(v, bovenH, onder, false, alles), top = nieuw ? 97.35 : bovenH;
        heelProef++;
        const mis = [];
        Object.entries(z.plek).forEach(([id, p]) => {
          if(p.snijden) mis.push(id + ' bijgesneden');
          if(!gelijk(vorm(p), v[id])) mis.push(id + ' niet in de vorm van zijn foto');
          if(p.y + p.h > onder + 0.01) mis.push(id + ' over de voet');
          if(p.y < top - 0.01) mis.push(id + ' boven de zonelijn');
          const [k0, k1] = id === 'toepassing' ? [F.links, F.links + F.linksB] : [F.rechts, F.rechts + F.rechtsB];
          if(p.x < k0 - 0.01 || p.x + p.b > k1 + 0.01) mis.push(id + ' buiten zijn kolom');
        });
        if(z.plek.toepassing && r1(z.plek.toepassing.x) !== tabel[0]) mis.push('3 niet links onder de tabel');
        if(z.plek.detail1 && r1(z.plek.detail1.x) !== volle[0]) mis.push('4 niet op de linkerrand');
        if(z.plek.detail2 && r1(z.plek.detail2.x + z.plek.detail2.b) !== volle[1]) mis.push('5 niet op de rechterrand');
        if(z.plek.detail1 && z.plek.detail2 && z.plek.detail2.x - z.plek.detail1.x - z.plek.detail1.b < F.goot - 0.01) mis.push('4 en 5 te dicht op elkaar');
        if(z.plek.toepassing && z.plek.detail1 && z.plek.toepassing.y !== z.plek.detail1.y) mis.push('3 en 4 niet op één lijn');
        if(mis.length && heelFout.length < 5) heelFout.push(JSON.stringify({hf, tabelOnder, ...v}) + ': ' + mis.join(', '));
      }
    }
    is('zonder heel precies het oude raster (' + gelijkOud + ' combinaties)', anders, []);
    is('alles heel: niets bijgesneden, elk vak in de vorm van zijn foto (' + heelProef + ' combinaties)', heelFout, []);
  }

  /* De uitsnede hoort bij de foto: een nieuwe foto begint opnieuw, wisselen neemt hem mee */
  {
    const U = {hoofdfoto: '1', afmetingen: 'A', toepassing: 'B', detail1: '', detail2: 'D', beelden: ['E'],
               uitsnede: {toepassing: {x: 0, y: .5, zoom: 2, heel: false}, detail2: {heel: true}}};
    m.wisselBeelden(U, 'toepassing', 'afmetingen');
    is('wisselen: de uitsnede verhuist mee', [U.afmetingen, U.uitsnede.afmetingen && U.uitsnede.afmetingen.zoom, 'toepassing' in U.uitsnede], ['B', 2, false]);
    m.wisselBeelden(U, 'detail2', 'rest0');
    is('naar de niet-geplaatste rij: de uitsnede vervalt', [U.detail2, 'detail2' in U.uitsnede, 'rest0' in U.uitsnede], ['E', false, false]);
    m.plaatsBeeld(U, 'afmetingen', 'nieuw');
    is('een andere foto in het vak: weer automatisch', [U.afmetingen, 'afmetingen' in U.uitsnede], ['nieuw', false]);
    m.zetUitsnede(U, 'hoofdfoto', {zoom: 2});
    m.plaatsBeeld(U, 'hoofdfoto', '');
    is('vak leeg: de uitsnede ook weg', [U.hoofdfoto, U.uitsnede], ['', {}]);
  }
}

/* ================= DLC: naam, omschrijving, EAN en maten ================= */
{
  /* De lezer met de echte VELDMAP van de DLC-tool. LEZER zelf wordt pas na spec-lezer.js
     neergezet, want zijn waarde komt daarvandaan. */
  const bron = readFileSync(join(root, 'dlc.html'), 'utf8');
  const m = await laadUit('dlc.html',
    ['SCHEMA', 'VELDMAP', 'SECTIE', 'GETAL', 'JAREN', 'VRIJE_TEKST', 'hoofdletter', 'zetVeld',
     'MAAT_EENHEID', 'maatInMm', 'getalNl', 'MAAT_VELD', 'leesMaten', 'plat', 'klasseTekst',
     'eenheidTekst', 'kelvinTekst', 'ugrTekst', 'afmetingTekst', 'autoOmschrijving',
     'leegBlad', 'BEELDVAKKEN', 'beeldenNaarVakken', 'herstelSpecial', 'S',
     'leesIn', 'kortSpanning', 'eersteZin', 'MERKEN', 'bladMerk', 'M', 'M_PRAGMALUX', 'FOTO', 'sectieLijnRechts',
     'afmetingUitData', 'productgegevensUit', 'vulUitProductdata'],
    /* de echte catalogus en productdata, productdata.js en catalogusNaam() uit armatuur-rij.js:
       zo loopt de Pragmalux-special op dezelfde code als in de browser */
    'const window = {};\n' + readFileSync(join(root, 'spec-lezer.js'), 'utf8') + '\n'
    + readFileSync(join(root, 'catalogus-data.js'), 'utf8') + '\n'
    + readFileSync(join(root, 'armaturen-data.js'), 'utf8') + '\n'
    + readFileSync(join(root, 'productdata.js'), 'utf8') + '\n'
    + snijUit(readFileSync(join(root, 'armatuur-rij.js'), 'utf8'), 'catalogusNaam') + '\n'
    + 'const SpecLezer = window.SpecLezer, Productdata = window.Productdata, CATALOGUS = window.CATALOGUS;\n'
    + snijUit(bron, 'LEZER'), ['LEZER', 'Productdata', 'CATALOGUS']);
  console.log('DLC: naam, omschrijving, EAN en maten');
  const vers = () => m.leegBlad();
  const lees = (tekst, S = vers()) => ({S, r: m.leesIn(S, tekst)});
  const maten = S => ['lengte', 'breedte', 'hoogte', 'diameter'].map(k => S.velden[k].w);

  is('een nieuw blad: geen naam, de omschrijving gaat vanzelf', [vers().titelDun, vers().omschrijvingAuto], ['', true]);
  is('de groep Afmetingen, in mm', m.SCHEMA.find(g => g.kop === 'Afmetingen').velden.map(v => v.l),
    ['Lengte (mm)', 'Breedte (mm)', 'Hoogte (mm)', 'Diameter (mm)']);

  /* De EAN van de leverancier komt nooit op een DLC-blad - ook niet als "vul zelf aan". */
  {
    const {S, r} = lees('Merk: Voorbeeld\nEAN code: 8718699673659\nEAN-13\t8718699673666\nGTIN: 08718699673659\nWattage: 15 W');
    is('EAN wordt nooit ingevuld', [S.velden.ean.w, S.velden.merk.w, S.velden.wattage.w], ['', 'Voorbeeld', '15 W']);
    /* de lezer meldt per veld de eerste; de rest van die regels is net zo goed opgeslokt */
    is('wel gemeld als bewust overgeslagen, niet als vul zelf aan',
      [r.genegeerd, r.onbekend, r.herkend.some(h => /ean|gtin/i.test(h.label))], [['EAN code'], [], false]);
    is('elke schrijfwijze apart ook', ['EAN-13\t8718699673666', 'GTIN: 08718699673659', 'EAN-code: 871869967365', 'Barcode: 871869967365']
      .map(x => { const {S, r} = lees(x); return [S.velden.ean.w, r.genegeerd.length, r.onbekend.length]; }),
      [['', 1, 0], ['', 1, 0], ['', 1, 0], ['', 1, 0]]);
  }

  /* Maten in mm, alleen met een eenheid erbij */
  is('label met eenheid, waarde eronder', maten(lees('Afmetingen\nLengte (mm) L\n300\nBreedte (mm) W\n600\nHoogte (mm) H\n45').S),
    ['300', '600', '45', '']);
  is('eenheid in de waarde, omgerekend', maten(lees('Lengte: 1.200 mm\nBreedte: 6 cm\nHoogte: 0,05 m').S), ['1200', '60', '50', '']);
  {
    const {S, r} = lees('Hoogte: 80\nDiameter: Ø200 mm\nInbouwdiameter: 190 mm');
    is('zonder eenheid niet ingevuld maar gemeld; de zaagmaat is geen diameter',
      [maten(S), r.onbekend], [['', '', '', '200'], ['Inbouwdiameter: 190 mm', 'Hoogte: 80']]);
  }
  is('Ø als label', lees('Ø: 226 mm').S.velden.diameter.w, '226');
  is('afmetingen met de volgorde erbij gaan uit elkaar', maten(lees('Afmetingen (LxBxH): 600x300x45 mm').S), ['600', '300', '45', '']);
  {
    const {S, r} = lees('Afmetingen: 600x600x45 mm');
    is('zonder volgorde niet geraden', [maten(S), r.onbekend], [['', '', '', ''], ['Afmetingen: 600x600x45 mm']]);
  }
  is('Ø maal een getal is diameter x hoogte', maten(lees('Afmetingen: Ø200x80 mm').S), ['', '', '80', '200']);
  {
    const S = vers(); S.velden.hoogte.w = '50';
    is('wat er al stond blijft staan', maten(lees('Hoogte: 45 mm\nLengte: 300 mm', S).S), ['300', '', '50', '']);
  }

  /* De omschrijving: DLC - naam IP IK wattage lumen kleurtemperatuur UGR afmetingen */
  {
    const blad = (naam, velden) => { const S = vers(); S.titelDun = naam; Object.entries(velden).forEach(([k, w]) => { S.velden[k].w = w; }); return S; };
    const vol = {ip: 'IP 20', ik: '02', wattage: '15 W', lumen: '1500 lm', kelvin: '3000 K', ugr: '<19', lengte: '300', breedte: '600', hoogte: '600'};
    is('zonder naam geen omschrijving', m.autoOmschrijving(blad('', vol)), '');
    is('het voorbeeld van inside sales', m.autoOmschrijving(blad('Norma Track', vol)),
      'DLC - Norma Track IP20 IK02 15W 1500lm 3000K UGR<19 30x60x60cm');
    is('rond: Ø in mm, de hoogte erachter in cm',
      [m.autoOmschrijving(blad('Kayo', {wattage: '9W', diameter: '200', hoogte: '80'})),
       m.autoOmschrijving(blad('Kayo', {diameter: '200', hoogte: '45'})), m.autoOmschrijving(blad('Kayo', {diameter: '200'}))],
      ['DLC - Kayo 9W Ø200x8cm', 'DLC - Kayo Ø200x4,5cm', 'DLC - Kayo Ø200']);
    is('wat er niet is valt weg, decimalen met een komma',
      m.autoOmschrijving(blad('Lijn', {ugr: 'UGR 22', lengte: '1500', hoogte: '45'})), 'DLC - Lijn UGR22 150x4,5cm');
    is('wat niet in het patroon past blijft zoals het is',
      m.autoOmschrijving(blad('X', {wattage: '8W/17W', kelvin: '2700-3000 / 4000k', ip: 'IP20/44'})), 'DLC - X IP20/44 8W/17W 2700K-3000K/4000K');
    is('een maat zonder getal komt er niet in', m.autoOmschrijving(blad('X', {lengte: 'ca. 300', diameter: ''})), 'DLC - X');
    /* UGR: het teken alleen als de specificaties het geven - ook uit een verkooptekst */
    is('UGR met en zonder teken, zoals de leverancier het schreef',
      [m.autoOmschrijving(blad('X', {ugr: '19'})), m.autoOmschrijving(blad('X', {ugr: '< 19'})), m.autoOmschrijving(blad('X', {ugr: '≤19'}))],
      ['DLC - X UGR19', 'DLC - X UGR<19', 'DLC - X UGR≤19']);
    is('uit een verkooptekst: geen teken erbij verzonnen',
      ['Strak paneel met UGR 19 en 4000K licht.', 'Strak paneel, UGR<19, 4000K.']
        .map(x => lees(x).S.velden.ugr.w), ['19', '<19']);

    /* Het merk (december 2026): een nieuw blad is een DLC-blad; aangevinkt Pragmalux, en
       dan begint dezelfde omschrijving met "Pragmalux -". Een special van voor het vinkje
       heeft geen merk en blijft DLC; iets anders dan 'pragmalux' ook. */
    is('een nieuw blad is een DLC-blad', [vers().merk, m.bladMerk(vers()).naam, m.bladMerk(null).naam], ['dlc', 'DLC', 'DLC']);
    const pm = blad('Norma Track', vol); pm.merk = 'pragmalux';
    is('Pragmalux: dezelfde omschrijving, met Pragmalux ervoor', m.autoOmschrijving(pm),
      'Pragmalux - Norma Track IP20 IK02 15W 1500lm 3000K UGR<19 30x60x60cm');
    is('hersteld: zonder merk DLC, Pragmalux blijft, iets anders wordt DLC',
      [{}, {merk: 'pragmalux'}, {merk: 'Pragmalux'}, {merk: 42}].map(S => { m.herstelSpecial({S}); return m.S.merk; }),
      ['dlc', 'pragmalux', 'dlc', 'dlc']);
    is('de twee merken sluiten elk hun eigen kop in', [m.MERKEN.dlc.beelden, m.MERKEN.dlc.logos, m.MERKEN.pragmalux.beelden, m.MERKEN.pragmalux.logos],
      [['dlcKopbalk'], [], [], ['pmLicht']]);
  }

  /* Een Pragmalux-artikel uit de productdata (december 2026): de omschrijving uit de
     catalogus, de bekende gegevens in de lege velden, de rest plakken zoals altijd. */
  {
    console.log('DLC: een Pragmalux-artikel uit de productdata');
    const P = m.Productdata;
    is('bereik en dimTekst schrijven als de presenters',
      [P.bereik({min: null, max: 6}, 'W'), P.bereik({min: 6, max: 21}, 'W'), P.bereik({min: 15, max: 15}, 'W'), P.bereik(null, 'W'),
       P.dimTekst('dali2'), P.dimTekst('geen'), P.dimTekst('d4i'), P.dimTekst(null), P.jaNee(true), P.jaNee(undefined)],
      ['max. 6W', '6-21W', '15W', '', 'DALI-2', 'niet dimbaar', 'D4I', '', 'Ja', '']);
    const ess = P.variantVanCode('1046747');
    is('de code vindt precies zijn artikel, ook met spaties en kleine letters; een bijna-code niets',
      [ess && ess.familie.naam, ess && ess.variant.artikelcode, P.variantVanCode(' 1046747 ') === null, P.variantVanCode('104674'), P.variantVanCode('')],
      ['LED Downlight Essence', '1046747', false, null, null]);
    is('de maat zoals de data hem schrijft, in mm',
      ['60x60cm', '120x30cm', '150cm', '\u00d8340', '\u00d8150-160', '', null].map(m.afmetingUitData),
      [{lengte: 600, breedte: 600}, {lengte: 1200, breedte: 300}, {lengte: 1500}, {diameter: 340}, {}, {}, {}]);
    const uit = m.productgegevensUit(ess.familie, ess.variant);
    is('de Essence 1046747: wat de data kent, in de schrijfwijze van de presenters, en niets meer',
      [uit.velden, uit.extra, uit.naam],
      [{merk: 'Pragmalux', categorie: 'Downlight', wattage: 'max. 6W', lumen: 'max. 690lm', kelvin: '3000K-6000K 3-CCT', cri: '>80',
        ugr: '\u226422', ip: 'IP54', ik: 'IK03', levensduur: '>50.000 L80B10 Ta25', garantie: '5 jaar', diameter: '90'},
       [{kop: 'Afmetingen', l: 'Zaagmaat (mm)', w: '90'}], {dun: 'LED Downlight', vet: 'Essence'}]);
    /* dimbaar en nood alleen als de data het zegt; zonder blijft het leeg, geen "Nee" */
    const kaalFam = {naam: 'X', merk: 'Pragmalux'};
    const d = p => m.productgegevensUit(kaalFam, {dimprotocol: p}).velden;
    is('dimbaar: geen is nee, een protocol is ja met de naam, niets blijft leeg',
      [d('geen'), d('dali2'), d(undefined)], [{merk: 'Pragmalux', dimbaar: 'Nee'}, {merk: 'Pragmalux', dimbaar: 'Ja', dimtype: 'DALI-2'}, {merk: 'Pragmalux'}]);
    const n = w => m.productgegevensUit(kaalFam, {noodverlichting: w, kleur: 'wit', sensor: true, lengte_cm: 150, afmeting: '150cm', uitvoering: 'opbouw', optiek: 'Opaal'});
    is('nood 1u is ja met een uur autonomie; kleur, sensor, lengte, uitvoering en optiek erbij',
      [n('1u').velden, n('ja').velden.autonomie, n('1u').extra, n('1u').naam],
      [{merk: 'Pragmalux', kleur: 'Wit', sensor: 'Ja', noodverlichting: 'Ja', autonomie: '1', lengte: '1500'}, undefined,
       [{kop: 'Algemeen', l: 'Uitvoering', w: 'Opbouw'}, {kop: 'Lichttechniek', l: 'Optiek', w: 'Opaal'}], null]);

    /* het blad vullen: alleen lege velden, de omschrijving uit de catalogus, en bij een
       andere code gaat weg wat van de vorige kwam - maar nooit wat de gebruiker zelf typte */
    /* het paneel zet de code in S en vult dan; hier hetzelfde in twee stappen */
    const S = vers(); S.merk = 'pragmalux'; S.velden.wattage.w = '9 W'; S.artikelcode = '1046747';
    const r1 = m.vulUitProductdata(S, S.artikelcode);
    is('gevuld waar het leeg was; het eigen wattage bleef; naam uit de productlijn',
      [r1.gevonden, r1.gewijzigd, S.velden.wattage.w, S.velden.lumen.w, S.velden.ip.w, S.titelDun, S.titelVet, S.extra, S.uitData.code, r1.gevuld.includes('Wattage')],
      [true, true, '9 W', 'max. 690lm', 'IP54', 'LED Downlight', 'Essence', [{kop: 'Afmetingen', l: 'Zaagmaat (mm)', w: '90'}], '1046747', false]);
    is('de omschrijving komt uit de catalogus, dezelfde als in het armaturenboek',
      [m.autoOmschrijving(S) === m.CATALOGUS['1046747'], m.autoOmschrijving(S).slice(0, 34)], [true, 'Pragmalux LED Downlight Essence G2']);
    is('nog eens dezelfde code: niets verandert', m.vulUitProductdata(S, ' 1046747 '), {gevonden: true, gewijzigd: false, gevuld: r1.gevuld});
    S.velden.lumen.w = '700 lm';   /* zelf aangepast */
    S.artikelcode = '999';
    const r2 = m.vulUitProductdata(S, S.artikelcode);
    is('een onbekende code: wat van de data kwam gaat weg, het eigen wattage en de aangepaste lumen blijven',
      [r2, S.velden.ip.w, S.velden.wattage.w, S.velden.lumen.w, S.titelDun, S.titelVet, S.extra, S.uitData],
      [{gevonden: false, gewijzigd: true, gevuld: []}, '', '9 W', '700 lm', '', 'Special', [], null]);
    is('onbekende code: de omschrijving valt terug op naam en gegevens, en zonder naam blijft hij leeg', m.autoOmschrijving(S), '');
    const dlc = vers(); dlc.titelDun = 'X'; dlc.artikelcode = '1046747';
    is('op een DLC-blad doet de catalogus niets', [m.autoOmschrijving(dlc), m.vulUitProductdata(dlc, '1046747').gevonden, dlc.velden.lumen.w], ['DLC - X', true, 'max. 690lm']);
  }

  /* Het Pragmalux-blad: de maten van het sjabloon van december 2026 (M_PRAGMALUX over M).
     Gemeten op het sjabloon: balk tot 17,7, logovlak van (415,7; 18) tot (434,7; 56,8),
     SPECIAL op basislijn 126,7 met kapitalen van 27,8, BESTELGEGEVENS op 170,4 met de
     lijn op 189,4, de voetlijn op 786. */
  {
    const P = m.M_PRAGMALUX, r1 = x => Math.round(x * 10) / 10;
    console.log('DLC: het Pragmalux-blad');
    is('het logovlak heeft de schuine snede van de huisstijl (34 op 70)',
      Math.round((P.vlakX1 - P.vlakX0) / (P.vlakH - P.kopbalkH) * 70), 34);
    is('de sectiekoppen en foto 1 staan als op het DLC-blad: niets ervan in M_PRAGMALUX',
      ['sectiePt', 'sectiekop', 'naSectiekop', 'fotoBoven'].filter(k => k in P), []);
    is('de lijn onder de sectiekop valt precies op de haarlijn van de eerste tabelregel',
      r1(m.M.naSectiekop - m.M.lijnBoven), r1(P.sectieLijn));
    is('SPECIAL: kapitalen van 27,8 pt', r1(P.titelPt * 0.655), 27.5);
    is('de sectielijn loopt over het raster, of tot de tabel als foto 1 ernaast staat',
      [r1(m.sectieLijnRechts(false)), r1(m.sectieLijnRechts(true))], [r1(m.FOTO.rechts + m.FOTO.rechtsB), r1(m.FOTO.links + m.FOTO.linksB)]);
    is('de voetregel staat onder de voetlijn en boven de onderrand',
      P.voetBasis > P.voetY && P.voetBasis + P.voetRegel < 842 - 25 && P.voetY < m.M.voetY, true);
    is('wat het Pragmalux-blad niet overschrijft komt uit M', Object.keys(P).filter(k => !(k in m.M)).length > 0 && 'rij' in m.M && !('rij' in P), true);
  }

  /* Plakken met de omschrijving op automatisch: de omschrijving van de leverancier
     (zijn merk en type) wordt niet overgenomen. Staat hij op zelf, dan als vanouds. */
  {
    const tekst = 'Inbouwdownlight met microprismatische afdekking voor kantoren\nWattage: 15 W';
    const auto = lees(tekst).S, zelf = vers(); zelf.omschrijvingAuto = false;
    m.leesIn(zelf, tekst);
    is('leveranciersomschrijving alleen als de automatische uit staat', [auto.omschrijving, zelf.omschrijving],
      ['', 'Inbouwdownlight met microprismatische afdekking voor kantoren']);
  }

  /* Een special van voor de automatische omschrijving houdt bij het herstellen zijn
     eigen tekst; een nieuwe houdt zijn keuze. */
  {
    m.herstelSpecial({S: {titelDun: 'LED Noodverlichting', omschrijving: 'Oude tekst'}});
    const oud = [m.S.titelDun, m.S.omschrijving, m.S.omschrijvingAuto];
    m.herstelSpecial({S: {titelDun: 'Norma', omschrijving: 'DLC - Norma', omschrijvingAuto: true}});
    is('oud blijft zoals het was, nieuw blijft automatisch', [oud, m.S.omschrijvingAuto],
      [['LED Noodverlichting', 'Oude tekst', false], true]);
    is('een oud blad krijgt de maten erbij, leeg', maten(m.S), ['', '', '', '']);
  }
}

/* ======================= railtool: de codeparen ======================= */
{
  /* In het installatieoverzicht, onder "Onderdelen in de tekening", staan per onderdeel
     ons artikelnummer (PCODES) en de verpakkingscode (LCODES, de KKT-reeks) naast
     elkaar. De tool houdt die twee in aparte tabellen bij; ze moeten bij elkaar horen
     zoals in het bronwerkboek docs/bronnen/PCODES LCODES.xlsx (ProductCode en
     LeverancierCode op één rij). Een paar dat uit de pas loopt, staat anders zo bij de
     installateur. */
  const t = await laadUit('index.html', ['PCODES', 'LCODES', 'PCODES_DALI', 'LCODES_DALI']);
  const bron = new Map();
  bladRijen(join(root, 'docs/bronnen/PCODES LCODES.xlsx')).slice(1).forEach(r => {
    const code = (r[0] || '').replace(/\*/g, '').trim();
    if(code) bron.set(code, (r[2] || '').trim());
  });
  /* Wat nu niet klopt, en geen van beide in de tekening: adapter70 heeft in de tool geen
     verpakkingscode en "trek" heeft in de bron '????'. Komt er een afwijking bij, dan
     valt die op. Een onderdeel dat in een uitvoering niet bestaat (de verstelbare hoek
     bij DALI) heeft in beide tabellen null: geen nummer, en dan ook geen verpakkingscode
     - daar stond de KKT-code van de gewone hoek naast 'NB'. */
  const BEKEND = ['PCODES.adapter70.wit', 'PCODES.adapter70.zwart', 'PCODES.adapter70.grijs', 'PCODES.trek', 'PCODES_DALI.trek'];
  const afwijkend = [];
  let paren = 0;
  for(const [pn, ln] of [['PCODES', 'LCODES'], ['PCODES_DALI', 'LCODES_DALI']]){
    const loop = (p, l, pad) => {
      if(p === null){
        if(l !== null) afwijkend.push(pad + ': geen nummer, maar wel verpakkingscode ' + l);
        return;
      }
      if(typeof p === 'string'){
        paren++;
        if(bron.get(p) !== l && !BEKEND.includes(pad))
          afwijkend.push(pad + ': ' + p + ' / ' + l + ' (bron: ' + (bron.has(p) ? bron.get(p) : 'niet gevonden') + ')');
        return;
      }
      for(const k of Object.keys(p)) loop(p[k], l && typeof l === 'object' ? l[k] : undefined, pad + '.' + k);
    };
    loop(t[pn], t[ln], pn);
  }
  is('het bronwerkboek en de codetabellen zijn gelezen', [bron.size >= 150, paren >= 159], [true, true]);
  is('artikelnummer en verpakkingscode horen bij elkaar zoals in PCODES LCODES.xlsx (' + paren + ' paren)', afwijkend, []);
}

/* ======================= railtool: de 1-fase rail ======================= */
{
  /* De artikelen van de 1-fase rail staan in docs/bronnen/1-fase-rail.csv (het
     artikelexport van de binnendienst, 13-10-2026: artikelnummer, omschrijving,
     leverancierscode). Elke code in de tool moet daar staan, op de plek die bij zijn
     omschrijving hoort (een 2 m vierkant wit op rail.opbouw.wit[2], een T Links Binnen op
     de sleutel die T_1F_NAAM zo noemt), met de verpakkingscode die erbij staat, en elk
     artikel van de lijst moet in de tool terug te vinden zijn. */
  console.log('1-fase rail');
  const t = await laadUit('index.html', ['PCODES_1F', 'T_1F_NAAM', 'KKT_1F', 'LCODES_1F', 'ADAPTERS_OVERIG_1F', 'MM_1F', 'MM_3F', 'PCODES'],
    "ADAPTERS_OVERIG_1F.forEach(a=> Object.values(a.codes).forEach(c=>{ c.l = KKT_1F[c.p] || ''; }));");
  const regels = readFileSync(join(root, 'docs/bronnen/1-fase-rail.csv'), 'utf8').split(/\r?\n/).slice(1).filter(Boolean)
    .map(r => r.match(/^([^,]*),("(?:[^"]|"")*"|[^,]*),(.*)$/)).map(m => [m[1], m[2].replace(/^"|"$/g, '').replace(/""/g, '"'), m[3]]);
  const bron = new Map(regels.map(r => [r[0], r[1]])), lev = new Map(regels.map(r => [r[0], r[2]]));
  const P = t.PCODES_1F, K = {wit:'Wit', zwart:'Zwart'}, fout = [], gebruikt = new Set();
  const moet = (code, woord, pad) => {
    gebruikt.add(code);
    const o = bron.get(code);
    if(!o) fout.push(pad + ': ' + code + ' staat niet in de lijst');
    else if(!o.includes(woord)) fout.push(pad + ': ' + code + ' is "' + o + '", verwacht "' + woord + '"');
  };
  for(const [prof, woord] of [['opbouw', 'Vierkant'], ['inbouw', 'Inbouw']])
    for(const k in P.rail[prof]) for(const m in P.rail[prof][k]) moet(P.rail[prof][k][m], m + 'M ' + woord + ' ' + K[k], 'rail.' + prof + '.' + k + '.' + m);
  for(const k in K){
    moet(P.aansluit[k].R, 'Aansluitstuk ' + K[k] + ' Rechts', 'aansluit.' + k + '.R');
    moet(P.aansluit[k].L, 'Aansluitstuk ' + K[k] + ' Links', 'aansluit.' + k + '.L');
    moet(P.bocht[k].binnen, 'Bocht Binnen ' + K[k], 'bocht.' + k + '.binnen');
    moet(P.bocht[k].buiten, 'Bocht Buiten ' + K[k], 'bocht.' + k + '.buiten');
    for(const sl in t.T_1F_NAAM) moet(P.tkoppel[k][sl], 'T-Koppelstuk ' + K[k] + ' ' + t.T_1F_NAAM[sl], 'tkoppel.' + k + '.' + sl);
    [['kruis', 'Kruis Koppelstuk '], ['midden', 'Middenvoeding '], ['eindkap', 'Eindkap '], ['elkoppel', 'Elektrisch Koppelstuk '],
     ['verstelbaar', 'Verstelbare Hoek '], ['afdekEind', 'Afdekplaat Inbouwrail Eindvoeding '], ['afdekTussen', 'Afdekplaat Inbouwrail Tussenkoppeling ']]
      .forEach(([sl, w]) => moet(P[sl][k], w + K[k], sl + '.' + k));
    for(const len in P.ophangset[k]) moet(P.ophangset[k][len], 'Ophangset Verstelbaar ' + len + 'M incl. Beugel en Kap ' + K[k], 'ophangset.' + k + '.' + len);
  }
  moet(P.beugelLang, 'Ophangbeugel Lang', 'beugelLang');
  moet(P.beugelKort, 'Ophangbeugel Kort', 'beugelKort');
  moet(P.snelspanner, 'Snelspanner', 'snelspanner');
  for(const k in K) moet(P.plafondklem[k], 'Plafondklem + Plafondkap excl. Staalkabel ' + K[k], 'plafondklem.' + k);
  for(const len in P.ophangkabel) moet(P.ophangkabel[len], 'Ophangkabel ' + len + 'M', 'ophangkabel.' + len);
  /* de losse onderdelen: het juiste artikel, en de keuze (kleur, lengte) die er bij staat */
  const SOORT = {e01:/Rail Adapter (Wit|Zwart) 10kg/, e02:/Adapter Mini/, e03:/Adapter 78mm/, e04:/Trekontlasting (Wit|Zwart)$/,
    e05:/Trekontlasting Draaibaar/, e06:/Slot connection tool/, e07:/Eindvoeding/, e08:/Tussenkoppeling/, e09:/Ophangset Verstelbaar/,
    e10:/Ophangbeugel Lang/, e11:/Ophangbeugel Kort/, e12:/Ophangkabel/, e13:/Plafondklem/, e14:/Snelspanner/, e15:/Schuko adapter/};
  t.ADAPTERS_OVERIG_1F.forEach(a => Object.entries(a.codes).forEach(([opt, c]) => {
    gebruikt.add(c.p);
    const o = bron.get(c.p) || '';
    /* 'wit 1,5 m' wordt Wit en 1,5M, zoals de lijst ze schrijft */
    const woorden = opt === '-' ? [] : opt.replace(/ m$/, 'M').split(' ').map(w => K[w] || w);
    if(!SOORT[a.id] || !SOORT[a.id].test(o)) fout.push(a.id + ' (' + a.name + '): ' + c.p + ' is "' + o + '"');
    else if(!woorden.every(w => o.includes(w))) fout.push(a.id + ' ' + opt + ': ' + c.p + ' is "' + o + '"');
  }));
  is('elke 1-fase code staat op zijn plek, zoals in 1-fase-rail.csv', fout, []);
  is('alle ' + bron.size + ' artikelen van de lijst zitten in de tool', [...bron.keys()].filter(c => !gebruikt.has(c)), []);
  /* De T-koppelstukken (zie PCODES_1F): Binnen/Buiten is de balkzijde (R = buiten),
     Links/Rechts de steelzijde (1 = rechts); en de nummers lopen op in de volgorde van de
     Nordic-typen GB36, 37, 39, 40 = R1, L2, R2, L1 - zoals bij de 3-fase rail, waar die
     volgorde op 17-7-2026 is vastgesteld. */
  is('T-namen volgen balk- en steelzijde', Object.entries(t.T_1F_NAAM).filter(([sl, n]) =>
    n !== (sl[1] === '1' ? 'Rechts' : 'Links') + ' ' + (sl[0] === 'R' ? 'Buiten' : 'Binnen')), []);
  const oplopend = tab => ['R1', 'L2', 'R2', 'L1'].map(sl => +tab[sl]).every((v, i, r) => !i || v > r[i - 1]);
  is('T-nummers lopen op als R1, L2, R2, L1 (1-fase wit en zwart, en de 3-fase rail)',
    [oplopend(P.tkoppel.wit), oplopend(P.tkoppel.zwart), oplopend(t.PCODES.tkoppel.wit), oplopend(t.PCODES.tkoppel.zwart)], [true, true, true, true]);
  /* Artikelnummer en verpakkingscode horen bij elkaar zoals in het export; waar het
     export geen leverancierscode heeft ("** " met het eigen nummer: de ophangset) is de
     verpakkingscode leeg. */
  const paren = [];
  const loopPaar = (p, l, pad) => {
    if(typeof p === 'string'){ const v = lev.get(p) || ''; if((v.startsWith('KKT') ? v : '') !== l) paren.push(pad + ': ' + p + ' / ' + l + ' (export: ' + v + ')'); return; }
    for(const k of Object.keys(p)) loopPaar(p[k], l[k], pad + '.' + k);
  };
  loopPaar(P, t.LCODES_1F, 'PCODES_1F');
  t.ADAPTERS_OVERIG_1F.forEach(a => Object.entries(a.codes).forEach(([o, c]) => loopPaar(c.p, c.l, a.id + '.' + o)));
  is('artikelnummer en verpakkingscode van de 1-fase rail zoals in het export', paren, []);
  /* De vier T's tegen de catalogus van Nordic: het type dat het polariteitsschema bij de
     sleutel van nodeVariants() geeft (R1 = GB36, L2 = GB37, R2 = GB39, L1 = GB40), en de
     KKT-code die de catalogus bij dat type en die kleur noemt. */
  const NORDIC_T = {R1:{wit:'KKT303243', zwart:'KKT303241'}, L2:{wit:'KKT303248', zwart:'KKT303246'},
                    R2:{wit:'KKT303258', zwart:'KKT303256'}, L1:{wit:'KKT303263', zwart:'KKT303261'}};
  is('T-koppelstukken: het Nordic-type van het polariteitsschema', ['wit', 'zwart'].map(k => Object.keys(NORDIC_T).map(sl => t.LCODES_1F.tkoppel[k][sl])),
    ['wit', 'zwart'].map(k => Object.keys(NORDIC_T).map(sl => NORDIC_T[sl][k])));
  /* de maten van de koppelstukken buiten de rail, uit de maattekeningen van Nordic */
  is('maten 1-fase', t.MM_1F, {aansluit:55, eindkap:4, bochtArm:55, tBarArm:40, tStemArm:55, kruisArm:40, midden:80, elkoppel:0});
  is('maten 3-fase ongewijzigd', t.MM_3F, {aansluit:66, eindkap:3, bochtArm:66, tBarArm:50, tStemArm:66, kruisArm:50, midden:100, elkoppel:0});
}

/* ============== de briefingtekst (armaturenboek en railtool) ============== */
{
  /* De bronnen van de briefing (bestek, technische tekeningen, armaturenboek, e-mail)
     zijn optioneel: alleen wat is ingevuld komt in de tekst, en de zinnen voegen zich
     daarnaar. Een leeg veld gaf vroeger "[Bestek]" in de PDF, ook bij een vergelijking
     waar geen bestek bij hoorde. De tekst staat in briefing.js, dat het armaturenboek
     en de railtool allebei laden. */
  console.log('briefingtekst');
  const b = await laadUit('briefing.js',
    ['briefRegels', 'briefOpsomming', 'BRIEF_VELDEN', 'briefingOpenVelden', 'briefNamen', 'briefGroepen',
     'briefBronnen', 'briefVraagSlot', 'briefInhoud', 'briefSegTekst', 'briefTekstSeg', 'briefTekst', 'briefUitTekst',
     'briefIntroInhoud']);
  const tekst = segs => segs.map(s => s.v ? '**' + s.t + '**' : s.t).join('');
  const blad = (soort, velden) => {
    const i = b.briefInhoud(Object.assign({soort, proj:'Kantoor Weena'}, velden));
    return {vraag: tekst(i.vraag), slot: tekst(i.vraagSlot),
            rest: i.blokken.map(x => x.t || (x.s ? tekst(x.s) : x.items.join(' / ')))};
  };

  const alleenMail = blad('vergelijking', {email:'Aanvraag verlichting kantoor'});
  is('vergelijking met alleen een e-mail: geen bestek, geen plaatshouder',
    [alleenMail.vraag + alleenMail.slot + alleenMail.rest.join(' ')].map(s => /\[|bestek|document/i.test(s)), [false]);
  is('de e-mail staat in "De vraag", onderwerp tussen aanhalingstekens',
    [alleenMail.vraag.endsWith('vastgelegd in de e-mail met als onderwerp:'), alleenMail.slot],
    [true, '**“Aanvraag verlichting kantoor”**']);
  is('zonder armaturenboek wijkt het af van de gevraagde armaturen',
    alleenMail.rest.some(r => r.includes('afwijken van de gevraagde armaturen of van de laatst geldende')), true);

  /* bestek en tekeningen: dezelfde zinnen als het ontwerp */
  const ontwerp = blad('lichtberekening', {bestek:'Bestek E-01', tekeningen:'Tekening E-01\nTekening E-02'});
  is('lichtberekening met bestek en tekeningen: de tekst van het ontwerp',
    [ontwerp.vraag.endsWith('vastgelegd in het document:'), ontwerp.slot, ontwerp.rest.slice(1, 4)],
    [true, '**Bestek E-01**', ['Op basis van de tekeningen:', '**Tekening E-01 en Tekening E-02**',
      'ontwikkelen wij een lichtconcept dat aansluit op het gevraagde lichtplan. Dit concept is uitgewerkt '
      + 'volgens de uitgangspunten zoals omschreven in het document **Bestek E-01**, en voldoet aan de actuele '
      + 'norm NEN-EN 12464-1:2021.']]);

  const twee = blad('vergelijking', {bestek:'Bestek X', armaturenboek:'Armaturenboek Y'});
  is('bestek en armaturenboek worden samen "de documenten"', twee.rest[1],
    'Op basis van de documenten **Bestek X en Armaturenboek Y** maken wij een armaturenpropositie die aansluit op de gevraagde offerte.');
  is('het armaturenboek in de disclaimer', twee.rest.some(r => r.includes('afwijken van de armaturen in het document **Armaturenboek Y** of')), true);

  const gemengd = blad('vergelijking', {bestek:'Bestek X', email:'Offerte hal 2'});
  is('twee soorten bronnen: de opsomming op de regel onder de vraag',
    [gemengd.vraag.endsWith('vastgelegd in:'), gemengd.slot],
    [true, 'het document **Bestek X** en de e-mail met als onderwerp **“Offerte hal 2”**']);

  const niets = blad('lichtberekening', {});
  is('zonder bronnen: geen slotzin en geen plaatshouder',
    [niets.vraag, niets.slot, niets.rest[1]],
    ['Het opstellen van een lichtplan voor **Kantoor Weena.**', '',
     'Wij ontwikkelen een lichtconcept dat aansluit op het gevraagde lichtplan. Dit concept voldoet aan de actuele norm NEN-EN 12464-1:2021.']);
  is('alleen een lege projectnaam is nog een open veld', b.briefingOpenVelden({}), ['projectnaam']);
  /* een project van vóór de soort opdracht (de railtool kende hem niet) is een
     lichtberekening, zoals het paneel hem dan ook toont */
  is('zonder soort: een lichtberekening', b.briefInhoud({proj:'X'}).vraag[0].t, 'Het opstellen van een lichtplan voor ');

  /* De tekst zelf aanpassen (oktober 2026): het tekstvak begint met de standaardtekst
     (briefTekst) en de pagina leest hem terug (briefUitTekst). Heen en terug moet elke
     standaardtekst dezelfde regels met dezelfde afstanden opleveren, en een onveranderde
     tekst is gewoon de standaard. */
  const vlak = inh => [].concat(
    (inh.vraagDelen || [inh.vraag].concat(inh.vraagSlot.length ? [inh.vraagSlot] : [])).map(d => ['vraag', b.briefSegTekst(d)]),
    ...inh.blokken.map(x => x.k === 'bullets'
      ? x.items.map((it, i) => [i ? 'regel' : x.voor, 'bullet', typeof it === 'string' ? it : b.briefSegTekst(it)])
      : [[x.voor, x.k === 'kop' || x.k === 'kopklein' ? x.k : 'tekst', x.t || b.briefSegTekst(x.s)]]));
  const gevallen = [['lichtberekening', {bestek:'Bestek E-01', tekeningen:'Tekening E-01\nTekening E-02'}],
    ['lichtberekening', {}], ['vergelijking', {email:'Aanvraag verlichting kantoor'}],
    ['vergelijking', {bestek:'Bestek X', armaturenboek:'Armaturenboek Y'}], ['vergelijking', {bestek:'Bestek X', email:'Offerte hal 2'}]];
  is('heen en terug: elke standaardtekst geeft dezelfde regels en afstanden',
    gevallen.map(([soort, v]) => { const i = b.briefInhoud(Object.assign({soort, proj:'Kantoor Weena'}, v));
      return JSON.stringify(vlak(b.briefUitTekst(b.briefTekst(i)))) === JSON.stringify(vlak(i)); }),
    gevallen.map(() => true));
  const k0 = {soort:'lichtberekening', proj:'Kantoor Weena', bestek:'Bestek E-01'};
  const std = b.briefInhoud(k0), stdTekst = b.briefTekst(std);
  is('onveranderd, uit of leeg: de standaard', [
    b.briefIntroInhoud(Object.assign({}, k0, {briefEigen:true, briefTekst:stdTekst})) === null,
    JSON.stringify(b.briefIntroInhoud(Object.assign({}, k0, {briefEigen:true, briefTekst:stdTekst}))) === JSON.stringify(std),
    JSON.stringify(b.briefIntroInhoud(Object.assign({}, k0, {briefEigen:false, briefTekst:'iets anders'}))) === JSON.stringify(std),
    JSON.stringify(b.briefIntroInhoud(Object.assign({}, k0, {briefEigen:true, briefTekst:'  \n \n'}))) === JSON.stringify(std)],
    [false, true, true, true]);
  is('de standaardtekst zoals hij in het tekstvak staat', stdTekst.split('\n').slice(0, 4),
    ['Het opstellen van een lichtplan voor **Kantoor Weena.** Dit plan dient gebaseerd te zijn op de uitgangspunten zoals vastgelegd in het document:',
     '**Bestek E-01**', '', '**Wat wij bieden:**']);
  /* aangepast: een regel in de vraag erbij, een kopje met een opsomming erbij, de laatste
     opsommingsregel weg */
  const aangepast = stdTekst.replace('**Bestek E-01**', '**Bestek E-01**\nDe ruimte wordt in fases opgeleverd.')
    .replace(/\n- Ondersteuning[^\n]*/, '') + '\n\n**Planning:**\n- Fase 1 in **maart**\n- Fase 2 in mei';
  const uit = vlak(b.briefIntroInhoud(Object.assign({}, k0, {briefEigen:true, briefTekst:aangepast})));
  is('een aangepaste tekst: wat erbij kwam staat erin, met de afstanden uit het ontwerp', [
    uit.filter(r => r[0] === 'vraag').map(r => r[1]).slice(1),
    uit.filter(r => r[1] === 'bullet').length, uit.slice(-3)],
    [['**Bestek E-01**', 'De ruimte wordt in fases opgeleverd.'], 4,
     [['naWit', 'kop', 'Planning:'], ['naKop', 'bullet', 'Fase 1 in **maart**'], ['regel', 'bullet', 'Fase 2 in mei']]]);
  is('vet: spaties buiten de tekens, een ** zonder partner blijft staan', [
    b.briefSegTekst([{t:'het document '}, {t:' X ', v:true}, {t:'.'}]),
    JSON.stringify(b.briefTekstSeg('prijs **excl. btw')), JSON.stringify(b.briefTekstSeg('**A** en **B**'))],
    ['het document  **X** .', JSON.stringify([{t:'prijs **excl. btw'}]), JSON.stringify([{t:'A', v:true}, {t:' en '}, {t:'B', v:true}])]);
  is('een opsomming direct onder een kopje, en een kopje in hoofdletters is het kleine', vlak(b.briefUitTekst('Vraag\n\n**Let op:**\n- a\n\n**DISCLAIMER:**\nTekst')).slice(1),
    [['naBlok', 'kop', 'Let op:'], ['naKop', 'bullet', 'a'], ['naWit', 'kopklein', 'DISCLAIMER:'], ['naDisclaimer', 'tekst', 'Tekst']]);
  is('een eigen tekst: alleen een [projectnaam] die er nog staat telt als open veld', [
    b.briefingOpenVelden({briefEigen:true, briefTekst:'Het plan voor [projectnaam].'}),
    b.briefingOpenVelden({briefEigen:true, briefTekst:'Het plan voor de hal.'}),
    b.briefingOpenVelden({briefEigen:false, briefTekst:'Het plan voor de hal.'})], [['projectnaam'], [], ['projectnaam']]);
}

/* ============== armaturen uit een Excel-lijst: armaturen-excel.js ============== */
{
  /* Het armaturenboek en de railtool lezen een Excel-lijst in: kolom A de code, F het
     totale aantal, I de artikelcode(s), J de omschrijving(en), L de opmerking. De naam
     komt uit de catalogus zoals bij intypen; de omschrijving uit de lijst is de controle,
     en wijkt hij af dan kiest de gebruiker. Accessoires staan op de regel van hun
     armatuur, met een + ertussen. */
  console.log('Excel-lijst inlezen');
  const xl = await laadUit('armaturen-excel.js',
    ['excelRijen', 'csvRijen', 'EXCEL_KOLOM', 'enkel', 'EXCEL_KOPWOORD', 'excelArmatuurRegels', 'excelDelen',
     'excelVergelijk', 'woordVerschil'],
    snijUit(readFileSync(join(root, 'armatuur-rij.js'), 'utf8'), 'catalogusNaam'));
  const venster = {};
  new Function('window', readFileSync(join(root, 'catalogus-data.js'), 'utf8'))(venster);
  const CAT = venster.CATALOGUS;

  /* tools/proef-armaturen.xlsx, gemaakt met openpyxl (tools/maak-proef-armaturen.py) in
     de opmaak van de lijst die inside sales zelf maakt: drie kopregels, aantallen per
     ruimte en een totaal, tekst in de cel zelf (inlineStr), een getal als artikelcode,
     opgemaakte tekst in één cel, een tussenkop, accessoires met een +, regels met alleen
     een 0 in de totaalkolom, en een tweede blad */
  const rijen = await xl.excelRijen(new Uint8Array(readFileSync(join(root, 'tools/proef-armaturen.xlsx'))));
  is('de proeflijst: twintig rijen, kolom A op plek 0, F op 5 en I op 8 (een getal blijft zoals het staat)',
    [rijen.length, rijen[3][0], rijen[3][1], rijen[3][5], rijen[3][8], rijen[3].slice(2, 5)], [20, 'A', '12', '12', '1092379', ['', '', '']]);
  const regels = xl.excelArmatuurRegels(rijen);
  const mondial120 = CAT['1092379'], dura = CAT['1084459-SN'];
  const NOOD = 'Pragmalux Noodmodule Kit t.b.v. Panelen & Downlights 3 uur met autotest';
  const DRIVER = 'Philips Driver Xitanium 20W/m 300mA 44V DS I 230V incl. DC kabel';
  const r = (rij, code, artikelcode, omschrijving, aantal = 0, opmerking = '', codes = [artikelcode]) =>
    ({rij, code, artikelcode, omschrijving, codes, aantal, opmerking});
  is('de proeflijst: kopregels, tussenkop, nullen en het tweede blad tellen niet; aantal uit F, opmerking uit L', regels, [
    r(4, 'A', '1092379', mondial120, 12),
    r(5, 'B', '1084459-SN', dura.replace('1uur', '3uur'), 4, 'Niet IK10'),
    r(6, 'C', '9999999', 'Eigen armatuur & zo', 2, 'via de leverancier'),
    r(7, 'D', '1047515', ''),
    r(9, 'E', '8888888', ''),
    r(10, 'F', '1092409', 'Pragmalux LED Downlight Mondial IP54 platte frame alu wit Ø132 buitenmaat - gatmaat Ø120'),
    r(11, 'G', '1092416', CAT['1092416']),
    r(12, 'H', '1000947-OS + 1000282', CAT['1000947-OS'] + ' + ' + NOOD, 8, '', ['1000947-OS', '1000282']),
    r(13, 'K', 'WS1046761 + 9322219-300 + 1000282', CAT['WS1046761'] + ' + ' + DRIVER + ' + ' + NOOD, 4, '',
      ['WS1046761', '9322219-300', '1000282']),
    r(14, 'M', '1084459-S+1047515', CAT['1084459-S'] + ' + ' + CAT['1047515'], 6, '', ['1084459-S', '1047515']),
    r(15, 'S', 'Special', 'DLC - volledige eigen naam special', 3)]);
  /* per artikel, het armatuur en zijn accessoires apart */
  const perArtikel = regels.map(x => xl.excelDelen(x, CAT).map(d => d.artikelcode + ' ' + xl.excelVergelijk(d, CAT).soort).join(' + '));
  is('per artikel: gelijk, anders, niet in de catalogus, zonder omschrijving, geen van beide', perArtikel,
    ['1092379 gelijk', '1084459-SN anders', '9999999 excel', '1047515 catalogus', '8888888 leeg', '1092409 gelijk', '1092416 gelijk',
     '1000947-OS gelijk + 1000282 excel', 'WS1046761 gelijk + 9322219-300 excel + 1000282 excel',
     '1084459-S gelijk + 1047515 gelijk', 'Special excel']);
  is('een verschil geeft beide omschrijvingen; zonder verschil de naam uit de catalogus',
    [xl.excelVergelijk(regels[1], CAT), xl.excelVergelijk(regels[0], CAT), xl.excelVergelijk(regels[2], CAT), xl.excelVergelijk(regels[3], CAT)],
    [{soort:'anders', catalogus:dura, excel:dura.replace('1uur', '3uur')}, {soort:'gelijk', naam:mondial120},
     {soort:'excel', naam:'Eigen armatuur & zo'}, {soort:'catalogus', naam:CAT['1047515']}]);
  /* "1 op 1": een hoofdletter of een leesteken is een verschil, een spatie niet */
  is('gelijk is letterlijk, op spaties na',
    ['ip54', 'IP54,', ' IP54  '].map(w => xl.excelVergelijk({artikelcode:'1092379', omschrijving:mondial120.replace('IP54', w)}, CAT).soort),
    ['anders', 'anders', 'gelijk']);

  /* Het knippen van J. Niet elke + is een grens: "+Osram Driver" en "2-CCT +
     bewegingssensor" horen bij de naam van het armatuur. */
  const knip = (codes, oms) => xl.excelDelen({codes, omschrijving: oms}, CAT).map(d => d.omschrijving);
  const sigma = CAT['1000947-OS'], duraS = CAT['1084459-S'], luna = CAT['1047515'];
  is('de + in een naam uit de catalogus is geen grens', [knip(['1000947-OS', '1000282'], sigma + ' + ' + NOOD),
    knip(['1084459-S', '1047515'], duraS + ' + ' + luna)], [[sigma, NOOD], [duraS, luna]]);
  /* De catalogus kent het armatuur niet: dan de knip met de grenzen het verst naar achteren */
  is('onbekend: de grenzen zo ver mogelijk naar achteren', knip(['9999999', '8888888'], 'Lamp + sensor + Driver X'),
    ['Lamp + sensor', 'Driver X']);
  /* De omschrijving van het armatuur wijkt af (3uur): dan nog wint de knip die er het minst van verschilt */
  is('een afwijkende naam knipt toch goed', knip(['1084459-SN', '1047515'], dura.replace('1uur', '3uur') + ' + ' + luna),
    [dura.replace('1uur', '3uur'), luna]);
  is('minder stukken dan codes: de laatste blijft leeg; één code: niets geknipt',
    [knip(['1000947-OS', '1000282'], sigma), knip(['1084459-S'], duraS + ' + ' + luna)], [[sigma, ''], [duraS + ' + ' + luna]]);
  /* het aantal uit F */
  is('het aantal: een getal, ook als tekst of met een komma; leeg, 0 of tekst is 0',
    ['5', '8.0', '2,6', '', '0', 'n.t.b.', '-3'].map(f => {
      const rij = []; rij[0] = 'A'; rij[5] = f; rij[8] = '1092379'; return xl.excelArmatuurRegels([rij])[0].aantal; }),
    [5, 8, 3, 0, 0, 0, 0]);

  /* wat de gebruiker gemarkeerd ziet */
  const anders = ([a, b]) => [a.filter(w => !w.mee).map(w => w.w), b.filter(w => !w.mee).map(w => w.w)];
  is('het verschil per woord: alleen 1uur tegen 3uur', anders(xl.woordVerschil(dura, dura.replace('1uur', '3uur'))), [['1uur'], ['3uur']]);
  is('een woord erbij, eraf en anders', [anders(xl.woordVerschil('a b c', 'a x b c')), anders(xl.woordVerschil('a b c d', 'a c d')),
    anders(xl.woordVerschil('LED 12W wit', 'LED 18W  wit'))], [[[], ['x']], [['b'], []], [['12W'], ['18W']]]);

  /* Zoals Excel zelf schrijft: tekst in een gedeelde lijst (sharedStrings.xml), opgemaakte
     tekst in stukken (<r>), de uitspraakhulp (<rPh>) die er niet bij hoort, een formule met
     zijn uitkomst, en een eerste blad dat niet sheet1.xml heet - Excel houdt de bestandsnaam
     als je een blad naar voren sleept. Half ingepakt, half niet. */
  const maakZip = (delen) => {
    const lokaal = [], centraal = []; let plek = 0;
    for(const [naam, tekst, pak] of delen){
      const n = Buffer.from(naam), ruw = Buffer.from(tekst, 'utf8'), data = pak ? deflateRawSync(ruw) : ruw;
      const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(pak ? 8 : 0, 8);
      l.writeUInt32LE(data.length, 18); l.writeUInt32LE(ruw.length, 22); l.writeUInt16LE(n.length, 26);
      const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6);
      c.writeUInt16LE(pak ? 8 : 0, 10); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(ruw.length, 24);
      c.writeUInt16LE(n.length, 28); c.writeUInt32LE(plek, 42);
      lokaal.push(l, n, data); centraal.push(c, n); plek += 30 + n.length + data.length;
    }
    const cd = Buffer.concat(centraal), e = Buffer.alloc(22);
    e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(delen.length, 8); e.writeUInt16LE(delen.length, 10);
    e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(plek, 16);
    return new Uint8Array(Buffer.concat([...lokaal, cd, e]));
  };
  const S = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const zip = maakZip([
    ['xl/workbook.xml', '<workbook ' + S + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
      + '<sheet name="Lijst" sheetId="3" r:id="rId3"/><sheet name="Oud" sheetId="1" r:id="rId1"/></sheets></workbook>', true],
    ['xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Type="x/worksheet" Target="worksheets/sheet1.xml"/>'
      + '<Relationship Id="rId3" Type="x/worksheet" Target="worksheets/sheet3.xml"/></Relationships>', false],
    ['xl/sharedStrings.xml', '<sst ' + S + ' count="5" uniqueCount="5">'
      + '<si><t>Code</t></si><si><t>Artikelcode</t></si><si><t>Omschrijving</t></si>'
      + '<si><r><t xml:space="preserve">Downlight </t></r><r><rPr><b/></rPr><t>Mondial</t></r>'
      + '<rPh sb="0" eb="1"><t>X</t></rPh><t xml:space="preserve"> &amp; frame</t></si>'
      + '<si><t>A1</t></si><si><t xml:space="preserve">Niet IK10 </t></si></sst>', true],
    ['xl/worksheets/sheet1.xml', '<worksheet ' + S + '><sheetData><row r="1"><c r="I1" t="inlineStr"><is><t>FOUT</t></is></c>'
      + '<c r="J1" t="inlineStr"><is><t>het verkeerde blad</t></is></c></row></sheetData></worksheet>', true],
    ['xl/worksheets/sheet3.xml', '<worksheet ' + S + '><sheetData>'
      + '<row r="2" spans="1:10"><c r="A2" t="s"><v>0</v></c><c r="I2" t="s"><v>1</v></c><c r="J2" t="s"><v>2</v></c></row>'
      + '<row r="3"><c r="A3" t="s" s="1"><v>4</v></c><c r="B3" s="2"><v>3</v></c><c r="C3"><v>4</v></c>'
      + '<c r="F3"><f>SUM(B3:E3)</f><v>7</v></c><c r="I3" s="1"><v>1092379</v></c><c r="J3" t="s"><v>3</v></c>'
      + '<c r="L3" t="s"><v>5</v></c></row>'
      + '<row r="5"><c r="A5" t="str"><f>A3&amp;"b"</f><v>A1b</v></c><c r="I5" t="str"><f>I3</f><v>1092379</v></c>'
      + '<c r="J5" t="s"><v>3</v></c></row>'
      + '</sheetData></worksheet>', false],
  ]);
  const leesFout = async bytes => { try{ await xl.excelRijen(bytes); return ''; }catch(err){ return err.message; } };
  is('de zip zoals Excel hem schrijft leest zonder fout', await leesFout(zip), '');
  const ex = await xl.excelRijen(zip).catch(() => []);
  is('zoals Excel schrijft: gedeelde tekst, stukken, formules, het eerste blad via de rels', xl.excelArmatuurRegels(ex), [
    {rij:3, code:'A1', artikelcode:'1092379', omschrijving:'Downlight Mondial & frame', codes:['1092379'], aantal:7, opmerking:'Niet IK10'},
    {rij:5, code:'A1b', artikelcode:'1092379', omschrijving:'Downlight Mondial & frame', codes:['1092379'], aantal:0, opmerking:''}]);
  is('een lege rij tussendoor blijft een lege rij', [ex.length, ex[0], ex[3]], [5, [], []]);
  /* een kapotte zip: de inhoudsopgave klopt, de ingepakte inhoud niet */
  const kapot = maakZip([['xl/workbook.xml', '<workbook/>', true]]);
  kapot.fill(0xFF, 30 + 'xl/workbook.xml'.length, 30 + 'xl/workbook.xml'.length + 4);
  is('geen zip, of een kapotte: een fout die iets zegt',
    [await leesFout(new Uint8Array(Buffer.from('Code;Artikelcode\nA;1092379\n'))), await leesFout(kapot)],
    ['dit is geen Excel-bestand (.xlsx)', 'het bestand is beschadigd']);

  /* een .csv zoals Excel hem opslaat: puntkomma's, aanhalingstekens, BOM, CRLF */
  const csv = '﻿Code;B;C;D;E;F;G;H;Artikelcode;Omschrijving\r\n'
    + 'A;;;;;;;;1092379;"Downlight; met ""puntkomma"""\r\n;;;;;;;;;\r\nB;;;;;;;;1047515;\r\n';
  is('een .csv met puntkomma\'s', xl.excelArmatuurRegels(xl.csvRijen(csv)), [
    {rij:2, code:'A', artikelcode:'1092379', omschrijving:'Downlight; met "puntkomma"', codes:['1092379'], aantal:0, opmerking:''},
    {rij:4, code:'B', artikelcode:'1047515', omschrijving:'', codes:['1047515'], aantal:0, opmerking:''}]);
  is('en een met komma\'s', xl.csvRijen('a,b,"c,d"\n1,2,3'), [['a', 'b', 'c,d'], ['1', '2', '3']]);
}


/* ============== de offerte (PDF): pdf-lezer.js en offerte-lezer.js ============== */
{
  /* Het armaturenboek leest de Distrilight-offerte in: de projectnaam uit "Uw
     Referentie", de installateur uit "Offerte aan", de CODE-regels en de artikelen
     eronder. Drie proefoffertes met dezelfde inhoud uit drie PDF-makers
     (tools/maak-proef-offerte.mjs): Chromium (Type0 met ToUnicode, de tekst per stuk,
     twee pagina's met de kop op beide), pdf-lib met Helvetica (geen ToUnicode, WinAnsi)
     en LibreOffice (het aantal in het midden van een rij van drie regels, de kop in het
     midden boven zijn kolom). Alle drie moeten hetzelfde opleveren. */
  console.log('\nde offerte (PDF) inlezen');
  const PDFLIB = require(join(root, 'vendor/pdf-lib.min.js'));
  const m = await laadUit('pdf-lezer.js',
    ['pdfOpdrachten', 'cmapTabel', 'PDF_WINANSI_HOOG', 'PDF_GLYPHNAMEN', 'pdfWinAnsi', 'pdfOpenen', 'pdfTekstLezen', 'pdfTekstRegels'],
    ['OFFERTE_MODULE', 'OFFERTE_CODE', 'OFFERTE_KOPWOORD', 'offerteCode', 'offerteKolommen', 'offerteKolomStart', 'offerteKop', 'offertePlak', 'offerteTabel', 'offerteBlokken', 'offerteArmaturen']
      .map(n => snijUit(readFileSync(join(root, 'offerte-lezer.js'), 'utf8'), n)).join('\n'),
    ['OFFERTE_MODULE', 'offerteCode', 'offerteKolommen', 'offerteKolomStart', 'offerteKop', 'offertePlak', 'offerteTabel', 'offerteBlokken', 'offerteArmaturen']);
  const venster = {};
  new Function('window', readFileSync(join(root, 'catalogus-data.js'), 'utf8'))(venster);
  const CAT = venster.CATALOGUS;

  /* de tekstlezer zelf: een pagina uit losse opdrachten en fonts, via een echte PDF
     die pdf-lib hier maakt */
  async function leesPdf(ops, fontsDict){
    const doc = await PDFLIB.PDFDocument.create();
    const page = doc.addPage([300, 200]);
    const ctx = doc.context;
    const fonts = {};
    Object.entries(fontsDict || {}).forEach(([k, v]) => { fonts[k] = ctx.register(ctx.obj(v)); });
    const res = ctx.obj({Font: ctx.obj(fonts)});
    page.node.set(PDFLIB.PDFName.of('Resources'), res);
    page.node.set(PDFLIB.PDFName.of('Contents'), ctx.register(ctx.stream(ops)));
    const bytes = await doc.save({useObjectStreams:false});
    return m.pdfTekstLezen(bytes, PDFLIB);
  }
  {
    /* Helvetica uit de standaardfonts: WinAnsi, breedtes uit het font zelf */
    const g = await leesPdf('BT /F1 10 Tf 1 0 0 1 20 100 Tm (Uw Referentie:) Tj 1 0 0 1 100 100 Tm (Boonman) Tj ( Goes) Tj 1 0 0 1 20 80 Tm [(Aan) -2000 (tal)] TJ 1 0 0 1 20 60.2 Tm (\\330 \\200 10,00) Tj ET',
      {F1: {Type:'Font', Subtype:'Type1', BaseFont:'Helvetica', Encoding:'WinAnsiEncoding', FirstChar:32, LastChar:33, Widths:[278, 278]}});
    const r = m.pdfTekstRegels(g.paginas[0].teksten);
    is('stukken met hun plaats: een stuk zonder breedte in het font krijgt de standaardbreedte, de regels van boven naar beneden',
      [g.paginas.length, g.paginas[0].teksten.length, r.map(x => x.cellen.map(c => c.tekst))],
      [1, 6, [['Uw Referentie:', 'Boonman Goes'], ['Aan', 'tal'], ['Ø € 10,00']]]);
    is('een gat van twee em in een TJ is een nieuwe cel; WinAnsi zonder ToUnicode: \\330 is Ø, \\200 is €', [r[1].cellen.length, r[2].cellen[0].tekst], [2, 'Ø € 10,00']);
  }
  {
    /* een gewoon font met /Differences, en Tc/Tw/Tz in de breedte */
    const g = await leesPdf('BT /F1 8 Tf 2 Tw 1 0 0 1 10 50 Tm (A B) Tj (\\001) Tj ET',
      {F1: {Type:'Font', Subtype:'TrueType', BaseFont:'Arial', FirstChar:1, LastChar:66, Widths:[500].concat(new Array(64).fill(250)).concat([700]),
            Encoding: {Type:'Encoding', Differences:[1, 'Oslash']}}});
    const t = g.paginas[0].teksten;
    /* A 250, spatie 250, B 700 duizendsten bij 8 pt = 9,6 pt, plus Tw 2 voor de spatie */
    is('/Differences: code 1 is Oslash; de woordafstand (Tw) telt mee in de breedte van een spatie', [t.map(x => x.tekst), Math.round((t[0].x2 - t[0].x) * 100) / 100], [['A B', 'Ø'], 9.6 + 2]);
  }
  {
    /* een Type0-font met ToUnicode en /W, twee bytes per teken, en een XObject met zijn eigen matrix */
    const doc = await PDFLIB.PDFDocument.create();
    const page = doc.addPage([300, 200]);
    const ctx = doc.context;
    const tu = ctx.register(ctx.stream('1 begincodespacerange <0000> <FFFF> endcodespacerange 2 beginbfchar <0013> <0030> <002F> <004C> endbfchar 1 beginbfrange <0014> <0016> <0031> endbfrange'));
    const cid = ctx.register(ctx.obj({Type:'Font', Subtype:'CIDFontType2', BaseFont:'X', DW:600, W: ctx.obj([0x13, ctx.obj([500, 500, 500, 500]), 0x2F, 0x2F, 800])}));
    const f = ctx.register(ctx.obj({Type:'Font', Subtype:'Type0', BaseFont:'X', Encoding:'Identity-H', DescendantFonts: ctx.obj([cid]), ToUnicode: tu}));
    const xo = ctx.register(ctx.stream('BT /F1 10 Tf 1 0 0 1 0 0 Tm <002F0014> Tj ET', {Type:'XObject', Subtype:'Form', BBox: ctx.obj([0, 0, 100, 100]), Matrix: ctx.obj([1, 0, 0, 1, 50, 20]), Resources: ctx.obj({Font: ctx.obj({F1: f})})}));
    page.node.set(PDFLIB.PDFName.of('Resources'), ctx.obj({Font: ctx.obj({F1: f}), XObject: ctx.obj({X1: xo})}));
    page.node.set(PDFLIB.PDFName.of('Contents'), ctx.register(ctx.stream('BT /F1 10 Tf 1 0 0 1 10 100 Tm <00130014> Tj ET q 2 0 0 2 0 0 cm /X1 Do Q')));
    const g = await m.pdfTekstLezen(await doc.save({useObjectStreams:false}), PDFLIB);
    const t = g.paginas[0].teksten;
    is('Type0 met ToUnicode en /W: twee bytes per teken, de breedte per code; het XObject met zijn matrix onder de cm, de tekst twee keer zo groot',
      t.map(x => [x.tekst, Math.round(x.x), Math.round(x.y), Math.round(x.x2), x.grootte]), [['01', 10, 100, 20, 10], ['L1', 100, 40, 126, 20]]);
  }
  {
    /* de grenzen van pdfTekstRegels: twee stukken aan weerskanten blijven twee cellen */
    const t = [{tekst:'Pragmalux paneel', x:160, y:50, x2:371, grootte:8}, {tekst:'8720391000930', x:372, y:50, x2:420, grootte:8}];
    is('aaneensluitend wordt één cel; met een kolomgrens ertussen niet', [m.pdfTekstRegels(t)[0].cellen.length, m.pdfTekstRegels(t, {grenzen:[370]})[0].cellen.length], [1, 2]);
  }

  /* de kop en de CODE-regels */
  is('een CODE-regel: zonder productcode en kort; het woord CODE gaat eraf; een tekstregel is het niet',
    [m.offerteCode('-', 'CODE A1'), m.offerteCode('-', 'CODE C - NV'), m.offerteCode('-', 'NV1'), m.offerteCode('-', 'LICHTLIJNEN'), m.offerteCode('', 'code b'),
     m.offerteCode('1000930', 'CODE A1'), m.offerteCode('-', 'Levering franco huis'), m.offerteCode('-', 'Pragmalux LED Paneel 60x60cm Sigma G2')],
    ['A1', 'C - NV', 'NV1', 'LICHTLIJNEN', 'b', null, null, null]);
  is('een LED-module van de lichtlijn aan zijn code', ['4090-L-HO', '3060-L-DA-HO', '40120-L-HO', '30120-L-DA-HO-NA', '1060-L-CCT', '1027692', '1005065-M', '4090-L-HO-X-Y-Z-Q-R'].map(c => m.OFFERTE_MODULE.test(c)),
    [true, true, true, true, true, false, false, false]);
  is('twee regels van een omschrijving: met een spatie, of zonder na een koppelteken in een woord',
    [m.offertePlak('3000K-', '3500K-4000K'), m.offertePlak('BØ226 -', 'GØ200-210'), m.offertePlak('wit', '7x2,5mm2'), m.offertePlak('', 'x')], ['3000K-3500K-4000K', 'BØ226 - GØ200-210', 'wit 7x2,5mm2', 'x']);
  const regel = (y, ...cellen) => ({y, grootte:8, cellen: cellen.map(([x, tekst]) => ({x, x2: x + tekst.length * 4, tekst, grootte:8, stukken:[{x, tekst}]}))});
  is('de kop: de waarde achter het label in dezelfde cel of in de cel ernaast (en niet verder); de installateur onder "Offerte aan" op dezelfde x',
    m.offerteKop([regel(500, [30, 'Offertenummer: 3127224'], [300, 'Offerte aan:']), regel(490, [30, 'Uw Referentie:'], [100, 'Boonman Goes'], [300, 'Intec Installatietechniek']), regel(480, [30, 'Offertedatum:'], [100, '15-12-2026'], [300, 'Kloosterweg 16'])]),
    {nummer:'3127224', datum:'15-12-2026', projectnaam:'Boonman Goes', installateur:'Intec Installatietechniek'});
  is('de kolommen uit de kopregel: een kopwoord dat met een ander in één cel kwam, op de x van zijn eigen stuk; zonder Productcode of Omschrijving geen kopregel',
    [m.offerteKolommen({cellen:[{x:40, x2:114, tekst:'Aantal Productcode', stukken:[{x:40, tekst:'Aantal'}, {x:70, tekst:'Productcode'}]}, {x:160, x2:208, tekst:'Omschrijving', stukken:[{x:160, tekst:'Omschrijving'}]}, {x:372, x2:384, tekst:'Ean', stukken:[{x:372, tekst:'Ean'}]}]}),
     m.offerteKolommen(regel(100, [40, 'Aantal'], [160, 'Omschrijving']))],
    [{aantal:40, productcode:70, omschrijving:160, ean:372}, null]);
  is('waar een kolom echt begint: de x waar de meeste cellen eronder beginnen, tot net voorbij de kop (LibreOffice zet de kop in het midden)',
    m.offerteKolomStart({aantal:31, productcode:67, omschrijving:256, ean:461}, [regel(90, [30, '1'], [58, '-'], [123, 'CODE A1']), regel(80, [58, '1000930'], [123, 'Pragmalux'], [439, '8720391000930']), regel(70, [30, '3'], [58, '1000480'], [123, 'Pragmalux'], [439, '8720391000480'])]),
    {aantal:31, productcode:58, omschrijving:123, ean:439});

  /* de drie proefoffertes: hetzelfde resultaat */
  const verwacht = {
    kop: {nummer:'3127224', datum:'15-12-2026', projectnaam:'Proefproject Goes', installateur:'Proef Installatietechniek B.V.'},
    blokken: ['A1:WSF1092393-PH-ST3×3', 'A2:WF1036357-ST3×3', 'B:1000930×12,4396326-900-GST3×12', 'C - NV:2028548-N×2', 'D:1029085-S×2', 'E:1000480×2',
              'LICHTLIJNEN:1027692×2,1027708×6,1027715×2,1027722×2,1006444×20,1044365×20,1088204×2,4090-L-HO×12,1006314×6,1005065-M×4', 'NV1:1036571×2'],
    armaturen: ['A1:WSF1092393-PH-ST3×3', 'A2:WF1036357-ST3×3', 'B:1000930×12+4396326-900-GST3×12', 'C - NV:2028548-N×2', 'D:1029085-S×2', 'E:1000480×2', 'LICHTLIJNEN:4090-L-HO×12', 'NV1:1036571×2'],
    overgeslagen: ['1027692', '1027708', '1027715', '1027722', '1006444', '1044365', '1088204', '1006314', '1005065-M'],
    /* de omschrijving woord voor woord tegen de catalogus: één wijkt af (Excl. Driver in
       de offerte, Excl. LED Driver in de catalogus), de rest is gelijk of staat er niet in */
    catalogus: {'WSF1092393-PH-ST3':'gelijk', 'WF1036357-ST3':'niet in de catalogus', '1000930':'anders', '4396326-900-GST3':'niet in de catalogus', '2028548-N':'gelijk', '1029085-S':'gelijk', '1000480':'gelijk', '4090-L-HO':'niet in de catalogus', '1036571':'gelijk'},
  };
  for(const [bestand, paginas] of [['tools/proef-offerte.pdf', 2], ['tools/proef-offerte-helvetica.pdf', 1], ['tools/proef-offerte-libreoffice.pdf', 2]]){
    const t0 = Date.now();
    const gelezen = await m.pdfTekstLezen(readFileSync(join(root, bestand)), PDFLIB);
    const tabel = m.offerteTabel(gelezen);
    const blokken = m.offerteBlokken(tabel.rijen);
    const arm = m.offerteArmaturen(blokken);
    const ms = Date.now() - t0;
    is(bestand + ': ' + paginas + ' pagina(s), de kop', [gelezen.paginas.length, tabel.kop], [paginas, verwacht.kop]);
    is(bestand + ': de blokken per CODE met de artikelen en hun aantal', blokken.map(b => b.code + ':' + b.rijen.map(r => r.artikelcode + '×' + r.aantal).join(',')), verwacht.blokken);
    is(bestand + ': de armaturen (het eerste artikel onder een CODE, de rest accessoire; bij de lichtlijnen alleen de module)',
      [arm.regels.map(r => r.code + ':' + r.delen.map(d => d.artikelcode + '×' + d.aantal).join('+')), arm.overgeslagen.map(r => r.artikelcode)], [verwacht.armaturen, verwacht.overgeslagen]);
    const cat = {};
    tabel.rijen.filter(r => verwacht.catalogus[r.artikelcode]).forEach(r => { const c = CAT[r.artikelcode.toUpperCase()]; cat[r.artikelcode] = c == null ? 'niet in de catalogus' : c === r.omschrijving ? 'gelijk' : 'anders'; });
    is(bestand + ': de omschrijving over regels en pagina\'s heen weer precies die van de catalogus', cat, verwacht.catalogus);
    is(bestand + ': de regels in de vorm van de Excel-lijst (rij, pagina, code, codes, omschrijving, aantal, opmerking)',
      [Object.keys(arm.regels[2]).sort(), arm.regels[2].codes, arm.regels[2].aantal, arm.regels[2].opmerking, arm.regels[2].delen[1].omschrijving.slice(0, 23)],
      [['aantal', 'artikelcode', 'code', 'codes', 'delen', 'omschrijving', 'opmerking', 'pagina', 'rij'], ['1000930', '4396326-900-GST3'], 12, '', 'Philips Driver Xitanium']);
    if(ms > 2000){ mis++; console.log('  MIS  ' + bestand + ' leest te traag: ' + ms + ' ms'); } else gedaan++;
  }
  /* wat geen offerte is */
  is('zonder tabelkop een duidelijke fout', await (async () => { try{ m.offerteTabel({paginas:[{teksten:[{tekst:'hallo', x:10, y:10, x2:30, grootte:8}]}]}); return 'gelezen'; }catch(e){ return e.message.slice(0, 11); } })(), 'de tabelkop');
  is('geen PDF, leeg, beveiligd: dezelfde meldingen als de werktekening',
    await Promise.all([m.pdfTekstLezen(new TextEncoder().encode('dit is tekst'), PDFLIB), m.pdfTekstLezen(new Uint8Array(0), PDFLIB), m.pdfTekstLezen(readFileSync(join(root, 'tools/proef-beveiligd.pdf')), PDFLIB)].map(p => p.then(() => 'gelezen', e => e.message.slice(0, 23)))),
    ['dit is geen PDF-bestand', 'het bestand is leeg', 'de PDF is beveiligd (te']);
  /* een rij vóór de eerste CODE en een tekstregel zonder artikel */
  is('rijen vóór de eerste CODE krijgen een lege code; een tekstregel zonder artikel telt niet; een blok zonder artikelen vervalt',
    m.offerteBlokken([{artikelcode:'1000930', omschrijving:'x', aantal:1}, {artikelcode:'-', omschrijving:'Levering franco', aantal:1}, {artikelcode:'-', omschrijving:'CODE B', aantal:1}, {artikelcode:'-', omschrijving:'CODE C', aantal:1}, {artikelcode:'1000480', omschrijving:'y', aantal:2}])
      .map(b => b.code + ':' + b.rijen.map(r => r.artikelcode).join(',')), [':1000930', 'C:1000480']);
}

/* ======================= railtool: ruimtes per tekenvlak ======================= */
{
  /* Eén ontwerp in meer ruimtes (twintig gelijke kantoren) is één tekenvlak met twintig
     ruimtes. Het invoerveld neemt een naam, een reeks of een lijst. */
  console.log('ruimtes');
  const r = await laadUit('index.html', ['ruimteNamen']);
  is('één naam is één ruimte', r.ruimteNamen('Kantoor 1'), ['Kantoor 1']);
  is('een reeks wordt uitgeschreven', r.ruimteNamen('Kantoor 1-4'), ['Kantoor 1', 'Kantoor 2', 'Kantoor 3', 'Kantoor 4']);
  is('ook met t/m, en voorloopnullen blijven', r.ruimteNamen('Spreekkamer 08 t/m 11'),
    ['Spreekkamer 08', 'Spreekkamer 09', 'Spreekkamer 10', 'Spreekkamer 11']);
  is('komma\'s scheiden namen', r.ruimteNamen('Kantine, Hal; Kantoor 2-3'), ['Kantine', 'Hal', 'Kantoor 2', 'Kantoor 3']);
  is('een aflopende of te lange reeks blijft één naam', [r.ruimteNamen('Kamer 5-2'), r.ruimteNamen('Gebouw 1-9999').length],
    [['Kamer 5-2'], 1]);
  is('leeg is niets', r.ruimteNamen('  , '), []);
}

/* ============ railtool: tekenen, DALI per tekenvlak, koude opbouw ============ */
{
  /* De echte tekenacties en de echte stuklijst uit index.html, met een eigen st. Oktober
     2026, de gebruiker: rail toevoegen aan een bocht, een T-splitsing vanaf een uiteinde,
     een aftakking op de hoek, elk segment kunnen weghalen, DALI per tekenvlak en een
     koude opbouw zonder montagemateriaal. */
  console.log('railtool: tekenen, DALI per tekenvlak, koude opbouw');
  const namen = ['computeBOM','propagate','edgesAt','armDir','node','other','edge','nodeType','nodeVariants','mTxt','activeP','activeL','eenFase','daliVan',
    'PCODES','LCODES','PCODES_DALI','LCODES_DALI','feedForNode','nodeSheet','CLRN','ruimteFactor','ruimtesVan','railFor','eLen','armMm','maten',
    'MM_3F','feedForEdge','visibleArmaturen','ARMATUREN','overigLijst','ADAPTERS_OVERIG','normalizeMountState','montageKeuzes',
    'computeMounts','montageVan','sheetEdges','nieuweMontage','pendelKabelkleur','MOUNTS','montageTekst','railStand','railNaam',
    'RAIL_SOORTEN','railSoort','projectRail','railVan','inbouw','railsInGebruik','heeft3F','heeft1F','railTag','metRail','railKleuren',
    'railVlakUit','materialenKop','kleurBijRails','PCODES_1F','KKT_1F','LCODES_1F','MM_1F','T_1F_NAAM','ADAPTERS_OVERIG_1F',
    'eAxis','rotCCW','dot','compMap','feedComp','feedNodeMag','validateFeeds','mergeCoincident','normalizeNode','normalizeAll',
    'RICHTINGEN','vrijeRichtingen','addSegFromNode','addTFromEnd','addStub','removeEdge','plusKeuzesPunt','plusKeuzesSegment',
    'reportData','railRegels','tStem','montageArtikelen','sheetNaden','afdekplaat','afdekRegel'];
  const r = await laadUit('index.html', namen,
    'let st; let hist=[], hIdx=-1; let startKlaar=false; function snap(){} function refresh(){} function bouwKeuzeRijen(){} function zetSt(s){ st=s; } function huidig(){ return st; }\n'
    + snijUit(readFileSync(join(root, 'armatuur-rij.js'), 'utf8'), 'armAccessoires'), ['zetSt', 'huidig']);
  /* een tekening: punten [x,y] in cm, lijnen tussen punt-indexen; alles op tekenvlak s1 tenzij anders */
  const leeg = () => ({color:'wit', dali:false, rail:'3fase', profiel:'opbouw', use4m:false, nodes:[], edges:[], feeds:[], angles:{},
    armaturen:{}, overig:{}, montage:{}, ruimtes:{}, railVlak:{}, sheets:[{id:'s1', name:'Tekenvlak 1'}], sheet:'s1', nid:1, eid:1});
  function teken(s, pts, ln, sh = 's1'){
    const basis = s.nid;
    pts.forEach(([x, y]) => s.nodes.push({id:'n' + (s.nid++), x, y, s:sh}));
    ln.forEach(([a, b]) => s.edges.push({id:'e' + (s.eid++), a:'n' + (basis + a), b:'n' + (basis + b)}));
    return s;
  }
  const vierkant = () => teken(leeg(), [[0,0],[300,0],[300,200],[0,200]], [[0,1],[1,2],[2,3],[3,0]]);
  const op = (x, y) => r.huidig().nodes.find(n => n.x === x && n.y === y);
  const soort = (x, y) => { const n = op(x, y); return n ? r.nodeType(n.id) : 'weg'; };
  const segTussen = (a, b) => r.huidig().edges.find(e => [e.a, e.b].sort().join() === [op(...a).id, op(...b).id].sort().join());
  const pijlen = rij => rij.knoppen.map(k => k.s).join('');

  /* een vierkant: aan elke hoek kan rail bij, en elke zijde kan weg */
  r.zetSt(vierkant());
  is('vierkant: elke hoek heeft twee vrije kanten', ['0,0','300,0','300,200','0,200'].map(k => r.vrijeRichtingen(op(...k.split(',').map(Number)).id).length), [2, 2, 2, 2]);
  is('plusje bij een bocht: aftakking, de bocht wordt een T-stuk', r.plusKeuzesPunt(op(0,0).id).map(x => x.label + ' ' + pijlen(x)),
    ['Aftakking, de bocht wordt een T-stuk ←↑']);
  r.addSegFromNode(op(0,0).id, {x:0, y:-1});
  is('rail aan een bocht: de bocht wordt een T-stuk, met een uiteinde 1 m verder', [soort(0,0), soort(0,-100), r.huidig().edges.length], ['t', 'end', 5]);
  is('plusje bij dat T-stuk: alleen nog de vrije kant, het wordt een kruis', r.plusKeuzesPunt(op(0,0).id).map(x => x.label + ' ' + pijlen(x)),
    ['Aftakking, het T-stuk wordt een kruis ←']);
  r.addSegFromNode(op(0,0).id, {x:-1, y:0});
  is('en dan een kruis, zonder vrije kant meer', [soort(0,0), r.vrijeRichtingen(op(0,0).id).length], ['cross', 0]);

  r.zetSt(vierkant());
  r.removeEdge(segTussen([0,0], [300,0]).id);
  is('een zijde van een vierkant weg: een U met twee uiteinden', [r.huidig().edges.length, soort(0,0), soort(300,0), soort(0,200), soort(300,200)],
    [3, 'end', 'end', 'corner', 'corner']);

  /* Onderdelen in de tekening, per tekenvlak (oktober 2026, de gebruiker: "hij laat niet de
     rails meter zien en de koppelstukken"): ook de rails per segment en de elektrische
     koppelstukken, tussen de nummers aan de uiteinden. De U uit haar voorbeeld: 2 m, 8 m, 2 m. */
  {
    const u = teken(leeg(), [[0,0],[0,200],[800,200],[800,0]], [[0,1],[1,2],[2,3]]);
    u.feeds = [{kind:'node', node:'n4', side:'R'}];
    r.zetSt(u);
    const regels = r.reportData().sheets[0].legend.map(l => [l.nr, l.tr, l.name, l.aantal].join(' | '));
    is('U van 2 m, 8 m en 2 m: de onderdelen, dan per segment de rails en de koppelstukken', regels,
      ['1 | 1 | Eindkap Wit | 1', '2 | 1 | Aansluitstuk R Wit | 1', '3 | 1 | Bocht Binnen Wit | 1', '4 | 1 | Bocht Binnen Wit | 1',
       '1\u20133 | 1 | Rail 2m Wit | 1', '2\u20134 | 1 | Rail 2m Wit | 1',
       '3\u20134 | 1 | Rail 3m Wit | 2', '3\u20134 | 1 | Rail 2m Wit | 1', '3\u20134 | 1 | Elektrisch Koppelstuk Wit | 2']);
    /* Daarna de gebruiker: "ik wil dat het artikeloverzicht per tekenvlak compleet is". Het
       montagemateriaal staat onderaan, zonder nummer en traject; per ruimte, zoals de rest. */
    const mt = o => Object.assign({wijze:'geen', sysOphang:false, sysOphangLen:'3', pendelKabelkleur:'zilver', pendelKabelLen:'3', ophangLen:'3'}, o);
    const onderaan = s => { r.zetSt(s); return r.reportData().sheets[0].legend.filter(l => l.nr === '').map(l => [l.name, l.aantal].join(' | ')); };
    u.montage = {s1:mt({wijze:'beugel'})};
    is('dezelfde U aan montagebeugels: 13 montagepunten, 13 beugels onderaan', onderaan(u), ['Plafond Montagebeugel Wit | 13']);
    u.montage = {s1:mt({wijze:'pendel'})};
    is('aan pendels: de losse sets (niet de pakken van tien) en de beugels met snelspanner', onderaan(u),
      ['Pendelset (bus Wit / kabel Zilver 3m), losse sets uit het 10-pack | 13', 'PRX 3-Fase Rail beugel en snelspanner Wit (excl. staalkabel) | 13']);
    const u1 = Object.assign(teken(leeg(), [[0,0],[0,200],[800,200],[800,0]], [[0,1],[1,2],[2,3]]), {rail:'1fase'});
    u1.feeds = [{kind:'node', node:'n4', side:'R'}]; u1.montage = {s1:mt({wijze:'pendel1flos', ophangLen:'5'})};
    is('1-fase U aan losse onderdelen: onder de twee koppelingen de lange beugel, verder de korte', onderaan(u1),
      ['Plafondklem + plafondkap excl. staalkabel Wit | 13', 'Ophangkabel 5m | 13', 'Snelspanner | 13', 'Ophangbeugel kort | 11',
       'Ophangbeugel lang (steun onder de koppeling) | 2']);
    /* de afdekplaat van de inbouwrail direct onder zijn onderdeel, als vervolgregel */
    const ui = Object.assign(teken(leeg(), [[0,0],[0,200],[800,200],[800,0]], [[0,1],[1,2],[2,3]]), {rail:'1fase', profiel:'inbouw', color:'zwart'});
    ui.feeds = [{kind:'node', node:'n4', side:'R'}, {kind:'edge', edge:'e2', side:'R'}]; r.zetSt(ui);
    is('1-fase inbouw: onder het aansluitstuk, de bochten en de middenvoeding hun afdekplaat',
      r.reportData().sheets[0].legend.filter(l => !/^(Inbouwrail|Elektrisch Koppelstuk) /.test(l.name)).map(l => [l.nr, l.name, l.aantal].join(' | ') + (l.vervolg ? ' (vervolg)' : '')),
      ['1 | Eindkap Zwart | 1', '2 | Aansluitstuk R Zwart | 1', ' | Afdekplaat inbouwrail eindvoeding Zwart | 1 (vervolg)',
       '3 | Bocht Binnen Zwart | 1', ' | Afdekplaat inbouwrail tussenkoppeling Zwart | 1 (vervolg)',
       '4 | Bocht Binnen Zwart | 1', ' | Afdekplaat inbouwrail tussenkoppeling Zwart | 1 (vervolg)',
       '5 | Middenvoeding Zwart | 1', ' | Afdekplaat inbouwrail tussenkoppeling Zwart | 1 (vervolg)']);
    /* Wat per tekenvlak in de tabel staat, telt over alle tekenvlakken (maal hun ruimtes)
       op tot wat er in Bestelgegevens staat - alles, behalve wat bij het hele project hoort:
       het buiggereedschap, de armaturen met hun accessoires en de losse adapters. De
       pendelsets staan per tekenvlak als losse sets; in Bestelgegevens zijn dat pakken van
       tien voor alle tekenvlakken samen. */
    const mis = [];
    const H = () => teken(leeg(), [[0,0],[0,200],[0,400],[300,0],[300,200],[300,400]], [[0,1],[1,2],[3,4],[4,5],[1,4]]);
    const tekeningen = {
      'H aan montagebeugels': () => Object.assign(H(), {montage:{s1:mt({wijze:'beugel'})}}),
      'U met 4 m, systeemplafond met ophangset': () => Object.assign(teken(leeg(), [[0,0],[0,250],[1150,250],[1150,0]], [[0,1],[1,2],[2,3]]),
        {use4m:true, montage:{s1:mt({wijze:'sys', sysOphang:true, sysOphangLen:'6'})}}),
      'twee vlakken aan dezelfde pendels, een voor drie ruimtes': () => {
        const s = teken(leeg(), [[0,0],[0,200],[800,200],[800,0]], [[0,1],[1,2],[2,3]]);
        s.sheets.push({id:'s2', name:'Tekenvlak 2'}); teken(s, [[0,0],[1730,0],[1730,300]], [[0,1],[1,2]], 's2');
        s.ruimtes = {s2:['Kantoor 1', 'Kantoor 2', 'Kantoor 3']}; s.montage = {s1:mt({wijze:'pendel'}), s2:mt({wijze:'pendel'})}; return s; },
      'zwart DALI kruis aan pendels met zwarte kabel': () => Object.assign(teken(leeg(), [[0,0],[500,0],[1000,0],[500,-450],[500,630]], [[0,1],[1,2],[1,3],[1,4]]),
        {color:'zwart', dali:true, montage:{s1:mt({wijze:'pendel', pendelKabelkleur:'zwart', pendelKabelLen:'5'})}}),
      '1-fase U aan losse onderdelen': () => Object.assign(teken(leeg(), [[0,0],[0,200],[1150,200],[1150,0]], [[0,1],[1,2],[2,3]]),
        {rail:'1fase', montage:{s1:mt({wijze:'pendel1flos', ophangLen:'3'})}}),
      '1-fase H aan ophangsets, voor twee ruimtes': () => Object.assign(H(), {rail:'1fase', color:'zwart', ruimtes:{s1:['A', 'B']}, montage:{s1:mt({wijze:'pendel1f', ophangLen:'1,5'})}}),
      '1-fase inbouw H met middenvoeding, voor vier ruimtes': () => Object.assign(H(), {rail:'1fase', profiel:'inbouw', color:'zwart', ruimtes:{s1:['1', '2', '3', '4']},
        feeds:[{kind:'node', node:'n1', side:'L'}, {kind:'edge', edge:'e5', side:'R'}]}),
    };
    for(const [naam, maak] of Object.entries(tekeningen)){
      r.zetSt(maak());
      const D = r.reportData(), opTekening = {};
      D.sheets.forEach(sh => sh.legend.forEach(l => {
        opTekening[l.art] = (opTekening[l.art] || 0) + l.aantal * r.ruimteFactor(sh.id); }));
      const pak = c => /^Pendelset 10-pack .*\(voor (\d+) punten\)$/.exec((D.B.items[c] || {}).name || '');
      const telTabel = {}, telBestel = {};
      Object.entries(opTekening).forEach(([c, n]) => { telTabel[c] = pak(c) ? Math.ceil(n / 10) + ' pakken voor ' + n : n; });
      Object.entries(D.B.items).filter(([c, it]) => !it.isArm && c !== r.PCODES.buigtool)
        .forEach(([c, it]) => { telBestel[c] = pak(c) ? it.qty + ' pakken voor ' + pak(c)[1] : it.qty; });
      if(JSON.stringify(Object.entries(telTabel).sort()) !== JSON.stringify(Object.entries(telBestel).sort()))
        mis.push(naam + ': ' + JSON.stringify(telTabel) + ' tegen ' + JSON.stringify(telBestel));
      /* en de tekening heeft ook echt iets onder de genummerde onderdelen */
      if(!D.sheets.some(sh => sh.legend.some(l => l.nr === ''))) mis.push(naam + ': geen montagemateriaal of afdekplaat');
    }
    is('per tekenvlak opgeteld = Bestelgegevens (alles behalve buiggereedschap, armaturen en adapters, zeven tekeningen)', mis, []);
  }

  /* een H: de dwarsbalk weg geeft twee trajecten, en de middenvoeding op die balk vervalt */
  const h = teken(leeg(), [[0,0],[0,200],[0,400],[300,0],[300,200],[300,400]], [[0,1],[1,2],[3,4],[4,5],[1,4]]);
  r.zetSt(h); const balk = segTussen([0,200], [300,200]);
  h.feeds = [{kind:'edge', edge:balk.id, side:'R'}];
  is('een H: twee T-stukken', [soort(0,200), soort(300,200), r.compMap().count], ['t', 't', 1]);
  r.removeEdge(balk.id);
  is('dwarsbalk weg: twee rechte rails, twee trajecten, de voeding op de balk weg', [r.huidig().edges.length, r.compMap().count, r.huidig().feeds.length, soort(0,200)],
    [2, 2, 0, 'weg']);

  /* een T: een helft van de balk weg maakt er een bocht van; de voeding op het punt blijft */
  const tv = teken(leeg(), [[0,0],[200,0],[400,0],[200,200]], [[0,1],[1,2],[1,3]]);
  r.zetSt(tv); tv.feeds = [{kind:'node', node:op(200,0).id, side:'R'}];
  r.removeEdge(segTussen([0,0], [200,0]).id);
  is('helft van de T-balk weg: een bocht, de voeding blijft op dat punt', [soort(200,0), soort(0,0), r.huidig().feeds.map(f => f.node === op(200,0).id)], ['corner', 'weg', [true]]);
  r.removeEdge(segTussen([200,0], [400,0]).id);
  is('nog een weg: een rechte rail, de voeding op het uiteinde (aansluitstuk)', [r.huidig().edges.length, soort(200,0), r.huidig().feeds.length], [1, 'end', 1]);
  r.removeEdge(r.huidig().edges[0].id);
  is('het laatste segment blijft staan', r.huidig().edges.length, 1);

  /* een kruis: twee armen weg in een lijn blijft een rechte doorloop, één segment */
  const kr = teken(leeg(), [[0,0],[100,0],[200,0],[100,-100],[100,100]], [[0,1],[1,2],[3,1],[1,4]]);
  r.zetSt(kr); r.removeEdge(segTussen([100,-100], [100,0]).id); r.removeEdge(segTussen([100,0], [100,100]).id);
  is('kruis min twee armen: één segment van 2 m', [r.huidig().edges.length, r.eLen(r.huidig().edges[0])], [1, 200]);

  /* een T-splitsing vanaf een uiteinde, ook als daar de voeding zit */
  const lijn = teken(leeg(), [[0,0],[0,300]], [[0,1]]);
  r.zetSt(lijn); lijn.feeds = [{kind:'node', node:op(0,0).id, side:'R'}];
  const kp = r.plusKeuzesPunt(op(0,0).id);
  is('plusje bij een uiteinde: verlengen/afslaan en een T-splitsing', kp.map(x => x.label + ' ' + pijlen(x)),
    ['Verlengen of afslaan →←↑', 'T-splitsing ┬']);
  kp[1].knoppen[0].doe();
  is('T-splitsing: het uiteinde wordt een T, 1 m naar beide kanten, de voeding blijft', [soort(0,0), soort(-100,0), soort(100,0), r.huidig().feeds.length],
    ['t', 'end', 'end', 1]);

  /* het plusje op een segment: in het midden, of op de hoek waar die kant vrij is */
  r.zetSt(vierkant());
  const ks = r.plusKeuzesSegment(segTussen([0,0], [300,0]).id);
  is('plusje op een zijde: midden of op de hoek', ks.map(x => x.label + ' ' + pijlen(x)),
    ['In het midden ↑↓', 'Op de hoek links ↑', 'Op de hoek rechts ↑']);
  ks[1].knoppen[0].doe();
  is('aftakking op de hoek links: die bocht wordt een T-stuk', [soort(0,0), soort(0,-100), soort(300,0)], ['t', 'end', 'corner']);
  r.zetSt(teken(leeg(), [[0,0],[300,0]], [[0,1]]));
  is('een rechte rail: alleen in het midden (de uiteinden hebben hun eigen plusje)', r.plusKeuzesSegment(r.huidig().edges[0].id).map(x => x.label), ['In het midden']);

  /* een verstelbare hoek hoort bij een bocht: wordt het een T-stuk, dan vervalt hij */
  const met = vierkant(); r.zetSt(met); met.angles[op(0,0).id] = 45;
  r.addSegFromNode(op(0,0).id, {x:0, y:-1});
  is('ingestelde hoek vervalt als de bocht een T-stuk wordt', Object.keys(r.huidig().angles).length, 0);

  /* ---- DALI per tekenvlak ---- */
  const tweeVlakken = () => {
    const s = teken(leeg(), [[0,0],[300,0]], [[0,1]]);
    teken(s, [[0,0],[300,0]], [[0,1]], 's2');
    s.sheets.push({id:'s2', name:'Tekenvlak 2'});
    s.feeds = [{kind:'node', node:'n1', side:'R'}, {kind:'node', node:'n3', side:'R'}];
    s.montage = {s1:{wijze:'beugel'}, s2:{wijze:'beugel'}};
    return s;
  };
  const regels = s => { r.zetSt(s); const B = r.computeBOM(); return Object.entries(B.items).map(([k, v]) => k + ' ' + v.name + ' x' + v.qty).sort(); };
  const gemengd = tweeVlakken(); gemengd.railVlak = {s2:'3fase-dali'};
  is('tekenvlak 2 DALI, 1 niet: elk zijn eigen nummers, DALI in de naam; eindkap en beugel samen', regels(gemengd), [
    '2000827 Rail 3m Wit x1', '2000858 Aansluitstuk R Wit x1', '2000919 Eindkap Wit x2', '2001329 Plafond Montagebeugel Wit x8',
    '2001374 PRX 3-Fase Rail buiggereedschap x1', '2001596 Rail 3m DALI Wit x1', '2001626 Aansluitstuk R DALI Wit x1']);
  is('railnaam van een gemengd project', r.railNaam(), 'PRX 3-Fase Rail en PRX 3-Fase Rail DALI');
  const omgekeerd = tweeVlakken(); omgekeerd.dali = true; omgekeerd.railVlak = {s1:'3fase'};
  is('stap 1 op DALI, tekenvlak 1 eigen keuze zonder: hetzelfde andersom', regels(omgekeerd).filter(x => /Rail 3m|Aansluit/.test(x)),
    ['2000827 Rail 3m Wit x1', '2000858 Aansluitstuk R Wit x1', '2001596 Rail 3m DALI Wit x1', '2001626 Aansluitstuk R DALI Wit x1']);
  const alles = tweeVlakken(); alles.dali = true;
  regels(alles);
  is('alles DALI: de railnaam zegt het; zonder tekening telt stap 1', [r.railNaam(), r.daliVan('s1'), r.daliVan('s2'), r.daliVan(undefined)],
    ['PRX 3-Fase Rail DALI', true, true, true]);
  const geen = tweeVlakken(); regels(geen);
  is('niets DALI: de railnaam zoals hij was', r.railNaam(), 'PRX 3-Fase Rail');
  const eenF = tweeVlakken(); eenF.rail = '1fase'; r.zetSt(eenF);
  is('een 1-fase project is geen DALI', [r.daliVan('s1'), r.daliVan('s2')], [false, false]);
  /* de verstelbare hoek: in een DALI-tekenvlak zonder nummer, in een gewoon tekenvlak met */
  const hoek = teken(leeg(), [[0,0],[300,0],[300,200]], [[0,1],[1,2]]);
  teken(hoek, [[0,0],[300,0],[300,200]], [[0,1],[1,2]], 's2'); hoek.sheets.push({id:'s2', name:'Tekenvlak 2'});
  hoek.feeds = [{kind:'node', node:'n1', side:'R'}, {kind:'node', node:'n4', side:'R'}]; hoek.angles = {n2:45, n5:45}; hoek.railVlak = {s2:'3fase-dali'};
  is('verstelbare hoek: gewoon tekenvlak met nummer, DALI-tekenvlak zonder', regels(hoek).filter(x => /Verstelbare/.test(x)),
    ['2001121 Verstelbare Hoek 45° Wit x1', 'm-geen-verstelbaar-wit Verstelbare Hoek 45° DALI Wit x1']);

  /* ---- de 1-fase rail per tekenvlak ---- */
  const een3 = tweeVlakken(); een3.railVlak = {s2:'1fase'};
  is('tekenvlak 2 de 1-fase rail: zijn eigen nummers en "1-fase" in de naam; montagebeugel alleen bij de 3-fase rail', regels(een3), [
    '2000827 Rail 3m Wit x1', '2000858 Aansluitstuk R Wit x1', '2000919 Eindkap Wit x1', '2001329 Plafond Montagebeugel Wit x4',
    '2001374 PRX 3-Fase Rail buiggereedschap x1', '2037229 Rail 3m 1-fase Wit x1', '2037564 Aansluitstuk R 1-fase Wit x1', '2037663 Eindkap 1-fase Wit x1']);
  is('de montagewijze van het 1-fase tekenvlak (stond op de 3-fase beugel) vervalt; de keuzes zijn die van de 1-fase rail',
    [r.huidig().montage.s2.wijze, r.montageKeuzes('s1'), r.montageKeuzes('s2')],
    ['geen', ['geen','beugel','koud','sys','pendel'], ['geen','plafond','pendel1f','pendel1flos']]);
  is('railnaam, Bestelgegevens-kop en de losse onderdelen van allebei', [r.railNaam(), r.materialenKop(),
    r.overigLijst().some(a => a.id === 'ao01'), r.overigLijst().some(a => a.id === 'e01'), r.railKleuren()],
    ['PRX 3-Fase Rail en PRX 1-Fase Rail', 'Materialen PRX 3 fase en 1 fase rails', true, true, ['wit','zwart']]);
  is('maten per tekenvlak: de koppelstukken van de 1-fase rail zijn kleiner (aansluitstuk 55 + eindkap 4)',
    r.huidig().edges.map(e => r.railFor(e).extraMm), [69, 59]);
  een3.use4m = true; een3.nodes.forEach(n => { if(n.x === 300) n.x = 400; });
  is('4 m alleen op de 3-fase rail', een3.edges.map(e => r.railFor(e).pieces.join('+')), ['4', '3+1']);
  const ib = tweeVlakken(); ib.color = 'zwart'; ib.railVlak = {s2:'1fase-inbouw'}; ib.montage = {s1:{wijze:'beugel'}, s2:{wijze:'inbouw'}};
  is('tekenvlak 2 de 1-fase inbouwrail: inbouwrail en afdekplaat daar, de rest 3-fase; alleen zwart te kiezen',
    [regels(ib).filter(x => /Inbouwrail|Afdekplaat|Rail 3m/.test(x)), r.railKleuren()],
    [['2000810 Rail 3m Zwart x1', '2037205 Inbouwrail 3m 1-fase Zwart x1', '2037632 Afdekplaat inbouwrail eindvoeding Zwart x1'], ['zwart']]);
  const alleen1 = tweeVlakken(); alleen1.rail = '1fase'; regels(alleen1);
  is('alleen 1-fase: geen "1-fase" in de namen (zoals het was), geen buiggereedschap, de kop zoals hij was',
    [regels(alleen1).filter(x => /Rail 3m|buig/.test(x)), r.materialenKop(), r.railNaam()],
    [['2037229 Rail 3m Wit x2'], 'Materialen PRX 1 fase rails', 'PRX 1-Fase Rail']);
  /* een nieuw, leeg tekenvlak dat stap 1 volgt telt niet mee: anders zei de stuklijst
     "1-fase" en kwamen de 3-fase onderdelen erbij, terwijl de PDF terecht zei dat het
     project alleen 1-fase rails heeft */
  const metLeeg = tweeVlakken(); metLeeg.edges = metLeeg.edges.filter(e => e.a === 'n1'); metLeeg.nodes = metLeeg.nodes.filter(n => n.s === 's1');
  metLeeg.feeds = [{kind:'node', node:'n1', side:'R'}]; metLeeg.railVlak = {s1:'1fase'};
  is('1-fase getekend, een leeg tekenvlak volgt stap 1 (3-fase): geen "1-fase" in de namen, geen 3-fase onderdelen',
    [regels(metLeeg).filter(x => /Rail 3m/.test(x)), r.overigLijst().some(a => a.id === 'ao01'), r.materialenKop()],
    [['2037229 Rail 3m Wit x1'], false, 'Materialen PRX 1 fase rails']);
  metLeeg.railVlak.s2 = '3fase-dali';
  is('een leeg tekenvlak met een eigen keuze telt wel (de kleur past zich meteen aan), de namen volgen de tekeningen',
    [r.overigLijst().some(a => a.id === 'ao01'), regels(metLeeg).filter(x => /Rail 3m/.test(x))], [true, ['2037229 Rail 3m Wit x1']]);
  /* de kleur: een tekenvlak dat stap 1 volgt (1-fase inbouw) krijgt een tekening terwijl de
     kleur grijs is (van het 3-fase tekenvlak) - grijs bestaat daar niet, en zonder aanpassing
     vond de stuklijst geen nummer meer */
  const grijs = tweeVlakken(); grijs.rail = '1fase'; grijs.profiel = 'inbouw'; grijs.color = 'grijs'; grijs.railVlak = {s1:'3fase'};
  r.zetSt(grijs); r.kleurBijRails();
  is('kleur die bij een rail in het project niet bestaat: de eerste die overal bestaat', [r.huidig().color, regels(grijs).filter(x => /[Rr]ail 3m/.test(x))],
    ['zwart', ['2000810 Rail 3m Zwart x1', '2037205 Inbouwrail 3m 1-fase Zwart x1']]);

  /* een opgeslagen project: de rail per tekenvlak, of de DALI-keuze van daarvoor */
  is('opgeslagen: rail per tekenvlak, DALI per tekenvlak omgezet, onzin weg', [
    r.railVlakUit({railVlak:{s2:'1fase', s3:'onzin'}}), r.railVlakUit({daliVlak:{s1:false, s2:true}}),
    r.railVlakUit({rail:'1fase', daliVlak:{s2:true}}), r.railVlakUit({})],
    [{s2:'1fase'}, {s1:'3fase', s2:'3fase-dali'}, {}, {}]);

  /* ---- koude opbouw ---- */
  const koud = tweeVlakken(); koud.montage = {s1:{wijze:'koud'}, s2:{wijze:'beugel'}};
  is('koude opbouw: geen montagemateriaal voor dat tekenvlak, wel voor het andere', regels(koud).filter(x => /Montagebeugel|beugel|Pendel/.test(x)),
    ['2001329 Plafond Montagebeugel Wit x4']);
  r.zetSt(leeg());
  is('koude opbouw is een keuze bij de 3-fase rail, niet bij de 1-fase rail (die heeft "direct tegen het plafond")',
    [r.montageKeuzes().includes('koud'), (r.zetSt(Object.assign(leeg(), {rail:'1fase'})), r.montageKeuzes().includes('koud'))], [true, false]);
  is('koude opbouw in de PDF', r.montageTekst({wijze:'koud'}), 'Koude opbouw, de rail direct tegen het plafond, zonder montagemateriaal');
}

/* ======================= lichtlijn: het voorbeeld uit het werkboek ======================= */
{
  /* December 2026: de lichtlijntool rekent wat de binnendienst tot nu toe met de hand deed
     in Lichtlijn_Materialen_V6 (docs/bronnen/lichtlijn/). De artikellijst komt uit
     lichtlijn-data.js; de rekenkern knippen we uit lichtlijn.html. */
  const venster = {};
  runInNewContext(readFileSync(join(root, 'lichtlijn-data.js'), 'utf8'), {window: venster});
  globalThis.__lichtlijnData = venster.LICHTLIJN_DATA;
  globalThis.__lichtlijnModules = venster.LICHTLIJN_DATA.modules;
  const m = await laadUit('lichtlijn.html',
    ['UNIT', 'KOP', 'DOORVOER', 'MIDDENVOEDING_VANAF_M', 'SENSOR_MAX_W', 'PATRONEN', 'AANSLUITINGEN', 'MONTAGES',
     'VERSTELBAAR', 'DAMWANDHAKEN', 'DAMWANDHAAK', 'BLINDPLATEN', 'NOOD_BLINDPLAAT', 'SENSOREN', 'TUSSENSTUKKEN', 'GROEPEN', 'DOORLUS', 'MARGE_WAND', 'MARGE_LIEFST',
     'artikel', 'patroon', 'aansluiting', 'montage', 'sensor', 'tussenstuk', 'moduleVelden', 'moduleCode', 'noodCode',
     'volgnummer', 'leegLijn', 'lengteMm', 'lijnModule', 'vrijeArmaturen', 'maakVrij', 'schuifIndices', 'verwijderPositie', 'verwijderBlindplaat', 'zetArmatuur', 'voegBlindToe', 'lijnPlek', 'lijnKanten', 'maatVanMuur', 'profielMaat', 'maatUitleg', 'muurKop', 'kantenTekst', 'beschikbaarTekst', 'lijnOpbouw', 'lijnArtikelen', 'groepVolgorde',
     'ruimteNaam', 'lijnenPerRuimte', 'lijnNummers', 'nummerTekst', 'projectArtikelen', 'nummerStap', 'toonNummer',
     'lijnMeldingen', 'lijnTelt', 'mTekst', 'hoofdletter', 'kleineletter', 'KORTSLUITVAST', 'KORTSLUITSTROOM', 'ICM_PER_IN', 'aanspreekstroom', 'kortsluitvastAfgeleid', 'kortsluitvastTot', 'KORTSLUITVAST_VANAF', 'voedingVan', 'uitEndBox', 'blindTelling', 'lijnTelling', 'PER_PUNT', 'MONTAGE_KOP_MIN', 'MONTAGE_KOP_MAX', 'MONTAGE_TUSSEN_MAX', 'AUTOMATEN', 'DRIVERS', 'driverVan', 'lijnDelen', 'DEEL_PLEK', 'voedingsGroepen', 'automaatAdvies', 'lijstTekst', 'automaatMeldingen', 'tussenLegenda', 'montageTekst', 'maatpunten', 'lijnRijen', 'unitsTekst', 'SVG_B', 'lijnSvg', 'metVersie',
     'damwandhaak', 'UO_MM', 'HALVE_BLINDPLAAT', 'telPosities',
     'KOLOM_LIJN', 'excelDatum', 'verdeel', 'materialenKolommen', 'lijnUitKolom', 'materialenUitRijen',
     'WT_MIN_LIJN', 'WT_LIJN_AFSTAND', 'WT_SYMBOOL_GAT', 'WT_SYMBOOL_LANG', 'WT_OP_LIJN', 'WT_LABEL_AFSTAND', 'WT_OVERIG_MAX', 'WT_LABEL',
     'tekeningUitOpdrachten', 'kleurKlasse', 'lijnenUitStukken', 'symbolenUitVormen', 'afstandTotLijn', 'werktekeningOntleden',
     'werktekeningLezen', 'tekstBreedte', 'WT_BREED', 'plaatsingUitLijn', 'mvTekst', 'lijnSensorPlekken', 'sensorenOpPlekken', 'werktekeningKoppelen', 'werktekeningToepassen', 'spiegelLijn', 'overzichtPrimitieven', 'overzichtSvg',
     'actieveLijn', 'SELECTIE', 'geselecteerdeLijnen', 'selecteer', 'lijnHandtekening', 'selecteerZelfde',
     'standaardSensor', 'schakelGroep', 'lijnMasters', 'kiesSensor',
     'DXF_RIJ', 'DXF_PUNT', 'DXF_LABEL_AFSTAND', 'DXF_SENSOR_NAAST', 'DXF_WAND_TOL', 'DXF_WAND_VER', 'DXF_RIJ_EINDE', 'DXF_RUIMTE_MIN','DXF_SENSOR_NAAM','DXF_EENHEDEN','DXF_LETTERS','DXF_SENSOR_DUBBEL','dxfNaarMm','DXF_NOOD_NAAM','DXF_MAXIMUS_MM','DXF_MODULE_NAAM','dxfGebouwen','overigTekst','overigNaarArmaturen','leegArmSlot', 'dxfLezen', 'dxfBlokkenUitzetten', 'dxfKetens', 'dxfFiguur', 'dxfBinnen', 'dxfArmaturenlijst', 'dxfRijVan', 'dxfOntleden',
     'dxfPlek', 'dxfPasMaken', 'lijnenUitTekening', 'DWG_TEKST', 'DXF_BINAIR_TEKST', 'tekeningSoort', 'ruimteNummer', 'leegRuimte'],
    /* de selectie werkt op het project P van de pagina: hier een leeg project, dat de proeven vullen */
    'const DATA = globalThis.__lichtlijnData;\nlet P = {lijnen:[], ruimtes:[], actief:null};\n'
    /* overigNaarArmaturen() kijkt met armSlotLeeg() uit armatuur-rij.js of een regel leeg is,
       en zet de regels op volgorde met armVolgorde() uit armatuur-groepen.js (dat zoeken.js nodig heeft) */
    + snijUit(readFileSync(join(root, 'armatuur-rij.js'), 'utf8'), 'armSlotLeeg') + '\n' + snijUit(readFileSync(join(root, 'armatuur-rij.js'), 'utf8'), 'armAccessoires')
    + '\n' + readFileSync(join(root, 'zoeken.js'), 'utf8') + '\n' + readFileSync(join(root, 'armatuur-groepen.js'), 'utf8')
    /* de werktekening leest de PDF met pdfOpdrachten() en cmapTabel() uit pdf-lezer.js (sinds december 2026 gedeeld met de offerte-lezer) */
    + '\n' + snijUit(readFileSync(join(root, 'pdf-lezer.js'), 'utf8'), 'pdfOpdrachten') + '\n' + snijUit(readFileSync(join(root, 'pdf-lezer.js'), 'utf8'), 'cmapTabel'),
    ['P', 'armSlotLeeg', 'armVolgorde', 'pdfOpdrachten', 'cmapTabel']);
  delete globalThis.__lichtlijnData;
  console.log('\nlichtlijn: het voorbeeld uit het werkboek');
  /* Sinds 7-12-2026 houdt de tool een marge vrij van de muur aan beide kanten (0,5 m,
     sinds 10-12-2026 0,25 m). Het werkboek en de proeven van daarvoor rekenen zonder die marge: zij zetten het vinkje "bewust
     toegestaan"; de marge zelf heeft eigen proeven onderaan dit blok. */
  const ZONDER_MARGE = {margeNegeren:true};
  /* de draagprofielen in de schermtekening heten naar hun lengte in units (de gebruiker, 2 december 2026) */
  is('draagprofiel in units: 4584 = 3 units, 3056 = 2 units, 1528 = 1 unit', [4584, 3056, 1528].map(m.unitsTekst), ['3 units', '2 units', '1 unit']);

  /* Het voorbeeld (voorbeeld-berekening.csv): ruimte A twee lijnen L1/L2 van 25 BU om en
     om met module 40120-L-HO en drie blindplaten met de Maximus-noodarmatuur, ruimte B een
     lijn L3 van 16 BU met 40120-O-L op een armatuur per twee blindplaten en drie Maximus;
     ketting 2 m met verstelbare beugel en damwandhaak. */
  const ruimtes = [{id:'ra', naam:'A'}, {id:'rb', naam:'B'}];
  const lijnA = Object.assign(m.leegLijn(), ZONDER_MARGE, {ruimte:'ra', aantal:2, lengte:'38,7', patroon:'half', montage:'ketting2', verstelbaar:true, damwand:true, damwandType:'4.0',
    module:{kelvin:'40', bundel:'120', opaal:false, dali:false, ho:true, code:''}, nood:[3, 11, 19]});
  const lijnB = Object.assign(m.leegLijn(), ZONDER_MARGE, {ruimte:'rb', aantal:1, lengte:'24,95', patroon:'derde', montage:'ketting2', verstelbaar:true, damwand:true, damwandType:'4.0',
    module:{kelvin:'40', bundel:'120', opaal:true, dali:false, ho:false, code:''}, nood:[1, 7, 13]});
  const A = m.lijnOpbouw(lijnA), B = m.lijnOpbouw(lijnB);
  const tel = (ob, f) => ob.posities.filter(f).length;
  const profielen = ob => ob.profielen.map(p => p.bu).join('');
  is('L1: 25 BU in 38,7 m, precies vol', [A.n, A.lengteMm, A.rest], [25, 38700, 0]);
  is('L1: 13 armaturen, 9 blindplaten, 3 met nood (Maximus)', [tel(A, p => p.soort === 'module'), tel(A, p => p.soort === 'blind' && !p.nood), tel(A, p => p.soort === 'blind' && p.nood)], [13, 9, 3]);
  is('L1: acht profielen van 3 BU en een van 1 BU, zoals in het werkboek', profielen(A), '333333331');
  is('L3: 16 BU in 24,95 m, 6 armaturen op 7 + 3 blindplaten', [B.n, tel(B, p => p.soort === 'module'), tel(B, p => p.soort === 'blind' && !p.nood), tel(B, p => p.soort === 'blind' && p.nood)], [16, 6, 7, 3]);
  is('L3: vijf profielen van 3 BU en een van 1 BU', profielen(B), '333331');
  /* De montagepunten (sinds 17-12-2026 de handleiding, blad 2: "minimaal 1 installatiepunt
     per 2,3 meter", de eerste 50-500 mm van de kop, daartussen max. 2300 mm). Het werkboek
     rekende lengte/2 + 1 (20,35 en 13,47; de collega nam 20 en 13), de tool tot 17-12-2026
     ceil(lengte/2) + 1 (21 en 14); de handleiding komt op 18 en 12: met de eerste en de
     laatste 0,483 m van de kop en daartussen 2,22 m. */
  is('montagepunten volgens de handleiding: 18 in 38,7 m, 12 in 24,948 m (werkboek 20 en 13)', [A.montagepunten, B.montagepunten, A.montageBasis, A.montageNood], [18, 12, 18, 0]);
  is('de eerste en de laatste 0,483 m van de kop, daartussen gelijk om de 2,22 m', [A.montagePlekken[0], A.lengteMm - A.montagePlekken[17], A.montagePlekken[1] - A.montagePlekken[0], A.montageKop, A.montageStap], [483, 483, 2219, 483, 2220]);

  /* Het hele project: de totalen uit kolom Totaal van het werkboek, de montage uitgezonderd. */
  const pa = m.projectArtikelen([lijnA, lijnB], ruimtes);
  const aantal = code => (pa.totaal.find(a => a.code === code) || {}).aantal || 0;
  const werkboek = {'1027685':3, '1027708':21, '1027692':0, '1027715':3, '1027722':3, '40120-L-HO':26, '40120-O-L':6, '1006314':25, '1005065-M':9};
  is('het werkboek: profielen, invoer, afdekking, modules, blindplaten en Maximus', Object.keys(werkboek).map(aantal), Object.values(werkboek));
  is('de Maximus op een blindplaat kost geen extra montagepunt (dat is er voor een module met noodpakket)', aantal('1006444'), 48);
  is('montage per punt: set, verstelbare beugel en damwandhaak (werkboek 53 met 20/20/13, de handleiding 18/18/12)', [aantal('1006444'), aantal('1044965'), aantal('1088204')], [48, 48, 48]);
  is('per ruimte: A twee lijnen, B een', pa.ruimtes.map(r => [r.naam, r.lijnen.reduce((s, l) => s + l.keer, 0)]), [['A', 2], ['B', 1]]);
  is('per ruimte de nummers: A lijn 1 t/m 2, B lijn 3', pa.ruimtes.map(r => m.nummerTekst(r.nummers)), ['Lijn 1 t/m 2', 'Lijn 3']);

  /* ruimtes en de doorlopende nummering: bedrijfshal 1 lijn 1 t/m 4, bedrijfshal 2 lijn 5 t/m 11 */
  const hal = [{id:'h1', naam:'Bedrijfshal 1'}, {id:'h2', naam:''}];
  const l = (id, ruimte, aantal) => Object.assign(m.leegLijn(), ZONDER_MARGE, {id, ruimte, aantal, lengte:'10'});
  const halLijnen = [l('a', 'h1', 1), l('b', 'h2', 7), l('c', 'h1', 1), l('d', 'h1', 2), l('e', 'onbekend', 1)];
  const nrs = m.lijnNummers(halLijnen, hal);
  is('nummering per ruimte in volgorde van de ruimtes, daarbinnen van het project; aantal telt mee',
    ['a', 'c', 'd', 'b', 'e'].map(id => m.nummerTekst(nrs[id])), ['Lijn 1', 'Lijn 2', 'Lijn 3 t/m 4', 'Lijn 5 t/m 11', 'Lijn 12']);
  is('een ruimte zonder naam heet naar zijn plek; een lijn zonder ruimte staat achteraan onder "Zonder ruimte"',
    m.lijnenPerRuimte(halLijnen, hal).map(r => [r.naam, r.lijnen.map(x => x.id).join('')]), [['Bedrijfshal 1', 'acd'], ['Ruimte 2', 'b'], ['Zonder ruimte', 'e']]);
  /* een lijn zonder lengte (of met een fout) krijgt geen nummer en laat geen gat (7-12-2026) */
  const metLeeg = [l('a', 'h1', 1), Object.assign(m.leegLijn(), {id:'leeg', ruimte:'h1'}), l('c', 'h1', 2)];
  const nrsLeeg = m.lijnNummers(metLeeg, hal);
  is('een lege lijn telt niet mee in de nummering: a = 1, c = 2 t/m 3, de lege heet "Nieuwe lijn"', [m.nummerTekst(nrsLeeg.a), nrsLeeg.leeg, m.nummerTekst(nrsLeeg.c), m.nummerTekst(undefined)], ['Lijn 1', undefined, 'Lijn 2 t/m 3', 'Nieuwe lijn']);
  is('de bestellijst per ruimte volgt die volgorde', m.projectArtikelen(halLijnen, hal).ruimtes.map(r => r.naam + ' ' + m.nummerTekst(r.nummers)),
    ['Bedrijfshal 1 Lijn 1 t/m 4', 'Ruimte 2 Lijn 5 t/m 11', 'Zonder ruimte Lijn 12']);
  is('de volgorde van de bestellijst volgt de groepen van het werkboek', pa.totaal.map(a => a.groep).filter((g, i, l) => l.indexOf(g) === i),
    ['draagprofielen', 'elektrisch', 'modules', 'blindplaten', 'sensoren_nood', 'montage']);
  /* de BU-check van het werkboek: profielen = modules + blindplaten */
  const buProf = ob => ob.profielen.reduce((s, p) => s + p.bu, 0);
  is('check: BU profielen = BU modules + blindplaten', [buProf(A), buProf(B)], [A.posities.length, B.posities.length]);

  /* ---- de regels ---- */
  const ob = (l, extra) => m.lijnOpbouw(Object.assign(m.leegLijn(), ZONDER_MARGE, l, extra || {}));
  is('aan beide uiteinden een armatuur: om en om is oneven (24 BU beschikbaar -> 23)', ob({lengte:'37,2', patroon:'half'}).n, 23);
  is('1 op 2: 1 modulo 3 (24 BU -> 22; 25 -> 25)', [ob({lengte:'37,2', patroon:'derde'}).n, ob({lengte:'38,7', patroon:'derde'}).n], [22, 25]);
  is('1 op 3: 1 modulo 4 (25 BU -> 25; 24 -> 21)', [ob({lengte:'38,7', patroon:'kwart'}).n, ob({lengte:'37,2', patroon:'kwart'}).n], [25, 21]);
  is('vol: alles een armatuur', ob({lengte:'10', patroon:'vol'}).posities.map(p => p.soort[0]).join(''), 'mmmmmm');
  /* het vrije patroon: alles wat past, gevuld met blindplaten, de uiteinden op armatuur
     tot de gebruiker zelf klikt */
  const soorten = o => o.posities.map(p => p.soort[0]).join('');
  is('vrij: 24 BU passen allemaal (geen modulo), uiteinden armatuur, de rest blindplaat', soorten(ob({lengte:'37,2', patroon:'vrij'})), 'm' + 'b'.repeat(22) + 'm');
  is('vrij: de aangeklikte posities zijn armatuur, ook als een uiteinde eraf gaat', soorten(ob({lengte:'10', patroon:'vrij', armaturen:[1, 4]})), 'bmbbmb');
  is('vrij: een aangeklikte positie voorbij de lijn telt niet', soorten(ob({lengte:'10', patroon:'vrij', armaturen:[0, 9]})), 'mbbbbb');
  is('vrij: alles blindplaat mag, met een waarschuwing', [soorten(ob({lengte:'10', patroon:'vrij', armaturen:[]})), m.lijnMeldingen(Object.assign(m.leegLijn(), ZONDER_MARGE, {lengte:'10', patroon:'vrij', armaturen:[]})).some(x => /Geen armatuur/.test(x.tekst))], ['bbbbbb', true]);
  is('vrij: een lijn van een BU is een armatuur', m.vrijeArmaturen({armaturen:null}, 1), [0]);
  is('een vast patroon negeert de aangeklikte armaturen', soorten(ob({lengte:'10', patroon:'half', armaturen:[1]})), 'mbmbm');
  is('te kort, of geen lengte: n = 0 met een reden', [ob({lengte:'1,5'}).n, !!ob({lengte:'1,5'}).fout, ob({lengte:''}).n, !!ob({lengte:''}).fout], [0, true, 0, true]);
  is('zelfbouw: geen 2 x 25 cm, dus 25 BU in 38,2 m', [ob({lengte:'38,2', aansluiting:'zelfbouw'}).n, ob({lengte:'38,2'}).n], [25, 23]);
  const zb = Object.assign(m.leegLijn(), ZONDER_MARGE, {lengte:'10', aansluiting:'zelfbouw', doorlussen:true});
  /* zelfbouw (de handleiding, blad 2 en 4: begin "7 + 8 Eindkap + Kabel", eind "7 Eindkap";
     het kennisblad Montage-opties ook): twee eindkappen en een feed-in-kabel per lijn */
  is('zelfbouw: twee eindkappen, de feed-in-kabel en bij doorlussen de feed-out', m.lijnArtikelen(zb).filter(a => a.groep === 'elektrisch').map(a => a.code + '×' + a.aantal).sort(), ['1006376×1', '1006390×1', '1006406×2']);
  is('plug & play: invoer en afdekking', m.lijnArtikelen(Object.assign(m.leegLijn(), ZONDER_MARGE, {lengte:'10'})).filter(a => a.groep === 'elektrisch').map(a => a.code).sort(), ['1027715', '1027722']);

  /* nood: de module wordt zijn noodvariant, -N waar die bestaat en -NA bij de HO-modules */
  is('noodvariant: -N, bij HO -NA, en niets als hij er niet is', [m.noodCode('40120-O-L'), m.noodCode('40120-L-HO'), m.noodCode('40120-L-DA'), m.noodCode('bestaat-niet')],
    ['40120-O-L-N', '40120-L-HO-NA', '40120-L-DA-N', null]);
  const metNood = ob({lengte:'38,7', patroon:'half', nood:[0, 24, 1], module:{kelvin:'40', bundel:'120', opaal:false, dali:false, ho:true, code:''}});
  is('nood op positie 1 en 25 maakt de module zijn noodvariant; op een blindplaat (2) de blindplaat + Maximus', metNood.posities.filter(p => p.nood).map(p => [p.i, p.code]), [[0, '40120-L-HO-NA'], [1, '1005065-M'], [24, '40120-L-HO-NA']]);
  is('de andere modules houden de gewone code', metNood.posities[2].code, '40120-L-HO');
  is('nood en sensor op dezelfde blindplaat: nood gaat voor', ob({lengte:'10', nood:[1], sensoren:{1:'EB'}}).posities[1].code, '1005065-M');
  const noodArt = m.lijnArtikelen(Object.assign(m.leegLijn(), ZONDER_MARGE, {lengte:'38,7', patroon:'half', nood:[0, 24], montage:'opbouw', module:{kelvin:'40', bundel:'120', opaal:false, dali:false, ho:true, code:''}}));
  const noodAantal = code => (noodArt.find(a => a.code === code) || {}).aantal || 0;
  is('bestellijst: 11 gewone en 2 noodmodules, en per noodmodule een extra montagepunt (de handleiding: "een extra punt verplicht"): 18 + 2', [noodAantal('40120-L-HO'), noodAantal('40120-L-HO-NA'), noodAantal('1006413')], [11, 2, 20]);

  /* sensoren alleen op een blindplaat; aluminium blindplaat als keuze */
  const sens = ob({lengte:'38,7', patroon:'half', sensoren:{0:'ED', 1:'ED', 3:'ES'}, blindplaat:'aluminium'});
  is('sensor op een armatuur (1) telt niet, op een blindplaat (2, 4) wel; de overige blindplaten aluminium',
    [sens.posities[0].code, sens.posities[1].code, sens.posities[3].code, sens.posities[5].code], ['40120-L', '1005065-ED', '1005065-ES', '1005065']);

  /* tussenstukken op een naad: 54 cm erbij, de lijn wordt korter, de profielen breken daar */
  const mv = ob({lengte:'38,7', patroon:'half', tussen:{12:'midden'}});
  is('middenvoeding op naad 12: 23 BU, 36,184 m, profielen breken op de naad', [mv.n, mv.lengteMm, profielen(mv), mv.tussen.map(t => [t.i, t.van, t.code])],
    [23, 36184, '33331' + '3331', [[12, 20114, '1007472-M2']]]);
  is('een tussenstuk voorbij de laatste naad vervalt', ob({lengte:'38,7', patroon:'half', tussen:{30:'doorvoer'}}).tussen, []);
  is('fase-onderbreking: het doorvoerstuk', ob({lengte:'20', tussen:{2:'doorvoer'}}).tussen.map(t => t.code), ['1007458-M1']);
  is('posities meten vanaf het begin: invoer 25 cm, een tussenstuk schuift de rest 54 cm op', [mv.posities[0].van, mv.posities[12].van, mv.posities[13].van], [250, 250 + 12 * 1528, 250 + 13 * 1528 + 540]);

  /* de modulecode uit de keuzes, alleen als hij in de lijst staat */
  is('modulecode uit de keuzes', [m.moduleCode({kelvin:'40', bundel:'120', opaal:false, dali:true, ho:true}), m.moduleCode({kelvin:'30', bundel:'D25', opaal:true, dali:false, ho:false})],
    ['40120-L-DA-HO', null]);
  is('modulecode terug naar velden', m.moduleVelden('65120-O-L-DA-HO-NA'), {kelvin:'65', bundel:'120', opaal:true, uo:false, dali:true, ho:true, nood:'NA'});
  is('een zelf getypte code wint, maar alleen uit de lijst', [m.lijnModule(Object.assign(m.leegLijn(), ZONDER_MARGE, {module:{code:' 4090-l-da '}})), m.lijnModule(Object.assign(m.leegLijn(), ZONDER_MARGE, {module:{code:'4090-X'}}))], ['4090-L-DA', null]);

  /* de meldingen */
  const meld = (l, extra) => m.lijnMeldingen(Object.assign(m.leegLijn(), ZONDER_MARGE, l, extra || {})).map(x => x.soort + ':' + x.tekst.slice(0, 80));
  is('boven de 50 m zonder middenvoeding: let op; met middenvoeding niet', [meld({lengte:'60'}).some(x => /Lijn langer dan 50 m/.test(x)), meld({lengte:'60', tussen:{10:'midden'}}).some(x => /Lijn langer dan 50 m/.test(x))], [true, false]);
  is('13 armaturen op een sensor: meer dan 10 per sensor', meld({lengte:'38,7', sensoren:{1:'EB'}}).some(x => /^letop:13 modules/.test(x)), true);
  is('de Maximus is geen sensor: geen sensormelding bij nood op blindplaten', meld({lengte:'38,7', nood:[1, 3, 5]}).some(x => /sensor/.test(x)), false);
  is('DALI-sensor zonder DALI-modules, en een slave zonder master', [meld({lengte:'10', sensoren:{1:'ED'}}).some(x => /DALI-sensor/.test(x)), meld({lengte:'10', sensoren:{1:'ES'}}).some(x => /slave zonder master/.test(x))], [true, true]);
  /* de BEG-melders voor grote hoogte (binnendienst, 1-12-2026): drie blindplaten erbij */
  is('BEG Master, Master DALI-2 en Slave staan in de lijst en zijn sensoren op een blindplaat',
    ['BM', 'BD', 'BS'].map(id => { const o = ob({lengte:'10', sensoren:{1:id}}); return [o.posities[1].code, !!m.artikel(o.posities[1].code)]; }),
    [['1005065-BM', true], ['1005065-BD', true], ['1005065-BS', true]]);
  is('BEG Slave met BEG Master: geen melding; BEG Master DALI-2 zonder DALI: wel', [meld({lengte:'10', sensoren:{1:'BS', 3:'BM'}}).some(x => /slave zonder/.test(x)), meld({lengte:'10', sensoren:{1:'BD'}}).some(x => /DALI-sensor/.test(x))], [false, true]);
  is('een combinatie die niet bestaat is een fout', meld({lengte:'10', module:{kelvin:'30', bundel:'D25', opaal:true, dali:false, ho:false, code:''}}).some(x => /^fout:/.test(x)), true);
  /* Een lijn met zo'n fout telt nergens mee (7-12-2026, na de terugkoppeling van een
     installateur: de lijst mag nooit anders zijn dan de tekening). Eerst werd hij wel
     getekend (16 armaturen) maar stonden zijn modules niet in de lijst. */
  const onbekend = Object.assign(m.leegLijn(), ZONDER_MARGE, {ruimte:'ra', lengte:'38,7', module:{kelvin:'30', bundel:'D25', opaal:true, dali:false, ho:false, code:''}});
  is('onbekende module: de lijn tekent wel 13 armaturen, maar telt niet', [m.lijnOpbouw(onbekend).posities.filter(p => p.soort === 'module').length, m.lijnTelt(onbekend)], [13, false]);
  is('en komt dan ook niet in de bestellijst of per ruimte', [m.projectArtikelen([onbekend], ruimtes).totaal.length, m.projectArtikelen([onbekend], ruimtes).ruimtes.length], [0, 0]);
  is('een lijn zonder lengte telt niet, een gewone wel', [m.lijnTelt(m.leegLijn()), m.lijnTelt(lijnA)], [false, true]);

  /* de tekening: rijen van hoogstens maxMm, de montagepunten en profielen per rij */
  const rijen = m.lijnRijen(A, 16600);
  is('25 BU in drie rijen, de laatste met de afdekking', [rijen.length, rijen[2].el[rijen[2].el.length - 1].soort, rijen.map(r => r.el.filter(e => e.soort === 'pos').length)], [3, 'eind', [10, 10, 5]]);
  is('elke montagepunt in precies een rij', rijen.reduce((s, r) => s + r.montage.length, 0), 18);
  /* de tool tekent altijd op één regel (de gebruiker: "de lijn moet altijd op 1 lijn passen") */
  is('zonder grens is het één rij met alles erin', [m.lijnRijen(A, Infinity).length, m.lijnRijen(A, Infinity)[0].montage.length], [1, 18]);
  is('wordt een BU smal, dan elk vijfde nummer plus het eerste en het laatste', [m.nummerStap(30, 24), m.nummerStap(20, 24), [0, 1, 4, 9, 24, 23].map(i => m.toonNummer(i, 25, 5))], [1, 5, [true, false, true, true, true, false]]);
  /* doorlussen (de binnendienst, 1-12-2026): lijn 1 -> 2 -> 3 aan elkaar, dan alleen voor
     lijn 2 en 3 de elektro feed-out 1006390, bij elke aansluiting, en verder niets */
  const keten = [Object.assign(m.leegLijn(), ZONDER_MARGE, {id:'k1', ruimte:'r', lengte:'10'}), Object.assign(m.leegLijn(), ZONDER_MARGE, {id:'k2', ruimte:'r', lengte:'10', doorlussen:true}),
                 Object.assign(m.leegLijn(), ZONDER_MARGE, {id:'k3', ruimte:'r', lengte:'10', doorlussen:true, aansluiting:'zelfbouw'})];
  const ketenTotaal = m.projectArtikelen(keten, [{id:'r', naam:'Hal'}]).totaal;
  is('lijn 1, 2 en 3 aan elkaar: twee keer de feed-out, en de aansluitingen van elke lijn blijven (zelfbouw: twee eindkappen)',
    ['1006390', '1027715', '1027722', '1006376', '1006406'].map(c => (ketenTotaal.find(a => a.code === c) || {}).aantal || 0), [2, 2, 2, 1, 2]);
  /* doorgelust: de feed-out komt uit de End-Box van de lijn ervoor (handleiding blz. 2, eind
     optie 3); achter een lijn met een End-Box geen melding, zonder lijn ervoor of achter een
     zelfbouwlijn (eindkap) een let-op, ook op de lijnpagina (review 17-12-2026) */
  const doorMeld = (lijnen, l) => m.lijnMeldingen(l, null, lijnen, [{id:'r', naam:'Hal'}]).filter(x => /^Doorgelust/.test(x.tekst)).map(x => x.soort + (x.lijnpagina ? '+pdf' : '') + ':' + x.tekst.slice(0, 60));
  const dzb = [Object.assign(m.leegLijn(), ZONDER_MARGE, {id:'z1', ruimte:'r', lengte:'10', aansluiting:'zelfbouw'}), Object.assign(m.leegLijn(), ZONDER_MARGE, {id:'z2', ruimte:'r', lengte:'10', doorlussen:true})];
  const zx = [Object.assign(m.leegLijn(), ZONDER_MARGE, {id:'x1', ruimte:'r', lengte:'10'}), Object.assign(m.leegLijn(), ZONDER_MARGE, {id:'x2', ruimte:'r', lengte:'10', doorlussen:true, aansluiting:'zelfbouw', aantal:2})];
  is('doorgelust achter een lijn met End-Box: geen melding; zonder lijn ervoor, achter een zelfbouwlijn, of een zelfbouwlijn ×2 van kopie tot kopie: een let-op',
    [doorMeld(keten, keten[1]), doorMeld(keten, keten[2]), meld({lengte:'10', doorlussen:true}).filter(x => /oorgelust/.test(x)).map(x => x.slice(0, 50)), doorMeld(dzb, dzb[1]), doorMeld(zx, zx[1]), m.voedingVan(dzb[1], dzb, [{id:'r'}]) === dzb[0], m.voedingVan(dzb[0], dzb, [{id:'r'}])],
    [[], [], ['letop:Doorgelust vanuit de vorige lijn, maar er is'], ['letop+pdf:Doorgelust vanuit lijn 1: die eindigt op een eindkap (zelfbo'], ['letop+pdf:Doorgelust vanuit de kopie ervoor: die eindigt op een eindka'], true, null]);
  /* een doorgeluste lijn met een eigen fout (een module die niet in de lijst staat) telt
     niet mee en zit in geen voedingsgroep: dan alleen de fout, niet de let-op die de lijn
     ervoor de schuld geeft (tweede review 17-12-2026) */
  const dfo = [Object.assign(m.leegLijn(), ZONDER_MARGE, {id:'f1', ruimte:'r', lengte:'10'}), Object.assign(m.leegLijn(), ZONDER_MARGE, {id:'f2', ruimte:'r', lengte:'10', doorlussen:true})];
  dfo[1].module = Object.assign({}, dfo[1].module, {code:'ONBEKEND-1'});
  is('een doorgeluste lijn met een eigen fout: de fout, en geen let-op over de lijn ervoor',
    [m.lijnMeldingen(dfo[1], null, dfo, [{id:'r', naam:'Hal'}]).map(x => x.soort).filter(x => x === 'fout').length, doorMeld(dfo, dfo[1])], [1, []]);
  /* waar de feed-out uit komt (de lijnpagina en de let-op vragen het allebei aan uitEndBox) */
  const zxEen = [zx[0], Object.assign({}, zx[1], {aantal:1})];
  const dzAlleen = Object.assign({}, dzb[1], {id:'z3'});
  is('uitEndBox: achter plug & play ja; achter zelfbouw, zonder lijn ervoor, niet doorgelust of een zelfbouwlijn ×2 nee; ×1 achter plug & play wel',
    [m.uitEndBox(keten[1], keten, [{id:'r'}]), m.uitEndBox(keten[2], keten, [{id:'r'}]), m.uitEndBox(dzb[1], dzb, [{id:'r'}]), m.uitEndBox(dzAlleen, [dzAlleen], [{id:'r'}]), m.uitEndBox(keten[0], keten, [{id:'r'}]), m.uitEndBox(zx[1], zx, [{id:'r'}]), m.uitEndBox(zxEen[1], zxEen, [{id:'r'}])],
    [true, true, false, false, false, false, true]);
  is('de BEG-melders staan vooraan in de sensorrij', m.SENSOREN.slice(0, 3).map(s => s.id), ['BM', 'BD', 'BS']);

  /* een blindplaat eruit of erbij (de gebruiker, 1-12-2026): de lijn wordt "zelf vormgeven"
     met de opbouw zoals hij was, en alles schuift mee */
  const bl = Object.assign(m.leegLijn(), ZONDER_MARGE, {lengte:'38,7', patroon:'half', nood:[4], sensoren:{3:'BM'}, tussen:{12:'midden'}});
  let blOb = m.lijnOpbouw(bl);
  is('blindplaat 2 eruit: 22 BU (23 met de middenvoeding), vrij patroon, de armaturen op hun oude plek min een', [m.verwijderPositie(bl, blOb, 1), bl.patroon, bl.aantalBU, soorten(m.lijnOpbouw(bl)).slice(0, 8)], [true, 'vrij', 22, 'mmbmbmbm']);
  is('nood, sensor en middenvoeding schuiven mee', [bl.nood, bl.sensoren, bl.tussen], [[3], {2:'BM'}, {11:'midden'}]);
  blOb = m.lijnOpbouw(bl);
  is('weghalen van de positie waar het tussenstuk achter zit: het tussenstuk schuift naar de naad ervoor', [m.verwijderPositie(bl, blOb, 11), bl.tussen, m.lijnOpbouw(bl).n], [true, {10:'midden'}, 21]);
  const vol = Object.assign(m.leegLijn(), ZONDER_MARGE, {lengte:'38,7', patroon:'half'});
  is('erbij past alleen als er een BU over is: bij 38,7 m niet', m.voegBlindToe(vol, m.lijnOpbouw(vol), 0), false);
  const ruim = Object.assign(m.leegLijn(), ZONDER_MARGE, {lengte:'41', patroon:'half', nood:[2]});
  const ruimOb = m.lijnOpbouw(ruim);
  is('bij 41 m wel: 26 BU, blindplaat achter positie 1, de nood schuift op', [ruimOb.n, m.voegBlindToe(ruim, ruimOb, 0), m.lijnOpbouw(ruim).n, soorten(m.lijnOpbouw(ruim)).slice(0, 6), ruim.nood], [25, true, 26, 'mbbmbm', [3]]);
  is('achteraan erbij: achter de laatste positie', [m.voegBlindToe(ruim, m.lijnOpbouw(ruim), 25), m.lijnOpbouw(ruim).n, soorten(m.lijnOpbouw(ruim)).slice(-2)], [false, 26, 'bm']);
  is('weer alles wat past: aantalBU los', (ruim.aantalBU = null, m.lijnOpbouw(ruim).n), 26);
  is('een lijn die korter wordt neemt niet meer dan er past', (ruim.aantalBU = 26, ruim.lengte = '30', m.lijnOpbouw(ruim).n), 19);

  /* ---- de wandmarge (de gebruiker, 7-12-2026): 0,5 m aan beide kanten; sinds
     10-12-2026 0,25 m (de proeven hieronder rekenen met de maten van 7-12, die ook met
     0,25 m dezelfde uitkomst geven; de 0,25 m zelf heeft proeven daaronder) ---- */
  const met = (l) => Object.assign(m.leegLijn(), l);
  const A2 = m.lijnOpbouw(met({lengte:'39,7', patroon:'half'}));
  is('39,7 m muur tot muur: 25 BU, speling precies 0,5 m aan elke kant, geen fout', [A2.n, A2.speling, A2.begin, m.lijnMeldingen(met({lengte:'39,7', patroon:'half'})).some(x => x.soort === 'fout')], [25, 500, 500, false]);
  const A3 = m.lijnOpbouw(met({lengte:'38,7', patroon:'half'}));
  is('38,7 m zonder het vinkje: 23 BU (24 past, om en om maakt 23), speling 1,528 m', [A3.n, A3.speling], [23, 1528]);
  is('met het vinkje weer de 25 BU van het werkboek, met een let-op in plaats van een fout', [m.lijnOpbouw(met({lengte:'38,7', patroon:'half', margeNegeren:true})).n,
    m.lijnMeldingen(met({lengte:'38,7', patroon:'half', margeNegeren:true})).map(x => x.soort + ':' + x.tekst.slice(0, 18))], [25, ['letop:Bewust toegestaan:', 'info:Automaat: 13 drive']]);
  /* een blindplaat erbij in de marge: mag, maar geeft de fout tot het vinkje aan staat */
  const krap = met({lengte:'40,3', patroon:'half'});
  const krapOb = m.lijnOpbouw(krap);
  is('40,3 m: 25 BU met 0,8 m speling; een blindplaat erbij past in de ruimte', [krapOb.n, krapOb.speling, m.voegBlindToe(krap, krapOb, 0)], [25, 800, true]);
  const krap2 = m.lijnOpbouw(krap);
  is('daarna 26 BU en 0,036 m speling: de fout "minder dan 0,5 m", de lijn telt niet', [krap2.n, krap2.speling, m.lijnMeldingen(krap, krap2).some(x => x.soort === 'fout' && /Minder dan 0,25 m/.test(x.tekst)), m.lijnTelt(krap)], [26, 36, true, false]);
  krap.margeNegeren = true;
  is('het vinkje: geen fout meer, wel een let-op, en de lijn telt weer', [m.lijnMeldingen(krap).some(x => x.soort === 'fout'), m.lijnMeldingen(krap).some(x => /Bewust toegestaan/.test(x.tekst)), m.lijnTelt(krap)], [false, true, true]);
  is('te kort: de fout noemt de maat muur tot muur, met de marge', [m.lijnOpbouw(met({lengte:'2,5'})).fout, m.lijnOpbouw(met({lengte:'2,5', margeNegeren:true})).n], ['Te kort voor een armatuur: minstens 2,528 m muur tot muur (met 0,25 m vrij aan beide kanten).', 1]);
  /* ---- de wandmarge naar 0,25 m (de gebruiker, 10-12-2026, bij de DIALux-tekening:
     "ipv een marge van 500mm maak er 250 mm van"). Zijn lijn 1: 75,17 m muur tot muur,
     25 modules en 24 blindplaten = 49 BU = 74,872 m. ---- */
  const B25 = m.lijnOpbouw(met({lengte:'39,2', patroon:'half'}));
  is('39,2 m muur tot muur: 25 BU met precies 0,25 m speling, geen fout (met 0,5 m waren het er 23)', [B25.n, B25.speling, m.lijnMeldingen(met({lengte:'39,2', patroon:'half'})).some(x => x.soort === 'fout')], [25, 250, false]);
  /* 15-12-2026: "minimaal 250 mm per kant, en het liefst 500 mm" — tussen de twee een let-op, niet een fout */
  is('tussen 0,25 en 0,5 m: een let-op die het liefst 0,5 m noemt, geen fout; vanaf 0,5 m niets', [m.lijnMeldingen(met({lengte:'39,2', patroon:'half'})).filter(x => /liefst 0,5 m/.test(x.tekst)).map(x => x.soort), (m.lijnMeldingen(met({lengte:'39,2', patroon:'half'})).find(x => /liefst/.test(x.tekst)) || {tekst:''}).tekst.slice(0, 57), m.lijnMeldingen(met({lengte:'39,7', patroon:'half'})).filter(x => /liefst|Minder dan/.test(x.tekst))], [['letop'], '0,25 m vanaf de muur aan elke kant: minstens 0,25 m, maar', []]);
  is('de constanten: minstens 250, liefst 500', [m.MARGE_WAND, m.MARGE_LIEFST], [250, 500]);
  is('38,9 m: 23 BU, de 25 passen niet meer binnen 0,25 m', m.lijnOpbouw(met({lengte:'38,9', patroon:'half'})).n, 23);
  const L1z = met({lengte:'75,17', patroon:'half', aansluiting:'zelfbouw'});
  is('lijn 1 van de tekening (75,17 m, zelfbouw): 47 BU = 24 modules, 1,677 m speling; 49 BU laat 0,149 m over, minder dan 0,25', [m.lijnOpbouw(L1z).n, m.lijnOpbouw(L1z).speling], [47, 1677]);
  L1z.margeNegeren = true;
  is('met het vinkje: 49 BU, 25 modules, 0,149 m aan elke kant, een let-op in plaats van een fout', [m.lijnOpbouw(L1z).n, m.lijnOpbouw(L1z).speling, m.lijnOpbouw(L1z).posities.filter(p => p.soort === 'module').length, m.lijnMeldingen(L1z).filter(x => /toegestaan|Minder dan/.test(x.tekst)).map(x => x.soort + ':' + x.tekst.slice(0, 18))], [49, 149, 25, ['letop:Bewust toegestaan:']]);
  is('plug & play (2 x 25 cm profiel): 49 BU past ook met het vinkje niet in 75,17 m', m.lijnOpbouw(met({lengte:'75,17', patroon:'half', margeNegeren:true})).n, 47);
  is('de teksten noemen de maat uit MARGE_WAND: de fout en de let-op zeggen 0,25 m', [m.lijnMeldingen(krap).find(x => /Bewust toegestaan/.test(x.tekst)).tekst.indexOf('minder dan 0,25 m') > 0,
    m.lijnMeldingen(met({lengte:'40,3', patroon:'vrij', aantalBU:26, armaturen:[0, 25]})).some(x => /^Minder dan 0,25 m vanaf de muur/.test(x.tekst))], [true, true]);
  /* de maten vanaf de muur onder de tekening (de installateur, 7-12-2026) */
  const mp = m.maatpunten(A2, 1);
  is('maatpunten: begin op 0,5 m, positie 1 op 0,75 m (de invoer van 25 cm), positie 2 op 2,278 m, het einde op 39,2 m',
    [mp[0], mp[1], mp[2], mp[mp.length - 1]], [{mm:500, soort:'begin'}, {mm:750, soort:'pos', i:0}, {mm:2278, soort:'pos', i:1}, {mm:39200, soort:'eind'}]);
  is('bij een smalle BU elk vijfde nummer, plus het eerste en het laatste: 7 posities van de 25', m.maatpunten(A2, 5).filter(x => x.soort === 'pos').map(x => x.i + 1), [1, 5, 10, 15, 20, 25]);
  const mvM = m.lijnOpbouw(met({lengte:'39,7', patroon:'half', tussen:{12:'midden'}}));
  is('een tussenstuk krijgt zijn eigen maat, en alles erachter schuift 54 cm op', [m.maatpunten(mvM, 1).filter(x => x.soort === 'tussen').map(x => x.mm), m.maatpunten(mvM, 1).find(x => x.i === 13).mm - m.maatpunten(mvM, 1).find(x => x.i === 12).mm], [[mvM.begin + 250 + 13 * 1528], 1528 + 540]);
  /* de onderdelen per lijn in de PDF (7-12-2026): de lijsten per lijn, maal het aantal,
     tellen op tot de bestellijst van het project - anders staat er weer iets anders op
     de hoogwerker dan in de bestelling */
  const perLijn = {};
  [lijnA, lijnB].forEach(l => m.lijnArtikelen(l).forEach(a => { perLijn[a.code] = (perLijn[a.code] || 0) + a.aantal * l.aantal; }));
  is('onderdelen per lijn x aantal = de bestellijst van het project', Object.entries(perLijn).sort(), pa.totaal.map(a => [a.code, a.aantal]).sort());
  /* elke download een versienummer in de bestandsnaam (7-12-2026) */
  is('de bestandsnaam krijgt het versienummer voor .pdf', [m.metVersie('PB11673LS - Installateur - Project.pdf', 3), m.metVersie('Lichtlijn.PDF', 1)], ['PB11673LS - Installateur - Project - v3.pdf', 'Lichtlijn - v1.pdf']);
  /* ---- de UO-modules van 2039 mm, naar de materialenlijst van 7-12-2026 (project
     10160, docs/bronnen/lichtlijn/voorbeeld-materialen-per-lijn.xlsx): L1 is 32 BU met
     7 x 4060-UO-L-DA, 7 halve blindplaten (1015), 15 + 1 + 2 volle blindplaten,
     10 x 4584 + 1 x 3056, 26 kettingsets; L7 is 22 BU met 6 UO, 6 halve, 8 + 1 + 1 volle,
     7 x 4584 + 1 x 1528. De werktekening laat zien hoe: UO + halve plaat + 3 (L1) of 2
     (L7) volle platen, herhaald, met UO + halve plaat aan het einde. ---- */
  is('modulecode met UO', [m.moduleVelden('4060-UO-L-DA'), m.moduleCode({kelvin:'40', bundel:'60', opaal:false, uo:true, dali:true, ho:false})],
    [{kelvin:'40', bundel:'60', opaal:false, uo:true, dali:true, ho:false, nood:''}, '4060-UO-L-DA']);
  const uoMod = {kelvin:'40', bundel:'60', opaal:false, uo:true, dali:true, ho:false, code:''};
  const L1 = met({lengte:'50,396', patroon:'kwart', module:uoMod, montage:'ketting2', damwand:true, damwandType:'3.0', sensoren:{3:'ED', 1:'ES', 23:'ES'}});
  const L1ob = m.lijnOpbouw(L1);
  const soortBU = o => o.posities.map(p => p.soort[0] + p.bu).join(' ');
  is('L1: 25 posities, 32 BU: 7 UO-armaturen van 2 BU op 3 blindplaten, speling 0,5 m', [L1ob.n, L1ob.buTotaal, L1ob.posities.filter(p => p.uo).length, L1ob.speling, soortBU(L1ob).slice(0, 20)], [25, 32, 7, 500, 'm2 b1 b1 b1 m2 b1 b1']);
  const L1art = Object.fromEntries(m.lijnArtikelen(L1, L1ob).map(a => [a.code, a.aantal]));
  is('L1: de materialen van de lijst', ['4060-UO-L-DA', '1006321', '1006314', '1005065-ED', '1005065-ES', '1027708', '1027692', '1027715', '1027722', '1006444', '1024783'].map(c => L1art[c] || 0),
    [7, 7, 15, 1, 2, 10, 1, 1, 1, 23, 23]);
  const L7 = met({lengte:'35,116', patroon:'derde', module:uoMod, montage:'ketting2'});
  const L7ob = m.lijnOpbouw(L7);
  const L7art = Object.fromEntries(m.lijnArtikelen(L7, L7ob).map(a => [a.code, a.aantal]));
  is('L7: 16 posities, 22 BU: 6 UO op 2 blindplaten; 7 x 4584 + 1 x 1528', [L7ob.n, L7ob.buTotaal, L7art['4060-UO-L-DA'], L7art['1006321'], L7art['1006314'], L7art['1027708'], L7art['1027685']], [16, 22, 6, 6, 10, 7, 1]);
  is('L7: 16 montagepunten volgens de handleiding (de lijst zegt 18: 34,1 m / 2 + 1 = 18,05 naar beneden afgerond)', L7ob.montagepunten, 16);
  is('de UO-positie is 2 BU breed en de module erin 2039 mm', [L1ob.posities[0].mm, m.UO_MM, L1ob.posities[1].van - L1ob.posities[0].van], [3056, 2039, 3056]);
  is('nood op een UO-module: de -N-variant bestaat', m.noodCode('4060-UO-L-DA'), '4060-UO-L-DA-N');
  is('vrij patroon met UO: het budget telt een armatuur voor 2', [m.telPosities(10, 2, null), m.telPosities(10, 1, null), m.telPosities(10, 2, [0, 2]), m.telPosities(3, 2, null)], [8, 10, 8, 1]);
  is('damwandhaak naar keuze: 3,0 mm standaard (de KDW-haak 1024783 van de handleiding, stap 2C), 4,0 mm uit het werkboek', [m.damwandhaak('4.0').code, m.damwandhaak('3.0').code, m.damwandhaak('onzin').code, m.leegLijn().damwandType, m.DAMWANDHAKEN[0].id, !!m.artikel('1024783')], ['1088204', '1024783', '1024783', '3.0', '3.0', true]);
  /* ---- de materialenlijst per lijn inladen (7-12-2026): het echte project 10160 ---- */
  const rijenM = bladRijen(join(root, 'docs/bronnen/lichtlijn/voorbeeld-materialen-per-lijn.xlsx'), 1);
  const M = m.materialenUitRijen(rijenM);
  is('projectgegevens uit de kop van de lijst', [M.project.nr, M.project.naam, M.project.inst, M.project.datum], ['10160IB', 'Zwedenlaan', 'Hoogendoorn', '2026-03-26']);
  is('zes ruimtes in de volgorde van de lijst', M.ruimtes.map(r => r.naam), ['Hal 3 Stellingen', 'Hal 3 Open', 'Hal 3 Mezz', 'Hal 3 Laden', 'Hal 4 Stellingen', 'Hal 4 Open']);
  is('zeventien kolommen worden zes lijnen: identieke kolommen in een ruimte tellen als een lijn met een aantal',
    M.lijnen.map(r => r.labels[0] + (r.labels.length > 1 ? '-' + r.labels[r.labels.length - 1] : '') + ' x' + r.lijn.aantal), ['L1-L6 x6', 'L7 x1', 'L8 x1', 'L9 x1', 'L10-L15 x6', 'L16-L17 x2']);
  const l1 = M.lijnen[0].lijn, l7 = M.lijnen[1].lijn, l9 = M.lijnen[3].lijn;
  is('L1: 32 BU, 1 op 3, UO 4060-UO-L-DA, 50,396 m (de lijn plus de voorkeursmaat 0,5 m per kant), ketting met damwandhaak 3,0 mm, ED en 2 x ES',
    [M.lijnen[0].bu, l1.patroon, m.lijnModule(l1), l1.lengte, l1.montage, l1.damwand, l1.damwandType, l1.verstelbaar, Object.values(l1.sensoren).sort()],
    [32, 'kwart', '4060-UO-L-DA', '50,396', 'ketting2', true, '3.0', false, ['ED', 'ES', 'ES']]);
  is('L1: de sensoren gelijk verdeeld over de blindplaten, de master in het midden', Object.entries(l1.sensoren).map(([i, id]) => i + ':' + id), ['5:ES', '13:ED', '21:ES']);
  is('L7: 22 BU, 1 op 2; L9 (Hal 3 Laden) zonder damwandhaak en met 40120-UO-L-DA', [M.lijnen[1].bu, l7.patroon, l9.damwand, m.lijnModule(l9)], [22, 'derde', false, '40120-UO-L-DA']);
  /* de lijst rekende de montagepunten als lengte/2 + 1 (het werkboek); de tool sinds
     17-12-2026 met de handleiding: alleen daarin verschillen ze */
  is('nagerekend: alles klopt met de lijst behalve de montagepunten (de lijst 26 en 18 met lengte/2 + 1, de handleiding 23 en 16)',
    M.lijnen.map(r => r.verschillen.join('; ')), (() => { const r = n => '; de tool telt ' + n + ' montagepunten volgens de handleiding (minstens één per 2,3 m, de eerste 50–500 mm van de kop)';
      return ['1006444: lijst 26, tool 23; 1024783: lijst 26, tool 23' + r(23), '1006444: lijst 18, tool 16; 1024783: lijst 18, tool 16' + r(16), '1006444: lijst 18, tool 16; 1024783: lijst 18, tool 16' + r(16), '1006444: lijst 18, tool 16' + r(16), '1006444: lijst 26, tool 23; 1024783: lijst 26, tool 23' + r(23), '1006444: lijst 18, tool 16; 1024783: lijst 18, tool 16' + r(16)]; })());
  is('geen onbekende codes en geen opmerkingen per lijn', [M.meldingen, M.lijnen.map(r => r.meld.length)], [[], [0, 0, 0, 0, 0, 0]]);
  is('het werkboekvoorbeeld (1528-modules) als lijst: om en om en 1 op 2', (() => {
    const rijen = [['', 'Projectnummer:', '', 'P.1'], ['', 'Artikelcode', 'Omschrijving', 'Totaal', 'L1', 'L2'], ['', '', 'Draagprofielen', '', 'A', 'B'],
      ['', '1027685', '', '', '1', '1'], ['', '1027708', '', '', '8', '5'], ['', '1027715', '', '', '1', '1'], ['', '1027722', '', '', '1', '1'],
      ['', '40120-L-HO', '', '', '13', ''], ['', '40120-O-L', '', '', '', '6'], ['', '1006314', '', '', '9', '7'], ['', '1005065-M', '', '', '3', '3'], ['', '1006444', '', '', '18', '12']];
    const u = m.materialenUitRijen(rijen);
    return [u.project.nr, u.lijnen.map(r => [r.bu, r.lijn.patroon, m.lijnModule(r.lijn), r.lijn.nood.length, r.verschillen.join(';')])];
  })(), ['P.1', [[25, 'half', '40120-L-HO', 3, ''], [16, 'derde', '40120-O-L', 3, '']]]);
  is('datum uit Excel: een serieel getal, of een datumtekst', [m.excelDatum('46107'), m.excelDatum('2026-03-26'), m.excelDatum('')], ['2026-03-26', '2026-03-26', '']);
  is('verdelen: 3 over 12 plekken, 1 over 5, meer dan er plekken zijn', [m.verdeel(12, 3), m.verdeel(5, 1), m.verdeel(2, 3)], [[2, 6, 10], [2], [0, 1]]);
  is('het voorbeeld (?demo) op 39,7 en 25,95 m houdt dezelfde aantallen als het werkboek', [m.lijnOpbouw(met({lengte:'39,7', patroon:'half'})).n, m.lijnOpbouw(met({lengte:'25,95', patroon:'derde'})).n], [25, 16]);

  /* ---- de handleiding (Handleiding Lichtlijn PRX V1.1, 03-2025; de gebruiker, 17-12-2026:
     "alle info in lijn met de handleiding", de montagepunten zoals de handleiding, en
     advies over de automaat op het maximum aantal drivers) ---- */
  console.log('\nlichtlijn: de handleiding (montagepunten, zelfbouw, automaat)');
  {   /* eigen blok: de namen hieronder botsen niet met de rest */
  /* blad 2: "Minimaal 1 installatiepunt per 2,3 meter", de eerste 50-500 mm van de kop,
     daartussen max. 2300 mm. Op elke lengte van 2 tot 120 m, vol en om en om, plug & play
     en zelfbouw, met en zonder middenvoeding, en UO: de eerste en de laatste 50-500 mm
     van de kop, geen gat groter dan 2300 mm, en het minste aantal dat dat haalt. */
  is('de grenzen van de handleiding', [m.MONTAGE_KOP_MIN, m.MONTAGE_KOP_MAX, m.MONTAGE_TUSSEN_MAX], [50, 500, 2300]);
  const montageMis = [];
  let montageGeteld = 0;
  const uoM = {kelvin:'40', bundel:'120', opaal:false, dali:false, ho:false, uo:true, code:''};
  for(let dm = 20; dm <= 1200; dm += 3) for(const v of [{patroon:'vol'}, {patroon:'half', aansluiting:'zelfbouw'}, {patroon:'half', tussen:{6:'midden'}}, {patroon:'half', module:uoM}]){
    const o = m.lijnOpbouw(met(Object.assign({lengte:String(dm / 10).replace('.', ','), margeNegeren:true}, v)));
    if(!o.n) continue;
    montageGeteld++;
    const p = o.montagePlekken, L = o.lengteMm, gaten = p.slice(1).map((x, i) => x - p[i]);
    const goed = p.length === o.montageBasis && p.length >= 2 && p[0] >= 50 && p[0] <= 500 && L - p[p.length - 1] >= 50 && L - p[p.length - 1] <= 500
      && gaten.every(g => g > 0 && g <= 2300) && (p.length === 2 || (p.length - 2) * 2300 + 2 * 500 < L);
    if(!goed) montageMis.push(dm / 10 + ' m ' + JSON.stringify(v) + ': ' + p.join(','));
  }
  is('op elke lengte: de eerste en de laatste 50-500 mm van de kop, daartussen hoogstens 2300 mm, en niet meer punten dan nodig (' + montageGeteld + ' lijnen)', [montageGeteld > 1000, montageMis.slice(0, 3)], [true, []]);
  /* "Indien de module wordt geleverd met een Noodpakket is een extra punt verplicht": een
     extra punt per noodmodule, met zijn set, verstelbare beugel en damwandhaak; de
     Maximus op een blindplaat is geen noodpakket */
  const nm = met({lengte:'38,7', patroon:'half', margeNegeren:true, nood:[0, 2, 1], montage:'ketting2', verstelbaar:true, damwand:true});
  const nmOb = m.lijnOpbouw(nm), nmArt = Object.fromEntries(m.lijnArtikelen(nm, nmOb).map(a => [a.code, a.aantal]));
  is('twee noodmodules en een Maximus: 18 + 2 montagepunten, elk met set, verstelbare beugel en damwandhaak', [nmOb.montageBasis, nmOb.montageNood, nmOb.montagepunten, nmArt['1006444'], nmArt['1044965'], nmArt['1024783']], [18, 2, 20, 20, 20, 20]);
  is('de tekst noemt de maten en de extra punten', m.montageTekst(nmOb), '18 gelijk verdeeld over 38,7 m, het eerste en het laatste 0,483 m van de kop, daartussen om de 2,22 m (de handleiding: minstens één per 2,3 m, de eerste 50–500 mm van de kop), plus 2 extra: één per module met noodpakket, verplicht volgens de handleiding');
  is('een korte lijn: twee punten', [m.lijnOpbouw(met({lengte:'3', patroon:'half'})).montagePlekken, m.montageTekst(m.lijnOpbouw(met({lengte:'3', patroon:'half'})))], [[307, 1721], 'gelijk verdeeld over 2,028 m, het eerste en het laatste 0,307 m van de kop, 1,414 m uit elkaar (de handleiding: minstens één per 2,3 m, de eerste 50–500 mm van de kop)']);

  /* blad 1: de elektrische specificaties en "Maximaal aantal drivers op automaat",
     overgenomen uit de handleiding: [piek A, duur µs, B10, B16, C10, C16] */
  const HANDLEIDING_DRIVERS = {'60':[30, 200, 12, 19, 20, 32], '60DA':[20.9, 192, 18, 29, 30, 49], '75':[19, 280, 15, 24, 24, 40],
    '75DA':[25, 230, 12, 20, 20, 34], '115':[56.4, 132, 7, 12, 12, 20], '110DA':[5.1, 760, 10, 16, 16, 27]};
  is('de drivertabel van de tool is die van de handleiding', Object.fromEntries(Object.entries(m.DRIVERS).map(([k, d]) => [k, [d.piek, d.duur].concat(m.AUTOMATEN.map(A => d.max[A]))])), HANDLEIDING_DRIVERS);
  /* welke driver een module heeft volgt uit de code; de omschrijving uit de artikellijst
     moet dan het vermogen van die driver noemen (blad 1: 60-32W, 60W DALI, HO 75-22W,
     HO 75W DALI, UO 115-83W, UO 110W DALI) */
  const wattVan = {'60':/60-32 ?W/, '60DA':/60 ?(W|Watt)\b.*DALI/, '75':/75-22 ?W/, '75DA':/75(-22)? ?W.*DALI/, '115':/115-83 ?W/, '110DA':/110 ?W.*DALI/};
  const modulesData = globalThis.__lichtlijnModules;
  const driverMis = modulesData.filter(a => { const d = m.driverVan(a.code); return !d || !wattVan[d].test(a.oms) || (/DALI/.test(a.oms) !== /DA$/.test(d)); }).map(a => a.code + ' ' + m.driverVan(a.code));
  is('elke module van de artikellijst heeft een driver uit de tabel, en de omschrijving noemt zijn vermogen (' + modulesData.length + ' modules)', [modulesData.length >= 295, driverMis.slice(0, 5)], [true, []]);
  is('de noodvariant heeft dezelfde driver', ['40120-L', '40120-L-N', '4060-UO-L-DA', '4060-UO-L-DA-N', '40120-L-HO-NA', '40120-L-DA-HO'].map(m.driverVan), ['60', '60', '110DA', '110DA', '75', '75DA']);

  /* het advies, alleen als het nodig is: tot het maximum van een B10 niets (dan past
     elke automaat uit de tabel), daarboven info met de automaten die passen, en een
     let-op als zelfs een C16 het niet haalt */
  const autoMeld = (lijnen, l) => m.lijnMeldingen(l || lijnen[0], null, lijnen, [{id:'r', naam:'Hal'}]).filter(x => x.automaat && /^Automaat/.test(x.tekst));
  const volLijn = (n, extra) => met(Object.assign({ruimte:'r', margeNegeren:true, patroon:'vol', lengte:m.mTekst(n * 1528 + 500)}, extra || {}));
  is('12 drivers van 60 W: past op elke automaat, geen advies; 13: info, een B10 wordt 2 groepen', [autoMeld([volLijn(12)]).length, autoMeld([volLijn(13)]).map(x => x.soort), /Op één automaat: een B16, C10 of C16; met een B10 zijn het 2 groepen/.test(autoMeld([volLijn(13)])[0].tekst)], [0, ['info'], true]);
  is('33 drivers van 60 W: past op geen automaat uit de tabel, let op met het aantal groepen', [autoMeld([volLijn(33)]).map(x => x.soort), /past dit niet: met een B10 zijn het minstens 3 groepen, met een B16 2, met een C10 2 en met een C16 2/.test(autoMeld([volLijn(33)])[0].tekst)], [['letop'], true]);
  is('2 groepen: de modules over de fasen verdelen, of een deel apart voeden', /met een B10 zijn het 2 groepen — verdeel de modules dan over de fasen \(de fasekeuze L1, L2 of L3 op elke module, stap 6 van de handleiding\), elk met een eigen automaat, of voed een deel apart/.test(autoMeld([volLijn(13)])[0].tekst), true);
  /* meer groepen dan drie fasen, zelfs op een C16: dan is verdelen over de fasen niet genoeg */
  const uoKet = [0, 1, 2, 3].map(i => met({id:'u' + i, ruimte:'r', margeNegeren:true, patroon:'vol', doorlussen:i > 0, lengte:m.mTekst(16 * 3056 + 500), module:uoM}));
  /* (zo veel drivers op één voeding kan alleen op een rail die het kennisblad niet meer
     kent: dan houdt geen automaat hem, ook de C10 niet - tweede review 17-12-2026, toen
     raadde de tool daar nog een C10 aan) */
  is('64 UO-drivers doorgelust over 195,6 m: van geen automaat bekend dat hij kortsluitvast is (onbekend, niet nee), eerst een deel apart voeden, geen aantal groepen', autoMeld(uoKet).map(x => [x.soort, /Op 195,584 m draagrail is van geen automaat uit de tabel bekend dat hij kortsluitvast is \(het kennisblad gaat tot 94,74 m, zie Kortsluitvast\), ook niet verdeeld over de fasen: voed eerst een deel apart met een middenvoeding of een doorvoerstuk; elk deel is dan een eigen groep\.$/.test(x.tekst), /met een (B|C)1/.test(x.tekst), /valt af|vallen af/.test(x.tekst)]), [['letop', true, false, false]]);
  /* meer groepen dan drie fasen op een rail die het kennisblad wel kent: 62 × 60 W op
     94,736 m - de C16 valt af, de B16 en de C10 worden elk 4 groepen */
  is('62 drivers van 60 W op 62 BU: de C16 valt af, met een B16 of C10 4 groepen, meer dan de drie fasen', autoMeld([volLijn(62)]).map(x => [x.soort, /Een C16 valt af: 94,736 m draagrail is daarop niet kortsluitvast \(hoogstens 68,76 m, kennisblad Distrilight\)/.test(x.tekst), /past dit niet: met een B10 zijn het minstens 6 groepen, met een B16 4 en met een C10 4 — dat zijn meer groepen dan de drie fasen van één voeding: voed een deel apart/.test(x.tekst)]), [['letop', true, true]]);
  is('bij 2 tot 3 groepen niet die zin', /drie fasen van één voeding/.test(autoMeld([volLijn(33)])[0].tekst), false);
  const uoV = {module:uoM};
  is('UO 115 W: 7 op een B10 geen advies, 8 wel', [autoMeld([met({ruimte:'r', margeNegeren:true, patroon:'vol', lengte:m.mTekst(7 * 3056 + 500), module:uoM})]).length, autoMeld([met({ruimte:'r', margeNegeren:true, patroon:'vol', lengte:m.mTekst(8 * 3056 + 500), module:uoM})]).length], [0, 1]);
  /* doorlussen: de lijnen achter elkaar zitten op één voeding, de drivers tellen op */
  const k1 = volLijn(13, {id:'k1'}), k2 = volLijn(13, {id:'k2', doorlussen:true}), k3 = volLijn(13, {id:'k3', doorlussen:true});
  is('drie doorgeluste lijnen van 13: 39 op één voeding, op elke lijn dezelfde let-op', [m.voedingsGroepen([k1, k2, k3], [{id:'r'}]).map(g => g.drivers['60']), [k1, k2, k3].map(l => autoMeld([k1, k2, k3], l).map(x => x.soort).join()), /39 drivers van 60 W op één voeding: lijn 1, lijn 2 en lijn 3 \(doorgelust\)/.test(autoMeld([k1, k2, k3], k2)[0].tekst)], [[39], ['letop', 'letop', 'letop'], true]);
  is('niet doorgelust: drie groepen van 13', m.voedingsGroepen([volLijn(13, {id:'a'}), volLijn(13, {id:'b'}), volLijn(13, {id:'c'})], [{id:'r'}]).map(g => g.drivers['60']), [13, 13, 13]);
  is('een lijn ×3 doorgelust achter een andere: één voeding over alle kopieën', m.voedingsGroepen([volLijn(6, {id:'a'}), volLijn(6, {id:'b', doorlussen:true, aantal:3})], [{id:'r'}]).map(g => [g.drivers['60'], g.leden.length]), [[24, 4]]);
  /* een middenvoeding of doorvoerstuk maakt twee groepen (blad 4, stap 8C en 8D) */
  const mvl = volLijn(38, {tussen:{18:'midden'}, lengte:m.mTekst(38 * 1528 + 500 + 540)});
  is('38 modules met een middenvoeding na 19: twee groepen van 19, elk past op een B16', [m.voedingsGroepen([mvl], [{id:'r'}]).map(g => g.drivers['60']), autoMeld([mvl]).map(x => /tussen (de invoer en de middenvoeding|de middenvoeding en het eind).*Op één automaat: een B16, C10 of C16/.test(x.tekst))], [[19, 19], [true, true]]);
  /* verschillende drivers op één voeding: de strengste telt */
  const gem = [met({id:'g1', ruimte:'r', margeNegeren:true, patroon:'vol', lengte:m.mTekst(4 * 1528 + 500), module:{kelvin:'40', bundel:'120', opaal:false, dali:false, ho:true, uo:false, code:''}}),
               met({id:'g2', ruimte:'r', margeNegeren:true, patroon:'vol', doorlussen:true, lengte:m.mTekst(4 * 3056 + 500), module:uoM})];
  is('4 HO en 4 UO doorgelust: 8 drivers, de UO (7 op een B10) is de strengste', [m.voedingsGroepen(gem, [{id:'r'}]).map(g => g.drivers), autoMeld(gem).map(x => /8 drivers \(4 van 75 W \(HO\) en 4 van 115 W \(UO\)\).*hoogstens 7 op een B10, 12 op een B16, 12 op een C10 en 20 op een C16, de strengste/.test(x.tekst))], [[{'75':4, '115':4}], [true]]);
  /* het advies maakt een lijn nooit "fout" (dan telde hij niet meer mee): geen enkele
     automaat- of kortsluitvastmelding heeft soort fout, ook niet bij de uitersten */
  const uitersten = [[volLijn(60)], uoKet, gem, [met({ruimte:'r', patroon:'half', aansluiting:'zelfbouw', lengte:'74,9', margeNegeren:true})], [volLijn(62)], [volLijn(63)]];
  is('het advies is nooit een fout: geen automaatmelding met soort fout, en de lijn telt mee', [uitersten.every(ls => ls.every(l => m.lijnMeldingen(l, null, ls, [{id:'r', naam:'Hal'}]).filter(x => x.automaat).every(x => x.soort !== 'fout'))), uitersten.map(ls => m.lijnMeldingen(ls[0], null, ls, [{id:'r', naam:'Hal'}]).filter(x => x.automaat).length > 0), m.lijnTelt(volLijn(63))], [true, [true, true, true, true, true, true], true]);

  /* de sensorlast in watt (het sensorblad aan/uit: "Per sensor maximaal 600Watt belasting
     ivm inschakelpiek", 60W: 10 stuks / 115W: 5 stuks); het DALI-blad noemt geen maximum */
  const hoM = {kelvin:'40', bundel:'120', opaal:false, dali:false, ho:true, uo:false, code:''};
  const daM = {kelvin:'40', bundel:'120', opaal:false, dali:true, ho:false, uo:false, code:''};
  const sensLijn = (n, module, sensor, bu) => met(Object.assign({ruimte:'r', margeNegeren:true, patroon:'half', sensoren:{1:sensor}, lengte:m.mTekst((bu || 1) * n * 1528 + (n - 1) * 1528 + 500)}, module ? {module} : {}));
  const sensMeld = l => m.lijnMeldingen(l, null, [l], [{id:'r'}]).filter(x => /sensor/.test(x.tekst) && /600 W/.test(x.tekst)).map(x => x.soort + ':' + x.tekst.replace(/ —.*/, ''));
  const telMod = l => m.lijnOpbouw(l).posities.filter(p => p.soort === 'module').length;
  is('de proeflijnen hebben het aantal modules dat de proef noemt', [10, 11].map(n => telMod(sensLijn(n, undefined, 'BM'))).concat([8, 9].map(n => telMod(sensLijn(n, hoM, 'BM'))), [5, 6].map(n => telMod(sensLijn(n, uoM, 'BM', 2)))), [10, 11, 8, 9, 5, 6]);
  is('aan/uit-sensor: 10 × 60 W mag, 11 niet; 8 × 75 W (HO) mag, 9 niet; 5 × 115 W (UO) mag, 6 niet',
    [sensMeld(sensLijn(10, undefined, 'BM')).length, sensMeld(sensLijn(11, undefined, 'BM')), sensMeld(sensLijn(8, hoM, 'EB')).length, sensMeld(sensLijn(9, hoM, 'EB')), sensMeld(sensLijn(5, uoM, 'BM', 2)).length, sensMeld(sensLijn(6, uoM, 'BM', 2))],
    [0, ['letop:11 modules van 60 W op 1 aan/uit-sensor: het sensorblad geeft per sensor max. 600 W vanwege de inschakelpiek, dus hoogstens 10 modules van 60 W; bij meer een los relais.'],
     0, ['letop:9 modules van 75 W op 1 aan/uit-sensor: het sensorblad geeft per sensor max. 600 W vanwege de inschakelpiek, dus hoogstens 8 modules van 75 W; bij meer een los relais.'],
     0, ['letop:6 modules van 115 W op 1 aan/uit-sensor: het sensorblad geeft per sensor max. 600 W vanwege de inschakelpiek, dus hoogstens 5 modules van 115 W; bij meer een los relais.']]);
  is('een DALI-master schakelt de last niet: geen grens van 600 W, ook niet bij 20 modules', sensMeld(sensLijn(20, daM, 'BD')).length, 0);
  is('twee aan/uit-masters delen de last: 20 × 60 W op 2 sensoren mag', sensMeld(met({ruimte:'r', margeNegeren:true, patroon:'half', sensoren:{1:'BM', 37:'BM'}, lengte:m.mTekst(39 * 1528 + 500)})).length, 0);

  /* nood: een ongeschakelde voeding (handleiding blz. 5, het schema) */
  const noodInfo = l => m.lijnMeldingen(l, null, [l], [{id:'r'}]).filter(x => /^Noodpakket/.test(x.tekst)).map(x => [x.soort, !!x.lijnpagina, x.tekst]);
  is('noodmodules op de lijn: info, ook op de lijnpagina, met de ongeschakelde nood-L', [noodInfo(volLijn(4, {nood:[0, 3]})), noodInfo(volLijn(4, {nood:[1]})).map(x => x[2].slice(0, 60))],
    [[['info', true, 'Noodpakket: de 2 noodmodules op deze lijn hebben een ongeschakelde voeding nodig, de nood-L ("Un-Switched Supply as Emergency L wire", handleiding blz. 5); schakelaar en sensor schakelen alleen L1, L2 en L3.']], ['Noodpakket: de noodmodule op deze lijn heeft een ongeschakel']]);
  is('nood op een blindplaat (de Maximus) is geen noodpakket van de module', noodInfo(met({ruimte:'r', margeNegeren:true, patroon:'half', nood:[1, 3], lengte:'10'})).length, 0);

  /* FO en MV in de legenda, alleen als ze erin zitten (blz. 4, 8C en 8D) */
  is('legenda: FO en MV alleen als de lijn ze heeft', [m.tussenLegenda(m.lijnOpbouw(volLijn(8))).map(t => t.id), m.tussenLegenda(m.lijnOpbouw(volLijn(8, {tussen:{3:'midden'}, lengte:m.mTekst(8 * 1528 + 500 + 540)}))).map(t => t.id), m.tussenLegenda(m.lijnOpbouw(volLijn(8, {tussen:{1:'doorvoer', 5:'midden'}, lengte:m.mTekst(8 * 1528 + 500 + 1080)}))).map(t => t.id)], [[], ['mv'], ['fo', 'mv']]);
  is('de 50 m staat niet in de handleiding, en de melding zegt het', m.lijnMeldingen(volLijn(40), null, [volLijn(40)], [{id:'r'}]).filter(x => /^Lijn langer dan 50 m/.test(x.tekst)).map(x => /de artikellijst van Distrilight; de handleiding noemt geen lengte/.test(x.tekst)), [true]);

  /* de lijst van de binnendienst: begin en eind verschillend aangesloten */
  const kolomMeld = tel => m.lijnUitKolom({tel, label:'L1'}).meld.filter(x => /verschillend aangesloten/.test(x));
  is('een kolom met een Feed-In-Box en een eindkap: zelfbouw, met de melding', [m.lijnUitKolom({tel:{'1027708':3, '1027715':1, '1006406':1, '40120-L':5, '1006314':4}, label:'L1'}).lijn.aansluiting, kolomMeld({'1027708':3, '1027715':1, '1006406':1, '40120-L':5, '1006314':4})],
    ['zelfbouw', ['begin en eind zijn verschillend aangesloten (1027715 ×1, 1006406 ×1): die combinatie kent de tool nog niet; de lijn staat op zelfbouw, zonder de 0,25 m van de box — controleer de lengte en de aansluiting']]);
  is('plug & play of zelfbouw zoals de tool ze kent: geen melding', [kolomMeld({'1027708':3, '1027715':1, '1027722':1, '40120-L':5, '1006314':4}).length, kolomMeld({'1027708':3, '1006406':2, '1006376':1, '40120-L':5, '1006314':4}).length], [0, 0]);
  /* de lengte van de draagrail (het kennisblad, niet de handleiding) blijft, als info */
  is('boven 45 m nog het kennisblad Kortsluitvast, met de bron erbij', m.lijnMeldingen(volLijn(33), null, [volLijn(33)], []).filter(x => /^Kortsluitvast/.test(x.tekst)).map(x => [x.soort, /kennisblad Distrilight, niet in de handleiding/.test(x.tekst)]), [['info', true]]);
  /* kortsluitvast per voedingsgroep (review 17-12-2026): de rail van één voeding tegen het
     kennisblad, en het automaatadvies raadt geen automaat aan waarop die rail niet
     kortsluitvast is - verdeeld over de fasen ook niet, want elke fase loopt de hele rail */
  const ksMeld = (lijnen, l) => m.lijnMeldingen(l || lijnen[0], null, lijnen, [{id:'r', naam:'Hal'}]).filter(x => /^Kortsluitvast/.test(x.tekst)).map(x => x.soort + ':' + x.tekst.replace(/^.*langer zegt het niets\. /, ''));
  /* de rail is draagprofiel, zoals het kennisblad telt (62 BU = 94,74 m): zonder de koppen
     en de tussenstukken (tweede review 17-12-2026: toen telden die mee, en viel een lijn
     van precies 62 BU plug & play buiten het kennisblad) */
  const mvDelen = m.lijnDelen(m.lijnOpbouw(mvl));
  is('de delen van een lijn met een middenvoeding: het draagprofiel van elk deel (19 BU), met de koppen en het tussenstuk de hele lijn', [mvDelen.map(d => d.mm), mvDelen[0].mm + mvDelen[1].mm + 2 * 250 + 540 === m.lijnOpbouw(mvl).lengteMm], [[19 * 1528, 19 * 1528], true]);
  is('62 BU plug & play en zelfbouw: allebei 94,736 m draagrail', [volLijn(62), volLijn(62, {aansluiting:'zelfbouw', lengte:m.mTekst(62 * 1528)})].map(l => m.voedingsGroepen([l], [{id:'r'}])[0].railMm), [94736, 94736]);
  /* de B10 en de C10: met de regel waarmee het kennisblad gemaakt is (de kortsluitstroom
     aan het eind van de rail minstens de aanspreekstroom, 5 × In bij B, 10 × In bij C);
     die regel geeft de vier regels van het kennisblad hun eigen lengte terug */
  is('de afleiding geeft de vier regels van het kennisblad hun eigen lengte terug (de B16 omdat het blad bij 94,74 m ophoudt), en de B10 en de C10 minstens 94,74 m',
    [Object.keys(m.KORTSLUITVAST).map(A => m.kortsluitvastAfgeleid(A) === m.KORTSLUITVAST[A]), ['B10', 'B16', 'C10', 'C16'].map(m.aanspreekstroom), m.AUTOMATEN.map(m.kortsluitvastTot)],
    [[true, true, true, true], [50, 80, 100, 160], [94740, 94740, 94740, 68760]]);
  is('het advies met de rail: 25 × 60 W op 74,872 m - de C16 valt af, op 60 m niet; tot 94,74 m blijven de B10, B16 en C10, daarboven valt alles af',
    [m.automaatAdvies({drivers:{'60':25}, onbekend:0, railMm:74872}), m.automaatAdvies({drivers:{'60':25}, onbekend:0, railMm:60000}).past, m.automaatAdvies({drivers:{'60':25}, onbekend:0, railMm:94740}).kortTe, m.automaatAdvies({drivers:{'60':25}, onbekend:0, railMm:94741})],
    [{soort:'letop', n:25, soorten:['60'], past:[], nodig:{B10:3, B16:2, C10:2}, kortTe:['C16'], max:[12, 19, 20, 32]}, ['C16'], ['C16'], {soort:'letop', n:25, soorten:['60'], past:[], nodig:{}, kortTe:['B10', 'B16', 'C10', 'C16'], max:[12, 19, 20, 32]}]);
  is('17 × 60 W op een lijn van 100 m (99,32 m draagrail): geen "Op één automaat: een C10" meer', autoMeld([volLijn(17, {patroon:'kwart', lengte:'100'})]).map(x => [/Op één automaat/.test(x.tekst), /Op 99,32 m draagrail is van geen automaat uit de tabel bekend dat hij kortsluitvast is/.test(x.tekst)]), [[false, true]]);
  const zb75 = met({ruimte:'r', patroon:'half', aansluiting:'zelfbouw', lengte:'74,9', margeNegeren:true});
  is('de 74,9 m zelfbouwlijn (25 × 60 W): geen C16 meer in het advies, met de reden; de kennisbladmelding zegt hetzelfde',
    [autoMeld([zb75]).map(x => [x.soort, /Een C16 valt af: 74,872 m draagrail is daarop niet kortsluitvast \(hoogstens 68,76 m, kennisblad Distrilight\), ook niet verdeeld over de fasen\. Op één automaat uit de tabel past dit niet: met een B10 zijn het minstens 3 groepen, met een B16 2 en met een C10 2 —/.test(x.tekst)]), ksMeld([zb75])],
    [[['letop', true]], ['info:Op een C16 is dit niet kortsluitvast, op een B10, B16 of C10 wel.']]);
  is('de kennisbladmelding helemaal, één keer', m.lijnMeldingen(zb75, null, [zb75], [{id:'r', naam:'Hal'}]).filter(x => /^Kortsluitvast/.test(x.tekst)).map(x => x.tekst),
    ['Kortsluitvast (kennisblad Distrilight, niet in de handleiding): 74,872 m draagrail op deze lijn; het kennisblad geeft hoogstens 94,74 m op een B16, 68,76 m op een C16, 90 m op een B25 en 45 m op een C25, en niets langer. Een B10 en een C10 staan er niet op; de tool leidt af dat ze minstens 94,74 m houden (afgeleid, open punt 45): hun aanspreekstroom, 50 A en 100 A (de Icm volgens het kennisblad: 5 × In bij type B en 10 × In bij type C), ligt niet boven de 120 A kortsluitstroom die het kennisblad bij 94,74 m geeft; langer zegt het niets. Op een C16 is dit niet kortsluitvast, op een B10, B16 of C10 wel.']);
  const ks1 = volLijn(13, {id:'ks1', patroon:'half', lengte:'40', margeNegeren:false}), ks2 = volLijn(13, {id:'ks2', patroon:'half', lengte:'40', margeNegeren:false, doorlussen:true});
  const ks57 = l => met(Object.assign({ruimte:'r', patroon:'half', lengte:'57,6'}, l || {}));
  is('per voedingsgroep: twee doorgeluste lijnen van 40 m zijn 76,4 m draagrail op één voeding (melding op allebei), elk apart niets; een middenvoeding knipt 57,6 m in twee delen onder 45 m',
    [ksMeld([ks1, ks2], ks1), ksMeld([ks1, ks2], ks2).length, ksMeld([ks1, Object.assign({}, ks2, {doorlussen:false})], ks1), ksMeld([ks57()]), ksMeld([ks57({tussen:{18:'midden'}})]), m.voedingsGroepen([ks1, ks2], [{id:'r'}]).map(g => g.railMm)],
    [['info:Op een C16 is dit niet kortsluitvast, op een B10, B16 of C10 wel.'], 1, [], ['info:Elke automaat uit de handleiding houdt dit (B10, B16, C10 en C16).'], [], [76400]]);
  is('de grenzen van het kennisblad in BU: 45 BU houdt een C16, 46 niet; 62 BU houdt een B16, 63 niet (ook zelfbouw)', [ksMeld([volLijn(45)]), ksMeld([volLijn(46)]), ksMeld([volLijn(62)]), ksMeld([volLijn(63)]), ksMeld([volLijn(63, {aansluiting:'zelfbouw', lengte:m.mTekst(63 * 1528)})])],
    [['info:Elke automaat uit de handleiding houdt dit (B10, B16, C10 en C16).'], ['info:Op een C16 is dit niet kortsluitvast, op een B10, B16 of C10 wel.'], ['info:Op een C16 is dit niet kortsluitvast, op een B10, B16 of C10 wel.'],
     ['letop:Langer dan 94,74 m gaat het kennisblad niet: van geen automaat uit de handleiding is bekend dat hij dit houdt (open punt 45). Voed een deel apart met een middenvoeding of een doorvoerstuk.'], ['letop:Langer dan 94,74 m gaat het kennisblad niet: van geen automaat uit de handleiding is bekend dat hij dit houdt (open punt 45). Voed een deel apart met een middenvoeding of een doorvoerstuk.']]);
  /* een lijn ×3 waarvan de laatste kopie doorgelust is in de volgende: niet "elk van de 3" */
  const k3x = volLijn(13, {id:'k3x', aantal:3}), kna = volLijn(7, {id:'kna', doorlussen:true});
  is('een lijn ×3 met de laatste kopie doorgelust in de volgende lijn: "op lijn 1 en lijn 2", niet "elk van de 3"; zonder die lijn wel',
    [autoMeld([k3x, kna], k3x).map(x => /^Automaat: 13 drivers van 60 W op lijn 1 en lijn 2 \(elk een eigen voeding\)\./.test(x.tekst) ? 'apart' : /20 drivers van 60 W op één voeding: lijn 3 en lijn 4 \(doorgelust\)/.test(x.tekst) ? 'keten' : x.tekst.slice(0, 60)), autoMeld([k3x], k3x).map(x => /op elk van de 3 identieke lijnen/.test(x.tekst))],
    [['apart', 'keten'], [true]]);
  /* de sensorlast in een samen geschakelde ruimte: één master schakelt alle lijnen */
  const RS = [{id:'s', naam:'Hal', samen:true}], RP = [{id:'s', naam:'Hal'}];
  const sl = (id, sensor, lengte) => met({id, ruimte:'s', patroon:'half', lengte:lengte || '25', sensoren:{1:sensor}});
  const sk = [sl('s1', 'BM'), sl('s2', 'BS'), sl('s3', 'BS')];
  const wMeld = (lijnen, R) => lijnen.map(l => m.lijnMeldingen(l, null, lijnen, R).filter(x => /600 W/.test(x.tekst)).map(x => x.soort + ':' + x.tekst.slice(0, 90)));
  is('samen geschakeld: 3 × 8 × 60 W op één BEG Master is 1440 W - de let-op bij de lijn met de master; per lijn geschakeld 480 W, niets; 2 × 5 × 60 W samen precies 600 W, niets',
    [wMeld(sk, RS), wMeld(sk, RP), wMeld([sl('t1', 'BM', '15,8'), sl('t2', 'BS', '15,8')], RS), [sk[0]].map(l => m.lijnOpbouw(l).posities.filter(p => p.soort === 'module').length), m.lijnOpbouw(sl('t1', 'BM', '15,8')).posities.filter(p => p.soort === 'module').length],
    [[['letop:In de ruimte (samen geschakeld) 24 modules van 60 W, samen 1440 W, op 1 aan/uit-sensor: he'], [], []], [[], [], []], [[], []], [8], 5]);
  const u11 = met({id:'u1', ruimte:'s', margeNegeren:true, patroon:'half', sensoren:{1:'BM'}, lengte:m.mTekst(21 * 1528 + 500)});
  is('één lijn van 11 × 60 W in een samen geschakelde ruimte: één let-op (die van de ruimte), niet ook die van de lijn', [m.lijnOpbouw(u11).posities.filter(p => p.soort === 'module').length, wMeld([u11], RS)[0].map(x => x.slice(0, 40))], [11, ['letop:In de ruimte (samen geschakeld) 11']]);
  /* elke lijn maal zijn aantal, en een DALI-master schakelt de last niet (tweede review
     17-12-2026: beide stonden in de tekst, geen proef keek ernaar) */
  const sx = [sl('x1', 'BM', '15,8'), Object.assign(sl('x2', 'BS', '15,8'), {aantal:3})];
  const sd = [Object.assign(sl('d1', 'BD'), {module:daM}), sl('d2', 'BM')];
  const s2x = [Object.assign(sl('y1', 'BM', '18,9'), {aantal:2})];
  is('samen geschakeld: een slave-lijn ×3 telt drie keer (20 × 60 W op 1 sensor); een DALI-master telt niet als aan/uit-sensor (8 × 60 W en 8 × 60 W DALI op 1 sensor, 960 W); een masterlijn ×2 zijn twee sensoren (2 × 6 × 60 W, 360 W per sensor)',
    [wMeld(sx, RS), wMeld(sd, RS), m.lijnOpbouw(s2x[0]).posities.filter(p => p.soort === 'module').length, wMeld(s2x, RS)],
    [[['letop:In de ruimte (samen geschakeld) 20 modules van 60 W, samen 1200 W, op 1 aan/uit-sensor: he'], []], [[], ['letop:In de ruimte (samen geschakeld) 16 modules van 60 W, samen 960 W, op 1 aan/uit-sensor: het']], 6, [[]]]);
  /* de legenda van de kop volgt de aansluiting; namen uit de handleiding houden hun hoofdletters */
  is('legenda van de kop per aansluiting, en Feed-In-Box blijft Feed-In-Box', [m.aansluiting('plug').legenda, m.aansluiting('zelfbouw').legenda, m.hoofdletter(m.aansluiting('plug').legenda), m.kleineletter(m.aansluiting('plug').naam).slice(0, 40)],
    ['invoer / afdekking (Feed-In-Box / End-Box)', 'begin: eindkap + feed-in-kabel; eind: eindkap', 'Invoer / afdekking (Feed-In-Box / End-Box)', 'plug & play — invoer en afdekking (Feed-']);
  /* de reden "volgens de handleiding" alleen als het aantal punten verschilt */
  const lijstRijen = extra => [['', 'Projectnummer:', '', 'P.2'], ['', 'Artikelcode', 'Omschrijving', 'Totaal', 'L1'], ['', '', 'Draagprofielen', '', 'A'],
    ['', '1027685', '', '', '1'], ['', '1027708', '', '', '8'], ['', '1027715', '', '', '1'], ['', '1027722', '', '', '1'], ['', '40120-L-HO', '', '', '13'], ['', '1006314', '', '', '9'], ['', '1005065-M', '', '', '3']].concat(extra);
  is('importverslag: een ander montageartikel bij hetzelfde aantal punten krijgt geen reden; een ander aantal wel',
    [m.materialenUitRijen(lijstRijen([['', '1006413', '', '', '18'], ['', '1044965', '', '', '18']])).lijnen[0].verschillen, m.materialenUitRijen(lijstRijen([['', '1006444', '', '', '20']])).lijnen[0].verschillen.length],
    [['1044965: lijst 18, tool 0'], 2]);
  /* de sets zijn alternatieven per punt: 9 ketting + 9 staalkabel zijn 18 punten (tweede
     review 17-12-2026: toen gold het meeste van één artikel, 9) */
  is('importverslag: twee soorten sets die samen het aantal punten van de tool zijn krijgen geen reden; 12 + 8 wel',
    [m.materialenUitRijen(lijstRijen([['', '1006444', '', '', '9'], ['', '1006420', '', '', '9']])).lijnen[0].verschillen.filter(v => /handleiding/.test(v)).length, m.materialenUitRijen(lijstRijen([['', '1006444', '', '', '12'], ['', '1006420', '', '', '8']])).lijnen[0].verschillen.filter(v => /handleiding/.test(v)).length],
    [0, 1]);
  /* ook de twee damwandhaken tellen samen, en de beugel telt als punten (derde review
     17-12-2026: die twee konden terug zonder dat een proef rood werd) */
  is('importverslag: de twee damwandhaken samen (9 + 9 = 18) en de beugel (12 sets + 18 beugels: 18 punten) krijgen geen reden; 9 + 8 haken wel',
    [m.materialenUitRijen(lijstRijen([['', '1024783', '', '', '9'], ['', '1088204', '', '', '9']])).lijnen[0].verschillen.filter(v => /handleiding/.test(v)).length, m.materialenUitRijen(lijstRijen([['', '1006444', '', '', '12'], ['', '1044965', '', '', '18']])).lijnen[0].verschillen.filter(v => /handleiding/.test(v)).length, m.materialenUitRijen(lijstRijen([['', '1024783', '', '', '9'], ['', '1088204', '', '', '8']])).lijnen[0].verschillen.filter(v => /handleiding/.test(v)).length],
    [0, 0, 1]);
  /* de bedrading die geen functie heeft om te bewijzen: de legenda en de aansluiting op het
     scherm en in de PDF lezen de aansluiting van de lijn, en de lijnpagina vraagt
     uitEndBox (tweede review 17-12-2026: met die regels teruggezet bleef alles groen) */
  const llHtml = readFileSync(join(root, 'lichtlijn.html'), 'utf8');
  is('de legenda op het scherm en in de PDF, de aansluiting en de End-Box op de lijnpagina komen uit de lijn',
    [llHtml.includes("'<span><i class=\"kop\"></i> ' + aansluiting(lijn.aansluiting).legenda + '</span>"), llHtml.includes("['kop', hoofdletter(aansluiting(lijn.aansluiting).legenda)]"), llHtml.includes("para('Aansluiting: ' + kleineletter(aansluiting(lijn.aansluiting).naam)"), llHtml.includes("(lijn.doorlussen ? (uitEndBox(lijn, P.lijnen, P.ruimtes) ? '. Gevoed vanuit de vorige lijn: de feed-out kabel 1006390 komt uit de End-Box")],
    [true, true, true, true]);
  /* de blindplaten zoals de bestellijst ze telt (melding 11, 18-12-2026): de lijn uit de
     DXF die de gebruiker naast het werkboek V6 legde - 28 BU, 10 armaturen, nood op vier
     blindplaten - heeft 14 gewone platen en 4 met Maximus (het werkboek: 1006314 ×14,
     1005065-M ×4); scherm en lijnpagina zeiden "18 blindplaten, waarvan 4 met nood" */
  const dxfLijn = met({ruimte:'r', lengte:'46,369', patroon:'derde', nood:[1, 10, 19, 26]});
  const btTel = l => { const ob = m.lijnOpbouw(l), tel = {}; m.lijnArtikelen(l, ob).forEach(a => { tel[a.code] = a.aantal; });
    const bp = (m.BLINDPLATEN.find(b => b.id === l.blindplaat) || m.BLINDPLATEN[0]).code;
    return JSON.stringify(m.blindTelling(ob)) === JSON.stringify({gewoon:tel[bp] || 0, nood:tel[m.NOOD_BLINDPLAAT] || 0, sensor:m.SENSOREN.reduce((t, x) => t + (tel[x.code] || 0), 0)}); };
  const btLijnen = [dxfLijn, met({ruimte:'r', lengte:'20', patroon:'kwart', blindplaat:'aluminium', nood:[2], sensoren:{1:'BM', 5:'BS'}}),
    met({ruimte:'r', margeNegeren:true, patroon:'half', lengte:m.mTekst(5 * 3056 + 4 * 1528 + 500), module:uoM, sensoren:{1:'BM'}, nood:[3]})];
  is('de blindplaten op het scherm en de lijnpagina zijn die van de bestellijst: 14 gewone en 4 met Maximus op de DXF-lijn; ook met aluminium, sensoren, UO en nood op een plaat',
    [m.lijnOpbouw(dxfLijn).buTotaal, m.blindTelling(m.lijnOpbouw(dxfLijn)), btLijnen.map(btTel), btLijnen.slice(1).map(l => m.blindTelling(m.lijnOpbouw(l)))],
    [28, {gewoon:14, nood:4, sensor:0}, [true, true, true], [{gewoon:3, nood:1, sensor:2}, {gewoon:2, nood:1, sensor:1}]]);
  /* wat het scherm en de lijnpagina er werkelijk over zeggen, uit lijnTelling (review
     18-12-2026: een broncontrole op de PDF-regel bleef groen met de oude som terug, en het
     scherm zei "1 armaturen" waar de PDF "1 armatuur" schreef) */
  const telVan = l => { const t = m.lijnTelling(l, m.lijnOpbouw(l)); return [t.regels, t.zin]; };
  is('scherm en lijnpagina: de DXF-lijn 14 blindplaten en apart 4 met Maximus; aluminium met sensoren; één armatuur in het enkelvoud',
    [telVan(dxfLijn), telVan(btLijnen[1]), telVan(met({ruimte:'r', lengte:'3', patroon:'half'})), telVan(met({ruimte:'r', lengte:'3', patroon:'half', nood:[0]}))],
    [[[[10, 'armaturen'], [14, 'blindplaten (kunststof)'], [4, 'blindplaten + Maximus (nood, 1005065-M)']], '10 armaturen, 14 blindplaten en 4 blindplaten + Maximus (nood)'],
     [[[3, 'armaturen'], [3, 'blindplaten (aluminium)'], [1, 'blindplaat + Maximus (nood, 1005065-M)'], [2, 'blindplaten + sensor']], '3 armaturen, 3 blindplaten, 1 blindplaat + Maximus (nood) en 2 blindplaten + sensor'],
     [[[1, 'armatuur'], [0, 'blindplaten (kunststof)']], '1 armatuur, 0 blindplaten'],
     [[[1, 'armatuur, waarvan 1 met nood'], [0, 'blindplaten (kunststof)']], '1 armatuur (1 met nood), 0 blindplaten']]);
  is('het scherm en de lijnpagina nemen hun tekst uit lijnTelling, en de oude som (met de Maximus erbij) is weg',
    [llHtml.includes("...lijnTelling(lijn, ob).regels.map(([n, t]) => el('div', {}, [el('b', {text:String(n)}), el('span', {text:t})])),"), llHtml.includes("+ '   ·   ' + lijnTelling(lijn, ob).zin + '.', 8.5, C.tekst);"), llHtml.includes("el('span', {text:(ob.profielen.length === 1 ? 'draagprofiel' : 'draagprofielen') + ': ' + profTxt})"), llHtml.includes('String(blind + sens + noodB)'), /const sens = ob\.posities\.filter\(p => p\.sensor\)\.length, blind = ob\.posities\.filter\(p => p\.soort === 'blind'\)\.length/.test(llHtml)],
    [true, true, true, false, false]);
  }

  /* ---- de werktekening (PDF) inlezen (7-12-2026): de tekening waarmee de binnendienst
     de lijnen van project 10160 deelde (docs/bronnen/lichtlijn/voorbeeld-werktekening.pdf):
     de lijnen rood (elke lijn dubbel getekend), de armaturen gele symbolen van 34 pt,
     de sensoren gele stipjes, de nummers L1 … L17 als tekst met een ToUnicode-tabel,
     de stellingen blauwe vlakken, geen schaal en geen maten. De tool leest de PDF met
     pdf-lib, dezelfde code als in de browser. ---- */
  const PDFLIB = require(join(root, 'vendor/pdf-lib.min.js'));
  is('content stream: getallen, namen, teksten met escapes, hex, arrays, dict en een inline image',
    m.pdfOpdrachten('1 0 0 1 10 20 cm /F1 7 Tf [(L\\)1) -5445 <002F0014>] TJ << /MCID 3 >> BDC BI /W 2 ID xx EI 0.5 g').map(o => o.op + ':' + JSON.stringify(o.a)),
    ['cm:[1,0,0,1,10,20]', 'Tf:["/F1",7]', 'TJ:[[{"bytes":[76,41,49]},-5445,{"bytes":[0,47,0,20]}]]', 'BDC:[["/MCID",3]]', 'g:[0.5]']);
  is('ToUnicode: bfchar en bfrange (doorlopend en als lijst)', (() => {
    const t = m.cmapTabel('1 begincodespacerange <0000> <FFFF> endcodespacerange 2 beginbfchar <0013> <0030> <002F> <004C> endbfchar 2 beginbfrange <0014> <0016> <0031> <0020> <0021> [<0041> <0042>] endbfrange');
    return [t[0x13], t[0x2F], t[0x14], t[0x16], t[0x20], t[0x21]]; })(), ['0', 'L', '1', '3', 'A', 'B']);
  is('kleurklasse: rood is een lijn, geel een symbool, blauw een vlak, de rest grijs', [[1, 0, 0], [1, 0.831, 0], [0, 0.498, 1], [0.588, 0.588, 0.588], null].map(m.kleurKlasse), ['rood', 'geel', 'blauw', 'overig', 'overig']);
  /* een pagina in het klein: een lijn dubbel en in twee stukken getekend, een armatuur
     (lange streep) en een sensor (stipje) erop, het label eronder, een blauw vlak */
  const klein = m.tekeningUitOpdrachten(m.pdfOpdrachten(
    '1 0 0 RG 10 100 m 110 100 l S 10 101.5 m 60 101.5 l S 60 101.5 m 110 101.5 l S '
    + '1 0.83 0 RG 30 99 m 50 99 l S 30 101 m 50 101 l S 80 100 m 81 100 l S 80.6 100.5 m 81 100.5 l S '
    + '0 0.5 1 RG 5 90 m 115 90 l 115 120 l 5 120 l h S '
    + 'BT /F1 8 Tf 1 0 0 1 8 92 Tm [<002F0014>] TJ ET'), {fonts:{'/F1':{bytes:2, tabel:{0x2F:'L', 0x14:'1'}}}});
  is('vormen en teksten uit de opdrachten, met hun plaats', [klein.vormen.length, klein.teksten.map(t => t.tekst + '@' + t.x + ',' + t.y)], [8, ['L1@8,92']]);
  const kleinO = m.werktekeningOntleden(klein);
  is('dubbel en in stukken getekend is een lijn, gelezen vanaf het label; armatuur en sensor erop; een vlak',
    [kleinO.lijnen.length, kleinO.lijnen[0].labels.map(l => l.tekst), [kleinO.lijnen[0].x1, kleinO.lijnen[0].x2, kleinO.lijnen[0].len], kleinO.lijnen[0].symbolen.map(s => s.soort[0] + s.t), kleinO.vlakken.length, kleinO.aantallen],
    [1, ['L1'], [10, 110, 100], ['m30', 's70.5'], 1, {lijnen:1, labels:1, modules:1, sensoren:1}]);
  /* de echte tekening */
  const wtTek = await m.werktekeningLezen(readFileSync(join(root, 'docs/bronnen/lichtlijn/voorbeeld-werktekening.pdf')), PDFLIB);
  const WT = m.werktekeningOntleden(wtTek);
  is('de werktekening van project 10160: een pagina, 1816 vormen, de labels L1 t/m L17 als tekst', [wtTek.paginas, wtTek.vormen.length, wtTek.teksten.map(t => t.tekst).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).join(' ')],
    [1, 1816, 'L1 L2 L3 L4 L5 L6 L7 L8 L9 L10 L11 L12 L13 L14 L15 L16 L17']);
  is('16 getekende lijnen met 17 nummers (L8 en L9 boven elkaar), 114 armaturen en 46 sensoren zoals de lijst, niets los', [WT.aantallen, WT.los, WT.lijnen.find(l => l.labels.length > 1).labels.map(l => l.tekst)],
    [{lijnen:16, labels:17, modules:114, sensoren:46}, {symbolen:0, labels:[]}, ['L8', 'L9']]);
  const wtL1 = WT.lijnen[0];
  is('L1: gelezen vanaf het label (onderaan), 786,7 pt lang, armatuur-sensor-armatuur-… in de volgorde van de tekening', [wtL1.labels[0].tekst, [wtL1.x1, wtL1.y1, wtL1.x2, wtL1.y2], wtL1.len, wtL1.symbolen.map(s => s.soort[0]).join('')], ['L1', [75.2, 371.3, 75.2, 1158], 786.7, 'msmmsmmmsm']);
  /* gekoppeld aan de lijnen uit de materialenlijst (M hierboven), op het nummer */
  const PW = {ruimtes:M.ruimtes, lijnen:M.lijnen.map(r => JSON.parse(JSON.stringify(r.lijn))), werktekening:null};
  const kop = m.werktekeningKoppelen(WT, PW.lijnen, PW.ruimtes);
  const pl1 = kop.lijnen[0].gevonden[0].plaatsing;
  is('L1 tegen de lijn van 32 BU: de schaal op de steek van de armaturen 60,2 mm/pt, getekend 47,363 m, de sensoren op de blindplaten 1, 11 en 22', [Math.round(pl1.schaal * 10) / 10, pl1.lengteMm, pl1.sensorIdx, pl1.verschillen], [60.2, 47363, [1, 11, 22], []]);
  is('alle lijnen van het project gevonden, niets ontbreekt, geen splitsing (L1 t/m L6 zijn gelijk getekend), geen nummer zonder lijn', [kop.lijnen.map(k => k.gevonden.length), kop.lijnen.every(k => !k.ontbreekt.length && !k.splitsen), kop.zonderLijn], [[6, 1, 1, 1, 6, 2], true, []]);
  const wtVerslag = m.werktekeningToepassen(PW, WT, 'voorbeeld-werktekening.pdf');
  is('toegepast: de sensoren van L1 t/m L6 op 2, 12 en 23 (slave, master, slave), van L7 op 2 en 14; elke lijn is op de tekening 2 m korter getekend dan de lijst lang is',
    [PW.lijnen[0].sensoren, PW.lijnen[1].sensoren, PW.lijnen.map(l => l.werktekening.lengteMm), PW.lijnen[0].werktekening.labels.length], [{1:'ES', 11:'ED', 22:'ES'}, {1:'ES', 13:'ED'}, [47363, 32115, 32115, 32115, 47357, 32121], 6]);
  is('het verslag: elke lijn een let-op (korter getekend), L8 en L9 boven elkaar', [wtVerslag.length, wtVerslag.every(v => v.soort === 'letop'), wtVerslag[2].tekst.includes('L8 ligt op dezelfde getekende lijn als L9 (boven elkaar)')], [6, true, true]);
  is('de lijn zelf waarschuwt: 47,363 m getekend, de lijn is 2,033 m langer', m.lijnMeldingen(PW.lijnen[0]).filter(x => x.soort === 'letop').map(x => [x.tekst.includes('deze lijn 47,363 m getekend'), x.tekst.includes('49,396 m, 2,033 m langer')]), [[true, true]]);
  is('P.werktekening bewaart de tekening met per label de lijn van de tool', [PW.werktekening.lijnen.length, PW.werktekening.lijnen[7].labels.map(l => l.tekst + '>' + l.lijnId + '/' + l.k), PW.werktekening.lijnen[0].labels[0].lijnId === PW.lijnen[0].id, PW.werktekening.lijnen[5].labels[0].k],
    [16, ['L8>' + PW.lijnen[2].id + '/0', 'L9>' + PW.lijnen[3].id + '/0'], true, 5]);
  const prim = m.overzichtPrimitieven(PW.werktekening, PW.lijnen, PW.ruimtes);
  is('het overzicht: de nummers van de tool bij het begin van elke lijn, 8/9 op de gedeelde lijn; elke gekoppelde lijn toont de armaturen van het project (114, zoals getekend: 8 en 9 elk hun eigen) en geen getekend symbool meer',
    [prim.items.filter(i => i.soort === 'nummer').map(i => i.tekst).join(' '), prim.items.filter(i => i.soort === 'plaat' && i.module).length, prim.items.filter(i => i.soort === 'module').length, m.overzichtSvg(prim).startsWith('<svg')],
    ['1 2 3 4 5 6 7 8/9 10 11 12 13 14 15 16 17', 114, 0, true]);
  /* een PDF heeft geen maten: de opbouw wordt over de getekende lijn verdeeld, de blauwe lijn is de getekende (bij een DXF niet, zie daar) */
  const pdfLijnen = prim.items.filter(i => i.soort === 'lijn' && i.lijnId);
  is('PDF: elke gekoppelde blauwe lijn is zo lang als de getekende lijn (de opbouw verdeeld over de tekening, de tekening heeft geen maten)',
    [pdfLijnen.length, pdfLijnen.every(i => { const l = PW.werktekening.lijnen.find(w => w.labels.some(lb => lb.lijnId === i.lijnId)); return Math.abs(Math.hypot(i.x2 - i.x1, i.y2 - i.y1) - l.len) < 0.01; })], [17, true]);
  /* spiegelen: de invoer aan het andere eind */
  m.spiegelLijn(PW.lijnen[0]);
  is('gespiegeld: positie i wordt n-1-i', [PW.lijnen[0].sensoren, PW.lijnen[0].werktekening.gespiegeld], [{2:'ES', 13:'ED', 23:'ES'}, true]);
  m.spiegelLijn(PW.lijnen[0]);
  is('twee keer spiegelen is terug', PW.lijnen[0].sensoren, {1:'ES', 11:'ED', 22:'ES'});
  /* een tekening die van de lijst afwijkt: L3 mist een armatuur */
  const WT2 = JSON.parse(JSON.stringify(WT)); WT2.lijnen[2].symbolen = WT2.lijnen[2].symbolen.slice(1);
  const PW2 = {ruimtes:M.ruimtes, lijnen:M.lijnen.map(r => JSON.parse(JSON.stringify(r.lijn))), werktekening:null};
  const v2 = m.werktekeningToepassen(PW2, WT2, 'x.pdf');
  is('L3 anders getekend: de lijn x6 wordt zes lijnen, L3 krijgt de afwijking en houdt zijn sensoren waar ze stonden, L2 niet',
    [PW2.lijnen.length, PW2.lijnen.slice(0, 6).map(l => l.aantal), PW2.lijnen[2].werktekening.verschillen, PW2.lijnen[2].werktekening.verplaatst, PW2.lijnen[1].werktekening.verplaatst, v2[0].tekst.includes('gesplitst in 6')],
    [11, [1, 1, 1, 1, 1, 1], ['tekening 6 armaturen, lijn 7'], false, true, true]);
  is('… en die lijn meldt het aantal', m.lijnMeldingen(PW2.lijnen[2]).some(x => x.tekst.includes('staan 6 armaturen op deze lijn, de lijn heeft er 7')), true);
  is('zonder steek (ander aantal) is er geen getekende lengte: de lengte van het symbool is geen maat', [PW2.lijnen[2].werktekening.lengteMm, PW2.lijnen[2].werktekening.schaal], [null, null]);

  /* ---- na de review van 7-12-2026: wat de tegenlezers vonden, elk met een proef ---- */
  const kopie = () => ({ruimtes:M.ruimtes, lijnen:M.lijnen.map(r => JSON.parse(JSON.stringify(r.lijn))), werktekening:null});
  /* de let-op "korter getekend" vanaf 250 mm verschil */
  const lKort = JSON.parse(JSON.stringify(PW.lijnen[0])); const obKort = m.lijnOpbouw(lKort);
  const kortLetop = d => { lKort.werktekening.lengteMm = obKort.lengteMm - d; return m.lijnMeldingen(lKort).some(x => x.tekst.includes('m getekend')); };
  is('de let-op "korter getekend" komt vanaf 251 mm verschil, niet bij 249', [kortLetop(249), kortLetop(251)], [false, true]);
  /* splitsen op een echte tolerantie van 250 mm, niet op een afgeronde emmer */
  const metL2 = extra => { const W = JSON.parse(JSON.stringify(WT)); W.lijnen[1].len += extra; W.lijnen[1].x2 = W.lijnen[1].x1; W.lijnen[1].y2 = W.lijnen[1].y1 + W.lijnen[1].len; const Q = kopie(); m.werktekeningToepassen(Q, W, 'x.pdf'); return Q.lijnen.length; };
  is('L2 12 mm langer getekend (0,2 pt) blijft bij de lijn x6; 300 mm langer (5 pt) splitst haar', [metL2(0.2), metL2(5)], [6, 11]);
  /* de labels van de lijst op de lijn, en een lijn zonder lengte die niet meetelt */
  is('de lijst zet haar labels op de lijn: L1 t/m L6, L7, …', [M.lijnen[0].lijn.labels, M.lijnen[1].lijn.labels, M.lijnen[5].lijn.labels], [[1, 2, 3, 4, 5, 6], [7], [16, 17]]);
  const PW3 = kopie(); PW3.lijnen[1].lengte = '';
  const v3 = m.werktekeningToepassen(PW3, WT, 'x.pdf');
  is('een lijn zonder lengte (L7) verschuift de koppeling niet: Hal 3 Mezz krijgt L8, de lege lijn een eigen regel, L7 niet "zonder lijn"',
    [PW3.lijnen[2].werktekening.labels, PW3.lijnen[1].werktekening, v3.some(v => v.tekst.includes('telt niet mee') && v.tekst.includes('(L7)')), v3.some(v => v.tekst.includes('niet in het project'))], [['L8'], null, true, false]);
  const PW4 = kopie(); PW4.lijnen.forEach(l => { l.labels = null; }); PW4.lijnen[1].lengte = '';
  const v4 = m.werktekeningToepassen(PW4, WT, 'x.pdf');
  is('zonder labels (met de hand gemaakt) zegt het verslag dat de nummers erna verschoven kunnen zijn', v4.some(v => v.tekst.includes('een ander nummer hebben dan op de tekening')), true);
  /* een getekende sensor op de blindplaat waar de lijst de nood had gezet */
  const PW5 = kopie(); PW5.lijnen[0].nood = [17, 22];
  const v5 = m.werktekeningToepassen(PW5, WT, 'x.pdf');
  is('een sensor getekend op de noodplaat (positie 23): de nood schuift naar de vrije plaat ernaast, de sensor telt mee, het verslag zegt het',
    [PW5.lijnen[0].nood, PW5.lijnen[0].sensoren, m.lijnOpbouw(PW5.lijnen[0]).posities.filter(p => p.sensor).length, v5[0].tekst.includes('nood van positie 23 naar 22'), v5[0].soort], [[17, 21], {1:'ES', 11:'ED', 22:'ES'}, 3, true, 'letop']);
  is('een sensor die toch op een noodplaat staat (uit een bestand) geeft een let-op', (() => { const l = JSON.parse(JSON.stringify(PW.lijnen[0])); l.nood = [22]; return m.lijnMeldingen(l).some(x => x.tekst.includes('sensor op positie 23 staat niet op een vrije blindplaat')); })(), true);
  /* het vrije patroon: evenveel armaturen, maar anders verdeeld */
  const vrijLijn = Object.assign(m.leegLijn(), {lengte:'12', patroon:'vrij', armaturen:[0, 3, 6], sensoren:{4:'EB'}, margeNegeren:true});
  const vrijOb = m.lijnOpbouw(vrijLijn);
  const getekend = (mods, sens, len) => ({x1:0, y1:0, x2:len, y2:0, len, ux:1, uy:0, n:1, labels:[{tekst:'L1', nummer:1}], symbolen:mods.map(t => ({t, soort:'module', lang:8})).concat(sens.map(t => ({t, soort:'sensor', lang:2}))).sort((a, b) => a.t - b.t)});
  is('vrij patroon: armaturen op 0, 3, 6 maar getekend op 0, 5, 6 — geen steek, de sensor blijft staan', (() => { const pl = m.plaatsingUitLijn(vrijLijn, vrijOb, getekend([5, 55, 65], [25], 70)); return [vrijOb.n, pl.schaal, pl.lengteMm, pl.sensorIdx, pl.verschillen]; })(),
    [7, null, null, null, ['de armaturen staan op de tekening anders verdeeld dan in de lijn']]);
  is('vrij patroon zoals getekend: wel een steek, de sensor naar plaat 5', (() => { const pl = m.plaatsingUitLijn(vrijLijn, vrijOb, getekend([5, 35, 65], [45], 70)); return [Math.round(pl.schaal), pl.sensorIdx, pl.verschillen]; })(), [153, [4], []]);
  const eenLijn = Object.assign(m.leegLijn(), {lengte:'6', patroon:'vrij', armaturen:[0], sensoren:{2:'EB'}, margeNegeren:true});
  is('een lijn met één armatuur heeft geen steek: de sensor blijft staan en het verslag zegt waarom', m.plaatsingUitLijn(eenLijn, m.lijnOpbouw(eenLijn), getekend([5], [15], 30)).verschillen, ['geen steek bij 1 armatuur, dus geen plek voor de sensoren']);
  /* spiegelen neemt alles mee: nood, tussenstukken, de armaturen van het vrije patroon */
  const sp = Object.assign(m.leegLijn(), {lengte:'20', patroon:'vrij', armaturen:[0, 4], nood:[1], tussen:{2:'midden'}, sensoren:{3:'ES'}, margeNegeren:true});
  const spN = m.lijnOpbouw(sp).n; m.spiegelLijn(sp);
  is('gespiegeld: nood, tussenstuk, sensor en de vrije armaturen gaan mee (i wordt n-1-i, naad s wordt n-2-s)', [spN > 6, sp.nood, Object.keys(sp.tussen), Object.keys(sp.sensoren), sp.armaturen.slice().sort((a, b) => a - b)], [true, [spN - 2], [String(spN - 4)], [String(spN - 4)], [spN - 5, spN - 1]]);
  /* de lezer: de regels die de echte tekening niet raakt */
  const ont = ops => m.werktekeningOntleden(m.tekeningUitOpdrachten(m.pdfOpdrachten(ops), {fonts:{'/F1':{bytes:1, tabel:null}}}));
  is('zonder label begint een lijn links of boven', (() => { const o = ont('1 0 0 RG 110 100 m 10 100 l S 200 10 m 200 110 l S'); return o.lijnen.map(l => [l.x1, l.y1, l.x2, l.y2]); })(), [[10, 100, 110, 100], [200, 110, 200, 10]]);
  is('geen rode lijn: geen lijnen (de knop meldt dat dan)', ont('0 0 1 RG 0 0 m 100 100 l S').lijnen, []);
  is('een lijn in drie stukken, de brug het kortst en als laatste: toch één lijn', ont('1 0 0 RG 100 100 m 200 100 l S 230 100 m 280 100 l S 200 100 m 230 100 l S').lijnen.map(l => [l.x1, l.x2]), [[100, 280]]);
  is('vullen én omranden (B): de rand telt ook, dus een geel omrand wit symbool is een armatuur en een rood omrande balk een lijn',
    (() => { const o = ont('1 0 0 RG 1 1 1 rg 100 499 300 1.7 re B 1 0.83 0 RG 1 1 1 rg 110 496 m 144 496 l 144 504 l 110 504 l h B'); return [o.lijnen.length, o.aantallen.modules]; })(), [1, 1]);
  is('een label in stukken (L en 12 als twee Tj\'s) is toch L12', ont('1 0 0 RG 100 500 m 400 500 l S BT /F1 10 Tf 1 0 0 1 100 485 Tm (L) Tj 6 0 Td (12) Tj ET').lijnen[0].labels.map(l => l.tekst), ['L12']);
  is('twee labels ver uit elkaar op één getekende lijn: in elkaars verlengde, en het verslag zegt dat de tool ze niet kan scheiden', (() => {
    const o = ont('1 0 0 RG 100 500 m 700 500 l S BT /F1 10 Tf 1 0 0 1 100 485 Tm (L1) Tj 300 0 Td (L2) Tj ET');
    const Q = {ruimtes:[{id:'r1', naam:'Hal'}], lijnen:[Object.assign(m.leegLijn(), {id:'a', ruimte:'r1', lengte:'10'}), Object.assign(m.leegLijn(), {id:'b', ruimte:'r1', lengte:'10'})], werktekening:null};
    const v = m.werktekeningToepassen(Q, o, 'x.pdf');
    return [o.lijnen[0].verlengde, v[0].soort, v[0].tekst.includes('in elkaars verlengde')]; })(), [true, 'letop', true]);
  is('het overige (grijs en de vlakken) blijft onder WT_OVERIG_MAX punten; wat erbuiten valt wordt geteld', (() => {
    let ops = '0.5 G '; for(let k = 0; k < 4100; k++) ops += (k % 100) + ' ' + Math.floor(k / 100) + ' m ' + (k % 100 + 1) + ' ' + Math.floor(k / 100) + ' l S ';
    ops += '0 0.5 1 RG '; for(let k = 0; k < 50; k++) ops += '0 0 m 1 0 l 1 1 l 0 1 l h S ';
    const o = ont(ops); return [o.overig.length + o.vlakken.length <= m.WT_OVERIG_MAX / 2, o.overigWeg > 0, o.vlakken.length < 50]; })(), [true, true, true]);
  is('meervoud: 1 symbool, 2 symbolen', [m.mvTekst(1, 'symbool', 'symbolen'), m.mvTekst(2, 'symbool', 'symbolen')], ['1 symbool', '2 symbolen']);
  /* ---- de sensorregels (de gebruiker, 10-12-2026): standaard de normale BEG zonder
     DALI; per lijn één master en de rest slave, standaard per lijn geschakeld; samen
     geschakeld (het vinkje bij de ruimte) één master in de ruimte; is DALI aangegeven,
     dan is de DALI-sensor de master met dezelfde slaves ---- */
  const sr_sl = (extra) => Object.assign(m.leegLijn(), {lengte:'12', patroon:'half', margeNegeren:true, ruimte:'r1'}, extra || {});
  const sr_daliMod = {kelvin:'40', bundel:'120', opaal:false, dali:true, ho:false, uo:false, code:''};
  is('de standaardsensor: BEG Master, op een DALI-lijn BEG Master DALI-2; een slave is de BEG Slave', [m.standaardSensor(sr_sl(), true), m.standaardSensor(sr_sl({module:sr_daliMod}), true), m.standaardSensor(sr_sl({module:{code:'4060-L-DA'}}), true), m.standaardSensor(sr_sl(), false), m.standaardSensor(sr_sl({module:sr_daliMod}), false)], ['BM', 'BD', 'BD', 'BS', 'BS']);
  const sr_RS = [{id:'r1', naam:'Hal', samen:false}, {id:'r2', naam:'Hal 2', samen:true}];
  const sr_s1 = sr_sl(), sr_s2 = sr_sl(), sr_s3 = sr_sl({ruimte:'r2'}), sr_s4 = sr_sl({ruimte:'r2'});
  const sr_LS = [sr_s1, sr_s2, sr_s3, sr_s4];
  is('de schakelgroep: standaard de lijn zelf; in een ruimte "samen geschakeld" alle lijnen van die ruimte', [m.schakelGroep(sr_s1, sr_LS, sr_RS).lijnen.length, m.schakelGroep(sr_s1, sr_LS, sr_RS).samen, m.schakelGroep(sr_s3, sr_LS, sr_RS).lijnen.map(l => sr_LS.indexOf(l)), m.schakelGroep(sr_s3, sr_LS, sr_RS).samen, m.schakelGroep(sr_sl({ruimte:'x'}), sr_LS, sr_RS).lijnen.length], [1, false, [2, 3], true, 1]);
  is('de chip "Sensor" kiest: de master zolang de lijn er geen heeft, daarna een slave; de eigen plek telt niet mee', [m.kiesSensor(sr_s1, 1, sr_LS, sr_RS), (sr_s1.sensoren = {1:'BM'}, m.kiesSensor(sr_s1, 3, sr_LS, sr_RS)), m.kiesSensor(sr_s1, 1, sr_LS, sr_RS), (sr_s1.sensoren = {1:'BS'}, m.kiesSensor(sr_s1, 3, sr_LS, sr_RS))], ['BM', 'BS', 'BM', 'BM']);
  is('samen geschakeld: de master van lijn 3 telt voor lijn 4, die dus een slave krijgt; lijn 2 (per lijn) niet', [(sr_s3.sensoren = {1:'BM'}, m.kiesSensor(sr_s4, 1, sr_LS, sr_RS)), m.kiesSensor(sr_s2, 1, sr_LS, sr_RS)], ['BS', 'BM']);
  is('op een DALI-lijn kiest de chip de DALI-master, de slaves blijven de BEG Slave', [m.kiesSensor(sr_sl({module:sr_daliMod}), 1, sr_LS, sr_RS), m.kiesSensor(sr_sl({module:sr_daliMod, sensoren:{1:'BD'}}), 3, sr_LS, sr_RS)], ['BD', 'BS']);
  const meldSens = (l, re) => m.lijnMeldingen(l, undefined, sr_LS, sr_RS).filter(x => re.test(x.tekst)).map(x => x.soort);
  sr_s1.sensoren = {1:'BM', 3:'BM'};
  is('twee masters op één lijn: een let-op die zegt dat er standaard één master is en de rest slave', [meldSens(sr_s1, /2 masters op de lijn/), meldSens(sr_s1, /samen geschakeld" aan/)], [['letop'], ['letop']]);
  sr_s1.sensoren = {1:'BM', 3:'BS'}; sr_s1.aantal = 3;
  is('één master en een slave per lijn, ook bij 3 identieke lijnen: geen let-op', meldSens(sr_s1, /masters|slave zonder/), []);
  sr_s1.aantal = 1; sr_s1.sensoren = {1:'BS'};
  is('een slave zonder master op de lijn: de let-op noemt de BEG Master', meldSens(sr_s1, /slave zonder master op de lijn.*BEG Master/), ['letop']);
  sr_s3.sensoren = {1:'BM'}; sr_s4.sensoren = {1:'BS', 3:'BS'};
  is('samen geschakeld: de slaves van lijn 4 hebben hun master op lijn 3, geen let-op; staat op lijn 4 ook een master, dan "2 masters in de ruimte" op beide lijnen, niet op een derde lijn met alleen slaves', [meldSens(sr_s4, /masters|slave zonder/), (sr_s4.sensoren = {1:'BM', 3:'BS'}, meldSens(sr_s4, /2 masters in de ruimte \(samen geschakeld\)/)), meldSens(sr_s3, /2 masters in de ruimte/), meldSens(sr_sl({ruimte:'r2', sensoren:{1:'BS'}}), /masters/)], [[], ['letop'], ['letop'], []]);
  sr_s3.sensoren = {}; sr_s4.sensoren = {1:'BS'};
  is('samen geschakeld zonder master in de ruimte: de let-op', meldSens(sr_s4, /slave zonder master in de ruimte/), ['letop']);
  /* na de tegenlezing van 15-12-2026: de teksten noemen het aantal op de lijn, en bij
     een lijn ×n in een samen geschakelde ruimte de weg (splitsen) */
  is('per lijn ×3 met twee masters: "2 masters op de lijn (en zo op elk van de 3 identieke lijnen)", niet 6', m.lijnMeldingen(sr_sl({aantal:3, sensoren:{1:'BM', 3:'BM'}}), undefined, sr_LS, sr_RS).filter(x => /masters/.test(x.tekst)).map(x => x.tekst.slice(0, 61)), ['2 masters op de lijn (en zo op elk van de 3 identieke lijnen)']);
  const sr_b3 = sr_sl({ruimte:'r2', aantal:3, sensoren:{1:'BM'}}); sr_s3.sensoren = {}; sr_s4.sensoren = {};
  is('samen geschakeld, een lijn ×3 met de master: "3 masters in de ruimte" en de weg: aantal op 1, de andere dupliceren met een slave', m.lijnMeldingen(sr_b3, undefined, sr_LS.concat([sr_b3]), sr_RS).filter(x => /masters/.test(x.tekst)).map(x => [x.tekst.slice(0, 38), x.tekst.includes('zet het aantal op 1 en dupliceer de andere met een slave')]), [['3 masters in de ruimte (samen geschake', true]]);
  /* de DALI-regel over de groep: de aan/uit-master op lijn A schakelt ook de DALI-lijn B */
  sr_s3.sensoren = {1:'BM'}; sr_s4.sensoren = {1:'BS'}; sr_s4.module = sr_daliMod;
  is('samen geschakeld met gemengde modules: de aan/uit-master op de gewone lijn krijgt de let-op dat de ruimte DALI-modules heeft; per lijn (r1) niet', [meldSens(sr_s3, /samen geschakelde ruimte liggen DALI-modules/), (sr_s2.module = sr_daliMod, sr_s1.sensoren = {1:'BM'}, meldSens(sr_s1, /DALI/))], [['letop'], []]);
  sr_s2.module = m.leegLijn().module; sr_s4.module = m.leegLijn().module;
  is('zonder lijnen en ruimtes erbij neemt lijnMeldingen het project van de pagina (hier leeg): per lijn', m.lijnMeldingen(sr_sl({sensoren:{1:'BM', 3:'BM'}})).filter(x => /masters/.test(x.tekst)).map(x => x.tekst.slice(0, 20)), ['2 masters op de lijn']);
  is('DALI-modules met een aan/uit-master: een let-op (was info) die de DALI-master als regel noemt', m.lijnMeldingen(sr_sl({module:sr_daliMod, sensoren:{1:'BM'}}), undefined, sr_LS, sr_RS).filter(x => /DALI-modules: de master hoort een DALI-sensor/.test(x.tekst)).map(x => x.soort), ['letop']);
  is('… en met de BEG Master DALI-2 niets', m.lijnMeldingen(sr_sl({module:sr_daliMod, sensoren:{1:'BD', 3:'BS'}}), undefined, sr_LS, sr_RS).filter(x => /DALI/.test(x.tekst)), []);
  /* de werktekening vult aan: meer sensoren getekend dan de lijn heeft */
  const sr_tekVan = ops => m.werktekeningOntleden(m.tekeningUitOpdrachten(m.pdfOpdrachten(ops), {fonts:{'/F1':{bytes:2, tabel:{0x2F:'L', 0x14:'1'}}}}));
  const sr_geelLang = x => '1 0.83 0 RG ' + x + ' 99 m ' + (x + 10) + ' 99 l S ' + x + ' 101 m ' + (x + 10) + ' 101 l S ';
  const sr_geelKort = x => '1 0.83 0 RG ' + x + ' 100 m ' + (x + 1) + ' 100 l S ' + (x + 0.6) + ' 100.5 m ' + (x + 1) + ' 100.5 l S ';
  const sr_T5 = sr_tekVan('1 0 0 RG 10 100 m 110 100 l S ' + sr_geelLang(20) + sr_geelLang(50) + sr_geelLang(80) + sr_geelKort(40) + sr_geelKort(70) + 'BT /F1 8 Tf 1 0 0 1 8 92 Tm [<002F0014>] TJ ET');
  is('de kunstmatige tekening: één lijn L1 met 3 armaturen en 2 sensoren ertussen', [sr_T5.aantallen, sr_T5.lijnen[0].symbolen.map(x => x.soort[0]).join('')], [{lijnen:1, labels:1, modules:3, sensoren:2}, 'msmsm']);
  const sr_hand = () => ({ruimtes:[{id:'r1', naam:'Hal', samen:false}], lijnen:[Object.assign(m.leegLijn(), {lengte:'8,64', patroon:'half', ruimte:'r1'})], werktekening:null});
  const sr_H1 = sr_hand();
  const sr_pl5 = m.plaatsingUitLijn(sr_H1.lijnen[0], m.lijnOpbouw(sr_H1.lijnen[0]), sr_T5.lijnen[0]);
  is('een handlijn van 5 posities zonder sensoren: 2 erbij, op de blindplaten 2 en 4, geen verschil', [sr_pl5.erbij, sr_pl5.sensorIdx, sr_pl5.verschillen], [2, [1, 3], []]);
  const sr_vh = m.werktekeningToepassen(sr_H1, sr_T5, 'x.pdf');
  is('toegepast: de twee sensoren van de tekening als BEG Slave en BEG Master (de master in het midden, zoals bij de lijst), het verslag zegt het en is een let-op', [sr_H1.lijnen[0].sensoren, sr_H1.lijnen[0].werktekening.erbij, sr_vh[0].soort, sr_vh[0].tekst.includes('2 sensoren van de tekening erbij gezet als BEG Slave (16 m) en BEG Master (16 m)')], [{1:'BS', 3:'BM'}, 2, 'letop', true]);
  const sr_H2 = sr_hand(); sr_H2.lijnen[0].module = sr_daliMod;
  m.werktekeningToepassen(sr_H2, sr_T5, 'x.pdf');
  is('op een DALI-lijn wordt de master uit de tekening de BEG Master DALI-2', Object.values(sr_H2.lijnen[0].sensoren).sort(), ['BD', 'BS']);
  const sr_H3 = sr_hand(); sr_H3.lijnen[0].sensoren = {1:'EB'};
  m.werktekeningToepassen(sr_H3, sr_T5, 'x.pdf');
  is('een lijn die al een master heeft (Esylux Basic) krijgt voor de tweede getekende sensor een slave', [Object.values(sr_H3.lijnen[0].sensoren).sort(), sr_H3.lijnen[0].werktekening.erbij], [['BS', 'EB'], 1]);
  /* na de tegenlezing van 15-12-2026: het verslag noemt de sensor die er echt bij kwam
     (de slaves-om-master-volgorde zet de bestaande Esylux Basic op een andere plek) */
  const sr_vh3 = m.werktekeningToepassen(hand3(), sr_T5, 'x.pdf');
  function hand3(){ const H = sr_hand(); H.lijnen[0].sensoren = {1:'EB'}; return H; }
  is('… en het verslag noemt de BEG Slave als de sensor die erbij kwam, niet de Esylux Basic die van plek wisselde', [sr_vh3[0].tekst.includes('1 sensor van de tekening erbij gezet als BEG Slave (16 m)'), sr_vh3[0].tekst.includes('Esylux Basic')], [true, false]);
  /* meer getekend dan de lijn heeft, maar geen plek (ander aantal armaturen): het aantalverschil blijft gemeld */
  const sr_H5 = sr_hand(); sr_H5.lijnen[0].lengte = '11,7';
  const sr_v5 = m.werktekeningToepassen(sr_H5, sr_T5, 'x.pdf');
  is('4 armaturen in de lijn, 3 getekend: geen steek, dus niets erbij, en het verslag zegt óók "tekening 2 sensoren, lijn 0"', [sr_H5.lijnen[0].sensoren, sr_H5.lijnen[0].werktekening.erbij, sr_H5.lijnen[0].werktekening.verschillen], [{}, 0, ['tekening 3 armaturen, lijn 4', 'tekening 2 sensoren, lijn 0']]);
  const sr_H4 = sr_hand(); sr_H4.lijnen[0].sensoren = {1:'EB', 3:'ES'}; sr_H4.lijnen[0].nood = [];
  const sr_T4 = sr_tekVan('1 0 0 RG 10 100 m 110 100 l S ' + sr_geelLang(20) + sr_geelLang(50) + sr_geelLang(80) + sr_geelKort(40) + 'BT /F1 8 Tf 1 0 0 1 8 92 Tm [<002F0014>] TJ ET');
  m.werktekeningToepassen(sr_H4, sr_T4, 'x.pdf');
  is('minder sensoren getekend dan de lijn heeft blijft een verschil: niets verplaatst, niets erbij', [sr_H4.lijnen[0].werktekening.verschillen, sr_H4.lijnen[0].werktekening.verplaatst, sr_H4.lijnen[0].werktekening.erbij, sr_H4.lijnen[0].sensoren], [['tekening 1 sensor, lijn 2'], false, 0, {1:'EB', 3:'ES'}]);
  /* de PDF-kant: XObjects die één Resources delen (één keer lezen, anders N^8), een XObject zonder eigen Resources, een beveiligde PDF */
  const pdfMet = async opzet => { const doc = await PDFLIB.PDFDocument.create(); const page = doc.addPage([800, 600]); const ctx = doc.context; const font = await doc.embedFont(PDFLIB.StandardFonts.Helvetica); opzet(doc, page, ctx, font); return doc.save({useObjectStreams:false}); };
  const NM = v => PDFLIB.PDFName.of(v);
  const rood = '1 0 0 RG 100 500 m 600 500 l S 100 501.7 m 600 501.7 l S ', geelOp = x => '1 0.83 0 RG ' + x + ' 499 m ' + (x + 34) + ' 499 l S ' + x + ' 501 m ' + (x + 34) + ' 501 l S ';
  const gedeeld = await pdfMet((doc, page, ctx, font) => {
    const res = ctx.obj({Font:{F1:font.ref}, XObject:{}}); const resRef = ctx.register(res); const xo = res.get(NM('XObject'));
    for(let k = 1; k <= 8; k++) xo.set(NM('X' + k), ctx.register(ctx.stream(geelOp(100 + 50 * k), {Type:'XObject', Subtype:'Form', BBox:[0, 0, 800, 600], Resources:resRef})));
    page.node.set(NM('Resources'), resRef);
    page.node.set(NM('Contents'), ctx.register(ctx.stream(rood + 'BT /F1 10 Tf 1 0 0 1 100 485 Tm (L1) Tj ET ' + Array.from({length:8}, (_, k) => '/X' + (k + 1) + ' Do').join(' '))));
  });
  const t0 = Date.now(); const gTek = await m.werktekeningLezen(gedeeld, PDFLIB); const gMs = Date.now() - t0;
  is('acht XObjects die de Resources van de pagina delen: in een oogwenk gelezen (was N^8), alle acht armaturen gevonden', [gMs < 2000, m.werktekeningOntleden(gTek).aantallen], [true, {lijnen:1, labels:1, modules:8, sensoren:0}]);
  const erft = await pdfMet((doc, page, ctx, font) => {
    const binnen = ctx.register(ctx.stream(rood + geelOp(110), {Type:'XObject', Subtype:'Form', BBox:[0, 0, 800, 600]}));
    const buiten = ctx.register(ctx.stream('BT /F1 10 Tf 1 0 0 1 100 485 Tm (L1) Tj ET /X2 Do', {Type:'XObject', Subtype:'Form', BBox:[0, 0, 800, 600]}));
    page.node.set(NM('Resources'), ctx.obj({Font:{F1:font.ref}, XObject:{X1:buiten, X2:binnen}}));
    page.node.set(NM('Contents'), ctx.register(ctx.stream('/X1 Do')));
  });
  is('een XObject zonder eigen Resources erft die van de pagina: het geneste XObject en het label komen door', m.werktekeningOntleden(await m.werktekeningLezen(erft, PDFLIB)).aantallen, {lijnen:1, labels:1, modules:1, sensoren:0});
  is('een beveiligde PDF (tegen bewerken, zonder wachtwoord te openen) krijgt een duidelijke melding', await m.werktekeningLezen(readFileSync(join(root, 'tools/proef-beveiligd.pdf')), PDFLIB).then(() => 'gelezen', e => e.message.slice(0, 22)), 'de PDF is beveiligd (t');

  /* ---- de tweede review (7-12-2026, dezelfde dag): nog eens tegengelezen, elk punt met een proef ---- */
  /* labels per letter gezet (zoals CAD-exports doen): het hele woord telt, niet het eerste stuk dat op een label lijkt */
  const HELV = {L:5.56, H:7.22, A:6.67, ' ':2.78, W:9.44};   /* echte Helvetica-breedtes op 10 pt, niet de schatting van de tool */
  const perLetter = (t, x, y) => { let s = '', cx = x; for(const ch of t){ if(ch !== ' ') s += 'BT /F1 10 Tf 1 0 0 1 ' + cx.toFixed(2) + ' ' + y + ' Tm (' + ch + ') Tj ET '; cx += HELV[ch] || 5.56; } return s; };
  const lijnMet = tekst => ont('1 0 0 RG 100 500 m 400 500 l S ' + tekst).lijnen[0].labels.map(l => l.tekst).join('/') || '-';
  is('een label per letter gezet (L,1,0) is L10, niet L1: het hele woord telt', [lijnMet(perLetter('L10', 100, 485)), lijnMet(perLetter('L12', 100, 485))], ['L10', 'L12']);
  is('"HAL 12" per letter, of "HA","L","12" als stukken, is geen label: die L is het eind van een woord',
    [lijnMet(perLetter('HAL 12', 100, 485)), lijnMet('BT /F1 10 Tf 1 0 0 1 100 485 Tm (HA) Tj ET BT /F1 10 Tf 1 0 0 1 113.9 485 Tm (L) Tj ET BT /F1 10 Tf 1 0 0 1 122.3 485 Tm (12) Tj ET')], ['-', '-']);
  is('een stuk vlak achter een label hoort erbij: "L1" en "2" op een tiende punt is L12 (zo leest het op papier ook); een stuk verderop niet',
    [lijnMet('BT /F1 10 Tf 1 0 0 1 100 485 Tm (L1) Tj ET BT /F1 10 Tf 1 0 0 1 111.1 485 Tm (2) Tj ET'), lijnMet('BT /F1 10 Tf 1 0 0 1 100 485 Tm (L1) Tj ET BT /F1 10 Tf 1 0 0 1 130 485 Tm (2) Tj ET')], ['L12', 'L1']);
  is('de geschatte breedte: smalle en brede letters tellen anders (L12 op 10 pt is 16,8 pt)', [Math.round(m.tekstBreedte('L12', 10) * 10) / 10, m.tekstBreedte('ill', 10) < m.tekstBreedte('WWW', 10)], [16.8, true]);
  is('de echte tekening houdt haar 17 labels, in één stuk gezet, en haar 16 lijnen', [WT.aantallen.labels, WT.aantallen.lijnen], [17, 16]);
  /* twee lijnen in elkaars verlengde: de symbolen tellen één keer, de tool vergelijkt niet en verplaatst niet, en de vlag gaat mee in het project */
  const verl = ont('1 0 0 RG 100 500 m 700 500 l S ' + [110, 200, 290, 400, 490, 580].map(geelOp).join('') + 'BT /F1 10 Tf 1 0 0 1 100 485 Tm (L1) Tj 300 0 Td (L2) Tj ET');
  is('in elkaars verlengde: de symbolen tellen één keer in de aantallen (6 armaturen, niet 12)', [verl.lijnen[0].verlengde, verl.aantallen], [true, {lijnen:1, labels:2, modules:6, sensoren:0}]);
  const Q1 = {ruimtes:[{id:'r1', naam:'Hal'}], lijnen:[Object.assign(m.leegLijn(), {id:'a', ruimte:'r1', lengte:'10'}), Object.assign(m.leegLijn(), {id:'b', ruimte:'r1', lengte:'10'})], werktekening:null};
  const v1 = m.werktekeningToepassen(Q1, verl, 'x.pdf');
  const v1b = m.werktekeningToepassen(Q1, Q1.werktekening, 'x.pdf');
  is('… het verslag zegt het, zonder vergelijking van de aantallen en zonder verplaatsing; opnieuw gekoppeld uit het project zegt het hetzelfde (de vlag gaat mee)',
    [v1[0].soort, v1[0].tekst.includes('L1 en L2 zijn in elkaars verlengde als één lijn getekend (samen 6 armaturen en 0 sensoren)'), v1[0].tekst.includes('tekening 6 armaturen'), Q1.lijnen[0].werktekening.modules, Q1.lijnen[0].werktekening.verplaatst,
     m.lijnMeldingen(Q1.lijnen[0]).some(x => x.tekst.includes('Op de werktekening')), Q1.werktekening.lijnen[0].verlengde, v1b[0].tekst === v1[0].tekst],
    ['letop', true, false, null, false, false, true, true]);
  /* een lijn zonder labels in een project uit de lijst (Dupliceer, een handlijn): niet terugvallen op een nummer dat het label van een andere lijn is */
  const PW6 = kopie(); const dup = Object.assign(m.leegLijn(), JSON.parse(JSON.stringify(PW6.lijnen[1])), {id:'dup', labels:null, werktekening:null}); PW6.lijnen.splice(2, 0, dup);
  const v6 = m.werktekeningToepassen(PW6, WT, 'x.pdf');
  is('een gedupliceerde lijn (zonder labels) valt niet terug op nummer 8, het label van Hal 3 Mezz: niet gekoppeld, het verslag zegt het, Hal 3 Mezz houdt L8',
    [dup.werktekening, v6.some(v => v.tekst === 'Lijn 8 (Hal 3 Open): niet gekoppeld: de lijn komt niet uit de lijst (met de hand toegevoegd of gedupliceerd) en L8 hoort bij een andere lijn uit de lijst.'), PW6.lijnen[3].werktekening.labels, v6.filter(v => v.tekst.includes('(L8)')).length],
    [null, true, ['L8'], 1]);
  const PW7 = kopie(); PW7.lijnen.push(Object.assign(m.leegLijn(), {id:'hand', ruimte:PW7.lijnen[5].ruimte, lengte:'10'}));
  is('een handlijn achter de lijst (nummer 18, van geen andere lijn) valt wel terug op haar nummer: niet op de tekening (L18)', m.werktekeningToepassen(PW7, WT, 'x.pdf').some(v => v.tekst === 'Lijn 18 (Hal 4 Open): niet op de tekening (L18).'), true);
  /* de labels van de lijst tellen tot het aantal van de lijn (door de gebruiker verlaagd) */
  const PW8 = kopie(); PW8.lijnen[0].aantal = 3;
  const v8 = m.werktekeningToepassen(PW8, WT2, 'x.pdf');
  is('labels L1 t/m L6 maar het aantal op 3 gezet, L3 anders getekend: gesplitst in 3, L4 t/m L6 "niet in het project" (niet stil weg)',
    [PW8.lijnen.length, v8.some(v => v.tekst.includes('verschillen L1, L2, L3 van elkaar; de lijn is gesplitst in 3 lijnen')), v8.some(v => v.tekst.includes('niet in het project: L4, L5, L6'))], [8, true, true]);
  const PW9 = kopie(); m.werktekeningToepassen(PW9, WT, 'x.pdf'); PW9.lijnen[0].aantal = 3;
  const prim9 = m.overzichtPrimitieven(PW9.werktekening, PW9.lijnen, PW9.ruimtes).items.filter(i => i.soort === 'nummer');
  is('het aantal ná het koppelen verlaagd naar 3: in het overzicht blijven L4 t/m L6 grijs en staat geen nummer twee keer',
    [prim9.map(i => i.tekst).join(' '), prim9.filter(i => !i.bekend).map(i => i.tekst).join(' ')], ['1 2 3 L4 L5 L6 4 5/6 7 8 9 10 11 12 13 14', 'L4 L5 L6']);
  /* een sensorsleutel voorbij het eind van de lijn (na inkorten) telt nergens mee */
  const l10 = kopie().lijnen[1]; l10.sensoren[30] = 'ES';
  const PW10 = kopie(); PW10.lijnen[1].sensoren[30] = 'ES';
  const v10 = m.werktekeningToepassen(PW10, WT, 'x.pdf');
  is('een sensorsleutel voorbij het eind van de lijn telt niet mee in de vergelijking met de tekening en verdwijnt bij het plaatsen',
    [m.lijnSensorPlekken(l10).length, PW10.lijnen[1].sensoren, v10[1].tekst.includes('6 armaturen, 2 sensoren; sensoren op positie 2, 14')], [2, {1:'ES', 13:'ED'}, true]);
  /* enkelvoud in de teksten */
  const vrij1 = Object.assign(m.leegLijn(), {id:'v1', ruimte:'r1', lengte:'12', patroon:'vrij', armaturen:[0, 3, 6], sensoren:{4:'EB'}, margeNegeren:true});
  const tek1 = {lijnen:[getekend([5, 35, 65], [45], 70)], los:{symbolen:0, labels:[]}, aantallen:{lijnen:1, labels:1, modules:3, sensoren:1}, vak:{x0:0, y0:0, x1:70, y1:1}, vlakken:[], overig:[]};
  const v11 = m.werktekeningToepassen({ruimtes:[{id:'r1', naam:'A'}], lijnen:[vrij1], werktekening:null}, tek1, 'x.pdf');
  is('enkelvoud: "1 sensor; sensor op positie 5" en "staat 1 armatuur op deze lijn"',
    [v11[0].tekst.includes('3 armaturen, 1 sensor; sensor op positie 5'), (() => { const l = JSON.parse(JSON.stringify(PW.lijnen[1])); l.werktekening.modules = 1; return m.lijnMeldingen(l).some(x => x.tekst.includes('Op de werktekening staat 1 armatuur op deze lijn, de lijn heeft er 6.')); })()], [true, true]);
  /* geen PDF */
  is('geen PDF (een tekstbestand, een leeg bestand): een Nederlandse melding, niet die van pdf-lib',
    await Promise.all([m.werktekeningLezen(new TextEncoder().encode('dit is tekst, geen PDF'), PDFLIB), m.werktekeningLezen(new Uint8Array(0), PDFLIB)].map(p => p.then(() => 'gelezen', e => e.message))), ['dit is geen PDF-bestand', 'het bestand is leeg']);
  /* het scherm: wat de browserproeven van de review lieten zien, hier als controle op de bron */
  const llBron = readFileSync(join(root, 'lichtlijn.html'), 'utf8');
  is('het scherm: ververs() tekent het overzicht van de werktekening mee (Spiegel, Verwijder, Dupliceer, aantal), de verslagvakken gaan dicht bij de start en bij "Alles wissen", de lijneditor telt in enkelvoud',
    [/function ververs\(\)\{[^}]*tekenWerktekening\(\);/.test(llBron), /function wisAlles\(\)\{[^}]*verbergVerslagen\(\);/.test(llBron), /\(function start\(\)\{[^}]*verbergVerslagen\(\);/.test(llBron),
     llBron.includes("(w.modules != null ? ' · ' + mvTekst(w.modules, 'armatuur', 'armaturen') + ', ' + mvTekst(w.sensoren, 'sensor', 'sensoren') : '')")], [true, true, true, true]);

  /* ---- lijnen kiezen en samen bewerken (8-12-2026). De gebruiker: "ik wil dat je
     verschillende lijnen kunt selecteren die hetzelfde zijn en die dan kunt aanpassen …
     na het aanpassen worden de wijzigingen direct weergegeven in de nieuwe werktekening".
     De keuze leeft op P (hier het lege project van de geknipte kern, gevuld met de zes
     lijnen van 10160: 1 = Lijn 1 t/m 6, 2 = Lijn 7, 3 = Lijn 8, 4 = Lijn 9, 5 = Lijn 10
     t/m 15, 6 = Lijn 16 t/m 17); het overzicht gaat op PW van hierboven. ---- */
  const SP = m.P;
  SP.lijnen = M.lijnen.map(r => JSON.parse(JSON.stringify(r.lijn))); SP.ruimtes = M.ruimtes; SP.actief = SP.lijnen[0].id;
  const sid = SP.lijnen.map(l => l.id);
  const gekozenNrs = () => m.geselecteerdeLijnen().map(l => sid.indexOf(l.id) + 1);
  const stappen = [gekozenNrs()];                                     /* alleen de actieve */
  m.selecteer(sid[1], false); stappen.push(gekozenNrs());             /* klik: alleen die, en actief */
  m.selecteer(sid[2], true); stappen.push(gekozenNrs());              /* Ctrl+klik: erbij, en actief */
  m.selecteer(sid[0], true); stappen.push(gekozenNrs());              /* de actieve eerst, de rest op volgorde van het project */
  m.selecteer(sid[0], true); stappen.push(gekozenNrs());              /* Ctrl+klik op een gekozen lijn haalt hem eraf; de eerste overgebleven wordt actief */
  m.selecteer(sid[2], true); stappen.push(gekozenNrs());
  m.selecteer(sid[1], true); stappen.push(gekozenNrs());              /* de laatste blijft */
  m.selecteer('bestaat-niet', true); stappen.push(gekozenNrs());
  SP.actief = sid[4]; stappen.push(gekozenNrs().concat(m.SELECTIE.size));   /* de actieve lijn wisselt langs een andere weg: de keuze is weer één lijn */
  is('kiezen: klik, Ctrl+klik erbij en eraf, de actieve eerst, de laatste blijft, een onbekende lijn doet niets, een andere actieve lijn maakt de keuze weer één',
    stappen, [[1], [2], [3, 2], [1, 2, 3], [2, 3], [2], [2], [2], [5, 1]]);
  /* de review (8-12-2026): na Verwijder zat het id van de weggehaalde lijn nog in de set, en
     een Ctrl+klik op de enige overgebleven lijn haalde die eraf en gooide een TypeError */
  m.selecteer(sid[1], false); m.selecteer(sid[2], true);                 /* 7 en 8 gekozen, 8 actief */
  const weg8 = SP.lijnen.splice(2, 1)[0]; SP.actief = sid[1];            /* 8 weg (zoals verwijderLijn), 7 actief, 8 nog in de set */
  let foutWeg = null; try{ m.selecteer(sid[1], true); }catch(err){ foutWeg = err.message; }
  is('een verwijderde lijn gaat uit de keuze: Ctrl+klik op de enige overgebleven lijn doet niets en gooit niets', [foutWeg, gekozenNrs(), m.SELECTIE.size], [null, [2], 1]);
  SP.lijnen.splice(2, 0, weg8);
  const ht = l => m.lijnHandtekening(l), kopieMet = (l, extra) => Object.assign(JSON.parse(JSON.stringify(l)), extra);
  const S7 = SP.lijnen[1], S8 = SP.lijnen[2], S9 = SP.lijnen[3];
  is('zelfde lijn: wat de editor instelt telt (10160: Lijn 7 = Lijn 16 t/m 17; Lijn 8 heeft een andere module, Lijn 9 geen damwandhaak), naam, ruimte, aantal en labels niet; een nood of een andere lengte wel',
    [ht(S7) === ht(SP.lijnen[5]), ht(S7) === ht(S8), ht(S8) === ht(S9),
     ht(kopieMet(S7, {id:'x', naam:'Anders', ruimte:'r9', aantal:4, labels:['L99'], werktekening:null})) === ht(S7),
     ht(kopieMet(S7, {nood:[3]})) === ht(S7), ht(kopieMet(S7, {lengte:'35,2'})) === ht(S7)],
    [true, false, false, true, false, false]);
  SP.actief = sid[1]; const z7 = m.selecteerZelfde(), z7n = gekozenNrs();
  SP.actief = sid[2]; const z8 = m.selecteerZelfde(), z8n = gekozenNrs();
  SP.actief = sid[0]; const z1 = m.selecteerZelfde(), z1n = gekozenNrs();
  is('"Zelfde lijnen erbij": vanaf Lijn 7 ook 16 t/m 17, vanaf Lijn 8 niets (1, dus de melding), vanaf Lijn 1 t/m 6 ook 10 t/m 15', [z7, z7n, z8, z8n, z1, z1n], [2, [2, 6], 1, [3], 2, [1, 5]]);
  m.selecteer(sid[1], false); m.selecteerZelfde(); m.selecteer(sid[0], true);   /* 7 + 16 t/m 17, dan 1 t/m 6 erbij (actief) */
  const zErbij = m.selecteerZelfde();
  is('"erbij" is erbij (review 8-12-2026: de knop verving de keuze): 7 en 16 t/m 17 gekozen, 1 t/m 6 erbij, dan zijn zelfde (10 t/m 15) erbij - alle vier gekozen, niets verdwenen', [zErbij, gekozenNrs()], [2, [1, 2, 5, 6]]);
  /* de handtekening gaat over wat de lijn is, niet over kale velden die de editor achterlaat */
  const op7 = m.lijnOpbouw(S7);
  /* op een verse kopie van Lijn 7 uit het werkboek (patroon half, sensoren op 1 en 13): de proeven hierboven veranderen S7 zelf */
  const V7 = JSON.parse(JSON.stringify(M.lijnen[1].lijn)), opV7 = m.lijnOpbouw(V7), htV7 = JSON.parse(ht(V7));
  const k1 = Object.keys(V7.sensoren).map(Number).sort((a, b) => a - b)[0], s1 = V7.sensoren[k1], anderS = s1 === 'BM' ? 'ED' : 'BM';
  const j = opV7.posities.find(p => p.soort === 'blind' && !p.sensor && !p.nood && p.i > k1).i;
  const sensOp = (van, naar) => { const o = Object.assign({}, V7.sensoren); delete o[van]; o[naar] = s1; return o; };
  const codes = l => JSON.stringify(m.lijnArtikelen(l).map(a => a.code + 'x' + a.aantal));
  is('de handtekening kent ook de tussenstukken, de sensoren en de blindplaat, en eindigt op de artikellijst (review 8-12-2026: daar was geen proef van). Lijn 7 (10160): een middenvoeding op naad 2 staat als "2:midden" in het deel van de tussenstukken; de sensor ' + s1 + ' van positie ' + k1 + ' op positie ' + j + ' is een andere lijn met dezelfde artikelen; ' + anderS + ' op dezelfde positie is een andere lijn; aluminium tegen kunststof ook',
    [htV7[4], JSON.parse(ht(kopieMet(V7, {tussen:{2:'midden'}})))[4], ht(kopieMet(V7, {tussen:{2:'midden'}})) === ht(V7),
     ht(kopieMet(V7, {sensoren:sensOp(k1, j)})) === ht(V7), codes(kopieMet(V7, {sensoren:sensOp(k1, j)})) === codes(V7),
     ht(kopieMet(V7, {sensoren:Object.assign({}, V7.sensoren, {[k1]:anderS})})) === ht(V7),
     ht(kopieMet(V7, {blindplaat:'aluminium'})) === ht(kopieMet(V7, {blindplaat:'kunststof'})),
     htV7[htV7.length - 1].join(' ') === m.lijnArtikelen(V7, opV7).map(a => a.code + '\u00d7' + a.aantal).sort().join(' '), htV7[htV7.length - 1].length > 3],
    [[], ['2:midden'], false, false, true, false, false, true, true]);
  is('zelfde lijn, zoals het uitpakt: een lijst armaturen uit een eerder "zelf vormgeven" telt niet bij een vast patroon, een nood voorbij het eind niet, verstelbaar niet aan staalkabels en de damwandhaak niet bij opbouw (de velden staan dan niet in de editor); Lijn 7 hangt aan kettingen, daar telt verstelbaar wel; een vrij patroon met dezelfde opbouw is een ander patroon',
    [ht(kopieMet(S7, {armaturen:[0, 3, 5], aantalBU:7})) === ht(S7), ht(kopieMet(S7, {nood:[99]})) === ht(S7),
     ht(kopieMet(S7, {montage:'staal2', verstelbaar:true})) === ht(kopieMet(S7, {montage:'staal2', verstelbaar:false})), ht(kopieMet(S7, {montage:'opbouw', damwand:true})) === ht(kopieMet(S7, {montage:'opbouw', damwand:false})),
     S7.montage, ht(kopieMet(S7, {verstelbaar:!S7.verstelbaar})) === ht(S7),
     ht(kopieMet(S7, {patroon:'vrij', armaturen:op7.posities.filter(p => p.soort === 'module').map(p => p.i), aantalBU:op7.buTotaal})) === ht(S7)],
    [true, true, true, true, 'ketting2', false, false]);
  /* de × op een blindplaat en de klik op een positie, per lijn (review 8-12-2026: de × haalde op
     een andere gekozen lijn met een ander patroon een armatuur weg) */
  const L7x = JSON.parse(JSON.stringify(S7)), ob7x = m.lijnOpbouw(L7x);
  const modPos = ob7x.posities.find(p => p.soort === 'module').i, blindPos = ob7x.posities.find(p => p.soort === 'blind').i, nVoor = ob7x.n;
  const xa = m.verwijderBlindplaat(L7x, ob7x, modPos), xaZelfde = JSON.stringify(L7x) === JSON.stringify(S7);
  const xb = m.verwijderBlindplaat(L7x, ob7x, blindPos);
  is('de × op een blindplaat: op een positie met een armatuur gebeurt niets (false, de lijn blijft), op een blindplaat gaat hij eruit en wordt de lijn "zelf vormgeven" met één positie minder',
    [xa, xaZelfde, xb, L7x.patroon, m.lijnOpbouw(L7x).n], [false, true, true, 'vrij', nVoor - 1]);
  /* met een gewone module (1 BU; de UO-module van Lijn 7 is er 2, en dan kost een armatuur
     erbij een positie aan het eind - dat is lijnOpbouw, niet zetArmatuur) */
  const L7z = JSON.parse(JSON.stringify(S7)); L7z.module = Object.assign({}, L7z.module, {code:'', uo:false});
  const zet1 = m.zetArmatuur(L7z, m.lijnOpbouw(L7z), 1, true);
  L7z.patroon = 'vrij'; L7z.armaturen = null; L7z.aantalBU = null; const nz = m.lijnOpbouw(L7z).n;
  const zet2 = m.zetArmatuur(L7z, m.lijnOpbouw(L7z), 1, true), armB = L7z.armaturen.slice();
  const zet3 = m.zetArmatuur(L7z, m.lijnOpbouw(L7z), 1, true), armC = L7z.armaturen.slice();
  const zet4 = m.zetArmatuur(L7z, m.lijnOpbouw(L7z), 1, false), armD = L7z.armaturen.slice();
  const zet5 = m.zetArmatuur(L7z, m.lijnOpbouw(L7z), 99, true);
  is('een positie een armatuur maken: niet op een vast patroon, wel op het vrije (positie 1 erbij; nog eens verandert niets; dan weer blindplaat), niet voorbij het eind',
    [nz > 1, m.lijnOpbouw(L7z).modBU, zet1, zet2, armB, zet3, armC, zet4, armD, zet5], [true, 1, false, true, [0, 1, nz - 1], true, [0, 1, nz - 1], true, [0, nz - 1], false]);
  /* het overzicht met een keuze: Lijn 7 (actief) en Lijn 16 t/m 17 */
  const sel7 = new Set([PW.lijnen[1].id, PW.lijnen[5].id]);
  const primK = m.overzichtPrimitieven(PW.werktekening, PW.lijnen, PW.ruimtes, {selectie:sel7, actief:PW.lijnen[1].id});
  const lijnItems = primK.items.filter(i => i.soort === 'lijn'), nrVan = i => PW.lijnen.findIndex(l => l.id === i.lijnId) + 1;
  is('het overzicht met een keuze: 17 aanklikbare lijnen (16 getekend, 8 en 9 elk hun eigen), de gekozen gemarkeerd met de actieve apart, hun nummers ook',
    [lijnItems.length, lijnItems.filter(i => i.lijnId).length, lijnItems.filter(i => i.gekozen).map(i => [nrVan(i), i.actief]), primK.items.filter(i => i.soort === 'nummer' && i.gekozen).map(i => i.tekst)],
    [17, 17, [[2, true], [6, false], [6, false]], ['7', '16', '17']]);
  const eK = primK.e, inE = d => Math.round(d / eK * 100) / 100, afr = x => Math.round(x * 10) / 10;
  const i8 = lijnItems.find(i => nrVan(i) === 3), i9 = lijnItems.find(i => nrVan(i) === 4), get89 = PW.werktekening.lijnen[7];
  const midden = (p, q) => [afr((i8[p] + i9[p]) / 2), afr((i8[q] + i9[q]) / 2)], begin89 = [afr(get89.x1), afr(get89.y1)];
  is('8 en 9 op één getekende lijn: elk 3e naast de lijn, aan weerskanten (de platen raken elkaar niet); elk een brede kliklijn (14e) aan haar eigen kant, 7e van de getekende lijn, zodat de twee elkaar raken en niet overlappen; de andere lijnen liggen op de tekening met de kliklijn erop; de maat e is die van het vak met marge',
    [inE(Math.hypot(i8.x1 - i9.x1, i8.y1 - i9.y1)), midden('x1', 'y1'), inE(Math.hypot(i8.hx1 - i9.hx1, i8.hy1 - i9.hy1)), midden('hx1', 'hy1'), inE(Math.hypot(i8.hx1 - get89.x1, i8.hy1 - get89.y1)),
     i8.hitBreedte, i9.hitBreedte, lijnItems.filter(i => i.hitBreedte === 14).length, lijnItems.filter(i => i.hx1 === i.x1 && i.hy1 === i.y1 && i.hx2 === i.x2).length, i8.naam, i9.naam,
     inE(Math.max(primK.vak.x1 - primK.vak.x0, primK.vak.y1 - primK.vak.y0) / 500)],
    [6, begin89, 14, begin89, 7, 14, 14, 17, 15, 'Lijn 8', 'Lijn 9', 1]);
  /* 8 gespiegeld, 9 niet: elk zijn nummer aan zijn eigen invoerkant (de getekende lijn loopt van links naar rechts) */
  m.spiegelLijn(PW.lijnen[2]);
  const primS = m.overzichtPrimitieven(PW.werktekening, PW.lijnen, PW.ruimtes);
  m.spiegelLijn(PW.lijnen[2]);
  const nrs89 = primS.items.filter(i => i.soort === 'nummer' && (i.tekst === '8' || i.tekst === '9'));
  is('8 en 9 op één getekende lijn, alleen 8 gespiegeld: elk zijn nummer aan zijn eigen invoerkant (9 bij het begin, 8 bij het eind) in plaats van één "8/9"; ongespiegeld weer "8/9"',
    [nrs89.map(i => i.tekst + '@' + (Math.abs(i.x - (get89.x1 - 10 + (i.verschoven || 0))) < 1e-6 ? 'begin' : Math.abs(i.x - (get89.x2 + 10 - (i.verschoven || 0))) < 1e-6 ? 'eind' : '?')).sort().join(' '), primS.items.filter(i => i.soort === 'nummer' && i.tekst === '8/9').length,
     m.overzichtPrimitieven(PW.werktekening, PW.lijnen, PW.ruimtes).items.filter(i => i.soort === 'nummer' && i.tekst === '8/9').length],
    ['8@eind 9@begin', 0, 1]);
  /* het eind van lijn 8/9 (x2 = 575) en het begin van lijn 17 (x1 = 605) liggen 30 uit
     elkaar; de schijven (r = 8e, e = 2,46) stonden op x2 + 10 en x1 − 10, 10 uit elkaar */
  const nr8 = primS.items.find(i => i.soort === 'nummer' && i.tekst === '8'), nr17 = primS.items.find(i => i.soort === 'nummer' && i.tekst === '17'), l17 = PW.werktekening.lijnen[15];
  const vrijS = 17 * primS.e, afstand = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  is('review 8-12-2026: met alleen 8 gespiegeld lag de schijf "8" (eind van lijn 8/9) onder de later getekende "17" (begin van lijn 17): de uiteinden liggen 30 uit elkaar, de schijven stonden 9,7 uit elkaar en zijn 2r = 16e ≈ 39 breed. Nu schuiven beide langs hun eigen lijn naar binnen tot ze 2r + e vrij liggen, elk evenveel en elk op zijn eigen lijn; ongespiegeld schuift op 10160 geen enkel nummer',
    [afstand({x:get89.x2 + 10, y:get89.y2}, {x:l17.x1 - 10, y:l17.y1}) < 16 * primS.e, afstand(nr8, nr17) >= vrijS - 1e-6, afstand(nr8, nr17) < vrijS + primS.e, afr(nr8.verschoven) === afr(nr17.verschoven), nr8.verschoven > 0 && nr8.verschoven <= 16 * primS.e,
     nr8.x < get89.x2 + 10, afr(nr8.y) === afr(get89.y2), nr17.x > l17.x1 - 10, afr(nr17.y) === afr(l17.y1), afr(primS.e), primK.items.filter(i => i.soort === 'nummer' && i.verschoven).length],
    [true, true, true, true, true, true, true, true, true, 2.5, 0]);
  const wtLos = JSON.parse(JSON.stringify(PW.werktekening)); wtLos.lijnen[0].labels.forEach(lb => { lb.lijnId = null; });
  const primLos = m.overzichtPrimitieven(wtLos, PW.lijnen, PW.ruimtes, {selectie:sel7, actief:PW.lijnen[1].id});
  const losLijn = primLos.items.filter(i => i.soort === 'lijn')[0], losNr = primLos.items.find(i => i.soort === 'nummer');
  is('een lijn die niet aan het project gekoppeld is, staat zoals getekend (7 armaturen), zonder kliklijn en met haar label grijs; de platen van de rest blijven (114 − 7)',
    [primLos.items.filter(i => i.soort === 'module').length, losLijn.lijnId, losLijn.naam, losLijn.gekozen, losLijn.hitBreedte, primLos.items.filter(i => i.soort === 'plaat' && i.module).length, losNr.bekend, losNr.tekst],
    [7, null, '', false, 14, 107, false, 'L1']);
  /* gespiegeld: de invoer aan het andere eind; de platen liggen vanaf dat eind, en omdat
     de opbouw symmetrisch is (een kop aan weerskanten) staat een sensor op positie n−1−i
     op precies dezelfde getekende plek als eerst op positie i */
  const r1 = x => Math.round(x * 10) / 10;
  const opLijn7 = prim => { const li = prim.items.filter(i => i.soort === 'lijn').find(i => nrVan(i) === 2); const dx = li.x2 - li.x1, dy = li.y2 - li.y1, len = Math.hypot(dx, dy);
    const erop = prim.items.filter(i => (i.soort === 'sensor' || i.soort === 'nummer') && Math.abs((i.x - li.x1) * dy - (i.y - li.y1) * dx) / len < 1e-6);
    const t = i => r1(((i.x - li.x1) * dx + (i.y - li.y1) * dy) / len);
    return {len, sensoren:erop.filter(i => i.soort === 'sensor').map(t).sort((a, b) => a - b), nummer:erop.filter(i => i.soort === 'nummer').map(t), verschoven:erop.filter(i => i.soort === 'nummer').map(i => i.verschoven || 0)}; };
  const voor = opLijn7(primK), ob7 = m.lijnOpbouw(PW.lijnen[1]);
  m.spiegelLijn(PW.lijnen[1]);
  const na = opLijn7(m.overzichtPrimitieven(PW.werktekening, PW.lijnen, PW.ruimtes));
  const naVerwacht = Object.keys(PW.lijnen[1].sensoren).map(Number).map(j => { const p = ob7.posities[j]; return r1(voor.len - (p.van + p.mm / 2) / ob7.lengteMm * voor.len); }).sort((a, b) => a - b);
  m.spiegelLijn(PW.lijnen[1]);
  is('gespiegeld in het overzicht: de twee sensoren van Lijn 7 (positie 1 en 13, nu 14 en 2) blijven op dezelfde getekende plek, het nummer gaat van −10 naar len + 10 - en vandaar 2r + e vrij van het nummer van Lijn 16 dat daar in de rij begint, langs de eigen lijn naar binnen (review 8-12-2026)',
    [voor.sensoren.length, Object.keys(PW.lijnen[1].sensoren).join(','), na.sensoren, naVerwacht, voor.nummer, voor.verschoven, na.nummer, na.verschoven[0] > 0 && na.verschoven[0] <= 16 * primK.e],
    [2, '1,13', voor.sensoren, voor.sensoren, [-10], [0], [r1(voor.len + 10 - na.verschoven[0])], true]);
  const svgK = m.overzichtSvg(primK);
  is('de SVG: 17 kliklijnen (14e, op de plek van de eigen kliklijn: die van Lijn 8 naast de getekende lijn) met de naam van de lijn, als laatste getekend; onder de 3 gekozen getekende lijnen een band, de actieve donkerder; hun nummers oranje',
    [(svgK.match(/class="hit" data-lijn="/g) || []).length, (svgK.match(new RegExp('class="hit" data-lijn="[^"]*" x1="[^"]*" y1="[^"]*" x2="[^"]*" y2="[^"]*" stroke-width="' + (14 * eK) + '"', 'g')) || []).length,
     svgK.includes('data-lijn="' + i8.lijnId + '" x1="' + (i8.hx1 - primK.vak.x0).toFixed(1) + '" y1="' + (primK.vak.y1 - i8.hy1).toFixed(1) + '"'), (i8.hy1 - primK.vak.y1).toFixed(1) !== (i8.y1 - primK.vak.y1).toFixed(1),
     svgK.includes('<title>Lijn 7 — klik om te kiezen, Ctrl+klik om erbij te kiezen</title>'), svgK.lastIndexOf('class="wtzicht') < svgK.indexOf('class="hit"'),
     (svgK.match(/class="wthalo"/g) || []).length, (svgK.match(/class="wtzicht gekozen actief"/g) || []).length, (svgK.match(/fill="#EC6431"\/><text/g) || []).length],
    [17, 17, true, true, true, true, 3, 1, 3]);
  is('het scherm: de lijneditor, de snelknoppen en het slepen werken op alle gekozen lijnen, de naam, de ruimte en het aantal op de actieve alleen; de lijst en het overzicht kiezen met Ctrl/Shift+klik; het boek tekent de platen en kent geen keuze',
    [/function tekenLijn\(\)\{[\s\S]{0,300}const doelen = geselecteerdeLijnen\(\);\n\s*const pasToe = fn => doelen\.forEach\(l => fn\(l\)\);/.test(llBron),
     llBron.includes("geselecteerdeLijnen().forEach(l => fn(l, l === lijn ? ob : lijnOpbouw(l)))"),
     /function koppelSlepen\([^)]*\)\{[\s\S]{0,400}const opAlle = fn =>/.test(llBron),
     llBron.includes("tekst('Naam van de lijn', lijn.naam, v => { lijn.naam = v; ververs(); }"),
     llBron.includes("lijn.ruimte = v; P.lijnen.splice(laatste == null ? P.lijnen.length : laatste + 1, 0, lijn);"),
     llBron.includes("tekst('Aantal identieke lijnen', lijn.aantal, v => { lijn.aantal = Math.max(1, Math.round(Number(v) || 1)); ververs(); vernieuwKop(); }"),
     llBron.includes("onclick:e => { selecteer(l.id, e.ctrlKey || e.metaKey || e.shiftKey); tekenAlles(); }"),
     llBron.includes("overzichtPrimitieven(wt, P.lijnen, P.ruimtes, {selectie:new Set(doelen.map(l => l.id)), actief:P.actief})"),
     llBron.includes("tekenOverzichtPdf(overzichtPrimitieven(P.werktekening, P.lijnen, P.ruimtes), "),
     /function tekenOverzichtPdf\([^)]*\)\{[\s\S]{0,4000}it\.soort === 'plaat'/.test(llBron)],
    [true, true, true, true, true, true, true, true, true, true]);
  /* na de tweede review (8-12-2026) */
  is('na de tweede review: de tekst van de balk op een eigen volle regel van twee regels hoog, hoogstens vier namen; de positieklik laat op een andere gekozen lijn een blindplaat met sensor of nood staan (de klik op de actieve lijn is daar "weg", nooit "wissel"); een hersteld project begint met de keuze op de actieve lijn; de nummers schuiven bij een botsing langs hun eigen lijn naar binnen, hoogstens 2r',
    [llBron.includes("style:'flex:1 1 100%; min-height:2.8em; margin-top:0'"), llBron.includes("namen.length > 4 ? namen.slice(0, 4).join(', ') + ' en ' + (namen.length - 4) + ' meer'"),
     /function herstelProject\([^)]*\)\{[\s\S]{0,6000}SELECTIE = new Set\(\[P\.actief\]\);\n\}/.test(llBron),
     llBron.includes("const nrs = items.filter(it => it.soort === 'nummer'), r = 8 * e, vrij = 2 * r + e;"), llBron.includes("const t = Math.min((vrij - d) / 2, 2 * r - (N.verschoven || 0));")],
    [true, true, true, true, true]);
  /* na de review (8-12-2026) */
  is('na de review: Verwijder en Ruimte verwijderen maken de keuze weer één lijn; de × en de positieklik gaan per lijn door opAlle (met de melding); de kop van de editor gaat mee met aantal, lengte en modulecode; de klik in het overzicht neemt de dichtstbijzijnde kliklijn; de tekenaars nemen de maat e van de primitieven; de legenda kent het tussenstuk; Ctrl+Enter kiest erbij en de focus blijft op de tab',
    [/function verwijderLijn\(\)\{[\s\S]{0,400}SELECTIE = new Set\(\[P\.actief\]\);/.test(llBron), /function verwijderRuimte\([^)]*\)\{[\s\S]{0,800}SELECTIE = new Set\(\[P\.actief\]\);/.test(llBron),
     llBron.includes("opAlle((l, obL) => l === lijn ? true : verwijderBlindplaat(l, obL, i));"), llBron.includes("if(wat === 'wissel') return !(l !== lijn && (p.sensor || p.nood)) && zetArmatuur(l, obL, i, armatuur);"),
     (llBron.match(/vernieuwKop\(\)/g) || []).length, llBron.includes("const ax = i.hx1 == null ? i.x1 : i.hx1"),
     llBron.includes("const e = prim.e || Math.max(w, h) / 500;"), llBron.includes("const e = (prim.e || Math.max(w, h) / 500) * s;"),
     llBron.includes('<i class="tussen"></i> tussenstuk'), llBron.includes("onkeydown:e => { if((e.key === 'Enter' || e.key === ' ') && (e.ctrlKey || e.metaKey || e.shiftKey)){ e.preventDefault(); selecteer(l.id, true); tekenAlles(); } }"),
     llBron.includes("tab.focus({preventScroll:true})")],
    [true, true, true, true, 4, true, true, true, true, true, true]);

  /* ---- de tekening uit DIALux (DXF), 15-12-2026: docs/OPDRACHT-tekening-zonder-lijst.md ----
     De kunstmatige DXF (tools/proef-tekening-dxf.mjs) heeft dezelfde lagen als de export
     van DIALux: twee ruimtes, drie rijen, de tabel, dubbel getekende wanden, een blok. */
  console.log('\nlichtlijn: de tekening uit DIALux (DXF)');
  const dx_tekst = maakProefDxf();
  const dx_d = m.dxfLezen(dx_tekst);
  is('dxfLezen: versie, lagen, de entiteiten (polylines, LWPOLYLINE, LINE, CIRCLE, TEXT, de tabel), het blok uitgezet op de laag van de INSERT', [dx_d.versie, dx_d.lagen.length, dx_d.entiteiten.filter(e => e.soort === 'lijn').length, dx_d.entiteiten.filter(e => e.soort === 'cirkel').length, dx_d.entiteiten.filter(e => e.soort === 'tekst').length, dx_d.entiteiten.filter(e => e.soort === 'tabel').length, dx_d.entiteiten.some(e => e.soort === 'blok'), dx_d.entiteiten.filter(e => e.soort === 'lijn' && e.laag === 'DLX_CONT').length],
    ['AC1032', 10, 6 + 1 + 4 + 20 + 2 + 4 + 4, 1, 10 + 2 + 2 + 3, 1, false, 6 + 1 + 4]);
  is('de tabel: index, artikelnummer, naam en aantal, op de kopregel gevonden', m.dxfArmaturenlijst(dx_d).map(r => [r.index, r.artikel, r.aantal]), [['1', '4090-L-HO', 10], ['2', '1027791', 2]]);
  /* rijgen: elk wandstuk van Hal A staat er twee keer in en telt één keer; de vier losse
     stukken worden één gesloten contour; de omtrek van een module (buiten en binnen) twee */
  const dx_ket = m.dxfKetens(dx_d.entiteiten.filter(e => e.soort === 'lijn' && e.laag === 'DLX_CONT'));
  is('dxfKetens: dubbel getekende wanden tellen één keer; Hal A en Hal B sluiten, de losse wand blijft open', [dx_ket.length, dx_ket.filter(k => k.gesloten).map(k => k.punten.length), dx_ket.filter(k => !k.gesloten).length], [3, [4, 4], 1]);
  is('dxfFiguur: oppervlakte en zwaartepunt van Hal A', (f => [Math.round(f.opp / 1e6), Math.round(f.cx), Math.round(f.cy)])(m.dxfFiguur(dx_ket.filter(k => k.gesloten).sort((a, b) => m.dxfFiguur(b).opp - m.dxfFiguur(a).opp)[0])), [119, 7450, 4000]);
  const dx_T = m.dxfOntleden(dx_d);
  is('dxfOntleden: 3 rijen, 2 nummers, 10 modules, 2 Maximus, 3 sensoren, 2 ruimtes; niets los', [dx_T.aantallen, dx_T.los], [{lijnen:3, labels:2, modules:10, sensoren:3, nood:2, ruimtes:2}, {symbolen:0, labels:[], armaturen:0}]);
  is('de ruimtes: de naam uit het zwaartepunt zonder het vermogen; de naam van het berekeningsvlak (dichterbij, maar in een vlak van DLX_CALC) telt niet; op de kleinste contour eerst', dx_T.dxf.ruimtes.map(r => [r.naam, r.opp, r.rijen]), [['Hal B', 64, 1], ['Hal A', 119, 2]]);
  const dx_L1 = dx_T.lijnen[0], dx_L3 = dx_T.lijnen[1], dx_R2 = dx_T.lijnen[2];
  is('de volgorde: op het nummer, de rij zonder nummer achteraan', dx_T.lijnen.map(l => l.labels.map(x => x.tekst).join('/')), ['L1', 'L3', '']);
  is('L1: muur tot muur op de wanden van Hal A (14,9 m), de eerste module 0,7 m van de wand; de modules en de sensoren als symbolen op hun afstand', [dx_L1.lengteMm, dx_L1.rij.marge.links, Math.round(dx_L1.rij.marge.rechts), dx_L1.symbolen.map(x => x.soort[0]).join(''), dx_L1.symbolen.filter(x => x.soort === 'module').map(x => x.t)], [14900, 700, 608, 'msmsmmsm', [1464, 4480, 7496, 10512, 13528]]);
  is('de rij zonder nummer: de losse wand die haar hoogte kruist telt als rechterwand (12,5 m), niet de wand van de ruimte; L1 erboven neemt de wand van de ruimte', [dx_R2.lengteMm, dx_R2.rij.wand.rechts, dx_L1.rij.wand.rechts], [12500, 12500, 14900]);
  is('L3: verticaal, van boven naar beneden, de bovenwand 0,7 m boven de eerste module, 8 m muur tot muur', [dx_L3.rij.hor, dx_L3.lengteMm, dx_L3.rij.marge.links, Math.round(dx_L3.rij.marge.rechts), dx_L3.y1 > dx_L3.y2, dx_L3.rij.modules.length], [false, 8000, 700, 2756, true, 2]);
  is('de Maximus en de sensorcirkels horen bij L1, op hun afstand langs de rij (de CIRCLE en de veelhoeken allebei); de Maximus over het eind van module 2 van de tweede rij is geen module (zijn indexnummer ligt binnen de omtrek van die module: de hoek telt)', [dx_L1.rij.nood.map(n => n.u), dx_L1.rij.sensoren.map(x => [Math.round(x.u), x.naast]), dx_R2.rij.modules.length, dx_R2.rij.nood.map(n => n.u)], [[5600], [[2900, 50], [5700, 0], [10512, 10]], 3, [5050]]);
  /* de plek in de opbouw: tussenruimte k zijn de blindplaten tussen module k en k+1 */
  const dx_lijn = Object.assign(m.leegLijn(), {lengte:'14,9'});
  const dx_ob = m.lijnOpbouw(dx_lijn);
  is('dxfPlek: in de tweede tussenruimte is blindplaat 3 (positie 4); precies midden op module 4 is de blindplaat ervoor (5), net voorbij het midden die erna (7); op de rand van een tussenruimte (binnen 5% BU) telt de tussenruimte; voor de eerste module is buiten', [m.dxfPlek(dx_L1.rij, dx_ob, 5600).blind, m.dxfPlek(dx_L1.rij, dx_ob, 10512).blind, m.dxfPlek(dx_L1.rij, dx_ob, 10600).blind, m.dxfPlek(dx_L1.rij, dx_ob, 3716 + 40).gat, m.dxfPlek(dx_L1.rij, dx_ob, 100).buiten], [3, 5, 7, 0, true]);
  /* past het? de regels van dxfPasMaken op de lijn 1 van het echte voorbeeld (75,173 m, 25 modules om en om = 49 BU) */
  const dx_pas = (lengte, aansl, teken) => { const l = Object.assign(m.leegLijn(), {lengte, aansluiting:aansl}); const u = m.dxfPasMaken(l, teken); return [u.uitkomst, u.ob.buTotaal, u.pastBU, u.pastModules, l.margeNegeren, l.patroon, u.ob.speling]; };
  const dx_49 = {vast:true, patroon:'half', blind:1, modBU:1, bu:49, armaturen:Array.from({length:25}, (_, k) => 2 * k), modules:25};
  is('49 BU in 75,173 m met plug & play: past ook zonder marge niet (75,372 nodig): "teveel", de lijn houdt 47 BU (24 modules)', dx_pas('75,173', 'plug', dx_49), ['teveel', 47, 47, 24, false, 'half', 1429]);
  is('… met zelfbouw past het zonder marge: "krap", de marge bewust uit, 0,15 m per kant', dx_pas('75,173', 'zelfbouw', dx_49), ['krap', 49, 47, 24, true, 'half', 151]);
  is('39 BU in 60,195 m (L3 van het voorbeeld): krap, 52 mm per kant', dx_pas('60,195', 'plug', {vast:true, patroon:'half', blind:1, modBU:1, bu:39, armaturen:Array.from({length:20}, (_, k) => 2 * k), modules:20}).slice(0, 2).concat([dx_pas('60,195', 'plug', {vast:true, patroon:'half', blind:1, modBU:1, bu:39, armaturen:[], modules:20})[6]]), ['krap', 39, 52]);
  is('9 BU getekend in 20 m waar er 11 passen: "minder", zelf vormgeven met de opbouw van de tekening', dx_pas('20', 'plug', {vast:true, patroon:'half', blind:1, modBU:1, bu:9, armaturen:[0, 2, 4, 6, 8], modules:5}), ['minder', 9, 11, 6, false, 'vrij', 2874]);
  is('9 BU in 14,9 m: past precies', dx_pas('14,9', 'plug', {vast:true, patroon:'half', blind:1, modBU:1, bu:9, armaturen:[0, 2, 4, 6, 8], modules:5}).slice(0, 2), ['past', 9]);
  /* de lijnen van het project uit de tekening */
  const dx_P = {lijnen:[], ruimtes:[], actief:null, werktekening:null};
  const dx_v = m.lijnenUitTekening(dx_P, dx_T);
  is('lijnenUitTekening: 2 ruimtes op de volgorde van hun laagste nummer, 3 lijnen in de volgorde van de tekening, de rij zonder nummer met het nummer van de tool als label', [dx_P.ruimtes.map(r => r.naam), dx_P.lijnen.map(l => [l.labels, dx_P.ruimtes.findIndex(r => r.id === l.ruimte)])], [['Hal A', 'Hal B'], [[[1], 0], [[3], 1], [[2], 0]]]);
  const [dx_l1, dx_l3, dx_l2] = dx_P.lijnen;
  is('L1: 14,9 m, module 4090-L-HO uit de tabel (de velden, geen code), om en om, 9 BU, geen marge-vinkje', [dx_l1.lengte, m.lijnModule(dx_l1), dx_l1.module.code, dx_l1.module.ho, dx_l1.patroon, m.lijnOpbouw(dx_l1).buTotaal, dx_l1.margeNegeren], ['14,9', '4090-L-HO', '', true, 'half', 9, false]);
  is('L1: nood op blindplaat 3 (de Maximus in de tweede tussenruimte, blijft staan); de sensoren op blindplaat 1 (de cirkel in de eerste tussenruimte), 5 (de cirkel op de Maximus, naar de vrije plaat ernaast) en 7 (de cirkel midden op module 4: de plaat ervoor is bezet, dus erna): slave, master, slave zoals bij de lijst', [dx_l1.nood, dx_l1.sensoren], [[3], {1:'BS', 5:'BM', 7:'BS'}]);
  is('de rij zonder nummer: de Maximus over het eind van module 2 gaat naar de blindplaat erna (3), met de melding', [dx_l2.nood, dx_v.find(v => v.tekst.startsWith('Lijn 2')).tekst.includes('Maximus van de tekening op blindplaat 4 gezet (stond op een module)')], [[3], true]);
  is('de rij zonder nummer: ongelijke tussenruimtes = zelf vormgeven met de modules op 0, 2 en 5 en 6 BU; 12,5 m', [dx_l2.patroon, dx_l2.armaturen, dx_l2.aantalBU, dx_l2.lengte, m.lijnOpbouw(dx_l2).posities.map(p => p.soort[0]).join('')], ['vrij', [0, 2, 5], 6, '12,5', 'mbmbbm']);
  is('L3: 8 m, 2 modules, in Hal B', [dx_l3.lengte, m.lijnOpbouw(dx_l3).posities.map(p => p.soort[0]).join(''), dx_P.ruimtes[1].naam], ['8', 'mbm', 'Hal B']);
  is('het verslag: de kop met de aantallen, de rij zonder nummer, per lijn de maten en de plekken, de sensor die op een module stond, en wat de tekening niet zegt', [dx_v[0].tekst, dx_v.some(v => v.soort === 'letop' && v.tekst.startsWith('1 lijn heeft geen nummer')), dx_v.find(v => v.tekst.startsWith('Lijn 1')).tekst, dx_v.find(v => v.tekst.startsWith('Lijn 2')).soort, dx_v[dx_v.length - 1].tekst.startsWith('Wat de tekening niet zegt')],
    ['Tekening (DXF, AutoCAD 2018): 3 lijnen met 2 nummers, 10 modules 4090-L-HO, 2 Maximus, 3 sensoren en 2 ruimtes (Hal A, Hal B).', true,
     'Lijn 1 (Hal A), L1: 14,9 m muur tot muur (eerste module 0,7 m van de wand, laatste 0,608 m); getekend 5 modules om en om (9 BU, 1488 mm tussen de modules); nood op positie 4; sensoren op positie 2 BEG Slave (16 m), 6 BEG Master (16 m), 8 BEG Slave (16 m). Let op: sensor van de tekening op blindplaat 6 gezet (blindplaat 4 heeft nood); sensor van de tekening op blindplaat 8 gezet (blindplaat 6 heeft al een sensor).', 'letop', true]);
  /* de tekening eraan gekoppeld (stil: de lijnen komen er net uit): het overzicht met de nummers van de tool, de lengte in mm uit de tekening, niet uit de steek */
  const dx_v2 = m.werktekeningToepassen(dx_P, dx_T, 'proef.dxf', {stil:true});
  is('gekoppeld: geen verslag per lijn (stil), geen nummer zonder lijn; per lijn de getekende lengte in mm (niet de steek x schaal), de sensoren niet opnieuw gezet; de vlakken en het overzicht', [dx_v2, dx_P.lijnen.map(l => l.werktekening.lengteMm), dx_l1.sensoren, dx_P.werktekening.dxf, dx_P.werktekening.lijnen.map(l => l.lengteMm), dx_P.werktekening.vlakken.length], [[], [14900, 8000, 12500], {1:'BS', 5:'BM', 7:'BS'}, true, [14900, 8000, 12500], 2]);
  const dx_prim = m.overzichtPrimitieven(dx_P.werktekening, dx_P.lijnen, dx_P.ruimtes);
  is('het overzicht: de nummers 1, 3 en 2 bij het begin van hun lijn (bekend), de platen van de lijnen, de nood en de sensoren', [dx_prim.items.filter(i => i.soort === 'nummer').map(i => i.tekst + (i.bekend ? '' : '?')), dx_prim.items.filter(i => i.soort === 'plaat').length, dx_prim.items.filter(i => i.soort === 'nood').length, dx_prim.items.filter(i => i.soort === 'sensor').length], [['1', '3', '2'], 9 + 3 + 6, 2, 3]);
  /* met lijnen in het project koppelt de DXF op de nummers, zoals de PDF */
  const dx_P2 = {lijnen:[Object.assign(m.leegLijn(), {lengte:'14,9', labels:[1]})], ruimtes:[{id:'r1', naam:'Hal', samen:false}], actief:null, werktekening:null};
  dx_P2.lijnen[0].ruimte = 'r1';
  const dx_T2 = m.dxfOntleden(m.dxfLezen(maakProefDxf()));   /* vers gelezen: dx_T draagt het afgeleide nummer van lijnenUitTekening */
  const dx_v3 = m.werktekeningToepassen(dx_P2, dx_T2, 'proef.dxf');
  is('een project met een lijn L1 zonder nood: de tekening koppelt erop zoals de PDF, de 3 sensoren komen erbij op de blindplaten 1, 3 en 5 (de regel van de PDF-lezer: de getekende plek, zonder Maximus om voor te wijken), L3 "niet in het project" (de rij zonder nummer heeft er geen)', [dx_P2.lijnen[0].sensoren, dx_P2.lijnen[0].werktekening.lengteMm, dx_v3.some(v => v.tekst.includes('niet in het project: L3.')), dx_v3.some(v => v.tekst.includes('L2'))], [{1:'BS', 3:'BM', 5:'BS'}, 14900, true, false]);
  /* wat voor bestand het is */
  const dx_bytes = t => new TextEncoder().encode(t);
  is('tekeningSoort: PDF aan %PDF, DXF aan 0/SECTION of de extensie, DWG aan AC10xx of de extensie; de DWG-tekst', [m.tekeningSoort(dx_bytes('%PDF-1.4 x'), 'a.pdf'), m.tekeningSoort(dx_bytes('  0\r\nSECTION\r\n'), 'a.txt'), m.tekeningSoort(dx_bytes('999\r\ncomment\r\n  0\r\nSECTION'), 'b.dxf'), m.tekeningSoort(dx_bytes('AC1032\u0000\u0001\u0002binair'), 'c.bin'), m.tekeningSoort(dx_bytes('iets anders'), 'c.DWG'), m.tekeningSoort(dx_bytes('iets anders'), 'c.dxf'), m.DWG_TEKST],
    ['pdf', 'dxf', 'dxf', 'dwg', 'dwg', 'dxf', 'Exporteer de tekening uit DIALux als DXF; een DWG kan de tool niet lezen.']);
  /* de review van 15-12-2026: varianten van de proeftekening (maakProefDxf(opties)) */
  const dx_var = (o, projectLijnen) => { const T = m.dxfOntleden(m.dxfLezen(maakProefDxf(o))); const P = {lijnen:projectLijnen || [], ruimtes:[], actief:null, werktekening:null}; const v = m.lijnenUitTekening(P, T); const v2 = m.werktekeningToepassen(P, T, 'variant.dxf', {stil:true}); return {T, P, v, v2, lijn:nr => P.lijnen.find(l => l.labels && l.labels[0] === nr) || Object.assign(m.leegLijn(), {lengte:'0', werktekening:{}}),   /* ontbreekt de lijn, dan een lege: de proef wordt rood, niet de run */ pos:l => m.lijnOpbouw(l).posities.map(p => p.soort[0] + (p.nood ? 'N' : '')).join('')}; };
  const dx_uo = dx_var({uo:true});
  is('UO-modules (2039 mm) in de vrije opbouw: de armaturen als positie (0, 2, 5), niet als BU-afstand; 9 BU, drie modules, de Maximus over het eind van module 2 naar de plaat ervoor', [m.lijnModule(dx_uo.lijn(2)), dx_uo.lijn(2).armaturen, dx_uo.lijn(2).aantalBU, dx_uo.pos(dx_uo.lijn(2)), dx_uo.lijn(2).nood], ['3030-UO-L-DA', [0, 2, 5], 9, 'mbNmbbm', [1]]);
  const dx_bots = dx_var({labelL3:'L2'});
  is('een rij zonder nummer krijgt geen nummer dat al getekend is: Hal A L1 en de rij zonder nummer, Hal B L2; de rij zonder nummer wordt 3 (het eerste vrije boven de getekende), elk nummer aan zijn eigen lijn, geen verschil', [dx_bots.P.lijnen.map(l => l.labels), new Set(dx_bots.P.werktekening.lijnen.map(l => l.labels[0].lijnId)).size, dx_bots.lijn(3).werktekening.lengteMm, dx_bots.lijn(3).werktekening.verschillen, dx_bots.v.some(v => v.tekst.includes('de tool nummert ze op hun plek in de ruimte')), dx_bots.v.find(v => v.tekst.startsWith('Lijn 2')).tekst.includes(', zonder nummer:')], [[[1], [2], [3]], 3, 12500, [], true, true]);
  const dx_onb = dx_var({tabelCode:'LL-1500-4K'});
  is('een onbekende artikelcode op een armatuur van 1528 mm is een module (geen Maximus): drie lijnen met "kies de module", de code in de lijn, en de lijn toch gekoppeld op haar nummer al telt ze nog niet', [dx_onb.T.aantallen.lijnen, dx_onb.T.aantallen.nood, dx_onb.P.lijnen.map(l => l.module.code), dx_onb.v.filter(v => v.tekst.includes('module LL-1500-4K uit de tekening staat niet in de artikellijst: kies de module')).length, dx_onb.P.werktekening.lijnen.map(l => !!l.labels[0].lijnId), dx_onb.P.lijnen.map(l => l.labels)], [3, 2, ['LL-1500-4K', 'LL-1500-4K', 'LL-1500-4K'], 3, [true, true, true], [[1], [3], [4]]]);
  const dx_aux = dx_var({zonderAux:true});
  is('zonder laag DLX_AUX: geen sensoren, en het verslag zegt het', [dx_aux.T.aantallen.sensoren, dx_aux.T.dxf.aux, dx_aux.v.some(v => v.soort === 'letop' && v.tekst.startsWith('Geen sensoren in de tekening')), Object.keys(dx_aux.lijn(1).sensoren).length], [0, false, true, 0]);
  const dx_sa = dx_var({sensorArmatuur:true});
  is('de sensoren als armatuur in de tekening (index 3 "BEG sensor", artikel Special, geen laag DLX_AUX, alle armaturen op één laag DLX_LUM): 3 sensoren en nog steeds 2 Maximus (geen extra), L1 krijgt ze op dezelfde blindplaten als met de cirkels (1, 5 en 7), het verslag noemt ze en zegt niet "Geen sensoren"', [dx_sa.T.aantallen.sensoren, dx_sa.T.aantallen.nood, dx_sa.T.dxf.sensorArmaturen, dx_sa.T.dxf.sensorNamen, dx_sa.T.lijnen[0].rij.sensoren.map(x => Math.round(x.u)), Object.keys(dx_sa.lijn(1).sensoren).map(Number), dx_sa.lijn(1).nood, dx_sa.v.some(v => v.tekst.startsWith('Geen sensoren')), dx_sa.v.filter(v => v.soort === 'goed' && v.tekst.startsWith('De sensoren staan als armatuur in de tekening (BEG sensor (SPECIAL), 3 stuks)')).length], [3, 2, 3, ['BEG sensor (SPECIAL)'], dx_T.lijnen[0].rij.sensoren.map(x => Math.round(x.u)), Object.keys(dx_l1.sensoren).map(Number), [3], false, 1]);
  const dx_m = dx_var({eenheid:'m'}), dx_cm = dx_var({eenheid:'cm'});
  is('dezelfde tekening in meters en in centimeters ($INSUNITS blijft 1): de eenheid aan de maat van de armaturen herkend en alles naar mm omgerekend — dezelfde aantallen, L1 14,9 m met de sensoren op 1, 5 en 7, het verslag zegt de eenheid; in mm zegt het niets', [dx_m.T.dxf.eenheid, dx_cm.T.dxf.eenheid, dx_T.dxf.eenheid, dx_m.T.aantallen, dx_cm.T.aantallen, dx_m.lijn(1).lengte, dx_cm.lijn(1).lengte, Object.keys(dx_m.lijn(1).sensoren).map(Number), dx_m.lijn(3).lengte, dx_m.P.ruimtes.map(r => r.naam), dx_m.v[0].tekst.includes('maten in m, omgerekend naar mm'), dx_cm.v[0].tekst.includes('maten in cm, omgerekend naar mm'), dx_v[0].tekst.includes('omgerekend')], ['m', 'cm', 'mm', dx_T.aantallen, dx_T.aantallen, '14,9', '14,9', Object.keys(dx_l1.sensoren).map(Number), '8', ['Hal A', 'Hal B'], true, true, false]);
  /* de omrekening zelf, per soort maat (de tegenlezing van 16-12-2026: de proef zag de letterhoogte en de straal niet) */
  const dx_mE = m.dxfLezen(maakProefDxf({eenheid:'m'})), dx_cmE = m.dxfLezen(maakProefDxf({eenheid:'cm'})), dx_mmE = m.dxfLezen(maakProefDxf({}));
  const dx_maat = d => [d.entiteiten.find(e => e.laag === 'DLX_DESC').h, d.entiteiten.find(e => e.laag === 'DLX_LUMKEY_IDX').h, d.entiteiten.find(e => e.laag === 'DLX_TXT').h, d.entiteiten.find(e => e.soort === 'cirkel').r, d.entiteiten.find(e => e.soort === 'cirkel').x, Math.round(Math.max(...d.entiteiten.filter(e => e.laag === 'DLX_CONT').flatMap(e => e.punten.map(p => p[0]))))];
  is('in meters en in centimeters komen de letterhoogtes (300, 180, 1812), de straal en het middelpunt van de cirkel en de wanden op dezelfde mm uit als in millimeters; de eenheid aan de armaturen gezien', [dx_maat(dx_mE), dx_maat(dx_cmE), dx_mE.eenheidUit, dx_cmE.eenheidUit], [dx_maat(dx_mmE), dx_maat(dx_mmE), 'armaturen', 'armaturen']);
  const dx_dl = dx_var({downlights:true});
  is('dertig downlights van 160 mm rond (in cm zouden ze een module zijn) stemmen niet mee: de tekening blijft mm, L1 14,9 m, 10 modules', [dx_dl.T.dxf.eenheid, dx_dl.lijn(1).lengte, dx_dl.T.aantallen.modules], ['mm', '14,9', 10]);
  const dx_leeg_m = m.dxfLezen(maakProefDxf({eenheid:'m', zonderArmaturen:true})), dx_leeg_mm = m.dxfLezen(maakProefDxf({zonderArmaturen:true})), dx_leeg_cm = m.dxfLezen(maakProefDxf({eenheid:'cm', zonderArmaturen:true}));
  is('zonder armaturen beslissen de letterhoogtes van DIALux (300 en 180 mm): 24 m in centimeters is cm (de omvang alleen kan dat boven de 20 m niet zien), de wanden komen op 24000 mm uit', [dx_leeg_cm.eenheid, dx_leeg_cm.eenheidUit, Math.round(Math.max(...dx_leeg_cm.entiteiten.filter(e => e.laag === 'DLX_CONT').flatMap(e => e.punten.map(p => p[0]))))], ['cm', 'letters', 24000]);
  const dx_kaal = m.dxfLezen(maakProefDxf({eenheid:'cm', zonderArmaturen:true}).replace(/DLX_DESC|DLX_LUMKEY_IDX/g, 'DLX_X'));
  is('zonder armaturen en zonder die letters is de eenheid aangenomen (de omvang: 2400 cm leest als mm) en zegt het verslag het', [dx_kaal.eenheidUit, dx_kaal.eenheid, m.lijnenUitTekening({lijnen:[], ruimtes:[], actief:null}, m.dxfOntleden(dx_kaal)).some(v => v.soort === 'letop' && v.tekst.startsWith('De eenheid van de tekening is niet aan de armaturen of de letters te zien: aangenomen mm'))], ['aangenomen', 'mm', true]);
  is('zonder armaturen beslist de omvang: 24 m in meters is m (de kleinste eenheid waarin de tekening minstens 2 m wordt), in mm blijft het mm; de wanden van Hal A komen in mm uit', [dx_leeg_m.eenheid, dx_leeg_mm.eenheid, Math.round(Math.max(...dx_leeg_m.entiteiten.filter(e => e.laag === 'DLX_CONT').flatMap(e => e.punten.map(p => p[0]))))], ['m', 'mm', 24000]);
  const dx_dub = dx_var({sensorArmatuur:true, ookCirkels:true});
  is('een sensor die als armatuur én als cirkel getekend is telt één keer: 3 sensoren, L1 op 1, 5 en 7, geen "geen vrije blindplaat"', [dx_dub.T.aantallen.sensoren, dx_dub.T.dxf.sensorArmaturen, Object.keys(dx_dub.lijn(1).sensoren).map(Number), dx_dub.v.some(v => v.tekst.includes('geen vrije blindplaat'))], [3, 0, Object.keys(dx_l1.sensoren).map(Number), false]);
  const dx_mn = dx_var({sensorArmatuur:true, maximusNaam:'Pragmalux MAXIMUS Opbouw Noodverlichting met bewegingsmelder'});
  is('een Maximus met "bewegingsmelder" in zijn naam blijft de Maximus (de naam Maximus en 1027791 gaan vóór het sensorwoord): 2 Maximus, 3 sensoren, L1 nood op 3', [dx_mn.T.aantallen.nood, dx_mn.T.aantallen.sensoren, dx_mn.lijn(1).nood], [2, 3, [3]]);
  const dx_geb = dx_var({gebouw:2});
  is('een project met meer dan één gebouw: de lagen heten DLX_BLD2_LUM 1, DLX_BLD2_CONT, … — het voorvoegsel gaat eraf, gebouw 2 bekend, dezelfde aantallen en lijnen als zonder', [dx_geb.T.dxf.gebouwen, dx_geb.T.dxf.lagen.includes('DLX_CONT'), dx_geb.T.dxf.lagen.some(l => /BLD/.test(l)), dx_geb.T.aantallen, dx_geb.lijn(1).lengte, Object.keys(dx_geb.lijn(1).sensoren).map(Number), dx_geb.v.some(v => v.tekst.includes('gebouwen'))], [[2], true, false, dx_T.aantallen, '14,9', Object.keys(dx_l1.sensoren).map(Number), false]);
  const dx_ov = dx_var({overig:true});
  is('een Hermes van 1500 mm (onbekende code, geen module in de naam) en een PICTO in de rij van L1 zijn geen module en geen Maximus: niet geplaatst, L1 houdt 5 modules en nood op 3, het verslag noemt ze met aantal', [dx_ov.T.aantallen.modules, dx_ov.T.aantallen.nood, dx_ov.T.dxf.overig, dx_ov.lijn(1).nood, m.lijnOpbouw(dx_ov.lijn(1)).posities.filter(p => p.soort === 'module').length, dx_ov.v.filter(v => v.soort === 'goed' && v.tekst.startsWith('2 armaturen in de tekening horen niet bij de lichtlijn') && v.tekst.includes('bij Armaturen gezet') && v.tekst.includes('LED Waterproof Hermes IP66 30-53W (1000480) ×1') && v.tekst.includes('(1005102) ×1')).length], [10, 2, [{code:'1000480', naam:'LED Waterproof Hermes IP66 30-53W', aantal:1}, {code:'1005102', naam:'Pragmalux PICTO Opbouw Noodverlichting IP65 3W', aantal:1}], [3], 5, 1]);
  /* twee armaturenlijsten (de gebruiker, 18-12-2026, met een DXF van twee gebouwen: "die
     twee korte lijnen ... dit zijn geen lichtlijnen"): DIALux schrijft een lijst per gebouw
     en etage, de indexen doorgenummerd; de tool las alleen de eerste, dus twee Skylines van
     1,5 m uit het tweede gebouw hadden geen regel en werden op hun lengte een lichtlijn */
  const dx_2l = dx_var({tweedeLijst:true});
  is('twee armaturenlijsten: beide gelezen; twee Skylines van 1500 mm uit de tweede lijst zijn geen lichtlijn maar overige armaturen met hun naam; dezelfde drie lijnen als zonder; het verslag noemt de lijsten',
    [m.dxfArmaturenlijst(m.dxfLezen(maakProefDxf({tweedeLijst:true}))).map(r => r.index + ' ' + r.artikel), dx_2l.T.aantallen.lijnen, dx_2l.T.aantallen.modules, dx_2l.T.dxf.overig, dx_2l.P.lijnen.length, dx_2l.v.some(v => v.soort === 'goed' && v.tekst === 'De tekening heeft 2 armaturenlijsten (Gebouw 1, Etage 1; Kantoor, Etage 1): de tool leest ze samen.')],
    [['1 4090-L-HO', '2 1027791', '7 1027838-P'], 3, 10, [{code:'1027838-P', naam:'Pragmalux Skyline 1,5m 12.5-44W 1700-6250lm 2CCT prisma', aantal:2}], 3, true]);
  /* staat de index van een armatuur in geen lijst terwijl de tekening er wel een heeft, dan
     raadt de tool niet op de lengte (dat deed hij, en zo werden de Skylines hierboven een
     lijn): alleen een tekening zonder armaturenlijst herkent de module en de Maximus zo */
  const dx_zr = dx_var({zonderRij:true});
  is('een armatuur met een index die in geen armaturenlijst staat is geen module en geen Maximus op zijn lengte alleen: geen lijn in Hal B, L1 houdt alleen de nood op 3; bij de overige armaturen zonder naam, het verslag noemt de indexen',
    [dx_zr.T.aantallen.lijnen, dx_zr.T.aantallen.modules, dx_zr.T.aantallen.nood, dx_zr.lijn(1).nood, dx_zr.T.dxf.overig, dx_zr.v.some(v => v.soort === 'letop' && v.tekst === '2 armaturen hebben een index die in geen armaturenlijst van de tekening staat (8, 9): de tool raadt niet op hun lengte of het een module of een Maximus is; ze staan bij Armaturen, zonder naam.')],
    [3, 10, 2, [3], [{code:'', naam:'', aantal:2}], true]);
  const dx_zt = dx_var({zonderTabel:true});
  is('zonder armaturenlijst herkent de tool de module (1528 mm) en de Maximus (320 mm) wel op hun lengte: dezelfde lijnen, modules en nood als met de lijst, de lijn op de standaardmodule met de melding',
    [dx_zt.T.dxf.tabel.length, dx_zt.T.aantallen.lijnen, dx_zt.T.aantallen.modules, dx_zt.T.aantallen.nood, dx_zt.lijn(1).nood, dx_zt.v.some(v => v.tekst.includes('geen artikelnummer bij de modules (geen armaturenlijst in de tekening)'))],
    [0, 3, 10, 2, [3], true]);
  const dx_di = dx_var({tweedeLijst:true, dubbeleIndex:true});
  is('dezelfde index in twee lijsten met een ander artikel (index 2: de Maximus en een PICTO): de tool kiest niet; die armaturen zijn geen Maximus (L1 zonder nood) en het verslag zegt waarom',
    [dx_di.T.dxf.indexDubbel, dx_di.T.dxf.zonderRij, dx_di.v.some(v => v.tekst.includes('in geen armaturenlijst')), dx_di.T.aantallen.nood, dx_di.lijn(1).nood, dx_di.v.some(v => v.soort === 'letop' && v.tekst === 'Index 2 staat in twee armaturenlijsten met een ander artikel (1027791, 1005102): de tool weet niet welk het is en leest die armaturen niet als lichtlijn (ze staan bij Armaturen, zonder naam); kijk de tekening na.')],
    [[{index:'2', lijsten:2, regels:2, artikelen:['1027791', '1005102']}], {}, false, 0, [], true]);
  /* review 18-12-2026: dezelfde index met hetzelfde artikel in twee lijsten (dezelfde module
     in twee gebouwen) is geen tegenspraak; de index twee keer in één lijst heet zo; en zonder
     indexnummer zegt het laagnummer bij twee gebouwen niets (DIALux telt de lagen per
     gebouw opnieuw: de Skylines op DLX_BLD1_LUM 1 waren anders index 1, de module) */
  const dx_zelfde = dx_var({tweedeLijst:true, dubbeleIndex:'zelfde'}), dx_een = dx_var({dubbeleIndex:'eenLijst'}), dx_zi = dx_var({tweedeLijst:true, zonderIdx:true});
  is('dezelfde index met hetzelfde artikel in twee lijsten is geen tegenspraak (3 lijnen, 10 modules); twee keer in één lijst met een ander artikel heet "twee keer in de armaturenlijst"; zonder indexnummer in een tekening van twee gebouwen geen lijn uit het laagnummer, en het verslag zegt het',
    [dx_zelfde.T.dxf.indexDubbel, dx_zelfde.T.aantallen.lijnen, dx_zelfde.T.aantallen.modules, dx_zelfde.T.dxf.gebouwen,
     dx_een.T.dxf.indexDubbel, dx_een.v.some(v => v.soort === 'letop' && v.tekst.startsWith('Index 2 staat twee keer in de armaturenlijst met een ander artikel (1027791, 1005102): de tool weet niet welk het is')),
     dx_zi.T.aantallen.lijnen, dx_zi.T.aantallen.modules, dx_zi.T.dxf.zonderRij, dx_zi.v.some(v => v.soort === 'letop' && v.tekst === '2 armaturen hebben geen indexnummer in de tekening: de tool raadt niet op hun lengte of het een module of een Maximus is; ze staan bij Armaturen, zonder naam.')],
    [[], 3, 10, [0, 1],
     [{index:'2', lijsten:1, regels:2, artikelen:['1027791', '1005102']}], true,
     3, 10, {'':2}, true]);
  /* het laagnummer als index (zonder een indexnummer bij de hoek): wel bij één gebouw met
     één lijst, niet bij twee lijsten of twee gebouwen (review van 4fd188d: geen van beide
     helften van laagIsIndex had een eigen proef, en ook het geval waarin het wel geldt niet) */
  const dx_li = [{geenIdx:true}, {geenIdx:true, dubbeleIndex:'zelfde'}, {geenIdx:true, tweedeGebouw:true}].map(o => dx_var(o));
  is('zonder indexnummers: bij één gebouw met één lijst is de laag de index (3 lijnen, 10 modules, 2 Maximus); bij twee lijsten in één gebouw en bij twee gebouwen met één lijst niet (geen lijn, 12 armaturen zonder indexnummer gemeld)',
    dx_li.map(x => [x.T.dxf.gebouwen.length, x.T.dxf.lijsten.length, x.T.aantallen.lijnen, x.T.aantallen.modules, x.T.aantallen.nood, x.T.dxf.zonderRij]),
    [[0, 1, 3, 10, 2, {}], [0, 2, 0, 0, 0, {'':12}], [2, 1, 0, 0, 0, {'':12}]]);
  /* de overige armaturen in de regels van stap 3: de eerste lege regel, de naam uit de catalogus als de code erin staat, anders die van de tekening; een regel erbij als ze op zijn */
  const dx_slots = [{id:'arm01', slot:{aanduiding:'A', name:'Al gevuld', code:'1', groep:'', qty:2}}, {id:'arm02', slot:m.leegArmSlot()}];
  const dx_ov_r = m.overigNaarArmaturen(dx_ov.T.dxf.overig, dx_slots, () => { const s = {id:'arm03', slot:m.leegArmSlot()}; dx_slots.push(s); return s; }, code => code === '1005102' ? 'Pragmalux PICTO Opbouw Noodverlichting IP65 3W 150lm (catalogus)' : '');
  is('overigNaarArmaturen: de Hermes in de eerste lege regel (arm02) met de naam uit de tekening (code niet in de catalogus, gemeld), de PICTO in een nieuwe regel (arm03) met de naam uit de catalogus; aantal uit de tekening; de gevulde regel blijft staan; de CODE: de Hermes (opbouw) B omdat A al in het boek staat, de PICTO (nood) NV', [dx_ov_r, dx_slots.map(x => [x.id, x.slot.aanduiding, x.slot.code, x.slot.name, x.slot.naamUitCatalogus, x.slot.qty])], [{gevuld:['arm02', 'arm03'], onbekend:['1000480'], codes:[{code:'B', klasse:'opbouw', naam:'LED Waterproof Hermes IP66 30-53W'}, {code:'NV', klasse:'nood', naam:'Pragmalux PICTO Opbouw Noodverlichting IP65 3W 150lm (catalogus)'}]}, [['arm01', 'A', '1', 'Al gevuld', undefined, 2], ['arm02', 'B', '1000480', 'LED Waterproof Hermes IP66 30-53W', '', 1], ['arm03', 'NV', '1005102', 'Pragmalux PICTO Opbouw Noodverlichting IP65 3W 150lm (catalogus)', 'Pragmalux PICTO Opbouw Noodverlichting IP65 3W 150lm (catalogus)', 1]]]);
  /* de volgorde van het boek (de gebruiker, 16-12-2026): de tekening heeft de PICTO vóór de Hermes, het boek zet inbouw, opbouw, pendel, nood, buiten - dus de Hermes (A) boven de PICTO (NV), en een Port-M (buiten) onderaan als BV */
  const dx_vo_slots = [{id:'arm01', slot:m.leegArmSlot()}, {id:'arm02', slot:m.leegArmSlot()}, {id:'arm03', slot:m.leegArmSlot()}];
  const dx_vo_r = m.overigNaarArmaturen([{code:'1005102', naam:'PICTO', aantal:2}, {code:'2023456', naam:'Port M', aantal:1}, {code:'1000480', naam:'X-1500 (special)', aantal:2}], dx_vo_slots, () => { throw new Error('geen regel nodig'); }, code => ({'1005102':'Pragmalux PICTO vluchtroute noodarmatuur zelf test IP65 opbouw', '1000480':'Pragmalux LED TL Waterdicht Armatuur Hermes IP66 150cm 30-53W'})[code] || '');
  is('uit de tekening PICTO, Port M, X-1500; in het boek de Hermes A (opbouw: de klasse uit de catalogusnaam van 1000480, de tekening zegt "X-1500"), PICTO NV (nood), Port M BV (buiten, de klasse uit het type Portiekarmatuur Port M omdat de code niet in de catalogus staat)', [dx_vo_r.codes.map(c => c.code + ' ' + c.klasse), dx_vo_slots.map(x => x.slot.aanduiding + ' ' + x.slot.code), dx_vo_r.onbekend], [['A opbouw', 'NV nood', 'BV buiten'], ['A 1000480', 'NV 1005102', 'BV 2023456'], ['2023456']]);
  const dx_muur = dx_var({tussenmuur:true});
  is('twee ruimtes naast elkaar met een rij op dezelfde hoogte: de wand ertussen splitst de rij; L4 in Hal B, 8 m muur tot muur, 2 modules', [dx_muur.T.aantallen.lijnen, dx_muur.T.dxf.ruimtes.map(r => [r.naam, r.rijen]), dx_muur.lijn(4).lengte, dx_muur.pos(dx_muur.lijn(4)), dx_muur.P.ruimtes[dx_muur.P.ruimtes.findIndex(r => r.id === dx_muur.lijn(4).ruimte)].naam, dx_muur.lijn(2).lengte], [4, [['Hal B', 2], ['Hal A', 2]], '8', 'mbm', 'Hal B', '12,5']);
  const dx_twee = dx_var({tweeLabels:true});
  is('twee nummers op één rij met een gat ertussen zijn twee lijnen: gesplitst in het grootste gat tussen de nummers, elk deel eindigt bij het andere (geen wand) met de melding', [dx_twee.T.lijnen.map(l => l.labels.filter(x => !x.afgeleid).map(x => x.tekst).join('/')).filter(Boolean), dx_twee.lijn(4).lengte, dx_twee.lijn(5).lengte, dx_twee.pos(dx_twee.lijn(4)), dx_twee.pos(dx_twee.lijn(5)), (dx_twee.v.find(v => v.tekst.includes(', L4:')) || {tekst:''}).tekst.includes('de lijn eindigt waar de lijn erna begint (twee nummers op één rij), niet bij een wand'), (dx_twee.v.find(v => v.tekst.includes(', L5:')) || {tekst:''}).tekst.includes('de lijn begint waar de lijn ervoor eindigt')], [['L1', 'L3', 'L4', 'L5'], '7,622', '7,378', 'mbm', 'mbm', true, true]);
  const dx_nood = dx_var({nood:true});
  is('noodmodules in de tabel (4090-L-HO-NA op module 2 en 4 van L1): de lijn houdt 4090-L-HO met nood op die posities, plus de Maximus; het verslag noemt ze', [m.lijnModule(dx_nood.lijn(1)), dx_nood.lijn(1).nood, dx_nood.pos(dx_nood.lijn(1)), m.lijnOpbouw(dx_nood.lijn(1)).posities.filter(p => p.nood).map(p => p.code), dx_nood.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('nood op positie 3 (noodmodule), 7 (noodmodule), 4'), dx_nood.v.some(v => v.tekst.includes('meer dan een moduletype'))], ['4090-L-HO', [2, 3, 6], 'mbmNbNmbmNbm', ['4090-L-HO-NA', '1005065-M', '4090-L-HO-NA'], true, false]);
  /* een wand ver voorbij de getekende rij (de gebruiker, 16-12-2026: in de L-vormige
     Werkplaats liep de as van L1 door in de andere poot, 6,8 m voorbij de laatste module,
     en de lijn werd 24,8 m waar de even lange L2 19,2 m was). De regel na de review van
     dezelfde dag: ligt de wand meer dan DXF_WAND_VER (3,056 m) voorbij de rij, dan telt
     de wand waar de rijen ernaast eindigen - alleen als die er is; anders blijft de lijn
     wand tot wand (een drempel alleen sneed een rij van drie modules op een derde in een
     hal van 14,9 m af op 12,0 m) met een melding */
  const dx_basis = dx_var({});
  const dx_lv = dx_var({lVorm:true}), dx_lvl = dx_var({lVorm:'links'});
  is('Hal A als L: de wand in de as van L1 ligt 8,608 m voorbij de laatste module, de rij ernaast (dezelfde vijf modules) eindigt op 14,9 m: L1 eindigt daar ook, beide 14,9 m, ook in millimeters (dezelfde lengte in de handtekening van "Zelfde lijnen erbij"); de verre wand en de buurwand onthouden, het verslag noemt ze',
    [dx_lv.lijn(1).lengte, dx_lv.lijn(2).lengte, m.lengteMm(dx_lv.lijn(1)) === m.lengteMm(dx_lv.lijn(2)) && m.lengteMm(dx_lv.lijn(1)) === 14900, dx_lv.T.lijnen[0].rij.wand, dx_lv.T.lijnen[0].rij.wandVer, dx_lv.T.lijnen[0].rij.wandBuur, dx_lv.T.lijnen[0].rij.marge,
     dx_lv.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.startsWith('Lijn 1 (Hal A), L1: 14,9 m lang (eerste module 0,7 m van de wand, laatste 0,608 m van de wand (de wand van de lijn ernaast)); getekend 5 modules om en om (9 BU, 1488 mm tussen de modules)'),
     dx_lv.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('Let op: rechts ligt de wand in de as van de lijn 8,608 m voorbij de laatste module (meer dan 3,056 m), maar de lijn ernaast eindigt op dezelfde plek bij een wand 0,608 m voorbij de laatste module: deze lijn eindigt daar ook; moet hij toch tot die verre wand, vul dan 22,9 m in;'),
     dx_lv.v.find(v => v.tekst.startsWith('Lijn 2')).tekst.includes('ligt de wand'), dx_lv.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('geen wand'), dx_lv.lijn(3).lengte, dx_lv.T.dxf.ruimtes.map(x => x.naam).sort()],
    ['14,9', '14,9', true, {links:0, rechts:14900}, {links:null, rechts:22900}, {links:null, rechts:14900}, {links:700, rechts:608}, true, true, false, false, '8', ['Hal A', 'Hal B']]);
  is('de poot links: de wand in de as van L1 ligt 8,7 m vóór de eerste module, de rij ernaast begint op 0: L1 begint daar ook (14,9 m), met de melding voor links',
    [dx_lvl.lijn(1).lengte, dx_lvl.lijn(2).lengte, dx_lvl.T.lijnen[0].rij.wand, dx_lvl.T.lijnen[0].rij.wandVer, dx_lvl.T.lijnen[0].rij.wandBuur,
     dx_lvl.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('14,9 m lang (eerste module 0,7 m van de wand (de wand van de lijn ernaast), laatste 0,608 m van de wand); getekend'),
     dx_lvl.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('Let op: links ligt de wand in de as van de lijn 8,7 m vóór de eerste module (meer dan 3,056 m), maar de lijn ernaast begint op dezelfde plek bij een wand 0,7 m vóór de eerste module: deze lijn begint daar ook; moet hij toch tot die verre wand, vul dan 22,9 m in;'), dx_lvl.T.dxf.ruimtes.map(x => x.naam).sort()],
    ['14,9', '14,9', {links:0, rechts:14900}, {links:-8000, rechts:null}, {links:0, rechts:null}, true, true, ['Hal A', 'Hal B']]);
  const dx_ver = dx_var({verreWand:true}), dx_verL = dx_var({verreLinks:true}), dx_verL3 = dx_var({verreL3:true});
  /* de gebruiker, 16-12-2026 (drie korte lijnen onder een mezzanine liepen tot de wand
     60 m verderop): "je mag zo nooit zo uitrekken". Een verre wand zonder rij ernaast is
     niet het eind: de lijn is zo lang als getekend, met de afstand van de andere kant */
  is('Hal A 8 m langer zonder dat L1 langer is en geen rij ernaast die eerder eindigt (de tweede rij eindigt op haar losse wand vóór het eind van L1): L1 is zo lang als getekend, rechts de 0,7 m van links (14,992 m, niet 22,9 m), met de melding en de maat tot de verre wand; geen "geen wand"-melding; de tweede rij en L3 onveranderd',
    [dx_ver.lijn(1).lengte, dx_ver.T.lijnen[0].rij.wand, dx_ver.T.lijnen[0].rij.wandVer, dx_ver.T.lijnen[0].rij.wandBuur, dx_ver.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('14,992 m lang (eerste module 0,7 m van de wand, laatste 0,7 m van het eind van de lijn (de wand staat 7,908 m verder)); getekend'), dx_ver.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('Let op: rechts ligt de wand in de as van de lijn 8,608 m voorbij de laatste module (meer dan 3,056 m) en geen lijn ernaast eindigt op dezelfde plek (binnen 0,764 m) bij een wand: de lijn eindigt zoals getekend, 0,7 m voorbij de laatste module (de afstand van links); loopt hij toch tot die wand, vul dan 22,9 m in en kijk de opbouw na;'), dx_ver.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('geen wand gevonden'), dx_ver.lijn(2).lengte, dx_ver.lijn(3).lengte, dx_ver.T.dxf.ruimtes.map(x => x.naam).sort()],
    ['14,992', {links:0, rechts:null}, {links:null, rechts:22900}, {links:null, rechts:null}, true, true, false, dx_basis.lijn(2).lengte, dx_basis.lijn(3).lengte, ['Hal A', 'Hal B']]);
  is('de verre wand links (Hal A begint 8 m eerder): L1 en de tweede rij beginnen zoals getekend, met links de afstand van rechts (14,808 en 14,512 m, niet 22,9 en 20,5 m), elk met de melding voor links en de maat tot de verre wand',
    [dx_verL.lijn(1).lengte, dx_verL.lijn(2).lengte, dx_verL.T.lijnen[0].rij.wand, dx_verL.T.lijnen[0].rij.wandVer, dx_verL.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('Let op: links ligt de wand in de as van de lijn 8,7 m vóór de eerste module (meer dan 3,056 m) en geen lijn ernaast begint op dezelfde plek (binnen 0,764 m) bij een wand: de lijn begint zoals getekend, 0,608 m vóór de eerste module (de afstand van rechts); loopt hij toch tot die wand, vul dan 22,9 m in en kijk de opbouw na;'), dx_verL.v.find(v => v.tekst.startsWith('Lijn 2')).tekst.includes('links ligt de wand in de as van de lijn 8,7 m vóór de eerste module (meer dan 3,056 m) en geen lijn ernaast begint op dezelfde plek (binnen 0,764 m) bij een wand: de lijn begint zoals getekend, 2,712 m vóór de eerste module (de afstand van rechts); loopt hij toch tot die wand, vul dan 20,5 m in')],
    ['14,808', '14,512', {links:null, rechts:14900}, {links:-8000, rechts:null}, true, true]);
  is('een verticale rij met een verre wand (Hal B 8 m hoger): L3 zo lang als getekend van boven naar beneden (5,944 m, niet 16 m), en de melding zegt "onder" en "boven", niet "rechts" en "links"',
    [dx_verL3.lijn(3).lengte, dx_verL3.T.lijnen[1].rij.hor, dx_verL3.T.lijnen[1].rij.wand, dx_verL3.T.lijnen[1].rij.wandVer, dx_verL3.T.lijnen[1].y1 > dx_verL3.T.lijnen[1].y2, dx_verL3.v.find(v => v.tekst.startsWith('Lijn 3')).tekst.includes('Let op: onder ligt de wand in de as van de lijn 10,756 m voorbij de laatste module (meer dan 3,056 m) en geen lijn ernaast eindigt op dezelfde plek (binnen 0,764 m) bij een wand: de lijn eindigt zoals getekend, 0,7 m voorbij de laatste module (de afstand van boven); loopt hij toch tot die wand, vul dan 16 m in'), dx_verL3.v.find(v => v.tekst.startsWith('Lijn 3')).tekst.includes('rechts'), dx_verL3.lijn(1).lengte],
    ['5,944', false, {links:-8000, rechts:null}, {links:null, rechts:8000}, true, true, false, '14,9']);
  const dx_grens = dx_var({stubOp:12844}), dx_over = dx_var({stubOp:12845});
  is('de grens: de losse wand precies 3,056 m voorbij de tweede rij is gewoon de wand (geen melding), één mm verder is hij "ver" (zo lang als getekend, 10,488 m, met de melding)',
    [dx_grens.lijn(2).lengte, dx_grens.T.lijnen[2].rij.marge.rechts, dx_grens.T.lijnen[2].rij.wandVer, dx_grens.v.find(v => v.tekst.startsWith('Lijn 2')).tekst.includes('ligt de wand'),
     dx_over.lijn(2).lengte, dx_over.T.lijnen[2].rij.wandVer, dx_over.v.find(v => v.tekst.startsWith('Lijn 2')).tekst.includes('Let op: rechts ligt de wand in de as van de lijn 3,057 m voorbij de laatste module (meer dan 3,056 m) en geen lijn ernaast eindigt op dezelfde plek (binnen 0,764 m) bij een wand: de lijn eindigt zoals getekend, 0,7 m voorbij de laatste module (de afstand van links); loopt hij toch tot die wand, vul dan 12,845 m in')],
    ['12,844', 3056, {links:null, rechts:null}, false, '10,488', {links:null, rechts:12845}, true]);
  const dx_los = dx_var({losseRij:true});
  /* de tweede review (16-12-2026): alleen een rij die op dezelfde plek eindigt geeft haar
     wand door, die wand ligt voorbij de laatste module, een verre wand wordt niet gespiegeld */
  const L1vier = [700, 3716, 6732, 9748];
  const dx_vier = dx_var({l1:L1vier}), dx_ervoor = dx_var({l1:L1vier, rij2:[700, 3716, 6732, 9000], stubOp:10900}), dx_kort = dx_var({lVorm:true, l1:[700, 3716]});
  is('een rechthoekige hal: L1 met vier modules (de wand 3,624 m voorbij de laatste) naast de tweede rij die 1,488 m eerder op haar losse wand eindigt: die rij eindigt elders, dus geen buurwand; L1 zo lang als getekend (11,976 m) met de melding en de maat tot de wand (14,9 m); niet de 12,5 m van de rij ernaast',
    [dx_vier.lijn(1).lengte, dx_vier.T.lijnen[0].rij.wandBuur, dx_vier.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('rechts ligt de wand in de as van de lijn 3,624 m voorbij de laatste module (meer dan 3,056 m) en geen lijn ernaast eindigt op dezelfde plek (binnen 0,764 m) bij een wand: de lijn eindigt zoals getekend, 0,7 m voorbij de laatste module (de afstand van links); loopt hij toch tot die wand, vul dan 14,9 m in')],
    ['11,976', {links:null, rechts:null}, true]);
  is('de tweede rij eindigt 0,748 m vóór L1 (binnen DXF_RIJ_EINDE) op haar wand op 10,9 m, maar die wand ligt vóór de laatste module van L1: geen buurwand (geen lijn korter dan haar modules), L1 zo lang als getekend (11,976 m)',
    [dx_ervoor.lijn(1).lengte, dx_ervoor.T.lijnen[0].rij.wandBuur.rechts, dx_ervoor.lijn(2).lengte], ['11,976', null, '10,9']);
  is('in de L een korte L1 (twee modules) naast de lange rij die op 14,9 m eindigt: geen buurwand, L1 zo lang als getekend (5,944 m), niet 22,9 m tot de verre wand en niet "9,656 m voorbij de laatste module (de wand van de lijn ernaast)"',
    [dx_kort.lijn(1).lengte, dx_kort.T.lijnen[0].rij.wandBuur.rechts, dx_kort.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('(de wand van de lijn ernaast)')], ['5,944', null, false]);
  const dx_Tvorm = dx_var({lVorm:'beide'});
  is('een T (een poot aan beide kanten): L1 neemt aan beide kanten de wand van de rij ernaast (14,9 m) en de tweede melding noemt de maat tot beide verre wanden (30,9 m)',
    [dx_Tvorm.lijn(1).lengte, dx_Tvorm.lijn(2).lengte, dx_Tvorm.T.lijnen[0].rij.wandBuur, dx_Tvorm.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('moet hij toch tot die verre wand, vul dan 22,9 m in (tot beide verre wanden 30,9 m)')],
    ['14,9', '14,9', {links:0, rechts:14900}, true]);
  const dx_losver = dx_var({losseRij:true, losseWand:-3000});
  is('een rij buiten de contouren met een verre wand links (5 m) en rechts geen wand: aan geen kant een wand, dus de getekende opbouw (3 BU met de koppen) met 0,5 m aan beide kanten (6,084 m, niet 10,044 m tot de verre wand); de melding zegt dat de lijn niet met de lijnen ernaast vergeleken is en wat aan beide kanten genomen is',
    [dx_losver.lijn(4).lengte, dx_losver.T.lijnen[3].rij.spiegel, dx_losver.v.find(v => v.tekst.startsWith('Lijn 4')).tekst.includes('links ligt de wand in de as van de lijn 5 m vóór de eerste module (meer dan 3,056 m) en de lijn ligt niet in een gesloten ruimte, dus is hij niet met de lijnen ernaast vergeleken: de lijn begint zoals getekend, 0,77 m vóór de eerste module (wat de getekende opbouw met 0,5 m aan beide kanten nodig heeft); loopt hij toch tot die wand, vul dan 10,314 m in en kijk de opbouw na; rechts geen wand gevonden: daar is 0,77 m genomen, wat de getekende opbouw met 0,5 m aan beide kanten nodig heeft; vul de echte maat in')],
    ['6,084', {links:null, rechts:null}, true]);
  is('een rij zonder wand rechts en een gewone wand links (1 m): rechts de afstand van links, en de melding noemt hem', [dx_los.lijn(4).lengte, dx_los.v.find(v => v.tekst.startsWith('Lijn 4')).tekst.includes('rechts geen wand gevonden: daar is de afstand van links genomen (1 m); vul de echte maat in')], ['6,544', true]);
  /* de derde review (16-12-2026): elk filter van de buurregel en elke tekst met een eigen
     variant, zodat het weghalen of omdraaien ervan rood wordt */
  const rijOp = (X, hor, v) => X.T.lijnen.find(l => l.rij.hor === hor && Math.abs(l.rij.v - v) < 100);
  const lenOp = (X, hor, v) => (rijOp(X, hor, v) || {lengteMm:null}).lengteMm;
  const dx_schuinB = dx_var({schuin:{rechts:200}, halB:{x0:18500, x1:26500}});
  is('een schuine rechterwand (200 mm over de hoogte, geen loodrechte wand) met Hal B 3,6 m verder: de wand van Hal B telt niet voor L1 (niet van zijn ruimte), dus geen wand rechts, de afstand van links gespiegeld (14,992 m), niet 18,5 m tot in Hal B',
    [dx_schuinB.lijn(1).lengte, dx_schuinB.T.lijnen[0].rij.wand0, dx_schuinB.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('rechts geen wand gevonden: daar is de afstand van links genomen (0,7 m)')], ['14,992', {links:0, rechts:null}, true]);
  const dx_trap = dx_var({lVorm:true, halA:{x1:16000, y1:12000}, l1:[1400, 4416, 7432, 10448, 13464], rijen:[{y:10000, xs:[2100, 5116, 8132, 11148, 14164]}]});
  is('drie rijen die elk 0,7 m verder eindigen in een L (romp tot 16 m, poot tot 24 m): de onderste eindigt op haar wand, de middelste neemt die als buurwand, en de bovenste neemt die van de middelste (de regel herhaalt): alle drie 16 m, niet de bovenste 24 m',
    [lenOp(dx_trap, true, 2000), lenOp(dx_trap, true, 6000), lenOp(dx_trap, true, 10000), rijOp(dx_trap, true, 10000).rij.wandBuur.rechts], [16000, 16000, 16000, 16000]);
  const dx_trap2 = dx_var({lVorm:true, halA:{x1:16000, y1:12000}, l1:[2100, 5116, 8132, 11148, 14164], rijen:[{y:10000, xs:[1400, 4416, 7432, 10448, 13464]}]});
  is('dezelfde trap andersom (L1 eindigt het laatst, de rij erboven ertussen): L1 krijgt zijn buurwand pas in de tweede ronde, als de rij ernaast de hare heeft: ook 16 m, niet 24 m', [dx_trap2.lijn(1).lengte, lenOp(dx_trap2, true, 10000)], ['16', 16000]);
  const dx_verL_buurR = dx_var({lVorm:true, verreLinks:true});
  is('links een verre wand zonder rij ernaast, rechts een met: links zo lang als getekend met de 0,608 m van de buurwand rechts (14,808 m), de rechtermelding noemt de maat tot de verre wand rechts (22,808 m) zonder "tot beide"', [dx_verL_buurR.lijn(1).lengte, dx_verL_buurR.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('moet hij toch tot die verre wand, vul dan 22,808 m in'), dx_verL_buurR.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('tot beide')], ['14,808', true, false]);
  const dx_eind764 = dx_var({lVorm:true, rij2:[700, 3716, 6732, 9748, 12000]}), dx_eind765 = dx_var({lVorm:true, rij2:[700, 3716, 6732, 9748, 11999]});
  is('DXF_RIJ_EINDE op de mm: de rij ernaast eindigt 0,764 m vóór L1: buurwand (14,9 m); 0,765 m: niet (zo lang als getekend, 14,992 m)', [dx_eind764.lijn(1).lengte, dx_eind765.lijn(1).lengte, dx_eind765.T.lijnen[0].rij.wandBuur.rechts], ['14,9', '14,992', null]);
  const dx_linksEind = dx_var({lVorm:'links', l1:[700, 3716, 6732, 9748]});
  is('links telt het begin van de rijen (niet hun eind): L1 met vier modules begint waar de rij met vijf begint, dus de buurwand links; rechts ligt de wand van Hal A 3,624 m voorbij de vierde module en geen rij eindigt daar, dus rechts zo lang als getekend (11,976 m)', [dx_linksEind.lijn(1).lengte, dx_linksEind.T.lijnen[0].rij.wandBuur.links, dx_linksEind.T.lijnen[0].rij.wand.links], ['11,976', 0, 0]);
  const dx_eigen0 = dx_var({verreWand:true, rij2:[700, 3716, 6732, 9748, 12764], stubOp:17348}), dx_eigen1 = dx_var({verreWand:true, rij2:[700, 3716, 6732, 9748, 12764], stubOp:17349});
  is('de rij ernaast moet zelf bij een wand eindigen: haar wand precies 3,056 m verder geeft L1 17,348 m; 3,057 m is voor haar ook ver, dus L1 is zo lang als getekend (14,992 m)', [dx_eigen0.lijn(1).lengte, dx_eigen1.lijn(1).lengte, dx_eigen1.T.lijnen[0].rij.wandBuur.rechts], ['17,348', '14,992', null]);
  const dx_voorVer = dx_var({verreWand:true, stubOp:17992, rij2:[700, 3716, 6732, 9748, 13464], wanden:[[17392, 5000, 17392, 7000]]});
  is('de buurwand moet vóór de eigen (verre) wand liggen: de wand van de rij ernaast op 17,992 m ligt achter de eigen wand op 17,392 m (3,1 m voorbij de laatste module, ver), dus geen buurwand en L1 zo lang als getekend (14,992 m), niet door zijn eigen wand heen', [dx_voorVer.lijn(1).lengte, dx_voorVer.T.lijnen[0].rij.wandBuur.rechts, dx_voorVer.T.lijnen[0].rij.wandVer.rechts], ['14,992', null, 17392]);
  const dx_a0 = dx_var({verreWand:true, stubOp:14292, rij2:[700, 3716, 6732, 9748, 12000]});
  is('een buurwand precies aan het eind van de laatste module telt (0 m): L1 14,292 m', [dx_a0.lijn(1).lengte, dx_a0.T.lijnen[0].rij.wandBuur.rechts], ['14,292', 14292]);
  const dx_aLinks = dx_var({lVorm:'links', rij2:[1448, 3716, 6732, 9748, 12764], wanden:[[1000, 1500, 1000, 2500]]});
  is('links: een buurwand ná de eerste module (de rij ernaast begint 0,748 m later, haar wand op 1 m) telt niet: L1 begint niet midden in zijn eerste module, maar zoals getekend (14,808 m)', [dx_aLinks.lijn(1).lengte, dx_aLinks.T.lijnen[0].rij.wandBuur.links], ['14,808', null]);
  const dx_dichtst = dx_var({lVorm:true, rijen:[{y:7500, xs:[700, 3716, 6732, 9748, 12764]}], wanden:[[16000, 7000, 16000, 8000]]});
  is('twee rijen ernaast die op dezelfde plek eindigen, op 14,9 en op 16 m: de dichtstbijzijnde wand telt (14,9 m)', [dx_dichtst.lijn(1).lengte, lenOp(dx_dichtst, true, 7500), lenOp(dx_dichtst, true, 2000)], ['14,9', 16000, 14900]);
  const dx_andere = dx_var({verreWand:true, rijen:[{y:10500, xs:[700, 3716, 6732, 9748, 12764]}], wanden:[[0, 9000, 14900, 9000], [14900, 9000, 14900, 12000], [14900, 12000, 0, 12000], [0, 12000, 0, 9000]]});
  is('een rij in een andere ruimte die op dezelfde plek eindigt geeft haar wand niet door: L1 zo lang als getekend (14,992 m), niet 14,9 m', [dx_andere.lijn(1).lengte, lenOp(dx_andere, true, 10500), dx_andere.T.lijnen[0].rij.wandBuur.rechts], ['14,992', 14900, null]);
  const dx_tweeLos = dx_var({losseRij:true, losseWand:-3000, rijen:[{y:-6000, xs:[2000, 5016]}], wanden:[[1000, -6500, 1000, -5500]]});
  is('twee rijen buiten de contouren: niet met elkaar vergeleken (misschien andere ruimtes), de rij met de verre wand neemt de wand van de andere niet (6,084 m zoals getekend, niet 6,544 m)', [lenOp(dx_tweeLos, true, -3000), lenOp(dx_tweeLos, true, -6000), rijOp(dx_tweeLos, true, -3000).rij.wandBuur.links], [6084, 6544, null]);
  const dx_richting = dx_var({rijen:[{x:3000, ys:[-1700, -4716]}, {y:-15000, xs:[3188, 4716]}], wanden:[[2000, -1000, 14000, -1000], [14000, -1000, 14000, -20000], [14000, -20000, 2000, -20000], [2000, -20000, 2000, -1000], [7000, -16000, 7000, -14000]]});
  is('een staande rij neemt geen wand van een liggende rij, ook al vallen hun maten samen: zo lang als getekend (5,944 m), niet de 6 m van die wand', [lenOp(dx_richting, false, 3000), rijOp(dx_richting, false, 3000).rij.wandBuur.rechts], [5944, null]);
  const dx_schuinL = dx_var({verreWand:true, schuin:{links:200}});
  is('links een schuine wand, rechts een verre wand zonder rij ernaast: aan geen kant een wand, dus de getekende opbouw met 0,5 m aan beide kanten (15,252 m; de 8,608 m van rechts wordt niet gespiegeld), en de melding zegt het; de tweede rij zou links de 2,712 m van rechts krijgen, maar de schuine wand staat 0,75 m vóór haar eerste module: ze houdt daar op (12,55 m, niet 14,512 m door de wand heen), en het verslag zegt het',
    [dx_schuinL.lijn(1).lengte, dx_schuinL.T.lijnen[0].rij.spiegel, dx_schuinL.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('links geen wand gevonden: daar is 0,83 m genomen, wat de getekende opbouw met 0,5 m aan beide kanten nodig heeft'), dx_schuinL.lijn(2).lengte, dx_schuinL.v.find(v => v.tekst.startsWith('Lijn 2')).tekst.includes('(eerste module 0,75 m van de rand van de ruimte, laatste 2,712 m van de wand)') && dx_schuinL.v.find(v => v.tekst.startsWith('Lijn 2')).tekst.includes('links geen wand gevonden: daar is 0,75 m genomen, tot waar de ruimte ophoudt (een wand die niet loodrecht op de lijn staat)')],
    ['15,252', {links:null, rechts:null}, true, '12,55', true]);
  const dx_buurSp = dx_var({lVorm:'links', schuin:{rechts:200}});
  is('een verre wand mét buurwand is een gewone afstand: rechts (schuin, geen wand) krijgt de 0,7 m van links gespiegeld (14,992 m); de rij ernaast houdt op bij de schuine wand, die bij haar 0,658 m voorbij de laatste module staat (14,95 m, niet door de wand)', [dx_buurSp.lijn(1).lengte, dx_buurSp.lijn(2).lengte, dx_buurSp.T.lijnen[0].rij.spiegel.rechts], ['14,992', '14,95', 700]);
  const dx_boven = dx_var({halB:{y1:16000}});
  is('een staande rij met de verre wand boven: zo lang als getekend (10,056 m) en de melding zegt "boven" en "onder", niet "links" en "rechts"', [dx_boven.lijn(3).lengte, dx_boven.v.find(v => v.tekst.startsWith('Lijn 3')).tekst.includes('Let op: boven ligt de wand in de as van de lijn 8,7 m vóór de eerste module (meer dan 3,056 m) en geen lijn ernaast begint op dezelfde plek (binnen 0,764 m) bij een wand: de lijn begint zoals getekend, 2,756 m vóór de eerste module (de afstand van onder); loopt hij toch tot die wand, vul dan 16 m in'), dx_boven.v.find(v => v.tekst.startsWith('Lijn 3')).tekst.includes('links')], ['10,056', true, false]);
  const dx_lg0 = dx_var({halA:{x0:-2356}}), dx_lg1 = dx_var({halA:{x0:-2357}});
  is('de grens links: de wand precies 3,056 m vóór de eerste module is gewoon de wand, één mm verder is hij ver (met de melding)', [dx_lg0.T.lijnen[0].rij.wandVer.links, dx_lg0.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('ligt de wand'), dx_lg1.T.lijnen[0].rij.wandVer.links, dx_lg1.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('links ligt de wand in de as van de lijn 3,057 m vóór de eerste module')], [null, false, -2357, true]);
  const dx_eigenL = dx_var({verreLinks:true, stubOp:-3000});
  is('links: de rij ernaast moet ook links bij haar wand beginnen; haar losse wand 3,7 m vóór haar eerste module is voor haar ver, dus L1 neemt hem niet (zo lang als getekend, 14,808 m, niet 17,9 m)', [dx_eigenL.lijn(1).lengte, dx_eigenL.T.lijnen[0].rij.wandBuur.links], ['14,808', null]);
  const dx_dichtst2 = dx_var({lVorm:true, rijen:[{y:7500, xs:[700, 3716, 6732, 9748, 12764]}], wanden:[[14600, 7000, 14600, 8000]]});
  is('de dichtstbijzijnde buurwand wint ook als hij van de later gevonden rij is (14,6 m tegen 14,9 m)', [dx_dichtst2.lijn(1).lengte, dx_dichtst2.T.lijnen[0].rij.wandBuur.rechts], ['14,6', 14600]);
  const dx_losR = dx_var({losseRij:true, wanden:[[12000, -3500, 12000, -2500]]});
  is('rechts een verre wand bij een rij buiten de contouren: zo lang als getekend (6,544 m, niet 11 m) en de melding zegt ook rechts dat hij niet vergeleken is', [dx_losR.lijn(4).lengte, dx_losR.v.find(v => v.tekst.startsWith('Lijn 4')).tekst.includes('rechts ligt de wand in de as van de lijn 5,456 m voorbij de laatste module (meer dan 3,056 m) en de lijn ligt niet in een gesloten ruimte, dus is hij niet met de lijnen ernaast vergeleken: de lijn eindigt zoals getekend, 1 m voorbij de laatste module (de afstand van links); loopt hij toch tot die wand, vul dan 11 m in')], ['6,544', true]);
  const dx_staand = dx_var({rijen:[{x:-5000, ys:[-1000, -4016]}, {x:-9000, ys:[-1000, -4016]}], wanden:[[-5500, 0, -4500, 0], [-9500, -6000, -8500, -6000]]});
  is('staande rijen zonder wand boven of onder: de melding zegt "boven" en "onder", niet "links" en "rechts"; de gespiegelde 0,456 m is te weinig voor de getekende opbouw met 0,25 m aan beide kanten, dus boven 0,584 m (5,584 m, niet 5,456 m)', [dx_staand.v.some(v => v.tekst.includes('boven geen wand gevonden: daar is 0,584 m genomen, wat de getekende opbouw met 0,25 m aan beide kanten nodig heeft')), dx_staand.v.some(v => v.tekst.includes('onder geen wand gevonden: daar is de afstand van boven genomen (1 m)')), lenOp(dx_staand, false, -9000), lenOp(dx_staand, false, -5000)], [true, true, 5584, 6544]);
  /* de gebruiker, 16-12-2026 (de mezzanine): drie korte staande rijen onderin een hal van
     68 m hoog liepen tot de wand bovenin, en het overzicht rekte hun drie modules uit over
     die 72 m: "je weet de lengtes van de armaturen en van de blindplaten, je mag zo nooit
     zo uitrekken" */
  const dx_mezz = dx_var({halB:{x1:32000, y1:68000}, rijen:[{x:24000, ys:[7300, 4284]}, {x:28000, ys:[7300, 4284]}]});
  const mezzX = [20000, 24000, 28000];
  is('drie korte staande rijen onderin een hal van 68 m hoog, geen rij die boven bij een wand begint: elk zo lang als getekend (10,056 m: onder 2,756 m tot de wand, boven gespiegeld), niet 68 m; de opbouw van de tekening (3 BU), geen buurwand, de verre wand boven bewaard voor de melding',
    [mezzX.map(x => lenOp(dx_mezz, false, x)), mezzX.map(x => rijOp(dx_mezz, false, x).rij.wandBuur.links), mezzX.map(x => rijOp(dx_mezz, false, x).rij.wandVer.links), dx_mezz.P.lijnen.filter(l => l.lengte === '10,056').map(l => m.lijnOpbouw(l).buTotaal), dx_mezz.v.filter(v => v.tekst.includes('boven ligt de wand in de as van de lijn 60,7 m vóór de eerste module') && v.tekst.includes('vul dan 68 m in')).length],
    [[10056, 10056, 10056], [null, null, null], [-68000, -68000, -68000], [3, 3, 3], 3]);
  /* het overzicht van een DXF: de opbouw op ware grootte waar de lijnpagina haar zet,
     de blauwe lijn is de lijn zelf (niet de ruimte van wand tot wand), het nummer bij haar begin */
  const ovz = (X, nr) => {
    const prim = m.overzichtPrimitieven(X.P.werktekening, X.P.lijnen, X.P.ruimtes), lijn = X.lijn(nr), ob = m.lijnOpbouw(lijn);
    const it = prim.items.find(i => i.soort === 'lijn' && i.lijnId === lijn.id);
    const ux = (it.x2 - it.x1) / Math.hypot(it.x2 - it.x1, it.y2 - it.y1), uy = (it.y2 - it.y1) / Math.hypot(it.x2 - it.x1, it.y2 - it.y1);
    const opLijn = i => Math.abs((i.x - it.x1) * uy - (i.y - it.y1) * ux) < 1 && (i.x - it.x1) * ux + (i.y - it.y1) * uy > -1 && (i.x - it.x2) * ux + (i.y - it.y2) * uy < 1;
    const mods = prim.items.filter(i => i.soort === 'plaat' && i.module && opLijn(i)).map(i => (i.x - it.x1) * ux + (i.y - it.y1) * uy);
    const nr0 = prim.items.filter(i => i.soort === 'nummer').map(i => Math.hypot(i.x - it.x1, i.y - it.y1)).sort((a, b) => a - b)[0];
    return {lang:Math.round(Math.hypot(it.x2 - it.x1, it.y2 - it.y1)), midden:[Math.round((it.x1 + it.x2) / 2), Math.round((it.y1 + it.y2) / 2)], ob:ob.lengteMm, modules:mods.map(Math.round), nummer:Math.round(nr0)};
  };
  const ovzMezz = ovz(dx_mezz, 3), ovzBasis = ovz(dx_basis, 1);
  is('het overzicht van een DXF op ware grootte: L3 onderin de hoge hal is een blauwe lijn van 5,084 m (3 BU met de koppen), midden op de getekende modules (y 5028), de modules 3056 mm uit elkaar (niet uitgerekt over 68 m of 10 m), het nummer 10 mm voor het begin; L1 in Hal A 14,252 m midden tussen de wanden (x 7450), waar de lijnpagina hem zet (niet midden op de getekende modules, 7496)',
    [ovzMezz.lang, ovzMezz.ob, ovzMezz.midden, ovzMezz.modules, ovzMezz.nummer, ovzBasis.lang, ovzBasis.midden[0], ovzBasis.modules.length],
    [5084, 5084, [20000, 5028], [1014, 4070], 10, 14252, 7450, 5]);
  /* het nummer langs de as tot de wand (DIALux zet het daar), ook bij het knippen van een rij met twee nummers */
  const dx_as = dx_var({rijen:[{y:4500, xs:[700, 3716]}], nummers:[{x:13000, y:3900, t:'L5'}]});
  is('een nummer bij de wand, 8,4 m voorbij een korte rij en 1,5 m naast de lange rij L1: het hoort bij de korte rij (L5, zo lang als getekend), L1 wordt er niet door in tweeën geknipt (4 lijnen, L1 14,9 m)',
    [dx_as.T.aantallen.lijnen, (rijOp(dx_as, true, 4500).labels[0] || {}).tekst, lenOp(dx_as, true, 4500), dx_as.lijn(1).lengte, rijOp(dx_as, true, 6000).labels.map(x => x.tekst)], [4, 'L5', 5944, '14,9', ['L1']]);
  /* een kant zonder wand mag de lijn niet krap maken: de gespiegelde 0,456 m is te weinig */
  const staandL = dx_staand.P.lijnen.find(l => l.lengte === '5,584');
  is('een kant zonder wand maakt de lijn niet krap: met de gespiegelde 0,456 m bleef 0,186 m speling over (minder dan 0,25 m), nu 0,25 m en de 3 BU van de tekening, zonder "bewust toegestaan"',
    [!!staandL, staandL && m.lijnOpbouw(staandL).speling, staandL && m.lijnOpbouw(staandL).buTotaal, staandL && staandL.margeNegeren], [true, 250, 3, false]);
  /* de review van a35fb17 (16-12-2026): wat daar alleen naar één kant of in één geval bewezen was */
  /* het nummer langs de as naar links: de korte rij rechts, haar nummer bij de linkerwand */
  const dx_asL = dx_var({rijen:[{y:4500, xs:[10200, 13216]}], nummers:[{x:1900, y:3900, t:'L5'}]});
  is('een nummer bij de wand links, 8,3 m vóór een korte rij rechts en 2,1 m naast L1: het hoort bij de korte rij (L5), L1 wordt er niet door geknipt (4 lijnen, L1 14,9 m)',
    [dx_asL.T.aantallen.lijnen, (rijOp(dx_asL, true, 4500).labels[0] || {}).tekst, dx_asL.lijn(1).lengte, rijOp(dx_asL, true, 6000).labels.map(x => x.tekst)], [4, 'L5', '14,9', ['L1']]);
  /* twee rijen in elkaars verlengde in twee ruimtes: de as van een rij loopt tot de
     dichtstbijzijnde wand, niet tot de wand van de ruimte ernaast */
  const dx_tweeR = dx_var({rijen:[{y:6000, xs:[17000, 20016]}], nummers:[{x:23000, y:5400, t:'L4'}]});
  is('een rij in Hal B in het verlengde van L1, met haar nummer L4 bij haar eigen wand: L1 blijft heel (14,9 m) en de rij in Hal B is L4 (8 m), geen extra lijnen',
    [dx_tweeR.T.aantallen.lijnen, dx_tweeR.lijn(1).lengte, dx_tweeR.lijn(4).lengte, rijOp(dx_tweeR, true, 6000).labels.map(x => x.tekst)], [4, '14,9', '8', ['L1']]);
  /* het minimum telt een UO-module (2039 mm) als 2 BU */
  const dx_uoVrij = dx_var({uo:true, verreLinks:true, verreWand:true, stubOp:21000});
  is('een rij UO-modules zonder wand dichtbij: het minimum telt elke UO-module als 2 BU (9 BU, 15,252 m), niet als 1 (7 BU, 11,701 m)', [lenOp(dx_uoVrij, true, 2000), m.lijnOpbouw(dx_uoVrij.lijn(2)).buTotaal], [15252, 9]);
  /* beide kanten ver: ook de maat van wand tot wand */
  const dx_beideVer = dx_var({verreLinks:true, verreWand:true});
  is('beide wanden ver zonder rij ernaast: de tweede melding noemt ook de maat van wand tot wand (30,9 m)', [dx_beideVer.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('loopt hij toch tot die wand, vul dan 23,03 m in en kijk de opbouw na (tot beide verre wanden 30,9 m)')], [true]);
  /* de zin over de lengte: een kant zonder wand noemt de afstand tot het eind van de lijn en waar de wand staat */
  is('de lengte in het verslag: "lang", de eerste module vanaf het begin van de lijn met de wand 8,092 m verder, de laatste vanaf de wand (niet "zonder wand ervoor")',
    [dx_verL.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('L1: 14,808 m lang (eerste module 0,608 m van het begin van de lijn (de wand staat 8,092 m verder), laatste 0,608 m van de wand);'), dx_verL.v.some(v => v.tekst.includes('zonder wand ervoor'))], [true, false]);
  is('een rij buiten de ruimtes met rechts geen wand: "geen wand" in de zin over de lengte', [dx_los.v.find(v => v.tekst.startsWith('Lijn 4')).tekst.includes('6,544 m lang (eerste module 1 m van de wand, laatste 1 m van het eind van de lijn (geen wand));')], [true]);
  is('zonder enige wand loodrecht op de lijn: de melding met de getekende opbouw en 0,5 m aan beide kanten', [dx_beideVer.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('geen wand loodrecht op de lijn gevonden'), dx_losver.v.some(v => v.tekst.includes('geen wand loodrecht op de lijn gevonden: de lengte is de getekende opbouw (modules, blindplaten en koppen) plus 0,5 m aan beide kanten; vul de echte maat in'))], [false, false]);
  /* de melding bij een verre wand waar de kanten verschillen: welke afstand, waarom en tot waar */
  is('de melding bij de mezzanine woord voor woord: boven de verre wand, de lijn begint 2,756 m vóór de eerste module (de afstand van onder), tot die wand 68 m',
    [dx_mezz.v.find(v => v.tekst.startsWith('Lijn 3')).tekst.includes('Let op: boven ligt de wand in de as van de lijn 60,7 m vóór de eerste module (meer dan 3,056 m) en geen lijn ernaast begint op dezelfde plek (binnen 0,764 m) bij een wand: de lijn begint zoals getekend, 2,756 m vóór de eerste module (de afstand van onder); loopt hij toch tot die wand, vul dan 68 m in en kijk de opbouw na')], [true]);
  /* de rand van de ruimte: het minimum en de spiegel gaan niet door een schuine wand */
  const dx_schuinR = dx_var({halA:{x1:14000}, schuin:{rechts:400}, l1:[100, 3116, 6132, 9148, 12164]});
  is('rechts een schuine wand op 14,3 m in de as van L1: het minimum (14,752 m) duwt de lijn er niet doorheen, ze houdt op aan de rand van de ruimte (14,3 m) en het verslag zegt het',
    [dx_schuinR.lijn(1).lengte, dx_schuinR.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('laatste 0,608 m van de rand van de ruimte)'), dx_schuinR.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('rechts geen wand gevonden: daar is 0,608 m genomen, tot waar de ruimte ophoudt'), dx_schuinR.T.lijnen[0].kanten], ['14,3', true, true, {begin:null, eind:null}]);
  is('een kant met een schuine wand vlak voorbij het eind (0,058 m): die wand telt als de wand verderop, niet "geen wand"; het begin ligt bij de wand van de rij ernaast, 8 m vóór de eigen wand in de as: daar staat geen wand (geen muur op de lijnpagina)', [dx_buurSp.T.lijnen[0].kanten, dx_buurSp.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('laatste 0,7 m van het eind van de lijn (de wand staat 0,058 m verder))'), m.muurKop(m.lijnOpbouw(dx_buurSp.lijn(1)), 'eind')], [{begin:{verder:8000}, eind:{verder:58}}, true, 'wand +0,058 m']);
  /* de lijnpagina: aan een kant zonder wand geen muur, en de maten vanaf een echte wand */
  const obMezz = m.lijnOpbouw(dx_mezz.lijn(3));
  is('de lijnpagina van een korte rij onder de mezzanine (boven geen wand, de wand 57,944 m verder): boven "wand +57,944 m" en geen muur, onder de muur; de maten vanaf de muur onder (het begin van het profiel 7,57 m), niet vanaf een muur die er niet is (2,486 m)',
    [obMezz.kanten, m.muurKop(obMezz, 'begin'), m.muurKop(obMezz, 'eind'), obMezz.maat, m.maatVanMuur(obMezz, obMezz.begin), m.maatUitleg(obMezz)],
    [{begin:{verder:57944}, eind:null}, 'wand +57,944 m', 'muur', {van:'eind', af:0}, 7570, 'vanaf de muur aan het eind, want aan de kant van de invoer staat geen wand dichtbij (de lijn is daar zo lang als getekend)']);
  const dx_wandBij = dx_var({halA:{x0:-2700}}), obWandBij = m.lijnOpbouw(dx_wandBij.lijn(1));
  is('links de wand 3,4 m vóór de eerste module (net te ver om de lijn erheen te laten lopen, 2,792 m voorbij haar begin): de maten vanaf die wand (het profiel begint 3,07 m ervan, 0,278 m na het begin van de lijn), met de uitleg',
    [obWandBij.maat, m.maatVanMuur(obWandBij, obWandBij.begin), m.muurKop(obWandBij, 'begin'), m.maatUitleg(obWandBij)],
    [{van:'begin', af:2792}, 3070, 'wand +2,792 m', 'vanaf de wand aan de kant van de invoer (de lijn loopt niet tot die wand: ze is daar zo lang als getekend)']);
  const obGeen = m.lijnOpbouw(Object.assign(m.leegLijn(), {lengte:'6', werktekening:{lengteMm:6000, gespiegeld:false, kanten:{begin:{verder:null}, eind:{verder:null}}}}));
  is('aan geen kant een wand: de maten vanaf het begin van de lijn zelf (het begin van het profiel is 0), met de uitleg', [obGeen.maat, m.maatVanMuur(obGeen, obGeen.begin), m.maatVanMuur(obGeen, obGeen.begin + 500), m.muurKop(obGeen, 'begin'), m.maatUitleg(obGeen)], [{van:'lijn', af:0}, 0, 500, 'geen wand', 'vanaf het begin van de lijn, want in de as van de lijn staat geen wand: zet haar uit zoals op de werktekening']);
  /* gespiegeld: de kanten gaan mee; een ingevulde lengte is weer muur tot muur */
  const mezzSp = JSON.parse(JSON.stringify(dx_mezz.lijn(3))); m.spiegelLijn(mezzSp);
  const mezzLang = Object.assign(JSON.parse(JSON.stringify(dx_mezz.lijn(3))), {lengte:'68'});
  is('gespiegeld staat de wand aan het eind (de muur aan de kant van de invoer); met de lengte uit de tip (68 m) is de lijn muur tot muur', [m.lijnOpbouw(mezzSp).kanten, m.lijnOpbouw(mezzSp).maat, m.lijnOpbouw(mezzLang).kanten, m.muurKop(m.lijnOpbouw(mezzLang), 'begin')], [{begin:null, eind:{verder:57944}}, {van:'begin', af:0}, {begin:null, eind:null}, 'muur']);
  /* het overzicht legt het profiel waar de lijnpagina het zet, ook gespiegeld en met een ingevulde lengte */
  const ovzPlek = (X, lijn) => {
    const P = Object.assign({}, X.P, {lijnen:X.P.lijnen.map(l => l.id === lijn.id ? lijn : l)});
    const prim = m.overzichtPrimitieven(P.werktekening, P.lijnen, P.ruimtes);
    const it = prim.items.find(i => i.soort === 'lijn' && i.lijnId === lijn.id);
    const wl = P.werktekening.lijnen.find(w => w.labels.some(lb => lb.lijnId === lijn.id));
    const t = (x, y) => Math.round((x - wl.x1) * (wl.x2 - wl.x1) / wl.len + (y - wl.y1) * (wl.y2 - wl.y1) / wl.len);
    const opLijn = i => Math.abs((i.x - it.x1) * (it.y2 - it.y1) - (i.y - it.y1) * (it.x2 - it.x1)) / Math.hypot(it.x2 - it.x1, it.y2 - it.y1) < 1;
    const s0 = t(it.x1, it.y1), s1 = t(it.x2, it.y2);
    const platen = prim.items.filter(i => i.soort === 'plaat' && opLijn(i)).map(i => t(i.x, i.y));
    const opAs = i => Math.abs((i.x - wl.x1) * (wl.y2 - wl.y1) - (i.y - wl.y1) * (wl.x2 - wl.x1)) / wl.len < 1;
    const nr = prim.items.filter(i => i.soort === 'nummer' && opAs(i)).map(i => t(i.x, i.y));
    return {s0, s1, len:wl.len, platenBinnen:platen.every(v => v > s0 && v < s1), eerstePlaat:platen.length ? Math.min(...platen) : null, nummer:nr};
  };
  const pBasis = ovzPlek(dx_basis, dx_basis.lijn(1)), obBasis = m.lijnOpbouw(dx_basis.lijn(1));
  is('het overzicht en de lijnpagina zetten L1 op dezelfde plek: het profiel begint ob.begin (0,324 m) vanaf de muur, de platen erbinnen', [pBasis.s0, obBasis.begin, pBasis.s1 - pBasis.s0, pBasis.platenBinnen], [324, 324, obBasis.lengteMm, true]);
  const pSp = ovzPlek(dx_mezz, mezzSp);
  is('een gespiegelde DXF-lijn in het overzicht: de blauwe lijn even lang als de opbouw, de platen erbinnen (niet 5 m ernaast), het nummer 10 mm voorbij het eind', [pSp.s1 - pSp.s0, pSp.platenBinnen, pSp.nummer], [5084, true, [pSp.s1 + 10]]);
  const pLang = ovzPlek(dx_mezz, mezzLang), obLang = m.lijnOpbouw(mezzLang);
  is('de lengte uit de tip (68 m) bij een rij met boven geen wand: de lijn ligt tegen de muur onder en groeit naar boven; het profiel begint ob.begin vanaf de wand boven (57,944 m boven het begin van de getekende lijn), niet door de muur onder',
    [pLang.s0 - (pLang.len - 68000), obLang.begin, pLang.s1 <= pLang.len], [obLang.begin, obLang.begin, true]);
  const verL1 = Object.assign(JSON.parse(JSON.stringify(dx_ver.lijn(1))), {lengte:'22,9'});
  const pVer = ovzPlek(dx_ver, verL1), obVer = m.lijnOpbouw(verL1);
  is('de lengte uit de tip (22,9 m) bij L1 met rechts de verre wand: de lijn ligt tegen de muur links, het profiel begint ob.begin vanaf die muur en blijft vóór de verre wand', [pVer.s0, pVer.s1 <= 22900, obVer.buTotaal > m.lijnOpbouw(dx_ver.lijn(1)).buTotaal], [obVer.begin, true, true]);
  is('de maat tot beide verre wanden staat één keer, bij de tweede melding', [dx_Tvorm.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.split('tot beide verre wanden').length - 1, dx_lv.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('tot beide')], [1, false]);
  is('op de gewone proeftekening ligt geen wand ver voorbij een rij (L1 0,7 en 0,608 m): wand tot wand, zonder melding', [dx_basis.T.lijnen.map(l => [l.rij.wandVer.links, l.rij.wandVer.rechts, l.rij.wandBuur.links, l.rij.wandBuur.rechts]), dx_basis.v.some(v => v.tekst.includes('ligt de wand in de as'))], [[[null, null, null, null], [null, null, null, null], [null, null, null, null]], false]);
  is('een rij buiten de contouren met alleen links een wand: rechts de afstand van links (1 m), 6,544 m, in een eigen ruimte zonder naam, met de melding', [dx_los.T.aantallen.lijnen, dx_los.lijn(4).lengte, dx_los.lijn(4).werktekening.lengteMm, dx_los.T.lijnen[3].rij.wand, dx_los.P.ruimtes.length, dx_los.v.find(v => v.tekst.startsWith('Lijn 4')).tekst.includes('rechts geen wand gevonden: daar is de afstand van links genomen'), dx_los.v.some(v => v.tekst.includes('niet in een gesloten contour'))], [4, '6,544', 6544, {links:1000, rechts:null}, 3, true, true]);
  /* review 16-12-2026 (tweede ronde): één plek voor de lijnpagina en het overzicht
     (lijnPlek), ook met een ingevulde lengte; de maten vanaf een echte wand */
  {
    const X = dx_var({halA:{x0:-5000, x1:14900}, verreWand:true});   /* L1: links de wand 4,87 m voor het begin, rechts 7,778 m na het eind */
    const wandL = -4870, wandR = X.lijn(1).werktekening.lengteMm + 7778;
    /* de maat van het begin van het profiel op de lijnpagina en uit het overzicht, gemeten
       vanaf dezelfde wand: ze moeten gelijk zijn */
    const meet = len => {
      const lijn = Object.assign(JSON.parse(JSON.stringify(X.lijn(1))), {lengte:len}), ob = m.lijnOpbouw(lijn), pl = ovzPlek(X, lijn);
      const pagina = m.maatVanMuur(ob, ob.begin), ovz = ob.maat.van === 'eind' ? wandR - pl.s0 : ob.maat.van === 'begin' ? pl.s0 - wandL : null;
      return [m.muurKop(ob, 'begin'), m.muurKop(ob, 'eind'), ob.maat.van, pagina, ovz, pl.s0 >= wandL - 1 && pl.s1 <= wandR + 1,
        m.lijnMeldingen(lijn, ob, [lijn], []).filter(x => x.tekst.includes('door de wand')).map(x => x.tekst)];
    };
    is('beide kanten een verre wand, zo lang als getekend (15,252 m): aan beide kanten "wand +", de maten vanaf de wand bij de invoer, op de lijnpagina en in het overzicht dezelfde',
      meet('15,252'), ['wand +4,87 m', 'wand +7,778 m', 'begin', 5370, 5370, true, []]);
    is('de lengte uit de tip links (20,122 m): links nu een muur, rechts nog de verre wand; pagina en overzicht gelijk (was: muur | muur en 2,4 m verschil)',
      meet('20,122'), ['muur', 'wand +7,778 m', 'begin', 1407, 1407, true, []]);
    is('de lengte uit de tip rechts (23,03 m): rechts een muur, links nog "wand +4,87 m"; gemeten vanaf de muur aan het eind (21,697 m), niet vanaf een muur bij de invoer die er niet is (1,333 m)',
      meet('23,03'), ['wand +4,87 m', 'muur', 'eind', 21697, 21697, true, []]);
    is('tot beide verre wanden (27,9 m): muur tot muur, het profiel niet door de linkerwand (was 0,742 m erdoor)',
      meet('27,9'), ['muur', 'muur', 'begin', 712, 712, true, []]);
    is('een lengte ertussen (18 m): in het midden, binnen de wanden, aan beide kanten "wand +"',
      meet('18'), ['wand +3,496 m', 'wand +6,404 m', 'begin', 3842, 3842, true, []]);
    is('te lang voor de ruimte (29 m): de lijn ligt tegen de linkerwand en de melding zegt dat ze 1,1 m door de wand aan het eind loopt',
      meet('29').slice(0, 4).concat([meet('29')[6]]), ['muur', 'muur', 'begin', 1262, ['Op de werktekening loopt deze lijn van 29 m 1,1 m door de wand aan het eind: zo lang past ze daar niet. Controleer de lengte.']]);
    /* de grens van 1 mm: 1 mm langer is nog de getekende lengte / de wand, 2 mm is het niet meer */
    const plekMet = len => { const l = Object.assign(JSON.parse(JSON.stringify(X.lijn(1))), {lengte:len}); const p = m.lijnPlek(l); return [p.a, p.kanten.begin, p.kanten.eind, p.door.eind]; };
    is('de grens van 1 mm: 15,253 m is nog zo lang als getekend; 23,031 m ligt nog tegen de wand rechts, 23,032 m weer in het midden; 27,901 m is nog tot beide wanden, 27,902 m loopt 2 mm door de wand aan het eind',
      [plekMet('15,253'), plekMet('23,031'), plekMet('23,032'), plekMet('27,901'), plekMet('27,902')],
      [[0, {verder:4870}, {verder:7777}, 0], [0, {verder:4870}, null, 0], [-3890, {verder:980}, {verder:3888}, 0], [-4870, null, null, 0], [-4870, null, null, 2]]);
    /* een ingevulde lengte bij één vrije kant: de lijn ligt tegen de wand, de vrije kant
       blijft vrij (L9 met 31,5 m: was een muur aan de kant van de invoer, 2,147 m fout) */
    const wb = Object.assign(JSON.parse(JSON.stringify(dx_wandBij.lijn(1))), {lengte:'15'}), obWb = m.lijnOpbouw(wb), pWb = ovzPlek(dx_wandBij, wb);
    is('links de wand 2,792 m voor het begin, de lengte ingevuld (15 m in plaats van 14,808): de lijn ligt tegen de muur rechts en groeit naar links; links blijft "wand +2,6 m", de maten vanaf die wand, gelijk aan het overzicht',
      [m.muurKop(obWb, 'begin'), m.muurKop(obWb, 'eind'), obWb.maat, m.maatVanMuur(obWb, obWb.begin), pWb.s0 + 2792],
      ['wand +2,6 m', 'muur', {van:'begin', af:2600}, 2600 + obWb.begin, 2600 + obWb.begin]);
    const mz = Object.assign(JSON.parse(JSON.stringify(dx_mezz.lijn(3))), {lengte:'13,5'}), obMz = m.lijnOpbouw(mz);
    is('een korte rij onder de mezzanine met een ingevulde lengte (13,5 m): boven blijft "wand +", geen muur waar geen wand staat (was: muur | muur)',
      [m.muurKop(obMz, 'begin'), m.muurKop(obMz, 'eind'), obMz.maat.van], ['wand +54,5 m', 'muur', 'eind']);
  }
  /* de kanten uit de meetkunde: de dichtstbijzijnde wand of rand in de as */
  const dx_binnen = dx_var({halA:{x0:-2900}, wanden:[[-2600, 5000, -2600, 7000]]});
  is('een binnenwand vóór de rand van de ruimte (op -2,6 m, de rand op -2,9 m): de wand verderop is die binnenwand, 2,692 m (niet 2,992 m), in de kanten en in het verslag',
    [dx_binnen.T.lijnen[0].kanten.begin, dx_binnen.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('(de wand staat 2,692 m verder)')], [{verder:2692}, true]);
  const dx_lWand = dx_var({lVorm:'links', halA:{x1:16000}, halB:{x0:18500, x1:26500}, l1:[3700, 6716, 9732], rij2:[3000, 6016, 9032], wanden:[[14460, 5000, 14460, 7000]]});
  is('een wand in de as die de gespiegelde afstand afsnijdt (op 14,46 m): de lijn loopt er niet doorheen (was 0,5 m erdoor) en eindigt tegen die wand, zonder "niet loodrecht" en zonder tip met haar eigen lengte',
    [dx_lWand.lijn(1).lengte, dx_lWand.T.lijnen[0].kanten.eind, dx_lWand.T.lijnen[0].rij.aanRand.rechts, dx_lWand.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('de lijn eindigt tegen die wand, 3,2 m voorbij de laatste module (verder mag ze niet)'),
     dx_lWand.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('niet loodrecht'), dx_lWand.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('vul dan 14,46 m in')],
    ['14,46', null, 'wand', true, false, false]);
  const dx_split = dx_var({tweeLabels:true});
  is('twee nummers op één rij: waar L4 eindigt en L5 begint staat geen wand (op de lijnpagina geen muur, "wand +" tot de wand verderop), en het verslag zegt niet "muur tot muur"',
    [dx_split.T.lijnen.filter(l => /L[45]/.test(l.labels.map(x => x.tekst).join())).map(l => l.kanten), dx_split.v.find(v => v.tekst.startsWith('Lijn 4')).tekst.includes('L4: 7,622 m lang (eerste module 0,7 m van de wand, laatste 2,378 m van het begin van de lijn erna)'),
     dx_split.v.find(v => v.tekst.startsWith('Lijn 5')).tekst.includes('L5: 7,378 m lang (eerste module 2,378 m van het eind van de lijn ervoor, laatste 0,456 m van de wand)')],
    [[{begin:null, eind:{verder:7378}}, {begin:{verder:7622}, eind:null}], true, true]);
  const dx_tekort = dx_var({verreLinks:true, halA:{x1:14300}, schuin:{rechts:133}});
  is('rechts een schuine wand die de lijn afsnijdt (0,108 m na de laatste module): wat de opbouw tekortkomt gaat naar links, waar geen wand dichtbij is; de lijn houdt 15,252 m en het verslag zegt waarom',
    [dx_tekort.lijn(1).lengte, Math.round(dx_tekort.T.lijnen[0].rij.begin), dx_tekort.T.lijnen[0].rij.aanRand, dx_tekort.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('de lijn begint zoals getekend, 1,552 m vóór de eerste module (wat de getekende opbouw met 0,5 m aan beide kanten nodig heeft)')],
    ['15,252', -852, {links:false, rechts:'schuin'}, true]);
  const dx_tekortL = dx_var({verreWand:true, halA:{x0:600}, schuin:{links:133}});
  is('en gespiegeld: links een schuine wand 0,2 m vóór de eerste module, rechts de verre wand: het tekort gaat naar rechts, de lijn houdt 15,252 m',
    [dx_tekortL.lijn(1).lengte, Math.round(dx_tekortL.T.lijnen[0].rij.eind), dx_tekortL.T.lijnen[0].rij.aanRand, dx_tekortL.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('de lijn eindigt zoals getekend, 1,46 m voorbij de laatste module (wat de getekende opbouw met 0,5 m aan beide kanten nodig heeft)')],
    ['15,252', 15752, {links:'schuin', rechts:false}, true]);
  const dx_tweeSchuin = dx_var({schuin:{links:400, rechts:400}, halA:{x1:14000}, l1:[100, 3116, 6132, 9148, 12164]});
  const dx_vrij = dx_var({rijen:[{y:-20000, xs:[0, 3016, 6032]}]});
  is('aan beide kanten een schuine wand: niet "geen wand loodrecht … 0,5 m aan beide kanten" maar per kant tot waar de ruimte ophoudt; een rij buiten alles zonder enige wand krijgt die melding wel',
    [dx_tweeSchuin.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('geen wand loodrecht'), dx_tweeSchuin.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.split('tot waar de ruimte ophoudt').length - 1,
     dx_vrij.v.some(v => v.tekst.includes('zonder nummer: 9,14 m lang; getekend 3 modules om en om (5 BU, 1488 mm tussen de modules). Let op: geen wand loodrecht op de lijn gevonden: de lengte is de getekende opbouw (modules, blindplaten en koppen) plus 0,5 m aan beide kanten; vul de echte maat in.'))],
    [false, 2, true]);
  /* de maten: van 'lijn' vanaf het begin van het profiel, de profieltabel vanaf de kant bij de muur, de woorden */
  is('de profieltabel: gemeten vanaf de muur aan het eind de kant van het profiel bij die muur (onder de mezzanine: het eerste profiel van 4,584 m na de invoerkop van 0,25 m, 7,57 - 0,25 - 4,584 = 2,736 m), zonder wand vanaf het begin van de lijn (0,25 m: na de kop), muur tot muur vanaf de muur bij de invoer',
    [m.profielMaat(obMezz, obMezz.profielen[0]), obMezz.profielen[0].mm, m.profielMaat(obGeen, obGeen.profielen[0]), m.profielMaat(obBasis, obBasis.profielen[0])],
    [2736, 4584, 250, 574]);
  is('de eerste regel van de lijnpagina zegt aan welke kant de lijn niet tot een wand loopt, en of daar verderop een wand staat', [m.kantenTekst(obMezz), m.kantenTekst(obGeen), m.kantenTekst(obBasis), m.kantenTekst(m.lijnOpbouw(dx_ver.lijn(1)))],
    ['aan de kant van de invoer niet tot de wand', 'aan beide kanten geen wand', '', 'aan het eind niet tot de wand']);
  /* de tekening op de lijnpagina (scherm): een muur alleen waar een wand staat, de maatcijfers vanaf die wand */
  const muren = ob => (m.lijnSvg(ob, false).match(/<rect class="muur"/g) || []).length;
  const cijfers = ob => [...m.lijnSvg(ob, false).matchAll(/class="maatcijfer"[^>]*>([^<]*)</g)].map(x => x[1]);
  is('de tekening van de lijn: twee muren bij muur tot muur, één onder de mezzanine, geen zonder wand; de koppen erboven; de maatcijfers vanaf de wand (3,07 bij de wand 2,792 m voor het begin, 7,57 vanaf de muur aan het eind, 0 zonder wand)',
    [muren(obBasis), muren(obMezz), muren(obGeen), m.lijnSvg(obMezz, false).includes('>wand +57,944 m</text>'), cijfers(obWandBij)[0], cijfers(obMezz)[0], cijfers(obGeen)[0]],
    [2, 1, 0, true, '3,07', '7,57', '0']);
  is('de lijnpagina in het boek: de muur, de maatcijfers, de profieltabel en de uitleg komen uit dezelfde hulpfuncties',
    [llBron.includes("if(kb === 'muur') rect(xMuur0 - 3"), llBron.includes('mTekst(maatVanMuur(ob, mp.mm)), {color:C.grey'), llBron.includes('mTekst(profielMaat(ob, pr))'), llBron.includes("'. De maten onder de tekening zijn gemeten ' + maatUitleg(ob)"), llBron.includes("' (' + kantenTekst(ob) + ')'")],
    [true, true, true, true, true]);
  /* twee lijnen van het project op één getekende lijn: elk nummer bij zijn eigen stuk */
  {
    const T = m.dxfOntleden(m.dxfLezen(maakProefDxf({verreWand:true, nummers:[{x:-2500, y:6600, t:'L9'}]})));
    const P = {lijnen:[Object.assign(m.leegLijn(), {labels:[1], lengte:'14,992', patroon:'half'}), Object.assign(m.leegLijn(), {labels:[9], lengte:'20', patroon:'half'})], ruimtes:[], actief:null, werktekening:null};
    m.werktekeningToepassen(P, T, 'x.dxf', {stil:true});
    P.lijnen[1].werktekening.gespiegeld = true;
    const prim = m.overzichtPrimitieven(P.werktekening, P.lijnen, P.ruimtes);
    const stuk = id => prim.items.find(i => i.soort === 'lijn' && i.lijnId === id), nr = t => prim.items.find(i => i.soort === 'nummer' && i.tekst === t);
    const s9 = stuk(P.lijnen[1].id), s1 = stuk(P.lijnen[0].id);
    is('twee lijnen van het project op één getekende lijn (L1 14,992 m, L9 20 m gespiegeld): het nummer van L9 staat 10 mm voorbij het eind van haar eigen stuk, niet bij het eind van L1',
      [Math.round(nr('2').x - Math.max(s9.x1, s9.x2)), Math.round(Math.min(s1.x1, s1.x2) - nr('1').x)], [10, 10]);
  }
  /* review 16-12-2026 (derde ronde) */
  {
    /* door de wand aan de kant van de invoer (de kant van L6-L9), en gespiegeld aan het eind */
    const w18 = Object.assign(JSON.parse(JSON.stringify(dx_wandBij.lijn(1))), {lengte:'18'});
    const w18s = JSON.parse(JSON.stringify(w18)); m.spiegelLijn(w18s);
    const doorTekst = l => m.lijnMeldingen(l, m.lijnOpbouw(l), [l], []).filter(x => x.tekst.includes('door de wand')).map(x => x.tekst);
    is('links de wand 2,792 m voor het begin, rechts een muur, 18 m ingevuld (de ruimte is 17,6 m): de lijn ligt tegen de muur rechts en loopt 0,4 m door de wand aan de kant van de invoer; gespiegeld is dat de wand aan het eind',
      [m.lijnPlek(w18).door, doorTekst(w18), doorTekst(w18s)],
      [{begin:400, eind:0}, ['Op de werktekening loopt deze lijn van 18 m 0,4 m door de wand aan de kant van de invoer: zo lang past ze daar niet. Controleer de lengte.'], ['Op de werktekening loopt deze lijn van 18 m 0,4 m door de wand aan het eind: zo lang past ze daar niet. Controleer de lengte.']]);
    /* twee vrije kanten met de wand rechts het dichtst bij: in het midden past niet, dus tegen de wand rechts */
    const p26 = m.lijnPlek(Object.assign(m.leegLijn(), {lengte:'26', werktekening:{lengteMm:15252, gespiegeld:false, kanten:{begin:{verder:7778}, eind:{verder:4870}}}}));
    is('twee vrije kanten, de wand rechts 4,87 m en links 7,778 m verder, 26 m ingevuld: in het midden zou ze door de wand rechts lopen, dus ligt ze ertegen (links nog 1,9 m tot de wand), niet erdoor',
      [p26.a, p26.kanten, p26.door], [-5878, {begin:{verder:1900}, eind:null}, {begin:0, eind:0}]);
    /* de grens van 1 mm naar de korte kant */
    const X = dx_var({halA:{x0:-5000, x1:14900}, verreWand:true});
    const plekK = len => { const p = m.lijnPlek(Object.assign(JSON.parse(JSON.stringify(X.lijn(1))), {lengte:len})); return [p.a, p.kanten.begin, p.kanten.eind]; };
    is('de grens van 1 mm naar de korte kant: 23,029 m ligt nog tegen de wand rechts (een muur), 23,028 m in het midden met aan beide kanten "wand +"',
      [plekK('23,029'), plekK('23,028')], [[0, {verder:4870}, null], [-3888, {verder:982}, {verder:3890}]]);
  }
  /* het tekort gaat naar de andere kant, maar ook daar niet voorbij de rand */
  const dx_tweeKap = dx_var({schuin:{links:800, rechts:400}, halA:{x1:14000}});
  is('links en rechts een schuine wand die de opbouw (15,252 m) niet laat passen: wat rechts tekortkomt gaat naar links, maar niet voorbij de rand daar; de lijn is 14,9 m van rand tot rand',
    [dx_tweeKap.lijn(1).lengte, Math.round(dx_tweeKap.T.lijnen[0].rij.begin), Math.round(dx_tweeKap.T.lijnen[0].rij.eind), dx_tweeKap.T.lijnen[0].rij.aanRand], ['14,9', -600, 14300, {links:'schuin', rechts:'schuin'}]);
  /* een rechte binnenwand vóór een schuine rand, achter een rij met twee nummers */
  const dx_soort = dx_var({schuin:{rechts:800}, l1:[700, 9500], wanden:[[14200, 5000, 14200, 7000]], nummers:[{x:7500, y:6400, t:'L5'}]});
  is('een rechte wand in de as vóór de schuine rand: L5 eindigt tegen die wand ("tegen die wand", niet "niet loodrecht"); L1 eindigt waar L5 begint, en de wand verderop is die binnenwand achter L5 (8,336 m), niet de rand (9,636 m)',
    [dx_soort.T.lijnen.find(l => l.labels.some(x => x.tekst === 'L5')).rij.aanRand.rechts, dx_soort.v.find(v => v.tekst.includes(', L5:')).tekst.includes('de lijn eindigt tegen die wand, 3,172 m voorbij de laatste module (verder mag ze niet)'), dx_soort.v.find(v => v.tekst.includes(', L5:')).tekst.includes('niet loodrecht'), dx_soort.T.lijnen.find(l => l.labels.some(x => x.tekst === 'L1')).kanten],
    ['wand', true, false, {begin:null, eind:{verder:8336}}]);
  is('het verslag van een lijn die tegen een rechte wand stopt: "laatste 3,2 m van de wand", niet "van de rand van de ruimte"',
    [dx_lWand.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('L1: 14,46 m lang (eerste module 3,7 m van de wand (de wand van de lijn ernaast), laatste 3,2 m van de wand);')], [true]);
  /* na een ingevulde lengte niet "zo lang als getekend" */
  {
    const wb = Object.assign(JSON.parse(JSON.stringify(dx_wandBij.lijn(1))), {lengte:'15'}), obWb2 = m.lijnOpbouw(wb);
    const mz = Object.assign(JSON.parse(JSON.stringify(dx_mezz.lijn(3))), {lengte:'13,5'}), obMz2 = m.lijnOpbouw(mz);
    is('de uitleg van de maten en de eerste regel van de lijnpagina zeggen "zo lang als getekend" / "zoals getekend" alleen als de lengte die van de tekening is',
      [m.maatUitleg(obWandBij), m.maatUitleg(obWb2), m.maatUitleg(obMezz), m.maatUitleg(obMz2), m.beschikbaarTekst(obMezz), m.beschikbaarTekst(obMz2), m.beschikbaarTekst(obBasis)],
      ['vanaf de wand aan de kant van de invoer (de lijn loopt niet tot die wand: ze is daar zo lang als getekend)', 'vanaf de wand aan de kant van de invoer (de lijn loopt niet tot die wand)',
       'vanaf de muur aan het eind, want aan de kant van de invoer staat geen wand dichtbij (de lijn is daar zo lang als getekend)', 'vanaf de muur aan het eind, want aan de kant van de invoer staat geen wand dichtbij (de lijn loopt daar niet tot een wand)',
       'in 10,056 m zoals getekend (aan de kant van de invoer niet tot de wand)', 'in 13,5 m (aan de kant van de invoer niet tot de wand)', 'tussen muren van 14,9 m']);
    is('de eerste regel van de lijnpagina in het boek komt uit beschikbaarTekst', [llBron.includes("' BU, lijn van ' + mTekst(ob.lengteMm) + ' m ' + beschikbaarTekst(ob)")], [true]);
  }
  /* twee lijnen van het project van een andere lengte op één getekende lijn, niet gespiegeld: één schijf "1/2" */
  {
    const T = m.dxfOntleden(m.dxfLezen(maakProefDxf({verreWand:true, nummers:[{x:-2500, y:6600, t:'L9'}]})));
    const P = {lijnen:[Object.assign(m.leegLijn(), {labels:[1], lengte:'14,992', patroon:'half'}), Object.assign(m.leegLijn(), {labels:[9], lengte:'15,4', patroon:'half'})], ruimtes:[], actief:null, werktekening:null};
    m.werktekeningToepassen(P, T, 'x.dxf', {stil:true});
    const nrs = m.overzichtPrimitieven(P.werktekening, P.lijnen, P.ruimtes).items.filter(i => i.soort === 'nummer' && Math.abs(i.y - 6000) < 1).map(i => i.tekst);
    is('twee lijnen van het project op één getekende lijn, allebei met de invoer links (14,992 en 15,4 m): hun nummers zouden elkaar bedekken, dus één schijf "1/2"', nrs, ['1/2']);
  }
  /* een lijn ×2 uit de lijst op twee getekende lijnen met een vrije kant aan een andere kant: gesplitst */
  {
    const X = dx_var({tweeLabels:true});
    const P = X.P, l4 = P.lijnen.find(l => (l.labels || []).includes(4)), l5 = P.lijnen.find(l => (l.labels || []).includes(5));
    Object.assign(l4, {labels:[4, 5], aantal:2, werktekening:null});
    P.lijnen = P.lijnen.filter(l => l !== l5);
    const v = m.werktekeningToepassen(P, X.T, 'x.dxf', {});
    const na = P.lijnen.filter(l => (l.labels || []).some(x => x === 4 || x === 5));
    is('een lijn ×2 (L4 en L5 uit de lijst) waarvan de getekende lijnen hun vrije kant aan een andere kant hebben (L4 aan het eind, L5 aan het begin): gesplitst, elk met haar eigen kanten',
      [na.map(l => [l.labels, l.aantal, l.werktekening.kanten]), v.some(x => x.tekst.includes('op de tekening verschillen L4, L5 van elkaar; de lijn is gesplitst in 2 lijnen'))],
      [[[[4], 1, {begin:null, eind:{verder:7378}}], [[5], 1, {begin:{verder:7622}, eind:null}]], true]);
  }
  const dx_lang = dx_var({lang:true});
  is('15 modules om en om in 44,7 m met plug & play: teveel, 27 BU (14 modules), en het advies is langer (nameten), niet korter', [dx_lang.lijn(1).lengte, m.lijnOpbouw(dx_lang.lijn(1)).buTotaal, dx_lang.lijn(1).werktekening.verschillen, dx_lang.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('passen er 27 BU (14 modules), ook zonder marge niet 29. De lijn staat op 27 BU — kies zelfbouw (geen koppen) of maak de lijn langer (meet de maat muur tot muur na) als het er 29 moeten zijn'), dx_lang.v.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('korter')], ['44,7', 27, ['tekening 15 armaturen, lijn 14'], true, false]);
  /* dezelfde DXF een tweede keer op het project dat hij maakte: de nood blijft staan, de sensoren ook */
  const dx_twee2 = dx_var({});
  const dx_voor = dx_twee2.P.lijnen.map(l => [l.nood.slice(), JSON.stringify(l.sensoren)]);
  const dx_v4 = m.werktekeningToepassen(dx_twee2.P, m.dxfOntleden(m.dxfLezen(maakProefDxf())), 'proef.dxf');
  is('de DXF een tweede keer inlezen (niet stil): de Maximus blijft op zijn plaat en de sensoren waar ze stonden (de sensor op de noodplaat naar de vrije plaat, niet de nood opzij); het verslag zegt het', [dx_twee2.P.lijnen.map(l => [l.nood.slice(), JSON.stringify(l.sensoren)]), dx_v4.find(v => v.tekst.startsWith('Lijn 1')).tekst.includes('sensor van positie 4 naar 6 en 6 naar 8 (de blindplaat heeft nood of al een sensor)'), dx_v4.some(v => v.tekst.includes('nood van positie'))], [dx_voor, true, false]);
  is('een binaire DXF (AutoCAD Binary DXF) heeft zijn eigen melding; zonder lijnen (ook met een ruimtenaam) maakt de DXF het project; de overzichtspagina van het boek zegt bij een DXF "muur tot muur"', [m.tekeningSoort(dx_bytes('AutoCAD Binary DXF\r\n\u001a\u0000...'), 'a.dxf'), m.DXF_BINAIR_TEKST, llBron.includes("if(soort === 'dxf-binair'){ Melding.fout(DXF_BINAIR_TEKST); return; }"), llBron.includes("const nieuw = P.lijnen.every(l => !lengteMm(l) && !(l.naam || '').trim());"), llBron.includes("(P.werktekening && P.werktekening.dxf ? 'De lengte van elke lijn is de maat muur tot muur uit de tekening (de wanden loodrecht op de lijn), of zo lang als getekend waar geen wand dichtbij is, en staat op haar eigen pagina; de armaturen en blindplaten staan op ware grootte, waar de pagina van de lijn ze zet.' : 'De tekening heeft geen maten:")], ['dxf-binair', 'Dit is een binaire DXF; sla de tekening op als DXF in tekstvorm (ASCII), zoals DIALux hem exporteert.', true, true, true]);
  is('MTEXT met codes (de naam van Hal B), een TEXT met uitlijnpunt (L3 op 11/21) en een blok in een blok (de rechterwand van Hal B) worden gelezen', [dx_d.entiteiten.find(e => e.laag === 'DLX_DESC' && /Hal B/.test(e.tekst)).tekst, dx_d.entiteiten.find(e => e.tekst === 'L3').x, dx_d.entiteiten.find(e => e.tekst === 'L3').y, dx_d.entiteiten.filter(e => e.soort === 'lijn' && e.laag === 'DLX_CONT' && e.punten.every(q => q[0] === 24000)).length], ['Hal B', 19000, 8500, 1]);
  is('de knop leest PDF, DXF en DWG en zegt bij een DWG wat te doen; de DXF-lezer en lijnenUitTekening staan in de tool; het verslag noemt de CODE per armatuur in stap 3', [llBron.includes('accept="application/pdf,.pdf,.dxf,.dwg"'), llBron.includes("if(soort === 'dwg'){ Melding.fout(DWG_TEKST); return; }"), llBron.includes("verslag = lijnenUitTekening(P, ont); verbergVerslagen();"), llBron.includes("overigNaarArmaturen(ont.dxf.overig, ARMATUREN.map("), llBron.includes("met hun CODE: ' + r.codes.map(")], [true, true, true, true, true]);
}

/* ---------------------------------------------------------------- verslag ---- */
console.log('\n' + gedaan + ' controles, ' + (mis ? mis + ' MIS' : 'alles goed') + '.');
process.exit(mis ? 1 : 0);
