/* ============================================================================
   shell.js — the 2.0 view layer's shared foundation.

   Loads AFTER ui.js. It does NOT own the page: v1's ui.js still runs the
   header, the quarter loop, the board and the capital actions. This file only
   provides what the two new tabs (Map, Properties) need.

   THE ONE IMPORTANT JOB — the adapter.
   v1 stores properties one way; the 2.0 views were written against the master
   list's shape. Rather than rewrite both views, everything funnels through
   view() below, so the views keep their own vocabulary and there is exactly
   one place where the two shapes meet.
   ========================================================================== */

window.REIT = (() => {

  const TN = { office:__LS('Office'), industrial:__LS('Industrial'), retail:__LS('Retail'), multifamily:__LS('Multifamily') };
  const TI = { tier1:__LS('Tier 1'), tier2:__LS('Tier 2'), suburban:__LS('Suburban') };

  /* Owners: taken from the master list so colours match the map legend. */
  const OWNERS = (window.PROPERTIES_MASTER && window.PROPERTIES_MASTER.OWNERS) || {
    you:{ short:__LS('You'), color:'#1f9d55' }, none:{ short:__LS('Private'), color:'#8393a3' }
  };

  /* -- formatting --------------------------------------------------------- */
  const money = v => '$' + Number(v || 0).toFixed(1) + 'M';
  const pct   = v => Number(v || 0).toFixed(1) + '%';
  const esc   = s => String(s == null ? '' : s)
                      .replace(/[<>&"]/g, c => ({'<':__LS('&lt;'),'>':__LS('&gt;'),'&':__LS('&amp;'),'"':__LS('&quot;')}[c]));

  function heldLabel(q) {
    if (q == null) return '—';
    const y = Math.floor(q / 4), r = q % 4;
    /* built by concatenation, so the units go through __UN (direct language
       pick) rather than the dictionary: a bare " qtr" key would collide with
       every other place that appends a unit. */
    if (!y) return q + __UN(' qtrs', ' 个季度');
    return y + __UN('y', '年') + (r ? ' ' + r + __UN('q', '季') : '');
  }

  const photoSrc = key => 'assets/photos/' + key + __LS('.jpg');
  function photoImg(key, cls) {
    if (!key) return __LS('<div class="') + (cls || '') + __LS('" style="background:#dde7f0;width:40px;height:40px;border-radius:6px"></div>');
    return __LS('<img class="') + (cls || '') + __LS('" src="') + photoSrc(key) + __LS('" alt="" loading="lazy">');
  }

  /* -- colour ramps ------------------------------------------------------- */
  const lerp = (a, b, t) => Math.round(a + (b - a) * t);
  const cl01 = t => Math.max(0, Math.min(1, t));
  /* round 35b: colours by cap rate again */
  const capColor = c => { const t = cl01((c - 6.5) / 4);   return __L`rgb(${lerp(40,240,t)},${lerp(150,60,t)},${lerp(205,55,t)})`; };
  const occColor = o => { const t = cl01((o - 74) / 24);   return __L`rgb(${lerp(214,45,t)},${lerp(70,165,t)},${lerp(60,90,t)})`; };
  const valColor = v => { const t = cl01((v - 15) / 110);  return __L`rgb(${lerp(150,20,t)},${lerp(190,70,t)},${lerp(225,140,t)})`; };

  /* -- the clock, now real ------------------------------------------------ */
  const clock = {
    get quarter() { return GameState.meta ? GameState.totalQuartersElapsed() : 1; },
    year()  { return GameState.meta ? GameState.meta.year : 1; },
    q()     { return GameState.meta ? GameState.meta.quarter : 1; }
  };

  /* ==========================================================================
     THE ADAPTER — v1 property object  →  the shape the 2.0 views expect.
     ======================================================================== */
  function view(p, owner) {
    if (!p) return null;
    const value = p.currentValue || 0;
    const noi   = p.annualNOI || 0;
    /* round 35: honest yields. annualNOI is rent after costs IF FULLY LET; what you collect today is
       less (empty space still costs: financials.js, costs 28% of gross rent). The old "cap rate" was
       full rent / a value priced on actual rent = area rate / occupancy: emptier looked better. */
    const now   = p.underConstruction ? 0 : noi * Math.max(0, (p.occupancy || 0) - 0.28) / 0.70;
    const CR    = GameState.market && GameState.market.capRates && GameState.market.capRates[p.sector];
    const area  = CR ? CR[p.location] : null;
    const isListed = owner === 'you' ? false : !!p.listedByOwner && p.askingPrice > 0;
    // round 35b: CAP RATE = stabilised rent / price (properties.js); YIELD TODAY = rent collected now / price
    const stab  = p.underConstruction ? 0 : (window.Properties && Properties.stabRent ? Properties.stabRent(p) : noi);
    const price = isListed ? p.askingPrice : value;
    return {
      id:     p.id,
      n:      p.name,
      t:      p.sector,
      ti:     p.location,
      o:      owner || __LS('none'),
      v:      Math.round(value * 10) / 10,
      /* Live cap rate, not the baseline — what the asset actually yields now. */
      cap:    price > 0 ? Math.round(stab / price * 1000) / 10 : 0,      // round 35b: cap rate on the price (asking, or value)
      yNow:   price > 0 ? Math.round(now / price * 1000) / 10 : 0,       // round 35b: yield today on the same price
      areaCap: area,
      atAsk:  isListed,
      noiNow: Math.round(now * 100) / 100,
      occ:    Math.round((p.occupancy || 0) * 100),
      noi:    Math.round(noi * 100) / 100,
      ph:     p.photo,
      x:      p.x, y: p.y,
      listed: owner === 'you' ? !!p.listing : !!p.listedByOwner,   // yours: listed by you (sales.js)
      ask:    owner === 'you' && p.listing ? p.listing.ask : p.askingPrice,
      qlist:  owner === 'you' && p.listing ? Math.max(0, (GameState.meta.year - 1) * 4 + GameState.meta.quarter - p.listing.since) : (p.daysOnMarket || 0),
      basis:  p.purchasePrice,
      held:   p.quarterOwned,
      yoc:    (p.purchasePrice > 0) ? Math.round(noi / p.purchasePrice * 1000) / 10 : null,
      status: p.reno ? __LS('renovating') : p.constructionType === 'land' ? __LS('land') : p.constructionType === 'development' ? __LS('building') : p.underConstruction ? (p.renovating ? __LS('renovating') : __LS('leaseup')) : __LS('active'),
      story:  p.story || '',
      traits: p.traits || [],
      count:  window.Tenants ? Tenants.countLabel(p) : '',
      tenants: window.Tenants ? Tenants.rowsFor(p) : [],
      /* joint venture (world.js jv_partner): value and NOI are already YOUR share */
      jv:     p.jv ? { partner: p.jv.partner, mine: Math.round((1 - p.jv.share) * 100) } : null,
      note:   p.ownerNote || null,             // story buildings (Harlow's distribution centre)
      _raw:   p
    };
  }

  /* The whole city, rebuilt from live state each time it is asked for. */
  function city() {
    const mine   = (GameState.portfolio     || []).map(p => view(p, __LS('you')));
    const market = (GameState.propertyMarket || []).map(p => view(p, __LS('none')));
    const rivals = (GameState.cityRivals     || []).map(p => view(p, p.owner));
    const lots   = (GameState.devLots        || [])
                     .filter(l => l.unlockQuarter <= clock.quarter);
    return { mine, market, rivals, lots, all: mine.concat(market, rivals) };
  }

  /* Portfolio roll-up, used by the KPI chips and group subtotals. */
  function summarise(list) {
    const v = list.reduce((a, p) => a + p.v, 0);
    const noi = list.reduce((a, p) => a + p.noi, 0), noiNow = list.reduce((a, p) => a + (p.noiNow != null ? p.noiNow : p.noi), 0);
    const stab = list.reduce((a, p) => a + (p.cap || 0) / 100 * p.v, 0);
    return {
      count: list.length,
      value: Math.round(v * 10) / 10,
      noi:   Math.round(noi * 100) / 100,
      cap:   v ? Math.round(stab / v * 10000) / 100 : 0,     // round 35b: cap rate (stabilised rent / value)
      yNow:  v ? Math.round(noiNow / v * 10000) / 100 : 0,   // round 35b: rent collected today / value
      occ:   v ? Math.round(list.reduce((a, p) => a + p.occ * p.v, 0) / v * 10) / 10 : 0
    };
  }

  const byId = id => city().all.find(p => p.id === id)
                  || (GameState.devLots || []).find(l => l.id === id)
                  || null;

  const isMine  = p => p.o === 'you';
  const isRival = p => p.o !== 'you' && p.o !== 'none';
  /* A property WE have put on the market, versus one someone else is selling.
     v1 sells instantly via Properties.sellProperty, so listedByMe is always
     false today — it becomes real when the slow-sale model lands (B.3). */
  const listedByMe    = p => isMine(p) && !!p.listed;
  const listedByOther = p => !isMine(p) && !!p.listed;

  /* -- the deal modal -----------------------------------------------------
     Shared by the map cards and the properties table, so "make an offer"
     means the same thing wherever it is clicked. Buying routes into v1's
     real Properties.buyProperty(); the rest are not wired to the engine yet. */
  function closeModal() {
    const m = document.getElementById('v2mask');
    if (m) m.style.display = __LS('none');
  }

  function ensureMask() {
    let m = document.getElementById('v2mask');
    if (!m) {
      m = document.createElement(__LS('div'));
      m.id = __LS('v2mask');
      m.innerHTML = __LS('<div id="v2modal"></div>');
      document.body.appendChild(m);
      m.onclick = e => { if (e.target.id === 'v2mask') closeModal(); };
    }
    return m;
  }

  function modal(action, id) {
    const o = byId(id);
    if (!o) return;
    const isLot = !o.t;
    const name  = o.n || o.name;
    let title = '', cta = __LS('Confirm'), body = '', base = 0, min = 85, max = 140, start = 100;

    if (action === 'list') {
      title = __LS('List for sale'); cta = __LS('List property'); base = o.v; min = 80; max = 130; start = 105;
      body = note(__LS('Set an asking price. Below valuation sells fast; above it may sit for quarters.'));
    } else if (action === 'buy') {
      title = __LS('Buy this property'); cta = __LS('Complete purchase'); base = o.ask || o.v;
      body = note(__LS('Cash purchase at the asking price, plus transaction fees. This one is live — it will actually buy the building.'));
    } else if ((action === 'offer' || action === 'bid') && window.Deals) {   // round 22: wired (deals.js)
      if (action === 'offer') Deals.openOffer(id); else Deals.openLot(id);
      return;
    } else if (action === 'offer') {
      title = __LS('Unsolicited offer'); cta = __LS('Submit offer'); base = o.v;
      body = note(__LS('Not yet wired to the engine. In the finished game the owner takes one to two quarters to accept, counter or refuse.'));
    } else if (action === 'bid') {
      title = __LS('Bid for development land'); cta = __LS('Place bid'); base = o.cost; min = 90; max = 160;
      body = note(__LS('Not yet wired to the engine. Auctions will resolve over two quarters, with rivals bidding against you.'));
    } else if (action === 'map') {
      title = __LS('Locate on map'); cta = __LS('Go to map');
      body = note(__LS('Switches to the map and highlights this property.'));
    }

    if (base) {
      body += __LS('<div class="big" id="v2pv">') + money(base * start / 100) + __LS('</div>') +
              __LS('<div class="sml" id="v2pn"></div>') +
              __LS('<input type="range" id="v2pr" min="') + min + __LS('" max="') + max + __LS('" value="') + start + '">';
    }

    ensureMask();
    document.getElementById('v2modal').innerHTML =
      __LS('<div class="mh">') + photoImg(o.ph) +
        __LS('<div><div style="font-weight:800">') + esc(name) + __LS('</div>') +
        __LS('<div class="sml">') + title + __LS('</div></div></div>') +
      __LS('<div class="mb">') + body + __LS('</div>') +
      __LS('<div class="mf"><button class="btn2" id="v2mc">Cancel</button>') +
      __LS('<button class="btn2 p" id="v2mo">') + cta + __LS('</button></div>');
    document.getElementById('v2mask').style.display = __LS('flex');

    const pr = document.getElementById('v2pr');
    if (pr) {
      const upd = () => {
        const f = pr.value / 100;
        document.getElementById('v2pv').textContent = money(base * f);
        const d = (f - 1) * 100;
        document.getElementById('v2pn').textContent =
          (d >= 0 ? '+' : '') + d.toFixed(0) + __LS('% vs ') +
          (action === 'list' ? __LS('valuation') : action === 'bid' ? __LS('guide price') : __LS('asking'));
      };
      pr.oninput = upd; upd();
    }

    document.getElementById('v2mc').onclick = closeModal;
    document.getElementById('v2mo').onclick = () => {
      closeModal();
      if (action === 'map') {
        if (typeof showView === 'function') showView(__LS('map'));
        if (window.MAP && MAP.flash) MAP.flash(id);
        return;
      }
      if (action === 'buy' && window.Properties && Properties.buyProperty) {
        const r = Properties.buyProperty(id);
        if (window.UI && UI.refreshAll) UI.refreshAll();
        if (window.PROPS) PROPS.render();
        if (window.MAP)   MAP.render();
        alert(r.message);
      }
    };
  }
  const note = t => __LS('<p style="margin:0 0 10px;color:var(--v2-muted);font-size:12px;">') + t + '</p>';

  /* Called by v1's newGame and after each quarter so the new tabs stay live. */
  function refresh() {
    if (window.MAP   && MAP.render)   MAP.render();
    if (window.PROPS && PROPS.render) PROPS.render();
    if (window.Inbox && Inbox.render) Inbox.render();
    hud();
    if (window.fitBar) window.fitBar();   // round 43: the bar fits the screen
    noResultsYet();
    creditLine();
    if (window.BoardTab) BoardTab.render();
    if (window.Journal) { const v = document.getElementById('view-stories'); if (v && !v.classList.contains('hidden')) Journal.render(); }
  }

  /* Finance: the revolving credit facility (revolver.js). */
  function creditLine() {
    const box = document.getElementById('rcf-body');
    if (!box || !window.Revolver || !window.GameState || !GameState.revolver) return;
    if (Revolver.settle) Revolver.settle();   // round 46: conditions already met are lifted
    const R = GameState.revolver, m = v => '$' + v.toFixed(1) + 'M';
    const used = Revolver.drawn(), pct = R.limit ? Math.min(100, used / R.limit * 100) : 0;
    const row = (k, v, cls) => __LS('<div class="rcf-r"><span class="has-tip-k">') + k + __LS('</span><b class="') + (cls || '') + '">' + v + __LS('</b></div>');
    box.innerHTML =
      __LS('<div class="rcf-bar"><div style="width:') + pct.toFixed(0) + __LS('%" class="') + (pct > 75 ? __LS('hi') : '') + __LS('"></div></div>') +
      row(__LS('Line'), m(R.limit)) +
      row(__LS('Drawn'), m(used), used > 0 ? __LS('down') : '') +
      row(__LS('Available'), R.frozen ? __LS('frozen') : m(Revolver.available()), R.frozen ? __LS('down') : '') +
      row(__LS('Rate on what you draw'), Revolver.rate().toFixed(2) + __LS('% (floating)')) +
      row(__LS('Fee on the unused line'), Revolver.FEE.toFixed(2) + __LS('% a year')) +
      row(__LS('Next review'), 'Y' + Revolver.yq(R.renewAt)) +
      (function () {   // round 10: the bond covenant, where you can see it
        const lim = Financials.covenantLimit(), d2a = GameState.ratios.debtToAssets || 0, cfo = window.Staff && Staff.hasRole && Staff.hasRole(__LS('financial'));
        return __LS('<div class="rcf-c"><b>Bond covenant:</b> total debt at most ') + Math.round(lim * 100) + __LS('% of assets (you: ') + Math.round(d2a * 100) + '%).' +
          (lim < 0.65 ? __LS(' <button class="rcf-fav" id="rcf-amend"') + (cfo ? '' : __LS(' disabled title="Needs a CFO"')) + __LS('>Ask bondholders for 65% (') + (cfo ? __LS('consent fee $') + Financials.consentFee() + 'M' : __LS('needs a CFO')) + __LS(')</button>') : __LS(' <span class="sml-note">Amended once already.</span>')) + __LS('</div>');
      })() +
      (R.conditions.length ? __LS('<div class="rcf-c"><b>Bank conditions</b>') + R.conditions.map((c, i) => __LS('<div>\u2022 ') + Revolver.COND[c.id].text(c) +
          __LS(' <button class="rcf-fav" data-lift="') + i + '"' + (Revolver.canFavour(__LS('lift')) ? '' : __LS(' disabled')) + __LS(' title="The Chairman asks the bank to drop it">Lift (') + Revolver.FAVOUR.lift + __LS(' capital)</button></div>')).join('') + __LS('</div>') : '') +
      (R.frozen ? __LS('<div class="rcf-c bad"><b>Frozen: repay only.</b> No new draws; profits pay down the ') + m(used) + __LS(' you owe. Needing more than that is a default. Fully repaid for two quarters, the bank reopens the line, smaller.') +
          __LS('<div style="margin-top:6px"><button class="rcf-fav" data-thaw="1"') + (Revolver.canFavour(__LS('thaw')) ? '' : __LS(' disabled')) + __LS('>Call in a favour: reopen now (') + Revolver.FAVOUR.thaw + __LS(' capital)</button> <span class="sml-note">line 80% of today, +0.50% rate</span></div></div>') : '') +
      __LS('<div class="sml-note">Political capital: ') + ((GameState.board && GameState.board.politicalCapital) || 0) + ' / ' + ((GameState.board && GameState.board.maxCapital) || 8) + __LS('. The Chairman can call the bank for you. ') +
        __LS('More ways to earn and spend it in the Dealroom.</div>') +
      __LS('<div class="sml-note" style="margin-top:6px">Cash below zero draws on this line automatically; cash above zero repays it. Run past the line and the company defaults.</div>');
    const am = document.getElementById('rcf-amend');
    if (am) am.onclick = e => { e.stopPropagation(); const r = Financials.amendCovenant(); if (window.UI && UI.showToast) UI.showToast(r.message, r.success ? __LS('success') : __LS('error')); if (window.UI && UI.renderAll) UI.renderAll(); };
    box.querySelectorAll('.rcf-fav:not(#rcf-amend)').forEach(bt => bt.onclick = () => {
      const msg = bt.dataset.thaw ? Revolver.thaw() : Revolver.liftCondition(+bt.dataset.lift);
      if (msg && window.UI && UI.showToast) UI.showToast(msg, __LS('success'));
      if (window.UI && UI.renderAll) UI.renderAll(); else creditLine();
    });
  }

  /* Before the first quarter closes, the income statement and ratios are all
     zero. To a newcomer "$0.0M" and a red "0.00x" read as "you're broke", so
     show a dash and say why instead (round 2). */
  function noResultsYet() {
    const none = !(window.GameState && GameState.history && GameState.history.length);
    const fin = document.getElementById('view-finance');
    if (!fin) return;
    fin.classList.toggle('no-results', none);
    if (!none) return;
    fin.querySelectorAll('.pnl-table td:last-child, .ratio-value').forEach(td => {
      if (td.closest('.ratios-grid') && /NAV\/Share/.test((td.previousElementSibling || {}).textContent || '')) return;
      td.textContent = '\u2014'; td.className = td.className.replace(/text-(green|red|yellow)/g, '');
    });
    let note = document.getElementById('fin-first-q');
    if (!note) {
      note = document.createElement(__LS('div')); note.id = __LS('fin-first-q'); note.className = __LS('fin-note');
      note.textContent = __LS('Results appear after your first quarter. Make your moves, then press Advance quarter.');
      const pnl = fin.querySelector('.pnl-table'); if (pnl) pnl.parentNode.insertBefore(note, pnl);
    }
  }

  /* -- top bar: name, date and the five numbers that matter ----------------
     Everything else lives on the Finance screen. */
  function hud() {
    const box = document.getElementById('tb-hud');
    if (!box || !window.GameState) return;
    const G = GameState, co = G.company || {}, bal = G.balance || {};
    const t = G.meta || {}, hist = G.history || [];

    const nm = document.getElementById('tb-co');
    if (nm) nm.textContent = (co.name || __LS('My REIT')).toUpperCase();
    const sub = document.getElementById('tb-sub');
    // round 41: the score, always in sight: your own wealth under the company's name
    if (sub) {
      const w = window.Pay && Pay.wealth ? Pay.wealth() : null;
      if (w) { sub.textContent = __LS('You: $') + w.total.toFixed(1) + 'M'; sub.classList.add('tb-you');
        sub.title = __LS('Your own money: salary, bonuses, vested shares and their dividends.') + (w.unvestedValue > 0 ? __LS(' Unvested shares ($') + w.unvestedValue.toFixed(1) + __LS('M) are lost if you are fired.') : '') + __UN(' This is your score at the end of Year ' + ((window.Mod && Mod.maxYears) ? Mod.maxYears() : 15) + '.', ' 这就是你在第 ' + ((window.Mod && Mod.maxYears) ? Mod.maxYears() : 15) + ' 年末的成绩。'); }
      else sub.textContent = __LS('Riverton');
    }
    const NY = (window.Mod && Mod.maxYears) ? Mod.maxYears() : 15;   // MOD「百年长局」
    const dt = document.getElementById('tb-date');
    if (dt) dt.innerHTML = __LS('Year ') + Math.min(NY, t.year || 1) + ' <b>Q' + (t.quarter || 1) + '</b> <span>' + __UN('of ' + NY, '共 ' + NY + ' 年') + '</span>';

    /* Starting price for TSR. Captured once per game; newGame() builds a
       fresh GameState, so this resets itself. */
    if (G._p0 == null) G._p0 = hist.length ? (hist[0].sharePrice || 10) : (co.sharePrice || 10);
    const price = co.sharePrice || 0;
    const divs  = hist.reduce((a, h) => a + (h.dividendPerShare || 0), 0);
    const tsr   = G._p0 ? ((price + divs) / G._p0 - 1) * 100 : 0;

    const last  = hist.length ? hist[hist.length - 1] : null;
    const rc    = last ? last.retainedCash : null;
    const d2a   = bal.totalAssets ? bal.totalDebt / bal.totalAssets * 100 : 0;
    const sit   = window.Situation && Situation.get ? Situation.get() : null;

    /* Cash below zero is the credit line in use (revolver.js): say how much is left. */
    const cashCell = c => {
      const R = window.Revolver && G.revolver ? G.revolver : null;
      if (c >= 0 || !R) return cell(__LS('Cash'), '$' + c.toFixed(1) + 'M');
      const left = R.frozen ? __LS('line frozen') : '$' + Revolver.available().toFixed(0) + __LS('M line left');
      return __LS('<div class="hud" title="Below zero you are drawing on your credit line. Run past it and the company defaults.">') +
        __LS('<div class="k">Cash</div><div class="v down">\u2212$') + (-c).toFixed(1) + __LS('M</div><div class="sub">') + left + __LS('</div></div>');
    };
    /* round 37: the top bar shows the ECONOMY (the crisis storyline), not our company's own state */
    const ecoCell = () => {
      const ph = window.Arc && Arc.phase ? Arc.phase() : __LS('cheap');
      const E = { cheap: [__LS('Calm'), __LS('stable'), __LS('Money is cheap and the economy is steady.')], late: [__LS('Calm'), __LS('stable'), __LS('The economy is steady.')],
                  warning: [__LS('Storm warning'), __LS('distress'), __LS('Warning signs: banks and bond buyers are nervous. A downturn is coming.')],
                  crisis: [__LS('Crisis'), __LS('crisis'), __LS('The economy is in crisis: rents, values and lenders are all under pressure.')],
                  recovery: [__LS('Recovering'), __LS('opportunity'), __LS('The worst is over. Buildings are still cheap.')],
                  aftershock: [__LS('Aftershock'), __LS('crisis'), __LS('A second, smaller shock.')] }[ph] || [__LS('Calm'), __LS('stable'), ''];
      return __LS('<div class="hud" title="') + E[2] + __LS('"><div class="k">Economy</div><div class="v sit-') + E[1] + '">' + E[0] + __LS('</div></div>');
    };
    const signed = (v, dp, unit) => (v >= 0 ? '+' : '\u2212') + Math.abs(v).toFixed(dp) + unit;
    const cell = (k, v, extra, cls, opt) =>
      __LS('<div class="hud') + (opt ? __LS(' opt') : '') + __LS('"><div class="k">') + k + __LS('</div>') +
      __LS('<div class="v') + (cls ? ' ' + cls : '') + '">' + v + (extra || '') + __LS('</div></div>');

    box.innerHTML =
      cashCell(bal.cash || 0) +
      cell(__LS('Retained last qtr'),
           rc == null ? '\u2014' : __LS('<span class="') + (rc >= 0 ? __LS('up') : __LS('down')) + '">' +
             (rc >= 0 ? '\u25b2 ' : '\u25bc ') + '$' + Math.abs(rc).toFixed(1) + __LS('M</span>'), '', '', true) +
      cell(__LS('Share price'), '$' + price.toFixed(2),
           hist.length ? __LS('<span class="s ') + (tsr >= 0 ? __LS('up') : __LS('down')) + __LS('" title="Total return since you took over, dividends included">') +
             signed(tsr, 0, '%') + __LS('</span>') : '') +
      cell(__LS('Debt / assets'), d2a.toFixed(0) + '%', '', d2a > 60 ? __LS('down') : '', true) +
      __LS('<div class="hud" title="Your credit rating sets the spread you pay over the central bank base rate on new bonds and the credit line. It follows debt / assets and interest cover; like the real agencies, it counts preferred shares as half debt and their dividends next to interest."><div class="k">Rating \u00b7 base rate</div><div class="v"><span class="') + (/^A/.test(G.credit.rating) ? __LS('up') : /^B{1,2}$/.test(G.credit.rating) || /^C/.test(G.credit.rating) ? __LS('down') : '') + '">' + (G.credit.rating || '\u2014') + __LS('</span> \u00b7 ') + (G.market.baseInterestRate || 0).toFixed(2) + __LS('%</div></div>') +
      ecoCell();
    // round 20: the retained-cash cell is the first to go on narrower screens (the inbox shows it every quarter)
    box.innerHTML = box.innerHTML.replace('<div class="hud opt"><div class="k">Retained last qtr', '<div class="hud opt hud-rc"><div class="k">Retained last qtr');
  }

  function init() {
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
    if (window.MAP)   MAP.init();
    if (window.PROPS) PROPS.init();
  }

  return { TN, TI, OWNERS, money, pct, esc, heldLabel, photoSrc, photoImg,
           capColor, occColor, valColor, clock,
           view, city, summarise, byId, isMine, isRival, listedByMe, listedByOther,
           modal, closeModal, refresh, hud, init };
})();

/* NO self-boot here. shell.js loads before map.js and properties_tab.js, so
   calling REIT.init() at this point would run before MAP and PROPS exist.
   index.html boots the view layer explicitly after every module is loaded. */
