/* ============================================================================
   war.js — STORY 3: THE RENNICK WAR (round 13; STORY_RENNICK_DRAFT.md v4).

   Act 0  Year 5 meeting: Jack Morrow retires and sells Morrow Plaza. Chen
          wants it, Okafor objects. An auction against Kessler in the room.
          Win and the war starts; pass and Rennick grows (no war).
   War    Kessler attacks between meetings (a leak, then a short report by a
          forensic audit firm, then a jab every year or so). Every attack has
          a political answer, a money answer, or take the hit. The board
          argues about each one at the next meeting.
   Weapons (Rennick's profile, once a year each): the bank squeeze, our own
          leak, and in his crisis a standing order to block his asset sales.
          Tex doubles every political hit; a Head of IR fights the press war.
   Act 3  When his books crack (debt above 58% or uncovered dividend in a
          crisis), his lenders make him sell. We block, never buy.
   Act 4  His price below 60% of his NAV: Chen moves the takeover at the
          meeting. Three gates: our board, Kessler's resistance, his
          shareholders. Success: his buildings and debt are ours.
   Losing When WE are weak (our price under 65% of NAV, debt over 55%),
          Kessler buys our shares: 5% (news), 10% (he wants a seat), 15%
          (Dale Voss joins our board), 20% (a hostile bid: if our board
          accepts it, the run ends). Defences: a friendly investor, rallying
          the shareholders, a shareholder rights plan, fixing the numbers.

   Beats between meetings are World system cards served through Story's
   "due" slot; meeting beats come through Story.agenda() (story.js asks
   War.agenda()). Rennick's books live in rivals.js; this file only pushes
   on them (his borrowing cost, his price, his blocked sales, his frozen
   credit). Rewards go to you through Pay.reward().
   ========================================================================== */

window.War = (() => {

  const rnd = () => Math.random();
  const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const fmt = n => Math.round(n * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const money = n => '$' + Math.abs(n).toFixed(1) + 'M';
  const pc = n => Math.round(n) + '%';
  const tq = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;
  const FACE = k => 'assets/faces/' + k + __LS('.jpg');
  const KESSLER = { name: __LS('Brett Kessler'), face: 'assets/faces/ceo_ren.jpg', role: __LS('CEO, Rennick Capital') };
  const JACK = { name: __LS('Jack Morrow'), face: FACE(__LS('jack')), role: __LS('owner, Morrow Plaza') };
  const VOSS = { name: __LS('Dale Voss'), face: FACE(__LS('voss')), role: __LS('CFO, Rennick Capital') };
  const NORA = __LS('Nora Whitlock'), PAPER = __LS('Riverton Ledger'), MPZ = __LS('off_mpz'), K = __LS('ren');

  function W() {
    const s = Story.S();
    if (!s.war) s.war = { stage: __LS('wait'), heat: 0, stake: 0, used: {}, log: [] };
    return s.war;
  }
  const has = id => window.Directors && Directors.has(id);
  const tex = () => has(__LS('tex'));
  const ir = () => !!(window.Staff && Staff.hasRole && Staff.hasRole(__LS('ir')));
  const cap = () => (GameState.board && GameState.board.politicalCapital) || 0;
  const spendPC = n => { GameState.board.politicalCapital = Math.max(0, cap() - n); };
  const cash = d => { GameState.balance.cash = fmt(GameState.balance.cash + d); };
  const oneOff = d => { GameState._pendingUnusual = fmt((GameState._pendingUnusual || 0) - d); };
  const spend = () => (window.Revolver && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash;
  const price = (f) => { GameState.company.sharePrice = fmt(GameState.company.sharePrice * f); };
  const remember = (id, d, why) => { if (window.Directors && has(id)) Directors.remember(id, d, why); };
  const say = (from, role, title, body, face) => { if (window.Inbox) Inbox.message(from, role, title, body, face); };
  const nums = rows => __LS('<table class="dv-nums">') + rows.map(r => __LS('<tr><td>') + r[0] + __LS('</td><td>') + r[1] + __LS('</td></tr>')).join('') + __LS('</table>');
  const voice = (id, text) => !has(id) ? '' : __LS('<div class="dv"><img src="') + FACE(id) + __LS('" alt=""><div><b>') + Directors.name(id).replace(/^(Chairman|Director) /, '') + ':</b> ' + text + __LS('</div></div>');
  const lead = (a, b) => has(a) ? a : b;
  const R = () => GameState.rivals && GameState.rivals[K];
  const alive = () => !!R() && !R().gone;
  const navPS = () => { const r = R(); return r && r.shares ? (Rivals.value(K) + r.cash - r.debt) / r.shares : 0; };
  const ourPnav = () => { const n = GameState.ratios.navPerShare; return n > 0 ? GameState.company.sharePrice / n : 1; };
  const active = () => [__LS('war'), __LS('crisis')].indexOf(W().stage) > -1;
  const heat = d => { const w = W(); w.heat = clamp((w.heat || 0) + d, 0, 100); };
  const note = t => W().log.push({ q: tq(), t });
  const hitMult = () => (1 - (window.Agents ? Agents.strength(__LS('war')) : 0)) * (ir() ? 0.5 : 1) * (W().vossIn ? 1.25 : 1) * (W().lakeside ? 1.25 : 1);   // round 15: Rennick bought Gary's firm and reads our leases          // a Head of IR halves it; Voss on our board leaks to Kessler

  // -- the building -------------------------------------------------------------
  const mpz = () => (GameState.portfolio || []).concat(GameState.cityRivals || [], GameState.propertyMarket || []).find(p => p.id === MPZ) || null;
  function ensure() {
    const M = window.PROPERTIES_MASTER, G = GameState;
    if (!M || !M.SPECIALS || !M.SPECIALS.morrow_plaza || !window.Properties || !G.cityRivals || mpz()) return;
    if ([__LS('wait'), __LS('bid')].indexOf(W().stage) < 0) return;
    const p = Properties.fromMaster(M.SPECIALS.morrow_plaza, false);
    p.owner = __LS('none'); p.askingPrice = null; p.listedByOwner = false; p.storyLock = true;
    p.ownerNote = __LS('Jack Morrow’s building since 1986. Not for sale (yet).');
    G.cityRivals.push(p);
  }

  // ============================================================================
  // THE MEETING (Story.agenda calls this)
  // ============================================================================
  function agenda(year, items) {
    const w = W(); items = items || [];
    if (!alive()) return items;
    // Act 0: Jack's building, the Year 5 meeting (round 33: was Year 3; Kessler now strikes in the crisis)
    const harlowBig = items.some(it => it.card === 'story_harlow_offer' || it.card === 'story_harlow_loan');     // never two big cheques at one meeting
    if ((w.stage === 'wait' || w.stage === 'bid') && year >= 5 && !harlowBig && mpz() && !(GameState.portfolio || []).some(p => p.id === MPZ)) {
      w.stage = __LS('bid'); w.jack = fmt(mpz().currentValue); w.max = fmt(w.jack * (1.06 + rnd() * 0.06)); w.bid = w.jack;
      items.push({ guest: JACK, lines: [
        [lead(__LS('chen'), __LS('petrova')), __LS('Jack Morrow is retiring and selling Morrow Plaza: office, about ') + money(w.jack) + __LS(', a 9% yield on rent locked in for years. Kessler is already circling. We should have it.')],
        [__LS('guest'), __LS('Thirty-eight years I polished that lobby. I would like it to go to someone who will keep the lights on. Best price wins, though. Florida is not cheap.')],
        [lead(__LS('okafor'), __LS('williams')), __LS('Another ') + money(w.jack) + __LS(' of borrowing. This is how companies die.')]] });
      items.push(auctionItem(items));
      return items;
    }
    // Tex: the seventh seat, raised again while the war runs
    if (active() && !tex() && !(GameState.board.formerly || {}).tex && (w.texOffers || 0) > 0 && w.texOffers < 3 && w.texYear !== year) { w.texYear = year; items.push(texItem()); }
    // after the leak: Petrova against Chen
    if (w.leaked && !w.leakTalked && active()) {
      w.leakTalked = true;
      items.push({ lines: [[__LS('petrova'), __LS('That Ledger story was Kessler. Our shareholders asked me about it for a week. Stop the headlines.')],
                           [lead(__LS('chen'), __LS('williams')), __LS('Stop them? Hit him back, or he does it again.')]],
        choices: [
          { label: __LS('Hold fire'), detail: __LS('Kessler’s next attack waits a year. Chen −1.'), go: () => { w.holdUntil = tq() + 4; remember(__LS('chen'), -1, __LS('you held fire on Kessler')); remember(__LS('petrova'), 0.5, __LS('you kept us out of the papers')); return __LS('You held fire. The war cools, for now.'); } },
          { label: __LS('Hit back now'), detail: __LS('Your next weapon against Rennick costs no political capital (Chen’s contacts). Chen +1, Petrova −0.5.'), go: () => { w.freeShot = true; heat(10); remember(__LS('chen'), 1, __LS('you hit back at Kessler')); remember(__LS('petrova'), -0.5, __LS('more headlines')); return __LS('Chen made some calls. Your next shot at Rennick is on him (open Rennick’s profile in the league table).'); } },
        ] });
    }
    // after the audit: the whole board on how to hit back
    if (w.audited && !w.auditTalked && active()) {
      w.auditTalked = true;
      const lines = [[lead(__LS('chen'), __LS('petrova')), __LS('Kessler paid people to call us liars. My proposal: our banking friends call his lenders. Let him pay more for every dollar.')]];
      if (tex()) lines.push([__LS('tex'), __LS('Make that a double. I know his lenders in Dallas.')]);
      lines.push([lead(__LS('okafor'), __LS('petrova')), __LS('Or we pay down debt and let him wear himself out.')], [__LS('williams'), __LS('Or we end this quietly. I can have lunch with Kessler’s chairman.')]);
      items.push({ lines, choices: [
        { label: __LS('Chen’s way: the bank squeeze (2 political capital)'), detail: __LS('His borrowing cost +') + (tex() ? '1.0' : '0.5') + __LS('% for a year') + (tex() ? __LS(' (Tex doubles it)') : '') + __LS('. Chen +1, Okafor −0.5. You have ') + cap() + '.',
          disabled: cap() < 2 && !w.freeShot, why: __LS('Needs 2 political capital'), go: () => { const m = weapon(__LS('squeeze')); remember(__LS('chen'), 1, __LS('you squeezed Rennick')); remember(__LS('okafor'), -0.5, __LS('more war')); return m; } },
        { label: __LS('Okafor’s way: pay down debt and wait'), detail: __LS('Nothing happens to Kessler. Okafor +1, Chen −1.'), go: () => { remember(__LS('okafor'), 1, __LS('you kept your head')); remember(__LS('chen'), -1, __LS('you let Kessler off')); return __LS('The board noted it. Kessler did not.'); } },
        { label: __LS('Williams’s way: a quiet truce (2 political capital)'), detail: __LS('The war ends: no more attacks, no takeover. Ending: the truce. Williams +1, Chen −1.5.'),
          disabled: cap() < 2, why: __LS('Needs 2 political capital'), go: () => { spendPC(2); end(__LS('truce')); remember(__LS('williams'), 1, __LS('you made peace')); remember(__LS('chen'), -1.5, __LS('you made peace with Kessler')); return __LS('Williams and Rennick’s chairman had lunch. The war is over. Nobody won.'); } },
      ] });
    }
    // the shareholder rights plan, once Kessler holds 5% of us
    if (w.stake >= 5 && !w.pillUntil && !w.pillAsked && (W().stage !== 'done')) {
      w.pillAsked = true;
      items.push({ lines: [[__LS('williams'), __LS('Kessler owns ') + w.stake.toFixed(1) + __LS('% of us. I propose a shareholder rights plan: if anyone crosses 15% without this board’s blessing, every other shareholder buys new shares at half price.')],
                           [__LS('petrova'), __LS('A poison pill. The governance people will crucify us. Our shareholders should decide who owns this company.')]],
        choices: [
          { label: __LS('Adopt the rights plan (') + (tex() ? 1 : 2) + __LS(' political capital)'), detail: __LS('Kessler cannot go above 14.9%: no seat by force, no hostile bid. Lasts 3 years. Petrova −1.5, share price −2% (proxy advisers). He may fight it at the next meeting.'),
            disabled: cap() < (tex() ? 1 : 2), why: __LS('Not enough political capital'), go: () => { spendPC(tex() ? 1 : 2); w.pillUntil = tq() + 12; w.pillFight = rnd() < 0.6; remember(__LS('petrova'), -1.5, __LS('the poison pill')); remember(__LS('williams'), 1, __LS('the rights plan')); price(0.98); return __LS('Adopted. Kessler is capped at 14.9%.'); } },
          { label: __LS('No pill'), detail: __LS('Petrova +0.5. Kessler can keep buying.'), go: () => { remember(__LS('petrova'), 0.5, __LS('no poison pill')); return __LS('No pill. Petrova looked relieved.'); } },
        ] });
    }
    // Kessler fights the pill with a proxy fight
    if (w.pillUntil && w.pillFight && !w.pillFought && tq() > (w.pillQ || 0)) {
      w.pillFought = true;
      const y = window.Directors ? Directors.ytd() : null, beat = !!(y && y.you > y.sector), odds = beat ? 70 : 35;
      items.push({ guest: KESSLER, lines: [[__LS('guest'), __LS('Your shareholders deserve a choice, not a pill. I am asking them to scrap it.')]],
        effect: () => { if (rnd() * 100 < odds) return __LS('The shareholders voted with us (') + (beat ? __LS('we beat the rivals last year') : __LS('barely')) + __LS('). The pill stays.'); w.pillUntil = null; return __LS('The shareholders sided with Kessler. The pill is gone, and he is buying again.'); } });
    }
    // Kessler asks for a seat at 10%
    if (w.stake >= 10 && !w.seatAsked && !w.vossIn) {
      w.seatAsked = true;
      items.push({ guest: KESSLER, lines: [[__LS('guest'), __LS('I own ') + w.stake.toFixed(1) + __LS('% of this company. I want a seat for Dale Voss. You can give it to me, or I can take it at 15%.')]],
        choices: [
          { label: __LS('Give Voss the seat'), detail: __LS('Dale Voss joins the board now: he votes against you every time and leaks to Kessler (his attacks land 25% harder). Kessler stops buying for a year.'), go: () => { vossJoins(); w.pauseUntil = tq() + 4; return __LS('Dale Voss took his seat. He did not smile.'); } },
          { label: __LS('Refuse'), detail: __LS('He keeps buying. At 15% Voss joins anyway.'), go: () => { remember(__LS('williams'), 0.5, __LS('you refused Kessler a seat')); return __LS('Refused. Kessler said "see you at 15%".'); } },
        ] });
    }
    // the hostile bid at 20%: the board decides
    if (w.stake >= 20 && !w.bidVoted) {
      w.bidVoted = true;
      const dirs = GameState.board.directors || [], against = dirs.filter(d => d.id === 'voss' || d.attitude < 4.5).length;
      items.push({ guest: KESSLER, lines: [[__LS('guest'), __LS('Rennick offers every shareholder a 20% premium for the whole company. Your board should let them decide.')]],
        effect: () => {
          if (against * 2 > dirs.length) { end(__LS('prey')); GameState.meta.gameOver = true; GameState.meta.gameOverReason = __LS('Rennick Capital took over ') + GameState.company.name + __LS('. The board recommended Kessler’s offer, ') + against + __LS(' to ') + (dirs.length - against) + __LS('. Kessler kept the buildings and let the CEO go.'); if (window.Pay) Pay.onFired(); return __LS('The board recommended the offer, ') + against + __LS(' to ') + (dirs.length - against) + __LS('. It is over.'); }
          w.stake = 14; return __LS('The board rejected Kessler’s bid, ') + (dirs.length - against) + __LS(' to ') + against + __LS('. He sold some shares in a temper (stake 14%).');
        } });
    }
    // Act 4: the takeover
    if (active() && Rivals.pnav(K) > 0 && Rivals.pnav(K) < 0.6 && w.toYear !== year) {
      w.toYear = year;
      items.push(takeoverItem());
    }
    return items;
  }

  /* The auction, round by round, as meeting items appended to the list. */
  function auctionItem(list) {
    const w = W(), p = mpz(), fee = Properties.transactionFee(w.bid);
    const can = spend() >= w.bid + fee;
    return { lines: w.bid > w.jack ? [[__LS('note'), __LS('Kessler bids ') + money(w.bid) + '.']] : [],
      choices: [
        { label: (w.bid > w.jack ? __LS('Match: ') : __LS('Bid: ')) + money(w.bid), primary: true,
          detail: __LS('Morrow Plaza at ') + money(w.bid) + (w.bid > w.jack ? ' (' + Math.round((w.bid / w.jack - 1) * 100) + __LS('% over Jack’s price)') : __LS(', Jack’s asking price')) + __LS('. Rent about ') + money(p.annualNOI) + __LS(' a year.') + (can ? '' : __LS(' You cannot afford it: cash plus credit line is ') + money(spend()) + '.'),
          disabled: !can, why: __LS('Not enough cash plus credit line'),
          go: () => {
            const next = fmt(w.bid * 1.04);
            if (next > w.max) { return win(list); }                // Kessler stops
            w.bid = next; list.push(auctionItem(list)); return __LS('Kessler raises to ') + money(w.bid) + '.';
          } },
        ...(!can && !w.prefRaised && window.Financials && Financials.prefChoice ? [(() => { const amt = Math.ceil(w.jack * 1.15); const pc = Financials.prefChoice({ label: '', detail: __LS('stay in the auction.'), apply: () => '' }, amt, { why: __LS('Morrow Plaza') });
            return { label: __LS('Raise ') + money(pc.amount) + __LS(' with preferred shares, then bid'), detail: pc.detail, disabled: !pc.check(), why: pc.checkMsg,
                     go: () => { const m = pc.apply(); w.prefRaised = true; list.push({ lines: Financials.prefDebate(pc.rate) }); list.push(auctionItem(list)); return m; } }; })()] : []),
        ...(!can && !w.prefRaised && window.Financials && Financials.splitChoice ? [(() => { const amt = Math.ceil(w.jack * 1.15); const sc = Financials.splitChoice({ label: '', detail: __LS('stay in the auction.'), apply: () => '' }, amt, { why: __LS('Morrow Plaza') });   // round 27
            return { label: sc.label + __LS(', then bid'), detail: sc.detail, disabled: !sc.check(), why: sc.checkMsg,
                     go: () => { const m = sc.apply(); w.prefRaised = true; list.push(auctionItem(list)); return m; } }; })()] : []),
        { label: __LS('Stop: let Kessler have it'), detail: __LS('Rennick buys Morrow Plaza. No war. Chen −1.5.'),
          go: () => { pass(); return __LS('Kessler bought Morrow Plaza. He waved at you on the way out.'); } },
      ] };
  }
  function win(list) {
    const w = W(), p = mpz(), price0 = w.bid;
    GameState.cityRivals = (GameState.cityRivals || []).filter(x => x !== p); p.ownerNote = null; p.storyLock = false;
    World.buyAt(p, price0); p.vb = null;
    w.stage = __LS('war'); w.q0 = tq(); w.heat = 60; w.leakQ = tq() + rint(2, 3);
    remember(__LS('chen'), 1, __LS('you won Morrow Plaza')); remember(__LS('okafor'), -1, __LS('you borrowed for Morrow Plaza'));
    note(__LS('Won Morrow Plaza for ') + money(price0) + __LS('. The war began.'));
    if (!ir()) say(__LS('Jenkins'), __LS('Chief of Staff'), __LS('This is now a press war'),
      __LS('Boss, Kessler does not lose quietly. Expect him in the papers. We need someone who talks to investors for a living: <b>a Head of Investor Relations</b> (Staff screen) halves the damage from his stories, and makes ours land harder.'), FACE(__LS('jenkins')));
    if (list && !tex() && !(GameState.board.formerly || {}).tex) list.push(texItem());
    return __LS('Sold to us for ') + money(price0) + __LS('. Jack shook your hand. Kessler did not. The war has begun.');
  }
  /* Tex comes with the war (round 13b): Chen proposes a seventh seat for
     someone who knows the banks. Offered when the war starts and at the next
     two meetings while it runs, unless Tex is already on the board. */
  function texItem() {
    const w = W(); w.texOffers = (w.texOffers || 0) + 1;
    const first = w.texOffers === 1;
    return { lines: [[lead(__LS('chen'), __LS('williams')), first ? __LS('Kessler fights with banks and newspapers. We need someone on this board who knows both. I propose a seventh seat.') : __LS('The seventh seat is still open. Kessler is not slowing down.')],
                     [lead(__LS('petrova'), __LS('okafor')), __LS('If the CEO fills it with a friend, the governance people will notice.')]],
      choices: [
        { label: __LS('Nominate your friend Tex Brennan (3 political capital)'), primary: true,
          detail: __LS('Texas real estate, knows Rennick\u2019s lenders in Dallas. In the war he doubles the bank squeeze and our leak, blocks two sales for the price of one, makes the rights plan and the friendly investor cheaper, and adds 20 points to beating Kessler\u2019s resistance in a takeover. 3-year terms (2 political capital to renew every third meeting), board fees +$0.3M a year, Petrova \u22121 for good. You have ') + cap() + '.',
          disabled: cap() < 3, why: __LS('Needs 3 political capital'), go: () => {
            spendPC(3); GameState.board.texMeetings = 0;
            Directors.addDirector(__LS('tex'), 6, __LS('Tex Brennan (your nominee) joined the board, in a new seventh seat for the Rennick war.'));
            if (window.Story && Story.onDirectorJoin) Story.onDirectorJoin(__LS('tex'));
            note(__LS('Tex joined the board.'));
            return __LS('Tex Brennan took the seventh seat. "Howdy, y\u2019all. I hear we have a Kessler problem."'); } },
        { label: w.texOffers >= 3 ? __LS('No (last time it is offered)') : __LS('Not now'), detail: w.texOffers >= 3 ? __LS('The seventh seat is dropped. Tex can still join later if a director leaves.') : __LS('Chen will raise it again at the next meeting.'),
          go: () => __LS('The seat stays empty for now.') },
      ] };
  }
  function pass() {
    const w = W(), p = mpz();
    p.ownerNote = null; p.storyLock = false;
    World.toRival(p, K, fmt(w.jack * 1.04));
    w.stage = __LS('done'); w.ending = __LS('none');
    remember(__LS('chen'), -1.5, __LS('you let Kessler have Morrow Plaza'));
  }

  // ============================================================================
  // BETWEEN MEETINGS: Kessler's attacks (cards), his stake, his crisis
  // ============================================================================
  function processQuarter(out) {
    ensure();
    const w = W(), s = Story.S(), now = tq();
    if (!alive()) return;
    if (w.stage === 'bid') return;
    if (!active()) return;
    if (W().vossIn && !has(__LS('voss'))) { w.vossIn = false; note(__LS('Voss left our board.')); }
    heat(-2); w.press = fmt((w.press || 0) * 0.9);
    // the crisis: Rennick cracks
    const r = R(), d = Rivals.d2a(K), ph = window.Arc && Arc.phase ? Arc.phase() : null;
    if (w.stage === 'war' && (d > 0.58 || (r.lowCover > 0 && (ph === 'crisis' || ph === 'aftershock')))) {
      w.stage = __LS('crisis');
      say(Directors.name(lead(__LS('chen'), __LS('petrova'))), __LS('Director'), __LS('Rennick is cracking'),
        __LS('Rennick’s debt is ') + pc(d * 100) + __LS(' of its assets and its lenders are nervous. They will make Kessler sell buildings. <b>Do not buy them</b>: every dollar we pay keeps him alive. Block the sales instead (Rennick’s profile in the league table: 1 political capital a sale') + (tex() ? __LS(', Tex makes it two') : '') + __LS('). When his share price falls below 60% of his NAV, I will move that we buy the whole company.'), FACE(lead(__LS('chen'), __LS('petrova'))));
    }
    if (s.due) return;
    const held = w.holdUntil && now < w.holdUntil;
    if (!w.leaked && now >= (w.leakQ || 999) && !held) { w.leaked = true; s.due = __LS('war_leak'); w.auditQ = now + rint(4, 6); return; }
    if (w.leaked && !w.audited && now >= (w.auditQ || 999) && !held) { w.audited = true; s.due = __LS('war_audit'); w.jabQ = now + rint(4, 6); return; }
    if (w.audited && now >= (w.jabQ || 999) && !held) { w.jabQ = now + rint(4, 6); s.due = __LS('war_jab'); return; }
    stakeQuarter(out);
  }

  /* Kessler buys our shares when we are the weaker one. */
  function stakeQuarter(out) {
    const w = W(), now = tq(), s = Story.S(), G = GameState;
    if (w.pauseUntil && now < w.pauseUntil) return;
    const weak = ourPnav() < 0.65 && (G.ratios.debtToAssets || 0) > 0.55;
    if (!weak || ourPnav() > 0.8) return;
    const before = w.stake;
    w.stake = fmt(Math.min(w.pillUntil && now < w.pillUntil ? 14.9 : 25, w.stake + (1.5 + rnd() * 1.5) * (window.IndexFund && IndexFund.included() ? 0.5 : 1)));   // index funds will not sell to him
    if (before < 5 && w.stake >= 5 && !s.due) { price(1.03); s.due = __LS('war_stake'); }
    if (before < 15 && w.stake >= 15 && !w.vossIn) {
      vossJoins();
      out.push({ good: false, text: __LS('Rennick now owns ') + w.stake.toFixed(1) + __LS('% of us. Dale Voss has taken a seat on our board.') });
    }
  }
  function vossJoins() {
    const w = W(); if (w.vossIn || !window.Directors) return;
    Directors.addDirector(__LS('voss'), 2, __LS('Dale Voss joined the board as Rennick’s nominee (Rennick owns ') + w.stake.toFixed(1) + '%).');
    w.vossIn = true; note(__LS('Voss joined our board.'));
  }

  /* Rennick tries to sell a building (rivals.js asks first). */
  function blockSale(k, p, out) {
    const w = W();
    if (k !== K || w.stage !== 'crisis' || !w.blocking) return false;
    if (w.freeBlock) { w.freeBlock = false; }
    else { if (cap() < 1) { if (window.Inbox) say(Directors.name(lead(__LS('chen'), __LS('petrova'))), __LS('Director'), __LS('We could not stop that sale'), __LS('Kessler sold ') + p.name + __LS('. We had no political capital left to talk the buyer out of it.'), FACE(lead(__LS('chen'), __LS('petrova')))); return false; }
           spendPC(1); if (tex()) w.freeBlock = true; }
    w.blocked = (w.blocked || 0) + 1; w.press = fmt((w.press || 0) + 0.04);
    out.push({ text: __LS('Kessler tried to sell ') + p.name + __LS('. Your contacts talked the buyer out of it (') + (w.blocked) + __LS(' blocked).'), w: 8 });
    note(__LS('Blocked the sale of ') + p.name + '.');
    return true;
  }
  const frozen = k => k === K && W().freezeUntil && tq() < W().freezeUntil;
  /* The market's doubts about Rennick: every leak, squeeze and blocked sale
     lowers what investors will pay for his shares, fading 10% a quarter.
     rivals.js multiplies his fair price by this. */
  const drag = k => k === K && active() ? 1 - Math.min(0.3, W().press || 0) : 1;
  const spreadFor = k => k === K && W().spreadUntil && tq() < W().spreadUntil ? (W().spread || 0) : 0;

  // ============================================================================
  // OUR WEAPONS (Rennick's profile)
  // ============================================================================
  const COST = { squeeze: 2, leak: 1 };
  function canUse(kind) { const w = W(); return active() && (w.used[kind] !== GameState.meta.year) && (w.freeShot || cap() >= COST[kind]); }
  function weapon(kind) {
    const w = W(), r = R(), y = GameState.meta.year;
    if (!active()) return __LS('There is no war.');
    if (w.used[kind] === y) return __LS('Already used this year.');
    if (w.freeShot) w.freeShot = false; else { if (cap() < COST[kind]) return __LS('Not enough political capital.'); spendPC(COST[kind]); }
    w.used[kind] = y; heat(15);
    if (kind === 'squeeze') {
      w.spread = tex() ? 1.0 : 0.5; w.spreadUntil = tq() + 4; r.rate = fmt(r.rate + w.spread);
      if (w.stage === 'crisis') w.freezeUntil = tq() + 2;
      w.press = fmt((w.press || 0) + 0.03);
      note(__LS('The bank squeeze.'));
      return __LS('Our banking friends called Rennick’s lenders. His borrowing cost +') + w.spread.toFixed(1) + __LS('% for a year') + (w.stage === 'crisis' ? __LS(', and his credit is frozen for two quarters') : '') + '.';
    }
    const drop = (tex() ? 0.10 : 0.06) + (ir() ? 0.03 : 0);
    r.price = fmt(r.price * (1 - drop)); w.press = fmt((w.press || 0) + drop); note(__LS('Our leak.'));
    return __LS('Nora ran his interest cover on the front page. Rennick’s shares −') + Math.round(drop * 100) + '%.';
  }
  function profileHTML(k) {
    const w = W();
    if (k !== K || !active()) return '';
    const b = (id, label, ok, why) => __LS('<button class="war-btn" data-war="') + id + '"' + (ok ? '' : __LS(' disabled title="') + why + '"') + '>' + label + __LS('</button>');
    return __LS('<div class="rv-sub">The war</div><div class="war-panel">') +
      __LS('<div class="war-heat"><span>How hot the war is</span><span class="bar"><i style="width:') + Math.round(w.heat) + __LS('%"></i></span><b>') + Math.round(w.heat) + __LS('</b></div>') +
      (w.freeShot ? __LS('<div class="sml-note">Your next shot is free (Chen’s contacts).</div>') : '') +
      b(__LS('squeeze'), __LS('The bank squeeze: ') + (w.freeShot ? __LS('free') : __LS('2 political capital')) + __LS(' (his borrowing +') + (tex() ? '1.0' : '0.5') + '%)', canUse(__LS('squeeze')), w.used.squeeze === GameState.meta.year ? __LS('Once a year') : __LS('Needs 2 political capital')) + ' ' +
      b(__LS('leak'), __LS('Our own leak: ') + (w.freeShot ? __LS('free') : __LS('1 political capital')) + __LS(' (his shares −') + Math.round(((tex() ? 0.10 : 0.06) + (ir() ? 0.03 : 0)) * 100) + '%)', canUse(__LS('leak')), w.used.leak === GameState.meta.year ? __LS('Once a year') : __LS('Needs 1 political capital')) +
      (w.stage === 'crisis' ? __LS('<div style="margin-top:6px">') + b(__LS('block'), w.blocking ? __LS('Blocking his sales: ON (press to stop)') : __LS('Block his sales: 1 political capital each') + (tex() ? __LS(' (Tex: two for one)') : ''), true, '') + __LS('<span class="sml-note">') + (w.blocked || 0) + __LS(' blocked so far. Do not buy them: cash keeps him alive.</span></div>') : '') +
      __LS('<div class="sml-note" style="margin-top:6px">Rennick: debt ') + Math.round(Rivals.d2a(K) * 100) + __LS('% of assets, price ') + Math.round(Rivals.pnav(K) * 100) + __LS('% of NAV (takeover below 60%). Your political capital: ') + cap() + __LS('.</div></div>');
  }
  function wireProfile(k) {
    document.querySelectorAll('#modal-overlay .war-btn').forEach(bt => bt.onclick = () => {
      const kind = bt.dataset.war; let msg;
      if (kind === 'block') { W().blocking = !W().blocking; msg = W().blocking ? __LS('Standing order: block Rennick’s sales (1 political capital each).') : __LS('You stopped blocking his sales.'); }
      else msg = weapon(kind);
      if (window.UI) { UI.showToast(msg, __LS('info')); UI.renderAll(); Rivals.openProfile(K); }
    });
  }

  // ============================================================================
  // THE TAKEOVER
  // ============================================================================
  const MIX = { shares: { label: __LS('Mostly our shares (75/25)'), f: 0.75 }, half: { label: __LS('Half shares, half debt'), f: 0.5 }, debt: { label: __LS('Mostly debt (25/75)'), f: 0.25 } };
  function deal(mixKey) {
    const r = R(), G = GameState, f = MIX[mixKey].f, offer = fmt(r.price * 1.25 * r.shares), V = Rivals.value(K);
    const newShares = fmt(offer * f / G.company.sharePrice), newDebt = fmt(offer * (1 - f));
    const assetsAfter = (G.balance.totalAssets || 0) + V + Math.max(0, r.cash);
    const debtAfter = (G.balance.totalDebt || 0) + r.debt + newDebt;
    return { offer, perShare: fmt(r.price * 1.25), navDisc: Math.round((1 - r.price * 1.25 / Math.max(0.01, navPS())) * 100), newShares, dilution: Math.round(newShares / G.company.sharesOutstanding * 100),
             newDebt, theirDebt: r.debt, buildings: Rivals.bldg(K).length, value: V, d2aAfter: debtAfter / Math.max(1, assetsAfter), f };
  }
  function boardOdds(mixKey) {
    const D = deal(mixKey), dirs = GameState.board.directors || [];
    const per = dirs.map(d => {
      let p = 0.45 + 0.08 * (d.attitude - 5);
      if (d.id === 'chen') p += 0.4; if (d.id === 'tex') p = 0.97; if (d.id === 'voss') p = 0;
      if (d.id === 'okafor') p -= (1 - D.f) * 0.5; if (d.id === 'petrova') p -= D.f * 0.4;
      return { id: d.id, p: clamp(p, 0.02, 0.97) };
    });
    let dist = [{ yes: 0, chair: null, pr: 1 }];
    per.forEach(x => { const n = []; dist.forEach(s => { n.push({ yes: s.yes + 1, chair: x.id === 'williams' ? true : s.chair, pr: s.pr * x.p }); n.push({ yes: s.yes, chair: x.id === 'williams' ? false : s.chair, pr: s.pr * (1 - x.p) }); }); dist = n; });
    const N = per.length; return { per, p: dist.reduce((a, s) => a + (s.yes * 2 > N || (s.yes * 2 === N && s.chair) ? s.pr : 0), 0) };
  }
  const resistOdds = usePC => clamp((usePC ? 75 : 40) + (tex() ? 20 : 0), 5, 95);
  const holderOdds = () => clamp(45 + (0.6 - Rivals.pnav(K)) * 150, 30, 90);
  function takeoverItem() {
    const lim = Financials.covenantLimit ? Financials.covenantLimit() : 0.6;
    return { guest: VOSS, lines: [[lead(__LS('chen'), __LS('petrova')), __LS('Rennick trades at ') + Math.round(Rivals.pnav(K) * 100) + __LS('% of its NAV. I move that we buy the whole company.')],
                                   [__LS('guest'), __LS('Brett will not make this call, so I am here. Our lenders want this over. Make an offer and I will put it to our board.')],
                                   [lead(__LS('okafor'), __LS('petrova')), __LS('Mind the covenant: we cannot go above ') + Math.round(lim * 100) + __LS('% debt to assets.')]],
      choices: Object.keys(MIX).map(k => {
        const D = deal(k), bo = boardOdds(k), ok = D.d2aAfter <= lim + 0.0001, usePC = cap() >= 2;
        const total = Math.round(bo.p * resistOdds(usePC) / 100 * holderOdds());
        return { label: MIX[k].label + __LS(': about ') + total + __LS('% to close'), disabled: !ok, why: __LS('Would breach your bond covenant (debt ') + Math.round(D.d2aAfter * 100) + __LS('% of assets)'),
          detail: money(D.offer) + __LS(' for Rennick (') + D.buildings + __LS(' buildings worth ') + money(D.value) + ', ' + D.navDisc + __LS('% under NAV). ') + D.newShares.toFixed(1) + __LS('M new shares (') + D.dilution + __LS('% dilution) + ') + money(D.newDebt) + __LS(' new debt, plus his ') + money(D.theirDebt) + __LS(' of debt. Debt after: ') + Math.round(D.d2aAfter * 100) + __LS('% of assets. Gates: our board ') + Math.round(bo.p * 100) + __LS('%, Kessler’s resistance ') + resistOdds(usePC) + '%' + (usePC ? __LS(' (2 political capital)') : __LS(' (no capital to spend)')) + (tex() ? __LS(' with Tex') : '') + __LS(', his shareholders ') + Math.round(holderOdds()) + '%.',
          go: () => attempt(k, usePC) };
      }).concat([{ label: __LS('Not now'), detail: __LS('Chen −1. He will raise it again next year if Rennick is still this cheap.'), go: () => { remember(__LS('chen'), -1, __LS('you passed on Rennick')); return __LS('Not this year.'); } }]) };
  }
  function attempt(mixKey, usePC) {
    const w = W(), D = deal(mixKey);
    const board = rnd() < boardOdds(mixKey).p;
    if (!board) { remember(__LS('chen'), -0.5, __LS('the board blocked the takeover')); return __LS('Our board voted it down. Kessler heard within the hour.'); }
    if (usePC) spendPC(2);
    const resist = rnd() * 100 < resistOdds(usePC), holders = rnd() * 100 < holderOdds();
    if (!resist || !holders) {
      oneOff(2); price(0.95); heat(30);
      return (resist ? __LS('Rennick’s shareholders') : __LS('Kessler’s board')) + __LS(' turned us down. $2M of advisers’ fees gone, and Kessler gloats in the Ledger (our price −5%).');
    }
    absorb(D);
    return __LS('Done. Rennick Capital is ours: ') + D.buildings + __LS(' buildings join our portfolio.');
  }
  function absorb(D) {
    const r = R(), G = GameState;
    Rivals.bldg(K).forEach(p => {
      G.cityRivals = G.cityRivals.filter(x => x !== p);
      p.owner = null; p.purchasePrice = fmt(p.currentValue); p.quarterOwned = 0; p.vb = null; p.listedByOwner = false; p.askingPrice = null;
      G.portfolio.push(p);
    });
    const yrs = (q => ({ maturityYear: G.meta.year + q, maturityQuarter: G.meta.quarter }));
    if (r.debt > 0) G.debtTranches.push(Object.assign({ id: __LS('ren_') + tq(), amount: fmt(r.debt), rate: fmt(r.rate), quartersUntilMaturity: 16, label: __LS('Rennick bonds (assumed)') }, yrs(4)));
    if (D.newDebt > 0) G.debtTranches.push(Object.assign({ id: __LS('ren_acq_') + tq(), amount: fmt(D.newDebt), rate: fmt(Market.getCurrentBorrowingRate() + 0.5), quartersUntilMaturity: 28, label: __LS('Acquisition bonds') }, yrs(7)));
    cash(Math.max(0, r.cash));
    G.company.sharesOutstanding = fmt(G.company.sharesOutstanding + D.newShares);
    r.gone = true; r.goneQ = tq();
    const w = W(); end(__LS('takeover'));
    remember(__LS('chen'), 2, __LS('the Rennick takeover')); if (window.Directors) Directors.repChange(__LS('chen'), 15, __LS('the Rennick takeover he pushed'));
    if (window.Pay) Pay.reward(__LS('the Rennick takeover'), 3.0, 200000);
    say(KESSLER.name, __LS('Former CEO, Rennick Capital'), __LS('Congratulations, I suppose'),
      __LS('Enjoy the buildings. Mind the roof on Meridian Tower. I will be in touch, one way or another.'), KESSLER.face);
  }
  function end(kind) { const w = W(); w.stage = __LS('done'); w.ending = kind; note(__LS('Ending: ') + kind + '.'); }

  // ============================================================================
  // THE CARDS (between meetings)
  // ============================================================================
  const CARDS = [
    { id: __LS('war_leak'), system: true, story: true,
      build() {
        const m = hitMult();
        return attackCard(__LS('The Ledger: "Meridian overpaid for Morrow Plaza"'), __LS('Nora Whitlock’s front page, fed by Kessler: we overpaid for Morrow Plaza and our NAV is inflated. Our phones have not stopped.'), [
          { label: __LS('Call the editor (1 political capital)'), detail: __LS('Share price −') + (3 * m).toFixed(1) + '%.', pc: 1, hit: 0.03 * m },
          { label: __LS('A PR campaign ($0.5M)'), detail: __LS('Share price −') + (4 * m).toFixed(1) + __LS('%, and Nora runs our side of the story too.'), cost: 0.5, hit: 0.04 * m },
          { label: __LS('Say nothing'), detail: __LS('Share price −') + (7 * m).toFixed(1) + __LS('%. Petrova −1.'), hit: 0.07 * m, pet: -1 },
        ], (ir() ? __LS('Your Head of IR halves every hit.') : __LS('A Head of IR would halve these hits.')));
      } },
    { id: __LS('war_audit'), system: true, story: true,
      build() {
        const m = hitMult();
        return attackCard(__LS('A short report: "Valuations stale, tenant risk hidden"'), __LS('Kessler paid a forensic accounting firm to publish a report on us. Our auditors now want an impairment test: any building worth less than its book gets written down.'), [
          { label: __LS('Friends at the big funds vouch for us (') + (tex() ? 1 : 2) + __LS(' political capital)'), detail: __LS('Share price −') + (3 * m).toFixed(1) + __LS('%, no extra test.'), pc: tex() ? 1 : 2, hit: 0.03 * m },
          { label: __LS('An independent valuation ($0.3M)'), detail: __LS('Share price −') + (4 * m).toFixed(1) + __LS('%; the test uses the appraiser’s numbers (usually no write-down).'), cost: 0.3, hit: 0.04 * m },
          { label: __LS('Sue for defamation ($1.0M)'), detail: __LS('About half the time they retract: our price recovers +4% and Nora writes about Kessler instead. Otherwise the money is gone and the hit lands (−') + (8 * m).toFixed(1) + '%).', cost: 1.0, sue: true, hit: 0.08 * m },
          { label: __LS('Take it'), detail: __LS('Share price −') + (8 * m).toFixed(1) + __LS('%, and the full impairment test (about 3% off every building’s book value).'), hit: 0.08 * m, impair: true },
        ], (ir() ? __LS('Your Head of IR halves every hit.') : __LS('A Head of IR would halve these hits.')));
      } },
    { id: __LS('war_jab'), system: true, story: true,
      build() {
        const m = hitMult();
        const t = [__LS('Kessler on CNBC: "Meridian is a melting ice cube"'), __LS('Kessler tells analysts our tenants are leaving'), __LS('A Rennick-friendly analyst cuts us to SELL')][Math.floor(rnd() * 3)];
        return attackCard(t, __LS('Another shot from Kessler. The heat is ') + Math.round(W().heat) + '.', [
          { label: __LS('Answer it (1 political capital)'), detail: __LS('Share price −') + (2 * m).toFixed(1) + '%.', pc: 1, hit: 0.02 * m },
          { label: __LS('A PR campaign ($0.5M)'), detail: __LS('Share price −') + (2.5 * m).toFixed(1) + '%.', cost: 0.5, hit: 0.025 * m },
          { label: __LS('Ignore him'), detail: __LS('Share price −') + (5 * m).toFixed(1) + '%.', hit: 0.05 * m },
        ], '');
      } },
    { id: __LS('war_stake'), system: true, story: true,
      build() {
        const w = W();
        return { title: __LS('Rennick discloses a ') + w.stake.toFixed(1) + __LS('% stake in us'), from: NORA + ', ' + PAPER, face: FACE(__LS('journalist')),
          body: __LS('Kessler has been buying our shares on the market. At 10% he will want a seat on our board; at 15% Dale Voss gets one; at 20% he can bid for the whole company. Our price is up 3% on the news: the market smells a deal.') +
                nums([[__LS('His stake'), w.stake.toFixed(1) + '%'], [__LS('He buys while'), __LS('our price is under 65% of NAV and our debt over 55% (you: ') + Math.round(ourPnav() * 100) + __LS('% and ') + Math.round((GameState.ratios.debtToAssets || 0) * 100) + '%)']]) +
                voice(__LS('okafor'), __LS('"Do not buy back shares now. Fewer shares out there means a bigger percentage for him."')),
          choices: [
            { label: __LS('A friendly investor (') + (tex() ? 1 : 2) + __LS(' political capital)'), detail: __LS('We sell new shares to a friendly fund: about 4% more shares, his stake falls 3 to 5 points. Petrova −0.5.'),
              check: () => cap() >= (tex() ? 1 : 2), checkMsg: __LS('Not enough political capital'),
              apply() { spendPC(tex() ? 1 : 2); const n = fmt(GameState.company.sharesOutstanding * 0.04); GameState.company.sharesOutstanding = fmt(GameState.company.sharesOutstanding + n); cash(fmt(n * GameState.company.sharePrice * 0.95)); w.stake = fmt(Math.max(0, w.stake - 3 - rnd() * 2)); remember(__LS('petrova'), -0.5, __LS('shares sold to a friendly fund')); return __LS('A friendly fund bought ') + n.toFixed(2) + __LS('M new shares. Kessler’s stake is down to ') + w.stake.toFixed(1) + '%.'; } },
            { label: __LS('Rally the shareholders (') + (ir() ? 1 : 2) + __LS(' political capital)'), detail: __LS('Calls to our biggest holders: they will not sell to him. His buying pauses for a year.'),
              check: () => cap() >= (ir() ? 1 : 2), checkMsg: __LS('Not enough political capital'),
              apply() { spendPC(ir() ? 1 : 2); w.pauseUntil = tq() + 4; return __LS('Our biggest holders promised not to sell to Rennick this year.'); } },
            { label: __LS('An investor roadshow ($0.5M)'), detail: __LS('The same, paid in money: his buying pauses for a year.'),
              apply() { oneOff(0.5); w.pauseUntil = tq() + 4; return __LS('A week of breakfasts with fund managers. His buying pauses.'); } },
            { label: __LS('Wait'), detail: __LS('Fix the numbers instead: above 80% of NAV he stops buying on his own.'), apply() { return __LS('Noted. The board will discuss it at the meeting.'); } },
          ] };
      } },
  ];
  /* An attack card with three or four answers. */
  function attackCard(title, body, opts, foot) {
    const w = W();
    return { title, from: NORA + ', ' + PAPER, face: FACE(__LS('journalist')),
      body: body + (foot ? __LS('<div class="dv-nums">') + foot + __LS('</div>') : '') + voice(lead(__LS('petrova'), __LS('williams')), __LS('"Whatever we do, do it today."')),
      choices: opts.map(o => ({ label: o.label, detail: o.detail,
        check: o.pc ? () => cap() >= o.pc : o.cost ? () => spend() >= o.cost : null, checkMsg: o.pc ? __LS('Not enough political capital') : __LS('Not enough cash'),
        apply() {
          if (o.pc) spendPC(o.pc); if (o.cost) oneOff(o.cost);
          heat(10);
          if (o.sue) { if (rnd() < (window.Agents ? Agents.chance(__LS('war'), 0.5) : 0.5)) { price(1.04); heat(15); return __LS('The short seller retracted. Our price +4%, and Nora wrote about Kessler instead.'); } price(1 - o.hit); return __LS('The case went nowhere. $1M gone, and the hit landed: price −') + (o.hit * 100).toFixed(1) + '%.'; }
          price(1 - o.hit);
          if (o.pet) remember(__LS('petrova'), o.pet, __LS('Kessler’s story went unanswered'));
          if (o.impair) { if (window.IndexFund) IndexFund.writeDown(fmt((GameState.portfolio || []).reduce((t, p) => t + p.currentValue, 0) * 0.03)); (GameState.portfolio || []).forEach(p => { p.baseValue = fmt((p.baseValue || p.currentValue) * 0.97); }); return __LS('Price −') + (o.hit * 100).toFixed(1) + __LS('%. The auditors marked every building down about 3%.'); }
          return __LS('Price −') + (o.hit * 100).toFixed(1) + '%.';
        } })) };
  }
  if (window.World && World.DECISIONS) CARDS.forEach(c => { if (!World.DECISIONS.some(d => d.id === c.id)) World.DECISIONS.push(c); });

  /* The war's ending, for the end-of-run screen (Year 100 in the MOD). */
  function ending() {
    const w = W();
    if (w.ending) return { takeover: __LS('The takeover: you bought Rennick.'), truce: __LS('The truce: both of you survived.'), prey: __LS('The prey: Kessler took you over.'), none: __LS('No war: you let Kessler have Jack\u2019s building.') }[w.ending] || '';
    if (w.stage === 'crisis' || w.blocked) return __LS('The siege: you blocked his sales and he is a shadow, but you never closed.');
    if (w.stage === 'war') return __UN('The cold war: ' + (window.Mod ? Mod.yearsLower() : 'fifteen years') + ' of headlines, and nobody won.', '冷战：' + (window.Mod ? Mod.yearsLower() : '十五年') + '的头条，谁也没赢。');
    return '';
  }

  /* For tests: jump the war to a stage. */
  function debug(o) { Object.assign(W(), o || {}); return W(); }

  return { W, ending, ensure, agenda, processQuarter, blockSale, frozen, spreadFor, drag, weapon, canUse, profileHTML, wireProfile, deal, boardOdds, debug, ourPnav };
})();
