/* De PDF lezen - gedeeld door de lichtlijn (de werktekening als vectoren) en het
   armaturenboek (de offerte als tekst).

   pdf-lib, dat elke tool al laadt voor het boek, schrijft PDF's maar leest de inhoud van
   een pagina niet: het geeft de content streams als bytes en de objecten erachter. Wat
   hier staat haalt daar de tekst uit:
     pdfOpdrachten(tekst)        de opdrachten van een content stream (operator + operanden)
     cmapTabel(tekst)            de ToUnicode-tabel van een font: code -> tekst
     pdfOpenen(bytes, L)         het document, met een Nederlandse fout als het geen PDF is,
                                 beschadigd is of beveiligd
     pdfTekstLezen(bytes, L)     alle tekst van alle pagina's, per stuk met zijn plaats
                                 en zijn breedte
     pdfTekstRegels(teksten)     die stukken als regels van cellen, van boven naar beneden
   De lichtlijn gebruikt de eerste twee in zijn eigen vectorlezer (werktekeningLezen in
   lichtlijn.html, daar stonden ze tot december 2026); de offerte-lezer (offerte-lezer.js)
   de laatste drie.

   Tekst in een PDF staat per stuk (Tj/TJ) met een lettertype, een grootte en een
   plaats in de tekstmatrix; de letters zijn codes die het font naar tekst vertaalt. De
   lezer houdt de tekstmatrix en de CTM bij (q/Q/cm, BT/Td/TD/Tm/T*), vertaalt de codes
   met de ToUnicode-tabel van het font (of, zonder die, met WinAnsi voor een gewoon
   font) en rekent de breedte van elk stuk uit met de breedtes uit het font (/Widths,
   /W), zodat twee stukken die naast elkaar staan weer één woord worden en een gat van
   een kolom breed een gat blijft.

   Een gewoon <script src>, geen module: modules laden niet vanaf schijf. De bibliotheek
   (pdf-lib) gaat als argument mee, zodat de proef in Node dezelfde code draait. De
   functies staan op het hoogste niveau, zodat tools/controleer-logica.mjs ze kan
   uitsnijden. */

/* De opdrachten van een content stream: operanden (getallen, /namen, (teksten) en <hex>
   als {bytes}, [arrays]) tot de operator erachter. Een inline image (BI … ID … EI)
   wordt overgeslagen, een commentaar ook. */
function pdfOpdrachten(tekst){
  const uit = [], st = [], stapel = [];
  const n = tekst.length;
  let i = 0;
  const wit = c => c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0';
  const delim = c => c === '(' || c === ')' || c === '<' || c === '>' || c === '[' || c === ']' || c === '{' || c === '}' || c === '/' || c === '%';
  const duw = v => { (stapel.length ? stapel[stapel.length - 1] : st).push(v); };
  while(i < n){
    const c = tekst[i];
    if(wit(c)){ i++; continue; }
    if(c === '%'){ while(i < n && tekst[i] !== '\n' && tekst[i] !== '\r') i++; continue; }
    if(c === '('){
      let diep = 1, j = i + 1; const b = [];
      while(j < n){
        let ch = tekst[j];
        if(ch === '\\'){
          ch = tekst[++j];
          if(ch === 'n') b.push(10); else if(ch === 'r') b.push(13); else if(ch === 't') b.push(9); else if(ch === 'b') b.push(8); else if(ch === 'f') b.push(12);
          else if(ch >= '0' && ch <= '7'){ let o = ch; while(o.length < 3 && tekst[j + 1] >= '0' && tekst[j + 1] <= '7') o += tekst[++j]; b.push(parseInt(o, 8) & 255); }
          else if(ch === '\r'){ if(tekst[j + 1] === '\n') j++; }
          else if(ch !== '\n' && ch != null) b.push(ch.charCodeAt(0) & 255);
          j++; continue;
        }
        if(ch === '(') diep++;
        else if(ch === ')'){ diep--; if(!diep){ j++; break; } }
        b.push(ch.charCodeAt(0) & 255); j++;
      }
      duw({bytes:b}); i = j; continue;
    }
    if(c === '<'){
      if(tekst[i + 1] === '<'){ const d = []; d.dict = true; stapel.push(d); i += 2; continue; }
      let j = i + 1, hex = '';
      while(j < n && tekst[j] !== '>'){ if(!wit(tekst[j])) hex += tekst[j]; j++; }
      if(hex.length % 2) hex += '0';
      const b = []; for(let k = 0; k < hex.length; k += 2) b.push(parseInt(hex.slice(k, k + 2), 16) || 0);
      duw({bytes:b}); i = j + 1; continue;
    }
    if(c === '>'){ if(tekst[i + 1] === '>'){ const d = stapel.pop(); if(d) duw(d); i += 2; } else i++; continue; }
    if(c === '['){ stapel.push([]); i++; continue; }
    if(c === ']'){ const a = stapel.pop(); if(a) duw(a); i++; continue; }
    if(c === '{' || c === '}'){ i++; continue; }
    if(c === '/'){ let j = i + 1; while(j < n && !wit(tekst[j]) && !delim(tekst[j])) j++; duw(tekst.slice(i, j)); i = j; continue; }
    let j = i; while(j < n && !wit(tekst[j]) && !delim(tekst[j])) j++;
    if(j === i){ i++; continue; }   /* een los leesteken dat nergens bij hoort */
    const w = tekst.slice(i, j); i = j;
    if(/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)){ duw(Number(w)); continue; }
    if(stapel.length){ duw(w); continue; }   /* true, false, null in een array of dict */
    if(w === 'BI'){ const m = /\sEI(?=\s|$)/.exec(tekst.slice(i)); i = m ? i + m.index + m[0].length : n; st.length = 0; continue; }
    uit.push({op:w, a:st.splice(0)});
  }
  return uit;
}

/* De ToUnicode-tabel van een font: code -> tekst (bfchar en bfrange). */
function cmapTabel(tekst){
  const tabel = {};
  const hexNaar = h => { let s = ''; for(let k = 0; k + 4 <= h.length; k += 4) s += String.fromCharCode(parseInt(h.slice(k, k + 4), 16)); if(h.length === 2) s = String.fromCharCode(parseInt(h, 16)); return s; };
  const re = /begin(bfchar|bfrange)([\s\S]*?)end\1/g;
  let m;
  while((m = re.exec(tekst))){
    const toks = m[2].match(/<[0-9A-Fa-f]*>|\[[^\]]*\]/g) || [];
    if(m[1] === 'bfchar'){
      for(let k = 0; k + 1 < toks.length; k += 2) tabel[parseInt(toks[k].slice(1, -1), 16)] = hexNaar(toks[k + 1].slice(1, -1));
    } else {
      for(let k = 0; k + 2 < toks.length; k += 3){
        const lo = parseInt(toks[k].slice(1, -1), 16), hi = parseInt(toks[k + 1].slice(1, -1), 16);
        if(!(hi >= lo) || hi - lo > 65535) continue;
        if(toks[k + 2][0] === '['){
          const lijst = toks[k + 2].match(/<[0-9A-Fa-f]*>/g) || [];
          lijst.forEach((h, q) => { tabel[lo + q] = hexNaar(h.slice(1, -1)); });
        } else {
          const basis = toks[k + 2].slice(1, -1);
          const eerste = parseInt(basis, 16);
          for(let code = lo; code <= hi; code++) tabel[code] = String.fromCharCode(eerste + (code - lo));
        }
      }
    }
  }
  return tabel;
}

/* WinAnsi (cp1252) boven 0x7F: wat een gewoon font zonder ToUnicode-tabel bedoelt. De
   plekken 0x80-0x9F zijn de afwijkende; vanaf 0xA0 is het Latin-1. */
const PDF_WINANSI_HOOG = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ';
/* Glyphnamen die in een /Differences kunnen staan (de letters die in een Nederlandse
   offerte voorkomen; de rest valt terug op de code zelf). */
const PDF_GLYPHNAMEN = {space:' ', exclam:'!', quotedbl:'"', numbersign:'#', dollar:'$', percent:'%', ampersand:'&', quotesingle:"'", quoteright:'’', quoteleft:'‘',
  parenleft:'(', parenright:')', asterisk:'*', plus:'+', comma:',', hyphen:'-', minus:'-', period:'.', slash:'/', colon:':', semicolon:';', less:'<', equal:'=', greater:'>',
  question:'?', at:'@', bracketleft:'[', backslash:'\\', bracketright:']', asciicircum:'^', underscore:'_', grave:'`', braceleft:'{', bar:'|', braceright:'}', asciitilde:'~',
  Euro:'€', bullet:'•', endash:'–', emdash:'—', quotedblleft:'“', quotedblright:'”', quotedblbase:'„', ellipsis:'…', degree:'°', multiply:'×', divide:'÷', registered:'®', copyright:'©', trademark:'™',
  section:'§', paragraph:'¶', periodcentered:'·', plusminus:'±', mu:'µ', onehalf:'½', onequarter:'¼', threequarters:'¾', guillemotleft:'«', guillemotright:'»', ordfeminine:'ª', ordmasculine:'º',
  Oslash:'Ø', oslash:'ø', Eacute:'É', eacute:'é', Egrave:'È', egrave:'è', Edieresis:'Ë', edieresis:'ë', Ecircumflex:'Ê', ecircumflex:'ê', Aacute:'Á', aacute:'á', Agrave:'À', agrave:'à',
  Adieresis:'Ä', adieresis:'ä', Acircumflex:'Â', acircumflex:'â', Iacute:'Í', iacute:'í', Idieresis:'Ï', idieresis:'ï', Oacute:'Ó', oacute:'ó', Odieresis:'Ö', odieresis:'ö', Ocircumflex:'Ô', ocircumflex:'ô',
  Uacute:'Ú', uacute:'ú', Udieresis:'Ü', udieresis:'ü', Ucircumflex:'Û', ucircumflex:'û', Ccedilla:'Ç', ccedilla:'ç', Ntilde:'Ñ', ntilde:'ñ', germandbls:'ß', ae:'æ', AE:'Æ', oe:'œ', OE:'Œ'};
for(let c = 0x20; c < 0x7F; c++){ const n = String.fromCharCode(c); if(/[0-9A-Za-z]/.test(n)) PDF_GLYPHNAMEN[c < 0x3A ? ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][c - 0x30] : n] = n; }

/* Eén byte van een gewoon font als tekst, zonder ToUnicode: WinAnsi. */
function pdfWinAnsi(code){
  if(code < 0x80) return String.fromCharCode(code);
  if(code < 0xA0) return PDF_WINANSI_HOOG[code - 0x80];
  return String.fromCharCode(code);
}

/* Het document openen met pdf-lib: dezelfde drie meldingen als de werktekening van de
   lichtlijn - geen PDF (geen %PDF in de eerste kilobyte), beschadigd, beveiligd
   (pdf-lib ontsleutelt niet, ook niet een PDF die zonder wachtwoord opent). */
async function pdfOpenen(bytes, L){
  let kop = ''; for(let i = 0; i < Math.min(1024, bytes.length); i++) kop += String.fromCharCode(bytes[i]);
  if(kop.indexOf('%PDF') < 0) throw new Error(bytes.length ? 'dit is geen PDF-bestand' : 'het bestand is leeg');
  let doc;
  try{ doc = await L.PDFDocument.load(bytes, {ignoreEncryption:true, updateMetadata:false}); }
  catch(e){ throw new Error('de PDF is beschadigd of kan niet worden gelezen (' + (e && e.message ? e.message : e) + ')'); }
  if(doc.isEncrypted) throw new Error('de PDF is beveiligd (tegen bewerken); vraag een onbeveiligde export of druk hem af naar PDF');
  return doc;
}

/* Alle tekst van het document: per pagina {breedte, hoogte, teksten:[{tekst, x, y, x2,
   grootte}]}, in de volgorde waarin de PDF hem tekent. x is het begin van het stuk op
   de pagina, x2 het einde (uit de breedtes van het font), y de basislijn, grootte de
   lettergrootte op de pagina. Een stuk is één (tekst) uit een Tj of TJ; wat daarvan
   woorden en regels zijn, zegt pdfTekstRegels(). */
async function pdfTekstLezen(bytes, L){
  L = L || window.PDFLib;
  const doc = await pdfOpenen(bytes, L);
  const ctx = doc.context;
  const lees = obj => obj instanceof L.PDFRef ? ctx.lookup(obj) : obj;
  const naam = n => L.PDFName.of(n);
  const getal = o => { o = lees(o); return o && typeof o.asNumber === 'function' ? o.asNumber() : (typeof o === 'number' ? o : null); };
  const streamTekst = s => {
    const st = lees(s); if(!st) return '';
    let raw = null;
    try{ raw = st instanceof L.PDFRawStream ? L.decodePDFRawStream(st).decode() : (st.getContents ? st.getContents() : null); }
    catch(e){ raw = null; }   /* een stroom die niet uitpakt (een filter dat pdf-lib niet kent): zonder die tekst verder */
    if(!raw) return '';
    let t = ''; for(let i = 0; i < raw.length; i += 8192) t += String.fromCharCode.apply(null, raw.subarray(i, i + 8192));
    return t;
  };
  const sleutel = o => o instanceof L.PDFRef ? o.toString() : null;
  /* een font: hoeveel bytes per code, de vertaling code -> tekst en de breedte per code
     (in duizendsten van de lettergrootte) */
  const fontsKlaar = new Map();
  function fontUit(ref){
    const fk = sleutel(ref);
    if(fk && fontsKlaar.has(fk)) return fontsKlaar.get(fk);
    const f = lees(ref);
    const uit = {bytes:1, tabel:null, breedtes:{}, standaard:null};
    if(fk) fontsKlaar.set(fk, uit);
    if(!f || !f.get) return uit;
    const sub = String(f.get(naam('Subtype')) || '');
    const tu = lees(f.get(naam('ToUnicode')));
    if(tu) uit.tabel = cmapTabel(streamTekst(tu));
    if(sub === '/Type0'){
      uit.bytes = 2;
      const kinderen = lees(f.get(naam('DescendantFonts')));
      const kind = kinderen && kinderen.get ? lees(kinderen.get(0)) : null;
      if(kind && kind.get){
        const dw = getal(kind.get(naam('DW')));
        uit.standaard = dw != null ? dw : 1000;
        /* /W: c [w1 w2 …] of c1 c2 w, door elkaar */
        const W = lees(kind.get(naam('W')));
        const items = W && W.asArray ? W.asArray().map(lees) : [];
        for(let i = 0; i < items.length;){
          const a = getal(items[i]);
          if(a == null){ i++; continue; }
          const b = items[i + 1];
          if(b && b.asArray){ b.asArray().forEach((w, k) => { const v = getal(w); if(v != null) uit.breedtes[a + k] = v; }); i += 2; }
          else { const b2 = getal(b), w = getal(items[i + 2]); if(b2 != null && w != null && b2 >= a && b2 - a < 65536) for(let c = a; c <= b2; c++) uit.breedtes[c] = w; i += 3; }
        }
      }
    } else {
      const eerste = getal(f.get(naam('FirstChar')));
      const breedtes = lees(f.get(naam('Widths')));
      if(eerste != null && breedtes && breedtes.asArray) breedtes.asArray().forEach((w, k) => { const v = getal(w); if(v != null) uit.breedtes[eerste + k] = v; });
      const fd = lees(f.get(naam('FontDescriptor')));
      const mw = fd && fd.get ? getal(fd.get(naam('MissingWidth'))) : null;
      uit.standaard = mw != null ? mw : (Object.keys(uit.breedtes).length ? 0 : null);
      /* een Type3-font heeft zijn eigen maat (FontMatrix); de breedtes staan daarin */
      const fm = lees(f.get(naam('FontMatrix')));
      if(sub === '/Type3' && fm && fm.asArray){ const s = getal(fm.asArray()[0]); if(s != null) Object.keys(uit.breedtes).forEach(k => { uit.breedtes[k] *= s * 1000; }); }
      /* zonder ToUnicode: WinAnsi, met de /Differences van de /Encoding erover */
      if(!uit.tabel){
        uit.tabel = {};
        for(let c = 0x20; c < 0x100; c++) uit.tabel[c] = pdfWinAnsi(c);
        const enc = lees(f.get(naam('Encoding')));
        const diff = enc && enc.get ? lees(enc.get(naam('Differences'))) : null;
        if(diff && diff.asArray){
          let code = 0;
          diff.asArray().forEach(e => {
            const n = getal(e);
            if(n != null){ code = n; return; }
            const g = String(e).replace(/^\//, '');
            const uni = /^uni([0-9A-Fa-f]{4})/.exec(g);
            const t = PDF_GLYPHNAMEN[g] != null ? PDF_GLYPHNAMEN[g] : (uni ? String.fromCharCode(parseInt(uni[1], 16)) : (g.length === 1 ? g : null));
            if(t != null) uit.tabel[code] = t;
            code++;
          });
        }
      }
    }
    return uit;
  }
  /* de breedte van een code, in duizendsten; zonder font een schatting van een halve letter */
  const breedteVan = (font, code) => {
    if(!font) return 500;
    const w = font.breedtes[code];
    if(w != null) return w;
    if(font.standaard != null) return font.standaard;
    return 500;
  };
  const bronnenKlaar = new Map(), xobjectKlaar = new Map();
  let diep = 0;
  function bronnenUit(res){
    const bk = sleutel(res);
    if(bk && bronnenKlaar.has(bk)) return bronnenKlaar.get(bk);
    const uit = {fonts:{}, xobjecten:{}};
    if(bk) bronnenKlaar.set(bk, uit);
    const r = lees(res); if(!r || !r.lookup) return uit;
    const fonts = lees(r.get(naam('Font')));
    if(fonts && fonts.entries) fonts.entries().forEach(([k, v]) => { uit.fonts[String(k)] = fontUit(v); });
    const xo = lees(r.get(naam('XObject')));
    if(xo && xo.entries && diep < 8) xo.entries().forEach(([k, v]) => {
      const xk = sleutel(v);
      if(xk && xobjectKlaar.has(xk)){ uit.xobjecten[String(k)] = xobjectKlaar.get(xk); return; }
      const x = lees(v); if(!x || !x.dict) return;
      if(String(x.dict.get(naam('Subtype')) || '') !== '/Form') return;
      const mat = lees(x.dict.get(naam('Matrix')));
      const matrix = mat && mat.asArray ? mat.asArray().map(e => { const n = getal(e); return n != null ? n : 0; }) : null;
      const xobj = {ops:null, matrix:matrix && matrix.length === 6 ? matrix : null, bronnen:null};
      if(xk) xobjectKlaar.set(xk, xobj);
      diep++;
      xobj.ops = pdfOpdrachten(streamTekst(x));
      const eigen = x.dict.get(naam('Resources'));
      xobj.bronnen = eigen ? bronnenUit(eigen) : null;
      diep--;
      uit.xobjecten[String(k)] = xobj;
    });
    return uit;
  }
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
  const pas = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const g = (a, k) => typeof a[k] === 'number' ? a[k] : 0;
  const paginas = [];
  doc.getPages().forEach(page => {
    const teksten = [];
    const inhoud = page.node.Contents();
    const stromen = inhoud instanceof L.PDFArray ? inhoud.asArray() : (inhoud ? [inhoud] : []);
    const ops = pdfOpdrachten(stromen.map(streamTekst).join('\n'));
    const bronnen = bronnenUit(page.node.Resources());
    /* de pagina kan gedraaid of verschoven zijn (/Rotate, een MediaBox die niet op 0,0
       begint): de tekst komt in de coördinaten van de pagina zoals hij staat */
    const vak = page.getMediaBox ? page.getMediaBox() : {x:0, y:0};
    let ctm0 = [1, 0, 0, 1, -(vak.x || 0), -(vak.y || 0)];
    const draai = ((page.getRotation ? page.getRotation().angle : 0) % 360 + 360) % 360;
    const W = page.getWidth(), H = page.getHeight();
    if(draai === 90) ctm0 = mul(ctm0, [0, -1, 1, 0, 0, W]);
    else if(draai === 180) ctm0 = mul(ctm0, [-1, 0, 0, -1, W, H]);
    else if(draai === 270) ctm0 = mul(ctm0, [0, 1, -1, 0, H, 0]);
    let diepte = 0;
    function loop(ops, bron, ctmStart){
      let ctm = ctmStart;
      const stapel = [];
      let tm = null, tlm = null, font = null, tfs = 0, tl = 0, tc = 0, tw = 0, th = 1, trise = 0;
      const tekstUit = delen => {
        if(!tm) return;
        delen.forEach(d => {
          if(typeof d === 'number'){ tm = mul([1, 0, 0, 1, -d / 1000 * tfs * th, 0], tm); return; }
          if(!d || !d.bytes) return;
          const m = mul(tm, ctm);
          const grootte = tfs * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
          const per = font && font.bytes === 2 ? 2 : 1;
          let tekst = '', tx = 0;
          for(let k = 0; k + per <= d.bytes.length; k += per){
            const code = per === 2 ? d.bytes[k] * 256 + d.bytes[k + 1] : d.bytes[k];
            const ch = font && font.tabel && font.tabel[code] != null ? font.tabel[code] : (per === 1 ? pdfWinAnsi(code) : '');
            tekst += ch;
            tx += (breedteVan(font, code) / 1000 * tfs + tc + (per === 1 && code === 32 ? tw : 0)) * th;
          }
          const p0 = pas(m, 0, trise), p1 = pas(m, tx, trise);
          if(tekst.trim()) teksten.push({tekst, x:p0[0], y:p0[1], x2:p1[0], grootte});
          tm = mul([1, 0, 0, 1, tx, 0], tm);
        });
      };
      for(const {op, a} of ops){
        switch(op){
          case 'q': stapel.push(ctm); break;
          case 'Q': { const s = stapel.pop(); if(s) ctm = s; break; }
          case 'cm': if(a.length >= 6 && a.slice(0, 6).every(v => typeof v === 'number')) ctm = mul(a.slice(0, 6), ctm); break;
          case 'BT': tm = [1, 0, 0, 1, 0, 0]; tlm = tm; break;
          case 'ET': tm = null; break;
          case 'Tf': font = (bron.fonts && bron.fonts[a[0]]) || null; tfs = g(a, 1); break;
          case 'Tc': tc = g(a, 0); break;
          case 'Tw': tw = g(a, 0); break;
          case 'Tz': th = g(a, 0) / 100 || 1; break;
          case 'Ts': trise = g(a, 0); break;
          case 'TL': tl = g(a, 0); break;
          case 'Td': if(tlm){ tlm = mul([1, 0, 0, 1, g(a, 0), g(a, 1)], tlm); tm = tlm; } break;
          case 'TD': if(tlm){ tl = -g(a, 1); tlm = mul([1, 0, 0, 1, g(a, 0), g(a, 1)], tlm); tm = tlm; } break;
          case 'Tm': if(a.length >= 6){ tlm = a.slice(0, 6).map(v => typeof v === 'number' ? v : 0); tm = tlm; } break;
          case 'T*': if(tlm){ tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm; } break;
          case 'Tj': tekstUit([a[0]]); break;
          case '\'': if(tlm){ tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm; } tekstUit([a[0]]); break;
          case '"': tw = g(a, 0); tc = g(a, 1); if(tlm){ tlm = mul([1, 0, 0, 1, 0, -tl], tlm); tm = tlm; } tekstUit([a[2]]); break;
          case 'TJ': tekstUit(Array.isArray(a[0]) ? a[0] : []); break;
          case 'Do': { const x = bron.xobjecten && bron.xobjecten[a[0]]; if(x && x.ops && diepte < 8){ diepte++; loop(x.ops, x.bronnen || bron, mul(x.matrix || [1, 0, 0, 1, 0, 0], ctm)); diepte--; } break; }
          default: break;
        }
      }
    }
    loop(ops, bronnen, ctm0);
    paginas.push({breedte:W, hoogte:H, teksten});
  });
  return {paginas};
}

/* De stukken van één pagina als regels: [{y, cellen:[{x, x2, tekst, grootte}]}], van
   boven naar beneden, de cellen van links naar rechts. Stukken op (bijna) dezelfde
   basislijn vormen een regel; op de regel worden stukken die aansluiten één cel (zonder
   spatie als ze elkaar raken, met een spatie bij een gat van een spatie breed), en een
   gat van meer dan een letter breed (kolom) begint een nieuwe cel. Met opties.grenzen
   (x-posities, de linkerkant van kolommen) worden twee stukken aan weerskanten van zo'n
   grens nooit één cel, ook al raken ze elkaar - een omschrijving die tot aan de volgende
   kolom loopt, neemt die kolom dan niet mee. Elke cel houdt zijn stukken (cel.stukken),
   zodat een kolomkop die met een ander woord in één cel kwam nog op zijn eigen x te
   vinden is. */
function pdfTekstRegels(teksten, opties){
  const o = Object.assign({regelTol:0.45, raak:0.12, gat:1.0, grenzen:[]}, opties || {});
  const regels = [];
  teksten.slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach(t => {
    const g = t.grootte || 1;
    const r = regels.find(r => Math.abs(r.y - t.y) <= o.regelTol * Math.max(g, r.grootte || 1));
    if(r) r.stukken.push(t); else regels.push({y:t.y, grootte:g, stukken:[t]});
  });
  regels.sort((a, b) => b.y - a.y);
  regels.forEach(r => {
    r.cellen = [];
    r.stukken.sort((a, b) => a.x - b.x).forEach(t => {
      const g = t.grootte || r.grootte || 1;
      const c = r.cellen[r.cellen.length - 1];
      const afstand = c ? t.x - c.x2 : Infinity;
      const grens = c && o.grenzen.some(x => c.x < x && x <= t.x + 0.01);
      if(c && afstand <= o.gat * g && !grens){
        const spatie = afstand > o.raak * g && !/\s$/.test(c.tekst) && !/^\s/.test(t.tekst);
        c.tekst += (spatie ? ' ' : '') + t.tekst;
        c.x2 = Math.max(c.x2, t.x2);
        c.stukken.push(t);
      } else r.cellen.push({x:t.x, x2:t.x2, tekst:t.tekst, grootte:g, stukken:[t]});
    });
    r.cellen.forEach(c => { c.tekst = c.tekst.replace(/\s+/g, ' ').trim(); });
    r.cellen = r.cellen.filter(c => c.tekst);
    delete r.stukken;
  });
  return regels.filter(r => r.cellen.length);
}
