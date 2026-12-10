/* ============================================================================
   sales.js — SELLING TAKES TIME (round 10).

   v1 sold any building instantly at about its value. Real property does not
   work like that, and the illiquidity is the point (design doc C.3.4): when a
   maturity looms in a crisis you should feel the fear of holding assets you
   cannot turn into cash.

     List it      at value, a little above, or a little below. Each quarter a
                  buyer may make an offer: likelier when the asking price is
                  low and the economy good, rarer for half-empty buildings.
                  The offer arrives in the inbox: accept, counter, or decline.
     Quick sale   now, to a fund, at 12% under value. The emergency exit.
   Your lenders' forced sales (revolver.js) and the maturity ladder
   (financials.js) stay instant: they are not your choice.

   Offers are World system cards served through Story's "due" slot, so the
   inbox, the dialog and save/load handle them like any other decision.
   ========================================================================== */

window.Sales = (() => {

  const rnd = () => Math.random();
  const fmt = n => Math.round(n * 10) / 10;
  const money = n => '$' + Math.abs(n).toFixed(1) + 'M';
  const tq = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;
  const QUICK = 0.88;
  const MODES = { high: 1.06, value: 1.0, low: 0.94 };
  const CYC = { expanding: 1.2, stable: 1.0, contracting: 0.75, recession: 0.5 };
  const find = id => (GameState.portfolio || []).find(p => p.id === id);
  const S = () => (window.Story ? Story.S() : (GameState._salesS = GameState._salesS || {}));

  /* Chance a buyer turns up this quarter for a building listed at `ask`. */
  function offerOdds(p) {
    if (!p.listing) return 0;
    const ratio = p.listing.ask / Math.max(0.1, p.currentValue);
    let c = 0.35 + (1 - ratio) * 4;
    c *= CYC[(GameState.market && GameState.market.cycle) || __LS('stable')] || 1;
    if ((p.occupancy || 0) < 0.7) c *= 0.7;
    return Math.max(0.05, Math.min(0.85, c));
  }

  function list(id, mode) {
    const p = find(id); if (!p) return { success: false, message: __LS('Not your building.') };
    if (p.underConstruction) return { success: false, message: __LS('Not while it is under construction.') };
    const ask = fmt(p.currentValue * (MODES[mode] || 1));
    p.listing = { ask, since: tq(), mode: mode || __LS('value') };
    return { success: true, message: __LS('Listed ') + p.name + __LS(' at ') + money(ask) + __LS('. About ') + Math.round(offerOdds(p) * 100) + __LS('% chance of an offer each quarter.') };
  }
  function withdraw(id) { const p = find(id); if (p) p.listing = null; return { success: true, message: __LS('Taken off the market.') }; }
  function quick(id) {
    const p = find(id); if (!p) return { success: false, message: __LS('Not your building.') };
    p.listing = null;
    return Properties.sellProperty(id, fmt(p.currentValue * QUICK));
  }

  function processQuarter() {
    const s = S(), now = tq();
    /* round 46 (Boss Alex: two buildings listed, 42% a quarter, nobody came):
       1. the asking price follows the building's value (it stayed where it was listed while values
          fell, so "at value" quietly became "above value" and the real odds fell to 5%);
       2. buyers are rolled FIRST each quarter (story.js) and may push aside a minor card; before,
          any other card waiting in the inbox (the tower lot, every quarter) meant no buyer came. */
    (GameState.portfolio || []).forEach(p => { if (p.listing) p.listing.ask = fmt(p.currentValue * (MODES[p.listing.mode] || 1)); });
    if (s.due && !(window.Story && Story.lowDue && Story.lowDue())) return;
    const listed = (GameState.portfolio || []).filter(p => p.listing && now > p.listing.since);
    for (const p of listed) {
      if (rnd() >= offerOdds(p)) continue;
      let price = fmt(p.currentValue * (0.95 + rnd() * 0.07));
      if (price > p.listing.ask) price = p.listing.ask;
      const buyer = window.Rivals && GameState.rivals && rnd() < 0.6 ? Rivals.buyerFor(p) : __LS('none');
      s.saleOffer = { id: p.id, price, buyer, q: now };
      s.due = __LS('sale_offer');
      return;
    }
  }

  const buyerName = k => k && k !== 'none' && window.PROPERTIES_MASTER ? (PROPERTIES_MASTER.OWNERS[k] || {}).name || __LS('A rival') : __LS('A private property fund');
  const buyerFace = k => k && k !== 'none' && window.Rivals ? (Rivals.STYLE[k] || {}).face : '';

  const CARD = {
    id: __LS('sale_offer'), system: true, story: true, holdQ: 0,
    build() {
      const o = S().saleOffer, p = o && find(o.id); if (!o || !p || !p.listing) return null;
      const fee = Properties.transactionFee(o.price), net = fmt(o.price - fee), gain = p.purchasePrice ? fmt(net - p.purchasePrice) : null;
      const counter = fmt(Math.min(p.listing.ask, o.price * 1.03));
      const done = () => { S().saleOffer = null; };
      return {
        title: __LS('An offer for ') + p.name, from: buyerName(o.buyer), face: buyerFace(o.buyer),
        body: __LS('"We would like to buy ') + p.name + __LS('. Here is our number."') +
              __LS('<table class="dv-nums">') + [[__LS('Their offer'), money(o.price)], [__LS('Your asking price'), money(p.listing.ask)], [__LS('Your book value'), money(p.currentValue)],
                [__LS('After fees you receive'), money(net) + (gain != null ? ' (' + (gain >= 0 ? '+' : '−') + money(gain) + __LS(' vs what you paid)') : '')],
                [__LS('Rent you give up'), money(p.annualNOI * (p.occupancy || 1)) + __LS(' a year')], [__LS('On the market'), (tq() - p.listing.since) + __LS(' quarter(s)')]]
                .map(r => __LS('<tr><td>') + r[0] + __LS('</td><td>') + r[1] + __LS('</td></tr>')).join('') + __LS('</table>'),
        choices: [].concat([
          { label: __LS('Accept ') + money(o.price),
            detail: __LS('Sold. The cash arrives now.'),
            apply() { done(); p.listing = null; const r = Properties.sellProperty(p.id, o.price); return r.message; } },
          ], counter <= o.price + 0.05 ? [] : [{ label: __LS('Counter at ') + money(counter),
            detail: __LS('About half the time they meet you there; otherwise they walk away and the building stays listed.'),
            apply() { done(); if (rnd() < 0.5) { p.listing = null; const r = Properties.sellProperty(p.id, counter); return __LS('They took it. ') + r.message; } return __LS('They walked. ') + p.name + __LS(' is still on the market.'); } }], [
          { label: __LS('Decline'),
            detail: __LS('The building stays listed. Another buyer may come.'),
            apply() { done(); return __LS('Declined. Still on the market at ') + money(p.listing.ask) + '.'; } },
        ])
      };
    }
  };
  if (window.World && World.DECISIONS && !World.DECISIONS.some(d => d.id === CARD.id)) World.DECISIONS.push(CARD);

  return { list, withdraw, quick, processQuarter, offerOdds, QUICK, MODES };
})();
