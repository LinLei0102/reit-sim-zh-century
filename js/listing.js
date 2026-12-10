/* ============================================================================
   listing.js — STORY 5: THE INDEX (round 14). window.IndexFund

   Joining the National REIT 100, the index the Granite REIT ETF tracks.
   How it works in real life, simplified: nobody applies. Twice a year (end
   of Q2 and Q4) the index provider checks three tests:
     1. size: market cap at least $175M
     2. free float: no outside holder above 10% (Kessler's stake counts)
     3. profit: positive GAAP net income last quarter and over the last four
        (depreciation and write-downs count, so the tower can block it)
   Pass a review: an analyst puts us on the candidates list (price +3%).
   Pass the next one: announced (+5%), in from the next quarter: index funds
   own about 15% of us, the price bracket is 3% higher for good, new shares
   cost 1 point less, and Kessler finds it harder to buy a stake.
   Not before Year 6; the letter waits for a $140M market cap (round 33).
   Fall below 75% of the size test (60% in a crisis or aftershock), post a loss year, or let Kessler reach
   15%: dropped at the next review (−5%, forced selling).

   The price of being in: Henrik Dahl, Granite's head of stewardship, visits
   the first meeting after we join with governance asks (the poison pill, an
   executive chairman, the CEO's friend on the board). Refuse one and Granite
   votes against a director every year (reputation −10). And from then on the
   shareholders vote on your pay every year ("say on pay"): lose the vote and
   the board must cut it, or ignore them and pay for that too.
   ========================================================================== */

window.IndexFund = (() => {

  const rnd = () => Math.random();
  const fmt = n => Math.round(n * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const money = n => '$' + Math.abs(n).toFixed(Math.abs(n) >= 10 ? 0 : 1) + 'M';
  const tq = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;
  const FACE = k => 'assets/faces/' + k + __LS('.jpg');
  const INDEX = __LS('National REIT 100'), ETF = __LS('the Granite REIT Index ETF');
  const DAHL = { name: __LS('Henrik Dahl'), face: FACE(__LS('dahl')), role: __LS('Head of Stewardship, Granite Funds') };
  const ANALYST = __LS('Marcus Oyelaran'), ANROLE = __LS('Index strategist, Halverson Bank');
  const SIZE = 175, PREMIUM = 1.03;
  /* round 33: the letter waits until we are close ($140M) and Year 6; in a market crisis the index
     keeps us unless we fall below 60% of the size test (75% otherwise), a buffer like real indexes use */
  const START_YEAR = 6, TELL_AT = 140;
  const dropLine = () => (window.Arc && Arc.phase && (Arc.phase() === 'crisis' || Arc.phase() === 'aftershock')) ? 0.60 : 0.75;

  function X() {
    const s = Story.S();
    if (!s.idx) s.idx = { stage: __LS('out'), ni: [], writes: 0, asks: {}, targets: [], log: [] };
    return s.idx;
  }
  const has = id => window.Directors && Directors.has(id);
  const lead = (a, b) => has(a) ? a : b;
  const cap = () => (GameState.board && GameState.board.politicalCapital) || 0;
  const spendPC = n => { GameState.board.politicalCapital = Math.max(0, cap() - n); };
  const remember = (id, d, why) => { if (has(id)) Directors.remember(id, d, why); };
  const say = (from, role, title, body, face) => { if (window.Inbox) Inbox.message(from, role, title, body, face); };
  const price = f => { GameState.company.sharePrice = fmt(GameState.company.sharePrice * f); };
  const note = t => X().log.push({ q: tq(), t });

  const mcap = () => GameState.company.sharePrice * GameState.company.sharesOutstanding;
  const kessler = () => window.War && War.W ? (War.W().stake || 0) : 0;
  const lastQ = () => { const n = X().ni; return n.length ? n[n.length - 1] : null; };
  const last4 = () => { const n = X().ni; return n.length >= 4 ? n.slice(-4).reduce((a, b) => a + b, 0) : null; };

  /* The three tests, as the checklist shows them. */
  function tests() {
    const m = mcap(), k = kessler(), q = lastQ(), y = last4();
    return [
      { k: __LS('Size: market cap at least ') + money(SIZE), v: money(m), ok: m >= SIZE },
      { k: __LS('Free float: no outside holder above 10%'), v: k > 0 ? __LS('Rennick ') + k.toFixed(1) + '%' : __LS('yes'), ok: k < 10 },
      { k: __LS('Profit: GAAP net income positive, last quarter and last 4'), v: q == null ? __LS('not enough history') : money(q) + (q < 0 ? __LS(' loss') : '') + ' / ' + (y == null ? '—' : money(y) + (y < 0 ? __LS(' loss') : '')), ok: q != null && y != null && q > 0 && y > 0 },
    ];
  }
  const allOk = () => tests().every(t => t.ok);
  const included = () => X().stage === 'in';
  const premium = () => included() ? PREMIUM : 1;
  const isReview = () => GameState.meta.quarter === 2 || GameState.meta.quarter === 4;
  const quartersToReview = () => { const q = GameState.meta.quarter; return q <= 2 ? 2 - q : 4 - q; };

  /* A write-down this quarter (the tower, the auditors) hits GAAP profit. */
  function writeDown(amt) { if (amt > 0) X().writes = fmt((X().writes || 0) + amt); }

  // ============================================================================
  // EVERY QUARTER (story.js processQuarter). GameState.pnl is still last
  // quarter's here, so that is the quarter we record.
  // ============================================================================
  function processQuarter(out) {
    try { letter(); } catch (e) {}   // round 43
    const x = X(), G = GameState;
    if (G.meta.totalQuarters < 1) return;
    x.ni.push(fmt((G.pnl.netIncome || 0) - (x.writes || 0))); x.writes = 0;
    while (x.ni.length > 8) x.ni.shift();
    if (G.meta.year < START_YEAR) return;          // round 33: from Year 6 (was 4: the letter arrived as the crisis did)
    // the first time we are close: the checklist (round 33: only once the size test is within reach)
    if (!x.told && mcap() >= TELL_AT) {
      x.told = true;
      const ir = window.Staff && Staff.getStaff && Staff.getStaff(__LS('ir'));
      say(ir ? ir.name : __LS('Director Petrova'), ir ? __LS('Head of Investor Relations') : __LS('Director'), __LS('We could join the ') + INDEX,
        __LS('The ') + INDEX + __LS(' is the index ') + ETF + __LS(' tracks. Nobody applies: twice a year (end of Q2 and Q4) the index provider checks three tests, and if we pass twice in a row we are in. Index funds would then own about 15% of us, for good.') +
        rows() + __LS('<div class="dv-nums">Being in: share price bracket +3% for good, a one-off jump when it is announced, cheaper share issues. The catch: index funds vote. On governance, and on your pay.</div>'),
        ir ? null : FACE(__LS('petrova')));
    }
    if (!isReview()) return;
    const ok = allOk();
    if (x.stage === 'out' && ok && !(x.coolUntil && tq() < x.coolUntil)) {
      x.stage = __LS('candidate'); price(1.03); note(__LS('On the candidates list.'));
      say(ANALYST, ANROLE, __LS('Candidate for the ') + INDEX, __LS('Our note to clients this morning: ') + GameState.company.name + __LS(' now passes every test for the ') + INDEX + __LS('. If it still does at the next review, it is in. Traders are buying ahead of the index funds: share price +3%.') + rows(), null);
      out.push({ good: true, text: __LS('Analysts name us a candidate for the ') + INDEX + __LS('. Share price +3%.'), w: 8 });
    } else if (x.stage === 'candidate') {
      if (ok) {
        x.stage = __LS('in'); x.inQ = tq(); x.inYear = G.meta.year; price(1.05); note(__LS('Joined the index.'));
        out.push({ good: true, text: __LS('We join the ') + INDEX + __LS('. Index funds must buy our shares: price +5%.'), w: 10 });
        say(ANALYST, ANROLE, __LS('In: the ') + INDEX, __LS('Confirmed: ') + GameState.company.name + __LS(' joins the ') + INDEX + '. ' + ETF + __LS(' and the other index funds now hold about 15% of our shares, and will for as long as we stay in. Expect a call from Granite’s stewardship team.'), null);
        remember(__LS('petrova'), 1.5, __LS('we joined the ') + INDEX);
      } else {
        x.stage = __LS('out'); price(0.98); note(__LS('Missed the index.'));
        out.push({ good: false, text: __LS('We failed the index review after all. Traders sell: price −2%.') });
      }
    } else if (x.stage === 'in' && tq() > x.inQ) {
      const why = mcap() < SIZE * dropLine() ? __LS('too small (market cap ') + money(mcap()) + ')' : (last4() != null && last4() < 0) ? __LS('a loss over the last four quarters') : kessler() >= 15 ? __LS('Rennick holds ') + kessler().toFixed(1) + __LS('% of us') : null;
      if (why) {
        x.stage = __LS('out'); x.dropped = (x.dropped || 0) + 1; x.coolUntil = tq() + 4; price(0.95); note(__LS('Dropped from the index.'));
        out.push({ good: false, text: __LS('Dropped from the ') + INDEX + ': ' + why + __LS('. Index funds must sell: price −5%.'), w: 10 });
        remember(__LS('petrova'), -1.5, __LS('we were dropped from the ') + INDEX);
      }
    }
  }
  function rows() { return __LS('<table class="dv-nums">') + tests().map(t => __LS('<tr><td>') + (t.ok ? '✓ ' : '✗ ') + t.k + __LS('</td><td>') + t.v + __LS('</td></tr>')).join('') + __LS('</table>'); }

  /* "On the clock" lines in the inbox. */
  function clockRows() {
    const x = X(); if (!x.told || GameState.meta.gameOver) return [];
    const n = tests().filter(t => t.ok).length, q = quartersToReview(), when = q === 0 ? __LS('this quarter') : q === 1 ? __LS('1 qtr') : q + __LS(' qtrs');
    if (x.stage === 'in') return [{ tone: n < 3 ? __LS('warn') : '', k: __LS('In the ') + INDEX + ': ' + n + __LS(' of 3 tests met. Next review'), v: when }];
    return [{ tone: x.stage === 'candidate' ? __LS('warn') : '', k: (x.stage === 'candidate' ? __LS('Index candidate: pass again to join') : INDEX + ': ' + n + __LS(' of 3 tests met')) + __LS('. Next review'), v: when }];
  }

  // ============================================================================
  // THE MEETING: Granite's stewardship visit, and Granite's votes against
  // ============================================================================
  function agenda(year, items) {
    const x = X(); items = items || [];
    if (!included()) return items;
    // every year: directors Granite is voting against
    (x.targets || []).forEach(tg => {
      if (!has(tg.id) || tg.year === year) return; tg.year = year;
      items.push({ when: () => has(tg.id), lines: [[__LS('note'), __LS('Granite voted its 15% against ') + Directors.name(tg.id).replace(/^(Chairman|Chair|Director) /, '') + __LS(' at the shareholders’ meeting (') + tg.why + ').']],
        effect: () => { if (window.Directors) Directors.repChange(tg.id, -10, __LS('Granite votes against: ') + tg.why); return Directors.name(tg.id) + __LS('’s reputation −10 (now ') + Directors.rep(tg.id) + ').'; } });
    });
    if (x.visited) return items;
    x.visited = year;
    const asks = [];
    const now = tq();
    if (window.War && War.W().pillUntil && War.W().pillUntil > now) asks.push(__LS('pill'));
    if (GameState.board.chair === 'you') asks.push(__LS('chair'));
    if (has(__LS('tex'))) asks.push(__LS('tex'));
    /* round 45: counted when he speaks, not when the agenda is written (Tex may have left by then) */
    items.push({ guest: DAHL, lines: () => { const n = asks.filter(a => a !== 'tex' || has(__LS('tex'))).length;
      return [[__LS('guest'), __LS('Thank you for having me. Granite now owns about 15% of this company through our index funds, and we cannot sell. So we vote. ') + (n ? __LS('I have ') + n + __LS(' request') + (n > 1 ? 's' : '') + __LS(', and one announcement.') : __LS('Just one announcement.'))]]; } });
    const refuse = (id, why, msg) => { x.targets.push({ id, why, year: null }); return msg; };
    if (asks.indexOf('pill') > -1) items.push({ guest: DAHL, lines: [[__LS('guest'), __LS('Your shareholder rights plan. We vote against poison pills everywhere. Please drop it.')], [__LS('petrova'), __LS('I said so when we adopted it.')]],
      choices: [
        { label: __LS('Drop the pill'), detail: __LS('Kessler is no longer capped at 14.9%. Petrova +1.'), go: () => { War.W().pillUntil = null; remember(__LS('petrova'), 1, __LS('you dropped the pill')); x.asks.pill = __LS('agreed'); return __LS('The rights plan is withdrawn.'); } },
        { label: __LS('Keep it'), detail: __LS('Granite votes against the chair every year: reputation −10 a year.'), go: () => { x.asks.pill = __LS('refused'); return refuse(Directors.chair(), __LS('the poison pill'), __LS('Mr Dahl wrote something down.')); } },
      ] });
    if (asks.indexOf('chair') > -1) items.push({ guest: DAHL, lines: [[__LS('guest'), __LS('A CEO who chairs the board that sets his own pay. Granite will not support that. We ask for an independent chair.')]],
      choices: [
        { label: __LS('Step down as chairman'), detail: (has(__LS('petrova')) ? __LS('Petrova') : __LS('The lead director')) + __LS(' takes the chair (red line: ') + (Directors.CHAIR_RED.petrova ? Directors.CHAIR_RED.petrova.text : __LS('none')) + ').', go: () => { GameState.board.chair = has(__LS('petrova')) ? __LS('petrova') : Directors.chair(); Directors.logBoard(__LS('The CEO gave up the chair; ') + Directors.name(GameState.board.chair) + __LS(' took it.')); x.asks.chair = __LS('agreed'); return Directors.name(GameState.board.chair) + __LS(' is the new chair.'); } },
        { label: __LS('Stay chairman'), detail: __LS('Granite votes against Petrova, the lead director, every year (reputation −10 a year) for not stopping it.'), go: () => { x.asks.chair = __LS('refused'); return refuse(lead(__LS('petrova'), Directors.chair()), __LS('an executive chairman'), __LS('Mr Dahl closed his folder.')); } },
      ] });
    if (asks.indexOf('tex') > -1) items.push({ when: () => has(__LS('tex')), guest: DAHL, lines: [[__LS('guest'), __LS('Mr Brennan. A friend of the CEO from a Dallas deal, on the committee that votes on the CEO’s pay. We ask that he step down.')], [__LS('tex'), __LS('Well, I never.')]],
      choices: [
        { label: __LS('Ask Tex to step down'), detail: __LS('Tex leaves the board (no more term renewals to pay for). Petrova +1.'), go: () => { Directors.removeDirector(__LS('tex'), __LS('Tex Brennan stepped down at Granite’s request.')); remember(__LS('petrova'), 1, __LS('Tex left')); x.asks.tex = __LS('agreed'); return __LS('Tex shook your hand. "No hard feelings, partner. Mostly."'); } },
        { label: __LS('Keep Tex'), detail: __LS('Granite votes against Tex every year: reputation −10 a year. Below 30, he is out anyway.'), go: () => { x.asks.tex = __LS('refused'); return refuse(__LS('tex'), __LS('a friend of the CEO'), __LS('"They can vote all they like," said Tex.')); } },
      ] });
    items.push({ guest: DAHL, lines: [[__LS('guest'), __LS('And the announcement. From this year your shareholders vote on your pay at every annual meeting. It is advisory. In practice, a board that ignores it does not stay a board for long.')]] });
    return items;
  }

  // ============================================================================
  /* round 43: Granite and family. Every related-party deal while we are in the index
     draws a letter from Dahl and costs 15 points on the next pay votes. */
  const FAM = { yard: __LS('the sale of your family\u2019s scrap yard to the company'), lakeside: __LS('the property-management contract with your brother-in-law\u2019s firm'), sebastian: __LS('the chairman\u2019s nephew as Chief Vision Officer') };
  function family(kind) {
    const x = X(); if (!included() || !FAM[kind]) return;
    x.family = x.family || {}; if (x.family[kind]) return; x.family[kind] = GameState.meta.year;
    say(DAHL.name, DAHL.role, __LS('Granite on ') + FAM[kind].replace(/^the /, ''),
      __LS('We have read the disclosure: ') + FAM[kind] + __LS('. Related-party deals are exactly what index investors cannot walk away from, so we vote against them where we can.<br><br>') +
      __LS('<b>Granite will vote against your pay at every say-on-pay vote while this stands (\u221215 points).</b> We will also make our view known to the independent directors.'), DAHL.face);
  }
  /* round 43: once a year, Dahl writes what Granite voted against, so the pressure is visible */
  function letter() {
    const x = X(); if (!included() || GameState.meta.quarter !== 1 || x.letterYear === GameState.meta.year) return;
    const tg = (x.targets || []).filter(t => has(t.id)), fam = Object.keys(x.family || {});
    if (!tg.length && !fam.length && !x.ignored) return;
    x.letterYear = GameState.meta.year;
    say(DAHL.name, DAHL.role, __LS('Granite\u2019s votes this year'),
      __LS('For the record, how Granite voted its 15% at this year\u2019s shareholders\u2019 meeting:<br>') +
      tg.map(t => __LS('\u2022 Against ') + Directors.name(t.id).replace(/^(Chairman|Chair|Director) /, '') + ' (' + t.why + __LS('): reputation \u221210 a year. Below 30, the board drops them.')).join('<br>') + (tg.length ? __LS('<br>') : '') +
      fam.map(k => __LS('\u2022 Against your pay while ') + FAM[k] + __LS(' stands (\u221215 at the vote).')).join('<br>') + (fam.length ? __LS('<br>') : '') +
      (x.ignored ? __LS('\u2022 Your board ignored last year\u2019s failed pay vote. It will not be allowed to again.') : ''), DAHL.face);
  }

  // SAY ON PAY (pay.js asks for this item after the bonus)
  // ============================================================================
  function sayOnPayItem(year, items) {
    if (!included() || !window.Pay) return null;
    const x = X();
    return { lines: [], effect: () => {
      const c = Pay.L(), log = c.log.filter(e => e.y === year).pop(), P = Pay.PKG[c.pkg] || Pay.PKG.balanced, y = Directors.ytd ? Directors.ytd() : null;
      let p = 88, why = [];
      if (y && y.you < y.sector) { p -= 20; why.push(__LS('returns below the rivals')); }
      if (log && log.bonus > P.bonus * (c.cut || 1) * 1.25) { p -= 15; why.push(__LS('a big bonus')); }
      if (log && log.extra > 0) { p -= 15; why.push(__LS('a special award')); }
      if (GameState.board.chair === 'you') { p -= 10; why.push(__LS('you chair the board')); }
      if (c.pkg === 'salary') { p -= 8; why.push(__LS('mostly salary, not shares')); }
      if (c.pkg === 'stock') p += 5;
      if (window.Staff && Staff.hasRole && Staff.hasRole(__LS('ir'))) p += 8;
      p += Math.round((window.Agents ? Agents.strength(__LS('pay')) : 0) * 30);   // round 22: someone working the vote
      if (GameState.board.probation) { p -= 10; why.push(__LS('probation')); }
      if (x.ignored) { p -= 10; why.push(__LS('last year’s vote was ignored')); }
      if (window.Gary && Gary.flagged()) { p -= 15; why.push(__LS('the Lakeside contract')); }
      Object.keys(x.family || {}).filter(k => !(k === 'lakeside' && window.Gary && Gary.flagged())).forEach(k => { p -= 15; why.push(FAM[k].replace(/^the /, '')); });   // round 43
      p = Math.round(clamp(p + (rnd() - 0.5) * 16, 20, 98));
      if (x.sopForce != null) p = x.sopForce;                 // tests
      x.sop = x.sop || []; x.sop.push({ y: year, p });
      if (p >= 70) return __LS('Say on pay: ') + p + __LS('% of shareholders voted for your pay.');
      if (p >= 50) return __LS('Say on pay: ') + p + __LS('% for. It passes, but Granite writes to the board: below 70% is a warning') + (why.length ? ' (' + why.join(', ') + ')' : '') + '.';
      items.push({ guest: DAHL, lines: [[__LS('guest'), __LS('Only ') + p + __LS('% of your shareholders voted for your pay') + (why.length ? ': ' + why.join(', ') : '') + __LS('. Granite voted against. We expect the board to respond.')],
                                        [lead(__LS('petrova'), Directors.chair()), __LS('We have to answer this.')]],
        choices: [
          { label: __LS('Cut your pay by a quarter'), primary: true, detail: __LS('Bonus target and share grants −25% from now on. Petrova +1. Granite is satisfied.'), go: () => { c.cut = fmt((c.cut || 1) * 0.75); x.ignored = false; remember(__LS('petrova'), 1, __LS('you took the pay cut')); return __LS('Your bonus target and share grants are cut by a quarter.'); } },
          { label: __LS('Ignore the vote'), detail: __LS('Your pay stays. Granite votes against the chair every year (reputation −10), next year’s vote starts 10 points lower. Petrova −1.5.'),
            disabled: !!x.ignored, why: __LS('You ignored it last year: the board will not let you again'),   /* round 43: twice is not allowed */ go: () => { x.ignored = true; remember(__LS('petrova'), -1.5, __LS('you ignored the pay vote')); if (!x.targets.some(t => t.why === 'ignoring the pay vote')) x.targets.push({ id: Directors.chair(), why: __LS('ignoring the pay vote'), year: year }); return __LS('The board noted the vote. Nothing changes.'); } },
        ] });
      return __LS('Say on pay: only ') + p + __LS('% for. The vote fails.');
    } };
  }

  /* The ending card. */
  function ending() { const x = X(); return x.stage === 'in' ? __LS('in') : x.dropped ? __LS('dropped') : x.told ? __LS('never') : __LS('none'); }
  function debug(o) { Object.assign(X(), o || {}); return X(); }

  return { family, X, tests, included, premium, writeDown, processQuarter, clockRows, agenda, sayOnPayItem, ending, debug, SIZE, INDEX };
})();
