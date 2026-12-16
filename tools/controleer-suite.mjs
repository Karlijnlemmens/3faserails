#!/usr/bin/env node
/* Controleert de afspraken die over meerdere bestanden lopen. Die zijn met de hand
 * niet vol te houden - en als ze stilletjes uit elkaar lopen, merk je dat pas als een
 * tool iets anders doet dan zijn buurman.
 *
 * Gebruik, vanuit de hoofdmap van het project:
 *     node tools/controleer-suite.mjs
 *
 * Wat er gecontroleerd wordt:
 *   1. de armatuurtabel + herkenning staat identiek in index.html en armaturenboek.html
 *      (op commentaar en de lichtlijn-groepen na, die alleen het armaturenboek kent);
 *   2. elke pagina draagt dezelfde rij tabbladen naar de andere tools;
 *   3. elke pagina gebruikt hetzelfde palet voor de kleuren die ze allebei kennen;
 *   4. niemand haalt nog iets van het netwerk (geen http(s) in een src/href);
 *   5. de gedeelde scripts worden overal ingeladen waar ze gebruikt worden;
 *   6. de GROEPEN-tabel van maak-presenters.mjs kent elke groep uit armatuur-groepen.js;
 *   7. armaturen-data.js, catalogus-data.js, lichtlijn-data.js en vergelijking.html zijn
 *      gebouwd uit de huidige bronnen;
 *   8. het zijpaneel (zijpaneel.css) wordt geladen waar het gebruikt wordt, en geen
 *      pagina houdt er een eigen kopie van.
 *
 * Eindigt met afsluitcode 1 als er iets niet klopt. Geen pakketten nodig, alleen Node.
 */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lees = (p) => readFileSync(join(root, p), 'utf8');
const PAGINAS = ['index.html', 'armaturenboek.html', 'presenters.html', 'dlc.html',
                 'bandrasters.html', 'vergelijking.html', 'lichtlijn.html', 'intake.html',
                 'snoerenplan.html'].filter(p => existsSync(join(root, p)));

const fouten = [];
const meld = (regel) => fouten.push(regel);
const zonderCommentaar = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\n/gm, '');

/* ---------- 1. de armatuurtabel staat maar op één plek ---------- */
{
  /* ARM_GROEPEN en matchArmGroep horen in armatuur-groepen.js te staan en nergens
     anders; ze stonden lang in twee bestanden en liepen daar uit elkaar. */
  if(!existsSync(join(root, 'armatuur-groepen.js'))){
    meld('armatuur-groepen.js ontbreekt - daar hoort de armatuurtabel te staan');
  }
  ['index.html', 'armaturenboek.html'].forEach(p => {
    const t = zonderCommentaar(lees(p));
    if(/const\s+ARM_GROEPEN\s*=/.test(t)) meld(p + ' heeft weer een eigen ARM_GROEPEN; die hoort alleen in armatuur-groepen.js');
    if(/function\s+matchArmGroep\s*\(/.test(t)) meld(p + ' heeft weer een eigen matchArmGroep(); die hoort alleen in armatuur-groepen.js');
    if(/ARM_GROEPEN/.test(t) && !lees(p).includes('src="armatuur-groepen.js"')){
      meld(p + ' gebruikt ARM_GROEPEN maar laadt armatuur-groepen.js niet in');
    }
  });
}

/* ---------- 2. dezelfde rij tabbladen op elke pagina ---------- */
{
  const rij = (t) => {
    const m = /<div class="badges">([\s\S]*?)<\/div>/.exec(t);
    if(!m) return null;
    /* "binnenkort" en "in-ontwikkeling" horen bij het tabblad: een tool die op de
       ene pagina nog komt en op de andere al af is, is een rij die uit de pas loopt */
    return [...m[1].matchAll(/class="([^"]*)"\s+href="([^"]+)"[^>]*>([^<]*)</g)].map(x =>
      x[3].trim() + ' -> ' + x[2] + (/\bbinnenkort\b/.test(x[1]) ? ' (binnenkort)' : '')
                                   + (/\bin-ontwikkeling\b/.test(x[1]) ? ' (in ontwikkeling)' : ''));
  };
  const eerste = rij(lees(PAGINAS[0]));
  if(!eerste) meld('tabbladenrij: niet gevonden in ' + PAGINAS[0]);
  else PAGINAS.slice(1).forEach(p => {
    const r = rij(lees(p));
    if(!r) return meld('tabbladenrij: niet gevonden in ' + p);
    const mist = eerste.filter(x => !r.includes(x));
    const extra = r.filter(x => !eerste.includes(x));
    if(mist.length || extra.length){
      meld('tabbladenrij in ' + p + ' wijkt af van ' + PAGINAS[0]
         + (mist.length ? ' - mist: ' + mist.join(', ') : '')
         + (extra.length ? ' - extra: ' + extra.join(', ') : ''));
    }
  });
  /* En "binnenkort" moet kloppen met de pagina zelf: een tabblad dat zo gemarkeerd
     is wijst naar een pagina die "Binnenkort beschikbaar" zegt, en omgekeerd.
     "in-ontwikkeling" is een tool die al werkt: die hoort juist een echte pagina
     te openen, en is niet tegelijk "binnenkort". */
  if(eerste) eerste.forEach(x => {
    const [, doel] = / -> (\S+)/.exec(x);
    if(!existsSync(join(root, doel))) return meld('tabblad wijst naar ' + doel + ', dat niet bestaat');
    const leeg = /Binnenkort beschikbaar/.test(lees(doel));
    if(x.includes('(in ontwikkeling)') && (leeg || x.includes('(binnenkort)')))
      meld('tabblad ' + x + ' heet "in ontwikkeling" maar opent een lege pagina');
    if(leeg !== x.includes('(binnenkort)'))
      meld('tabblad ' + x + (leeg ? ' opent een lege pagina maar heet niet "binnenkort"'
                                  : ' heet "binnenkort" maar de pagina bestaat al'));
  });
}

/* ---------- 3. hetzelfde palet ---------- */
{
  const palet = (t) => {
    const m = /:root\{([\s\S]*?)\}/.exec(t);
    const uit = {};
    if(m) [...m[1].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].forEach(x => { uit[x[1]] = x[2].trim(); });
    return uit;
  };
  const basis = palet(lees('index.html'));
  PAGINAS.filter(p => p !== 'index.html').forEach(p => {
    const eigen = palet(lees(p));
    Object.keys(eigen).forEach(k => {
      if(basis[k] && basis[k].toLowerCase() !== eigen[k].toLowerCase()){
        meld('kleur ' + k + ' in ' + p + ' is ' + eigen[k] + ', in index.html ' + basis[k]);
      }
    });
  });
}

/* ---------- 3b. elke gebruikte kleurnaam bestaat ook ---------- */
{
  const gedeeld = lees('suite-stijl.css');
  const namenIn = (t) => new Set([...t.matchAll(/(--[a-z0-9-]+)\s*:/g)].map(m => m[1]));
  const uitSuite = namenIn(gedeeld);
  PAGINAS.forEach(p => {
    const t = lees(p);
    const eigen = namenIn(t);
    /* var(--x, terugval) is geen fout: daar is een alternatief opgeschreven. */
    const gebruikt = new Set([...t.matchAll(/var\((--[a-z0-9-]+)\s*\)/g)].map(m => m[1]));
    [...gebruikt].filter(n => !eigen.has(n) && !uitSuite.has(n))
      .forEach(n => meld(p + ' gebruikt ' + n + ' maar die kleur is nergens gezet'));
  });
}

/* ---------- 4. niets meer van het netwerk ---------- */
PAGINAS.forEach(p => {
  const t = lees(p);
  [...t.matchAll(/<(?:script|link|img)[^>]+(?:src|href)="(https?:\/\/[^"]+)"/g)]
    .forEach(m => meld(p + ' haalt iets van het netwerk: ' + m[1]));
});

/* ---------- 5. gedeelde scripts ingeladen waar ze gebruikt worden ---------- */
{
  /* De zoekhulp staat op één plek. Een tool die weer een eigen zoekNormaal() of
     bevatWoord() krijgt, gaat vroeg of laat anders zoeken dan de rest - precies
     hoe "rail wit" in de ene tool niets vond en in de andere wel. */
  PAGINAS.concat(['vergelijker/index-template.html']).forEach(p => {
    const t = zonderCommentaar(lees(p));
    for(const f of ['zoekNormaal','zoekWoorden','bevatWoord','tekstPast','codeSleutel','lijktCode','maatLezingen','bewerkAfstand','besteSuggestie'])
      if(new RegExp('function\\s+' + f + '\\s*\\(').test(t)) meld(p + ' heeft een eigen ' + f + '(); die hoort alleen in zoeken.js');
    /* Net zo met de armatuurregel: het armaturenboek en de railtool maken hetzelfde
       boek, en liepen uit elkaar zolang ze elk hun eigen regel hadden. */
    for(const f of ['specialPresenterId','armGroepVanRij','armTypeOnbekend','armEigenPresenters','armWisselRijen',
                    'stempelZwart','armBoekGroepen','stempelPresenter','armLijstKolommen','armRijDelen','armVolgBijwerken',
                    'armSlotLeeg','armAccessoires','armAccessoireDelen','catalogusNaam','armNaamUitCode','armNaamVeldUitCode',
                    'stempelOpmerkingRegels','armKolomKeuze','boekBestandsnaam'])
      if(new RegExp('function\\s+' + f + '\\s*\\(').test(t)) meld(p + ' heeft een eigen ' + f + '(); die hoort alleen in armatuur-rij.js');
    /* alleen de twee tools die een armaturenboek maken; bandrasters.html heeft een
       eigen stempelCode() voor de bestekcode op zijn productblad, en dat is iets anders */
    /* en met de contactpersonen: het armaturenboek en de railtool zetten ze allebei in hun PDF */
    for(const f of ['medewerkerVan','contactPersonen','contactRegels','specialist','contactKeuze','tekenContactpersonen','kaartMaten'])
      if(new RegExp('function\\s+' + f + '\\s*\\(').test(t)) meld(p + ' heeft een eigen ' + f + '(); die hoort alleen in contactpersonen.js');
    /* en met de briefing: dezelfde introductiepagina in allebei */
    for(const f of ['briefInhoud','briefGroepen','briefBronnen','briefVraagSlot','briefingOpenVelden','briefingKeuze',
                    'briefingStand','tekenIntroductie','rijkeRegels','aanhalingsteken',
                    'briefTekst','briefUitTekst','briefIntroInhoud','briefSegTekst','briefTekstSeg',
                    'briefMaten','introStand','tekenBriefing','introStandMelding'])
      if(new RegExp('function\\s+' + f + '\\s*\\(').test(t)) meld(p + ' heeft een eigen ' + f + '(); die hoort alleen in briefing.js');
    if(/const\s+(BRIEF|BRIEF_VELDEN)\s*=/.test(t)) meld(p + ' heeft een eigen BRIEF/BRIEF_VELDEN; die horen alleen in briefing.js');
    /* en met het lichtplan van het totale projectboek */
    if(/function\s+lichtplanDelen\s*\(/.test(t)) meld(p + ' heeft een eigen lichtplanDelen(); die hoort alleen in lichtplan.js');
    if(/function\s+verkleinInStappen\s*\(/.test(t)) meld(p + ' heeft een eigen verkleinInStappen(); die hoort alleen in pdf-verkleinen.js');
    /* en met het opzoeken in de productdata: de presenters en de DLC-tool lezen dezelfde data */
    if(/function\s+variantVanCode\s*\(/.test(t)) meld(p + ' heeft een eigen variantVanCode(); die hoort alleen in productdata.js');
    /* en met de Excel-lijst: beide tools lezen hem op dezelfde manier */
    for(const f of ['excelRijen','csvRijen','excelArmatuurRegels','excelDelen','excelVergelijk','woordVerschil'])
      if(new RegExp('function\\s+' + f + '\\s*\\(').test(t)) meld(p + ' heeft een eigen ' + f + '(); die hoort alleen in armaturen-excel.js');
    /* en met het lezen van een PDF: de lichtlijn (werktekening) en het armaturenboek (offerte) delen de lezer */
    for(const f of ['pdfOpdrachten','cmapTabel','pdfOpenen','pdfTekstLezen','pdfTekstRegels'])
      if(new RegExp('function\\s+' + f + '\\s*\\(').test(t)) meld(p + ' heeft een eigen ' + f + '(); die hoort alleen in pdf-lezer.js');
    for(const f of ['offerteTabel','offerteBlokken','offerteArmaturen','offerteKop','offerteCode'])
      if(new RegExp('function\\s+' + f + '\\s*\\(').test(t)) meld(p + ' heeft een eigen ' + f + '(); die hoort alleen in offerte-lezer.js');
    if(['index.html','armaturenboek.html'].includes(p) && /function\s+(paintBadge|updateSpecialUI|updateStempelUI|stempelCode)\s*\(/.test(t))
      meld(p + ' bouwt zijn eigen armatuurlabel, uploadknop of stempel; die horen uit armRijDelen()/stempelPresenter() in armatuur-rij.js');
  });
  const gedeeld = [
    ['info-teken.js',    /InfoTeken\./],
    ['project-opslag.js',/ProjectOpslag\./],
    ['pdf-huisstijl.js', /PdfHuisstijl\./],
    ['spec-lezer.js',    /SpecLezer\./],
    ['melding.js',       /Melding\./],
    ['zoeken.js',        /\b(zoekNormaal|zoekWoorden|tekstPast|bevatWoord|codeSleutel|lijktCode|besteSuggestie)\(/],
    /* armSuggestie() staat in armatuur-groepen.js maar rekent met bewerkAfstand() uit zoeken.js */
    ['zoeken.js',        /\barmSuggestie\(/],
    ['armatuur-rij.js',  /\b(armGroepVanRij|armRijDelen|stempelPresenter|armLijstKolommen|armBoekGroepen|armWisselRijen|armEigenPresenters|specialPresenterId|armSlotLeeg|armAccessoires|armAccessoireDelen|armKolomKeuze|boekBestandsnaam)\(/],
    ['medewerkers.js',   /\b(MEDEWERKERS|MEDEWERKER_ROLLEN)\b/],
    ['medewerker-fotos.js', /\bMEDEWERKER_FOTOS\b/],
    ['contactpersonen.js', /\b(contactKeuze|tekenContactpersonen|contactPersonen|medewerkerVan)\(/],
    ['lichtplan.js',     /\b(Lichtplan\.|lichtplanDelen\()/],
    ['pdf-verkleinen.js', /\bPdfVerkleinen\./],
    /* de naam bij een ingetypte artikelcode komt uit de catalogus */
    ['catalogus-data.js', /\barmNaamVeldUitCode\(/],
    ['catalogus-data.js', /\bcatalogusNaam\(/],
    ['armatuur-rij.js',  /\bcatalogusNaam\(/],
    /* de productdata: opzoeken en schrijven via productdata.js, dat armaturen-data.js leest */
    ['productdata.js',   /\bProductdata\./],
    ['armaturen-data.js', /\bProductdata\.variantVanCode\(/],
    ['briefing.js',      /\b(briefingKeuze|tekenIntroductie|briefingStand|briefingWaarschuwing)\(/],
    /* briefing.js leunt op contactpersonen.js (de contactpersonen onder de briefing) */
    ['contactpersonen.js', /\b(briefingKeuze|tekenIntroductie)\(/],
    /* contactpersonen.js leunt op de gegevens en de foto's */
    ['medewerkers.js',   /\b(contactKeuze|tekenContactpersonen)\(/],
    ['medewerker-fotos.js', /\btekenContactpersonen\(/],
    /* armatuur-rij.js leunt zelf op de herkenning, de zoekhulp en de meldingen */
    ['armatuur-groepen.js', /\barmRijDelen\(/],
    ['zoeken.js',        /\barmRijDelen\(/],
    ['melding.js',       /\barmRijDelen\(/],
    /* lichtplan.js maakt een lichtplan bij het inladen lichter met pdf-verkleinen.js */
    ['pdf-verkleinen.js', /\bLichtplan\./],
    /* armaturen-excel.js vult de regels zoals armatuur-rij.js ze kent, met de naam uit de
       catalogus, en zegt wat hij deed met een melding */
    ['armaturen-excel.js', /\bArmaturenExcel\./],
    ['armatuur-rij.js',  /\bArmaturenExcel\./],
    ['catalogus-data.js', /\bArmaturenExcel\./],
    ['melding.js',       /\bArmaturenExcel\./],
    /* de PDF-lezer: de werktekening van de lichtlijn en de offerte van het armaturenboek */
    ['pdf-lezer.js',     /\b(pdfOpdrachten|cmapTabel|pdfOpenen|pdfTekstLezen|pdfTekstRegels)\(/],
    ['offerte-lezer.js', /\bOfferteLezer\./],
    /* offerte-lezer.js leest met pdf-lezer.js en zet de regels via ArmaturenExcel */
    ['pdf-lezer.js',     /\bOfferteLezer\./],
    ['armaturen-excel.js', /\bOfferteLezer\./],
    ['melding.js',       /\bOfferteLezer\./],
    ['vendor/pdf-lib.min.js', /\bOfferteLezer\./],
  ];
  PAGINAS.forEach(p => {
    const t = lees(p);
    gedeeld.forEach(([bestand, gebruik]) => {
      const laadt = t.includes('src="' + bestand + '"');
      /* Alleen kijken naar het gebruik in de eigen code, niet in commentaar. */
      const gebruikt = gebruik.test(zonderCommentaar(t));
      if(gebruikt && !laadt) meld(p + ' gebruikt ' + bestand + ' maar laadt het niet in');
    });
  });
}

/* ---------- 6. de presenterscripttabel kent elke groep ---------- */
{
  const script = lees('tools/maak-presenters.mjs');
  const idsInScript = new Set([...script.matchAll(/\['(ag\d+|rail|achterpaginas|lichtlijn-[a-z]+)'/g)].map(m => m[1]));
  /* De tabel staat sinds de opsplitsing in armatuur-groepen.js; deze controle las
     nog index.html, vond daar niets meer en keurde zo elke tabel goed. Daarom ook
     de ondergrens: een tabel waar niets uit komt is geen goedgekeurde tabel. */
  const idsInTool = [...lees('armatuur-groepen.js').matchAll(/\{id:'(ag\d+|lichtlijn-[a-z]+)'/g)].map(m => m[1]);
  if(idsInTool.length < 100) meld('armatuur-groepen.js: maar ' + idsInTool.length + ' groepen gevonden - is de tabel verhuisd?');
  [...new Set(idsInTool)].filter(id => !idsInScript.has(id))
    .forEach(id => meld('tools/maak-presenters.mjs kent ' + id + ' niet, armatuur-groepen.js wel'));
}

/* ---------- 7. de gebouwde productdata hoort bij zijn bronnen ---------- */
{
  /* armaturen-data.js en vergelijking.html zijn gebouwd, niet geschreven. Wie
     armaturen.json, families.json of het sjabloon aanpast en vergeet opnieuw te
     bouwen, krijgt een tool die stil de oude data toont. De bouwscripts zetten een
     vingerafdruk van elke bron in het bestand; die rekenen we hier na, met de
     regeleinden gelijkgetrokken zoals de bouwscripts ook doen. */
  const vinger = (p) => existsSync(join(root, p))
    ? createHash('sha256').update(lees(p).replace(/\r\n/g, '\n'), 'utf8').digest('hex').slice(0, 16) : '-';
  const bronnen = {
    'armaturen-data.js': [['armaturen.json', 'vergelijker/data/armaturen.json'], ['families.json', 'vergelijker/data/families.json'],
                          'python3 vergelijker/bouw-armaturen-data.py'],
    'vergelijking.html': [['armaturen.json', 'vergelijker/data/armaturen.json'], ['index-template.html', 'vergelijker/index-template.html'],
                          'python3 vergelijker/bouw-tool.py'],
    /* de artikelcodes waarmee het armaturenboek en de railtool de naam invullen */
    'catalogus-data.js': [['catalogus.csv', 'vergelijker/data/bron/catalogus.csv'], ['spots.csv', 'vergelijker/data/bron/spots.csv'],
                          ['wandarmaturen.csv', 'vergelijker/data/bron/wandarmaturen.csv'],
                          ['opbouwarmaturen.csv', 'vergelijker/data/bron/opbouwarmaturen.csv'],
                          ['noodverlichting-skyline.csv', 'vergelijker/data/bron/noodverlichting-skyline.csv'],
                          ['aanvullingen.csv', 'vergelijker/data/bron/aanvullingen.csv'], 'node tools/maak-catalogus-data.mjs'],
    /* de artikellijst van het lichtlijnsysteem, uit het rekenwerkboek van de binnendienst */
    'lichtlijn-data.js': [['artikellijst.csv', 'docs/bronnen/lichtlijn/artikellijst.csv'], 'node tools/maak-lichtlijn-data.mjs'],
  };
  for(const [bestand, lijst] of Object.entries(bronnen)){
    const kop = lees(bestand).slice(0, 2000);
    const m = /bron-vingerafdruk ([^*\n]*?)\s*(?:\*\/|-->)/.exec(kop);
    const commando = lijst.pop();
    if(!m){ meld(bestand + ' heeft geen bron-vingerafdruk - draai ' + commando); continue; }
    const staat = Object.fromEntries(m[1].trim().split(/\s+/).map(x => x.split('=')));
    for(const [naam, pad] of lijst){
      if(staat[naam] !== vinger(pad))
        meld(bestand + ' is niet gebouwd uit de huidige ' + pad + ' - draai ' + commando);
    }
  }
}

/* ---------- 8. het zijpaneel staat maar op één plek ---------- */
{
  /* December 2026: de opmaak van het donkerblauwe zijpaneel (.cfg-layout, .cfg-summary,
     .cfg-balk, .cfg-actions) staat in zijpaneel.css, gedeeld door de railconfigurator, het
     armaturenboek, de lichtlijn en de bandrasters. Een pagina die het paneel gebruikt
     laadt dat bestand, en houdt er geen eigen kopie van - twee kopieën waren al eens uit
     elkaar gelopen (het armaturenboek miste .cfg-tip en de ghost-knop). */
  /* .cfg-layout staat er niet bij: de kolombreedte mag een tool afstemmen (de lichtlijn
     zet minmax(0,1fr), anders drukt de brede lijntekening het paneel van het scherm) */
  const regels = ['.cfg-summary{', '.cfg-balk{', '.cfg-actions{', '.cfg-art-row{', '.cfg-warn{'];
  for(const p of PAGINAS){
    const t = lees(p);
    const laadt = t.includes('src="zijpaneel.css"') || t.includes('href="zijpaneel.css"');
    const gebruikt = /class="[^"]*\bcfg-summary\b/.test(t);
    if(gebruikt && !laadt) meld(p + ' gebruikt het zijpaneel (.cfg-summary) maar laadt zijpaneel.css niet');
    if(!laadt) continue;
    const eigen = zonderCommentaar(t).replace(/\s+/g, '');
    for(const r of regels) if(eigen.includes(r)) meld(p + ' heeft een eigen ' + r.slice(0, -1) + '-regel; die hoort in zijpaneel.css');
  }
}

/* ---------- verslag ---------- */
console.log(PAGINAS.length + ' pagina\'s nagelopen.');
if(fouten.length){
  console.log('\n' + fouten.length + ' ding(en) om naar te kijken:');
  fouten.forEach(f => console.log('  - ' + f));
  process.exit(1);
}
console.log('Alles loopt gelijk.');
