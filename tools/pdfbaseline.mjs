/* Vangnet voor de refactor: opent elke tool in headless Chromium, laat hem een PDF
   maken, vangt de blob op en schrijft de bytes weg. Draai voor en na de refactor. */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
/* Zie tools/LEESMIJ-pdf-controle.md voor het gebruik. */
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const UIT = process.argv[2];
mkdirSync(UIT, { recursive: true });

const HOOK = () => {
  window.__blobs = [];
  const orig = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (b) => { window.__blobs.push(b); return orig(b); };
  window.__pak = async () => {
    const b = window.__blobs[window.__blobs.length - 1];
    if (!b) return null;
    const buf = new Uint8Array(await b.arrayBuffer());
    let bin = ''; const CH = 0x8000;
    for (let i = 0; i < buf.length; i += CH) bin += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
    return btoa(bin);
  };
};

function normaliseer(buf) {
  let s = Buffer.from(buf).toString('latin1');
  s = s.replace(/\/CreationDate\s*\(D:[^)]*\)/g, '/CreationDate (D:X)')
       .replace(/\/ModDate\s*\(D:[^)]*\)/g, '/ModDate (D:X)')
       .replace(/\/ID\s*\[\s*<[^>]*>\s*<[^>]*>\s*\]/g, '/ID [<X><X>]');
  return Buffer.from(s, 'latin1');
}

const ALLEEN = process.env.ALLEEN;
const bandrasterProject = async (page) => page.evaluate(() => {
  Object.assign(P.project, {nr:'P.12551', naam:'Kantoor Klant BV', inst:'Installateur BV', datum:'2026-11-19', rfqNr:'1',
    fabrikant:'Fabrikant BV', contact:'Binnendienst'});
  /* de RFQ-datum is de dag van exporteren: vastzetten, anders verschilt elke vergelijking op een andere dag */
  window.vandaag = () => '2026-11-24';
  const maak = (aantal, sturing, extra) => {
    const c = leegConcept();
    Object.assign(c.oud, {lengte:'1500', breedte:'100', hoogte:'30', plafondtype:'Lay-On Ceiling', montage:'Inleg',
      kleurtemp:'4000K', cri:'80+', lichtbron:'TL8-36W', aantalLb:'1', optiek:OPTIEK_OUD[0].naam, kleur:'Wit (RAL 9016)',
      sturing, aantal:String(aantal), nood:'Geen', sensor:'Nee', plenum:'Nee'}, extra || {});
    c.nieuw.basis = 'Optic'; c.nieuw.optiek = 'Microprismatisch UGR<19'; c.nieuw.ip = 'IP44';
    c.bestekcode = 'V-' + aantal;
    stelAansluitingVoor(c, 'links');
    return c;
  };
  P.posities.push(maak(8, 'DALI'), maak(26, 'Aan-Uit'), maak(6, 'Aan-Uit', {plafondtype:'Hook-Over Metal Ceiling',
    nood:'Decentraal', noodTest:'Autotest', noodDuur:'3 uur', noodDali:'Ja',
    sensor:'Ja', sensorPlaats:'Geïntegreerd', sensorVerbinding:'Bedraad', sensorSoort:'Beweging + daglicht',
    plenum:'Ja', plenumSoort:'Standaard', plenumZijde:'Beide kanten', plenumMaat:'100 x 50',
    extras:'Opmerking van de binnendienst over deze positie'}));
  P.concept = kloon(P.posities[2]);
  tekenAlles();
});
const SCENARIOS = [
  /* Niet meteen ?demo=pdf: eerst de datum vastzetten, anders zet het voorblad die
     van vandaag en verschilt elke vergelijking die op een andere dag gedraaid is. */
  { naam: 'railconfigurator', url: 'index.html?demo', knop: '#c2Preview',
    start: async (page) => page.evaluate(() => {
      const d = document.getElementById('c2Datum');
      d.value = '2026-01-15'; d.dispatchEvent(new Event('input', { bubbles: true }));
    }) },
  { naam: 'armaturenboek', url: 'armaturenboek.html', knop: '#abPreview',
    start: async (page) => page.evaluate(() => {
      st.proj = 'Testproject'; st.projNr = 'P-001'; st.installateur = 'Installateur BV'; st.datum = '2026-08-20';
      const zet = (id, aand, naam, code, q) => { const a = st.armaturen[id]; a.aanduiding = aand; a.name = naam; a.code = code; a.qty = q; a.groep = ''; };
      zet('arm01', 'CODE A', 'Punto 15W 3000K wit', '2001111', 8);
      zet('arm02', 'CODE B', 'Dio 12W wit', '2002222', 6);
      document.getElementById('abProj').value = st.proj;
      document.getElementById('abProjNr').value = st.projNr;
      buildArmList(); updateSummary();
    }) },
  /* het voorbeeld uit het werkboek van de binnendienst; ?demo zet de datum zelf vast */
  { naam: 'lichtlijn', url: 'lichtlijn.html?demo', knop: '#llPreview' },
  /* Een DLC-special met het voorbeeld van inside sales en twee getekende foto's (een
     verloop op een canvas, dus elke keer dezelfde bytes): de tabel, de omschrijving en
     het fotoraster in een keer. */
  { naam: 'dlc', url: 'dlc.html', knop: '#btnPdf',
    start: async (page) => page.evaluate(() => {
      const foto = (b, h, kleur) => {
        const c = document.createElement('canvas'); c.width = b; c.height = h;
        const ctx = c.getContext('2d'), g = ctx.createLinearGradient(0, 0, b, h);
        g.addColorStop(0, kleur); g.addColorStop(1, '#ffffff'); ctx.fillStyle = g; ctx.fillRect(0, 0, b, h);
        return c.toDataURL('image/jpeg', 0.8);
      };
      S.titelDun = 'Norma Track';
      Object.entries({merk: 'Voorbeeld', ip: 'IP 20', ik: '02', wattage: '15 W', lumen: '1500 lm', kelvin: '3000 K',
        ugr: '<19', lengte: '300', breedte: '600', hoogte: '60'}).forEach(([k, w]) => { S.velden[k].w = w; });
      S.hoofdfoto = foto(800, 600, '#3E8EDE'); S.toepassing = foto(900, 600, '#888888');
      tekenPaneel(); plan();
    }) },
  /* De bandrastertool, december 2026: de RFQ als liggende tabel en het productblad van
     de eerste positie. Drie posities naar de schets van de gebruiker: DALI met GST18i5,
     Aan-Uit met GST18i3, en een volle regel (special plafond, nood, sensor, plenum aan
     beide kanten, opmerking) die de kolommen laat breken. */
  { naam: 'bandrasters-rfq', url: 'bandrasters.html', knop: '#knRfqPdf', start: bandrasterProject },
  { naam: 'bandrasters-blad', url: 'bandrasters.html', knop: '#knProductblad', start: bandrasterProject },
  /* een vaste familie, op naam (zie de vergelijker hieronder voor het waarom) */
  { naam: 'presenters', url: 'presenters.html', knop: '#btnPdf',
    start: async (page) => page.evaluate(() => {
      const fam = FAMILIES.find(f => /^LED Downlight Essence$/i.test(f.naam));
      if(!fam) throw new Error('PDF-controle: familie "LED Downlight Essence" niet gevonden');
      zetFamilie(fam.id);
    }) },
  { naam: 'vergelijker', url: 'vergelijking.html', knop: '#btnPdf',
    start: async (page) => page.evaluate(() => {
      S.project = { nr: 'P-001', naam: 'Testproject', inst: 'Installateur BV', datum: '2026-08-20', lagen: ['BG'], type: 'nieuwbouw' };
      /* Een vaste familie, niet families[0]: die verschuift zodra er data bij
         komt, en dan vergelijk je twee PDF's over twee verschillende armaturen.
         Op de naam en niet op het id, want dat verschuift mee met een
         hernoeming - en luid stuk als hij er niet is, want stil terugvallen op
         een andere familie levert precies het verwarrende verschil op dat deze
         controle hoort te vangen. */
      const fam = DATA.families.find(f => /^LED Downlight Essence$/i.test(f.naam));
      if(!fam) throw new Error('PDF-controle: familie "LED Downlight Essence" niet gevonden');
      const v = fam.varianten[0];
      const p = nieuwePositie('A');
      p.familieId = fam.id; p.artikelcode = v.artikelcode; p.aantallen = { BG: 10 };
      p.ref = { leverancier: 'Referentie BV', type: 'REF-1', artikelnummer: '12345',
                omschrijving: 'Referentie-armatuur', toepassing: 'Kantoor', vermogen: '20W',
                cct: '4000K', lumen: '2000lm', dimbaar: 'Ja', afmetingen: '600x600' };
      S.posities = [p]; S.actief = 0;
      render();
    }) },
];

const GEKOZEN = ALLEEN ? SCENARIOS.filter(s=>s.naam===ALLEEN) : SCENARIOS;
/* De Chromium van de werkomgeving: /opt/pw-browsers/chromium wijst naar de versie die er staat.
   Hier stond chromium-1194 vast, en in een nieuwe omgeving (chromium-1243) startte er niets.
   Zonder die verwijzing kiest Playwright zelf. */
const CHROMIUM = '/opt/pw-browsers/chromium';
const browser = await chromium.launch(existsSync(CHROMIUM) ? { executablePath: CHROMIUM } : {});
const resultaten = [];
for (const sc of GEKOZEN) {
  const page = await browser.newPage();
  const fouten = [];
  page.on('console', m => { if (m.type() === 'error') fouten.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => fouten.push('pageerror: ' + e.message.slice(0, 200)));
  page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.addInitScript(HOOK);
  await page.goto('file://' + ROOT + '/' + sc.url);
  await page.waitForTimeout(800);
  try {
    if (sc.start) await sc.start(page);
    if (sc.knop) { await page.waitForTimeout(300); await page.click(sc.knop, { timeout: 15000 }); }
  } catch (e) { resultaten.push({ naam: sc.naam, fout: String(e).slice(0, 300), fouten }); await page.close(); continue; }
  let b64 = null;
  for (let i = 0; i < 120 && !b64; i++) { await page.waitForTimeout(500); b64 = await page.evaluate(() => window.__pak()); }
  if (!b64) { resultaten.push({ naam: sc.naam, fout: 'geen PDF-blob binnen 60s', fouten }); await page.close(); continue; }
  const buf = Buffer.from(b64, 'base64');
  writeFileSync(UIT + '/' + sc.naam + '.pdf', buf);
  resultaten.push({ naam: sc.naam, bytes: buf.length,
    paginas: (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length,
    hash: createHash('sha256').update(normaliseer(buf)).digest('hex').slice(0, 16), fouten });
  await page.close();
}
await browser.close();
writeFileSync(UIT + '/rapport.json', JSON.stringify(resultaten, null, 2));
for (const r of resultaten) console.log(JSON.stringify(r));
