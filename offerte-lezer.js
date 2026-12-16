/* De offerte inladen - een Distrilight-offerte (PDF) in de armatuurregels van het
   armaturenboek, zoals "Armaturen uit Excel inladen" dat met de lijst van inside sales
   doet (armaturen-excel.js); de railtool kan hem op dezelfde manier koppelen.

   Uit de offerte komen:
     - de projectnaam: wat achter "Uw Referentie:" staat;
     - de installateur: de eerste regel onder "Offerte aan:";
     - de CODE-regels van de tabel: een regel zonder productcode ("-") met een korte
       omschrijving als "CODE A1", "CODE C - NV", "NV1" of "LICHTLIJNEN". Het woord CODE
       gaat eraf: in de tool staat in het CODE-veld "A1" (de Excel-lijst en de DXF vullen
       het ook zo);
     - de artikelen onder zo'n CODE: aantal, productcode en omschrijving. De naam komt
       uit de catalogus zoals bij intypen; de omschrijving uit de offerte is de controle,
       en wijkt hij af dan kiest de gebruiker (hetzelfde venster als bij Excel). Staat de
       productcode niet in de catalogus, dan komt de omschrijving uit de offerte.
   Onder één CODE is het eerste artikel het armatuur en is elk volgend artikel een
   accessoire ervan (een driver, een noodmodule, een montageset) - net als
   "1000947-OS + 1000282" in de Excel-lijst: één CODE is één armatuur met wat erbij
   hoort. (De herkenning van het type was hier geen maat: een noodmodule-kit en een
   opbouwset worden allebei als armatuur herkend.)
   Bij de lichtlijnen (een CODE waaronder een LED-module staat, een code van de vorm
   4090-L-HO, 3060-L-DA-HO, 40120-L-HO: cijfers, -L-, en de uitvoering) komt alleen die
   module in het boek; de profielen, de feed-in, de klemmen, de blindplaten en de
   Maximus eronder horen bij de lichtlijn en niet in het armaturenboek.

   Hoe de tabel gelezen wordt (offerteTabel): de tekst van elke pagina komt als regels
   van cellen uit pdf-lezer.js; de kopregel (Aantal, Productcode, Omschrijving, Ean)
   zegt waar de kolommen beginnen. Een rij van de tabel kan over meer regels lopen - de
   omschrijving wikkelt, soms de productcode ook - en de regel met het aantal staat
   bovenaan (zoals Distrilight hem maakt) of in het midden (LibreOffice zet hem
   verticaal gecentreerd). Daarom worden regels die dicht op elkaar staan (het
   regelinterval van de tekst) eerst een groep, en is elke groep met een aantal erin
   een rij; staan er meer aantallen in één groep (geen witruimte tussen de rijen), dan
   begint elke regel met een aantal een rij. Een groep zonder aantal bovenaan een
   volgende pagina hoort bij de laatste rij van de pagina ervoor. Twee regels van een
   omschrijving worden met een spatie aan elkaar gezet, behalve als de eerste op een
   koppelteken binnen een woord eindigt ("3000K-" + "3500K-4000K").

   Een gewoon <script src>, geen module. Laden na pdf-lezer.js, armaturen-excel.js
   (ArmaturenExcel.koppel moet gedaan zijn) en melding.js. De
   functies op het hoogste niveau snijdt tools/controleer-logica.mjs uit. */

/* een LED-module van de lichtlijn: 4090-L-HO, 3060-L-DA-HO, 40120-L-HO, 3015-L-N, 1060-L-CCT */
const OFFERTE_MODULE = /^\d{3,5}-L(?:-[A-Z]{1,4}){0,4}$/i;
/* een CODE-regel: "CODE A1", "CODE C - NV", "NV1", "LICHTLIJNEN" - kort, hoofdletters
   en cijfers; een gewone tekstregel zonder productcode ("Levering franco") is het niet */
const OFFERTE_CODE = /^(?:code\b[\s:.-]*(.*)|([A-Z][A-Z0-9]{0,11}(?:\s?\d{1,3})?(?:\s*[-\/]\s*[A-Z]{1,4}\d{0,3})?))$/i;
const OFFERTE_KOPWOORD = {
  aantal: /^aantal$/i,
  productcode: /^(?:product|artikel)\s?(?:code|nr\.?|nummer)?$/i,
  omschrijving: /^omschrijving$/i,
  ean: /^ean$/i,
  prijs: /^prijs/i,
};

/* Een CODE-regel? Geeft de CODE voor in de tool ("A1", "C - NV", "NV1", "LICHTLIJNEN")
   of null. Het woord CODE gaat eraf. */
function offerteCode(artikelcode, omschrijving){
  if(!/^[-–—]?$/.test(String(artikelcode || '').trim())) return null;
  const t = String(omschrijving || '').replace(/\s+/g, ' ').trim();
  if(!t || t.length > 24) return null;
  const m = OFFERTE_CODE.exec(t);
  if(!m) return null;
  /* het woord CODE mag klein geschreven zijn; de korte vorm zonder dat woord moet in
     hoofdletters (NV1, LICHTLIJNEN), anders is "wit" ook een code */
  if(m[1] == null && m[2] !== m[2].toUpperCase()) return null;
  const code = (m[1] != null ? m[1] : m[2]).trim();
  return code || null;
}

/* De kolommen uit een kopregel (een regel van pdfTekstRegels): per kolom de x waar hij
   begint, of null als het geen kopregel is (Productcode en Omschrijving moeten erin
   staan). Een kopwoord dat met een ander woord in één cel kwam ("Aantal Productcode")
   krijgt de x van zijn eigen stuk, of anders een schatting naar zijn plek in de tekst. */
function offerteKolommen(regel){
  const uit = {};
  Object.keys(OFFERTE_KOPWOORD).forEach(k => {
    const re = OFFERTE_KOPWOORD[k];
    for(const c of regel.cellen){
      const woorden = c.tekst.split(' ');
      const i = woorden.findIndex(w => re.test(w));
      if(i < 0) continue;
      const stuk = (c.stukken || []).find(s => re.test(s.tekst.trim().split(' ')[0]));
      if(stuk) uit[k] = stuk.x;
      else { const voor = woorden.slice(0, i).join(' ').length; uit[k] = c.x + (c.x2 - c.x) * (voor ? (voor + 1) / c.tekst.length : 0); }
      break;
    }
  });
  if(uit.productcode == null || uit.omschrijving == null) return null;
  if(!(uit.productcode < uit.omschrijving)) return null;
  return uit;
}

/* Waar de kolommen echt beginnen: de kop staat niet altijd links boven zijn kolom
   (LibreOffice zet hem in het midden), de cellen eronder wel. Per tekstkolom
   (productcode, omschrijving, ean) de x waar onder de kop de meeste cellen beginnen,
   tussen de kop ervoor en de eigen kop (plus een beetje); zonder zulke cellen de x van
   de kop zelf. Aantal en prijs staan rechts uitgelijnd en hebben geen begin nodig. */
function offerteKolomStart(kolommen, regels){
  if(!kolommen) return null;
  const starts = [];
  regels.forEach(r => r.cellen.forEach(c => starts.push(c.x)));
  const uit = Object.assign({}, kolommen);
  let vorige = kolommen.aantal != null ? kolommen.aantal : -Infinity;
  ['productcode', 'omschrijving', 'ean'].forEach(k => {
    if(kolommen[k] == null) return;
    const tel = {};
    starts.filter(x => x > vorige + 1 && x <= kolommen[k] + 2).forEach(x => { const b = Math.round(x); tel[b] = (tel[b] || 0) + 1; });
    const beste = Object.keys(tel).map(Number).sort((a, b) => tel[b] - tel[a] || a - b)[0];
    if(beste != null && tel[beste] >= 2 && beste < kolommen[k] + 2) uit[k] = beste;
    vorige = uit[k];
  });
  return uit;
}

/* De kopgegevens uit de regels van een pagina: {nummer, datum, projectnaam,
   installateur} - wat er niet staat blijft ''. "Uw Referentie: X" staat in één cel of
   in twee naast elkaar; "Offerte aan:" heeft de naam eronder (de eerste regel onder het
   kopje, op dezelfde x) of erachter. */
function offerteKop(regels){
  const uit = {nummer:'', datum:'', projectnaam:'', installateur:''};
  const achter = (regel, i, label) => {
    const c = regel.cellen[i];
    const rest = c.tekst.slice(label.length).replace(/^[\s:.]+/, '').trim();
    if(rest) return rest;
    /* alleen de cel ernaast: verder op de regel kan al iets anders staan ("Nederland"
       uit het adresblok, op dezelfde hoogte) */
    return regel.cellen[i + 1] ? regel.cellen[i + 1].tekst : '';
  };
  const zoek = (re, zet) => {
    for(const r of regels) for(let i = 0; i < r.cellen.length; i++){
      const m = re.exec(r.cellen[i].tekst);
      if(m){ zet(achter(r, i, m[0]), r, r.cellen[i]); return; }
    }
  };
  zoek(/^uw\s+referentie\b/i, v => { uit.projectnaam = v; });
  zoek(/^offerte\s*(?:nummer|nr\.?)\b/i, v => { uit.nummer = v; });
  zoek(/^offerte\s*datum\b/i, v => { uit.datum = v; });
  zoek(/^offerte\s+aan\b/i, (v, r, c) => {
    if(v){ uit.installateur = v; return; }
    const onder = regels.filter(q => q.y < r.y - 0.5 && q.cellen.some(x => Math.abs(x.x - c.x) <= 6))
      .sort((a, b) => b.y - a.y)[0];
    if(onder) uit.installateur = onder.cellen.find(x => Math.abs(x.x - c.x) <= 6).tekst;
  });
  return uit;
}

/* Twee regels van een omschrijving aan elkaar: met een spatie, of zonder als de eerste
   op een koppelteken binnen een woord eindigt. */
function offertePlak(a, b){
  if(!a) return b; if(!b) return a;
  return /[^\s-]-$/.test(a) ? a + b : a + ' ' + b;
}

/* De tabel uit alle pagina's: {kop, rijen:[{pagina, rij, aantal, artikelcode,
   omschrijving}], paginas}. paginas is wat pdfTekstLezen() gaf. Zonder kopregel op
   enige pagina: een fout. */
function offerteTabel(gelezen){
  const rijen = [];
  let kop = null, kolommen = null, vorige = null;   /* vorige: de laatste rij van de pagina ervoor, voor een vervolg */
  gelezen.paginas.forEach((pagina, pi) => {
    const ruw = pdfTekstRegels(pagina.teksten);
    if(!kop || (!kop.projectnaam && !kop.installateur)){ const k = offerteKop(ruw); if(k.projectnaam || k.installateur || k.nummer) kop = k; }
    let kopRegel = ruw.find(offerteKolommen);
    if(kopRegel) kolommen = offerteKolomStart(offerteKolommen(kopRegel), ruw.filter(r => r.y < kopRegel.y - 0.5));
    if(!kolommen) return;
    const grens = {prod: kolommen.productcode - 3, oms: kolommen.omschrijving - 3,
                   eind: kolommen.ean != null ? kolommen.ean - 3 : (kolommen.prijs != null ? kolommen.prijs - 3 : Infinity)};
    const regels = pdfTekstRegels(pagina.teksten, {grenzen:[grens.prod, grens.oms, grens.eind].filter(isFinite)});
    kopRegel = regels.find(offerteKolommen);
    const onder = kopRegel ? regels.filter(r => r.y < kopRegel.y - 0.5) : regels;
    /* per regel de cellen per kolom */
    const lijnen = onder.map(r => {
      const l = {y:r.y, grootte:r.grootte, aantal:[], productcode:[], omschrijving:[], rest:[]};
      r.cellen.forEach(c => (c.x < grens.prod ? l.aantal : c.x < grens.oms ? l.productcode : c.x < grens.eind ? l.omschrijving : l.rest).push(c.tekst));
      l.getal = l.aantal.length === 1 && /^\d+(?:[.,]\d+)?$/.test(l.aantal[0]) ? Math.round(parseFloat(l.aantal[0].replace(',', '.'))) : null;
      /* een aantal met nog iets op de regel - ook alleen de Ean en de prijs (LibreOffice
         zet het aantal in het midden van de rij, naast de prijs); een los getal (een
         paginanummer) is geen rij */
      l.anker = l.getal != null && (l.productcode.length > 0 || l.omschrijving.length > 0 || l.rest.length > 0);
      return l;
    }).filter(l => l.aantal.length || l.productcode.length || l.omschrijving.length);   /* een regel met alleen een prijs erin (een gewikkelde "€ 0,00") telt niet mee */
    /* het regelinterval: het kleinste gat tussen twee regels van de tabel */
    let interval = Infinity;
    for(let i = 0; i + 1 < lijnen.length; i++) interval = Math.min(interval, lijnen[i].y - lijnen[i + 1].y);
    /* groepen van regels die dicht op elkaar staan */
    const groepen = [];
    lijnen.forEach((l, i) => {
      const g = groepen[groepen.length - 1];
      if(g && lijnen[i - 1].y - l.y <= 1.25 * interval) g.push(l); else groepen.push([l]);
    });
    groepen.forEach((g, gi) => {
      const ankers = g.filter(l => l.anker).length;
      /* zonder aantal: bovenaan de pagina het vervolg van de vorige rij, anders niets
         van de tabel (de voet, een totaalregel) */
      if(!ankers){
        if(gi === 0 && vorige && g.every(l => !l.aantal.length && !l.productcode.length && l.omschrijving.length)){
          g.forEach(l => { vorige.omschrijving = offertePlak(vorige.omschrijving, l.omschrijving.join(' ')); });
        }
        return;
      }
      /* één aantal: de hele groep is de rij; meer: elke regel met een aantal begint er een,
         en wat ervoor staat hoort bij de rij ervoor */
      const delen = [];
      if(ankers === 1) delen.push(g);
      else g.forEach(l => { if(l.anker || !delen.length) delen.push([l]); else delen[delen.length - 1].push(l); });
      delen.forEach(d => {
        const anker = d.find(l => l.anker);
        if(!anker){ if(vorige) d.forEach(l => { vorige.omschrijving = offertePlak(vorige.omschrijving, l.omschrijving.join(' ')); }); return; }
        const rij = {pagina: pi + 1, rij: rijen.length + 1, aantal: anker.getal,
          artikelcode: d.map(l => l.productcode.join('')).join('').trim(),
          omschrijving: d.reduce((t, l) => offertePlak(t, l.omschrijving.join(' ')), '')};
        rijen.push(rij); vorige = rij;
      });
    });
  });
  if(!kolommen) throw new Error('de tabelkop (Aantal, Productcode, Omschrijving) is niet gevonden; is dit een offerte?');
  return {kop: kop || {nummer:'', datum:'', projectnaam:'', installateur:''}, rijen};
}

/* De rijen in blokken per CODE: [{code, rijen}]. Rijen vóór de eerste CODE krijgen ''. */
function offerteBlokken(rijen){
  const uit = [];
  let blok = null;
  rijen.forEach(r => {
    const code = offerteCode(r.artikelcode, r.omschrijving);
    if(code !== null){ blok = {code, rijen:[]}; uit.push(blok); return; }
    if(!r.artikelcode || /^[-–—]$/.test(r.artikelcode)) return;   /* een tekstregel zonder artikel */
    if(!blok){ blok = {code:'', rijen:[]}; uit.push(blok); }
    blok.rijen.push(r);
  });
  return uit.filter(b => b.rijen.length);
}

/* De armaturen uit de blokken, in de vorm die ArmaturenExcel.laadRegels() neemt:
   [{rij, pagina, code, artikelcode, codes, omschrijving, aantal, opmerking, delen}],
   delen = [{artikelcode, omschrijving, aantal}] met het armatuur voorop en zijn
   accessoires erachter: onder één CODE is het eerste artikel het armatuur en is elk
   volgend artikel een accessoire ervan, zoals in de Excel-lijst achter de +. Onder een
   CODE met een LED-module van de lichtlijn komen alleen de modules, elk als eigen
   armatuur. Geeft ook terug wat er is overgeslagen: {regels, overgeslagen:[rij]}. */
function offerteArmaturen(blokken){
  const regels = [], overgeslagen = [];
  blokken.forEach(b => {
    const lichtlijn = b.rijen.some(r => OFFERTE_MODULE.test(r.artikelcode));
    let laatste = null;
    b.rijen.forEach(r => {
      const deel = {artikelcode: r.artikelcode, omschrijving: r.omschrijving, aantal: r.aantal};
      if(lichtlijn){
        if(!OFFERTE_MODULE.test(r.artikelcode)){ overgeslagen.push(r); return; }
      } else if(laatste){
        laatste.delen.push(deel); laatste.codes.push(r.artikelcode);
        return;
      }
      laatste = {rij: r.rij, pagina: r.pagina, code: b.code, artikelcode: r.artikelcode, codes: [r.artikelcode],
                 omschrijving: r.omschrijving, aantal: r.aantal, opmerking: '', delen: [deel]};
      regels.push(laatste);
    });
  });
  return {regels, overgeslagen};
}

/* ------------------------------------------------------------- in de tool ---- */

const OfferteLezer = (function(){
  'use strict';
  let o = null;

  async function laad(bestand){
    let tabel, armaturen;
    try{
      const bytes = new Uint8Array(await bestand.arrayBuffer());
      const gelezen = await pdfTekstLezen(bytes, window.PDFLib);
      if(!gelezen.paginas.some(p => p.teksten.length)) throw new Error('er staat geen leesbare tekst in (een scan of een afbeelding)');
      tabel = offerteTabel(gelezen);
      armaturen = offerteArmaturen(offerteBlokken(tabel.rijen));
    }catch(err){ Melding.fout(bestand.name + ' kon niet worden ingelezen: ' + (err && err.message || err) + '.', {bij: o.knop}); return; }
    /* de projectnaam en de installateur: alleen in een leeg veld */
    const gezet = o.zetProject({projectnaam: tabel.kop.projectnaam, installateur: tabel.kop.installateur}) || {};
    const kop = [];
    if(tabel.kop.nummer) kop.push('offerte ' + tabel.kop.nummer);
    ['projectnaam', 'installateur'].forEach(k => {
      if(!tabel.kop[k]) kop.push(k + ' niet gevonden');
      else kop.push(k + (gezet[k] ? ' ingevuld' : ' stond al, niet overschreven'));
    });
    const mod = armaturen.overgeslagen.length;
    if(mod) kop.push(mod + (mod === 1 ? ' lichtlijnonderdeel' : ' lichtlijnonderdelen') + ' overgeslagen (alleen de LED-module komt in het boek)');
    if(!armaturen.regels.length){
      Melding.letop('In ' + bestand.name + ' staan geen armaturen onder een CODE' + (kop.length ? ' (' + kop.join(', ') + ')' : '') + '.', {bij: o.knop, duur: 12000});
      return;
    }
    ArmaturenExcel.laadRegels(armaturen.regels, {naam: bestand.name, bron: 'offerte', vooraf: kop.join(', ')});
  }

  /* De tool geeft mee:
       o.knop, o.bestand          de knop "Offerte inladen" en het verborgen <input type="file">
       o.zetProject({projectnaam, installateur})
                                  vult de lege projectvelden; geeft terug welke gevuld zijn
     De regels gaan via ArmaturenExcel.laadRegels(), dus ArmaturenExcel.koppel() moet
     gedaan zijn. */
  function koppel(opties){
    o = opties;
    o.knop.addEventListener('click', () => o.bestand.click());
    o.bestand.addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if(f) laad(f);
    });
  }
  return {koppel};
})();
