/* ============================================================================
   story.js — SIDE STORIES (round 7).

   A story runs over years, not a quarter. Each beat names people, carries
   numbers, and the outcome is rolled from the numbers at that moment, so no
   two runs tell it the same way. Stories also leave marks on the board
   (Directors.bond: friend or foe), which later stories build on.

   STORY 1 — HARLOW (the MPT story). Alexander was an MPT investor; this is
   that experience transposed: a sale and leaseback that makes one tenant too
   big to fail, then a loan to keep it paying rent, then the dice.
     Act 0  Year 2. Bob Harlow offers his distribution centre, worth ~$68M,
            for $60M, leased back for 15 years at $4.8M (8%). Hassan backs it.
     Act 1  If Harlow overexpands (70%): news of trouble, then late rent in
            the second year.
     Act 2  Bob asks for $24M, 2 years at 10%. Hassan backs Bob. Lend or refuse.
     Act 3  Every quarter his rent cover decides whether he pays. First miss:
            Okafor says evict, Hassan and Bob say wait (+1 political capital).
     Act 4  At maturity: repay ~30%, ask for a year ~35%, can't pay ~35%,
            shifted by his rent cover and the economy.
     Act 5  The extra year: repay, part repay, or bust.

   Plumbing:
     - Story.processQuarter() runs inside the quarter (financials.js, before
       the P&L). It books loan interest (pnl.loanInterest), moves the story
       on, posts letters and returns lines for the quarter feed.
     - A decision beat sets GameState.story.due to a card id. The cards are
       registered as World SYSTEM cards (never in the deck), so the inbox,
       the dialog, holds and save/load handle them unchanged. World serves
       the bank's cards first, then the story.
     - Loans are an ASSET (Story.otherAssets() in financials' total assets).
       Interest is income only when paid; unpaid interest is not booked.
       Write-offs and provisions are P&L losses but not cash (the cash left
       when you lent): writeOff() puts the cash back after the P&L line.
   ========================================================================== */

window.Story = (() => {

  const rnd = () => Math.random();
  const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const fmt = n => Math.round(n * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const money = n => '$' + Math.abs(n).toFixed(1) + 'M';
  const pc = n => Math.round(n) + '%';
  const tq = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;
  const FACE = k => 'assets/faces/' + k + __LS('.jpg');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': __LS('&amp;'), '<': __LS('&lt;'), '>': __LS('&gt;'), '"': __LS('&quot;') })[c]);

  function S() {
    const G = GameState;
    if (!G.story) G.story = { due: null, held: {}, harlow: null };
    if (!G.story.held) G.story.held = {};
    return G.story;
  }
  function init() { GameState.story = null; GameState.ceo = null; S(); }

  // -- money: what is P&L and what is only cash ------------------------------
  const cash = d => { GameState.balance.cash = fmt(GameState.balance.cash + d); };
  const pnlNow = d => { GameState.pnl.unusualItems = fmt((GameState.pnl.unusualItems || 0) + d); };
  const pnlLater = d => { GameState._pendingUnusual = fmt((GameState._pendingUnusual || 0) + d); };
  /* A loss with no cash leaving: the P&L line also runs through cash in
     financials (now) or at the next quarter (later), so put the cash back. */
  function writeOff(amount, now) { if (Math.abs(amount) < 0.005) return; (now ? pnlNow : pnlLater)(-amount); cash(amount); oneOff(-amount, now); }
  /* round 35: tag one-offs so the market's "core" cash profit leaves them out (financials.js coreAffo) */
  function oneOff(d, now) { if (now) GameState.pnl.nonCash = fmt((GameState.pnl.nonCash || 0) + d); else GameState._pendingNonCash = fmt((GameState._pendingNonCash || 0) + d); }

  function attitude(id, d, why) {
    const x = (GameState.board.directors || []).find(v => v.id === id); if (!x) return;
    GameState._attCause = GameState._attCause || {}; GameState._attCause[id] = why || GameState._decisionCtx || __LS('a story beat');
    x.attitude = clamp(x.attitude + d, 0, 10);
  }
  const bond = (id, d, why) => { if (window.Directors && Directors.bond) Directors.bond(id, d, why); };
  const repOf = (id, d, why) => { if (window.Directors && Directors.repChange) Directors.repChange(id, d, why); };
  const JOURNO = __LS('Nora Whitlock'), PAPER = __LS('Riverton Ledger');
  const say = (from, role, title, body, face) => { if (window.Inbox) Inbox.message(from, role, title, body, face); };
  const dname = id => window.Directors ? Directors.name(id) : id;
  const spend = () => (window.Revolver && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash;
  const fee = n => window.Properties && Properties.transactionFee ? Properties.transactionFee(n) : n * 0.02;

  /* A board member's line inside a decision. */
  const onBoard = id => !window.Directors || !Directors.has || Directors.has(id);
  const sayDir = (id, role, title, body) => { if (onBoard(id)) say(dname(id), role, title, body, FACE(id)); };
  const voice = (id, text) => !onBoard(id) ? '' : __LS('<div class="dv"><img src="') + FACE(id) + __LS('" alt=""><div><b>') + esc(dname(id).replace(/^(Chairman|Director) /, '')) + ':</b> ' + text + __LS('</div></div>');
  const voices = list => __LS('<div class="dv-wrap">') + list.join('') + __LS('</div>');
  const nums = rows => __LS('<table class="dv-nums">') + rows.map(r => __LS('<tr><td>') + r[0] + __LS('</td><td>') + r[1] + __LS('</td></tr>')).join('') + __LS('</table>');

  // ============================================================================
  // STORY 1 — HARLOW
  // ============================================================================
  const HID = __LS('harlow_grocers'), DCID = __LS('ind_hdc');
  const BOB = __LS('Bob Harlow'), BOBROLE = __LS('CEO, Harlow Grocers'), BOBFACE = FACE(__LS('bob'));
  const PRICE = 60, LEASE = 4.8, LOAN = 24, RATE = 0.10, RECOVER = 0.25;

  const HT = () => GameState.tenants && GameState.tenants[HID];
  const alive = () => { const t = HT(); return !!t && t.status === 'active'; };
  const cover = () => { const t = HT(); return t && t.coverage != null ? t.coverage : 0; };
  function setCover(c) { const t = HT(); if (!t) return; t.coverage = fmt(c); t.base = fmt(c); t.trend = 0; }
  const allB = () => (GameState.portfolio || []).concat(GameState.cityRivals || [], GameState.propertyMarket || []);
  const dc = () => allB().find(p => p.id === DCID) || null;
  const dcMine = () => (GameState.portfolio || []).some(p => p.id === DCID);
  const harlowRent = () => fmt((GameState.portfolio || []).reduce((a, p) => a + (p.lease ? p.lease.positions
                               .filter(x => x.t === HID && !x.vacant).reduce((b, x) => b + p.annualNOI * x.share, 0) : 0), 0));
  const harlowShare = () => window.Tenants ? Tenants.shareOfMyRent(HID) : 0;
  const totalRent = () => (GameState.portfolio || []).reduce((a, p) => a + (p.annualNOI || 0), 0);
  const marketCap = () => Math.max(1, GameState.company.sharePrice * GameState.company.sharesOutstanding);
  const cyc = () => (GameState.market && GameState.market.cycle) || __LS('stable');

  /* The distribution centre exists in the city from day one, owned and used
     by Harlow, not for sale (a story building, outside the locked 40). */
  function ensure() {
    if (window.War) War.ensure();
    const M = window.PROPERTIES_MASTER, G = GameState;
    if (!M || !M.SPECIALS || !M.SPECIALS.harlow_dc || !window.Properties || !Properties.fromMaster || !G.cityRivals) return;
    if (dc()) return;
    const h = S().harlow; if (h && h.stage !== 'wait') return;           // already sold on, or gone
    const p = Properties.fromMaster(M.SPECIALS.harlow_dc, false);
    p.owner = __LS('none'); p.askingPrice = null; p.listedByOwner = false;
    p.ownerNote = __LS('Owned and used by Harlow Grocers. Not for sale.');
    p.storyLock = true;                                       // random events leave it alone while the story runs
    p.lease = { type: __LS('single'), positions: [{ t: HID, share: 1, q: 60 }] }; p.occupancy = 1;
    G.cityRivals.push(p);
  }

  function H() {
    const s = S();
    if (!s.harlow) s.harlow = { stage: __LS('wait'), pcGiven: 0 };
    return s.harlow;
  }
  /* Is a story deciding this tenant's fate right now? (tenants.js skips its
     random default roll.) */
  function protects(tid) {
    if (tid === 'atlas_cold_chain') return true;                  // round 16: Atlas never gets into trouble (port.js)
    if (tid !== HID) return false;
    const h = S().harlow; return !!h && ([__LS('owned'), __LS('news'), __LS('late'), __LS('ask'), __LS('loan'), __LS('refused'), __LS('decide')].indexOf(h.stage) > -1 || h.rescue === 'family' || (h.rescue === 'turnaround' && !(h.turn && h.turn.done && h.turn.fails)));   // round 35: our own chain only fails if the story says so
  }

  // -- the odds -----------------------------------------------------------------
  /* +5 points of "repay" for every 0.1x of rent cover above 1.55x; worse in a
     downturn. Centred so a player who lends lands near Alexander's split:
     repay ~30%, another year ~35%, cannot pay ~35% (tools/sim_harlow.js).
     Shown on the cards and in "On the clock". */
  const CENTRE = 1.55;
  function shift(c) { return clamp((c - CENTRE) * 50, -25, 25) + Math.round((window.Agents ? Agents.strength(__LS('harlow')) : 0) * 40) - (cyc() === 'recession' ? 10 : cyc() === 'contracting' ? 5 : 0) - ((S().harlow && S().harlow.penalty) || 0); }
  /* Without the loan: Harlow's chance of going bust within 6 quarters. A
     grocer that the banks have dropped does not drift, it runs out of cash. */
  const refuseOdds = c => Math.round(clamp(70 - (c - 1.0) * 100, 25, 80));
  function maturityOdds(c) {
    const s = shift(c), repay = clamp(30 + s, 5, 70), cant = clamp(35 - s, 5, 70);
    return { repay: Math.round(repay), extend: Math.round(100 - repay - cant), cant: Math.round(cant) };
  }
  function finalOdds(c, from) {
    const s = shift(c), base = from === 'cant' ? [20, 30, 50] : [45, 25, 30];
    const repay = clamp(base[0] + s, 5, 85), bust = clamp(base[2] - s, 5, 85);
    return { repay: Math.round(repay), partial: Math.round(Math.max(0, 100 - repay - bust)), bust: Math.round(bust) };
  }
  /* Odds in words a person reads: "about 3 in 10". */
  const inTen = p => p >= 95 ? __LS('almost certainly') : p < 8 ? __LS('about 1 in ') + Math.max(12, Math.round(100 / Math.max(1, p))) : __LS('about ') + Math.round(p / 10) + __LS(' in 10');
  const matWords = o => inTen(o.repay) + __LS(' he repays in full, ') + inTen(o.extend) + __LS(' he asks for another year, ') + inTen(o.cant) + __LS(' he cannot pay');
  const finWords = o => inTen(o.repay) + __LS(' he repays in full, ') + inTen(o.partial) + __LS(' he repays most of it (60%), ') + inTen(o.bust) + __LS(' he goes bust');
  const likely = (o, names) => { const k = Object.keys(names).sort((a, b) => o[b] - o[a])[0]; return names[k]; };
  const refiOdds = c => Math.round(clamp((c - 0.9) / 0.8, 0.1, 0.9) * 100);
  /* Chance Harlow fails within a year on its own, cover sliding `drift` a quarter. */
  function failOdds(c, drift) {
    let ok = 1; for (let q = 0; q < 4; q++) { c += drift; ok *= 1 - (window.Tenants ? Tenants.K.defaultHazard(c) : 0.05); }
    return Math.round((1 - ok) * 100);
  }
  function roll(odds, keys) { let r = rnd() * 100; for (const k of keys) { r -= odds[k]; if (r < 0) return k; } return keys[keys.length - 1]; }

  /* What a Harlow bankruptcy would cost you, today. */
  function bustCost() {
    const h = H(), L = h.loan, p = dc();
    const owed = L ? L.amt : 0, back = fmt(owed * RECOVER), w = fmt(Math.max(0, owed - back - (L ? L.prov : 0)));
    const dcLoss = p && dcMine() ? fmt(p.currentValue * 0.35) : 0;
    const loss = fmt(owed - back + dcLoss);
    return { owed, back, writeoff: w, dcLoss, rent: harlowRent(), drop: Math.round(clamp(0.6 * loss / marketCap(), 0, 0.2) * 100) };   // round 35: at most -20% on the day (was 30%)
  }

  // -- the quarter ----------------------------------------------------------------
  function harlowQuarter(out) {
    ensure();
    const s = S(), h = H(), now = tq(), t = HT();
    try { rescueQuarter(out, now); } catch (e) { if (window.console) console.warn(__LS('rescue'), e); }   // round 35
    const pdc = dc(); if (pdc) pdc.storyLock = h.stage !== 'done';   // random events leave it alone while the story runs
    if (!t || h.stage === 'done') return;
    // the story's hand on Harlow's health: a slow slide while overexpanded
    if (h.drift && alive()) t.base = clamp(fmt((t.base || t.coverage) + h.drift), 0.3, 5);

    switch (h.stage) {
      case 'wait':                                            // Act 0 happens at the board meeting now (agenda())
        if (now > 17) h.stage = __LS('done');                      // never raised (meetings skipped): let it go
        return;

      case 'owned':                                           // bought: healthy, or the slide begins
        if (now < h.at) return;
        if (!h.over) {
          sayDir(__LS('hassan'), __LS('Operations'), __LS('Harlow: two good years'),
              __LS('Harlow Grocers paid every quarter on time and opened two stores. Rent cover ') + cover().toFixed(2) + __LS('x. The distribution centre is running three shifts.<br><i>I told you. Super deal.</i>'), FACE(__LS('hassan')));
          bond(__LS('hassan'), 0.5, __LS('his Harlow deal worked')); repOf(__LS('hassan'), 15, __LS('Harlow, his deal, worked')); rewardCEO(__LS('the Harlow sale and leaseback'), 0.25); h.stage = __LS('done'); h.result = __LS('healthy'); return;
        }
        h.stage = __LS('news'); h.at = h.dealQ + rint(5, 8);
        say(__LS('Jenkins'), __LS('Chief of Staff'), __LS('Harlow is growing fast. Maybe too fast'),
            __LS('The Ledger reports Harlow Grocers opened 9 stores in 12 months, paid for with the $60M from our deal and new debt. Sales at its older stores are down 4%. Its rent cover is ') + cover().toFixed(2) + __LS('x (it was 1.80x when we bought).<br>') +
            __LS('<b>Hassan:</b> "Growing pains. Bob knows grocery."'), FACE(__LS('jenkins')));
        return;

      case 'news':                                            // Act 1: late rent, in the second year
        if (now < h.at) return;
        setCover(1.2 + rnd() * 0.1); t.trend = -1;
        h.stage = __LS('late'); h.at = now + 1; repOf(__LS('hassan'), -5, __LS('Harlow paid late'));
        say(dname(__LS('okafor')), __LS('Balance sheet'), __LS('Harlow paid rent 23 days late'),
            __LS('Harlow Grocers paid this quarter’s rent 23 days late. Rent cover is down to <b>') + cover().toFixed(2) + __LS('x</b>. Harlow is <b>') + pc(harlowShare()) + __LS('</b> of our rent (') + money(harlowRent()) + __LS(' a year).<br>') +
            __LS('<b>Hassan:</b> "One late payment from a 70-year-old business. Relax."<br><i>Bob Harlow has asked for a meeting.</i>'), FACE(__LS('okafor')));
        return;

      case 'late':                                            // Act 2: Bob asks the board, at the next meeting (agenda())
        if (!alive() || harlowShare() < 8) { h.stage = __LS('done'); h.result = __LS('fizzled'); }
        return;

      case 'loan': loanQuarter(out, now); return;

      case 'refused': {                                       // on its own
        if (!alive()) { h.stage = __LS('done'); return; }
        if (h.refuseBustQ && now >= h.refuseBustQ) { bust(out, __LS('ran out of cash without our loan'), true); return; }
        if (now >= h.at) {
          h.drift = 0; h.stage = __LS('done'); h.result = __LS('survived');
          say(BOB, BOBROLE, __LS('We made it. No thanks to you'),
              __LS('Harlow found the money from a private lender at 15%. We are still here, rent cover ') + cover().toFixed(2) + __LS('x. I won’t forget who helped and who didn’t.'), BOBFACE);
        }
        return;
      }

      case 'aftermath':                                       // bankrupt: the pinned card waits for its turn
        if (!dcMine() && !(h.bust && h.bust.owed > 0)) { h.stage = __LS('done'); h.result = __LS('bust_lost'); return; }   // sold (or forced to sell) meanwhile
        if (!s.due || lowDue()) s.due = __LS('story_harlow_after');
        return;
      case 'reletAsk': if (!dcMine()) { h.stage = __LS('done'); h.result = __LS('bust_lost'); } return;
      case 'relet':                                           // the Asset Manager is looking
        if (!dcMine()) { h.stage = __LS('done'); h.result = __LS('bust_lost'); return; }
        if (now >= h.at && (!s.due || lowDue())) { h.offer = h.offer || newOffer(); s.due = __LS('story_harlow_relet'); h.stage = __LS('reletAsk'); }
        return;
      case 'ramp': {                                          // the new tenant's rent steps up
        const p = dc(); if (!p || !dcMine()) { h.stage = __LS('done'); return; }
        const k = now - h.ramp.start, f = k < h.ramp.free ? 0 : Math.min(1, (k - h.ramp.free + 1) * (h.ramp.step || 0.25));
        p.rentFactor = f;                                     // the lease is signed at full rent; what is collected steps up
        if (f >= 1) { p.rentFactor = null; h.stage = __LS('done'); h.result = h.rescue ? h.rescue : (h.result || __LS('bust')) + __LS('_relet');
          out.push({ good: true, text: h.ramp.name + __LS(' now pays full rent at the Harlow centre: ') + money(h.ramp.full) + __LS(' a year.') }); }
        return;
      }
      case 'passedWatch':                                     // you passed; Wexmoor owns it
        if (now < h.at) return;
        h.stage = __LS('done');
        if (h.over && alive() && rnd() < 0.45) {
          const line = Tenants.forceDefault(HID); h.result = __LS('passed_bust'); repOf(__LS('hassan'), -10, __LS('his Harlow deal blew up on Wexmoor'));
          bond(__LS('hassan'), -0.5, __LS('his Harlow deal blew up on Wexmoor'));
          say(__LS('Jenkins'), __LS('Chief of Staff'), __LS('Harlow Grocers has filed for bankruptcy'),
              __LS('Harlow Grocers filed for bankruptcy this morning. Wexmoor owns the distribution centre you passed on, and it is now empty. ') + (line ? line.text : '') +
              __LS('<br><b>Hassan</b> has not mentioned Harlow since.'), FACE(__LS('jenkins')));
          if (line) out.push(line);
        } else h.result = __LS('passed_ok');
        return;
    }
  }

  function loanQuarter(out, now) {
    const s = S(), h = H(), L = h.loan; if (!L) { h.stage = __LS('done'); return; }
    if (!alive()) { bust(out, __LS('collapsed'), true); return; }
    const due = fmt(L.amt * L.rate / 4);
    if (cover() >= 1.0) {
      GameState.pnl.loanInterest = fmt((GameState.pnl.loanInterest || 0) + due);
      L.paid = fmt((L.paid || 0) + due); L.streak = 0;
    } else {
      L.accrued = fmt((L.accrued || 0) + due); L.streak = (L.streak || 0) + 1; L.missed = (L.missed || 0) + 1;
      out.push({ good: false, text: __LS('Harlow missed its ') + money(due) + __LS(' loan interest (rent cover ') + cover().toFixed(2) + __LS('x). Unpaid so far: ') + money(L.accrued) + '.' });
      if (L.streak >= 3 && !L.prov) {
        const p = fmt(L.amt * 0.2); L.prov = p; writeOff(p, true);
        say(dname(__LS('okafor')), __LS('Balance sheet'), __LS('The auditors want a provision on Harlow'),
            __LS('Three missed quarters in a row. The auditors require a <b>') + money(p) + __LS('</b> provision (20% of the loan): a loss this quarter, no cash moves.'), FACE(__LS('okafor')));
        out.push({ good: false, text: __LS('Auditors forced a ') + money(p) + __LS(' provision on the Harlow loan.') });
      }
      if (!s.due && (!h.missAsked || (L.streak >= 3 && !h.missAsked2))) {
        if (h.missAsked) h.missAsked2 = true; h.missAsked = true;
        repOf(__LS('hassan'), -5, __LS('Harlow missed a payment'));
        h.stage = __LS('decide'); s.due = __LS('story_harlow_miss'); return;
      }
    }
    // the press finds out where the money went (once; 50% a quarter once Harlow is in trouble)
    if (!h.pressDone && (L.missed > 0 || L.ext) && !s.due && rnd() < 0.5) { h.pressDone = true; h.stage = __LS('decide'); s.due = __LS('story_harlow_press'); return; }
    if (!L.dueYear && now >= L.due && !s.due) maturity(out);   // loans made at a meeting fall due at a meeting (agenda())
  }

  /* Act 4 / Act 5: the loan falls due. */
  function maturity(out) {
    const s = S(), h = H(), L = h.loan, c = cover();
    if (!L.ext) {
      const r = roll(maturityOdds(c), [__LS('repay'), __LS('extend'), __LS('cant')]);
      if (r === 'repay') { repaid(out); return; }
      h.stage = __LS('decide'); s.due = r === 'extend' ? __LS('story_harlow_extend') : __LS('story_harlow_default');
      if (r === 'extend' && L.accrued) { GameState.pnl.loanInterest = fmt((GameState.pnl.loanInterest || 0) + L.accrued); L.paid = fmt((L.paid || 0) + L.accrued); L.accrued = 0; }
      return;
    }
    const r = roll(finalOdds(c, L.from), [__LS('repay'), __LS('partial'), __LS('bust')]);
    if (r === 'repay') repaid(out);
    else if (r === 'partial') partial(out);
    else bust(out, __LS('could not pay after the extra year'), true);
  }

  function endLoan() { const h = H(); h.loan = null; h.drift = 0; }
  function repaid(out, later) {
    const h = H(), L = h.loan, G = GameState, pl = later ? pnlLater : pnlNow;
    cash(L.amt);                                              // principal back (balance sheet only)
    if (L.accrued) pl(L.accrued);                             // the unpaid interest, finally paid
    if (L.prov) { pl(L.prov); cash(-L.prov); }                 // provision released: a gain, no cash
    const t = HT(); if (t) { t.trend = 1; t.base = fmt((t.base || t.coverage) + 0.2); }
    G.company.sharePrice = fmt(G.company.sharePrice * 1.02);
    attitude(__LS('okafor'), 1, __LS('Harlow repaid')); attitude(__LS('petrova'), 1, __LS('Harlow repaid')); attitude(__LS('hassan'), 1.5, __LS('Bob repaid, as he promised'));
    bond(__LS('hassan'), 1, __LS('you stood by Bob, and Bob paid')); repOf(__LS('hassan'), 20, __LS('Bob repaid, as he promised'));
    rewardCEO(__LS('the Harlow loan, repaid in full'), 0.5);
    say(BOB, BOBROLE, __LS('Paid in full'),
        __LS('Harlow has repaid the ') + money(L.amt) + __LS(' in full') + (L.accrued ? __LS(', with the ') + money(L.accrued) + __LS(' of interest we owed you') : '') + __LS('. In total you earned ') + money((L.paid || 0) + (L.accrued || 0)) + __LS(' of interest. Rent cover is back to ') + cover().toFixed(2) + __LS('x.<br><i>You took a chance on us when the banks wouldn’t. Riverton remembers that.</i>'), BOBFACE);
    out.push({ good: true, text: __LS('Harlow repaid its ') + money(L.amt) + __LS(' loan in full. Share price +2%.') });
    endLoan(); h.stage = __LS('done'); h.result = __LS('repaid');
  }
  function partial(out, later) {
    const h = H(), L = h.loan, back = fmt(L.amt * 0.6), loss = fmt(L.amt - back - (L.prov || 0));
    cash(back); writeOff(loss, !later);
    attitude(__LS('okafor'), -0.5, __LS('Harlow paid back only 60%')); attitude(__LS('hassan'), 0.5, __LS('Bob paid back what he could')); repOf(__LS('hassan'), -5, __LS('Harlow repaid only 60%'));
    say(BOB, BOBROLE, __LS('Most of it'),
        __LS('We sold six stores. Harlow repays <b>') + money(back) + __LS('</b> of the ') + money(L.amt) + __LS('. The rest we cannot pay: a write-off of <b>') + money(Math.max(0, loss)) + '</b>' + (L.prov ? __LS(' (after the ') + money(L.prov) + __LS(' already provided)') : '') + __LS('. We are smaller, but we are still your tenant.'), BOBFACE);
    out.push({ good: false, text: __LS('Harlow repaid 60% of its loan (') + money(back) + __LS('). Write-off ') + money(Math.max(0, loss)) + '.' });
    const t = HT(); if (t) { t.trend = 0; }
    endLoan(); h.stage = __LS('done'); h.result = __LS('partial');
  }
  /* Harlow goes bankrupt: the loan, the rent and the building, together. */
  function bust(out, why, now) {
    const h = H(), G = GameState, c = bustCost(), L = h.loan;
    h.stage = __LS('done'); h.result = __LS('bust');                     // stops protecting Harlow first
    if (L) { cash(c.back); writeOff(c.writeoff, now); }
    endLoan();
    const p = dc();
    if (p && dcMine()) h.oldRent = p.annualNOI;               // the empty centre's value falls on its own (properties.js: vacant = 65%)
    const line = Tenants.forceDefault(HID);
    if (p && dcMine() && p.lease && p.lease.positions[0]) p.lease.positions[0].relet = 999;   // the story finds the next tenant
    h.bust = { why, owed: c.owed, back: c.back, writeoff: c.writeoff, rent: c.rent, dcLoss: c.dcLoss, drop: c.drop, q: tq() };
    // round 35: the rescue card comes whenever we were in deep (the centre, or the loan)
    if ((p && dcMine()) || c.owed > 0) { h.stage = __LS('aftermath'); if (!S().due || /^story_harlow/.test(S().due) || lowDue()) S().due = __LS('story_harlow_after'); }
    G.company.sharePrice = fmt(G.company.sharePrice * (1 - c.drop / 100));
    attitude(__LS('petrova'), -1.5, __LS('Harlow went bust')); attitude(__LS('chen'), -1, __LS('Harlow went bust'));
    if (h.lent) attitude(__LS('okafor'), -1, __LS('you lent to Harlow against his advice'));
    h.hassanDiscredited = !!(h.bought || h.lent);              // for the board story: Hassan pushed Bob
    if (h.bought) repOf(__LS('hassan'), -25, __LS('Harlow, his deal, went bust'));
    if (!(p && dcMine()) && !(c.owed > 0))
      say(dname(__LS('okafor')), __LS('Balance sheet'), __LS('Harlow Grocers is bankrupt'),
          __LS('Harlow ') + why + __LS(' and filed for bankruptcy.') + nums([[__LS('Loan'), L ? money(c.owed) + __LS(' lent, ') + money(c.back) + __LS(' recovered') : __LS('none')], [__LS('Rent lost'), money(c.rent) + __LS(' a year')], [__LS('Share price'), '−' + c.drop + '%']]), FACE(__LS('okafor')));
    if (h.hassanDiscredited)
      sayDir(__LS('hassan'), __LS('Operations'), __LS('About Bob'),
          __LS('I backed Bob from the first day. I called it a super deal. I was wrong, and the board knows it.'), FACE(__LS('hassan')));
    if (line) out.push(line);
    out.push({ good: false, text: __LS('Harlow Grocers is bankrupt. ') + (L ? __LS('Loan write-off ') + money(c.writeoff) + '. ' : '') + __LS('Share price −') + c.drop + '%.' });
  }

  // -- the cards --------------------------------------------------------------------
  const CARDS = [
    /* ---------------- Act 0: the sale and leaseback ---------------- */
    {
      id: __LS('story_harlow_offer'), system: true, story: true, holdQ: 2, lapse: 1,
      build() {
        const h = H(), p = dc(); if (!p || h.stage !== 'offer') return null;
        const cost = fmt(PRICE + fee(PRICE)), val = fmt(p.currentValue), rent = harlowRent();
        const share = Math.round((rent + LEASE) / (totalRent() + LEASE) * 100);
        const line = Math.max(0, fmt(cost - Math.max(0, GameState.balance.cash)));
        const avgYield = totalRent() / Math.max(1, (GameState.portfolio || []).reduce((a, x) => a + x.currentValue, 0)) * 100;
        return {
          title: __LS('Bob Harlow offers you his distribution centre'), from: BOB + ', ' + BOBROLE, face: BOBFACE,
          body: __LS('"Every Harlow store is fed from one building. I want my capital in stores, not in a warehouse. Buy it, we lease it back for 15 years. You get a grocer for a tenant. Grocers don’t go anywhere."') +
                nums([[__LS('Price'), money(PRICE) + ' + ' + money(fee(PRICE)) + __LS(' fees')],
                      [__LS('Worth at today’s market yields'), __LS('about ') + money(val)],
                      [__LS('Rent from Harlow'), money(LEASE) + __LS(' a year, +2% a year, 15 years')],
                      [__LS('Yield on the price'), __LS('8.0% (your buildings: ') + avgYield.toFixed(1) + '%)'],
                      [__LS('Harlow’s rent cover'), '1.80x'],
                      [__LS('Harlow after the deal'), share + __LS('% of your rent')],
                      [__LS('Paying for it'), line > 0 ? __LS('your cash plus ') + money(line) + __LS(' from the credit line') : __LS('from cash')]]) +
                voices([voice(__LS('hassan'), __LS('"100% occupied, 15-year lease, 8% yield on cost. This is a super deal."')),
                        voice(__LS('okafor'), '"' + share + __LS('% of our rent from one grocer. If Harlow sneezes, we catch a cold."'))]),
          choices: [
            { label: __LS('Buy it for ') + money(PRICE),
              detail: '+' + money(LEASE) + __LS(' rent a year and about +') + money(val - PRICE) + __LS(' of NAV on day one. Harlow becomes ') + share + __LS('% of your rent. Hassan +1 and warmer toward you, Chen +0.5, Okafor −0.5.'),
              check: () => spend() >= cost, checkMsg: __LS('Need ') + money(cost) + __LS(' (cash plus credit line)'),
              apply() {
                const G = GameState, s = S();
                G.cityRivals = (G.cityRivals || []).filter(x => x !== p); p.ownerNote = null;
                const msg = World.buyAt(p, PRICE);
                if (!(G.portfolio || []).includes(p)) { G.cityRivals.push(p); return __LS('The purchase did not go through: ') + msg; }
                p.purchasePrice = PRICE; p.baseValue = p.currentValue; p.vb = null;
                setCover(1.8);
                h.bought = true; h.dealQ = tq(); h.over = rnd() < 0.7; h.drift = h.over ? -0.03 : 0;
                h.stage = __LS('owned'); h.at = tq() + rint(3, 5); s.due = null;
                attitude(__LS('hassan'), 1, __LS('you took his Harlow deal')); attitude(__LS('chen'), 0.5, __LS('you bought the Harlow centre')); attitude(__LS('okafor'), -0.5, __LS('Harlow is a big share of our rent now'));
                bond(__LS('hassan'), 0.5, __LS('you took his Harlow deal'));
                return __LS('You own the Harlow Distribution Centre. Bob shook your hand for a long time.');
              } },
            { label: __LS('Pass'),
              detail: __LS('Wexmoor will buy it. Nothing changes for you, today. Hassan −1.'),
              apply() {
                const s = S();
                if (window.World && World.toRival) { p.ownerNote = null; World.toRival(p, __LS('wex'), PRICE); }
                h.stage = __LS('passedWatch'); h.over = rnd() < 0.7; h.at = tq() + rint(10, 14); s.due = null;
                attitude(__LS('hassan'), -1, __LS('you passed on the Harlow deal')); bond(__LS('hassan'), -0.5, __LS('you passed on his Harlow deal'));
                return __LS('Wexmoor bought the Harlow centre for ') + money(PRICE) + __LS('. Hassan read about it in the Ledger.');
              } },
          ]
        };
      }
    },

    /* ---------------- Act 2: the loan ---------------- */
    {
      id: __LS('story_harlow_loan'), system: true, story: true, holdQ: 1, lapse: 1,
      build() {
        const h = H(); if (h.stage !== 'ask') return null;
        const c = cover(), b = bustCostIf(LOAN), f0 = refuseOdds(c), mo = maturityOdds(c + 0.4);
        return {
          title: __LS('Bob Harlow asks for a loan'), from: BOB + ', ' + BOBROLE, face: BOBFACE,
          body: __LS('"We opened too fast, I admit it. The new stores need a year to mature, and the banks have gone cold on grocers. Lend us ') + money(LOAN) + __LS(' for two years and we come out the other side. Your rent stays safe."') +
                nums([[__LS('Harlow’s rent cover'), c.toFixed(2) + __LS('x (1.80x when you bought)')],
                      [__LS('Harlow pays you'), money(harlowRent()) + __LS(' a year, ') + pc(harlowShare()) + __LS(' of your rent')],
                      [__LS('The loan'), money(LOAN) + __LS(', 2 years, 10%: ') + money(LOAN * RATE) + __LS(' interest a year')],
                      [__LS('Security'), __LS('store inventory: about 25% back if Harlow fails')],
                      [__LS('If you refuse'), __LS('about ') + f0 + __LS('% chance Harlow goes bust within 18 months')],
                      [__LS('If Harlow fails'), __LS('lose ') + money(harlowRent()) + __LS(' rent a year; the centre loses ~30% of its value; share price about −') + b.drop + '%'],
                      [__LS('With this loan'), __LS('Harlow is ') + pc(harlowShare()) + __LS(' of your rent and ') + money(LOAN) + __LS(' of loans: if Harlow fails in a downturn, about ') + Math.min(100, Math.round((harlowRent() + LOAN * RATE) / Math.max(0.5, (GameState.history || []).slice(-4).reduce((a, e) => a + (e.affoPerShare || 0), 0) * GameState.company.sharesOutstanding) * 100)) + __LS('% of your cash profit goes with it')]]) +
                voices([voice(__LS('hassan'), __LS('"Bob is a superb manager. He will sort it out. We keep a good tenant."')),
                        voice(__LS('okafor'), __LS('"We lend a tenant money so it can pay us rent. I have seen this film."'))]),
          choices: [
            { label: __LS('Lend ') + money(LOAN),
              detail: '+' + money(LOAN * RATE) + __LS(' interest a year while he pays. His rent cover rises to about ') + (c + 0.4).toFixed(2) + __LS('x. When it falls due in 2 years, as things stand: ') + matWords(mo) + __LS('. Share price −2% (the market dislikes it). Hassan +1, Okafor −0.5, Petrova −0.5.'),
              check: () => spend() >= LOAN, checkMsg: __LS('Need ') + money(LOAN) + __LS(' (cash plus credit line)'),
              apply() {
                const G = GameState;
                cash(-LOAN); h.lent = true;
                // round 11: the loan falls due at the annual meeting two years on (agenda())
                h.loan = { amt: LOAN, rate: RATE, prov: 0, accrued: 0, paid: 0, streak: 0, missed: 0, due: 9999, dueYear: (G.meta.year - 1) + 2, ext: 0 };
                setCover(cover() + 0.4); h.helps = rnd() < 0.6; h.drift = h.helps ? 0 : -0.06;
                G.company.sharePrice = fmt(G.company.sharePrice * 0.98);
                attitude(__LS('hassan'), 1, __LS('you backed Bob')); attitude(__LS('okafor'), -0.5, __LS('you lent to Harlow')); attitude(__LS('petrova'), -0.5, __LS('the market dislikes the Harlow loan'));
                bond(__LS('hassan'), 1, __LS('you backed Bob when it mattered')); repOf(__LS('hassan'), -5, __LS('the board lent to Harlow on his word'));
                h.stage = __LS('loan');
                return __LS('Lent ') + money(LOAN) + __LS(' to Harlow Grocers at 10% for two years.');
              } },
            { label: __LS('Refuse'),
              detail: __LS('No money at risk except the rent. About ') + f0 + __LS('% chance Harlow goes bust within 18 months (you lose ') + money(harlowRent()) + __LS(' rent a year, the centre ~30% of its value, share price about −') + bustCostIf(0).drop + __LS('%). Hassan −1.5 and cold toward you. Okafor +0.5.'),
              apply() {
                h.stage = __LS('refused'); h.at = tq() + 6; h.drift = -0.05;
                h.refuseBustQ = rnd() * 100 < f0 ? tq() + rint(2, 6) : null;      // decided now, revealed later
                attitude(__LS('hassan'), -1.5, __LS('you turned Bob away')); attitude(__LS('okafor'), 0.5, __LS('you refused the Harlow loan'));
                bond(__LS('hassan'), -1.5, __LS('you turned Bob away'));
                return __LS('Bob thanked you for your time. Hassan did not.');
              } },
          ]
        };
      }
    },

    /* ---------------- Act 3: the missed payment ---------------- */
    {
      id: __LS('story_harlow_miss'), system: true, story: true,
      build() {
        const h = H(), L = h.loan; if (!L || h.stage !== 'decide') return null;
        const b = bustCost(), give = h.pcGiven < 2, mo = maturityOdds(cover());
        return {
          title: __LS('Harlow missed a payment'), from: BOB + ', ' + BOBROLE, face: BOBFACE,
          body: __LS('"A bad quarter, the new stores are slow. Let me skip the interest for now, I will make it up. And look: I chair the Riverton Business Council. I can open doors for you."') +
                nums([[__LS('Missed so far'), L.missed + __LS(' quarter') + (L.missed > 1 ? 's' : '') + ', ' + money(L.accrued) + __LS(' unpaid')],
                      [__LS('Harlow’s rent cover'), cover().toFixed(2) + 'x'],
                      [__LS('Loan'), money(L.amt) + (L.prov ? ', ' + money(L.prov) + __LS(' already provided') : '') + __LS(', due in ') + Math.max(0, L.due - tq()) + __LS(' quarters')],
                      [__LS('When it falls due, as things stand'), matWords(mo)]]) +
                voices([voice(__LS('okafor'), __LS('"Evict them. Call the loan, take the building back, re-let it."')),
                        voice(__LS('hassan'), __LS('"You don’t kill your best tenant over a bad quarter. Give Bob time."'))]),
          choices: [
            { label: __LS('Okafor’s way: call the loan, evict Harlow'),
              detail: __LS('Recover ') + money(b.back) + __LS(', write off ') + money(b.writeoff) + __LS('. Lose ') + money(b.rent) + __LS(' rent a year; the centre loses about ') + money(b.dcLoss) + __LS(' of value and re-lets at 70% of the rent in 4 to 8 quarters. Share price about −') + b.drop + __LS('%. Okafor +1, Hassan −2 and an enemy.'),
              apply() {
                const out = []; h.stage = __LS('loan');
                attitude(__LS('okafor'), 1, __LS('you took his advice on Harlow')); attitude(__LS('hassan'), -2, __LS('you evicted Bob')); bond(__LS('hassan'), -2, __LS('you evicted Bob'));
                h.lent = false;                                   // Okafor's way: the board does not blame him
                bust(out, __LS('was evicted when we called the loan'), false);
                return __LS('You called the loan. Harlow is bankrupt. ') + (out[out.length - 1] || {}).text;
              } },
            { label: __LS('Bob’s way: let him miss the payments'),
              detail: __LS('Unpaid interest piles up (') + money(L.amt * L.rate / 4) + __LS(' a quarter, not counted as income). ') + (give ? __LS('+1 political capital from Bob’s connections. ') : __LS('No more favours from Bob. ')) + __LS('Hassan +1 and warmer, Okafor −1. After 3 missed quarters in a row the auditors force a 20% provision (') + money(L.amt * 0.2) + __LS(' loss).'),
              apply() {
                h.stage = __LS('loan');
                if (give) { const b2 = GameState.board; b2.politicalCapital = Math.min(b2.maxCapital || 5, (b2.politicalCapital || 0) + 1); h.pcGiven += 1; }
                attitude(__LS('hassan'), 1, __LS('you gave Bob time')); attitude(__LS('okafor'), -1, __LS('you ignored the missed Harlow payments')); bond(__LS('hassan'), 1, __LS('you gave Bob time'));
                return __LS('Bob: "You won’t regret it." ') + (give ? __LS('The zoning board returned your calls the same week (+1 political capital).') : '');
              } },
          ]
        };
      }
    },

    /* ---------------- Act 4a: he asks for another year ---------------- */
    {
      id: __LS('story_harlow_extend'), system: true, story: true,
      build() {
        const h = H(), L = h.loan; if (!L || h.stage !== 'decide') return null;
        const c = cover(), fo = finalOdds(c, __LS('extend')), fo2 = finalOdds(c - 0.1, __LS('extend')), ro = refiOdds(c), b = bustCost();
        const done = () => { h.stage = __LS('loan'); L.ext = 1; L.from = __LS('extend'); if (L.dueYear) L.dueYear += 1; else L.due = tq() + 4; };
        return {
          title: __LS('Bob asks for one more year'), from: BOB + ', ' + BOBROLE, face: BOBFACE,
          body: __LS('"Every cent of interest is paid. We are not out of the woods, and refinancing ') + money(L.amt) + __LS(' in this market would eat us alive. One more year and I repay you in full."') +
                nums([[__LS('Interest received so far'), money(L.paid || 0)], [__LS('Harlow’s rent cover'), c.toFixed(2) + 'x'], [__LS('Loan'), money(L.amt)]]) +
                voices([voice(__LS('hassan'), __LS('"He has paid every cent. Give him the year."'))]),
          choices: [
            { label: __LS('Extend one year at 10%'),
              detail: __LS('In a year: ') + finWords(fo) + __LS('. Hassan +0.5.'),
              apply() { done(); attitude(__LS('hassan'), 0.5, __LS('you gave Bob another year')); bond(__LS('hassan'), 0.5, __LS('you gave Bob another year')); return __LS('Extended a year at 10%.'); } },
            { label: __LS('Extend one year at 12%'),
              detail: '+' + money(L.amt * 0.02) + __LS(' a year more interest, but it squeezes him (cover −0.10x). In a year: ') + finWords(fo2) + '.',
              apply() { done(); L.rate = 0.12; setCover(cover() - 0.1); return __LS('Extended a year at 12%. Bob signed without reading it.'); } },
            { label: __LS('Refuse: he must refinance elsewhere'),
              detail: __LS('About ') + ro + __LS('% he finds the money and repays you now. Otherwise Harlow goes bankrupt: write-off ') + money(b.writeoff) + __LS(', share price about −') + b.drop + __LS('%. Hassan −1.'),
              apply() {
                attitude(__LS('hassan'), -1, __LS('you refused Bob another year')); bond(__LS('hassan'), -0.5, __LS('you refused Bob another year'));
                const out = [];
                if (rnd() * 100 < ro) { h.stage = __LS('loan'); repaidLater(out); return __LS('Bob refinanced with a private credit fund at 14% and repaid you in full.'); }
                h.stage = __LS('loan'); bust(out, __LS('could not refinance'), false); return __LS('Nobody would lend to Harlow. It filed for bankruptcy.');
              } },
          ]
        };
      }
    },

    /* ---------------- Act 4b: he cannot pay ---------------- */
    {
      id: __LS('story_harlow_default'), system: true, story: true,
      build() {
        const h = H(), L = h.loan; if (!L || h.stage !== 'decide') return null;
        const c = cover(), fo = finalOdds(c, __LS('cant')), b = bustCost(), give = h.pcGiven < 2;
        const prov30 = fmt(Math.max(0, L.amt * 0.3 - (L.prov || 0)));
        return {
          title: __LS('Harlow cannot repay'), from: BOB + ', ' + BOBROLE, face: BOBFACE,
          body: __LS('"I don’t have it. Not today. Write me off now and you book the loss, your share price drops, and an empty warehouse sits on your books. Give me one year. I am this close."') +
                nums([[__LS('Owed'), money(L.amt) + (L.accrued ? ' + ' + money(L.accrued) + __LS(' unpaid interest') : '')], [__LS('Harlow’s rent cover'), c.toFixed(2) + 'x'],
                      [__LS('Already provided'), money(L.prov || 0)]]) +
                voices([voice(__LS('okafor'), __LS('"Write it off now. Every quarter we wait, the hole gets deeper."')),
                        voice(__LS('hassan'), __LS('"Bob has kept this city fed for seventy years. One more year."'))]),
          choices: [
            { label: __LS('Okafor’s way: write it off now'),
              detail: __LS('Harlow goes bankrupt now. We get ') + money(b.back) + __LS(' back from their inventory and write off the other ') + money(b.writeoff) + __LS('. We lose their ') + money(b.rent) + __LS(' a year of rent, and the empty centre is worth about ') + money(b.dcLoss) + __LS(' less. Share price about −') + b.drop + __LS('%. Okafor +1, Hassan −1.5.'),
              apply() {
                attitude(__LS('okafor'), 1, __LS('you wrote off Harlow')); attitude(__LS('hassan'), -1.5, __LS('you wrote Bob off')); bond(__LS('hassan'), -1, __LS('you wrote Bob off'));
                const out = []; h.stage = __LS('loan'); bust(out, __LS('could not repay'), false); return __LS('Written off. Harlow filed for bankruptcy the same week.');
              } },
            { label: __LS('Bob’s way: one more year'),
              detail: __LS('Nothing is written off: Bob keeps paying rent and his loan stays on our books one more year. The auditors make us set aside ') + money(prov30) + __LS(' against it: a loss on paper this quarter, no cash moves. In a year: ') + finWords(fo) + '. ' + (give ? __LS('+1 political capital (his connections). ') : '') + __LS('Hassan +1.'),
              apply() {
                if (prov30 > 0) { L.prov = fmt((L.prov || 0) + prov30); writeOff(prov30, false); }
                if (give) { const b2 = GameState.board; b2.politicalCapital = Math.min(b2.maxCapital || 5, (b2.politicalCapital || 0) + 1); h.pcGiven += 1; }
                attitude(__LS('hassan'), 1, __LS('you gave Bob one more year')); bond(__LS('hassan'), 1, __LS('you gave Bob one more year'));
                h.stage = __LS('loan'); L.ext = 1; L.from = __LS('cant'); if (L.dueYear) L.dueYear += 1; else L.due = tq() + 4;
                return __LS('One more year. Provision ') + money(prov30) + '.';
              } },
          ]
        };
      }
    },
  ];
  /* ---------------- the exposé: where Bob's loan went ---------------- */
  CARDS.push({
    id: __LS('story_harlow_press'), system: true, story: true,
    build() {
      const h = H(), L = h.loan; if (!L || h.stage !== 'decide') return null;
      const pc0 = (GameState.board && GameState.board.politicalCapital) || 0, mo = maturityOdds(cover()), r0 = window.Directors ? Directors.rep(__LS('hassan')) : 0;
      const hit = () => { const G = GameState; G.company.sharePrice = fmt(G.company.sharePrice * 0.97); h.penalty = 5; h.stage = __LS('loan'); };
      return {
        title: __LS('The Ledger: Bob Harlow\u2019s jet and yacht'), from: JOURNO + ', ' + PAPER, face: FACE(__LS('journalist')),
        body: __LS('Front page of the business section: in the same quarter Harlow borrowed our ') + money(L.amt) + __LS(', Bob Harlow leased a private jet and took delivery of a 120-foot yacht, the <i>Harlow Gold</i>. The article calls our loan "the most generous landlord in Riverton" and names Hassan as the director who championed Harlow.') +
              nums([[__LS('Share price'), __LS('\u22123% (whatever you do)')], [__LS('Harlow\u2019s odds at maturity'), __LS('repay ') + mo.repay + '% \u2192 ' + Math.max(5, mo.repay - 5) + __LS('% (lenders and suppliers lose faith in Bob)')],
                    [__LS('Hassan\u2019s reputation'), r0 + ' / 100 (below 30 at the annual meeting and he is out)']]) +
              voices([voice(__LS('hassan'), __LS('"The man is entitled to a boat. The stores are what matter."')), voice(__LS('petrova'), __LS('"Our shareholders are reading this over breakfast."'))]),
        choices: [
          { label: __LS('Defend Hassan in public (1 political capital)'),
            detail: __LS('Hassan\u2019s reputation \u221210 instead of \u221220, and he warms to you (+1). Petrova \u22121: you tied us to Bob in public. You have ') + pc0 + '.',
            costType: __LS('capital'), cost: 1,
            apply() { hit(); GameState.board.politicalCapital = Math.max(0, pc0 - 1); repOf(__LS('hassan'), -10, __LS('the jet and yacht story (you defended him)')); bond(__LS('hassan'), 1, __LS('you defended him over the yacht story'));
                      attitude(__LS('petrova'), -1, __LS('you defended the Harlow loan in public')); return __LS('Your statement ran on page 2: "Our directors acted in good faith." Hassan called to thank you.'); } },
          { label: __LS('Say nothing'),
            detail: __LS('Hassan\u2019s reputation \u221220.'),
            apply() { hit(); repOf(__LS('hassan'), -20, __LS('the jet and yacht story')); return __LS('No comment. The story ran for three days.'); } },
          { label: __LS('Force Bob to sell the yacht'),
            detail: __LS('$4.0M of the loan repaid now (') + money(L.amt) + ' \u2192 ' + money(L.amt - 4) + __LS('). Bob\u2019s rent cover \u22120.10x and he turns cold: no more political capital from him. Hassan\u2019s reputation \u221210.'),
            apply() { hit(); L.amt = fmt(L.amt - 4); cash(4); setCover(cover() - 0.1); h.pcGiven = 2; h.yachtSold = true;   // round 36: the endings remember repOf('hassan', -10, 'the jet and yacht story (yacht sold)');
                      return __LS('The Harlow Gold was sold at a loss. $4.0M came back to us. Bob has stopped returning calls.'); } },
        ]
      };
    }
  });

  // ============================================================================
  // STORY 2 — THE BOARD CHANGES (round 8): Grace's ESG initiatives, Tex
  // ============================================================================
  /* ESG score, 0 to 100. Only Grace raises it, by talking you into initiatives
     that cost money. At 60, ESG funds buy your shares: the price bracket
     shifts up 5% (financials.js fairPrice). Recurring initiatives hold their
     points while you pay; one-offs fade 5 points a year. Cancelling one is
     Grace's red line. */
  const ESG_LINE = 60, ESG_PREMIUM = 1.05;
  const INITIATIVES = [
    { id: __LS('beehives'), name: __LS('Rooftop beehives on every building'), rec: 0.40, pts: 12, done: __LS('The bees are thriving. Two tenants have complained about the bees.') },
    { id: __LS('report'),   name: __LS('A 400-page sustainability report'),   rec: 0.25, pts: 10, done: __LS('The report won an award. Nobody on the board has read it.') },
    { id: __LS('chargers'), name: __LS('EV chargers at every building'),       one: 1.80, pts: 15, done: __LS('Chargers installed. Three cars used them last quarter.') },
    { id: __LS('wellbeing'),name: __LS('A Chief Wellbeing Officer'),           rec: 0.35, pts: 8,  done: __LS('She has introduced standing desks and a gong.') },
    { id: __LS('offsets'),  name: __LS('Carbon offsets for the whole portfolio'), rec: 0.60, pts: 15, done: __LS('The offsets are a forest in another country. Nobody has seen it.') },
    { id: __LS('greenroof'),name: __LS('A green roof on our biggest building'), one: 1.20, pts: 12, done: __LS('The roof is green. The roof also leaks.') },
    { id: __LS('pledge'),   name: __LS('A net zero by 2050 pledge'),           one: 0, pts: 6,  done: __LS('Pledged. It costs nothing until 2050, when it will be someone else\u2019s problem.') },
  ];
  function E() { const s = S(); if (!s.esg) s.esg = { base: 20, items: [], refusedQ: -99, cancelledQ: -99, nextQ: null, offer: null, seen: {} }; return s.esg; }
  function esgScore() {
    const e = E(), now = tq();
    const pts = e.items.reduce((a, i) => a + (i.rec != null ? i.pts : Math.max(0, i.pts - 5 * Math.floor((now - i.q) / 4))), 0);
    return Math.round(clamp(e.base + pts, 0, 100));
  }
  const esgPremium = () => esgScore() >= ESG_LINE ? ESG_PREMIUM : 1;
  const esgNewThisYear = () => { const y = GameState.meta.quarter === 1 ? GameState.meta.year - 1 : GameState.meta.year; return E().items.filter(i => i.y === y).length; };
  const esgRefusedRecently = () => tq() - E().refusedQ < 4;
  const esgCancelledRecently = () => tq() - E().cancelledQ < 4;
  const esgItems = () => E().items.map(i => Object.assign({}, i, { now: i.rec != null ? i.pts : Math.max(0, i.pts - 5 * Math.floor((tq() - i.q) / 4)) }));
  function esgCancel(id) {
    const e = E(), it = e.items.find(i => i.id === id && i.rec != null); if (!it) return '';
    e.items = e.items.filter(i => i !== it); e.cancelledQ = tq();
    GameState._gaSurcharge = fmt(Math.max(0, (GameState._gaSurcharge || 0) - it.rec / 4));
    if (window.Directors && Directors.has(__LS('grace'))) say(dname(__LS('grace')), __LS('Sustainability'), __LS('You cancelled ') + it.name.toLowerCase(),
      __LS('I found out from the facilities team. ') + it.name + __LS(' is gone, and with it ') + it.pts + __LS(' points of our ESG score (now ') + esgScore() + __LS('). I don\u2019t know what to say. Actually I do, and I will say it at the meeting.'), FACE(__LS('grace')));
    return __LS('Cancelled ') + it.name.toLowerCase() + __LS(': saves ') + money(it.rec) + __LS(' a year, ESG \u2212') + it.pts + __LS(' (now ') + esgScore() + ').';
  }
  function esgQuarter() {
    const s = S(), e = E(), now = tq();
    if (!window.Directors || !Directors.has(__LS('grace')) || s.due || e.nextQ == null || now < e.nextQ) return;
    const pick1 = INITIATIVES.filter(i => !e.items.some(x => x.id === i.id) && (e.seen[i.id] || 0) < 2);
    if (!pick1.length) { e.nextQ = null; return; }
    e.offer = pick1[Math.floor(rnd() * pick1.length)].id; e.seen[e.offer] = (e.seen[e.offer] || 0) + 1;
    e.nextQ = now + 4; s.due = __LS('story_esg');
  }
  CARDS.push({
    id: __LS('story_esg'), system: true, story: true, holdQ: 2,
    build() {
      const e = E(), I = INITIATIVES.find(i => i.id === e.offer); if (!I) return null;
      const now = esgScore(), after = Math.min(100, now + I.pts), crosses = now < ESG_LINE && after >= ESG_LINE;
      const cost = I.rec != null ? money(I.rec) + __LS(' a year, for as long as it runs') : I.one ? money(I.one) + __LS(' once (its points fade 5 a year)') : __LS('nothing');
      return {
        title: __LS('Grace proposes: ') + I.name, from: __LS('Julian Grace, Sustainability'), face: FACE(__LS('grace')),
        body: __LS('"Investors are watching our ESG score. This is the single best thing we can do for it this year. Honestly, the bees alone." ') +
              nums([[__LS('Cost'), cost], [__LS('ESG score'), now + ' \u2192 ' + after + __LS(' (60 or more: ESG funds buy your shares, share price +5%)')],
                    [__LS('Right now'), now >= ESG_LINE ? __LS('you are in the ESG bracket') : (ESG_LINE - now) + __LS(' points short of the bracket')]]) +
              (crosses ? __LS('<div class="dv-nums"><b>This one takes you into the ESG bracket: share price about +5%.</b></div>') : ''),
        choices: [
          { label: __LS('Back it'),
            detail: (I.rec != null ? __LS('Costs ') + money(I.rec) + __LS(' a year (G&A). ') : I.one ? __LS('Costs ') + money(I.one) + __LS(' now. ') : __LS('Free. ')) + __LS('ESG +') + I.pts + __LS('. Grace +1.') + (crosses ? __LS(' Share price bracket +5%.') : ''),
            check: () => !I.one || spend() >= I.one, checkMsg: __LS('Need ') + money(I.one || 0),
            apply() {
              const G = GameState, y = G.meta.year;
              if (I.rec != null) G._gaSurcharge = fmt((G._gaSurcharge || 0) + I.rec / 4);
              if (I.one) { pnlLater(-I.one); }
              e.items.push({ id: I.id, name: I.name, rec: I.rec != null ? I.rec : null, pts: I.pts, q: tq(), y });
              attitude(__LS('grace'), 1, __LS('you backed ') + I.name.toLowerCase()); e.offer = null;
              return I.done + __LS(' ESG score now ') + esgScore() + '.';
            } },
          { label: __LS('Turn it down'),
            detail: __LS('Saves the money. Grace \u22121.5, and it counts against you on his scorecard for a year.'),
            apply() { e.refusedQ = tq(); e.offer = null; attitude(__LS('grace'), -1.5, __LS('you turned down ') + I.name.toLowerCase()); return __LS('Grace took it well. He has already drafted the next one.'); } },
        ]
      };
    }
  });

  /* Someone new joins the board (meeting.js replacement()). */
  function onDirectorJoin(id) {
    const s = S(), G = GameState;
    if (id === 'grace') E().nextQ = tq() + 1;
    if (id === 'tex') {
      G.board.texJoinQ = tq();                         // round 18: his first award motion waits a year
      G._gaSurcharge = fmt((G._gaSurcharge || 0) + 0.075);
      if (window.Directors) { Directors.bond(__LS('petrova'), -1, __LS('you put your friend on the board')); Directors.remember(__LS('petrova'), -1, __LS('you put your friend on the board')); }
      s.brennanPressQ = rnd() < 0.6 ? tq() + rint(4, 8) : null;
    }
  }
  /* The press finds Tex (60% within two years of his arrival). */
  function brennanQuarter(out) {
    const s = S(), G = GameState;
    if (!s.brennanPressQ || tq() < s.brennanPressQ || !window.Directors || !Directors.has(__LS('tex'))) return;
    s.brennanPressQ = null;
    repOf(__LS('tex'), -15, __LS('the press story about his seat'));
    (G.board.directors || []).forEach(d => { if (d.id !== 'tex') attitude(d.id, -1, __LS('the press story about Tex')); });
    G.company.sharePrice = fmt(G.company.sharePrice * 0.99);
    say(JOURNO, __LS('Reporter, ') + PAPER, __LS('CEO\u2019s friend joins the board'),
        __LS('The Ledger ran it today: Tex Brennan, a Texas real estate man and your friend since a Dallas deal, sits on the board that sets your pay. Share price \u22121%. Every director is a little less happy (\u22121), and Tex\u2019s reputation fell to ') + Directors.rep(__LS('tex')) + __LS(' (below 30 at the annual meeting and he is out).'), FACE(__LS('journalist')));
    out.push({ good: false, text: __LS('Press story on Tex\u2019s board seat. Share price \u22121%.') });
  }

  /* -- your own pocket (round 8) ------------------------------------------------
     The CEO's personal stake, kept apart from the company's money. This is
     the seed of the personal-wealth half of the final score. */
  function CEO() { if (window.Pay) return Pay.L(); const G = GameState; if (!G.ceo) G.ceo = { cash: 0, shares: 0, awards: [] }; return G.ceo; }
  const rewardCEO = (why, cash, shares) => { if (window.Pay) Pay.reward(why, cash, shares); };
  const ceoWorth = () => fmt(CEO().cash + CEO().shares * GameState.company.sharePrice / 1e6);

  /* -- Tex's motion at the annual meeting (round 8) ----------------------------
     When the year gives him an excuse, Tex moves a special award for the CEO.
     The excuse is five checks on the year just ended; he needs 2 to stand
     up. Each director then votes, with odds from the checks, their mood and
     their character; majority wins, the Chairman breaks a tie. If paid, the
     proxy advisers may notice: the weaker the excuse, the likelier. */
  const AWARD_CASH = 1.5, AWARD_SHARES = 150000;
  function texChecks() {
    const h = GameState.history || [], n = h.length, G = GameState;
    const at = k => n > k ? h[n - 1 - k] : null, now = at(0), then = at(4);
    const sum = (key, off) => { let t = 0, c = 0; for (let i = n - 1 - off; i >= 0 && c < 4; i--, c++) t += h[i][key] || 0; return c === 4 ? t : null; };
    const g = (a, b) => a != null && b ? a / b - 1 : null;
    const navPS = e => e && e.sharePrice && e.marketCap ? e.totalEquity / (e.marketCap / e.sharePrice) : null;
    const pc = v => v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%';
    const affo = g(sum(__LS('affoPerShare'), 0), sum(__LS('affoPerShare'), 4));
    const price = now && then ? g(now.sharePrice, then.sharePrice) : null;
    const div = now && then ? g(now.dividendPerShare, then.dividendPerShare) : null;
    const nav = now && then ? g(navPS(now), navPS(then)) : null;
    const y = window.Directors && Directors.ytd ? Directors.ytd() : null;
    return [
      { k: __LS('Cash profit per share, 12 months'), v: pc(affo), want: '≥ +5%', ok: affo != null && affo >= 0.05 },
      { k: __LS('Share price, 12 months'),           v: pc(price), want: '≥ +10%', ok: price != null && price >= 0.10 },
      { k: __LS('Total return vs the rivals'),       v: y ? pc(y.you) + __LS(' vs ') + pc(y.sector) : '—', want: __LS('ahead'), ok: !!y && y.you > y.sector },
      { k: __LS('Dividend per share, 12 months'),    v: pc(div), want: '≥ +4%', ok: div != null && div >= 0.04 },
      { k: __LS('NAV per share, 12 months'),         v: pc(nav), want: '≥ +5%', ok: nav != null && nav >= 0.05 },
    ];
  }
  /* Each director's chance of voting yes, and the chance the motion passes. */
  function awardOdds(kind, checks) {
    const passed = checks.filter(c => c.ok).length, G = GameState, dirs = (G.board.directors || []), d2a = (G.ratios && G.ratios.debtToAssets) || 0;
    const per = dirs.map(d => {
      let p;
      if (d.id === 'tex') p = 1;
      else if (d.id === 'activist') p = 0.02;
      else {
        p = 0.15 + 0.12 * passed + 0.06 * (d.attitude - 5);
        if (kind === 'shares' && d.id === 'petrova') p -= 0.2;           // dilution
        if (kind === 'cash' && d.id === 'okafor' && d2a > 0.45) p -= 0.15; // cash out of a stretched balance sheet
        if (d.id === 'williams' && !checks[3].ok) p -= 0.15;              // no dividend rise, no bonus
        if (d.id === 'grace' && esgScore() >= ESG_LINE) p += 0.1;           // a happy Grace is a generous Grace
        if (G.board.probation) p -= 0.2;
        const bd = window.Directors && Directors.bondOf ? Directors.bondOf(d.id) : null;
        if (bd) p += 0.05 * bd.pts;                                       // friends vote for friends
        p = clamp(p, 0.03, 0.95);
      }
      return { id: d.id, p };
    });
    // exact chance of a majority (tie: the Chairman's vote decides)
    let dist = [{ yes: 0, chair: null, pr: 1 }];
    per.forEach(x => {
      const next = [];
      dist.forEach(s => {
        next.push({ yes: s.yes + 1, chair: x.id === Directors.chair() ? true : s.chair, pr: s.pr * x.p });
        next.push({ yes: s.yes, chair: x.id === Directors.chair() ? false : s.chair, pr: s.pr * (1 - x.p) });
      });
      dist = next;
    });
    const N = per.length;
    const approve = dist.reduce((a, s) => a + (s.yes * 2 > N || (s.yes * 2 === N && s.chair) ? s.pr : 0), 0);
    return { per, approve: Math.round(approve * 100) };
  }
  const flagOdds = passed => Math.round(clamp(0.5 - 0.08 * passed, 0.1, 0.5) * 100);
  /* The award is approved: pay it, and maybe the proxy advisers notice. */
  function payAward(kind, passed) {
    const G = GameState, c = CEO(), s = S();
    if (kind === 'cash') { pnlLater(-AWARD_CASH); c.cash = fmt(c.cash + AWARD_CASH); c.awards.push({ q: tq(), kind, v: AWARD_CASH }); }
    else { G.company.sharesOutstanding = fmt(G.company.sharesOutstanding + AWARD_SHARES / 1e6); c.shares += AWARD_SHARES; c.awards.push({ q: tq(), kind, v: AWARD_SHARES }); }
    if (rnd() * 100 < flagOdds(passed)) s.texCaughtQ = tq() + rint(1, 2);
  }
  function texPayQuarter(out) {
    const s = S(), G = GameState, now = tq();
    if (!s.texCaughtQ || now < s.texCaughtQ) return;
    s.texCaughtQ = null;
    repOf(__LS('tex'), -10, __LS('the pay award he pushed through'));
    attitude(__LS('petrova'), -1, __LS('the special pay award')); attitude(__LS('williams'), -1, __LS('the special pay award'));
    G.company.sharePrice = fmt(G.company.sharePrice * 0.99);
    say(JOURNO, __LS('Reporter, ') + PAPER, __LS('Proxy advisers flag your special award'),
        __LS('Two proxy advisers have told shareholders to vote against the pay report: a special award "moved by a director with close personal ties to the CEO". Share price −1%. Petrova and Williams −1. Tex’s reputation fell to ') + (window.Directors ? Directors.rep(__LS('tex')) : '?') + '.', FACE(__LS('journalist')));
    out.push({ good: false, text: __LS('Proxy advisers flagged your special award. Share price −1%.') });
  }

  /* -- after the bankruptcy: the empty centre ---------------------------------- */
  const NEW_TENANTS = [__LS('Ridgeline Logistics'), __LS('Prairie Cold Chain'), __LS('Northgate Freight'), __LS('Keystone 3PL')];
  const AM = () => window.Staff && Staff.getStaff ? Staff.getStaff(__LS('asset')) : null;
  /* An offer for the empty centre: about 70% of Harlow's rent, some quarters free. */
  function newOffer(better) {
    const h = H(), base = h.oldRent || LEASE, am = AM();
    const pct = better === true ? 0.8 : better === false ? 0.6 : 0.7 + (am ? (am.skill - 5) * 0.01 : -0.03);
    return { name: NEW_TENANTS[Math.floor(rnd() * NEW_TENANTS.length)], rent: fmt(base * pct), pct: Math.round(pct * 100), free: better === true ? 1 : 2, years: 10 };
  }
  /* -- round 35: THE RESCUE. When Harlow goes bust and we were in deep (the centre,
     the loan, or both), three hard ways out, so no path ends in a 70% crash:
       A  The chairman makes a call. The board blames Hassan; he is forced out and
          Mansour takes his seat. A grocer takes the centre after 1 quarter at 85%
          of Harlow's rent. The courts return 40% of the loan, over a year.
       B  The CFO's rescue facility (needs a CFO). Every bond due in the next two
          years is refinanced into one 3-year loan at base + 5%; the bondholders
          waive the debt limit for a year; the rating goes on watch; Okafor -2.
          Selling Harlow's trucks, stock and stores returns 70% of the loan and
          half the unpaid rent, over a year. The centre re-lets on the market
          in 4 to 6 quarters.
       C  We take over Harlow. The loan becomes a 70% stake (or we buy it from
          the court for $8M). No rent for 2 quarters, then 85% of the old rent,
          to the end. The stake sits on the balance sheet at a fixed value and
          pays 8% a year from the next year.
            Gary runs it ("Family Groceries"): $0.2M, and Nora may run the story
              (then: a community food drive and a donation, your bonus waived;
              or ride it out: the board remembers).
            A turnaround firm runs it: $1.5M, and safe (round 36: it no longer fails).
     Plus the plain ways: market it ourselves, or sell the centre as it stands. */
  const STAKE_YIELD = 0.08, BUY_STAKE = 8;
  const pickOne = a => a[Math.floor(rnd() * a.length)];
  const instal = (amt, n, why) => { const h = H(); h.instal = h.instal || []; const per = fmt(amt / n); for (let k = 1; k <= n; k++) h.instal.push({ q: tq() + k, amt: per, why }); };
  function rescueQuarter(out, now) {
    const h = H(), G = GameState;
    (h.instal || []).filter(x => x.q === now).forEach(x => { pnlNow(x.amt); oneOff(x.amt, true); out.push({ good: true, text: x.why + ': ' + money(x.amt) + __LS(' back this quarter.') }); });
    if (h.instal) h.instal = h.instal.filter(x => x.q > now);
    if (h.stake && h.stake.v > 0 && now >= h.stake.from) GameState.pnl.loanInterest = fmt((GameState.pnl.loanInterest || 0) + h.stake.v * STAKE_YIELD / 4);
    if (G._covWaiver && now > G._covWaiver.until) { G.credit.covenantLimit = G._covWaiver.prev; G._covWaiver = null; out.push({ good: null, text: __LS('The bondholders’ waiver has ended: the debt limit is back to ') + Math.round((G.credit.covenantLimit || 0.6) * 100) + '%.' }); }
    if (h.turn && !h.turn.done && now >= h.turn.q) {
      h.turn.done = true;
      if (h.turn.fails) {
        const p = dc(), v = h.stake ? h.stake.v : 0; if (v) writeOff(v, true); h.stake = null; h.rescue = __LS('turnaround_failed');
        const T = HT(); if (T) T.status = __LS('active'); const line = Tenants.forceDefault(HID);
        if (p && dcMine()) { p.rentFactor = null; if (p.lease && p.lease.positions[0]) p.lease.positions[0].relet = 999; h.stage = __LS('relet'); h.at = now + rint(4, 6); h.offer = null; }
        else { h.stage = __LS('done'); h.result = __LS('turnaround_failed'); }
        say(dname(__LS('okafor')), __LS('Balance sheet'), __LS('The turnaround failed'), __LS('The turnaround firm could not save the chain. The stores close for good. Our stake is written off (') + money(v) + ')' + (p && dcMine() ? __LS(', and the centre goes back on the leasing market.') : '.'), FACE(__LS('okafor')));
        out.push({ good: false, text: __LS('The Harlow turnaround failed: stake written off (') + money(v) + ').' }); if (line) out.push(line);
      } else say(__LS('Jenkins'), __LS('Chief of Staff'), __LS('Harlow is trading again'), __LS('Boss, the turnaround firm says the chain is stable. Fewer stores, better ones. Rent is paid on time and our stake pays from next year.'), FACE(__LS('jenkins')));
    }
    if (h.nora && !h.nora.done && now >= h.nora.q && (!S().due || lowDue())) { h.nora.done = true; S().due = __LS('story_family_nora'); }
  }
  function otherStake() { const h = H(); return h.stake ? h.stake.v : 0; }
  function reopen(p, name, free) {
    const h = H(), T = HT(), old = h.oldRent || p.annualNOI;
    if (T) { T.status = __LS('active'); T.coverage = 1.4; T.base = 1.4; T.trend = 0; if (name) T.name = name; }
    p.lease = { type: __LS('single'), positions: [{ t: HID, share: 1, q: 40 }] }; p.occupancy = 1; p.annualNOI = fmt(old * 0.85); p.rentFactor = 0; p.ownerNote = null;
    h.ramp = { start: tq(), free: free, full: p.annualNOI, name: name || __LS('Harlow Grocers'), step: 1 }; h.stage = __LS('ramp');
  }
  function signNew(p, o, free) {
    const h = H(), G = GameState, id = __LS('story_tenant_') + tq();
    G.tenants[id] = { id, name: o.name, industry: __LS('Grocery'), story: __LS('Took the Harlow centre after the bankruptcy.'), coverage: 2.0, base: 2.0, trend: 0, esc: 0.02, status: __LS('active'), history: [] };
    p.lease = { type: __LS('single'), positions: [{ t: id, share: 1, q: o.years * 4 }] }; p.occupancy = 1; p.annualNOI = o.rent; p.rentFactor = 0; p.ownerNote = null;
    h.ramp = { start: tq(), free: free, full: o.rent, name: o.name, step: 1 }; h.stage = __LS('ramp'); h.offer = null;
  }
  CARDS.push({
    id: __LS('story_harlow_after'), system: true, story: true, holdQ: 0,   // round 39: decided now, 4 options at most
    build() {
      const h = H(), B = h.bust, p = dc(), G = GameState; if (!B || h.stage !== 'aftermath') return null;
      const mine = !!(p && dcMine()), old = h.oldRent || (p ? p.annualNOI : LEASE), owed = B.owed || 0;
      const hasH = onBoard(__LS('hassan')), chairId = window.Directors ? Directors.chair() : __LS('williams'), chairN = dname(chairId).replace(/^(Chairman|Chair|Director) /, '');
      const cfo = !!(window.Staff && Staff.hasRole && Staff.hasRole(__LS('financial'))), cfoN = cfo && Staff.getStaff(__LS('financial')) ? Staff.getStaff(__LS('financial')).name : __LS('Your CFO');
      const dueSoon = (G.debtTranches || []).filter(t => G.quartersUntilMaturity(t.maturityYear, t.maturityQuarter) <= 8 && !t.rescue), dueAmt = fmt(dueSoon.reduce((a, t) => a + t.amount, 0));
      const arrears = fmt(B.rent / 2), rateB = fmt((G.market.baseInterestRate || 3) + 5);
      const back40 = fmt(owed * (0.40 - RECOVER)), back70 = fmt(owed * (0.70 - RECOVER) + arrears * 0.5);
      const stakeV = owed > 0 ? fmt(owed * 0.5) : BUY_STAKE;
      const ch = [];
      ch.push({ label: chairN + __LS(' makes a call') + (hasH ? __LS('; the board blames Hassan') : __LS(' (2 political capital)')),
        detail: (mine ? __LS('A grocer takes the centre after 1 quarter, at 85% of Harlow’s rent (') + money(old * 0.85) + __LS(' a year). ') : '') + (owed ? __LS('The courts return 40% of the loan (') + money(back40) + __LS(' more, over a year). ') : '') +
                (hasH ? __LS('Hassan is forced off the board; Mansour (operations, wants 87% occupancy) takes his seat. ') : '') + chairN + ' +1.',
        check: () => hasH || (G.board.politicalCapital || 0) >= 2, checkMsg: __LS('Needs 2 political capital'),
        apply() {
          if (!hasH) G.board.politicalCapital = (G.board.politicalCapital || 0) - 2;
          if (back40 > 0) instal(back40, 4, __LS('The Harlow bankruptcy court'));
          if (hasH && window.Directors) { Directors.removeDirector(__LS('hassan'), __LS('Hassan was forced out over Harlow.')); if (!Directors.has(__LS('mansour'))) Directors.addDirector(__LS('mansour'), 5, __LS('Director Mansour joined (operations), in Hassan’s seat.')); }
          if (window.Directors) Directors.remember(chairId, 1, __LS('he saved the Harlow centre with one call'));
          h.rescue = __LS('bust_williams'); h.result = h.rescue;
          if (mine) { signNew(p, { name: pickOne([__LS('Riverton Fresh Markets'), __LS('Greenleaf Grocers'), __LS('Valley Foods')]), rent: fmt(old * 0.85), years: 12 }, 1); return chairN + __LS(' called an old friend. A grocer moves into the centre next quarter.') + (hasH ? __LS(' Hassan has cleared his desk.') : ''); }
          h.stage = __LS('done'); h.result = __LS('bust_williams'); return chairN + __LS(' called the court’s administrators. We will get 40% back.') + (hasH ? __LS(' Hassan has cleared his desk.') : '');
        } });
      ch.push({ label: __LS('The CFO’s rescue facility') + (dueAmt > 0 ? ': ' + money(dueAmt) + __LS(' refinanced at ') + rateB.toFixed(1) + '%' : ''),
        detail: (dueAmt > 0 ? __LS('Every bond due in the next two years becomes one 3-year loan, secured on our buildings. ') : __LS('A 3-year facility, secured on our buildings, for a year of lost rent (') + money(B.rent) + '). ') +
                __LS('The bondholders waive the debt limit for a year. Selling Harlow’s assets returns ') + money(back70) + __LS(' over a year (70% of the loan, half the unpaid rent). ') + (mine ? __LS('The centre re-lets on the market in 4 to 6 quarters. ') : '') + __LS('Rating on watch, Okafor −2.'),
        check: () => cfo, checkMsg: __LS('Needs a CFO (Staff screen)'),
        apply() {
          const now = tq();
          if (dueAmt > 0) G.debtTranches = G.debtTranches.filter(t => dueSoon.indexOf(t) < 0);
          const amt = dueAmt > 0 ? dueAmt : fmt(B.rent), my = G.meta.year + 3;
          G.debtTranches.push({ id: __LS('rescue') + now, amount: amt, rate: rateB, maturityQuarter: G.meta.quarter, maturityYear: my, quartersUntilMaturity: 12, label: rateB.toFixed(1) + __LS('% Rescue facility due Y') + my + 'Q' + G.meta.quarter, rescue: true });
          if (!(dueAmt > 0)) cash(amt);
          pnlLater(-fmt(amt * 0.01));
          G._covWaiver = { until: now + 4, prev: G.credit.covenantLimit || 0.60 }; G.credit.covenantLimit = 0.70;
          G._ratingHit = { until: now + 4, pts: 7 };
          if (back70 > 0) instal(back70, 4, __LS('Harlow’s trucks, stock and stores, sold'));
          if (window.Directors) Directors.remember(__LS('okafor'), -2, __LS('the rescue facility'));
          h.rescue = __LS('bust_cfo'); h.result = h.rescue;
          if (mine) { h.stage = __LS('relet'); h.at = now + rint(4, 6); return cfoN + __LS(' closed the facility in a week: ') + money(amt) + __LS(', three years, ') + rateB.toFixed(1) + __LS('%. Nothing falls due for two years.'); }
          h.stage = __LS('done'); h.result = __LS('bust_cfo'); return cfoN + __LS(' closed the facility. The administrators start selling Harlow’s assets.');
        } });
      const take = gary => ({ label: __LS('Take over Harlow: ') + (gary ? __LS('Gary runs it ("Family Groceries")') : __LS('a turnaround firm runs it')),
        detail: (owed > 0 ? __LS('Our loan becomes a 70% stake') : __LS('We buy 70% from the court for ') + money(BUY_STAKE)) + __LS(', on the books at ') + money(stakeV) + __LS(', paying 8% a year from next year. ') +
                (mine ? __LS('No rent for 2 quarters, then 85% of the old rent (') + money(old * 0.85) + __LS(' a year) to the end. ') : '') +
                (gary ? __LS('Gary costs $0.2M and renames it Family Groceries. Half the time, Nora runs the story.') : __LS('The firm costs $1.5M. Safe: no family, no story.')),
        check: () => owed > 0 || spend() >= BUY_STAKE, checkMsg: __LS('Needs ') + money(BUY_STAKE) + __LS(' to buy the stake'),
        apply() {
          const now = tq();
          if (!(owed > 0)) cash(-BUY_STAKE); else { pnlLater(stakeV); cash(-stakeV); oneOff(stakeV, false); }   // the written-off loan comes back as an asset: a gain, no cash
          h.stake = { v: stakeV, from: G.meta.year * 4 + 1 };
          pnlLater(-(gary ? 0.2 : 1.5));
          if (gary) { h.rescue = __LS('family'); if (rnd() < 0.5) h.nora = { q: now + rint(2, 4) }; }
          else { h.rescue = __LS('turnaround'); h.turn = { q: now + 4, fails: false }; }   // round 36: the firm no longer fails (Boss Alex: the 85% rent is price enough)
          h.result = h.rescue;
          if (mine) reopen(p, gary ? __LS('Family Groceries') : __LS('Harlow Grocers'), 2);
          else { h.stage = __LS('done'); h.result = h.rescue; const T = HT(); if (T) { T.status = __LS('active'); T.coverage = 1.4; if (gary) T.name = __LS('Family Groceries'); } }
          return gary ? __LS('Gary has the keys. The signs say FAMILY GROCERIES. He has ordered aprons with his face on them.') : __LS('The turnaround firm moved in on Monday. Bob was offered a consultancy. He declined.');
        } });
      ch.push(take(true));   // round 39: never more than 4 options: the turnaround firm and the quick sale are gone (sell from Properties if you must)
      if (mine) {
        ch.push({ label: __LS('Market it ourselves'), detail: (AM() ? __LS('Your Asset Manager: about 2 to 3 quarters.') : __LS('About 4 to 6 quarters without an Asset Manager.')) + __LS(' About 70% of Harlow’s rent. The loan: what has been recovered (25%).'),
          apply() { h.stage = __LS('relet'); h.at = tq() + (AM() ? rint(2, 3) : rint(4, 6)); return __LS('The centre is on the leasing market.'); } });
      } else ch.push({ label: __LS('Write it off and move on'), detail: __LS('The 25% already recovered is all we get.'), apply() { h.stage = __LS('done'); h.result = __LS('bust'); return __LS('Written off. Okafor has filed the papers under "lessons".'); } });
      return {
        title: __LS('Harlow Grocers is bankrupt. What now?'), from: dname(__LS('okafor')) + __LS(', Balance sheet'), face: FACE(__LS('okafor')),
        body: __LS('Harlow ') + B.why + __LS(' and filed for bankruptcy this week. Bob Harlow has not returned calls.') +
              nums([[__LS('Loan'), owed ? money(owed) + __LS(' lent, ') + money(B.back) + __LS(' recovered so far, ') + money(B.writeoff) + __LS(' written off') : __LS('none')],
                    [__LS('Rent lost'), money(B.rent) + __LS(' a year, from today')],
                    ...(mine ? [[__LS('The distribution centre'), __LS('empty, now worth about ') + money(p.currentValue)]] : []),
                    [__LS('Bonds due in the next two years'), dueAmt > 0 ? money(dueAmt) : __LS('none')]]) +
              __LS('<div class="dv-nums"><b>It is bad. It is not the end. Three ways out, each with a price.</b></div>') +
              voices([voice(chairId, hasH ? __LS('"The shareholders want a name. Hassan brought us Bob. I can make one call that fills the building."') : __LS('"I can make one call. It will cost us."')),
                      voice(__LS('okafor'), __LS('"Whatever we do, nothing may fall due while the rent is gone."'))]),
        choices: ch
      };
    }
  });
  CARDS.push({
    id: __LS('story_family_nora'), system: true, story: true, holdQ: 1,
    build() {
      const h = H(); if (!h.nora || h.rescue !== 'family') return null;
      return { title: __LS('The Ledger: "CEO’s brother-in-law runs bankrupt grocer with shareholders’ money"'), from: JOURNO + ', ' + PAPER, face: FACE(__LS('journalist')),
        body: __LS('Nora Whitlock has the story: the REIT turned its bad loan into a grocery chain and handed it to the CEO’s brother-in-law. Gary told her "family is a business model".') +
              voices([voice(__LS('petrova'), __LS('"Our shareholders read this over breakfast. Fix it."')), voice(__LS('williams'), __LS('"A good cause and a quiet year. That is how this goes away."'))]),
        choices: [
          { label: __LS('Quiet it: a community food drive, a $0.5M donation, and your bonus waived this year'), detail: __LS('The story fades. The board calms down.'),
            apply() { pnlLater(-0.5); GameState._noBonusYear = GameState.meta.year; if (window.Directors) Directors.remember(__LS('petrova'), 0.5, __LS('you paid to quiet the Family Groceries story'));
                      return __LS('Family Groceries fed 4,000 families at Thanksgiving. Gary gave the speech. Nora wrote a second, kinder piece.'); } },
          { label: __LS('Ride it out'), detail: __LS('No cost now. Every director remembers it, Petrova most. Share price −3%.'),
            apply() { GameState.company.sharePrice = fmt(GameState.company.sharePrice * 0.97);
                      (GameState.board.directors || []).forEach(d => { if (d.id !== 'tex' && d.id !== 'voss' && window.Directors) Directors.remember(d.id, d.id === 'petrova' ? -2.5 : -1.5, __LS('Family Groceries in the Ledger')); });
                      return __LS('No comment. The story ran for a week.'); } },
        ] };
    }
  });
  CARDS.push({
    id: __LS('story_harlow_relet'), system: true, story: true,
    build() {
      const h = H(), o = h.offer, p = dc(); if (!o || h.stage !== 'reletAsk' || !p || !dcMine()) return null;
      const am = AM(), from = am ? am.name + __LS(', Asset Manager') : __LS('Jenkins, Chief of Staff'), face = am && am.portrait ? 'assets/staff/' + am.portrait : FACE(__LS('jenkins'));
      return {
        title: __LS('A tenant for the Harlow centre'), from, face,
        body: __LS('"I found someone: <b>') + o.name + __LS('</b>, on a ') + o.years + __LS('-year lease. It is not Harlow\u2019s rent, but it is better than an empty building."') +
              nums([[__LS('Full rent'), money(o.rent) + __LS(' a year (') + o.pct + __LS('% of what Harlow paid)')],
                    [__LS('Rent free'), o.free + __LS(' quarter') + (o.free > 1 ? 's' : '')],
                    [__LS('Then'), __LS('rent steps up a quarter at a time: 25%, 50%, 75%, then full')]]),
        choices: [
          { label: __LS('Sign it'),
            detail: __LS('The centre is let again. Full rent of ') + money(o.rent) + __LS(' a year after ') + (o.free + 4) + __LS(' quarters.'),
            apply() {
              const G = GameState, id = __LS('story_tenant_') + tq();
              G.tenants[id] = { id, name: o.name, industry: __LS('Logistics'), story: __LS('Took the Harlow centre after the bankruptcy.'), coverage: 2.0, base: 2.0, trend: 0, esc: 0.02, status: __LS('active'), history: [] };
              p.lease = { type: __LS('single'), positions: [{ t: id, share: 1, q: o.years * 4 }] }; p.occupancy = 1; p.annualNOI = o.rent; p.rentFactor = 0;
              p.ownerNote = null;
              h.ramp = { start: tq(), free: o.free, full: o.rent, name: o.name }; h.stage = __LS('ramp'); h.offer = null;
              return __LS('Signed with ') + o.name + __LS('. The forklifts are back.');
            } },
          { label: __LS('Hold out for a better offer'),
            detail: __LS('Wait 2 more quarters. About half the time a better offer comes (80% of the old rent, 1 quarter free); otherwise a worse one (60%).'),
            apply() { h.offer = newOffer(rnd() < 0.5); h.stage = __LS('relet'); h.at = tq() + 2; return __LS('You told them you would think about it.'); } },
        ]
      };
    }
  });

  /* ============================================================================
     THE BOARD ROOM (round 11). Stories bring their big beats to the annual
     meeting as agenda items: a director proposes, another objects, a guest
     may join (Bob Harlow), and you decide in the room. meeting.js calls
     agenda(year) once per meeting and plays each item:
       { lines: [[who, text], ...], guest: {name, face, role},
         card: id (a decision card played in the room), later: bool (can go
         to the inbox instead), effect: () => text (no choice, just happens) }
     who: a director id, 'guest', or 'note'.
     ========================================================================== */
  const BOBG = { name: BOB, face: BOBFACE, role: BOBROLE };
  const lead = (a, b) => (window.Directors && Directors.has(a)) ? a : b;
  /* The meeting's story items: Harlow first, then the war (which waits a
     year rather than share a meeting with Bob's offer or loan). */
  function agenda(year) {
    const items = harlowAgenda(year);
    try { if (window.War) War.agenda(year, items); } catch (e) { if (window.console) console.warn(__LS('war'), e); }
    try { if (window.Tower) Tower.agenda(year, items); } catch (e) { if (window.console) console.warn(__LS('tower'), e); }
    try { if (window.Gary) Gary.agenda(year, items); } catch (e) { if (window.console) console.warn(__LS('gary'), e); }
    try { if (window.Port) Port.agenda(year, items); } catch (e) { if (window.console) console.warn(__LS('port'), e); }
    try { if (window.Levi) Levi.agenda(year, items); } catch (e) { if (window.console) console.warn(__LS('levi'), e); }
    try { if (window.IndexFund) IndexFund.agenda(year, items); } catch (e) { if (window.console) console.warn(__LS('index'), e); }
    try { if (window.Crisis) Crisis.agenda(year, items); } catch (e) { if (window.console) console.warn(__LS('crisis'), e); }   // round 38
    return items;
  }
  function harlowAgenda(year) {
    const items = [], h = H(), s = S();
    if (!HT()) return items;
    // Act 0: Hassan brings Bob's offer (Year 2 meeting, else Year 3)
    if (h.stage === 'wait' && alive() && dc() && !dcMine() && (year >= 3 || (year === 2 && (h.offerNow || rnd() < 0.6)))) {
      h.stage = __LS('offer');
      const L = lead(__LS('hassan'), __LS('chen'));
      items.push({ guest: BOBG, card: __LS('story_harlow_offer'), later: true, lines: [
        [L, __LS('One item from me. Bob Harlow is here: Harlow Grocers wants to sell us its distribution centre and lease it straight back. 100% let, 15 years, 8% on cost. A super deal.')],
        [__LS('guest'), __LS('Thank you for having me. Every Harlow store is fed from one building. I would rather own stores than a warehouse.')],
        [lead(__LS('okafor'), __LS('petrova')), __LS('Before anyone gets excited: that is one grocer paying nearly a third of our rent. If Harlow sneezes, we catch a cold.')]] });
    }
    // Act 2: Bob asks the board for a loan, in person
    if (h.stage === 'late' && alive() && harlowShare() >= 8) {
      h.stage = __LS('ask');
      items.push({ guest: BOBG, card: __LS('story_harlow_loan'), later: false, lines: [
        [lead(__LS('hassan'), __LS('chen')), __LS('Bob asked to address the board. I said yes. Hear him out.')],
        [__LS('guest'), __LS('I will not dress it up. We opened too fast and the banks have gone cold on grocers. I need ') + money(LOAN) + __LS(' for two years. You get 10%, and you keep your best tenant.')],
        [lead(__LS('okafor'), __LS('petrova')), __LS('Our tenant is late on rent and now wants us to be its bank. I have seen how this film ends.')]] });
    }
    // the exposé, argued in the room
    if (h.pressDone && !h.pressTalked) {
      h.pressTalked = true;
      items.push({ lines: [[__LS('petrova'), __LS('Our shareholders read about Bob Harlow\u2019s yacht over breakfast. Bought in the quarter we lent him ') + money(h.loan ? h.loan.amt : LOAN) + '.'],
                           [lead(__LS('hassan'), __LS('williams')), __LS('A man is entitled to a boat. The stores are what matter.')],
                           [__LS('williams'), __LS('Let us not have this conversation in the newspaper again.')]] });
    }
    const L = h.loan;
    // maturity: the loan falls due at this meeting
    if (h.stage === 'loan' && L && L.dueYear && year >= L.dueYear) {
      const c = cover();
      if (!L.ext) {
        const r = roll(maturityOdds(c), [__LS('repay'), __LS('extend'), __LS('cant')]);
        if (r === 'repay') items.push({ guest: BOBG, lines: [[__LS('guest'), __LS('Ladies and gentlemen, Harlow repays the ') + money(L.amt) + __LS(' in full. You took a chance on us when the banks would not. Riverton remembers that.')]],
                                        effect: () => { const amt = L.amt; repaid([], true); return __LS('Harlow repaid ') + money(amt) + __LS('. Share price +2%. Hassan +1.5.'); } });
        else {
          h.stage = __LS('decide');
          if (r === 'extend' && L.accrued) { pnlLater(L.accrued); L.paid = fmt((L.paid || 0) + L.accrued); L.accrued = 0; }
          items.push({ guest: BOBG, card: r === 'extend' ? __LS('story_harlow_extend') : __LS('story_harlow_default'), later: false, lines: r === 'extend'
            ? [[__LS('guest'), __LS('Every cent of interest is paid. I need one more year to refinance, and then you have it all back.')], [lead(__LS('hassan'), __LS('chen')), __LS('He has paid every cent. Give him the year.')]]
            : [[__LS('guest'), __LS('I don\u2019t have it. Not today. Give me one year. I am this close.')], [lead(__LS('okafor'), __LS('petrova')), __LS('Write it off now. Every quarter we wait, the hole gets deeper.')], [lead(__LS('hassan'), __LS('chen')), __LS('One more year. He has kept this city fed for seventy years.')]] });
        }
      } else {
        const r = roll(finalOdds(c, L.from), [__LS('repay'), __LS('partial'), __LS('bust')]);
        if (r === 'repay') items.push({ guest: BOBG, lines: [[__LS('guest'), __LS('The extra year was enough. Harlow repays you in full, today.')]], effect: () => { const amt = L.amt; repaid([], true); return __LS('Harlow repaid ') + money(amt) + '.'; } });
        else if (r === 'partial') items.push({ guest: BOBG, lines: [[__LS('guest'), __LS('We sold six stores. I can repay 60%. The rest is gone, and I am sorry.')]], effect: () => { partial([], true); return __LS('Harlow repaid 60% of its loan. The rest is written off.'); } });
        else items.push({ guest: BOBG, lines: [[__LS('guest'), __LS('I have nothing left to offer you. Harlow files for bankruptcy on Monday.')], [lead(__LS('okafor'), __LS('petrova')), __LS('Then we should have written it off a year ago.')]],
                          effect: () => { bust([], __LS('could not pay after the extra year'), false); return __LS('Harlow Grocers is bankrupt. Details in your inbox.'); } });
      }
    } else if (h.stage === 'loan' && L && L.dueYear && (L.missed > 0 || cover() < 1.15)) {
      // the yearly review while the loan runs
      h.stage = __LS('decide');
      items.push({ card: __LS('story_harlow_review'), later: false, lines: [
        [lead(__LS('okafor'), __LS('petrova')), __LS('Harlow: ') + (L.missed ? L.missed + __LS(' missed payment') + (L.missed > 1 ? 's' : '') + ', ' : '') + __LS('rent cover ') + c2(cover()) + __LS('. I move that we call the loan.')],
        [lead(__LS('hassan'), __LS('chen')), __LS('And lose our best tenant over a bad patch? Bob is turning it round. Give him the year.')]] });
    }
    return items;
  }
  const c2 = c => c.toFixed(2) + 'x';
  CARDS.push({
    id: __LS('story_harlow_review'), system: true, story: true,
    build() {
      const h = H(), L = h.loan; if (!L || h.stage !== 'decide') return null;
      const b = bustCost(), mo = maturityOdds(cover());
      return {
        title: __LS('The Harlow loan: keep or call'), from: dname(__LS('okafor')), face: FACE(__LS('okafor')),
        body: nums([[__LS('Loan'), money(L.amt) + (L.accrued ? ', ' + money(L.accrued) + __LS(' interest unpaid') : '') + __LS(', falls due at the Year ') + L.dueYear + __LS(' meeting')],
                    [__LS('Harlow\u2019s rent cover'), c2(cover())], [__LS('When it falls due, as things stand'), matWords(mo)]]),
        choices: [
          { label: __LS('Keep backing Bob'), detail: __LS('Nothing changes. Hassan +0.5 and warmer, Okafor \u22120.5.'),
            apply() { h.stage = __LS('loan'); attitude(__LS('hassan'), 0.5, __LS('you kept backing Bob')); attitude(__LS('okafor'), -0.5, __LS('you kept the Harlow loan')); bond(__LS('hassan'), 0.5, __LS('you kept backing Bob')); return __LS('The loan stands.'); } },
          { label: __LS('Call the loan now'), detail: __LS('Harlow goes bankrupt. We get ') + money(b.back) + __LS(' back, write off ') + money(b.writeoff) + __LS(', lose ') + money(b.rent) + __LS(' a year of rent. Share price about \u2212') + b.drop + __LS('%. Okafor +1, Hassan \u22122 and an enemy.'),
            apply() { h.stage = __LS('loan'); attitude(__LS('okafor'), 1, __LS('you called the Harlow loan')); attitude(__LS('hassan'), -2, __LS('you called the Harlow loan')); bond(__LS('hassan'), -2, __LS('you evicted Bob')); h.lent = false;
                      bust([], __LS('was evicted when we called the loan'), false); return __LS('You called the loan. Harlow filed for bankruptcy.'); } },
        ]
      };
    }
  });

  /* repaid() outside the quarter: the P&L parts must wait for the next quarter */
  function repaidLater(out) {
    const h = H(), L = h.loan;
    cash(L.amt); if (L.accrued) pnlLater(L.accrued); if (L.prov) { pnlLater(L.prov); cash(-L.prov); }
    say(BOB, BOBROLE, __LS('Paid in full, elsewhere'), __LS('Harlow refinanced and repaid your ') + money(L.amt) + __LS('. Bob did not send a card.'), BOBFACE);
    endLoan(); h.stage = __LS('done'); h.result = __LS('refinanced');
  }
  function bustCostIf(amt) {
    const p = dc(), dcLoss = p && dcMine() ? p.currentValue * 0.35 : 0, loss = amt * (1 - RECOVER) + dcLoss;
    return { drop: Math.round(clamp(0.6 * loss / marketCap(), 0, 0.3) * 100) };
  }

  /* round 17: every big cheque can be paid with preferred shares (financials.js prefChoice) */
  const withPref = (c, amt) => { const b = c.build; c.build = function () { const k = b.apply(this, arguments);
    if (k && k.choices && k.choices[0] && window.Financials && Financials.prefChoice) { const a = amt(); if (a > 0) { const pc = Financials.prefChoice(k.choices[0], a, { why: k.title }); k.choices.splice(1, 0, pc); if (Financials.splitChoice) k.choices.splice(2, 0, Financials.splitChoice(k.choices[0], a, { why: k.title }));   /* round 27: or split it */ k.body = (k.body || '') + Financials.prefDebateHTML(pc.rate); } } return k; }; };
  const PREF_AMT = { story_harlow_offer: () => PRICE + (Properties.transactionFee ? Properties.transactionFee(PRICE) : 0), story_harlow_loan: () => LOAN };
  CARDS.forEach(c => { if (PREF_AMT[c.id]) withPref(c, PREF_AMT[c.id]); });
  if (window.World && World.DECISIONS) CARDS.forEach(c => { if (!World.DECISIONS.some(d => d.id === c.id)) World.DECISIONS.push(c); });

  // ============================================================================
  /* -- the economy, in a sentence or two (round 9) --------------------------------
     Rate moves and cycle changes arrive in the inbox with a short story
     behind a click: ambience, not homework. */
  const CYCLE_NAME = { expanding: __LS('The economy is growing'), stable: __LS('The economy is steady'), contracting: __LS('The economy is slowing'), recession: __LS('Recession') };
  function macroLine(kind, x) {
    const r2 = n => n.toFixed(2) + '%', cpi = (2 + Math.random() * 3).toFixed(1), jobs = (3.6 + Math.random() * 3).toFixed(1);
    if (kind === 'rate') {
      const up = x.to > x.from, d = Math.round(Math.abs(x.to - x.from) * 100);
      return { headline: (up ? __LS('The central bank raised rates ') : __LS('The central bank cut rates ')) + d + __LS(' basis points, to ') + r2(x.to),
        more: up ? pick([
          __LS('Inflation came in at ') + cpi + __LS('% for the year, above target again. The chair called the move "insurance". Floating-rate debt, like our credit line, costs more from today.'),
          __LS('Wage growth and rents are running hot. The committee voted 7 to 2; the two dissenters wanted to wait. Bond yields rose within the hour.'),
          __LS('Oil and food prices pushed inflation to ') + cpi + __LS('%. The chair warned of "further firming". REIT shares fell across the board.')]) : pick([
          __LS('Unemployment rose to ') + jobs + __LS('% and retail sales fell two months running. The chair said the committee "can afford patience". Cheaper money for us, eventually.'),
          __LS('Factory orders slipped again. The cut was smaller than markets hoped, but the message was clear: the bank is worried about growth.'),
          __LS('With inflation back near target, the bank eased. Refinancing just got a little cheaper.')]) };
    }
    return { headline: CYCLE_NAME[x.to] || __LS('The economy has turned'),
      more: ({ expanding: __LS('Hiring is strong and empty space across the city is the lowest in years. Landlords are raising asking rents again.'),
               stable: __LS('Growth is steady and inflation near target. Nobody is excited, which is the point.'),
               contracting: __LS('Factory orders fell for a third month and the jobs report missed. Economists now say "slowdown" without the quotation marks. Tenants will start asking for help.'),
               recession: __LS('Two quarters of shrinking output. Layoffs at the port and the auto plant; shoppers are trading down. Weak tenants will fail now, and buildings get cheaper.') })[x.to] || '' };
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];

  /* -- Jenkins's nudges after the tutorial year (round 9) --------------------- */
  function nudges() {
    const s = S(), G = GameState, now = tq();
    // round 19: a bond we cannot repay is a default. Jenkins warns two quarters out, once per bond.
    s.bondWarned = s.bondWarned || {};
    (G.debtTranches || []).forEach(t => {
      const left = (t.maturityYear - 1) * 4 + t.maturityQuarter - now, spend = window.Revolver && G.revolver ? Revolver.spendable() : G.balance.cash;
      if (left < 0 || left > 2 || s.bondWarned[t.id] || t.amount <= spend) return;
      s.bondWarned[t.id] = true;
      if (window.Inbox) Inbox.message(__LS('Jenkins'), __LS('Chief of Staff'), __LS('We cannot repay the ') + money(t.amount) + __LS(' bond'),
        __LS('Boss, ') + t.label + __LS(' falls due ') + (left === 0 ? __LS('at the end of this quarter') : __LS('in ') + left + __LS(' quarter') + (left > 1 ? 's' : '')) + __LS('. Cash plus the credit line is ') + money(spend) + __LS('. Bonds are not rolled for us: if we cannot pay on the day, we default and it is over.<br><br>') +
        __LS('Ways out: <b>issue a new bond</b> to refinance it (borrowing to repay a bond due within two quarters does not count against the covenant), <b>sell a building</b>, or <b>sell new shares</b>.'), 'assets/faces/jenkins.jpg');
    });
    // round 32: the economy, in Jenkins's words, when it turns
    const ph = window.Arc && Arc.phase ? Arc.phase() : null;
    s.phaseSaid = s.phaseSaid || {};
    if (ph && !s.phaseSaid[ph] && window.Inbox && GameState.meta.year >= 2) {
      const NOTE = {
        warning: [__LS('Storm clouds'), __LS('Boss, the mood is changing. Banks are asking more questions, bond buyers want more interest, and the papers have started using the word "slowdown". Nothing has broken yet.<br><br>If it comes: <b>cash</b> keeps you alive, <b>long fixed-rate bonds</b> beat the credit line, and a <b>dividend you can afford</b> beats a generous one. I would not borrow short this year.')],
        crisis: [__LS('Things are going dim'), __LS('Boss, this is it. The economy has turned: tenants will struggle, buildings are worth less, lenders want more, and some will not lend at all.<br><br>What matters now: <b>do not run out of cash</b>, keep debt under the covenant, refinance anything falling due <b>early</b>, and do not cut the dividend unless you must (Williams). The rivals are in the same storm. Some of them will have to sell, cheaply.')],
        recovery: [__LS('The worst is over'), __LS('Boss, the numbers are turning up. Buildings are still cheap and the rivals are licking their wounds. This is when good companies buy.')],
        aftershock: [__LS('Not again'), __LS('Boss, a second shock. Smaller than the first, but the same rules: cash first, covenants second, everything else third.')],
      }[ph];
      s.phaseSaid[ph] = true;
      if (NOTE) Inbox.message(__LS('Jenkins'), __LS('Chief of Staff'), NOTE[0], NOTE[1], 'assets/faces/jenkins.jpg');
    }
    // round 31: two short notes at the moment they matter
    const listed = (G.propertyMarket || []).filter(p => p.listedByOwner).length;
    if (!s.nudgedDR && window.Inbox && now >= 6 && (listed <= 2 || now >= 7)) {
      s.nudgedDR = true;
      Inbox.message(__LS('Jenkins'), __LS('Chief of Staff'), __LS('Not everything for sale is on the market'),
        __LS('Boss, only ') + listed + __LS(' building') + (listed === 1 ? __LS(' is') : __LS('s are')) + __LS(' openly for sale. The rest of Riverton still has owners who might sell at the right price. Click any building on the map or in Properties and <b>make an offer</b>; land lots (the orange + on the map) go to <b>auction</b>.<br><br>Everything you have running sits in the <b>Dealroom</b>: offers, bids, building sites, and the people you can put on each case.'), 'assets/faces/jenkins.jpg');
    }
    if (!s.nudgedPC && window.Inbox && G.meta.year >= 2 && (G.board.politicalCapital || 0) >= 3) {
      s.nudgedPC = true;
      Inbox.message(__LS('Jenkins'), __LS('Chief of Staff'), __LS('You have political capital to spend'),
        __LS('Boss, you have <b>') + G.board.politicalCapital + __LS(' political capital</b>: goodwill with the board, the bank and the city. You earn it at board meetings by delivering. You spend it on trades with directors at the meeting, favours from the bank (Finance, credit line), story choices, and putting a director on a case in the <b>Dealroom</b>. It caps at ') + (G.board.maxCapital || 8) + __LS(', so do not hoard it.'), 'assets/faces/jenkins.jpg');
    }
    if (now === 5 && !s.nudgedAM && window.Inbox) {
      s.nudgedAM = true;
      const am = window.Staff && Staff.getStaff && Staff.getStaff(__LS('asset'));
      const lowest = (G.portfolio || []).filter(p => !p.underConstruction && !(window.Tenants && Tenants.isLocked(p))).sort((a, b) => a.occupancy - b.occupancy)[0];
      Inbox.message(__LS('Jenkins'), __LS('Chief of Staff'), __LS('Year 2: fill the empty space'),
        (am ? __LS('Good: ') + am.name + __LS(' is on the team. ') : __LS('Boss, one suggestion for this year: <b>hire an Asset Manager</b> (Staff screen). They keep buildings full every quarter, unlock renovations, and find tenants faster when one leaves. ')) +
        (lowest ? __LS('Then <b>lease up ') + lowest.name + __LS('</b>: it is only ') + Math.round(lowest.occupancy * 100) + __LS('% let. On Properties, open the building and press Lease up. Every point of occupancy is rent we are not collecting.') : ''),
        'assets/faces/jenkins.jpg');
    }
  }

  /* round 26: a sponsorship offer or an off-market pitch must not hold up a story beat */
  function lowDue() {
    const d = S().due; if (d !== 'pr_offer' && d !== 'deal_pitch') return false;
    if (d === 'pr_offer' && GameState.pr) GameState.pr.offer = null;
    if (d === 'deal_pitch' && GameState.deals) GameState.deals.pitch = null;
    return true;
  }
  function processQuarter() {
    const out = [];
    if (!window.GameState || !GameState.meta || GameState.meta.gameOver) return out;
    GameState.pnl.loanInterest = 0;
    try { if (window.Sales) Sales.processQuarter(); } catch (e) { if (window.console) console.warn(__LS('sales'), e); }   // round 46: buyers first, so other cards cannot crowd them out
    try { harlowQuarter(out); } catch (e) { if (window.console) console.warn(__LS('story'), e); }
    try { esgQuarter(); brennanQuarter(out); texPayQuarter(out); nudges(); } catch (e) { if (window.console) console.warn(__LS('story'), e); }
    try { if (window.War) War.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('war'), e); }
    try { if (window.Tower) Tower.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('tower'), e); }
    try { if (window.Gary) Gary.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('gary'), e); }
    try { if (window.Port) Port.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('port'), e); }
    try { if (window.Levi) Levi.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('levi'), e); }
    try { if (window.Mayor) Mayor.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('mayor'), e); }   // round 33
    try { if (window.IndexFund) IndexFund.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('index'), e); }
    try { if (window.Deals) Deals.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('deals'), e); }   // round 22
    try { if (window.PR) PR.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('pr'), e); }
    try { if (window.Crisis) Crisis.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('crisis'), e); }   // round 38
    try { if (window.CfoAid) CfoAid.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('cfoaid'), e); }   // round 45
    try { if (window.Lessons) Lessons.processQuarter(out); } catch (e) { if (window.console) console.warn(__LS('lessons'), e); }   // round 43
    try { if (window.Pay) Pay.quarter(); } catch (e) { if (window.console) console.warn(__LS('pay'), e); }
    return out;
  }
  function dueCard() { return S().due; }
  function otherAssets() { const L = S().harlow && S().harlow.loan; return (L ? fmt(L.amt - (L.prov || 0)) : 0) + otherStake() + (window.CfoAid ? CfoAid.owed() : 0); }   // round 35: and the Harlow stake; round 45: deferred rent

  /* "On the clock" lines (inbox). */
  function clockRows() {
    const h = S().harlow, rows = []; if (!h || !h.loan) return rows;
    const L = h.loan, left = L.due - tq(), q = n => n <= 0 ? __LS('this quarter') : n === 1 ? __LS('1 qtr') : n + __LS(' qtrs');
    if (!L.ext) { const o = maturityOdds(cover()); rows.push({ tone: L.streak ? __LS('bad') : __LS('warn'), k: __LS('Harlow loan ') + money(L.amt) + __LS(' due. Most likely: ') + likely(o, { repay: __LS('he repays'), extend: __LS('he asks for more time'), cant: __LS('he cannot pay') }), v: q(left) }); }
    else { const o = finalOdds(cover(), L.from); rows.push({ tone: __LS('bad'), k: __LS('Harlow\u2019s last chance. Most likely: ') + likely(o, { repay: __LS('he repays'), partial: __LS('he repays most of it'), bust: __LS('he goes bust') }), v: q(left) }); }
    if (L.accrued) rows.push({ tone: __LS('bad'), k: __LS('Harlow unpaid interest'), v: money(L.accrued) });
    return rows;
  }

  /* For tests and tuning: jump the Harlow story to a stage. */
  function debugBust(why) { const out = []; bust(out, why || __LS('ran out of cash'), true); return out; }   // round 35: tools/browser_round35b.js
  function debug(stage, extra) { const h = H(); Object.assign(h, { stage }, extra || {}); if (extra && extra.due) S().due = extra.due; return h; }

  return { debugBust, lowDue, init, ensure, processQuarter, dueCard, otherAssets, protects, clockRows, S, H, maturityOdds, finalOdds, failOdds, debug,
           esgScore, esgPremium, esgNewThisYear, esgRefusedRecently, esgCancelledRecently, esgItems, esgCancel, onDirectorJoin, ESG_LINE,
           CEO, ceoWorth, texChecks, awardOdds, payAward, flagOdds, AWARD_CASH, AWARD_SHARES, macroLine, agenda };
})();
