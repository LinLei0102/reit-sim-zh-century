/* ============================================================================
   gary.js — STORY 6: GARY (round 15). window.Gary

   Your brother-in-law Gary runs Lakeside Property Services. He wants the
   contract to manage our buildings, and offers you 40% of his firm.

   The legal US way, simplified: a RELATED-PARTY TRANSACTION. An executive may
   own part of a firm that does business with the company if it is disclosed
   in the proxy statement (any deal over $120,000 with an executive's family)
   and approved by the independent directors, on terms someone can call
   "market" (the fee sits at the top of the range). No kickbacks: you BUY
   the stake at a fair price, sit out the vote, and earn its share of profits.

   Act 1  Year 3 (inbox): the offer. Stake + board vote / contract only /
          open tender.
   Vote   next meeting: you leave the room; the independent directors vote
          (odds from mood). Or withdraw.
   Run    the company pays 3.5% of rent instead of 2.5% (the extra 1% is in
          overheads); Lakeside earns ~30% on our fees; your 40% comes to you
          every quarter. The lake house summers count too ($0.1M a year).
   Act 2  is Gary any good? 4 in 10 decent; 6 in 10 a boiler fails in
          January (a building −5 points occupancy, ~$1M of repairs).
   Act 3  a year or more in, Nora prints page 212; Petrova raises it in the
          room: keep it / sell your stake back / end the contract.
   Exit   from Year 10, a national manager buys Lakeside at ~6x profit: your
          40% becomes a lump sum. During the Rennick war, the buyer is Rennick.
   ========================================================================== */

window.Gary = (() => {

  const rnd = () => Math.random();
  const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const fmt = n => Math.round(n * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const money = n => '$' + (Math.abs(n) >= 10 ? Math.abs(n).toFixed(0) : Math.abs(n).toFixed(2).replace(/\.?0+$/, '')) + 'M';   // round 30: $10M was printed as $1M
  const tq = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;
  const FACE = k => 'assets/faces/' + k + __LS('.jpg');
  const GARY = { name: __LS('Gary'), face: FACE(__LS('gary')), role: __LS('your brother-in-law, Lakeside Property Services') };
  const FIRM = __LS('Lakeside Property Services'), NORA = __LS('Nora Whitlock'), PAPER = __LS('Riverton Ledger');
  const STAKE = 0.40, PRICE = 0.5, FEE = 0.035, LOW = 0.025, MARGIN = 0.30, LAKE = 0.025;   // LAKE: $0.1M a year, per quarter

  function S() {
    const s = Story.S();
    if (!s.gary) s.gary = { stage: __LS('wait'), stake: 0, earned: 0, log: [] };
    return s.gary;
  }
  const has = id => window.Directors && Directors.has(id);
  const lead = (a, b) => has(a) ? a : b;
  const remember = (id, d, why) => { if (has(id)) Directors.remember(id, d, why); };
  const say = (from, role, title, body, face) => { if (window.Inbox) Inbox.message(from, role, title, body, face); };
  const oneOff = d => { GameState._pendingUnusual = fmt((GameState._pendingUnusual || 0) - d); };
  const me = () => Pay.L();
  const nums = rows => __LS('<table class="dv-nums">') + rows.map(r => __LS('<tr><td>') + r[0] + __LS('</td><td>') + r[1] + __LS('</td></tr>')).join('') + __LS('</table>');
  const voice = (id, text) => !has(id) ? '' : __LS('<div class="dv"><img src="') + FACE(id) + __LS('" alt=""><div><b>') + Directors.name(id).replace(/^(Chairman|Chair|Director) /, '') + ':</b> ' + text + __LS('</div></div>');
  const note = t => S().log.push({ q: tq(), t });
  const running = () => [__LS('run')].indexOf(S().stage) > -1;
  const rentQ = () => Math.max(0, (GameState.pnl && GameState.pnl.netRentalRevenue) || 0);    // last quarter's rent collected
  const rentY = () => rentQ() * 4;

  /* What the company pays on top of the cheapest bid, per quarter (financials.js G&A). */
  const feeQ = () => running() || (S().stage === 'sold' && S().buyer === 'rennick' && !S().rennickEnded) ? fmt(rentQ() * (FEE - LOW)) : 0;
  /* Lakeside's profit from our contract, a year, and your share of it. */
  const profitY = () => rentY() * FEE * MARGIN;
  const mineY = () => profitY() * S().stake;

  // ============================================================================
  // EVERY QUARTER
  // ============================================================================
  function processQuarter(out) {
    const g = S(), G = GameState, s = Story.S(), now = tq();
    if (G.meta.gameOver) return;
    try { yardQuarter(out); } catch (e) { if (window.console) console.warn(__LS('yard'), e); }   // round 30
    // Act 1: Gary turns up in Year 3, once we run a few buildings
    if (g.stage === 'wait') {
      if (G.meta.year >= 3 && (G.portfolio || []).length >= 3 && !s.due) { g.stage = __LS('offer'); s.due = __LS('gary_offer'); }
      return;
    }
    if (g.stage === 'run' || g.stage === 'sold') lake();
    if (g.stage !== 'run') return;
    // your 40%, every quarter
    if (g.stake > 0) { const d = fmt(rentQ() * FEE * MARGIN * g.stake); me().cash = fmt(me().cash + d); g.earned = fmt(g.earned + d); }
    // Act 2: is Gary any good?
    if (!g.quality) g.quality = rnd() < 0.4 ? __LS('decent') : __LS('corners');
    if (!g.act2Q) g.act2Q = now + rint(3, 6);
    if (!g.act2Done && now >= g.act2Q) { g.act2Done = true; act2(out); }
    // the cash-out, from Year 10
    if (g.stake > 0 && !g.saleQ && G.meta.year >= 10) g.saleQ = now + rint(0, 6);
    if (g.saleQ && now >= g.saleQ && g.stake > 0 && !s.due) { s.due = __LS('gary_sale'); g.saleQ = 9999; }
  }
  function lake() { const g = S(); if (g.lakeOff) return; me().cash = fmt(me().cash + LAKE); g.lakeTotal = fmt((g.lakeTotal || 0) + LAKE); }

  function act2(out) {
    const g = S(), G = GameState;
    if (g.quality === 'decent') {
      remember(lead(__LS('hassan'), __LS('mansour')), 0.5, __LS('Gary’s firm runs the buildings well'));
      say(__LS('Gary'), __LS('your brother-in-law'), __LS('Two years without a complaint'), __LS('Two years and not one tenant complaint. Hassan said "fine" to me in the lift. I am having it engraved.<div class="dv-nums">Gary turns out to be decent at this. Buildings run normally.</div>'), GARY.face);
      note(__LS('Gary turned out decent.'));
      return;
    }
    const p = (G.portfolio || []).filter(x => !x.underConstruction && !x.storyLock && !(window.Tenants && Tenants.isLocked(x))).sort((a, b) => b.currentValue - a.currentValue)[0];
    if (!p) return;
    const before = p.occupancy; p.occupancy = Math.max(0.3, fmt(p.occupancy - 0.05)); oneOff(1.0);
    g.boiler = p.name;
    out.push({ good: false, text: __LS('The boiler failed at ') + p.name + __LS(' in January. Lakeside had skipped the service. Occupancy ') + Math.round(before * 100) + '% → ' + Math.round(p.occupancy * 100) + __LS('%, repairs $1.0M.'), w: 8 });
    say(Directors.name(lead(__LS('hassan'), __LS('okafor'))), __LS('Director'), __LS('The boiler at ') + p.name,
      __LS('The boiler at ') + p.name + __LS(' failed in January. Lakeside had skipped the annual service "to save the client money". Three tenants gave notice. Repairs: $1.0M.<br><i>Your brother-in-law’s firm.</i>'), FACE(lead(__LS('hassan'), __LS('okafor'))));
    remember(lead(__LS('hassan'), __LS('mansour')), -1, __LS('Gary’s firm let a boiler fail'));
    note(__LS('The boiler failed at ') + p.name + '.');
  }

  // ============================================================================
  // THE MEETING
  // ============================================================================
  function agenda(year, items) {
    const g = S(); items = items || [];
    if (g.stage === 'vote' && g.voteYear !== year) { g.voteYear = year; items.push(voteItem()); }
    if (g.stage === 'run' && !g.page212 && tq() - (g.runQ || tq()) >= 4) { g.page212 = year; items.push(page212Item()); }
    if (g.buyer === 'rennick' && !g.rennickEnded && g.rennickAsked !== year) {
      g.rennickAsked = year;
      items.push({ lines: [[lead(__LS('chen'), __LS('okafor')), __LS('Rennick now manages our buildings, through Gary\u2019s old firm. Kessler reads every lease we sign. I want that contract ended.')]],
        choices: [
          { label: __LS('End it ($0.5M break fee)'), primary: true, detail: __LS('Kessler loses his window into our buildings; the extra fee stops. Chen +1.'), go: () => { remember(__LS('chen'), 1, __LS('you threw Rennick out of our buildings')); return endRennick(); } },
          { label: __LS('Keep it for now'), detail: __LS('His attacks keep landing 25% harder. Chen \u22121. He will ask again next year.'), go: () => { remember(__LS('chen'), -1, __LS('Rennick still manages our buildings')); return __LS('Rennick stays, for now.'); } },
        ] });
    }
    return items;
  }
  function voteOdds(lobby) {
    const ds = (GameState.board.directors || []).filter(d => d.id !== 'voss');
    const per = ds.map(d => {
      let p = 0.55 + 0.1 * (d.attitude - 5) + (lobby ? 0.12 : 0);
      if (d.id === 'okafor') p -= 0.15; if (d.id === 'petrova') p -= 0.2; if (d.id === 'activist') p -= 0.3; if (d.id === 'hassan' || d.id === 'mansour') p -= 0.05;
      if (d.id === 'williams') p += 0.05; if (d.id === 'tex') p = 0.97;
      return clamp(p, 0.03, 0.97);
    });
    let dist = [1]; per.forEach(p => { const n = new Array(dist.length + 1).fill(0); dist.forEach((v, k) => { n[k + 1] += v * p; n[k] += v * (1 - p); }); dist = n; });
    const need = Math.floor(per.length / 2) + 1;
    const gr = window.IndexFund && IndexFund.included && IndexFund.included() ? 0.20 : 0;   // round 43: Granite leans on the independent directors against family deals
    return { p: clamp(dist.slice(need).reduce((a, b) => a + b, 0) - gr, 0.02, 0.98), n: per.length, granite: !!gr };
  }
  function voteItem() {
    const g = S(), o = voteOdds(), fee = fmt(rentY() * FEE), extra = fmt(rentY() * (FEE - LOW));
    return { lines: [[lead(__LS('okafor'), Directors.chair()), __LS('Item four. A related-party transaction: ') + FIRM + __LS(', owned by the CEO’s brother-in-law, 40% by the CEO. The CEO will leave the room.')],
                     [lead(__LS('petrova'), __LS('okafor')), __LS('Three and a half percent, against two and a half from the cheapest bid. We should be asking why.')],
                     [lead(__LS('williams'), __LS('chen')), __LS('It is disclosed, the fairness opinion is in the pack, and the man is family. Let us vote.')]],
      note: __LS('The contract: ') + money(fee) + __LS(' a year (') + money(extra) + __LS(' more than the cheapest bid). If approved, your 40% of Lakeside pays you about ') + money(fmt(rentY() * FEE * MARGIN * STAKE)) + __LS(' a year. Disclosed in the proxy statement.'),
      choices: [
        { label: __LS('Leave the room and let them vote (about ') + Math.round(o.p * 10) + __LS(' in 10 it passes)'), primary: true, detail: __LS('The independent directors decide. Okafor and Petrova are sceptical; Williams does not mind if the dividend is fine.'),
          go: () => {
            if (rnd() < o.p) { g.stage = __LS('run'); g.runQ = tq(); note(__LS('The board approved the Lakeside contract.')); if (window.IndexFund && IndexFund.family) IndexFund.family(__LS('lakeside')); remember(__LS('petrova'), -0.5, __LS('the Lakeside contract')); return __LS('You come back in. Approved. Lakeside manages our buildings from next quarter; your 40% starts paying.'); }
            g.stage = __LS('voted_down'); g.stake = 0; me().cash = fmt(me().cash + PRICE); g.lakeOff = true; note(__LS('The board said no to Lakeside.'));
            return __LS('You come back in. Rejected. Gary buys your stake back at what you paid. He says the board "is not family".'); } },
        { label: __LS('Call around first (1 political capital), then leave the room: about ') + Math.round(voteOdds(true).p * 10) + __LS(' in 10'), detail: __LS('A word with each director before the vote. You have ') + ((GameState.board && GameState.board.politicalCapital) || 0) + '.',
          disabled: ((GameState.board && GameState.board.politicalCapital) || 0) < 1, why: __LS('Needs 1 political capital'),
          go: () => { GameState.board.politicalCapital -= 1;
            if (rnd() < voteOdds(true).p) { g.stage = __LS('run'); g.runQ = tq(); note(__LS('The board approved the Lakeside contract.')); remember(__LS('petrova'), -0.5, __LS('the Lakeside contract')); return __LS('You come back in. Approved. Lakeside manages our buildings from next quarter; your 40% starts paying.'); }
            g.stage = __LS('voted_down'); g.stake = 0; me().cash = fmt(me().cash + PRICE); g.lakeOff = true; note(__LS('The board said no to Lakeside.'));
            return __LS('You come back in. Rejected, despite the calls. Gary buys your stake back at what you paid.'); } },
        { label: __LS('Withdraw: give Gary the contract without your stake'), detail: __LS('Gary sells your 40% back at cost. The contract still goes to family, but you earn nothing from it except the lake house.'),
          go: () => { g.stake = 0; me().cash = fmt(me().cash + PRICE); g.stage = __LS('run'); g.runQ = tq(); g.plainContract = true; note(__LS('Gary got the contract, no stake.')); return __LS('Gary manages our buildings. Your stake is his again.'); } },
        { label: __LS('Withdraw entirely: open tender'), detail: __LS('Gary buys your stake back. The cheapest bidder wins. Hassan +1. Thanksgiving is cancelled.'),
          go: () => { g.stake = 0; me().cash = fmt(me().cash + PRICE); g.stage = __LS('tender'); g.lakeOff = true; remember(lead(__LS('hassan'), __LS('mansour')), 1, __LS('an open tender')); note(__LS('Open tender; Gary lost.')); return __LS('The cheapest bidder won. Gary is not answering your calls.'); } },
      ] };
  }
  function page212Item() {
    const g = S(), stake = g.stake > 0, inIdx = window.IndexFund && IndexFund.included();
    return { lines: [[lead(__LS('petrova'), __LS('okafor')), __LS('Nora Whitlock read page 212 of our proxy statement. This morning’s Ledger: "') + (stake ? __LS('CEO owns 40% of the firm that manages his REIT’s buildings') : __LS('CEO’s brother-in-law manages REIT’s buildings')) + __LS('." It is all legal and all disclosed. It is also on the front page.')],
                     [lead(__LS('williams'), __LS('chen')), __LS('Disclosed is disclosed.')]],
      note: (stake ? __LS('Your 40% has paid you ') + money(g.earned) + __LS(' so far, about ') + money(mineY()) + __LS(' a year now. ') : '') + __LS('The company pays about ') + money(rentY() * (FEE - LOW)) + __LS(' a year more than the cheapest bid.'),
      choices: [
        { label: __LS('Keep it as it is'), detail: __LS('Share price −3%. Petrova −2.') + (inIdx ? __LS(' Granite marks your pay down at the next say on pay vote (−15).') : ''),
          go: () => { GameState.company.sharePrice = fmt(GameState.company.sharePrice * 0.97); remember(__LS('petrova'), -2, __LS('page 212')); g.flagged = true; return __LS('No comment. The story ran for two days.'); } },
        ...(stake ? [{ label: __LS('Sell your stake back to Gary'), detail: __LS('At cost plus 5% a year held. You keep what it has paid you. Gary still manages the buildings; the story calms down. Petrova +0.5.'),
          go: () => { const yrs = (tq() - g.runQ) / 4, px = fmt(PRICE * Math.pow(1.05, yrs)); me().cash = fmt(me().cash + px); g.stake = 0; g.stage = __LS('run'); g.plainContract = true; g.soldBack = true; remember(__LS('petrova'), 0.5, __LS('you sold your Lakeside stake')); note(__LS('Sold the Lakeside stake back.')); return __LS('Gary paid ') + money(px) + __LS(' for your 40%. "Pleasure doing business, family."'); } }] : []),
        { label: __LS('End the contract'), detail: __LS('The extra fee stops. ') + (stake ? __LS('Gary buys your stake back at cost. ') : '') + __LS('No more lake house. Petrova +1. Thanksgiving is cancelled.'),
          go: () => { if (g.stake > 0) me().cash = fmt(me().cash + PRICE); g.stake = 0; g.stage = __LS('ended'); g.endedYear = GameState.meta.year; g.lakeOff = true; remember(__LS('petrova'), 1, __LS('you ended the Lakeside contract')); note(__LS('Ended the Lakeside contract.')); return __LS('Lakeside is out. Your sister-in-law has unfollowed you.'); } },
      ] };
  }

  // ============================================================================
  // THE CARDS
  // ============================================================================
  const CARDS = [
    { id: __LS('gary_offer'), system: true, story: true,
      build() {
        const g = S(); if (g.stage !== 'offer') return null;
        const fee = fmt(rentY() * FEE), extra = fmt(rentY() * (FEE - LOW)), yours = fmt(rentY() * FEE * MARGIN * STAKE);
        return { title: __LS('Gary would like to manage our buildings'), from: __LS('Gary, your brother-in-law'), face: GARY.face,
          body: __LS('"I have built ') + FIRM + __LS(' into something real. I would like to manage your buildings, and I would like you to own 40% of it. Fair price, $0.5M, everything above board. Family should share in family business. Also, the lake house is free most summers."') +
                nums([[__LS('His bid'), money(fee) + __LS(' a year (3.5% of rent)')], [__LS('The cheapest bid'), money(fmt(rentY() * LOW)) + __LS(' a year (2.5%)')], [__LS('Extra cost to the company'), money(extra) + __LS(' a year')],
                      [__LS('Your 40% would pay you'), __LS('about ') + money(yours) + __LS(' a year, growing with our rent')], [__LS('Your own cash'), money(me().cash)]]) +
                __LS('<div class="dv-nums">The legal way: a related-party transaction. You buy the stake at a fair price, it is disclosed in the proxy statement, and the independent directors vote on the contract while you leave the room.</div>') +
                voice(lead(__LS('okafor'), __LS('petrova')), __LS('"Whatever you decide, it goes in the proxy statement."')),
          choices: [
            { label: __LS('Buy 40% of Lakeside ($0.5M of your own) and put the contract to the board'), detail: __LS('The board votes at the next meeting. The lake house is yours most summers ($0.1M a year).'),
              check: () => me().cash >= PRICE, checkMsg: __LS('You need $0.5M of your own'),
              apply() { me().cash = fmt(me().cash - PRICE); g.stake = STAKE; g.stage = __LS('vote'); note(__LS('Bought 40% of Lakeside.')); return __LS('You own 40% of ') + FIRM + __LS('. The contract goes to the board at the next meeting.'); } },
            { label: __LS('Give Gary the contract, no stake'), detail: __LS('Family business, without your money in it. The company pays the extra ') + money(extra) + __LS(' a year; you get the lake house summers.'),
              apply() { g.stage = __LS('run'); g.runQ = tq(); g.plainContract = true; note(__LS('Gary got the contract, no stake.')); return __LS('Gary is our property manager. Thanksgiving has never been warmer.'); } },
            { label: __LS('Run an open tender'), detail: __LS('The cheapest bid wins. Hassan +1. Thanksgiving is going to be awkward.'),
              apply() { g.stage = __LS('tender'); g.lakeOff = true; remember(lead(__LS('hassan'), __LS('mansour')), 1, __LS('an open tender')); note(__LS('Open tender; Gary lost.')); return __LS('The lowest bidder won. Gary says he is "not upset".'); } },
          ] };
      } },
    { id: __LS('gary_sale'), system: true, story: true,
      build() {
        const g = S(); if (g.stage !== 'run' || !(g.stake > 0)) return null;
        const rennick = window.War && [__LS('war'), __LS('crisis')].indexOf(War.W().stage) > -1 && GameState.rivals && GameState.rivals.ren && !GameState.rivals.ren.gone;
        const lump = fmt(profitY() * 2 * 6 * g.stake);           // our contract is about half of Lakeside's business
        const buyer = rennick ? __LS('Rennick Capital') : __LS('Crestline, a national property manager');
        return { title: __LS('Gary is selling Lakeside'), from: __LS('Gary, your brother-in-law'), face: GARY.face,
          body: '"' + buyer + __LS(' will buy all of Lakeside at six times profit. Your 40% comes to about ') + money(lump) + __LS('. I am buying a second lake house. You should too."') +
                nums([[__LS('Your 40%'), money(lump)], [__LS('Paid to you so far'), money(g.earned)], [__LS('The buyer'), buyer]]) +
                (rennick ? voice(lead(__LS('chen'), __LS('okafor')), __LS('"Rennick would be managing our buildings. Kessler would see every lease we have."')) : ''),
          choices: [
            { label: __LS('Sell: ') + money(lump) + __LS(' to you'), detail: rennick ? __LS('Kessler’s firm manages our buildings until we end it: his attacks land 25% harder (he sees our rent roll). Ending it costs a $0.5M break fee.') : __LS('The new owner keeps our contract at the normal 2.5%: the extra fee stops.'),
              apply() { me().cash = fmt(me().cash + lump); g.sold = lump; g.stake = 0; g.stage = __LS('sold'); g.buyer = rennick ? __LS('rennick') : __LS('crestline'); g.lakeOff = false;
                        if (rennick && window.War) War.W().lakeside = true; note(__LS('Lakeside sold to ') + buyer + '.');
                        return __LS('Sold. ') + money(lump) + __LS(' is yours. Gary sent a photo of a dock.'); } },
            { label: __LS('Keep your 40%'), detail: __LS('Lakeside stays Gary’s and yours; the quarterly payments continue.'), apply() { return __LS('Gary is disappointed, but understands. He mostly understands.'); } },
          ] };
      } },
  ];
  if (window.World && World.DECISIONS) CARDS.forEach(c => { if (!World.DECISIONS.some(d => d.id === c.id)) World.DECISIONS.push(c); });

  /* -- round 30: THE OLD YARD. An insider sale, legal if disclosed and approved.
     Years 9 to 12 (the busy middle years are over), once: the family company
     (you and Gary, half each) owns Riverside Salvage, a scrap yard by the river.
     Gary pitches it as "industrial outdoor storage". You pick the premium over
     its value: +5%, +15% or +30%, and may spend 2 political capital lobbying the
     independent directors. You leave the room; they vote at once.
       approve   +5% 90%, +15% 62%, +30% 38%; ±15 points from their mood; lobbying +25
       if yes    the REIT pays value + premium (NAV falls by the premium); the yard
                 joins the portfolio, let back to Riverside Salvage for 10 years
                 at about 8%; your half of the premium comes to you
       Nora      over the next two years she finds it: +5% 10%, +15% 30%, +30% 55%.
                 Price −4%, every director remembers it (Petrova most), and the
                 say on pay vote counts it (flagged).                          */
  const YARD_ID = __LS('ind_rsv'), YARD_TENANT = __LS('riverside_salvage');
  const Y = () => { const g = S(); if (!g.yard) g.yard = { stage: __LS('wait') }; return g.yard; };
  const YARD_OK = { 0.05: 0.90, 0.15: 0.62, 0.30: 0.38 }, YARD_LEAK = { 0.05: 0.10, 0.15: 0.30, 0.30: 0.55 };
  const cap = () => (GameState.board && GameState.board.politicalCapital) || 0;
  function yardOdds(pct, lobby) {
    const ds = (GameState.board.directors || []).filter(d => d.id !== 'tex' && d.id !== 'voss');
    const avg = ds.length ? ds.reduce((a, d) => a + d.attitude, 0) / ds.length : 5;
    const gr = window.IndexFund && IndexFund.included && IndexFund.included() ? 0.20 : 0;   // round 43: Granite opposes family deals
    return clamp(YARD_OK[pct] + clamp((avg - 5) * 0.03, -0.15, 0.15) + (lobby ? 0.25 : 0) - gr, 0.05, 0.97);
  }
  function yardQuarter(out) {
    const y = Y(), G = GameState, s = Story.S(), now = tq();
    const g = S(), saleSoon = g.saleQ && g.saleQ < 9999 && now >= g.saleQ - 1;   // Gary selling Lakeside goes first
    if (y.stage === 'wait' && !saleSoon && G.meta.year >= 9 && G.meta.year <= 12 && !s.due && (G.portfolio || []).length >= 4 && rnd() < 0.35) {
      y.value = clamp(Math.round((G.balance.totalAssets || 300) * 0.035), 8, 20); y.stage = __LS('offer'); s.due = __LS('gary_yard'); return;
    }
    if (y.stage === 'done' && !y.exposed && now > y.q && now <= y.q + 8 && rnd() < YARD_LEAK[y.pct] / 8) yardLeak(out);
  }
  function yardBuy(pct) {
    if (window.IndexFund && IndexFund.family) IndexFund.family(__LS('yard'));   // round 43
    const y = Y(), G = GameState, V = y.value, P = fmt(V * (1 + pct));
    const M = { id: YARD_ID, n: __LS('Riverside Salvage Yard'), t: __LS('industrial'), ti: __LS('suburban'), z: __LS('southside'), o: __LS('you'), x: 44, y: 90, v: V, cap: 8, occ: 100,
                ph: __LS('industrial_riverside_salvage'), noi: fmt(V * 0.08), story: __LS('The family scrap yard by the river, sold to the REIT by you and Gary. Let back to Riverside Salvage for 10 years.') };
    const p = Properties.fromMaster(M, true);
    Object.assign(p, { purchasePrice: P, currentValue: V, baseValue: V, vb: null, quarterOwned: 0, askingPrice: null, occupancy: 1,
                       lease: { type: __LS('single'), positions: [{ t: YARD_TENANT, share: 1, q: 40 }] } });
    if (!G.tenants[YARD_TENANT]) G.tenants[YARD_TENANT] = { id: YARD_TENANT, name: __LS('Riverside Salvage'), industry: __LS('Scrap metal (Gary)'), story: __LS('Gary\u2019s family scrap business.'), coverage: 1.8, base: 1.8, trend: 0, esc: 0.02, status: __LS('active'), history: [] };
    G.portfolio.push(p);
    const fee = Properties.transactionFee ? Properties.transactionFee(P) : 0;
    G.balance.cash = fmt(G.balance.cash - P - fee);
    const mine = fmt((P - V) / 2); me().cash = fmt(me().cash + mine);
    Object.assign(y, { stage: __LS('done'), pct, price: P, mine, q: tq() });
    note(__LS('The REIT bought the old yard for ') + money(P) + __LS(' (value ') + money(V) + ').');
    return { P, V, mine };
  }
  function yardLeak(out) {
    const y = Y(); y.exposed = true; S().flagged = true;
    GameState.company.sharePrice = fmt(GameState.company.sharePrice * 0.96);
    (GameState.board.directors || []).forEach(d => { if (d.id !== 'tex' && d.id !== 'voss') remember(d.id, d.id === 'petrova' ? -4 : -2, __LS('the scrap yard sold to the company by the CEO\u2019s family')); });
    say(NORA, __LS('Reporter, ') + PAPER, __LS('The CEO\u2019s scrap yard'), __LS('The Ledger, page one: "') + GameState.company.name + __LS(' paid ') + money(y.price) + __LS(' for a scrap yard owned by its CEO and his brother-in-law. Independent valuers put it at ') + money(y.value) + __LS('." It was disclosed, it was approved, and it is on the front page.') +
        __LS('<div class="dv-nums">Share price −4%. Every director remembers it; Petrova most of all. Proxy advisers will mention it at the next say on pay vote.</div>'), FACE(__LS('journalist')));
    note(__LS('Nora found the yard deal.'));
    if (out) out.push({ good: false, text: __LS('The Ledger: "The CEO\u2019s scrap yard". Share price −4%.') });
  }
  const yardEnding = () => { const y = Y(); return y.stage === 'done' && (GameState.portfolio || []).some(p => p.id === YARD_ID) ? (y.exposed ? __LS('exposed') : __LS('quiet')) : y.stage === 'done' ? __LS('quiet') : null; };
  CARDS.push({ id: __LS('gary_yard'), system: true, story: true, holdQ: 0,   // round 39: take it or leave it, 4 options
    build() {
      const y = Y(); if (y.stage !== 'offer') return null;
      const V = y.value, row = pct => [money(V * (1 + pct)) + ' (+' + Math.round(pct * 100) + '%)', __LS('you pocket ') + money(V * pct / 2) + __LS('; the board says yes about ') + Math.round(yardOdds(pct, false) * 100) + '% (' + Math.round(yardOdds(pct, true) * 100) + __LS('% if you lobby); Nora finds it ') + Math.round(YARD_LEAK[pct] * 100) + '%'];
      const opt = (pct, lobby) => ({ label: __LS('Sell at +') + Math.round(pct * 100) + '%: ' + money(V * (1 + pct)) + (lobby ? __LS(', and lobby the independent directors (2 political capital)') : ''),
        detail: __LS('Board yes ') + Math.round(yardOdds(pct, lobby) * 100) + __LS('%. You get ') + money(V * pct / 2) + __LS('. The company overpays by ') + money(V * pct) + '.',
        check: () => (!lobby || cap() >= 2) && (window.Revolver && GameState.revolver ? Revolver.spendable() : GameState.balance.cash) >= V * (1 + pct), checkMsg: lobby && cap() < 2 ? __LS('Not enough political capital') : __LS('Not enough cash and credit line'),
        apply() {
          if (lobby) GameState.board.politicalCapital = cap() - 2;
          if (rnd() >= yardOdds(pct, lobby)) {
            Y().stage = __LS('declined'); remember(__LS('petrova'), -0.5, __LS('you asked us to buy your family\u2019s yard')); note(__LS('The independent directors said no to the yard.'));
            return __LS('The independent directors said no, politely. Gary said "their loss" and hung up.');
          }
          const r = yardBuy(pct);
          say(GARY.name, GARY.role, __LS('Pleasure doing business'), __LS('Wired. Your half of the premium: ') + money(r.mine) + __LS('. I told Dad. He said "a REIT bought the scrap yard?" twice.'), GARY.face);
          return __LS('Approved. The REIT bought Riverside Salvage Yard for ') + money(r.P) + __LS(' (value ') + money(r.V) + '). ' + money(r.mine) + __LS(' is yours.');
        } });
      return { title: __LS('Gary has an idea about the old yard'), from: GARY.name, face: GARY.face,
        body: __LS('"Remember the old scrap yard by the river? Riverside Salvage. The family company still owns it, you and me, half each. Your REIT buys industrial, right? It is called <i>industrial outdoor storage</i> now, the hottest thing in real estate. Salvage leases it back, we take the cash. I had it valued at ') + money(V) + __LS('. A <i>nice</i> price, though."') +
              nums([[__LS('Value'), money(V) + __LS(', let back at about 8% for 10 years')]].concat([0.05, 0.15, 0.30].map(row))) +
              __LS('<div class="dv-nums">Jenkins: "A related-party sale. Legal if it is disclosed and the independent directors approve it. You leave the room while they vote."</div>'),
        choices: [opt(0.05, false), opt(0.15, false), opt(0.30, true),
          { label: __LS('No: keep the family out of the company'), detail: __LS('Petrova +0.5. Gary sulks until Thanksgiving.'), apply() { Y().stage = __LS('refused'); remember(__LS('petrova'), 0.5, __LS('you kept your family\u2019s yard out of the company')); return __LS('You said no. Gary said "fine" in the voice that means it is not.'); } }] };
    } });
  if (window.World && World.DECISIONS && !World.DECISIONS.some(d => d.id === 'gary_yard')) World.DECISIONS.push(CARDS[CARDS.length - 1]);

  /* Rennick bought Lakeside: end the contract from the war profile or here. */
  function endRennick() { const g = S(); if (g.buyer !== 'rennick' || g.rennickEnded) return ''; g.rennickEnded = true; oneOff(0.5); if (window.War) War.W().lakeside = false; return __LS('Rennick no longer manages our buildings. Break fee $0.5M.'); }

  /* The ending card. */
  function ending() {
    const g = S();
    if (g.stage === 'sold') return g.buyer === 'rennick' ? __LS('rennick') : __LS('dock');
    if (g.stage === 'run') return __LS('still');
    if (g.stage === 'ended') return __LS('thanksgiving');
    if (g.stage === 'voted_down') return __LS('notfamily');
    if (g.stage === 'tender') return __LS('never');
    return __LS('none');
  }
  /* For the say on pay vote (listing.js). */
  const flagged = () => !!S().flagged;
  function debug(o) { Object.assign(S(), o || {}); return S(); }

  return { S, processQuarter, agenda, feeQ, mineY, profitY, ending, flagged, endRennick, debug, voteOdds, FIRM, Y, yardOdds, yardBuy, yardLeak, yardEnding };
})();
