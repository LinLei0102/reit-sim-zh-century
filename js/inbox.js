/* ============================================================================
   inbox.js — the one place news reaches the player (design doc B.12d).

   Lives in the column to the right of the map. Four kinds of item:
     decision  pinned on top until answered; Advance is blocked meanwhile
     summary   the quarter's bottom line (retained cash), with your own
               actions listed small underneath
     event     things that happened TO you: red bad, green good, blue neutral
     message   people talking to you (Jenkins for now; directors, staff and
               rivals later), no portraits

   Items are grouped by turn. A turn is the quarter you are playing now: the
   results of the quarter you just finished arrive at the start of the next.
   The current turn is open; older turns collapse to one line.

   State lives in GameState.inbox, so newGame() (which rebuilds GameState)
   starts a clean inbox automatically.
   ========================================================================== */

window.Inbox = (() => {

  const MAX_TURNS_SHOWN = 8;
  let pendingEvt = null;          // the decision object (holds functions, so not in GameState)
  const heldEvts = {};            // decisions on hold, by inbox item id (rebuilt from their card after a load)
  const nowQ = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;

  function S() {
    if (!GameState.inbox) GameState.inbox = { items: [], seq: 0, open: {}, lastReportTq: 0, pendingId: null };
    return GameState.inbox;
  }
  const turn = () => (GameState.meta.totalQuarters || 0) + 1;       // quarter being played now
  const turnLabel = t => __LS('Year ') + (Math.floor((t - 1) / 4) + 1) + ' · Q' + ((t - 1) % 4 + 1);
  const qLabel = t => 'Q' + ((t - 1) % 4 + 1) + ' Y' + (Math.floor((t - 1) / 4) + 1);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': __LS('&amp;'), '<': __LS('&lt;'), '>': __LS('&gt;'), '"': __LS('&quot;') })[c]);
  const money = v => (v < 0 ? '−' : '') + '$' + Math.abs(v).toFixed(1) + 'M';

  function add(item) {
    const s = S();
    item.id = ++s.seq;
    if (item.turn == null) item.turn = turn();
    if (item.read == null) item.read = item.kind !== 'message';
    s.items.push(item);
    render();
    return item.id;
  }

  /* -- people ------------------------------------------------------------- */
  const JENKINS = 'assets/faces/jenkins.jpg';
  function message(from, role, title, body, face, task) {
    return add({ kind: __LS('message'), from, role, title, body, read: false,
                 face: face || (from === 'Jenkins' ? JENKINS : ''), task: task || null });
  }

  /* -- tutorial checklist (round 2) ----------------------------------------
     Each of Jenkins's Year 1 steps checks the real game state. When a step is
     first done he says so, with the number that changed. */
  const debtNow = G => (G.debtTranches || []).reduce((a, t) => a + t.amount, 0);
  const TASKS = {
    // loans are counted directly: balance.totalDebt only refreshes when a quarter closes
    borrow: { done: G => debtNow(G) > ((G._tutBase || {}).debt || 0) + 0.5,
              note: G => __LS('You borrowed. Debt is now ') + money(debtNow(G)) + __LS('; the interest shows up in next quarter\u2019s results.') },
    equity: { done: G => (G.company.equityIssuanceCount || 0) > 0,
              note: G => __LS('Shares sold. ') + G.company.sharesOutstanding.toFixed(1) + __LS('M shares now share the profit. Petrova noticed.') },
    buy:    { done: G => (G.portfolio || []).some(p => ((G._tutBase || {}).props || []).indexOf(p.id) === -1),
              note: G => __LS('You own ') + G.portfolio.length + __LS(' buildings now. Watch its rent in next quarter\u2019s results.') },
    cfo:    { done: G => !!(window.Staff && Staff.hasRole && Staff.hasRole(__LS('cfo'))),
              note: G => __LS('Your CFO starts work. Unsecured loans are now open to you.') },
    // round 24: looking after the buildings
    asset:  { done: G => !!(window.Staff && Staff.hasRole && Staff.hasRole(__LS('asset'))),
              note: G => __LS('Your Asset Manager starts work: a little more of every building let each quarter, and lease up and renovation are open.') },
    leaseup: { done: G => (G.portfolio || []).some(p => p.leaseUpYear),
              note: G => __LS('Leased up. Occupancy is ') + Math.round((G.ratios.occupancyPortfolio || 0) * 100) + __LS('% across the portfolio; the extra rent shows next quarter.') },
    renovate: { done: G => (G.portfolio || []).some(p => p.renovated || p.renovating || p.reno),
              note: G => __LS('Renovation under way. Two quarters of works with the tenants in, then rents rise and the building is New again.') },
  };
  /* round 24: after the CFO, Jenkins moves on to the buildings, one step at a time */
  const NEXT = {
    cfo: { task: __LS('asset'), title: __LS('Step 5: Hire an Asset Manager'),
      body: __LS('Why: an empty floor is the gap shrinking. Buildings age, rents drift down about 1% a year, tenants leave. An <strong>Asset Manager</strong> keeps them full (a little more let every quarter) and unlocks <strong>lease up</strong> and <strong>renovation</strong>.<br><br>Open <strong>Staff</strong> and hire one.') },
    asset: { task: __LS('leaseup'), title: __LS('Step 6: Lease up a building'),
      body: __LS('Why: rent we don\u2019t collect is money we still pay interest on. On <strong>Properties</strong>, click a building below 90% let to open it, and press <strong>Lease up</strong>. It costs 12% of that building\u2019s yearly rent (brokers, free months) and fills 3 to 8 points at once.<br><br><strong>Best between 65% and 85% let</strong>: there it pays for itself in about two years. Once a year per building.<br><br>Renovate with care: it pays best on half-empty or tired buildings. A full building with happy tenants rarely needs it, and warehouse tenants care about the roof, not the lobby.') },
    leaseup: { task: __LS('renovate'), title: __LS('Step 7: Renovate one'),
      body: __LS('Why: tired buildings lose tenants and rent. Every building shows its <strong>condition</strong> on Properties (New, Good, <strong>Worn</strong>, Tired). Click a <strong>Worn</strong> one to open it and press <strong>Renovate</strong>.<br><br>It costs 10% of its value. The tenants stay; two quarters of works at 10% less rent, then <strong>rents +10%</strong> over a year and it\u2019s New again. Worth it when that beats what money costs us.') },
  };
  function taskDone(id) { const t = TASKS[id]; return !!(t && window.GameState && t.done(GameState)); }
  function checkTasks() {
    const G = GameState; if (!G || !G._tutBase) return;
    G._tutDone = G._tutDone || {};
    Object.keys(TASKS).forEach(id => {
      if (G._tutDone[id] || !taskDone(id)) return;
      G._tutDone[id] = true;
      const asked = S().items.some(i => i.task === id);
      if (asked) add({ kind: __LS('message'), from: __LS('Jenkins'), role: __LS('Chief of Staff'), face: JENKINS,
                       title: __LS('\u2713 Done: ') + ({ borrow: __LS('you borrowed'), equity: __LS('you sold shares'), buy: __LS('you bought a building'), cfo: __LS('you hired a CFO'), asset: __LS('you hired an Asset Manager'), leaseup: __LS('you leased up a building'), renovate: __LS('you renovated') })[id],
                       body: TASKS[id].note(G), read: false });
      // round 42: everything asked this quarter is done: say how to move on
      const open = S().items.filter(i => i.task && !G._tutDone[i.task]).length;
      const qk = G.meta.year + '-' + G.meta.quarter;
      if (asked && !open && !NEXT[id] && G.meta.year === 1 && G._advHint !== qk) { G._advHint = qk;
        add({ kind: __LS('message'), from: __LS('Jenkins'), role: __LS('Chief of Staff'), face: JENKINS, title: __LS('That\u2019s everything for this quarter'), body: __LS('Nicely done, boss. Press <strong>Advance quarter</strong> (top right) when you\u2019re ready. The results come in, and so does my next note.'), read: false }); }
      const nx = NEXT[id];
      if (asked && nx && G._tutorialEnabled !== false && !S().items.some(i => i.task === nx.task)) {
        add({ kind: __LS('message'), from: __LS('Jenkins'), role: __LS('Chief of Staff'), face: JENKINS, title: nx.title, body: nx.body, task: nx.task, read: false });
        if (nx.task === 'asset' && window.Story) Story.S().nudgedAM = true;      // his Year 2 note would say the same
      }
    });
  }
  /* round 43: a closed letter shows its first sentence only */
  const gist = b => { const t = String(b || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    const m = t.match(/^.{20,}?[.!?](?=\s|$)/); const g = m ? m[0] : t; return g.length > 120 ? g.slice(0, 117) + '\u2026' : g; };
  const av = it => it.face ? __LS('<img class="ib-av" src="') + esc(it.face) + __LS('" alt="" onerror="this.style.visibility=\'hidden\'">') : '';

  /* -- a finished quarter --------------------------------------------------
     Called from ui.js renderEarningsReport. Guarded so re-renders of the same
     report never duplicate it. */
  /* The key numbers under a macro headline, as they stand now (round 17). */
  function factors(src) {
    const G = GameState, m = G.market || {}, out = [], pct = n => (+n).toFixed(2) + '%';
    const CY = { expanding: __LS('growing'), stable: __LS('steady'), contracting: __LS('slowing'), recession: __LS('in recession') };
    out.push(__LS('Base rate: <b>') + pct(m.baseInterestRate || 0) + '</b>');
    try { out.push(__LS('New 7 year bonds for us: <b>') + pct(Financials.getCurrentBorrowingRateForTerm(7)) + __LS('</b> (rating ') + (G.credit.rating || '\u2014') + ')'); } catch (e) {}
    if (window.Revolver && G.revolver) out.push(__LS('Our credit line: <b>') + pct(Revolver.rate()) + '</b>');
    if (src !== 'fed') {
      out.push(__LS('The economy: <b>') + (CY[m.cycle] || m.cycle || __LS('steady')) + '</b>');
      const sp = window.Arc && Arc.spreadAdd ? Arc.spreadAdd() : 0;
      if (sp > 0.05) out.push(__LS('Lenders charge <b>+') + sp.toFixed(2) + __LS('%</b> on top while the panic lasts'));
      const ph = window.Arc && Arc.phase ? Arc.phase() : null;
      if (ph === 'crisis' || ph === 'aftershock') out.push(__LS('Weak tenants fail more often, buildings sell for less, and rivals under pressure must sell.'));
      else if (ph === 'recovery') out.push(__LS('Prices are low and recovering: the best time to buy.'));
    } else out.push(__LS('Rates and building values move in opposite directions: when rates rise, values fall.'));
    return out;
  }

  function ingestReport(report, events, actions) {
    const s = S(), done = GameState.meta.totalQuarters || 0;
    if (!report || done < 1 || s.lastReportTq === done) return;
    s.lastReportTq = done;
    // a new quarter: anything from earlier turns has been seen (Alexander: the count felt stuck)
    s.items.forEach(i => { if (i.kind === 'message' && i.turn < turn()) i.read = true; });
    const pnl = GameState.pnl || {};
    const rc = report.retainedCash !== undefined ? report.retainedCash : (pnl.retainedCash || 0);
    add({
      // year only when it differs from the turn's heading (Q4 results arrive in Q1)
      kind: __LS('summary'), title: (done % 4 === 0 ? qLabel(done) : 'Q' + ((done - 1) % 4 + 1)) + __LS(' results'), rc,
      detail: __LS('Rent ') + money(report.netRentalIncome !== undefined ? report.netRentalIncome : (pnl.noi || 0)) +
              __LS(' · interest ') + money(-(pnl.interestExpense || 0)) +
              (pnl.cashInterest ? __LS(' · interest on cash ') + money(pnl.cashInterest) : '') +   // round 38
              (pnl.loanInterest ? __LS(' · loan interest received ') + money(pnl.loanInterest) : '') +   // round 35: the Harlow loan's interest was invisible here
              __LS(' · dividends ') + money(-(pnl.dividendsPaid || 0)) +
              (pnl.unusualItems ? __LS(' · one-offs ') + money(pnl.unusualItems) : ''),
      actions: actions || [],
      why: explain(events || []),
      ytd: window.Directors ? Directors.ytd() : null,
      rank: window.Rivals && GameState.rivals ? (Rivals.league((GameState.meta.quarter - 1) || 4).find(r => r.key === 'you') || {}).rank : null,
      price: explainPrice(),
      card: resultsCard(events || [])   // round 43: four numbers, the big events, one line from Jenkins
    });
    (events || []).forEach(e => add(e.macro ? { kind: __LS('macro'), src: e.src, tone: e.tone, title: e.headline, body: e.impact || '', more: e.more || '', factors: factors(e.src) }
                                            : { kind: __LS('event'), tone: e.tone, title: e.headline, body: e.impact || '', more: e.more || '' }));
    snapshot();
  }

  /* -- round 43: the quarterly results as a card --------------------------------
     Four numbers with their change since last quarter (green good, red bad), the
     big events only, and one Jenkins line on the worst number. The full detail
     stays one click away. */
  function resultsCard(events) {
    const G = GameState, s = S(), r = G.ratios || {}, h = G.history || [], last = h[h.length - 1] || {};
    const aps = last.coreAffoPerShare != null ? last.coreAffoPerShare : (last.affoPerShare || 0), dps = G.company.dividendPerShare || 0;
    const now = { aps, cover: dps > 0 ? aps / dps : null, debt: r.debtToAssets || 0, occ: r.occupancyPortfolio || 0 };
    const was = s.lastTiles || null; s.lastTiles = now;
    const d = k => was && was[k] != null && now[k] != null ? now[k] - was[k] : null;
    const tiles = [
      { k: __LS('Cash profit / share'), v: '$' + aps.toFixed(2), d: d(__LS('aps')), fmt: x => (x >= 0 ? '+' : '\u2212') + '$' + Math.abs(x).toFixed(2), good: x => x >= 0, ok: aps > 0 },
      { k: __LS('Dividend cover'), v: now.cover == null ? __LS('no dividend') : now.cover.toFixed(2) + 'x', d: d(__LS('cover')), fmt: x => (x >= 0 ? '+' : '\u2212') + Math.abs(x).toFixed(2), good: x => x >= 0, ok: now.cover == null || now.cover >= 1 },
      { k: __LS('Debt / assets'), v: Math.round(now.debt * 100) + '%', d: d(__LS('debt')), fmt: x => (x >= 0 ? '+' : '\u2212') + Math.abs(x * 100).toFixed(0) + __LS(' pts'), good: x => x <= 0, ok: now.debt <= 0.55 },
      { k: __LS('Occupancy'), v: Math.round(now.occ * 100) + '%', d: d(__LS('occ')), fmt: x => (x >= 0 ? '+' : '\u2212') + Math.abs(x * 100).toFixed(0) + __LS(' pts'), good: x => x >= 0, ok: now.occ >= 0.85 },
    ].map(t => ({ k: t.k, v: t.v, ok: t.ok, ch: t.d == null || Math.abs(t.d) < 0.005 ? '' : t.fmt(t.d), up: t.d == null ? null : t.good(t.d) }));
    // the big events: tenants lost, buildings emptied, the crisis
    const big = (events || []).filter(e => e.tone === 'bad' && /bankrupt|vacat|did not renew|default|walked out|crisis|aftershock/i.test(plain(e.headline)))   // the bad news that needs you; good news sits in the feed below
      .slice(0, 3).map(e => ({ bad: e.tone === 'bad', t: short(plain(e.headline)) }));
    const snap = G._contribSnap || {};
    (G.portfolio || []).forEach(p => { const w = snap[p.id]; if (w && !w.uc && w.occ - p.occupancy >= 0.10 && big.length < 3) big.push({ bad: true, t: p.name + __LS(': occupancy ') + Math.round(w.occ * 100) + '% \u2192 ' + Math.round(p.occupancy * 100) + '%' }); });
    // one line from Jenkins, on the worst number
    const worst = (G.portfolio || []).filter(p => !p.underConstruction).sort((a, b) => a.occupancy - b.occupancy)[0];
    const jl = now.cover != null && now.cover < 1 ? __LS('Dividend not covered: we paid more than we earned. Trim it, or fill ') + (worst ? worst.name + ' (' + Math.round(worst.occupancy * 100) + __LS('% let)') : __LS('the empty space')) + '.'
      : now.debt > 0.55 ? __LS('Debt is close to the 60% limit. Keep a buffer: no more borrowing until values or profit grow.')
      : now.occ < 0.85 && worst ? __LS('Too much empty space. ') + worst.name + __LS(' is ') + Math.round(worst.occupancy * 100) + __LS('% let: a lease-up pays for itself there.')
      : aps <= 0 ? __LS('No cash profit this quarter. Check what ate it in the details.')
      : __LS('All green. Look for a building that earns more than our money costs.');
    return { tiles, big, jl };
  }

  /* -- "because" lines (round 2) ----------------------------------------------
     Why did retained cash change against last quarter, and why did the share
     price move? Every line names a cause the player can see and act on. */
  const OPEX = 0.28, GROSS = 0.30;          // financials.js OPEX_RATIO, GROSS_UP (round 34)
  // a building's rent after costs this quarter, exactly as the P&L counts it
  const contrib = p => p.underConstruction ? 0 : (p.annualNOI / 4) * (p.occupancy - OPEX) / (1 - GROSS);
  const plain = t => String(t || '').replace(/<[^>]+>/g, '').replace(/^[^A-Za-z0-9$]+/, '').trim();
  const short = t => t.length > 74 ? t.slice(0, 71) + '\u2026' : t;

  function snapshot() {
    const snap = {};
    (GameState.portfolio || []).forEach(p => { snap[p.id] = { c: contrib(p), occ: p.occupancy, n: p.name, uc: !!p.underConstruction }; });
    GameState._contribSnap = snap;
    GameState._priceWhyPrev = GameState._priceWhy ? JSON.parse(JSON.stringify(GameState._priceWhy)) : null;
    GameState._staffCountPrev = (GameState.staff || []).length;
  }

  function rentWhy(events) {
    const snap = GameState._contribSnap;
    if (!snap) return [];
    const out = [], seen = {};
    (GameState.portfolio || []).forEach(p => {
      seen[p.id] = 1;
      const was = snap[p.id], now = contrib(p);
      if (!was) { out.push({ d: now, t: __LS('bought ') + p.name }); return; }
      const d = now - was.c;
      if (Math.abs(d) < 0.02) return;
      let t;
      if (p.underConstruction && !was.uc) t = p.name + __LS(' closed for works');
      else if (!p.underConstruction && was.uc) t = p.name + __LS(' reopened');
      else {
        // the event that moved this building's rent (warnings about future expiries don't count)
        const ev = events.find(e => { const h = plain(e.headline);
          return h.indexOf(p.name) > -1 && !/expires in|up for re|renewed|out of cash/i.test(h) && (d < 0 ? e.tone === 'bad' : e.tone !== 'bad'); });
        const occ = Math.round(was.occ * 100) !== Math.round(p.occupancy * 100)
          ? __LS('occupancy ') + Math.round(was.occ * 100) + '% \u2192 ' + Math.round(p.occupancy * 100) + '%' : '';
        t = ev ? short(plain(ev.headline)) : p.name + ': ' + (occ || __LS('rent changed'));
      }
      out.push({ d, t });
    });
    Object.keys(snap).forEach(id => { if (!seen[id]) out.push({ d: -snap[id].c, t: __LS('sold ') + snap[id].n }); });
    return out.sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  }

  function explain(events) {
    const H = GameState.history || [];
    if (H.length < 2) return [];
    const cur = H[H.length - 1], prev = H[H.length - 2];
    const parts = [];
    const add_ = (label, d, why) => { if (Math.abs(d) >= 0.05) parts.push({ label, d: Math.round(d * 100) / 100, why: why || '' }); };

    const dRent = cur.noi - prev.noi, rw = rentWhy(events), top = rw.slice(0, 2);
    const rest = dRent - top.reduce((t, x) => t + x.d, 0);
    const reasons = top.map(x => x.t);
    if (Math.abs(rest) >= 0.05 && Math.abs(rest) > Math.abs(dRent) * 0.3)
      reasons.push((rest > 0 ? '+' : '\u2212') + money(Math.abs(rest)).replace('\u2212', '') + __LS(' across the rest') +
        (GameState.meta.quarter === 1 && rest > 0 ? __LS(' (yearly rent increases)') : __LS(' of the portfolio')));
    add_(__LS('Rent'), dRent, reasons.join('; '));

    const dDebt = (cur.totalDebt || 0) - (prev.totalDebt || 0);
    add_(__LS('Interest'), -((cur.interestExpense || 0) - (prev.interestExpense || 0)),
      dDebt > 0.5 ? __LS('you borrowed ') + money(dDebt) : dDebt < -0.5 ? __LS('you repaid ') + money(-dDebt) : __LS('a loan refinanced at a new rate'));

    const st = (GameState.staff || []).length, stPrev = GameState._staffCountPrev;
    add_(__LS('Head office'), -((cur.gAndA || 0) - (prev.gAndA || 0)),
      stPrev != null && st > stPrev ? __UN(st - stPrev > 1 ? 'new hires' : 'new hire', '新聘员工') : stPrev != null && st < stPrev ? __LS('someone left') : __LS('overhead grows with the portfolio'));

    const dps = cur.dividendPerShare, dpsPrev = prev.dividendPerShare;
    add_(__LS('Dividends'), -((cur.dividendsPaid || 0) - (prev.dividendsPaid || 0)),
      dps > dpsPrev ? __LS('you raised the dividend to $') + dps.toFixed(2) : dps < dpsPrev ? __LS('you cut the dividend to $') + dps.toFixed(2)
        : GameState._scripQ > 0 ? __LS('paid mostly in shares') : __LS('more shares in issue'));

    const big = events.filter(e => e.tone === 'bad').map(e => plain(e.headline))[0];
    add_(__LS('One-offs'), (cur.unusualItems || 0) - (prev.unusualItems || 0),
      (cur.unusualItems || 0) < (prev.unusualItems || 0) ? (big ? short(big) : __LS('a one-off cost')) : __LS('last quarter\u2019s one-off did not repeat'));

    return parts.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3);
  }

  // a worry that went away, said the way a person would
  function relief(x) {
    const R = [[/^a recession/, __LS('the recession is over')], [/^a slowing economy/, __LS('the economy picked up')],
               [/^(heavy|rising) debt/, __LS('debt came down')], [/^thin dividend cover|^dividend cover only/, __LS('dividend cover improved')],
               [/^the dividend is bigger/, __LS('cash profit covers the dividend again')], [/^you are losing cash/, __LS('back to positive cash flow')],
               [/^a junk credit rating/, __LS('credit rating upgraded')]];
    const m = R.find(r => r[0].test(x));
    return m ? m[1] : __LS('less worry about ') + x.replace(/^(a |an |the )/, '');
  }

  function explainPrice() {
    const H = GameState.history || [], w = GameState._priceWhy, pw = GameState._priceWhyPrev;
    if (H.length < 2 || !w) return null;
    const from = H[H.length - 2].sharePrice, to = H[H.length - 1].sharePrice;
    const pct = from ? (to / from - 1) * 100 : 0;
    if (Math.abs(pct) < 1) return null;
    const bits = [];
    if (pw) {
      if (w.dividend > pw.dividend + 0.001) bits.push(__LS('a higher dividend'));
      if (w.dividend < pw.dividend - 0.001) bits.push(__LS('a lower dividend'));
      if (w.rate > pw.rate + 0.01) bits.push(__LS('interest rates up'));
      if (w.rate < pw.rate - 0.01) bits.push(__LS('interest rates down'));
      w.bad.filter(x => pw.bad.indexOf(x) === -1).slice(0, 2).forEach(x => bits.push(x));
      pw.bad.filter(x => w.bad.indexOf(x) === -1).slice(0, 1).forEach(x => bits.push(relief(x)));
    }
    if (!bits.length) {
      // nothing new: the price is still moving toward last quarter's verdict
      if ((w.fair - from) * pct > 0)
        return { from, to, pct: Math.round(pct), text: __LS('Still catching up with its fair value of about $') + w.fair.toFixed(2) + '.' };
      (pct < 0 ? w.bad : w.good).slice(0, 2).forEach(x => bits.push(x));
    }
    const text = __LS('Investors now want a ') + w.yieldWanted.toFixed(1) + __LS('% dividend yield') +
      (bits.length ? ': ' + bits.join(', ') : '') + __LS('. Fair value about $') + w.fair.toFixed(2) +
      (Math.abs(w.fair - to) / to > 0.04 ? __LS('; the price drifts there over a few quarters.') : '.');
    return { from, to, pct: Math.round(pct), text };
  }

  /* -- decisions ------------------------------------------------------------ */
  function addDecision(evt) {
    pendingEvt = evt;
    const id = add({ kind: __LS('decision'), title: String(evt.headline || evt.title || __LS('A decision')).replace(/^[^A-Za-z0-9$]+/, ''), body: firstLine(evt.body), status: __LS('open'),
                     from: evt.from || '', face: evt.face || '' });
    S().pendingId = id;
    render();
  }
  function firstLine(t) {
    const s = String(t || '').replace(/<[^>]+>/g, '').split(/\n/)[0];
    return s.length > 140 ? s.slice(0, 137) + '…' : s;
  }
  const pending = () => (S().pendingId ? pendingEvt : null);
  /* after loading a save (save.js): the decision was rebuilt from its card */
  function rebind(evt) {
    pendingEvt = evt;
    const it = S().items.find(i => i.id === S().pendingId);
    if (it) { it.title = evt.headline; it.body = firstLine(evt.body); it.from = evt.from || ''; it.face = evt.face || ''; }
    render();
  }
  function expirePending(msg) {
    const s = S(), it = s.items.find(i => i.id === s.pendingId);
    if (it) { it.status = __LS('done'); it.choice = __LS('No answer'); it.result = msg; }
    s.pendingId = null; pendingEvt = null;
    render();
  }
  /* -- on hold (2.0 round 7): "find the money first" ------------------------
     A decision you cannot afford yet can wait a few quarters. It stays pinned,
     does not block Advance, and lapses to its default choice if you never
     come back to it. */
  function hold(evt, n, lapseLabel) {
    const s = S(), it = s.items.find(i => i.id === s.pendingId); if (!it) return;
    it.status = __LS('held'); it.until = nowQ() + n; it.card = evt.id; it.lapseLabel = lapseLabel || '';
    heldEvts[it.id] = evt;
    s.pendingId = null; pendingEvt = null;
    render();
  }
  function heldEvt(id) {
    if (heldEvts[id]) return heldEvts[id];
    const it = S().items.find(i => i.id === id); if (!it || !window.World) return null;
    const c = World.DECISIONS.find(x => x.id === it.card);
    let e = null; try { e = c ? c.build() : null; } catch (err) { e = null; }
    if (e) { e.id = c.id; e.headline = e.title; e.isWorld = true; heldEvts[id] = e; }
    return e;
  }
  const heldItems = () => S().items.filter(i => i.kind === 'decision' && i.status === 'held');
  const heldDue = () => heldItems().filter(i => i.until <= nowQ());
  function resolveHeld(id, choiceLabel, resultMsg) {
    const it = S().items.find(i => i.id === id);
    if (it) { it.status = __LS('done'); it.choice = choiceLabel; it.result = resultMsg; it.read = true; }
    delete heldEvts[id];
    render();
  }

  function resolve(choiceLabel, resultMsg) {
    const s = S(), it = s.items.find(i => i.id === s.pendingId);
    if (it) { it.status = __LS('done'); it.choice = choiceLabel; it.result = resultMsg; it.read = true; }
    s.pendingId = null; pendingEvt = null;
    render();
  }

  /* -- render --------------------------------------------------------------- */
  function itemHTML(it) {
    const unread = it.read ? '' : __LS('<span class="ib-dot" title="Unread"></span>');
    if (it.kind === 'decision') {
      if (it.status === 'open')
        return __LS('<div class="ib ib-decision') + (it.face ? __LS(' has-av') : '') + __LS('" data-id="') + it.id + '">' + av(it) +
          __LS('<div class="ib-tag">Needs your decision') + (it.from ? __LS(' <span class="ib-tag-from">\u00b7 from ') + esc(it.from) + __LS('</span>') : '') + __LS('</div>') +
          __LS('<div class="ib-title">') + esc(it.title) + __LS('</div>') +
          (it.body ? __LS('<div class="ib-body">') + esc(it.body) + __LS('</div>') : '') +
          __LS('<button class="ib-btn" data-act="decide">Decide</button></div>');
      if (it.status === 'held') {
        const left = it.until - nowQ();
        return __LS('<div class="ib ib-decision ib-held') + (it.face ? __LS(' has-av') : '') + __LS('" data-id="') + it.id + '">' + av(it) +
          __LS('<div class="ib-tag">On hold: decide ') + (left <= 0 ? __LS('this quarter') : __LS('within ') + left + __LS(' qtr') + (left > 1 ? 's' : '')) + __LS('</div>') +
          __LS('<div class="ib-title">') + esc(it.title) + __LS('</div>') +
          __LS('<div class="ib-body">If you don\u2019t: ') + esc(it.lapseLabel || __LS('the offer lapses')) + __LS('</div>') +
          __LS('<button class="ib-btn" data-act="decide-held" data-id="') + it.id + __LS('">Decide</button></div>');
      }
      return __LS('<div class="ib ib-decided" data-id="') + it.id + '">' +
        __LS('<div class="ib-tag">Decided</div><div class="ib-title">') + esc(it.title) + __LS('</div>') +
        __LS('<div class="ib-body">') + esc(it.choice || '') + (it.result ? ' — ' + esc(it.result) : '') + __LS('</div></div>');
    }
    if (it.kind === 'summary') {
      const good = it.rc >= 0, C = it.card, open = !C || S().open[it.id];
      // round 43: the card first; the old detail behind "Details"
      const card = C ? __LS('<div class="rc-tiles">') + C.tiles.map(t => __LS('<div class="rc-t ') + (t.ok ? __LS('ok') : __LS('bad')) + __LS('"><div class="rc-k">') + esc(t.k) + __LS('</div><div class="rc-v">') + esc(t.v) + __LS('</div>') +
          (t.ch ? __LS('<div class="rc-ch ') + (t.up ? __LS('up') : __LS('down')) + '">' + (t.up ? '\u25b2 ' : '\u25bc ') + esc(t.ch) + __LS('</div>') : __LS('<div class="rc-ch">\u00a0</div>')) + __LS('</div>')).join('') + __LS('</div>') +
          C.big.map(b => __LS('<div class="rc-big ') + (b.bad ? __LS('bad') : __LS('good')) + '">' + (b.bad ? '\u26a0 ' : '\u2605 ') + esc(b.t) + __LS('</div>')).join('') +
          __LS('<div class="rc-jen"><img src="') + JENKINS + __LS('" alt=""><span>') + esc(C.jl) + __LS('</span></div>') +
          __LS('<div class="rc-more" data-sum="') + it.id + '">' + (open ? __LS('Hide details \u25b4') : __LS('Details \u25be')) + __LS('</div>') : '';
      return __LS('<div class="ib ib-summary rc ') + (good ? __LS('up') : __LS('down')) + __LS('" data-id="') + it.id + '">' +
        __LS('<div class="ib-sum-row"><span class="ib-sum-k">') + esc(it.title) + __LS('</span>') +
        __LS('<span class="ib-sum-v">') + (good ? '▲ +' : '▼ ') + money(it.rc) + __LS('<small> retained</small></span></div>') + card +
        (open ? __LS('<div class="rc-detail">') +
        __LS('<div class="ib-sum-d">Retained cash · ') + esc(it.detail) + __LS('</div>') +
        (it.ytd ? __LS('<div class="ib-ytd">Total return ') + (it.ytd.label === 'last year' ? __LS('last year') : __LS('this year so far')) + __LS(': <b class="') + (it.ytd.you >= it.ytd.sector ? __LS('up') : __LS('down')) + '">' +
          (it.ytd.you >= 0 ? '+' : '\u2212') + Math.abs(it.ytd.you * 100).toFixed(1) + '%</b> (' + (it.ytd.bench === 'rivals' ? __LS('rivals average ') : __LS('REIT sector ')) + (it.ytd.sector >= 0 ? '+' : '\u2212') + Math.abs(it.ytd.sector * 100).toFixed(1) + '%)' +
          (it.rank ? ' \u00b7 <b>' + [__LS('1st'), __LS('2nd'), __LS('3rd'), __LS('4th')][it.rank - 1] + __LS(' of 4</b>') : '') + __LS('</div>') : '') +
        (it.why && it.why.length ? __LS('<div class="ib-why"><div class="ib-why-h">vs last quarter, because</div>') + it.why.map(w =>
          __LS('<div class="ib-why-r"><span class="') + (w.d >= 0 ? __LS('up') : __LS('down')) + '">' + (w.d >= 0 ? '+' : '\u2212') + money(Math.abs(w.d)).replace('\u2212', '') +
          __LS('</span> <b>') + esc(w.label) + '</b>' + (w.why ? ': ' + esc(w.why) : '') + __LS('</div>')).join('') + __LS('</div>') : '') +
        (it.price ? __LS('<div class="ib-why"><div class="ib-why-r"><span class="') + (it.price.pct >= 0 ? __LS('up') : __LS('down')) + '">' +
          (it.price.pct >= 0 ? '+' : '\u2212') + Math.abs(it.price.pct) + __LS('%</span> <b>Share price</b> $') + it.price.from.toFixed(2) + ' \u2192 $' + it.price.to.toFixed(2) +
          '. ' + esc(it.price.text) + __LS('</div></div>') : '') +
        (it.actions && it.actions.length
          ? __LS('<div class="ib-acts">') + it.actions.slice(0, 6).map(a => __LS('<div>· ') + a + __LS('</div>')).join('') + __LS('</div>') : '') +
        __LS('</div>') : '') +
        __LS('</div>');
    }
    if (it.kind === 'macro') {        // round 17: the economy as a front page (the Ledger) or a central bank notice
      const fed = it.src === 'fed', more = it.more ? (S().open[it.id] ? __LS('<div class="ib-more">') + esc(it.more) + __LS('</div>') : __LS('<span class="ib-more-k">read more \u25b8</span>')) : '';
      return __LS('<div class="ib ib-macro ib-src-') + (fed ? __LS('fed') : __LS('news')) + __LS(' ib-') + (it.tone || __LS('neutral')) + (it.more ? __LS(' has-more') : '') + __LS('" data-id="') + it.id + '">' +
        __LS('<div class="ib-mast"><img src="assets/icons/') + (fed ? __LS('fed') : __LS('newspaper')) + __LS('.png" alt="" onerror="this.style.display=\'none\'"><span>') + (fed ? __LS('Central Bank \u00b7 rate decision') : __LS('Riverton Ledger \u00b7 the economy')) + __LS('</span></div>') +
        __LS('<div class="ib-head">') + esc(String(it.title).replace(/^[^A-Za-z0-9$]+/, '').replace(/^(CRISIS|AFTERSHOCK) \u2014 /, '$1: ')) + __LS('</div>') +
        (it.factors && it.factors.length ? __LS('<ul class="ib-factors">') + it.factors.map(f => __LS('<li>') + f + __LS('</li>')).join('') + __LS('</ul>') : '') + more + __LS('</div>');
    }
    if (it.kind === 'event') {
      const more = it.more ? (S().open[it.id] ? __LS('<div class="ib-more">') + esc(it.more) + __LS('</div>') : __LS('<span class="ib-more-k">read more \u25b8</span>')) : '';
      return __LS('<div class="ib ib-event ib-') + (it.tone || __LS('neutral')) + (it.more ? __LS(' has-more') : '') + __LS('" data-id="') + it.id + '">' +
        __LS('<div class="ib-title">') + it.title + __LS('</div>') +
        (it.body ? __LS('<div class="ib-body">') + it.body + __LS('</div>') : '') + more + __LS('</div>');
    }
    // message
    const open = S().open[it.id];
    return __LS('<div class="ib ib-msg') + (open ? __LS(' open') : '') + (it.read ? '' : __LS(' unread')) + (it.face ? __LS(' has-av') : '') + __LS('" data-id="') + it.id + '">' + av(it) +
      __LS('<div class="ib-from">') + unread + esc(it.from) + (it.role ? __LS(' <span>· ') + esc(it.role) + __LS('</span>') : '') + __LS('</div>') +
      __LS('<div class="ib-title">') + esc(it.title) +
        (it.task ? (taskDone(it.task) ? __LS(' <span class="ib-chip ok">\u2713 Done</span>') : __LS(' <span class="ib-chip todo">To do</span>')) : '') + __LS('</div>') +
      (open ? __LS('<div class="ib-body">') + it.body + __LS('</div>') : __LS('<div class="ib-gist">') + esc(gist(it.body)) + __LS(' <span class="ib-more-k">more \u25be</span></div>')) + __LS('</div>');   /* round 43: the gist first */
  }

  /* -- on the clock --------------------------------------------------------
     Things with a timer or a threshold, computed live from GameState so they
     can never go stale. Only things the player can still act on or should
     plan around; no nagging about settled matters. */
  function pendingRows() {
    const G = GameState, rows = [], q = G.meta.quarter;
    const now = (G.meta.year - 1) * 4 + q;
    const qs = n => n <= 0 ? __LS('this quarter') : n === 1 ? __LS('1 qtr') : n + __LS(' qtrs');
    // loans falling due within a year
    (G.debtTranches || []).forEach(t => {
      const left = ((t.maturityYear - 1) * 4 + t.maturityQuarter) - now;
      if (left < 0 || left > 4) return;
      // round 18: say how it will be paid when it falls due
      const spend = window.Revolver && G.revolver ? Revolver.spendable() : G.balance.cash;
      rows.push({ tone: t.amount > spend ? __LS('bad') : t.amount > G.balance.cash ? __LS('warn') : '',
        k: __LS('Bond ') + money(t.amount) + __LS(' due') + (t.amount > spend ? __LS(': NOT enough even with the credit line. Unpaid, it is a default: refinance with a new bond, sell or raise shares') : t.amount > G.balance.cash ? __LS(': part will come from the credit line') : __LS(': repaid from cash')), v: qs(left) });
    });
    // Jenkins's Year 1 checklist
    const asked = S().items.filter(i => i.task);
    if (G.meta.year === 1 && asked.length) {
      const d = asked.filter(i => taskDone(i.task)).length;
      if (d < asked.length) rows.push({ tone: '', k: __LS('Jenkins\u2019s first steps'), v: d + __LS(' of ') + asked.length + __LS(' done') });
    }
    // decisions on hold, and the story's clocks (story.js)
    heldItems().forEach(i => rows.push({ tone: __LS('warn'), k: __LS('On hold: ') + i.title, v: qs(i.until - now) }));
    if (window.Story && Story.clockRows) Story.clockRows().forEach(r => rows.push(r));
    if (window.IndexFund) IndexFund.clockRows().forEach(r => rows.push(r));
    if (window.CfoAid) CfoAid.clockRows().forEach(r => rows.push(r));   // round 45
    // the credit line (revolver.js)
    if (window.Revolver && G.revolver) Revolver.clockRows().forEach(r => rows.push(r));
    // two strikes (round 4)
    if (G.board && G.board.probation) rows.push({ tone: __LS('bad'), k: __LS('On probation: lose the next board vote and you are out'), v: __LS('in ') + qs(5 - q) });
    // annual board vote (from the end of Year 2)
    if (G.meta.year >= 2) rows.push({ tone: q === 4 ? __LS('warn') : '', k: __LS('Annual board vote'), v: q === 4 ? __LS('after this quarter') : __LS('in ') + qs(5 - q) });
    // building works
    (G.portfolio || []).filter(p => p.underConstruction).forEach(p => rows.push({ tone: '',
      k: p.name + ': ' + (p.constructionType === 'redevelopment' ? __LS('redevelopment') : p.constructionType || __LS('works')) + __LS(', no rent'), v: qs(p.constructionQuartersLeft) + __LS(' left') }));
    // big leases ending soon
    (G.portfolio || []).forEach(p => (p.lease && p.lease.positions || []).forEach(pos => {
      const t = G.tenants && G.tenants[pos.t];
      if (!pos.vacant && t && pos.share >= 0.2 && pos.q <= 2) rows.push({ tone: __LS('warn'), k: t.name + __LS(' lease at ') + p.name + __LS(' ends'), v: qs(pos.q) });
    }));
    // deck-2 timers
    if (G._scripQ > 0) rows.push({ tone: '', k: __LS('Dividend paid 90% in shares'), v: qs(G._scripQ) + __LS(' left') });
    if (G._deferRepay) rows.push({ tone: __LS('good'), k: __LS('Deferred rent coming back, ') + money(G._deferRepay.per) + __LS('/qtr'), v: qs(G._deferRepay.left) + __LS(' left') });
    if (G._inIndex) {
      const y = G.company.sharePrice > 0 ? G.company.dividendPerShare * 4 / G.company.sharePrice * 100 : 0;
      rows.push({ tone: y < 5 ? __LS('bad') : '', k: __LS('High-yield index: your yield ') + y.toFixed(1) + '%', v: __LS('floor 4.5%') });
    }
    if (G.credit && G.credit.upgradeLockQ > 0) rows.push({ tone: '', k: __LS('Rating frozen at ') + G.credit.rating, v: qs(G.credit.upgradeLockQ) + __LS(' left') });
    if (G._contam) rows.push({ tone: __LS('bad'), k: __LS('Leaking tank at ') + G._contam.name + __LS(', unreported'), v: __LS('any quarter') });
    return rows;
  }
  function pendingHTML() {
    const rows = pendingRows();
    if (!rows.length) return '';
    return __LS('<div class="ib-pend"><div class="ib-pend-h">On the clock</div>') +
      rows.map(r => __LS('<div class="ib-pr ') + (r.tone ? __LS('pr-') + r.tone : '') + __LS('"><span>') + esc(r.k) + __LS('</span><b>') + esc(r.v) + __LS('</b></div>')).join('') +
      __LS('</div>');
  }

  /* Within a turn: results first (what happened), then people, then any
     decision already answered. */
  const ORDER = { macro: -1, summary: 0, event: 1, message: 2, decision: 3 };

  function render() {
    const list = document.getElementById('inbox-list');
    if (!list || !window.GameState) return;
    checkTasks();
    const s = S(), now = turn();

    // open decision pinned on top, outside the turn groups
    const pin = s.items.find(i => i.id === s.pendingId);
    const held = heldItems();
    let html = (pin ? itemHTML(pin) : '') + held.map(itemHTML).join('') + pendingHTML();

    const turns = [...new Set(s.items.filter(i => i !== pin && held.indexOf(i) === -1).map(i => i.turn))].sort((a, b) => b - a);
    if (!turns.length && !pin)
      html += __LS('<div class="ib-empty">Nothing yet. Make your moves, then press <strong>Advance quarter</strong>.</div>');

    // round 9: only the latest turn. Older quarters were a pile of collapsed rows nobody opened.
    turns.slice(0, 1).forEach((t, idx) => {
      const its = s.items.filter(i => i.turn === t && i !== pin && held.indexOf(i) === -1)
        .sort((a, b) => (ORDER[a.kind] - ORDER[b.kind]) || (b.id - a.id));   // round 24: newest on top, like an email inbox
      const collapsed = idx > 0 && !s.open['t' + t];
      const sum = its.find(i => i.kind === 'summary');
      html += __LS('<div class="ib-turn') + (collapsed ? __LS(' shut') : '') + __LS('" data-turn="') + t + '">' +
        __LS('<div class="ib-turn-h">') + (t === now ? __LS('This turn · ') : '') + turnLabel(t) +
          (collapsed ? __LS('<span class="ib-turn-n">') + its.length + __LS(' items') +
            (sum ? ' · ' + (sum.rc >= 0 ? '+' : '') + money(sum.rc) : '') + __LS('</span>') : '') +
        __LS('</div>') +
        (collapsed ? '' : its.map(itemHTML).join('')) + __LS('</div>');
    });
    list.innerHTML = html;

    // header count + Map tab badge: unread messages and open decisions only.
    const n = s.items.filter(i => (i.kind === 'message' && !i.read)).length + (pin ? 1 : 0);
    const cnt = document.getElementById('inbox-count');
    if (cnt) {
      cnt.textContent = n ? n + __LS(' new \u00b7 mark read') : '';
      cnt.title = __LS('Mark all messages as read');
      cnt.onclick = () => { S().items.forEach(i => { if (i.kind === 'message') i.read = true; }); render(); };
    }
    const tab = document.querySelector('.tb-tab[data-view="map"]');
    if (tab) {
      let b = tab.querySelector('.tb-badge');
      if (n && !b) { b = document.createElement(__LS('span')); b.className = __LS('tb-badge'); tab.appendChild(b); }
      if (b) { if (n) b.textContent = n; else b.remove(); }
    }
    const hd = document.getElementById('ibd-handle'); if (hd) hd.innerHTML = __LS('Inbox') + (n ? ' <b>' + n + '</b>' : '');   /* round 43: the drawer's handle */

    // Advance button: blocked while a decision waits
    const adv = document.getElementById('btn-advance-quarter');
    if (adv) {
      adv.classList.toggle('tb-wait', !!pin);
      adv.innerHTML = pin ? __LS('Decide first ▸') : __LS('Advance quarter ▸');
    }
    wire(list);
  }

  function wire(list) {
    list.querySelectorAll('.ib-btn[data-act="decide"]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      if (window.UI && UI.openPendingDecision) UI.openPendingDecision();
    });
    list.querySelectorAll('.ib-btn[data-act="decide-held"]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      if (window.UI && UI.openHeldDecision) UI.openHeldDecision(+b.dataset.id);
    });
    list.querySelectorAll('.ib-event.has-more, .ib-macro.has-more').forEach(m => m.onclick = () => { const s = S(), id = +m.dataset.id; s.open[id] = !s.open[id]; render(); });
    list.querySelectorAll('.rc-more').forEach(m => m.onclick = e => { e.stopPropagation(); const s = S(), id = +m.dataset.sum; s.open[id] = !s.open[id]; render(); });   /* round 43 */
    list.querySelectorAll('.ib-msg').forEach(m => m.onclick = () => {
      const s = S(), id = +m.dataset.id, it = s.items.find(i => i.id === id);
      if (it) it.read = true;
      s.open[id] = !s.open[id];
      render();
    });
    list.querySelectorAll('.ib-turn.shut .ib-turn-h, .ib-turn .ib-turn-h').forEach(h => h.onclick = () => {
      const t = h.parentElement.dataset.turn, s = S(), now = turn();
      const top = Math.max(...S().items.map(i => i.turn));
      if (+t === top) return;                     // newest turn is always open
      s.open['t' + t] = !s.open['t' + t];
      render();
    });
  }

  return { add, message, ingestReport, addDecision, pending, resolve, render, pendingRows, rebind, expirePending,
           hold, heldEvt, heldDue, heldItems, resolveHeld };
})();
