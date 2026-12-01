/* Productdata: een artikel uit armaturen-data.js opzoeken op zijn artikelcode, en de
   waarden uit die data schrijven zoals de presenters en de vergelijker ze schrijven
   ("max. 6W", "6-21W", "DALI-2"). Gedeeld door presenters.html en dlc.html, zodat een
   Pragmalux-special en de presenter van dezelfde familie elkaar niet tegenspreken.

   Een gewoon <script src>, geen module: modules laden niet vanaf schijf. Laden na
   armaturen-data.js; variantVanCode() leest window.ARMATUREN_DATA pas bij een aanroep,
   of de data die je meegeeft (zo draait tools/controleer-logica.mjs het zonder browser). */
(function(){
  /* {min,max} -> "6-21W", "max. 1650lm", "15W". Dezelfde schrijfwijze als de
     armatuurvergelijker, zodat de twee documenten elkaar niet tegenspreken. */
  function bereik(o, eh){
    if(!o) return '';
    const a=o.min, b=o.max;
    if(a==null && b==null) return '';
    if(a==null) return 'max. '+kort(b)+eh;
    if(b==null || a===b) return kort(a)+eh;
    return kort(a)+'-'+kort(b)+eh;
  }
  const kort = x => String(Number(x));
  const jaNee = w => w===true ? 'Ja' : w===false ? 'Nee' : '';

  /* Dimprotocollen staan in de data als sleutel; op een verkoopblad horen ze
     leesbaar. Onbekende waarden gaan in kapitalen mee, zodat er nooit iets
     wegvalt omdat deze lijst achterloopt. */
  const DIMNAMEN = {
    'geen':'niet dimbaar', 'dali':'DALI', 'dali2':'DALI-2', 'casambi':'Casambi',
    'dali2/1-10v/push-dim':'DALI-2 / 1-10V / push-dim', '1-10v':'1-10V', 'push-dim':'push-dim',
  };
  function dimTekst(p){
    if(p==null) return '';
    const k=String(p).toLowerCase();
    return DIMNAMEN[k] || String(p).toUpperCase();
  }

  /* Een artikel op zijn exacte code: {familie, variant} of null. Hoofdletters en de
     spaties eromheen tellen niet mee; een bijna-code is een ander artikel en vindt
     niets - net als catalogusNaam() in armatuur-rij.js. */
  function variantVanCode(code, data){
    const c = String(code == null ? '' : code).trim().toUpperCase();
    if(!c) return null;
    const bron = data || (typeof window !== 'undefined' && window.ARMATUREN_DATA) || {};
    for(const familie of (bron.families || [])){
      const variant = (familie.varianten || []).find(v => String(v.artikelcode || '').trim().toUpperCase() === c);
      if(variant) return {familie, variant};
    }
    return null;
  }

  window.Productdata = {bereik, kort, jaNee, DIMNAMEN, dimTekst, variantVanCode};
})();
