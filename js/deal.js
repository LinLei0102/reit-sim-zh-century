/* ============================================================================
   deal.js — the quick report shown before you buy or sell (design doc B.12f).

   One screen for both audiences: arrows and plain words for newcomers, the
   real numbers for finance players. Every figure comes from the same engine
   functions the purchase itself uses, so the preview can't lie.
   ========================================================================== */

window.Deal = (() => {

  const f1 = n => Math.round(n * 10) / 10;
  const m  = n => (n < 0 ? '−' : '') + '$' + Math.abs(n).toFixed(1) + 'M';
  const ps = n => (n < 0 ? '−' : '+') + '$' + Math.abs(n).toFixed(3);
  const pc = n => (n * 100).toFixed(1) + '%';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': __LS('&amp;'), '<': __LS('&lt;'), '>': __LS('&gt;'), '"': __LS('&quot;') })[c]);

  // G&A and capex reserve the engine charges per $M of property (financials.js)
  const GA_PER_Q = 0.0015, CAPEX_PER_Q = 0.005 / 4;

  function row(label, value, tone, note) {
    const arrow = tone === 'up' ? '▲ ' : tone === 'down' ? '▼ ' : '';
    return __LS('<tr class="dp-') + (tone || __LS('flat')) + __LS('"><td>') + label + (note ? __LS('<div class="dp-note">') + note + __LS('</div>') : '') +
           __LS('</td><td>') + arrow + value + __LS('</td></tr>');
  }

  /* Who pays the rent, and what could go wrong with them. */
  function risks(p, buying) {
    const out = [], l = p.lease;
    const T = GameState.tenants || {};
    if (l && l.type === 'single') out.push([__LS('bad'), __LS('One tenant pays all the rent. If it leaves, income goes to zero.')]);
    if (l) l.positions.forEach(pos => {
      const t = T[pos.t];
      if (!t || pos.vacant) return;
      if (pos.share >= 0.2 && pos.q <= 8) out.push([__LS('warn'), esc(t.name) + __LS('’s lease (') + Math.round(pos.share * 100) + __LS('% of this rent) ends in ') + (pos.q / 4).toFixed(1) + __LS(' years.')]);
      if (t.coverage != null && t.coverage < 1.3 && pos.share >= 0.1) out.push([__LS('bad'), esc(t.name) + __LS(' is weak: its profit covers the rent only ') + t.coverage.toFixed(1) + 'x.']);
      if (buying && window.Tenants) {
        const mine = GameState.portfolio.reduce((a, b) => a + b.annualNOI, 0);
        const theirs = GameState.portfolio.reduce((a, b) => a + (b.lease ? b.lease.positions.filter(x => x.t === pos.t && !x.vacant).reduce((s, x) => s + b.annualNOI * x.share, 0) : 0), 0);
        const after = (theirs + p.annualNOI * pos.share) / (mine + p.annualNOI);
        if (after > 0.15) out.push([__LS('warn'), esc(t.name) + __LS(' would pay ') + Math.round(after * 100) + __LS('% of all your rent. One tenant, a lot of eggs.')]);
      }
    });
    if (p.location === 'suburban') out.push([__LS('warn'), __LS('Suburban: bad events hit these harder (about 1.35x).')]);
    if (p.location === 'tier1') out.push([__LS('good'), __LS('Prime location: bad events hit it softer (about 0.55x).')]);
    if (p.occupancy < 0.85 && !(l && l.type === 'single')) out.push([__LS('warn'), __LS('Only ') + Math.round(p.occupancy * 100) + __LS('% let. Room to fill, or a reason it is empty.')]);
    return out;
  }

  function preview(p, mode) {
    const G = GameState, sh = G.company.sharesOutstanding || 1;
    const cash = G.balance.cash, debt = G.balance.totalDebt, assets = G.balance.totalAssets || 1;
    const buying = mode === 'buy';
    const price = buying ? (p.askingPrice || p.currentValue) : p.currentValue;
    const fee = Properties.transactionFee ? Properties.transactionFee(price) : f1(price * 0.01);
    /* Rent actually collected, as the P&L counts it: empty space still costs
       its share of running costs. Round 3: the preview used full rent, which
       overstated yields by about a point. */
    const noiY = p.underConstruction ? 0 : p.annualNOI * (p.occupancy - 0.28) / 0.70;   // round 34: costs 28% of gross rent
    const yieldOn = noiY / price;
    const rate = Financials.getCurrentBorrowingRateForTerm ? Financials.getCurrentBorrowingRateForTerm(5) / 100 : 0.05;
    // cash profit per quarter this building adds (or removes): rent, less the overhead and upkeep the engine charges for it
    const addQ = noiY / 4 - price * GA_PER_Q - price * CAPEX_PER_Q;
    const affoPS = (G.history.length ? G.history[G.history.length - 1].affoPerShare : 0) || 0;

    let html = __LS('<div class="dp">');
    if (buying) {
      const cashAfter = cash - price - fee;
      const d2aAfter = debt / Math.max(1, assets - fee);
      const spread = yieldOn - rate;
      html += __LS('<div class="dp-lead">You pay <b>') + m(price + fee) + '</b> (' + m(price) + ' + ' + m(fee) + __LS(' fees) for <b>') + m(noiY) + __LS(' a year</b> of rent after running costs.</div>');
      html += __LS('<table>') +
        row(__LS('Cash'), m(cash) + ' → ' + m(cashAfter), __LS('down'),
            (typeof Revolver !== 'undefined' && GameState.revolver && price + fee > Revolver.spendable() + 0.01)
              ? __LS('More than your cash and credit line together. You can’t afford this.')
              : cashAfter < 0 ? m(-cashAfter) + __LS(' drawn on your credit line') : cashAfter < 5 ? __LS('Tight. Almost nothing left for surprises.') : '') +
        row(__LS('Rent you collect'), '+' + m(noiY) + __LS(' / yr'), __LS('up')) +
        row(__LS('Cash profit per share'), ps(addQ / sh) + __LS(' / qtr') + (affoPS > 0 ? ' (' + (addQ / sh / affoPS * 100 >= 0 ? '+' : '') + (addQ / sh / affoPS * 100).toFixed(0) + '%)' : ''),
            addQ >= 0 ? __LS('up') : __LS('down'), __LS('AFFO: rent minus overhead and upkeep this building adds')) +
        row(__LS('Cap rate on price'), pc((window.Properties && Properties.stabRent ? Properties.stabRent(p) : p.annualNOI) / price), '', __LS('What it earns once normally let (95%), on what you pay')) +
        row(__LS('Yield today on price'), pc(yieldOn), '', __LS('What you collect now, at ') + Math.round((p.occupancy || 0) * 100) + __LS('% let, on what you pay')) +
        row(__LS('If you borrowed for it'), pc(rate) + __LS(' interest'), '', __LS('Your 5-year borrowing rate today')) +
        row(__LS('Spread'), (spread >= 0 ? '+' : '') + pc(spread), spread >= 0 ? __LS('up') : __LS('down'),
            spread >= 0 ? __LS('Earns more than borrowing costs: debt-funded, it pays for itself') : __LS('Earns LESS than borrowing costs: debt-funded, it loses money')) +
        row(__LS('Debt / assets'), pc(debt / assets) + ' → ' + pc(d2aAfter), d2aAfter > 0.5 ? __LS('down') : '') +
        __LS('</table>');
    } else {
      const cyc = G.market.cycle, mod = cyc === 'expanding' ? 1.02 : cyc === 'contracting' ? 0.97 : cyc === 'recession' ? 0.93 : 1.0;
      const sale = f1(p.currentValue * mod * 0.995), net = f1(sale - (Properties.transactionFee ? Properties.transactionFee(sale) : sale * 0.01));
      const gain = p.purchasePrice ? net - p.purchasePrice : null;
      const d2aAfter = debt / Math.max(1, assets - p.currentValue + net);
      html += __LS('<div class="dp-lead">You get about <b>') + m(net) + __LS('</b> after fees') + (cyc === 'recession' || cyc === 'contracting' ? __LS(' (a weak market: buyers pay less)') : '') +
              __LS(', and give up <b>') + m(noiY) + __LS(' a year</b> of rent. A rival will probably buy it.</div>');
      html += __LS('<table>') +
        row(__LS('Cash'), m(cash) + ' → ' + m(cash + net), __LS('up')) +
        (gain != null ? row(__LS('Gain vs what you paid'), (gain >= 0 ? '+' : '') + m(gain), gain >= 0 ? __LS('up') : __LS('down')) : '') +
        row(__LS('Rent you lose'), '−' + m(noiY) + __LS(' / yr'), __LS('down')) +
        row(__LS('Cash profit per share'), ps(-addQ / sh) + __LS(' / qtr'), __LS('down'), __LS('Unless you put the cash to work')) +
        row(__LS('Debt / assets'), pc(debt / assets) + ' → ' + pc(d2aAfter), d2aAfter < debt / assets ? __LS('up') : '') +
        __LS('</table>');
    }
    const r = risks(p, buying);
    if (r.length) html += __LS('<div class="dp-h">') + (buying ? __LS('Know before you buy') : __LS('What you are letting go')) + __LS('</div>') +
      r.map(x => __LS('<div class="dp-risk dp-r-') + x[0] + '">' + x[1] + __LS('</div>')).join('');
    return html + __LS('</div>');
  }

  return { preview };
})();
