/* ============================================================================
   journal.js — THE DEALROOM (round 22; the Stories tab of round 20). window.Journal

   One card per story you have met: who, where it stands now, what comes next
   (or what you can do about it), and a short timeline. Stories you have not
   met yet stay hidden: no spoilers. Read-only: everything comes from the
   stories' own state (story.js, war.js, tower.js, gary.js, port.js,
   listing.js, levi.js).
   ========================================================================== */

window.Journal = (() => {

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': __LS('&amp;'), '<': __LS('&lt;'), '>': __LS('&gt;'), '"': __LS('&quot;') })[c]);
  const money = n => '$' + Math.abs(n || 0).toFixed(Math.abs(n || 0) >= 10 ? 0 : 1) + 'M';
  const yq = q => 'Y' + (Math.floor((q - 1) / 4) + 1) + ' Q' + (((q - 1) % 4) + 1);
  const FACE = k => 'assets/faces/' + k + __LS('.jpg');
  const pc = n => Math.round((n || 0) * 100) + '%';

  /* Each returns null (not met yet) or { title, face, status, now, next, log } */
  function harlow() {
    if (!window.Story || !Story.H) return null;
    const h = Story.H(), L = h.loan, R = {
      healthy: __LS('Harlow is doing fine. The sale and leaseback worked.'), survived: __LS('Harlow survived without your money.'), repaid: __LS('Bob repaid the loan in full.'),
      refinanced: __LS('Harlow refinanced elsewhere and repaid you.'), partial: __LS('Harlow sold stores and repaid most of the loan.'), bust: __LS('Harlow Grocers went bankrupt.'),
      fizzled: __LS('Harlow stayed small; the story faded.'), passed_ok: __LS('You passed on the centre. Harlow did fine without you.'), passed_bust: __LS('You passed on the centre. Harlow went bust anyway.') };
    if (h.stage === 'wait') return null;
    const S = {
      offer: [__LS('Bob Harlow offered to sell you his distribution centre and lease it back.'), __LS('Decide: buy it (cash, credit line or preferred shares) or pass.')],
      owned: [__LS('You own the Harlow Distribution Centre, let back to Harlow Grocers for 15 years.'), __LS('Watch Harlow’s rent cover (Properties, the centre, its tenant).')],
      news: [__LS('You own the centre. Harlow is expanding fast.'), __LS('Watch Harlow’s rent cover.')],
      late: [__LS('Harlow is paying the rent late.'), __LS('Bob will ask the board for a loan at the next meeting.')],
      ask: [__LS('Bob is asking the board for a loan.'), __LS('Decide at the meeting: lend, or refuse.')],
      loan: [__LS('You lent Harlow ') + money(L && L.amt) + __LS(' at 10%') + (L && L.dueYear ? __LS(', due at the Year ') + L.dueYear + __LS(' meeting') : '') + '.', __LS('Each meeting the board reviews the loan. Harlow’s rent cover decides whether Bob repays.')],
      decide: [__LS('Harlow missed a payment.'), __LS('A decision waits in your inbox.')],
      refused: [__LS('You refused Bob’s loan.'), __LS('Harlow is on its own now. It may not survive.')],
      aftermath: [__LS('Harlow went bust. The centre is empty.'), __LS('Find a new tenant.')], relet: [__LS('Re-letting the empty centre.'), __LS('Your Asset Manager (or Jenkins) is looking for a tenant.')],
      reletAsk: [__LS('A new tenant is interested in the centre.'), __LS('Decide in your inbox.')], ramp: [__LS('A new tenant moved in; the rent is stepping up.'), __LS('Nothing to do.')],
    }[h.stage];
    const done = h.stage === 'done';
    return { title: __LS('Bob Harlow'), face: FACE(__LS('bob')), status: done ? __LS('Ended') : __LS('Active'), now: done ? (R[h.result] || __LS('The story is over.')) : (S ? S[0] : h.stage), next: done ? '' : (S ? S[1] : ''), log: [] };
  }
  function war() {
    if (!window.War) return null;
    const w = War.W(), E = { takeover: __LS('You took Rennick over.'), truce: __LS('A truce: the war is over.'), prey: __LS('Kessler took you over.'), none: __LS('You let Kessler have Morrow Plaza. No war.') };
    if (w.stage === 'wait') return null;
    let now, next = '';
    if (w.stage === 'bid') { now = __LS('The auction for Morrow Plaza.'); next = __LS('Bid at the meeting.'); }
    else if (w.stage === 'war') {
      now = __LS('At war with Rennick Capital. Heat ') + Math.round(w.heat || 0) + '/100.' + (w.leaked ? __LS(' The leak is out.') : '') + (w.audited ? __LS(' The short report is out.') : '');
      next = !w.leaked ? __LS('Expect Kessler’s first leak in the press soon.') : !w.audited ? __LS('Expect a second, bigger attack.') : __LS('Kessler keeps jabbing. Your weapons are on Rennick’s profile (Board, the league). When rates bite he will crack.');
    } else if (w.stage === 'crisis') {
      const pn = window.Rivals && Rivals.pnav ? Rivals.pnav(__LS('ren')) : 0;
      now = __LS('Rennick is cracking: debt ') + pc(window.Rivals ? Rivals.d2a(__LS('ren')) : 0) + __LS(' of assets, price ') + pc(pn) + __LS(' of NAV.');
      next = __LS('Block his sales (Rennick’s profile). Below 60% of NAV, Chen moves the takeover at the meeting.');
    } else now = E[w.ending] || __LS('The war is over.');
    if ((w.stake || 0) > 0 && w.stage !== 'done') now += __LS(' Kessler owns ') + w.stake.toFixed(1) + __LS('% of you.');
    return { title: __LS('The Rennick war'), face: FACE(__LS('ceo_ren')), status: w.stage === 'done' ? __LS('Ended') : __LS('Active'), now, next, log: w.log || [] };
  }
  function tower() {
    if (!window.Tower) return null;
    const t = Tower.T(), p = Tower.tower && Tower.tower();
    if (t.stage === 'wait') return null;
    const S = {
      nephew: [__LS('Williams brought in his nephew, Sebastian.'), __LS('Sebastian will present his big idea at the next meeting.')],
      task: [__LS('The board is deciding on Celestial Heights.'), ''],
      plot: [__LS('The board wants Celestial Heights built.'), __LS('Buy the Fifth Street lot (inbox).')],
      finance: [__LS('The lot is yours.'), __LS('Choose how to pay for the build (inbox).')],
      build: [__LS('Under construction: ') + (t.qLeft || 0) + __LS(' quarter') + (t.qLeft === 1 ? '' : 's') + __LS(' left, ') + money(t.cost) + __LS(' spent so far.'), __LS('Bills arrive every quarter. Calder & Rowe may want to pre-let at a meeting.')],
      open: [__LS('Celestial Heights is open: ') + (p ? pc(p.occupancy) : '') + __LS(' let') + (t.road === 'A' ? __LS(', into a pandemic') : '') + '.', __LS('The board decides what to do with it at the next meeting.')],
      held: [__LS('Celestial Heights: ') + (p ? pc(p.occupancy) : '') + __LS(' let, valued ') + money(p && p.currentValue) + __LS(' against ') + money(t.cost) + __LS(' of cost.'), t.road === 'A' ? __LS('Waiting for the pandemic to pass.') : t.success ? __LS('Leasing up: at 90% it becomes a trophy.') : __LS('Leasing up slowly.')],
      convert: [__LS('Converting the office floors to apartments.'), __LS('About ') + (t.convQ || 0) + __LS(' quarters to go.')],
    }[t.stage];
    const E = { trophy: __LS('Celestial Heights is a trophy tower, nearly full.'), sold: __LS('You sold the tower.'), never: __LS('You refused to build it.'), apartments: __LS('The tower is apartments now.'), converted: __LS('The tower is apartments now.') };
    const done = !S;
    const chair = t.williamsGone ? __LS(' Williams ') + (t.williamsGone === 'fell' ? __LS('fell') : __LS('retired')) + (t.chair ? '; ' + (t.chair === 'you' ? __LS('you are executive chairman') : Directors.name(t.chair) + __LS(' chairs the board')) : '') + '.' : '';
    return { title: __LS('Celestial Heights'), face: FACE(__LS('sebastian')), status: done ? __LS('Ended') : __LS('Active'), now: (done ? (E[t.ending] || E[t.stage] || __LS('The story is over.')) : S[0]) + chair, next: done ? '' : S[1], log: t.log || [] };
  }
  function gary() {
    if (!window.Gary) return null;
    const g = Gary.S();
    if (g.stage === 'wait') return null;
    const S = {
      offer: [__LS('Gary wants to manage your buildings, and offers you 40% of his firm.'), __LS('Decide in your inbox.')],
      vote: [__LS('You own 40% of Lakeside. The contract goes to the board.'), __LS('The independent directors vote at the next meeting.')],
      run: [__LS('Lakeside manages your buildings') + (g.stake > 0 ? __LS('. Your 40% has paid you ') + money(g.earned) + __LS(' so far.') : '.'), g.page212 ? (g.stake > 0 ? __LS('From Year 10, someone may buy Lakeside.') : __LS('Nothing to do.')) : __LS('Sooner or later someone reads page 212 of the proxy statement.')],
    }[g.stage];
    const E = { sold: __LS('Gary sold Lakeside') + (g.sold ? __LS('; your 40% came to ') + money(g.sold) : '') + '.', ended: __LS('You ended Lakeside’s contract.'), voted_down: __LS('The board turned Gary down.'), tender: __LS('Gary lost the open tender.') };
    return { title: __LS('Gary, your brother-in-law'), face: FACE(__LS('gary')), status: S ? __LS('Active') : __LS('Ended'), now: S ? S[0] : (E[g.stage] || __LS('Over.')), next: S ? S[1] : '', log: g.log || [] };
  }
  function port() {
    if (!window.Port) return null;
    const p = Port.P();
    if (p.stage === 'wait') return null;
    const S = { pitched: [__LS('Chen wants Port Logistics.'), __LS('Decide at the meeting.')], scheme: [__LS('The fire marshal is at Port Logistics.'), __LS('Eleanor will sell, hold, or it leaks: within a quarter or two.')],
                offer: [__LS('Eleanor is selling Port Logistics at 15% off.'), __LS('Decide in your inbox.')], suit: [__LS('Wexmoor is suing you.'), __LS('The board decides at the next meeting: settle, fight or blame.')],
                owned: [__LS('Port Logistics is yours. Atlas pays on time.'), __LS('For three years the emails could still come out.')] };
    const E = { held: __LS('Eleanor kept Port Logistics.'), walked: __LS('You walked away.'), settled: __LS('You settled with Wexmoor.'), won: __LS('You won the case.'), lost: __LS('You lost the case.'), blamed: __LS('You blamed a director and settled.'), declined: __LS('You said no to Chen’s plan.') };
    const s = S[p.stage];
    return { title: __LS('Port Logistics (Eleanor)'), face: FACE(__LS('ceo_wex')), status: s ? __LS('Active') : __LS('Ended'), now: s ? s[0] : (E[p.stage] || __LS('Over.')), next: s ? s[1] : '', log: p.log || [] };
  }
  function index() {
    if (!window.IndexFund) return null;
    const x = IndexFund.X();
    if (!x.told) return null;
    const T = IndexFund.tests(), n = T.filter(t => t.ok).length;
    const now = x.stage === 'in' ? __LS('You are in the ') + IndexFund.INDEX + '.' : x.stage === 'candidate' ? __LS('Analysts call you a candidate.') : __LS('Not in the ') + IndexFund.INDEX + (x.dropped ? __LS(' (dropped once)') : '') + '.';
    return { title: __LS('The ') + IndexFund.INDEX, face: FACE(__LS('dahl')), status: __LS('Active'), now: now + ' ' + n + __LS(' of 3 tests met.'), next: __LS('Reviews at the end of Q2 and Q4. ') + T.map(t => (t.ok ? '✓ ' : '✗ ') + t.k + ' (' + t.v + ')').join(' · '), log: x.log || [] };
  }
  /* round 33: the mayor's floors (mayor.js) */
  function mayor() {
    if (!window.Mayor) return null;
    const m = Mayor.M();
    if (m.stage === 'wait' || m.stage === 'none') return null;
    if (m.stage === 'offer') return { title: __LS('The mayor\u2019s floors'), face: FACE(__LS('mayor')), status: __LS('Active'), now: __LS('Frank Kowalczyk wants four floors for City Hall.'), next: __LS('Decide in your inbox.'), log: m.log || [] };
    const C = { clean: __LS('The city rents four floors at its budget rate.'), sweet: __LS('The city pays 20% over market. $0.5M went to Frank\u2019s campaign.'), skim: __LS('His cousin did the fit-out. You gave four well-paid speeches.'), refuse: __LS('You turned Frank down.') }[m.choice] || '';
    if (!m.invDone) return { title: __LS('The mayor\u2019s floors'), face: FACE(__LS('mayor')), status: __LS('Active'), now: C, next: m.choice === 'clean' ? __LS('Nothing to worry about.') : __LS('An inquiry into City Hall\u2019s leases is coming, within a year or so.'), log: m.log || [] };
    const R = m.choice === 'refuse' ? __LS('The inquiry made you "the only landlord who said no".') : m.choice === 'clean' ? __LS('The inquiry found nothing.') : m.exposed ? __LS('The inquiry found it.') + (m.fine ? __LS(' You paid a ') + money(m.fine) + __LS(' fine.') : __LS(' The rent was cut to market.')) : __LS('The inquiry never found it.');
    return { title: __LS('The mayor\u2019s floors'), face: FACE(__LS('mayor')), status: __LS('Ended'), now: C + ' ' + R, next: '', log: m.log || [] };
  }
  function levi() {
    if (!window.Levi) return null;
    const l = Levi.L();
    if (l.stage === 'wait' || l.stage === 'offered' || l.stage === 'letter') return null;
    if (l.stage !== 'hired') return { title: __LS('Dr. Levi Cohen'), face: FACE(__LS('levi')), status: __LS('Ended'), now: l.stage === 'quit' ? __LS('Levi resigned to write a paper about you.') : __LS('You passed on Levi. He works for Wexmoor.'), next: '', log: l.log || [] };
    const m = l.ch && !l.ch.done ? Levi.metric(l.ch.id) : null;
    return { title: __LS('Dr. Levi Cohen'), face: FACE(__LS('levi')), status: __LS('Active'), now: __LS('Strategy advisor. ') + (Levi.gemsTaken ? Levi.gemsTaken() : 0) + __LS(' of his finds acted on') + (l.ignored ? ', ' + l.ignored + __LS(' ignored') : '') + '.',   // round 37
             next: __LS('He watches for the crisis, the bottom, the rates and mispriced buildings. Ignore two of his finds and he leaves.'), log: l.log || [] };
  }

  /* round 30: the old yard (gary.js) */
  function yard() {
    if (!window.Gary || !Gary.Y) return null;
    const y = Gary.Y(); if (y.stage === 'wait') return null;
    const now = { offer: __LS('Gary wants the REIT to buy the family scrap yard (') + money(y.value) + ').', declined: __LS('The independent directors said no to the yard.'), refused: __LS('You kept the family yard out of the company.'),
                  done: __LS('The REIT bought the yard for ') + money(y.price) + __LS(' (value ') + money(y.value) + __LS('). Your half of the premium: ') + money(y.mine) + '.' + (y.exposed ? __LS(' The Ledger found it.') : '') }[y.stage] || '';
    const next = y.stage === 'offer' ? __LS('Decide in your inbox.') : y.stage === 'done' && !y.exposed ? __LS('For two years Nora Whitlock could still find it.') : '';
    return { title: __LS('The old yard'), face: FACE(__LS('gary')), status: y.stage === 'offer' || (y.stage === 'done' && !y.exposed) ? __LS('Active') : __LS('Ended'), now, next, log: [] };
  }
  function entries() { return [harlow(), war(), tower(), gary(), yard(), port(), mayor(), index(), levi()].filter(Boolean); }

  /* -- round 22: the Dealroom. Deals, cases (agents.js), stories, influence. -- */
  function agentBtn(id) {
    if (!window.Agents) return '';
    const w = Agents.who(id);
    return w ? __LS('<span class="dr-ag">') + Agents.face(w) + ' ' + esc(w.name) + __LS(' is on it</span>')
             : __LS('<button class="btn btn-secondary btn-sm" data-case="') + id + __LS('">Put someone on it</button>');
  }
  function dealsHTML() {
    if (!window.Deals) return '';
    const R = Deals.rows(), done = Deals.recent();
    const row = r => __LS('<div class="dr-row"><div class="dr-main"><b>') + esc(r.title) + __LS('</b><div class="sml-note">') + esc(r.now) + __LS('</div></div><div class="dr-acts">') +
      (r.kind !== 'listing' ? agentBtn(r.id) : '') +
      (r.canWithdraw ? __LS(' <button class="btn btn-secondary btn-sm" data-wd="') + r.id + __LS('">Withdraw</button>') : '') +
      (r.canPlan ? __LS(' <button class="btn btn-primary btn-sm" data-plan="') + r.id + __LS('">Start building</button>') : '') + __LS('</div></div>');
    return __LS('<div class="jr-sec">Deals in progress</div>') +
      (R.length ? R.map(row).join('') : __LS('<p class="text-muted">No deals running. Make an offer for any building from the map or Properties; bid for land on the map (the orange + markers).</p>')) +
      (done.length ? __LS('<div class="dr-done">') + done.map(d => __LS('<div><span>') + yq(d.q) + __LS('</span> ') + esc(d.result || (d.stage === 'won' ? __LS('Won ') + d.name : __LS('Lost ') + d.name)) + __LS('</div>')).join('') + __LS('</div>') : '');
  }
  /* round 31: building works (renovation, repositioning) and tenants to watch */
  function worksHTML() {
    const G = GameState, rows = [];
    (G.portfolio || []).filter(p => p.reno).forEach(p => {   // round 42: renovations with the tenants in
      rows.push(__LS('<div class="dr-row"><div class="dr-main"><b>Renovating ') + esc(p.name) + __LS('</b><div class="sml-note">') + p.reno.left + __LS(' quarter') + (p.reno.left === 1 ? '' : 's') + __LS(' of works left, tenants in, rent \u221210% meanwhile. Then New, and rents +10% over a year.</div></div></div>'));
    });
    (G.portfolio || []).filter(p => p.underConstruction && (p.constructionType === 'renovation' || p.constructionType === 'repositioning')).forEach(p => {
      const ren = p.constructionType === 'renovation';
      rows.push(__LS('<div class="dr-row"><div class="dr-main"><b>') + (ren ? __LS('Renovating ') : __LS('Repositioning ')) + esc(p.name) + __LS('</b><div class="sml-note">') + p.constructionQuartersLeft + __LS(' quarter') + (p.constructionQuartersLeft === 1 ? '' : 's') + __LS(' left, offline meanwhile. ') +
        (ren ? __LS('Reopens in New condition, with higher rent.') : __LS('Reopens as ') + esc(p.targetSector || __LS('a new use')) + '.') + __LS('</div></div></div>'));
    });
    // round 38: everything in motion: tenants signing on incentives, rents stepping up, this year's lease-ups
    (G.portfolio || []).forEach(p => (p.lease ? p.lease.positions : []).filter(x => x.vacant && x.incent).forEach(x => {
      rows.push(__LS('<div class="dr-row"><div class="dr-main"><b>Signing a tenant at ') + esc(p.name) + __LS('</b><div class="sml-note">On incentives: moves in next quarter at ') + Math.round(x.incent.pct * 100) + __LS('% of the old rent, paying 25% of it at first and full rent within a year.</div></div></div>'));
    }));
    (G.portfolio || []).filter(p => p.rentFactor != null && p.rentFactor < 1).forEach(p => {
      rows.push(__LS('<div class="dr-row"><div class="dr-main"><b>New tenant at ') + esc(p.name) + __LS('</b><div class="sml-note">Rent stepping up: ') + Math.round(p.rentFactor * 100) + __LS('% of the full rent collected now, rising each quarter.</div></div></div>'));
    });
    (G.portfolio || []).filter(p => p.leaseUpYear === G.meta.year).forEach(p => {
      rows.push(__LS('<div class="dr-row"><div class="dr-main"><b>Leased up ') + esc(p.name) + __LS('</b><div class="sml-note">This year: now ') + Math.round(p.occupancy * 100) + __LS('% let. Next lease-up possible in Year ') + (G.meta.year + 1) + __LS('.</div></div></div>'));
    });
    return rows.length ? __LS('<div class="jr-sec">Building works and leasing</div>') + rows.join('') : '';
  }
  function tenantsHTML() {
    const G = GameState, rows = [];
    if (window.Tenants && Tenants.myTopTenants) Tenants.myTopTenants().filter(t => t.coverage != null && t.coverage < 1.5).forEach(t => {
      const where = Tenants.buildingsOf(t.id).filter(p => (G.portfolio || []).indexOf(p) > -1).map(p => p.name).join(', ');
      rows.push(__LS('<div class="dr-row dr-warn"><div class="dr-main"><b>') + esc(t.name) + __LS('</b> <span class="sml-note">') + esc(where) + ' · ' + t.pct.toFixed(1) + __LS('% of your rent</span><div class="sml-note">Rent cover ') + t.coverage.toFixed(1) + 'x' + (t.trend < 0 ? __LS(', falling') : t.trend > 0 ? __LS(', improving') : '') + '. ' +
        (t.coverage < 1 ? __LS('Paying you from savings: a default is a real risk.') : __LS('On watch: one bad year from trouble.')) + __LS('</div></div></div>'));
    });
    (G.portfolio || []).forEach(p => (p.lease ? p.lease.positions : []).filter(x => x.vacant).forEach(x => {
      if (x.incent) return;   // round 38: signing: shown under works
      rows.push(__LS('<div class="dr-row"><div class="dr-main"><b>Empty space at ') + esc(p.name) + __LS('</b><div class="sml-note">$') + (p.annualNOI * x.share).toFixed(1) + __LS('M a year of rent dark. Re-letting: about ') + Math.max(1, x.relet || 1) + __LS(' quarter') + ((x.relet || 1) === 1 ? '' : 's') + __LS(' to go') + (window.Staff && Staff.hasRole(__LS('asset')) ? '' : __LS(' (an Asset Manager would speed it up)')) + __LS('.</div></div></div>'));
    }));
    return rows.length ? __LS('<div class="jr-sec">Tenants to watch</div>') + rows.join('') : '';
  }
  function casesHTML() {
    if (!window.Agents) return '';
    const C = Agents.storyCases();
    if (!C.length) return '';
    return __LS('<div class="jr-sec">Cases: put someone on it</div>') + C.map(c => {
      const w = Agents.who(c.id);
      return __LS('<div class="dr-row"><div class="dr-main"><b>') + esc(c.title) + __LS('</b><div class="sml-note">') + (w ? esc(c.effect(w.s)) : __LS('Assign a staff member (a bonus), a director (political capital) or a specialist (a fee).')) + __LS('</div></div><div class="dr-acts">') + agentBtn(c.id) + __LS('</div></div>');
    }).join('');
  }
  function influenceHTML() {
    const b = (window.GameState && GameState.board) || {}, pcap = b.politicalCapital || 0, max = b.maxCapital || 8;
    const gala = window.Board && Board.galaOk ? !Board.galaOk() : b.galaYear === GameState.meta.year;   // round 38: every 2 years
    const camp = window.PR ? PR.active() : [];
    return __LS('<div class="jr-sec">Influence</div><div class="dr-row"><div class="dr-main"><b>Political capital: ') + pcap + ' / ' + max + '</b>' +
      __LS('<div class="sml-note">Earned at board meetings and in stories. Spent on bank favours (Finance), trades with directors, story choices, and directors working your cases.</div></div>') +
      __LS('<div class="dr-acts"><button class="btn btn-secondary btn-sm" id="dr-gala"') + (gala || pcap >= max ? __LS(' disabled') : '') + '>' + (gala ? __LS('Next gala: Year ') + Board.galaNext() : __LS('Host a charity gala: $') + Board.galaCost().toFixed(1) + __LS('M for +1')) + __LS('</button></div></div>') +
      (function () {   // round 38: crisis only, once per crisis
        const t = window.Crisis ? Crisis.canTrust() : { show: false };
        return t.show ? __LS('<div class="dr-row"><div class="dr-main"><b>Ask the market for trust</b><div class="sml-note">A short video to the shareholders, then every call they ask for. Share price +3% for 2 quarters, Petrova +1. Once per crisis.</div></div>') +
          __LS('<div class="dr-acts"><button class="btn btn-secondary btn-sm" id="dr-trust"') + (t.ok ? '' : __LS(' disabled title="') + esc(t.why || '') + '"') + '>' + (t.ok ? __LS('Address the shareholders: $0.1M, 1 political capital') : esc(t.why || '')) + __LS('</button></div></div>') : '';
      })() +
      __LS('<div class="dr-row"><div class="dr-main"><b>Campaigns</b><div class="sml-note">') +
      (camp.length ? camp.map(c => esc(c.name) + ' (' + (c.lift >= 0 ? '+' : '−') + Math.abs(c.lift * 100).toFixed(1) + __LS('% on the share price, ') + (c.until - ((GameState.meta.year - 1) * 4 + GameState.meta.quarter)) + __LS(' qtrs left)')).join('; ')
                   : __LS('None running. Sponsorships and PR offers arrive in your inbox every year or so (more often with a Head of IR).')) + __LS('</div></div></div>');
  }
  function render() {
    const box = document.getElementById('stories-body'); if (!box || !window.GameState) return;
    const all = entries(), act = all.filter(e => e.status === 'Active'), done = all.filter(e => e.status !== 'Active');
    const card = e => __LS('<div class="jr-card') + (e.status === 'Active' ? '' : __LS(' jr-done')) + __LS('"><img src="') + e.face + __LS('" alt="" onerror="this.style.visibility=\'hidden\'">') +
      __LS('<div class="jr-main"><div class="jr-h"><b>') + esc(e.title) + __LS('</b><span class="jr-chip">') + esc(e.status) + __LS('</span></div>') +
      __LS('<div class="jr-now">') + esc(e.now) + __LS('</div>') + (e.next ? __LS('<div class="jr-next"><b>Next:</b> ') + esc(e.next) + __LS('</div>') : '') +
      (e.log && e.log.length ? __LS('<div class="jr-log">') + e.log.slice(-5).map(x => __LS('<div><span>') + yq(x.q) + __LS('</span> ') + esc(x.t) + __LS('</div>')).join('') + __LS('</div>') : '') + __LS('</div></div>');
    // round 25: the ending is the prize; say so where the stories live
    const NY = (window.Mod && Mod.maxYears) ? Mod.maxYears() : 15;   // MOD「百年长局」
    const left = Math.max(0, NY - GameState.meta.year), eg = window.Ending && Ending.gallery ? Object.keys(Ending.gallery().main).length : 0;
    const head = __LS('<div class="dr-end">Year ') + Math.min(NY, GameState.meta.year) + __UN(' of ' + NY + '. ', ' / ' + NY + '。') + (left ? __LS('Your ending is being written by what you do here: every story below has its own last page.') : __LS('The last year. Your ending is close.')) +
      (window.Ending ? __LS(' <span>Endings found: ') + eg + __LS(' of ') + Ending.ALL.length + __LS('</span>') : '') + __LS('</div>');
    box.innerHTML = head + dealsHTML() + worksHTML() + casesHTML() + tenantsHTML() +
      __LS('<div class="jr-sec">Stories</div>') + (act.length ? act.map(card).join('') : __LS('<p class="text-muted">No stories yet. They start at board meetings and in your inbox.</p>')) +
      (done.length ? __LS('<div class="jr-sec">Finished stories</div>') + done.map(card).join('') : '') +
      influenceHTML() +
      __LS('<p class="sml-note" style="margin-top:10px">More stories will find you. Stories you have not met yet stay hidden.</p>');
    const after = () => render();
    box.querySelectorAll('[data-case]').forEach(b => b.onclick = () => Agents.openPicker(b.dataset.case, after));
    box.querySelectorAll('[data-wd]').forEach(b => b.onclick = () => { const r = Deals.withdraw(b.dataset.wd); if (window.UI) { UI.showToast(r.message, r.success ? __LS('success') : __LS('error')); UI.renderAll(); } render(); });
    box.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => Deals.openPlan(b.dataset.plan));
    const tr = document.getElementById('dr-trust');
    if (tr) tr.onclick = () => { const r = Crisis.trust(); if (window.UI) { UI.showToast(r.message, r.success ? __LS('success') : __LS('error')); UI.renderAll(); } render(); };
    const g = document.getElementById('dr-gala');
    if (g) g.onclick = () => { const r = Board.hostGala(); if (window.UI) { UI.showToast(r.message, r.success ? __LS('success') : __LS('error')); UI.renderAll(); } render(); };
  }
  const activeCount = () => entries().filter(e => e.status === 'Active').length;

  return { render, entries, activeCount };
})();
