/* De kunstmatige DXF voor de proeven van de DXF-lezer in lichtlijn.html (zie
 * tools/controleer-logica.mjs): dezelfde lagen als de export van DIALux Evo, zonder
 * klantgegevens. Twee ruimtes (Hal A, Hal B), drie rijen:
 *   - L1 in Hal A: 5 modules om en om (1488 mm ertussen), een Maximus in de tweede
 *     tussenruimte (positie 4), een sensorcirkel in de eerste tussenruimte (positie 2),
 *     een op de Maximus (naar de vrije blindplaat ernaast, positie 6) en een met het
 *     midden precies op module 4 (naar de blindplaat ervoor: bezet, dus erna, positie 8);
 *   - een rij zonder nummer in Hal A: 3 modules met ongelijke tussenruimtes (1 en 2 BU),
 *     met een losse wand die haar hoogte kruist (de wand loodrecht op de rij telt), en
 *     een Maximus over het eind van module 2 getekend, zoals DIALux dat doet: zijn
 *     indexnummer ligt dan binnen de omtrek van de module (naar blindplaat 4);
 *   - L3 in Hal B: een verticale rij van 2 modules.
 * Elk wandstuk van Hal A staat er twee keer in (DIALux tekent dubbel), de rechterwand
 * van Hal B komt uit een blok (INSERT), één wand is een LWPOLYLINE en één een LINE, één
 * sensorcirkel is een CIRCLE. In Hal A staat een berekeningsvlak (DLX_CALC) met zijn
 * naam dichter bij het zwaartepunt dan de naam van de ruimte. De naam van Hal B is een
 * MTEXT met opmaakcodes, het nummer L3 een TEXT met een uitlijnpunt (72/73 met 11/21),
 * en het blok MUUR zit in het blok DEEL (twee niveaus diep). Alles in millimeter.
 *
 * maakProefDxf(opties) maakt varianten voor de proeven van de review van 15-12-2026:
 *   tabelCode   de artikelcode van de modules in de tabel (standaard 4090-L-HO)
 *   labelL3     de tekst van het nummer bij de verticale rij (standaard L3)
 *   zonderAux   geen laag DLX_AUX (geen sensoren)
 *   eenheid     'm' of 'cm': alle maten (coördinaten, letterhoogtes, stralen) in die eenheid
 *               geschreven, met dezelfde $INSUNITS 1 als DIALux altijd schrijft
 *   zonderArmaturen  geen modules, Maximus of sensoren (alleen de wanden en de teksten)
 *   ookCirkels  bij sensorArmatuur: óók de drie cirkels op DLX_AUX (dezelfde sensor twee keer getekend)
 *   downlights  dertig ronde armaturen van 160 mm (index 6, 32-hoeken) op een eigen laag, in Hal B
 *   maximusNaam de naam van de Maximus in de tabel (standaard 'Pragmalux MAXIMUS Opbouw Noodverlichting')
 *   gebouw      elke laag met het gebouw in de naam (DLX_BLD2_LUM 1, DLX_BLD2_CONT, …), zoals
 *               DIALux schrijft bij een project met meer dan één gebouw
 *   overig      twee armaturen die geen module, Maximus of sensor zijn: een Hermes van 1500 mm
 *               (index 4, 1000480) in de rij van L1 achter module 5, en een PICTO (index 5,
 *               1005102, 300 x 150) in de eerste tussenruimte van L1
 *   sensorArmatuur  de sensoren niet als cirkel op DLX_AUX maar als armatuur: index 3
 *               "BEG sensor" (artikel Special) in de armaturenlijst, een vierkant van 90 mm op
 *               de drie middelpunten, en alle armaturen op één laag DLX_LUM zonder nummer
 *               (zoals de export van 16-12-2026)
 *   tussenmuur  twee modules op de hoogte van de tweede rij, maar in Hal B, met L4:
 *               de wand tussen de hallen splitst de rij
 *   tweeLabels  Hal B breder (tot 31 m) met een rij van 2 + 2 modules en een gat
 *               ertussen, L4 bij het eerste deel en L5 bij het tweede: twee lijnen
 *   uo          de tweede rij als UO-modules van 2039 mm (index 3, 3030-UO-L-DA)
 *   nood        module 2 en 4 van L1 als noodmodule (index 3, 4090-L-HO-NA)
 *   losseRij    een rij van 2 modules buiten de hallen met alleen links een wand
 *   lang        L1 met 15 modules in een Hal A van 44,7 m: met plug & play past het niet (teveel)
 *   verreWand   Hal A 8 m langer naar rechts (22,9 m) zonder dat L1 langer wordt: de wand in de
 *               as van L1 ligt 8,6 m voorbij de laatste module, en geen rij ernaast eindigt
 *               eerder (de tweede rij eindigt op haar losse wand, vóór het eind van L1); Hal B,
 *               L3 en de namen schuiven mee
 *   verreLinks  hetzelfde naar links: Hal A begint 8 m eerder (x -8000), de wand in de as van L1
 *               en van de tweede rij ligt 8,7 m vóór hun eerste module
 *   verreL3     Hal B 8 m hoger (y0 -8000): de onderwand in de as van L3 ligt 10,8 m onder de
 *               laatste module (een verticale rij met een verre wand)
 *   lVorm       Hal A als L (zoals de Werkplaats van 16-12-2026): de poot van 8 m breed loopt
 *               rechts door op de hoogte van L1 (y 4000-8000, tot 22,9 m), de tweede rij krijgt
 *               dezelfde vijf modules als L1 en haar wand op 14,9 m, de losse wand vervalt; met
 *               lVorm:'links' ligt de poot links (x -8000 tot 0), de wand van de tweede rij op 0
 *               lVorm:'beide' heeft een poot aan beide kanten (een T: x -8000 tot 22,9 m)
 *   stubOp      de x van de losse wand (standaard 12500): 12844 is precies DXF_WAND_VER voorbij
 *               de tweede rij, 12845 één mm meer
 *   l1, rij2    de x van de modules van L1 en van de tweede rij (in plaats van de standaard; na
 *               lVorm, dus met lVorm en l1 houdt de tweede rij de vijf modules)
 *   losseWand   bij losseRij: de x van haar wand links (standaard 1000)
 *   halA, halB  maten van de hallen die de standaard vervangen ({x1:16000, y1:12000}), vóór lVorm
 *   schuin      {links:mm, rechts:mm}: de linker- of rechterwand van Hal A loopt zoveel scheef
 *               naar buiten (boven verder dan onder), dus niet meer loodrecht op de rijen (niet
 *               met lVorm true of 'beide'; met 'links' alleen rechts)
 *   rijen       extra rijen modules zonder nummer: [{y, xs}] liggend, [{x, ys}] staand
 *   wanden      extra wandstukken [[x0, y0, x1, y1], …] op DLX_CONT
 *   nummers     extra nummers op DLX_TXT: [{x, y, t}] (letterhoogte 1208, zoals DIALux; x, y
 *               het invoegpunt linksonder)
 *   tweedeLijst twee gebouwen, zoals de DXF van de gebruiker van 18-12-2026: alles op de lagen
 *               van gebouw 0 (DLX_BLD0_…), en twee Skylines van 1500 x 100 mm (index 7,
 *               1027838-P) liggend onder in Hal B, 400 mm uit elkaar, op DLX_BLD1_LUM 1 (DIALux
 *               telt de lagen per gebouw opnieuw: het laagnummer is niet de index) met hun regel
 *               in een tweede armaturenlijst ("Armaturenlijst (Kantoor, Etage 1)" op
 *               DLX_BLD1_LUMKEY): DIALux schrijft een lijst per gebouw en etage, met de indexen
 *               doorgenummerd
 *   zonderIdx   bij tweedeLijst: de Skylines zonder hun indexnummer
 *   geenIdx     geen enkel indexnummer (DLX_LUMKEY_IDX): de tool heeft dan alleen het nummer van
 *               de laag (DLX_LUM n), en dat is de index alleen bij één gebouw met één lijst
 *   tweedeGebouw  een tweede gebouw met alleen een wandstuk ver weg (DLX_BLD1_CONT), alles
 *               verder op de lagen van gebouw 0: twee gebouwen met één armaturenlijst
 *   dubbeleIndex  true: de tweede armaturenlijst geeft ook index 2 (de Maximus), met een ander
 *               artikel (de PICTO 1005102); 'zelfde': de tweede lijst geeft index 1 met hetzelfde
 *               artikel (4090-L-HO, dezelfde module in twee gebouwen); 'eenLijst': de eerste lijst
 *               zelf geeft index 2 nog eens, als de PICTO
 *   zonderRij   een armatuur van 1528 x 65 (index 8) liggend onder in Hal B op laag DLX_LUM 1 en
 *               een van 320 x 170 (index 9) in de derde tussenruimte van L1 (positie 6) op laag
 *               DLX_LUM 2, allebei met een index die in geen armaturenlijst staat (het laagnummer
 *               zou ze een module en een Maximus maken: het nummer bij de hoek gaat voor)
 *   zonderTabel geen armaturenlijst: de tool herkent de module en de Maximus dan op hun lengte
 */
export const PROEF_DXF = {
  halA:{x0:0, y0:0, x1:14900, y1:8000}, halB:{x0:16000, y0:0, x1:24000, y1:8000},
  stub:{x:12500, y0:0, y1:3000},                      /* de losse wand die alleen de tweede rij kruist (2,7 m voorbij haar laatste module: binnen DXF_WAND_VER; tot 16-12-2026 op 14,5 m, maar 4,7 m voorbij de rij is sindsdien 'ver') */
  l1:{y:6000, xs:[700, 3716, 6732, 9748, 12764]},      /* steek 3016: 1528 + 1488 */
  rij2:{y:2000, xs:[700, 3716, 8260]},                 /* tussenruimtes 1488 en 3016 */
  l3:{x:20000, ys:[7300, 4284]},                       /* de bovenkant van elke module, naar beneden */
  maximus:{x:5600, y:6000},                            /* in de tweede tussenruimte van L1 (positie 4) */
  maximus2:{x:5050, y:1940},                           /* over het eind van module 2 van de tweede rij, 60 mm lager */
  sensoren:[{x:2900, y:6050, r:5000}, {x:5700, y:6000, r:5000}, {x:10512, y:5990, r:5200}],   /* L1: tussenruimte 1, op de Maximus, en midden op module 4 */
  naamA:{tekst:'Hal A (1.50 W/m²)', x:7950, y:3850, h:300},  /* het midden 1,9 m rechts van het zwaartepunt (7450, 4000): verder dan de naam van het vlak */
  vlak:{x0:8000, y0:3300, x1:10000, y1:3700, naam:'Werkvlak A'},    /* de naam van het vlak staat 1,8 m van het zwaartepunt: dichterbij dan de naam van de ruimte */
  naamB:{tekst:'Hal B', x:20000 - 500, y:3850, h:300},
};
let F = 1;  /* de eenheid: 1 (mm), 10 (cm) of 1000 (m) — zie de optie eenheid */
function p(code, waarde){ if(F !== 1 && /^(10|20|11|21|40)$/.test(code) && isFinite(Number(waarde))) waarde = Number(waarde) / F; return (code.length < 3 ? ' '.repeat(3 - code.length) : '') + code + '\r\n' + waarde + '\r\n'; }
function vertex(laag, x, y){ return p('0', 'VERTEX') + p('8', laag) + p('10', x) + p('20', y) + p('30', '0.0'); }
function polyline(laag, punten, gesloten){ return p('0', 'POLYLINE') + p('8', laag) + p('66', '1') + p('70', gesloten ? '1' : '0') + punten.map(q => vertex(laag, q[0], q[1])).join('') + p('0', 'SEQEND'); }
function rechthoek(laag, x0, y0, x1, y1){ return polyline(laag, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true); }
function tekst(laag, x, y, h, t){ return p('0', 'TEXT') + p('8', laag) + p('10', x) + p('20', y) + p('30', '0.0') + p('40', h) + p('1', t); }
/* een module: de buitenlijn 1528 x 65 en de binnenlijn 1435 x 61, het indexnummer op de hoek rechtsonder */
function module(x, y, verticaal, index, lang){
  const i = index || '1', L = lang || 1528, laag = 'DLX_LUM ' + i;
  if(!verticaal) return rechthoek(laag, x, y - 32.5, x + L, y + 32.5) + rechthoek(laag, x + 46.5, y - 30.5, x + L - 46.5, y + 30.5) + tekst('DLX_LUMKEY_IDX', x + L, y - 32.5, 180, i);
  return rechthoek(laag, x - 32.5, y - L, x + 32.5, y) + rechthoek(laag, x - 30.5, y - L + 46.5, x + 30.5, y - 46.5) + tekst('DLX_LUMKEY_IDX', x + 32.5, y - L, 180, i);
}
function armatuur(x, y, w, h, index){ return rechthoek('DLX_LUM ' + index, x - w / 2, y - h / 2, x + w / 2, y + h / 2) + tekst('DLX_LUMKEY_IDX', x + w / 2, y - h / 2, 180, index); }
function maximus(x, y){ return rechthoek('DLX_LUM 2', x - 160, y - 85, x + 160, y + 85) + tekst('DLX_LUMKEY_IDX', x + 160, y + 85, 180, '2'); }
/* een sensor als armatuur: een vierkant van 90 mm met een binnenlijn van 70, het indexnummer 3 op de hoek */
function sensorArmatuur(x, y){ return rechthoek('DLX_LUM 3', x - 45, y - 45, x + 45, y + 45) + rechthoek('DLX_LUM 3', x - 35, y - 35, x + 35, y + 35) + tekst('DLX_LUMKEY_IDX', x + 45, y - 45, 180, '3'); }
function cirkel(x, y, r, n){ const q = []; for(let i = 0; i < n; i++) q.push([x + r * Math.cos(2 * Math.PI * i / n), y + r * Math.sin(2 * Math.PI * i / n)]); return polyline('DLX_AUX', q, false) + polyline('DLX_AUX', [q[n - 1], q[0]], false); }
function wand(a, b){ return polyline('DLX_CONT', [a, b], false); }
function cel(t){ return p('171', '1') + p('172', '0') + p('301', 'CELL_VALUE') + p('93', '6') + p('90', '4') + p('1', t) + p('94', '0') + p('300', '') + p('302', t) + p('304', 'ACVALUE_END'); }
function tabel(laag, rijen, nr){
  return p('0', 'ACAD_TABLE') + p('8', laag) + p('100', 'AcDbBlockReference') + p('2', '*T' + (nr || 1)) + p('10', '30000') + p('20', String(9000 - 5000 * ((nr || 1) - 1))) + p('30', '0.0')
    + p('100', 'AcDbTable') + p('90', '22') + p('91', String(rijen.length)) + p('92', String(rijen[0].length)) + rijen.map(r => r.map(cel).join('')).join('');
}
export function maakProefDxf(opties){
  const o = opties || {};
  F = o.eenheid === 'm' ? 1000 : o.eenheid === 'cm' ? 10 : 1;
  const D = JSON.parse(JSON.stringify(PROEF_DXF));
  if(o.lang){ D.halA.x1 = 44700; D.l1.xs = Array.from({length:15}, (_, k) => 700 + 3016 * k); D.naamA.x = 21000; D.halB.x0 += 30000; D.halB.x1 += 30000; D.l3.x += 30000; D.naamB.x += 30000; }
  if(o.tweeLabels) D.halB.x1 = 31000;
  if(o.uo) D.stub.x = 14400;   /* de UO-rij eindigt op 11,4 m: de losse wand 3,0 m verder (binnen DXF_WAND_VER), 9 BU */
  if(o.halA) Object.assign(D.halA, o.halA);
  if(o.halB) Object.assign(D.halB, o.halB);
  if(o.verreWand){ D.halA.x1 += 8000; D.naamA.x += 4000; D.halB.x0 += 8000; D.halB.x1 += 8000; D.l3.x += 8000; D.naamB.x += 8000; }
  if(o.verreLinks){ D.halA.x0 -= 8000; D.naamA.x -= 4000; }
  if(o.verreL3){ D.halB.y0 -= 8000; D.naamB.y -= 4000; }
  if(o.stubOp) D.stub.x = o.stubOp;
  let poot = null;   /* de L-vormige Hal A: de poot [x0, x1] op de hoogte van L1 (y 4000-8000) */
  if(o.lVorm === 'beide'){ poot = [-8000, D.halA.x1 + 8000]; D.stub = null; D.rij2.xs = D.l1.xs.slice(); D.halB.x0 += 8000; D.halB.x1 += 8000; D.l3.x += 8000; D.naamB.x += 8000; }
  else if(o.lVorm === 'links'){ poot = [-8000, 0]; D.naamA.x -= 3500; D.stub = null; D.rij2.xs = D.l1.xs.slice(); }
  else if(o.lVorm){ poot = [D.halA.x1, D.halA.x1 + 8000]; D.naamA.x += 2000; D.stub = null; D.rij2.xs = D.l1.xs.slice(); D.halB.x0 += 8000; D.halB.x1 += 8000; D.l3.x += 8000; D.naamB.x += 8000; }
  /* na lVorm (die geeft de tweede rij de modules van L1): zo kan L1 korter zijn dan de rij ernaast */
  if(o.l1) D.l1.xs = o.l1.slice();
  if(o.rij2) D.rij2.xs = o.rij2.slice();
  let e = '';
  /* Hal A: elk wandstuk twee keer; de bovenwand als LWPOLYLINE, de onderwand als LINE */
  const A = D.halA;
  const sL = (o.schuin && o.schuin.links) || 0, sR = (o.schuin && o.schuin.rechts) || 0;
  if(poot){
    /* de L: zes wandstukken, elk twee keer; de poot op y 4000-8000 rechts (of links) van de romp */
    const yP = 4000, pts = poot[0] < A.x0 && poot[1] > A.x1
      ? [[poot[0], yP], [A.x0, yP], [A.x0, A.y0], [A.x1, A.y0], [A.x1, yP], [poot[1], yP], [poot[1], A.y1], [poot[0], A.y1]]
      : poot[0] < A.x0
      ? [[poot[0], yP], [A.x0, yP], [A.x0, A.y0], [A.x1, A.y0], [A.x1 + sR, A.y1], [poot[0], A.y1]]
      : [[A.x0, A.y0], [A.x1, A.y0], [A.x1, yP], [poot[1], yP], [poot[1], A.y1], [A.x0, A.y1]];
    pts.forEach((q, k) => { const r = pts[(k + 1) % pts.length]; e += wand(q, r) + wand(r, q); });
  } else {
  e += wand([A.x0, A.y0], [A.x0 - sL, A.y1]) + wand([A.x0, A.y0], [A.x0 - sL, A.y1]);
  e += wand([A.x1, A.y0], [A.x1 + sR, A.y1]) + wand([A.x1 + sR, A.y1], [A.x1, A.y0]);
  e += p('0', 'LWPOLYLINE') + p('8', 'DLX_CONT') + p('90', '2') + p('70', '0') + p('10', A.x0 - sL) + p('20', A.y1) + p('10', A.x1 + sR) + p('20', A.y1);
  e += p('0', 'LINE') + p('8', 'DLX_CONT') + p('10', A.x0) + p('20', A.y0) + p('30', '0.0') + p('11', A.x1) + p('21', A.y0) + p('31', '0.0');
  }
  if(D.stub) e += wand([D.stub.x, D.stub.y0], [D.stub.x, D.stub.y1]);
  if(o.tweedeGebouw) e += polyline('§CONT', [[60000, 0], [61000, 0]], false);
  /* Hal B: drie wanden los, de rechterwand uit het blok MUUR */
  const B = D.halB;
  e += wand([B.x0, B.y0], [B.x0, B.y1]) + wand([B.x0, B.y1], [B.x1, B.y1]) + wand([B.x0, B.y0], [B.x1, B.y0]);
  e += p('0', 'INSERT') + p('8', 'DLX_CONT') + p('2', 'DEEL') + p('10', B.x1) + p('20', B.y0) + p('30', '0.0');
  (o.wanden || []).forEach(w => { e += wand([w[0], w[1]], [w[2], w[3]]); });
  /* de rijen */
  if(!o.zonderArmaturen){
  D.l1.xs.forEach((x, k) => { e += module(x, D.l1.y, false, o.nood && (k === 1 || k === 3) ? '3' : '1'); });
  if(o.uo) [700, 4267, 9362].forEach(x => { e += module(x, D.rij2.y, false, '3', 2039); });
  else D.rij2.xs.forEach(x => { e += module(x, D.rij2.y, false); });
  D.l3.ys.forEach(y => { e += module(D.l3.x, y, true); });
  (o.rijen || []).forEach(r => { if(r.xs) r.xs.forEach(x => { e += module(x, r.y, false); }); else r.ys.forEach(y => { e += module(r.x, y, true); }); });
  if(o.tussenmuur){ [16700, 19716].forEach(x => { e += module(x, D.rij2.y, false); }); e += tekst('DLX_TXT', B.x0 + 200, D.rij2.y + 500, 1812, 'L4'); }
  if(o.tweeLabels){ [16700, 19716, 26000, 29016].forEach(x => { e += module(x, D.rij2.y, false); }); e += tekst('DLX_TXT', B.x0 + 200, D.rij2.y + 500, 1812, 'L4') + tekst('DLX_TXT', 25300, D.rij2.y + 500, 1812, 'L5'); }
  if(o.losseRij){ [2000, 5016].forEach(x => { e += module(x, -3000, false); }); const xw = o.losseWand != null ? o.losseWand : 1000; e += wand([xw, -3500], [xw, -2500]); }
  e += maximus(D.maximus.x, D.maximus.y) + maximus(D.maximus2.x, D.maximus2.y);
  if(o.downlights) for(let i = 0; i < 30; i++){ const x = B.x0 + 1000 + (i % 6) * 1000, y = B.y1 - 1000 - Math.floor(i / 6) * 1000, q = []; for(let j = 0; j < 32; j++) q.push([x + 80 * Math.cos(2 * Math.PI * j / 32), y + 80 * Math.sin(2 * Math.PI * j / 32)]); e += polyline('DLX_LUM 6', q, true) + tekst('DLX_LUMKEY_IDX', x + 80, y - 80, 180, '6'); }
  if(o.overig) e += armatuur(D.l1.xs[4] + 1528 + 1200, D.l1.y, 1500, 100, '4') + armatuur(2200, D.l1.y, 300, 150, '5');
  /* '§' wordt aan het eind DLX_BLD1_ (het tweede gebouw), DLX_ wordt DLX_BLD0_ */
  if(o.tweedeLijst) [B.x0 + 1200, B.x0 + 3100].forEach(x => { e += rechthoek('§LUM 1', x - 750, 950, x + 750, 1050) + (o.zonderIdx ? '' : tekst('§LUMKEY_IDX', x + 750, 950, 180, '7')); });
  if(o.zonderRij){ const xm = (D.l1.xs[2] + 1528 + D.l1.xs[3]) / 2; e += rechthoek('DLX_LUM 1', B.x0 + 1000, 1000 - 32.5, B.x0 + 2528, 1000 + 32.5) + tekst('DLX_LUMKEY_IDX', B.x0 + 2528, 1000 - 32.5, 180, '8') + rechthoek('DLX_LUM 2', xm - 160, D.l1.y - 85, xm + 160, D.l1.y + 85) + tekst('DLX_LUMKEY_IDX', xm + 160, D.l1.y - 85, 180, '9'); }
  if(o.sensorArmatuur) D.sensoren.forEach(c => { e += sensorArmatuur(c.x, c.y); });
  if(!o.sensorArmatuur || o.ookCirkels) if(!o.zonderAux){
    e += cirkel(D.sensoren[0].x, D.sensoren[0].y, D.sensoren[0].r, 32) + cirkel(D.sensoren[1].x, D.sensoren[1].y, D.sensoren[1].r, 48);
    e += p('0', 'CIRCLE') + p('8', 'DLX_AUX') + p('10', D.sensoren[2].x) + p('20', D.sensoren[2].y) + p('30', '0.0') + p('40', D.sensoren[2].r);
  }
  }
  /* de nummers, de namen en het berekeningsvlak; L3 met een uitlijnpunt (72/73 met 11/21,
     de 10/20 wijzen dan ergens anders heen), de naam van Hal B als MTEXT met codes */
  e += tekst('DLX_TXT', -2500, D.l1.y - 500, 1812, 'L1');
  (o.nummers || []).forEach(n => { e += tekst('DLX_TXT', n.x, n.y, 1208, n.t); });
  e += p('0', 'TEXT') + p('8', 'DLX_TXT') + p('10', '99999') + p('20', '99999') + p('30', '0.0') + p('40', 1812) + p('1', o.labelL3 || 'L3') + p('72', '1') + p('73', '0') + p('11', D.l3.x - 2000 + 1000) + p('21', B.y1 + 500) + p('31', '0.0');
  e += tekst('DLX_DESC', D.naamA.x, D.naamA.y, D.naamA.h, D.naamA.tekst);
  e += p('0', 'MTEXT') + p('8', 'DLX_DESC') + p('10', D.naamB.x) + p('20', D.naamB.y) + p('30', '0.0') + p('40', D.naamB.h) + p('1', '{\\fArial|b0|i0;Hal} B\\P');
  /* het berekeningsvlak als vier losse stukken, zoals DIALux het tekent */
  const V = D.vlak;
  [[[V.x0, V.y0], [V.x1, V.y0]], [[V.x1, V.y0], [V.x1, V.y1]], [[V.x1, V.y1], [V.x0, V.y1]], [[V.x0, V.y1], [V.x0, V.y0]]].forEach(([a, b]) => { e += polyline('DLX_CALC', [a, b], false); });
  e += tekst('DLX_DESC', D.vlak.x0 + 400, D.vlak.y0 + 50, 300, D.vlak.naam);
  if(!o.zonderTabel) e += tabel('DLX_LUMKEY', [['Armaturenlijst (Gebouw 1, Etage 1)', '', '', '', ''], ['Index', 'Fabrikant', 'Artikelnaam', 'Artikelnummer', 'Aantal'],
    ['1', 'PRAGMALUX', 'PRX LED module HO 1528mm', o.tabelCode || '4090-L-HO', '10'], ['2', 'PRAGMALUX', o.maximusNaam || 'Pragmalux MAXIMUS Opbouw Noodverlichting', '1027791', '2']]
    .concat(o.uo ? [['3', 'PRAGMALUX', 'PRX LED module UO 2039mm', '3030-UO-L-DA', '3']] : o.nood ? [['3', 'PRAGMALUX', 'PRX LED module HO nood', '4090-L-HO-NA', '2']] : o.sensorArmatuur ? [['3', 'PRAGMALUX', 'BEG sensor', 'Special', '3']] : []).concat(o.overig ? [['4', 'PRAGMALUX', 'LED Waterproof Hermes IP66 30-53W', '1000480', '1'], ['5', 'PRAGMALUX', 'Pragmalux PICTO Opbouw Noodverlichting IP65 3W', '1005102', '1']] : []).concat(o.downlights ? [['6', 'PRAGMALUX', 'Downlight rond 160', 'DL-160', '30']] : [])
    .concat(o.dubbeleIndex === 'eenLijst' ? [['2', 'PRAGMALUX', 'Pragmalux PICTO Opbouw Noodverlichting IP65 3W', '1005102', '2']] : []));
  if(o.tweedeLijst || (o.dubbeleIndex && o.dubbeleIndex !== 'eenLijst')) e += tabel(o.tweedeLijst ? '§LUMKEY' : 'DLX_LUMKEY', [['Armaturenlijst (Kantoor, Etage 1)', '', '', '', ''], ['Index', 'Fabrikant', 'Artikelnaam', 'Artikelnummer', 'Aantal']]
    .concat(o.tweedeLijst ? [['7', 'PRAGMALUX', 'Pragmalux Skyline 1,5m 12.5-44W 1700-6250lm 2CCT prisma', '1027838-P', '2']] : [])
    .concat(o.dubbeleIndex === 'zelfde' ? [['1', 'PRAGMALUX', 'PRX LED module HO 1528mm', '4090-L-HO', '4']] : o.dubbeleIndex === true ? [['2', 'PRAGMALUX', 'Pragmalux PICTO Opbouw Noodverlichting IP65 3W', '1005102', '2']] : []), 2);
  const lagen = ['0', 'DLX_LUM 1', 'DLX_LUM 2', 'DLX_LUMKEY_IDX', 'DLX_LUMKEY', 'DLX_TXT', 'DLX_DESC', 'DLX_CONT', 'DLX_CALC'].concat(o.zonderAux || (o.sensorArmatuur && !o.ookCirkels) ? [] : ['DLX_AUX']).concat(o.uo || o.nood || o.sensorArmatuur ? ['DLX_LUM 3'] : []).concat(o.overig ? ['DLX_LUM 4', 'DLX_LUM 5'] : []).concat(o.downlights ? ['DLX_LUM 6'] : []).concat(o.tweedeLijst ? ['§LUM 1', '§LUMKEY_IDX', '§LUMKEY'] : []).concat(o.tweedeGebouw ? ['§CONT'] : []);
  const uit = p('0', 'SECTION') + p('2', 'HEADER') + p('9', '$ACADVER') + p('1', 'AC1032') + p('9', '$INSUNITS') + p('70', '1') + p('0', 'ENDSEC')
    + p('0', 'SECTION') + p('2', 'TABLES') + p('0', 'TABLE') + p('2', 'LAYER') + [...new Set(lagen.map(l => o.sensorArmatuur ? l.replace(/^DLX_LUM \d+$/, 'DLX_LUM') : l))].map(l => p('0', 'LAYER') + p('2', l)).join('') + p('0', 'ENDTAB') + p('0', 'ENDSEC')
    + p('0', 'SECTION') + p('2', 'BLOCKS') + p('0', 'BLOCK') + p('8', '0') + p('2', 'MUUR') + p('10', '0.0') + p('20', '0.0') + p('30', '0.0')
    + p('0', 'LINE') + p('8', '0') + p('10', '0.0') + p('20', '0.0') + p('30', '0.0') + p('11', '0.0') + p('21', String(B.y1 - B.y0)) + p('31', '0.0') + p('0', 'ENDBLK')
    + p('0', 'BLOCK') + p('8', '0') + p('2', 'DEEL') + p('10', '0.0') + p('20', '0.0') + p('30', '0.0') + p('0', 'INSERT') + p('8', '0') + p('2', 'MUUR') + p('10', '0.0') + p('20', '0.0') + p('30', '0.0') + p('0', 'ENDBLK') + p('0', 'ENDSEC')
    + p('0', 'SECTION') + p('2', 'ENTITIES') + e + p('0', 'ENDSEC') + p('0', 'EOF');
  F = 1;
  /* alle armaturen op één laag DLX_LUM zonder nummer (de export van 16-12-2026) */
  const uit1 = o.sensorArmatuur ? uit.replace(/DLX_LUM \d+/g, 'DLX_LUM') : uit;
  const uit2 = o.geenIdx ? uit1.replace(/DLX_LUMKEY_IDX/g, 'DLX_GEEN_IDX') : uit1;
  if(o.tweedeLijst || o.tweedeGebouw) return uit2.replace(/DLX_/g, 'DLX_BLD0_').replace(/§/g, 'DLX_BLD1_');
  return o.gebouw ? uit2.replace(/DLX_/g, 'DLX_BLD' + o.gebouw + '_') : uit2;
}
