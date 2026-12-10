/* ============================================================================
   port.js — STORY 7: PORT LOGISTICS (round 16). window.Port

   Wexmoor's best building: Port Logistics Center, let to Atlas Cold Chain for
   15 years, 7.4% in a 6.5% market. Eleanor Whitcombe will never sell it to
   us. Unless she has to.

   Act 1  a meeting, Years 9 to 11 (round 33: was 4 to 9): Chen proposes the scheme, Tex backs him.
          Atlas runs ammonia refrigeration; the mayor's fire marshal
          "re-inspects" and finds violations; Nora gets a tip; Atlas
          threatens to leave; Eleanor's lenders get nervous; she sells fast.
          Through the mayor (2 political capital) or Tex's people (1).
   Act 2  a quarter or two later: she sells at 15% off / she holds / it leaks.
          A failure costs Chen (and Tex, if he backed it) reputation; below 30
          at the meeting they are out (directors.js).
   Act 3  the lawsuit (Wexmoor: $12M for interfering with its tenant), at the
          next meeting: settle $6M / fight it (half and half) / blame the
          director who started it.
   Later  for three years after we buy it, 1 in 10 a year the emails come out.
          A year after Act 1, the mayor wants $0.5M for his campaign.
   ========================================================================== */

window.Port = (() => {

  const rnd = () => Math.random();
  const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const fmt = n => Math.round(n * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const money = n => '$' + Math.abs(n).toFixed(Math.abs(n) >= 10 ? 0 : 1) + 'M';
  const tq = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;
  const FACE = k => 'assets/faces/' + k + __LS('.jpg');
  const ID = __LS('ind_02'), NAME = __LS('Port Logistics Center'), TID = __LS('atlas_cold_chain');
  const ELEANOR = { name: __LS('Eleanor Whitcombe'), face: FACE(__LS('ceo_wex')), role: __LS('CEO, Wexmoor') };
  const MAYOR = { name: __LS('Mayor Frank Kowalczyk'), face: FACE(__LS('mayor')), role: __LS('Mayor of Riverton') };
  const NORA = __LS('Nora Whitlock'), PAPER = __LS('Riverton Ledger');

  function P() {
    const s = Story.S();
    if (!s.port) s.port = { stage: __LS('wait'), log: [] };
    return s.port;
  }
  const has = id => window.Directors && Directors.has(id);
  const lead = (a, b) => has(a) ? a : b;
  const cap = () => (GameState.board && GameState.board.politicalCapital) || 0;
  const spendPC = n => { GameState.board.politicalCapital = Math.max(0, cap() - n); };
  const oneOff = d => { GameState._pendingUnusual = fmt((GameState._pendingUnusual || 0) - d); };
  const price = f => { GameState.company.sharePrice = fmt(GameState.company.sharePrice * f); };
  const remember = (id, d, why) => { if (has(id)) Directors.remember(id, d, why); };
  const rep = (id, d, why) => { if (has(id) && Directors.repChange) Directors.repChange(id, d, why); };
  const say = (from, role, title, body, face) => { if (window.Inbox) Inbox.message(from, role, title, body, face); };
  const nums = rows => __LS('<table class="dv-nums">') + rows.map(r => __LS('<tr><td>') + r[0] + __LS('</td><td>') + r[1] + __LS('</td></tr>')).join('') + __LS('</table>');
  const voice = (id, text) => !has(id) ? '' : __LS('<div class="dv"><img src="') + FACE(id) + __LS('" alt=""><div><b>') + Directors.name(id).replace(/^(Chairman|Chair|Director) /, '') + ':</b> ' + text + __LS('</div></div>');
  const note = t => P().log.push({ q: tq(), t });
  const bldg = () => (GameState.cityRivals || []).concat(GameState.portfolio || [], GameState.propertyMarket || []).find(p => p.id === ID) || null;
  const mine = () => (GameState.portfolio || []).some(p => p.id === ID);
  const wexOwns = () => { const b = bldg(); return !!b && b.owner === 'wex' && GameState.rivals && GameState.rivals.wex && !GameState.rivals.wex.gone; };
  const spendable = () => (window.Revolver && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash;
  const offerPrice = () => { const b = bldg(); return b ? fmt(b.currentValue * 0.85) : 0; };
  const backers = () => [__LS('chen')].concat(P().texBacked ? [__LS('tex')] : []).filter(has);

  /* Odds by route. A Head of IR keeps it quieter; Voss on our board talks to Kessler, and Kessler loves a scandal. */
  function odds(route) {
    let leak = route === 'tex' ? 0.10 : 0.20, sell = route === 'tex' ? 0.55 : 0.50;
    if (window.Staff && Staff.hasRole && Staff.hasRole(__LS('ir'))) leak -= 0.05;
    if (has(__LS('voss'))) leak += 0.10;
    leak = clamp(leak, 0.03, 0.5);
    if (window.Agents) leak = Agents.risk(__LS('port'), leak);   // round 22: someone on the case
    return { sell, leak, hold: fmt(1 - sell - leak) };
  }
  const tenths = p => Math.max(1, Math.round(p * 10)) + __LS(' in 10');

  // ============================================================================
  // THE MEETING
  // ============================================================================
  function agenda(year, items) {
    const p = P(); items = items || [];
    // Act 1: Chen's item. Never at a meeting that already has a big cheque on it.
    const busy = items.some(it => [__LS('story_harlow_offer'), __LS('story_harlow_loan')].indexOf(it.card) > -1 || /Morrow Plaza|Celestial Heights\. /.test(JSON.stringify(it.lines || [])));
    const ready = (GameState.balance.totalAssets || 0) >= offerPrice() * 3 || year >= 10;
    if (p.stage === 'wait' && year >= 9 && year <= 11 && ready && !busy && wexOwns() && has(__LS('chen'))) {
      p.stage = __LS('pitched'); p.year = year;
      const b = bldg(), o1 = odds(__LS('mayor')), o2 = odds(__LS('tex')), t = GameState.tenants && GameState.tenants[TID];
      const lines = [[__LS('chen'), NAME + __LS(' is pure gold. Atlas Cold Chain on a fifteen year lease, rent up 3% a year, ') + (b.annualNOI / b.currentValue * 100).toFixed(1) + __LS('% in a 6.5% market. And it is sitting with that witch Eleanor, who will never sell it to us. Unless she has to.')],
                     [__LS('chen'), __LS('Atlas runs ammonia refrigeration. The fire code takes ammonia very seriously. Frank’s fire marshal re-inspects, finds violations, Nora gets a tip about "ammonia risk at the port". Atlas threatens to leave, Eleanor’s lenders get nervous, and she sells to whoever can close fast. Once it is ours, Frank sorts out the violations.')]];
      if (has(__LS('tex'))) lines.push([__LS('tex'), __LS('I’ll back that. Frank and I go way back. My people can make the calls so it never touches this office.')]);
      lines.push([__LS('okafor'), __LS('You are describing a smear campaign.')], [__LS('petrova'), __LS('If this leaks, it is our name in the paper, not hers.')]);
      const choices = [
        { label: __LS('Do it through the mayor (2 political capital)'), detail: __LS('About ') + tenths(o1.sell) + __LS(' she sells to us at 15% off (about ') + money(offerPrice()) + '), ' + tenths(o1.hold) + __LS(' she holds, ') + tenths(o1.leak) + __LS(' it leaks. If it fails, Chen’s reputation suffers') + (has(__LS('tex')) ? __LS(', and Tex’s for backing him') : '') + __LS('. You have ') + cap() + '.',
          disabled: cap() < 2, why: __LS('Needs 2 political capital'), go: () => start(__LS('mayor')) },
      ];
      if (has(__LS('tex'))) choices.push({ label: __LS('Do it through Tex’s people (1 political capital)'), detail: __LS('Quieter: about ') + tenths(o2.sell) + __LS(' she sells, ') + tenths(o2.hold) + __LS(' she holds, only ') + tenths(o2.leak) + __LS(' it leaks. Tex’s name is on it now: if it fails, his reputation and Chen’s both suffer.'),
        disabled: cap() < 1, why: __LS('Needs 1 political capital'), go: () => start(__LS('tex')) });
      choices.push({ label: __LS('No'), detail: __LS('Chen −1') + (has(__LS('tex')) ? __LS(', Tex −1') : '') + __LS(', Okafor +1. Eleanor never knows how close it came.'),
        go: () => { p.stage = __LS('declined'); remember(__LS('chen'), -1, __LS('you would not go after Port Logistics')); remember(__LS('tex'), -1, __LS('you passed on his favour')); remember(__LS('okafor'), 1, __LS('no smear campaign')); return __LS('Chen closed his folder. "Your call."'); } });
      items.push({ lines, choices, note: NAME + __LS(': worth about ') + money(b.currentValue) + __LS(', Atlas pays ') + money(b.annualNOI) + __LS(' a year') + (t ? __LS(' (rent cover ') + t.coverage + __LS('x, steady as a rock)') : '') + '.' });
      return items;
    }
    // Act 3: the lawsuit
    if (p.stage === 'suit' && p.suitYear !== year) { p.suitYear = year; items.push(suitItem()); }
    return items;
  }
  function start(route) {
    const p = P(), o = odds(route);
    p.route = route; p.texBacked = has(__LS('tex')); p.stage = __LS('scheme'); p.q0 = tq(); p.resultQ = tq() + rint(1, 2); p.odds = o;
    spendPC(route === 'tex' ? 1 : 2);
    remember(__LS('chen'), 1, __LS('you backed his plan for Port Logistics')); if (p.texBacked) remember(__LS('tex'), 1, __LS('you backed the Port Logistics plan'));
    remember(__LS('okafor'), -1, __LS('the Port Logistics scheme')); remember(__LS('petrova'), -0.5, __LS('the Port Logistics scheme'));
    if (GameState.rivals && GameState.rivals.wex) GameState.rivals.wex.price = fmt(GameState.rivals.wex.price * 0.97);
    note(__LS('The scheme began (') + route + ').');
    return route === 'tex' ? __LS('Tex stepped out to make a call. "Done, partner."') : __LS('You called Frank. He laughed for a long time, then said "leave it with me".');
  }

  function suitItem() {
    const p = P(), blame = p.route === 'tex' && has(__LS('tex')) ? __LS('tex') : __LS('chen'), bn = Directors.name(blame).replace(/^(Director|Chair) /, '');
    return { guest: ELEANOR, lines: [[__LS('guest'), __LS('Wexmoor is suing you for interfering with our tenant. Twelve million dollars. I have the emails, and so does the Ledger. See you in court, or see me with a cheque.')],
                                      [__LS('okafor'), __LS('I said this would happen. It is in the minutes.')]],
      choices: [
        { label: __LS('Settle: $6M'), primary: true, detail: __LS('Paid as a one-off cost. Petrova −1, share price −2%. The story dies in a week.'),
          go: () => { oneOff(6); price(0.98); remember(__LS('petrova'), -1, __LS('the Wexmoor settlement')); p.stage = __LS('settled'); p.ending = __LS('settled'); note(__LS('Settled with Wexmoor.')); return __LS('Settled. Eleanor did not shake your hand.'); } },
        { label: __LS('Fight it in court'), detail: __LS('Half the time we win and Wexmoor pays our legal costs. The other half: $12M plus $2M of lawyers, share price −5%, and the mayor faces an investigation (you lose him as a contact).'),
          go: () => { if (rnd() < 0.5) { p.stage = __LS('won'); p.ending = __LS('won'); remember(__LS('chen'), 1, __LS('we won the Wexmoor case')); note(__LS('Won the Wexmoor case.')); return __LS('The judge found the emails "suggestive but not conclusive". We win. Wexmoor pays our costs.'); }
            oneOff(14); price(0.95); p.mayorLost = true; p.mayor = false; backers().forEach(id => rep(id, -10, __LS('we lost the Wexmoor case'))); p.stage = __LS('lost'); p.ending = __LS('lost'); remember(__LS('petrova'), -1.5, __LS('we lost the Wexmoor case')); note(__LS('Lost the Wexmoor case.'));
            return __LS('We lost. $12M to Wexmoor and $2M to our lawyers. The state has opened an investigation into the mayor’s office.'); } },
        { label: __LS('Blame ') + bn + __LS(': "a director acting alone"'), detail: bn + __LS('’s reputation −35: at the next meeting he is probably off the board. Settle for $3M. He never forgives you.'),
          go: () => { rep(blame, -35, __LS('you blamed him for the Port Logistics scheme')); if (window.Directors) Directors.bond(blame, -3, __LS('you threw him under the bus')); remember(blame, -3, __LS('you blamed him for Port Logistics')); oneOff(3); p.stage = __LS('blamed'); p.ending = __LS('blamed'); p.blamed = blame; note(__LS('Blamed ') + blame + '.');
            return __LS('Our statement says ') + bn + __LS(' acted alone. Wexmoor settled for $3M. ') + bn + __LS(' read it in the paper.'); } },
      ] };
  }

  // ============================================================================
  // BETWEEN MEETINGS
  // ============================================================================
  function processQuarter(out) {
    const p = P(), s = Story.S(), now = tq(), G = GameState;
    if (G.meta.gameOver) return;
    // the mayor's favour, once a year after Act 1
    if (p.q0 && !p.favourAsked && now >= p.q0 + 4 && !p.mayorLost && !s.due) { p.favourAsked = true; s.due = __LS('port_mayor'); }
    if (p.mayor && G.meta.quarter === 1 && p.pcYear !== G.meta.year) { p.pcYear = G.meta.year; G.board.politicalCapital = Math.min(G.board.maxCapital || 8, cap() + 1); out.push({ good: true, text: __LS('Mayor Kowalczyk remembers his friends: +1 political capital.') }); }
    // Act 2: the result
    if (p.stage === 'scheme' && now >= p.resultQ) {
      if (!wexOwns()) { p.stage = __LS('declined'); return; }
      const r = rnd(), o = p.odds;
      if (r < o.leak) return leak(out, false);
      if (r < o.leak + o.sell) { if (s.due) { p.resultQ = now + 1; return; } p.stage = __LS('offer'); s.due = __LS('port_offer'); return; }
      p.stage = __LS('held'); p.ending = __LS('held');
      backers().forEach(id => rep(id, -15, __LS('the Port Logistics scheme failed')));
      say(ELEANOR.name, ELEANOR.role, __LS('Nice try'), __LS('Fixed the ammonia system. Two million dollars, which I will remember. Atlas has renewed for twenty years.<br><br>Nice try. Love to Frank.<br>E.'), ELEANOR.face);
      out.push({ good: false, text: __LS('Eleanor fixed the ammonia system and kept Port Logistics. Chen’s reputation −15') + (p.texBacked && has(__LS('tex')) ? __LS(', Tex’s too') : '') + '.' });
      note(__LS('Eleanor held.'));
    }
    // years after we bought it: the emails can still come out
    if (p.stage === 'owned' && G.meta.quarter === 4 && p.lateYear !== G.meta.year && G.meta.year <= (p.boughtYear || 0) + 3) {
      p.lateYear = G.meta.year;
      if (rnd() < (window.Agents ? Agents.risk(__LS('port'), 0.10) : 0.10)) leak(out, true);
    }
  }
  function leak(out, late) {
    const p = P();
    price(0.96); p.stage = __LS('suit'); p.leaked = true;
    backers().forEach(id => rep(id, -25, __LS('the Port Logistics emails')));
    say(NORA, __LS('Reporter, ') + PAPER, __LS('REIT and mayor targeted rival’s building'), __LS('Today’s Ledger prints an email between our office and City Hall about the fire inspection at ') + NAME + __LS('. "Make it stick until Eleanor blinks." Share price −4%. Wexmoor’s lawyers have already called.'), FACE(__LS('journalist')));
    out.push({ good: false, text: __LS('The Port Logistics emails are in the Ledger') + (late ? __LS(', years after the deal') : '') + __LS('. Share price −4%. Wexmoor is suing.'), w: 10 });
    note(__LS('It leaked.'));
  }

  // ============================================================================
  // THE CARDS
  // ============================================================================
  const CARDS = [
    { id: __LS('port_offer'), system: true, story: true,
      build() {
        const p = P(), b = bldg(); if (p.stage !== 'offer' || !b || !wexOwns()) return null;
        const px = offerPrice(), fee = Properties.transactionFee ? Properties.transactionFee(px) : 0;
        return { title: __LS('Eleanor is selling ') + NAME, from: ELEANOR.name + ', ' + ELEANOR.role, face: ELEANOR.face,
          body: __LS('"Quietly, fast, ') + money(px) + __LS('. My lenders want it gone this quarter, and I hear you can close. I also hear you have friends at City Hall. I hope they are worth it."') +
                nums([[__LS('Price'), money(px) + __LS(' (15% under its ') + money(b.currentValue) + __LS(' value)')], [__LS('Rent'), money(b.annualNOI) + __LS(' a year from Atlas Cold Chain, 15 year lease')], [__LS('Your yield'), (b.annualNOI / px * 100).toFixed(1) + '%'], [__LS('Your cash plus credit line'), money(spendable())]]) +
                voice(__LS('chen'), __LS('"Buy it today."')),
          choices: [
            { label: __LS('Buy it: ') + money(px), check: () => spendable() >= px + fee, checkMsg: __LS('Not enough cash plus credit line'),
              apply() { World.buyAt(b, px); p.stage = __LS('owned'); p.boughtYear = GameState.meta.year; p.ending = __LS('owned'); b.vb = null; remember(__LS('chen'), 1, __LS('we got Port Logistics')); if (p.texBacked) remember(__LS('tex'), 1, __LS('we got Port Logistics')); rep(__LS('chen'), 5, __LS('Port Logistics')); note(__LS('Bought Port Logistics.'));
                      return NAME + __LS(' is ours. Next quarter the fire marshal finds that everything is, in fact, fine.'); } },
            { label: __LS('Walk away'), detail: __LS('The political capital is spent. Chen −1.'), apply() { p.stage = __LS('walked'); p.ending = __LS('held'); remember(__LS('chen'), -1, __LS('you walked away from Port Logistics')); return __LS('Eleanor kept it after all. She sent a fruit basket with a smoke detector in it.'); } },
          ] };
      } },
    { id: __LS('port_mayor'), system: true, story: true,
      build() {
        const p = P(); if (p.mayorLost) return null;
        return { title: __LS('The mayor would like a word'), from: MAYOR.name, face: MAYOR.face,
          body: __LS('"I helped you. Election’s in March. There is a civic fund, very respectable, that supports good government in Riverton. Half a million would show you believe in good government."') +
                voice(lead(__LS('petrova'), __LS('okafor')), __LS('"That is a campaign donation with a bow on it."')),
          choices: [
            { label: __LS('Pay the civic fund: $0.5M'), detail: __LS('A one-off cost. Frank stays a friend: +1 political capital every year.'), apply() { oneOff(0.5); p.mayor = true; note(__LS('Paid the mayor’s fund.')); return __LS('Frank sent a signed photo of himself.'); } },
            { label: __LS('Refuse'), detail: __LS('Frank goes cold. The fire marshal starts visiting your buildings instead: one of them loses 3 points of occupancy.'),
              apply() { p.mayorCold = true; const t = (GameState.portfolio || []).filter(x => !x.underConstruction && !x.storyLock && !(window.Tenants && Tenants.isLocked(x))).sort((a, b) => b.occupancy - a.occupancy)[0];
                        if (t) t.occupancy = Math.max(0.3, fmt(t.occupancy - 0.03)); note(__LS('Refused the mayor.')); return __LS('Frank said "I understand". The fire marshal visited ') + (t ? t.name : __LS('one of our buildings')) + __LS(' on Tuesday.'); } },
          ] };
      } },
  ];
  /* round 17: every big cheque can be paid with preferred shares (financials.js prefChoice) */
  const withPref = (c, amt) => { const b = c.build; c.build = function () { const k = b.apply(this, arguments);
    if (k && k.choices && k.choices[0] && window.Financials && Financials.prefChoice) { const a = amt(); if (a > 0) { const pc = Financials.prefChoice(k.choices[0], a, { why: k.title }); k.choices.splice(1, 0, pc); if (Financials.splitChoice) k.choices.splice(2, 0, Financials.splitChoice(k.choices[0], a, { why: k.title }));   /* round 27: or split it */ k.body = (k.body || '') + Financials.prefDebateHTML(pc.rate); } } return k; }; };
  CARDS.forEach(c => { if (c.id === 'port_offer') withPref(c, () => offerPrice() + (Properties.transactionFee ? Properties.transactionFee(offerPrice()) : 0)); });
  if (window.World && World.DECISIONS) CARDS.forEach(c => { if (!World.DECISIONS.some(d => d.id === c.id)) World.DECISIONS.push(c); });

  /* The ending card (ending.js). */
  function ending() {
    const p = P();
    if (p.stage === 'wait' || p.stage === 'declined' || !p.stage) return __LS('none');
    if (p.stage === 'scheme' || p.stage === 'offer') return __LS('pending');
    return p.ending || p.stage;
  }
  function debug(o) { Object.assign(P(), o || {}); return P(); }

  return { P, agenda, processQuarter, ending, odds, debug, NAME };
})();
