/* ============================================================================
   tower.js — STORY 4: CELESTIAL HEIGHTS (round 14; STORY_TOWER_DRAFT.md v1).

   Act 1  Year 8 meeting: Williams brings his nephew Sebastian Hale in as
          Chief Vision Officer.
   Act 2  Year 9 meeting: Sebastian presents the tower; the board gives you
          the task (full, smaller, or refuse).
   Act 3  The Fifth Street lot (inbox card), then the money (inbox card):
          construction loan, preferred shares, new shares, or a partner.
   Act 4  Ten quarters of construction: an overrun card, Calder & Rowe's
          pre-letting offer at the meeting, Sebastian's notes.
   Act 5  Completion: about 3 in 10 a pandemic hits (road A, a half empty
          tower), else it is merely fine (road B). The meeting picks the path.
   Act 6  Williams retires with honour, or falls; the board elects a new
          chair whose red line replaces Williams's dividend rule.

   Numbers scale with the company (f): the tower is about a third of your
   assets whatever size you are. Everything about the tower lives in
   GameState.story.tower; the building itself is a normal portfolio entry
   (id off_cel) that the story drives while it is being built and let.
   ========================================================================== */

window.Tower = (() => {

  const rnd = () => Math.random();
  const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const fmt = n => Math.round(n * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const money = n => '$' + Math.abs(n).toFixed(Math.abs(n) >= 10 ? 0 : 1) + 'M';
  const pc = n => Math.round(n * 100) + '%';
  const tq = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;
  const FACE = k => 'assets/faces/' + k + __LS('.jpg');
  const SEB = { name: __LS('Sebastian Hale'), face: FACE(__LS('sebastian')), role: __LS('Chief Vision Officer, Williams’s nephew') };
  const SEBN = __LS('Sebastian Hale'), SEBR = __LS('Chief Vision Officer');
  const ID = __LS('off_cel'), LOT = __LS('lot_01'), NAME = __LS('Celestial Heights');
  const NORA = __LS('Nora Whitlock'), PAPER = __LS('Riverton Ledger');

  function T() {
    const s = Story.S();
    if (!s.tower) s.tower = { stage: __LS('wait'), log: [] };
    return s.tower;
  }
  const has = id => window.Directors && Directors.has(id);
  const lead = (a, b) => has(a) ? a : b;
  const cap = () => (GameState.board && GameState.board.politicalCapital) || 0;
  const spendPC = n => { GameState.board.politicalCapital = Math.max(0, cap() - n); };
  const cash = d => { GameState.balance.cash = fmt(GameState.balance.cash + d); };
  const oneOff = d => { GameState._pendingUnusual = fmt((GameState._pendingUnusual || 0) - d); };
  const remember = (id, d, why) => { if (has(id)) Directors.remember(id, d, why); };
  const say = (from, role, title, body, face) => { if (window.Inbox) Inbox.message(from, role, title, body, face); };
  const nums = rows => __LS('<table class="dv-nums">') + rows.map(r => __LS('<tr><td>') + r[0] + __LS('</td><td>') + r[1] + __LS('</td></tr>')).join('') + __LS('</table>');
  const voice = (id, text) => !has(id) ? '' : __LS('<div class="dv"><img src="') + FACE(id) + __LS('" alt=""><div><b>') + Directors.name(id).replace(/^(Chairman|Chair|Director) /, '') + ':</b> ' + text + __LS('</div></div>');
  const note = t => T().log.push({ q: tq(), t });
  const tower = () => (GameState.portfolio || []).find(p => p.id === ID) || null;
  const lot = () => (GameState.devLots || []).find(l => l.id === LOT) || null;
  const warOn = () => window.War && [__LS('war'), __LS('crisis')].indexOf(War.W().stage) > -1 && GameState.rivals && GameState.rivals.ren && !GameState.rivals.ren.gone;
  const surcharge = d => { GameState._gaSurcharge = fmt(Math.max(0, (GameState._gaSurcharge || 0) + d)); };

  /* The tower's numbers, scaled to the company when the task is given. */
  function plan(size) {
    const t = T(), f = t.f || 1, small = size === 'small';
    return { plot: fmt(28 * f), build: fmt((small ? 90 : 160) * f), rentFull: fmt((small ? 0.63 : 1) * 15.2 * f),
             floors: small ? 34 : 58, get total() { return fmt(this.plot + this.build); } };
  }
  const shareOf = () => T().jv ? 1 - T().jv : 1;               // our share with a partner
  /* NOI at an occupancy, the way financials.js counts it (operating costs are 30% of full rent, let or not). */
  const noiAt = (full, o) => fmt(full * Math.max(0, o - 0.28) / 0.70);   // round 34: costs 28% of gross rent

  // ============================================================================
  // THE MEETING (Story.agenda calls this, after Harlow and the war)
  // ============================================================================
  function agenda(year, items) {
    const t = T(); items = items || [];
    if (!has(__LS('williams')) && t.stage === 'wait') return items;              // no Williams, no nephew
    // Act 1: the nephew
    if (t.stage === 'wait' && year >= 8) {
      t.stage = __LS('nephew'); t.nephewYear = year;
      items.push({ guest: SEB, lines: [
        [__LS('williams'), __LS('Before the vote, a personal item. My nephew Sebastian is back from Monaco. Ten years building luxury brands. I would like him to bring that thinking here, as Chief Vision Officer.')],
        [__LS('guest'), __LS('Thrilled to be here. Real estate is the last industry without a story. I intend to give it one.')],
        [lead(__LS('petrova'), __LS('okafor')), __LS('With respect, Chairman, we are a listed company, not a family office.')]],
        choices: [
          { label: __LS('Welcome him'), primary: true, detail: __LS('Sebastian joins at $0.8M a year (overheads). Williams +1.5. Petrova −0.5.'),
            go: () => { t.seb = __LS('full'); surcharge(0.2); if (window.IndexFund && IndexFund.family) IndexFund.family(__LS('sebastian'));   /* round 43 */ remember(__LS('williams'), 1.5, __LS('you welcomed Sebastian')); remember(__LS('petrova'), -0.5, __LS('the chairman’s nephew on the payroll')); note(__LS('Sebastian joined as Chief Vision Officer.')); return __LS('Sebastian shook every hand in the room. Twice.'); } },
          { label: __LS('A smaller role: Head of Brand'), detail: __LS('$0.4M a year. Williams −0.5. Sebastian comes anyway, slightly offended.'),
            go: () => { t.seb = __LS('brand'); surcharge(0.1); remember(__LS('williams'), -0.5, __LS('you gave Sebastian a smaller job')); note(__LS('Sebastian joined as Head of Brand.')); return __LS('"Head of Brand. Fine. Brands are where it starts."'); } },
          { label: __LS('Say no'), detail: __LS('Williams −2.5 and remembers. Sebastian comes anyway, as a "consultant" Williams pays himself. The tower still comes next year.'),
            go: () => { t.seb = __LS('consultant'); remember(__LS('williams'), -2.5, __LS('you refused his nephew')); note(__LS('Sebastian stayed on as Williams’s consultant.')); return __LS('Williams said nothing for the rest of the meeting.'); } },
        ] });
      return items;
    }
    // Act 2: the task
    if (t.stage === 'nephew' && year > t.nephewYear && year >= 9) {
      t.stage = __LS('task');
      const G = GameState; t.f = clamp(Math.round((G.balance.totalAssets || 300) * 0.33 / 188 * 20) / 20, 0.6, 1.6);
      const P = plan(__LS('full')), S = plan(__LS('small'));
      const value = fmt(noiAt(P.rentFull, 0.92) / 0.0525);
      items.push({ guest: SEB, lines: [
        [__LS('guest'), __LS('Celestial Heights. ') + P.floors + __LS(' floors on the Fifth Street lot. Offices below, twelve floors of apartments on top, and a sky lounge. Riverton’s new skyline.')],
        [__LS('williams'), __LS('I have waited thirty years for this city to have a building worth looking up at. I would like to see it before I retire.')],
        [lead(__LS('chen'), __LS('williams')), __LS('Trophy towers sell at a 5.25% yield. If it lets, we make money the day it opens.')],
        [lead(__LS('okafor'), __LS('petrova')), __LS('A third of our assets in one building that earns nothing for three years. If anything goes wrong while it is half empty, it takes the company with it.')]],
        note: __LS('The plot ') + money(P.plot) + __LS(' + construction ') + money(P.build) + __LS(' over 10 quarters = ') + money(P.total) + __LS('. Rent after costs when 92% let: ') + money(noiAt(P.rentFull, 0.92)) + __LS(' a year (') + (noiAt(P.rentFull, 0.92) / P.total * 100).toFixed(1) + __LS('% on cost). Worth about ') + money(value) + __LS(' at a trophy yield: about ') + money(value - P.total) + __LS(' more than it costs.'),
        choices: [
          { label: __LS('Build it (Williams and Chen)'), primary: true, detail: money(P.total) + ', ' + P.floors + __LS(' floors. Becomes the board’s task. Williams +2, Chen +1, Okafor −1.5.'),
            go: () => { t.size = __LS('full'); t.stage = __LS('plot'); t.plotQ = tq() + 1; remember(__LS('williams'), 2, __LS('you backed Celestial Heights')); remember(__LS('chen'), 1, __LS('you backed the tower')); remember(__LS('okafor'), -1.5, __LS('the tower')); t.okaforOpposed = true; note(__LS('The board set the task: build Celestial Heights.')); return __LS('Sebastian hugged Williams. Okafor wrote something in his notebook.'); } },
          { label: __LS('Build it smaller: ') + S.floors + __LS(' floors'), detail: money(S.total) + __LS('. Same yield on cost, less upside, less risk. Williams −1 ("my nephew’s vision, cut in half"), Okafor +0.5.'),
            go: () => { t.size = __LS('small'); t.stage = __LS('plot'); t.plotQ = tq() + 1; remember(__LS('williams'), -1, __LS('you cut the tower in half')); remember(__LS('okafor'), 0.5, __LS('a smaller tower')); t.okaforOpposed = true; note(__LS('The board set the task: a smaller Celestial Heights.')); return __LS('"Thirty-four floors," said Sebastian. "Intimate."'); } },
          { label: __LS('Refuse (Okafor)'), detail: __LS('No tower. Williams −3 and votes against you next year. Chen −1. The lot stays a car park.'),
            go: () => { t.stage = __LS('refused'); t.ending = __LS('never'); t.williamsAgainst = year + 1; remember(__LS('williams'), -3, __LS('you refused his tower')); remember(__LS('chen'), -1, __LS('you refused the tower')); remember(__LS('okafor'), 1, __LS('you refused the tower')); note(__LS('You refused the tower.')); return __LS('Williams closed his folder. "Noted."'); } },
        ] });
    }
    // Act 4: Calder & Rowe want to pre-let, argued while it is built
    if (t.stage === 'build' && t.calder == null && t.qLeft <= 7) {
      const P = plan(t.size);
      items.push({ lines: [
        [lead(__LS('okafor'), __LS('petrova')), __LS('Calder & Rowe, the investment bank, will take twelve floors at 20% under asking rent. A fifth of the tower let before it opens. Take it.')],
        [lead(__LS('chen'), __LS('williams')), __LS('And give away a fifth of the rent for ten years? The market is strong. Hold out for full rent.')]],
        choices: [
          { label: __LS('Sign Calder & Rowe (Okafor)'), primary: true, detail: __LS('The tower opens at least 15 points fuller, with rent about 4% lower overall. Okafor +1, Chen −0.5.'),
            go: () => { t.calder = true; remember(__LS('okafor'), 1, __LS('you pre-let the tower')); remember(__LS('chen'), -0.5, __LS('rent given away')); note(__LS('Calder & Rowe signed for twelve floors.')); return __LS('Signed: twelve floors, ten years.'); } },
          { label: __LS('Hold out for full rent (Chen and Sebastian)'), detail: __LS('More rent if the market holds, an emptier tower if it does not. Chen +1, Okafor −0.5.'),
            go: () => { t.calder = false; remember(__LS('chen'), 1, __LS('you held out for full rent')); remember(__LS('okafor'), -0.5, __LS('an unlet tower')); return __LS('Sebastian is "reimagining the leasing journey".'); } },
        ] });
    }
    // Act 5: the path, at the first meeting after completion
    if (t.stage === 'open' && !t.path) items.push(pathItem());
    // Act 6: the chair
    if (has(__LS('williams')) && !t.chairDone) {
      const fallen = (t.road === 'A' && !!t.openQ) || (window.Directors && Directors.rep(__LS('williams')) < 30 && [__LS('open'), __LS('held'), __LS('sold'), __LS('jv'), __LS('convert'), __LS('trophy')].indexOf(t.stage) > -1);
      if (fallen && !t.saved) items.push(fallItem(items));
      else if (year >= 14 || (t.saved && year > t.savedYear)) items.push(retireItem(items));
    }
    return items;
  }

  function pathItem() {
    const t = T(), p = tower(), A = t.road === 'A', C = fmt(t.cost);
    const choices = [
      { label: A ? __LS('Hold and wait') : __LS('Hold and lease it up (Williams and Chen)'), primary: true,
        detail: A ? __LS('It creeps back toward 70% let over 3 to 4 years, if the pandemic passes. Williams +0.5.') : __LS('About 6 in 10 it reaches 90% let within 3 years, and then it is a trophy (worth about ') + money(noiAt(p.annualNOI, 0.92) / 0.0525) + __LS('). Otherwise it drifts. Williams +1, Chen +1.'),
        go: () => { t.path = __LS('hold'); t.stage = __LS('held'); t.success = !A && rnd() < 0.6; remember(__LS('williams'), A ? 0.5 : 1, __LS('you kept the tower')); if (!A) remember(__LS('chen'), 1, __LS('you kept the tower')); return __LS('We keep it. Sebastian ordered new banners.'); } },
    ];
    if (!t.jv) choices.push({ label: __LS('Sell 49% to Fjordhavn at cost (Okafor)'), detail: __LS('Fjordhavn, the Norwegian pension fund, pays ') + money(C * 0.49) + __LS(' for 49%. No loss locked in; half the upside gone. Williams −1, Okafor +1.'),
      go: () => { t.path = __LS('jv'); t.stage = __LS('held'); t.success = !A && rnd() < 0.6; t.jv = 0.49; cash(fmt(C * 0.49)); p.annualNOI = fmt(p.annualNOI * 0.51); p.currentValue = fmt(p.currentValue * 0.51); p.baseValue = p.currentValue; p.vb = null; t.cost = fmt(C * 0.51);
        remember(__LS('williams'), -1, __LS('half his tower sold')); remember(__LS('okafor'), 1, __LS('you shared the risk')); note(__LS('Sold 49% to Fjordhavn.')); return __LS('Fjordhavn wired ') + money(C * 0.49) + __LS('. They asked to rename the sky lounge. We said no.'); } });
    choices.push({ label: __LS('Sell the whole tower: about ') + money(p.currentValue), detail: __LS('Take the ') + money(Math.max(0, C - p.currentValue)) + __LS(' loss against cost and end it. Williams −3 (his legacy, sold). Okafor +1.'),
      go: () => { t.path = __LS('sold'); t.stage = __LS('sold'); t.ending = __LS('sold'); const v = p.currentValue; Properties.sellProperty(ID, v); remember(__LS('williams'), -3, __LS('you sold his tower')); remember(__LS('okafor'), 1, __LS('you cut the losses')); note(__LS('Sold the tower.')); return __LS('Sold for ') + money(v) + __LS('. Sebastian cried in the lift.'); } });
    if (A) choices.push({ label: __LS('Convert the office floors to apartments: ') + money(30 * (t.f || 1) * shareOf()), detail: __LS('6 quarters closed, then about 75% let as apartments. Williams −1 ("my tower, a block of flats"). Hassan or Salma +1.'),
      disabled: (window.Revolver && GameState.revolver ? Revolver.spendable() : GameState.balance.cash) < 30 * (t.f || 1) * shareOf(), why: __LS('Not enough cash plus credit line'),
      go: () => { t.path = __LS('convert'); t.stage = __LS('convert'); const c = fmt(30 * (t.f || 1) * shareOf()); cash(-c); t.cost = fmt(t.cost + c); p.underConstruction = true; p.constructionType = __LS('tower_conv'); p.constructionQuartersLeft = 999; p.occupancy = 0; t.convQ = 6;
        remember(__LS('williams'), -1, __LS('his tower, a block of flats')); remember(lead(__LS('hassan'), __LS('mansour')), 1, __LS('apartments that will let')); note(__LS('Converting to apartments.')); return __LS('The office floors are coming out. ') + money(c) + __LS(' committed.'); } });
    return { lines: A ? [[lead(__LS('okafor'), __LS('petrova')), __LS('I said this in this room in Year 9. It is in the minutes.')], [__LS('williams'), __LS('The pandemic is not a planning error.')], [lead(__LS('chen'), __LS('petrova')), __LS('What we do now is the only question.')]]
                      : [[lead(__LS('chen'), __LS('williams')), __LS('Seventy percent let in year one is not a failure. Give it time.')], [lead(__LS('okafor'), __LS('petrova')), __LS('It cost ') + money(C) + __LS(' and is worth ') + money(p.currentValue) + __LS('. Sell half while someone will pay cost.')]],
             note: NAME + ': ' + pc(p.occupancy) + __LS(' let, rent after costs about ') + money(noiAt(p.annualNOI, p.occupancy)) + __LS(' a year, worth ') + money(p.currentValue) + __LS(' against ') + money(C) + __LS(' of cost.'), choices };
  }

  function fallItem(items) {
    const t = T(), mover = lead(__LS('petrova'), __LS('okafor'));
    return { lines: [[mover, __LS('Chairman, I am sorry to do this in the room. The tower has cost this company ') + money(Math.max(0, t.cost - (tower() ? tower().currentValue : 0))) + __LS(' and the shareholders want someone to answer for it. I move that the chairman step down.')],
                     [__LS('williams'), __LS('Thirty years. And this is how it ends.')]],
      choices: [
        { label: __LS('Save him (3 political capital)'), detail: __LS('He stays one more year, weakened, then retires. Williams +2 and an ally. ') + (has(__LS('petrova')) ? __LS('Petrova') : __LS('The mover')) + __LS(' −1.5. You have ') + cap() + '.',
          disabled: cap() < 3, why: __LS('Needs 3 political capital'),
          go: () => { spendPC(3); t.saved = true; t.savedYear = GameState.meta.year; if (window.Directors) { Directors.bond(__LS('williams'), 2, __LS('you saved him')); Directors.repChange(__LS('williams'), 35 - Directors.rep(__LS('williams')), __LS('you saved his seat')); } remember(__LS('williams'), 2, __LS('you saved him')); remember(mover, -1.5, __LS('you protected the chairman')); return __LS('The motion was withdrawn. Williams did not look at you, but he nodded.'); } },
        { label: __LS('Let him fall'), primary: true, detail: __LS('Williams and Sebastian leave today. The board elects a new chair.'),
          go: () => { leave(__LS('fell')); items.push(successionItem()); return __LS('Williams gathered his papers. Sebastian was already gone.'); } },
      ] };
  }
  function retireItem(items) {
    const t = T(), proud = t.stage === 'trophy' || (t.stage === 'held' && t.road === 'B');
    return { lines: [[__LS('williams'), proud ? __LS('Thirty years on this board. I can see ') + NAME + __LS(' from my kitchen window. Time for someone younger in this chair.') : __LS('Thirty years on this board. It is time for someone else to sit in this chair.')]],
      effect: () => { leave(proud ? __LS('honour') : __LS('retired')); items.push(successionItem()); return __LS('Williams retires') + (proud ? __LS(' with honour. His name goes on the lobby wall of ') + NAME + '.' : '.') + (t.seb && t.seb !== 'gone' ? __LS(' Sebastian leaves for "a project in Dubai".') : ''); } };
  }
  function leave(how) {
    const t = T();
    t.williamsGone = how; t.chairDone = true;
    if (t.seb === 'full') surcharge(-0.2); else if (t.seb === 'brand') surcharge(-0.1);
    if (t.seb) t.seb = __LS('gone');
    if (window.Directors) Directors.removeDirector(__LS('williams'), how === 'fell' ? __LS('Chairman Williams stepped down after ') + NAME + '.' : __LS('Chairman Williams retired.'));
    note(how === 'fell' ? __LS('Williams fell.') : __LS('Williams retired.'));
  }

  /* The succession: Okafor, Petrova, Chen, or you as executive chairman. */
  function successionItem() {
    const t = T(), G = GameState, ds = G.board.directors || [];
    const avg = ds.reduce((a, d) => a + d.attitude, 0) / Math.max(1, ds.length);
    const cands = [__LS('okafor'), __LS('petrova'), __LS('chen')].filter(has);
    const odds = id => {
      const d = ds.find(x => x.id === id); let p = 0.35 + 0.08 * ((d ? d.attitude : 5) - 5);
      if (id === 'okafor' && t.okaforOpposed && (t.road === 'A' || t.ending === 'never')) p += 0.25;
      if (id === 'chen' && t.road === 'A') p -= 0.2;
      if (id === 'petrova') p += 0.1;
      return clamp(p, 0.1, 0.9);
    };
    const fav = () => cands.slice().sort((a, b) => odds(b) - odds(a))[0];
    const meOdds = clamp(0.2 + 0.08 * (avg - 5) + (has(__LS('tex')) ? 0.15 : 0), 0.05, 0.75);
    const install = (id, why) => {
      G.board.chair = id; t.chair = id;
      if (window.Directors) { Directors.logBoard(Directors.name(id) + __LS(' became chair') + (why ? ' (' + why + ')' : '') + '.'); }
      note(__LS('New chair: ') + id + '.');
    };
    const red = id => Directors.CHAIR_RED[id] ? Directors.CHAIR_RED[id].text : __LS('none');
    const choices = cands.map(id => ({ label: __LS('Back ') + Directors.name(id).replace(/^(Director|Chair) /, ''), primary: id === fav(),
      detail: __LS('Their red line as chair: ') + red(id) + __LS('. About ') + Math.round(odds(id) * 10) + __LS(' in 10 the board agrees with you; otherwise ') + Directors.name(fav() === id ? cands.filter(x => x !== id).sort((a, b) => odds(b) - odds(a))[0] || id : fav()).replace(/^(Director|Chair) /, '') + __LS(' gets it. Your choice +1 with them.'),
      go: () => { remember(id, 1, __LS('you backed them for chair')); const won = rnd() < odds(id), w = won ? id : (fav() === id ? (cands.filter(x => x !== id).sort((a, b) => odds(b) - odds(a))[0] || id) : fav()); install(w, won ? __LS('with your backing') : __LS('the board chose'));
        return Directors.name(w) + __LS(' takes the chair. Their red line: ') + red(w) + '.'; } }));
    choices.push({ label: __LS('Put yourself forward: executive chairman (4 political capital)'), detail: __LS('You chair the board that judges you: no chair’s red line, ties go your way. About ') + Math.round(meOdds * 10) + __LS(' in 10 the board agrees. Nora calls it a power grab: share price −2%. Petrova −2 for good. You have ') + cap() + '.',
      disabled: cap() < 4, why: __LS('Needs 4 political capital'),
      go: () => { spendPC(4); G.company.sharePrice = fmt(G.company.sharePrice * 0.98); remember(__LS('petrova'), -2, __LS('the CEO made himself chairman'));
        if (rnd() < meOdds) { G.board.chair = __LS('you'); t.chair = __LS('you'); if (window.Directors) Directors.logBoard(__LS('The CEO became executive chairman.')); note(__LS('You became executive chairman.')); return __LS('You are now chairman and CEO. The governance people have already written to the newspaper.'); }
        const w = fav(); install(w, __LS('the board turned you down')); remember(w, -1, __LS('you tried to take the chair')); return __LS('The board said no. ') + Directors.name(w) + __LS(' takes the chair, and remembers that you wanted it.'); } });
    return { lines: [[lead(__LS('petrova'), cands[0] || __LS('chen')), __LS('The board must elect a chair. There are three of us who could do it, and one CEO who might want to.')]], choices };
  }

  // ============================================================================
  // BETWEEN MEETINGS
  // ============================================================================
  function processQuarter(out) {
    const t = T(), s = Story.S(), G = GameState, now = tq();
    if (G.meta.gameOver) return;
    if (t.williamsAgainst && G.meta.year > t.williamsAgainst) t.williamsAgainst = null;
    seb(out);
    if (t.stage === 'plot' && now >= t.plotQ && !s.due) { s.due = __LS('tower_plot'); return; }
    if (t.stage === 'finance' && !s.due) { s.due = __LS('tower_finance'); return; }
    if (t.stage === 'build') build(out);
    if (t.stage === 'convert') convert(out);
    if (t.stage === 'held') leaseUp(out);
  }

  /* Sebastian, between meetings: one note a year or so, small money. */
  const SEB_NOTES = [
    [__LS('A signature scent for every lobby'), __LS('I have commissioned a signature scent for all our lobbies: cedar, rain, "a hint of ambition". $0.2M. Tenants will feel it before they see it.'), 0.2],
    [__LS('Our new logo'), __LS('Our logo is now two interlocking C’s. Celestial, Capital. Also Courage. The agency was $0.15M. Worth every cent.'), 0.15],
    [__LS('Leadership retreat, Lake Como'), __LS('I have booked the leadership team into a villa on Lake Como for three days of "vertical thinking". $0.3M. You are all invited. Okafor has declined.'), 0.3],
    [__LS('The sky lounge playlist'), __LS('I have hired a DJ to compose a playlist for the sky lounge, which does not exist yet. $0.1M. You will thank me in two years.'), 0.1],
  ];
  function seb(out) {
    const t = T();
    if (!t.seb || t.seb === 'gone' || t.seb === 'consultant' || t.stage === 'refused') return;
    t.sebNext = t.sebNext || tq() + rint(2, 4);
    if (tq() < t.sebNext) return;
    t.sebNext = tq() + rint(3, 5); t.sebI = (t.sebI || 0);
    const n = SEB_NOTES[t.sebI % SEB_NOTES.length]; t.sebI++;
    oneOff(n[2]); say(SEBN, SEBR, n[0], n[1] + __LS('<div class="dv-nums">One-off cost $') + n[2].toFixed(2) + __LS('M.</div>'), SEB.face);
  }

  // -- Act 3: buy the lot -------------------------------------------------------
  function buyLot(price) {
    const t = T(), L = lot(), M = { id: ID, n: NAME, t: __LS('office'), ti: __LS('tier1'), z: __LS('cbd'), o: __LS('you'), x: L ? L.x : 78.8, y: L ? L.y : 53.2, v: price, cap: 5.25, occ: 0, ph: __LS('supertower'), noi: 0.01,
      story: __LS('Williams’s tower, Sebastian’s vision. ') + plan(t.size).floors + __LS(' floors on the Fifth Street lot.') };
    const p = Properties.fromMaster(M, true);
    Object.assign(p, { purchasePrice: price, currentValue: price, baseValue: price, underConstruction: true, constructionType: __LS('tower'), constructionQuartersLeft: 999,
                       occupancy: 0, annualNOI: 0, storyLock: true, askingPrice: null, quarterOwned: 0, capexReserve: 0, vb: null });
    GameState.portfolio.push(p);
    GameState.devLots = (GameState.devLots || []).filter(l => l.id !== LOT);
    cash(-price); t.cost = price; t.plotPaid = price; t.stage = __LS('finance');
    note(__LS('Bought the Fifth Street lot for ') + money(price) + '.');
  }

  // -- Act 3: the money -----------------------------------------------------------
  function finance(kind) {
    const t = T(), P = plan(t.size), G = GameState, f = t.f || 1;
    t.fin = kind; t.build = P.build; t.qLeft = 10; t.qTotal = 10; t.extra = 0; t.stage = __LS('build'); t.buildQ0 = tq();
    if (kind === 'loan') {
      t.loanMax = fmt(P.build * 0.625);
      G.debtTranches.push({ id: __LS('tower_loan'), amount: 0, rate: fmt((G.market.baseInterestRate || 3) + 3), maturityQuarter: G.meta.quarter, maturityYear: G.meta.year + 25,
                            quartersUntilMaturity: 100, label: NAME + __LS(' construction loan (floating)'), unsecured: false });
      return __LS('The bank will lend up to ') + money(t.loanMax) + __LS(', drawn as we build, at the base rate +3%.');
    }
    if (kind === 'pref') {
      const amt = Math.min(fmt(90 * f), Financials.prefRoom()), r = Financials.issuePreferredFor(amt, NAME);
      t.prefAmt = amt;
      return r.message;
    }
    if (kind === 'equity') {
      const want = fmt(80 * f), n = fmt(Math.min(G.company.sharesOutstanding * 0.2, want / G.company.sharePrice));
      const r = Financials.issueEquity(n);
      return r.message;
    }
    if (kind === 'jv') {
      t.jv = 0.49; cash(fmt(t.plotPaid * 0.49)); t.cost = fmt(t.plotPaid * 0.51);
      const p = tower(); if (p) { p.currentValue = fmt(p.currentValue * 0.51); p.baseValue = p.currentValue; p.purchasePrice = p.currentValue; }
      remember(__LS('williams'), -1, __LS('half his tower belongs to Norwegians')); remember(__LS('okafor'), 1, __LS('a partner shares the risk'));
      return __LS('Fjordhavn owns 49% and pays 49% of every bill. They repaid 49% of the lot: ') + money(t.plotPaid * 0.49) + '.';
    }
    return '';
  }

  // -- Act 4: construction --------------------------------------------------------
  function build(out) {
    const t = T(), p = tower(), G = GameState;
    if (!p) { t.stage = __LS('sold'); return; }
    if (t.paused > 0) { t.paused--; out.push({ text: NAME + __LS(': works paused (') + t.paused + __LS(' more quarter') + (t.paused === 1 ? '' : 's') + ').' }); return; }
    const draw = fmt((t.build / t.qTotal + (t.extra || 0) / Math.max(1, t.qLeft)) * shareOf());
    if (t.extra) t.extra = fmt(t.extra - t.extra / Math.max(1, t.qLeft));
    let fromLoan = 0;
    if (t.fin === 'loan') {
      const tr = G.debtTranches.find(x => x.id === 'tower_loan');
      if (tr) { fromLoan = fmt(Math.min(draw * 0.625, Math.max(0, t.loanMax - tr.amount))); tr.amount = fmt(tr.amount + fromLoan); tr.rate = fmt((G.market.baseInterestRate || 3) + 3); }
    }
    cash(-(draw - fromLoan));
    p.currentValue = fmt(p.currentValue + draw); p.baseValue = p.currentValue; p.purchasePrice = p.currentValue; t.cost = fmt(t.cost + draw);
    t.qLeft--;
    if (t.qLeft === 5 && !t.overrunDone && !Story.S().due) { t.overrunDone = true; Story.S().due = __LS('tower_overrun'); }
    if (t.qLeft <= 0) complete(out);
  }

  // -- Act 5: completion ------------------------------------------------------------
  function complete(out) {
    const t = T(), p = tower(), G = GameState, P = plan(t.size), ph = window.Arc && Arc.phase ? Arc.phase() : '';
    const odds = (ph === 'crisis' || ph === 'aftershock') ? 0.45 : 0.30;
    t.road = t.forceRoad || (rnd() < odds ? 'A' : 'B');
    const A = t.road === 'A';
    if (A) {                                           // the city's pandemic, then the tower's own hit
      const ev = window.Events && Events.EVENT_CATALOGUE && Events.EVENT_CATALOGUE.find(e => e.id === 'pandemic_shock');
      if (ev) { try { const r = ev.apply(); if (r) out.push({ good: false, text: r.headline + ': ' + r.impact, w: 10 }); } catch (e) {} }
      if (window.Directors && Directors.shock) Directors.shock(__LS('the pandemic hit us all'));   // round 35
    }
    // round 33: the city's floors (mayor.js), pre-let at the city's rent; government tenants move in pandemic or not
    const city = t.city && !t.city.applied ? t.city : null;
    const occ = Math.min(0.95, (A ? (t.calder ? 0.55 : 0.40) : (t.calder ? 0.80 : 0.70)) + (city ? city.share : 0));
    const rentFull = fmt(P.rentFull * (t.calder ? 0.96 : 1) * shareOf() * (city ? 1 + city.share * (city.mult - 1) : 1));
    if (city) city.applied = true;
    const value = fmt(rentFull * occ / (A ? 0.07 : 0.0625) * (t.loungeCut ? 0.96 : 1));
    Object.assign(p, { underConstruction: false, constructionType: null, constructionQuartersLeft: 0, occupancy: occ, annualNOI: rentFull, vb: null, quarterOwned: 0 });
    t.impair = fmt(Math.max(0, p.currentValue - value)); t.impairQ = tq();
    if (window.IndexFund) IndexFund.writeDown(t.impair);
    p.currentValue = value; p.baseValue = value;
    // the construction loan becomes bonds, at whatever rates are now
    if (t.fin === 'loan') {
      const tr = G.debtTranches.find(x => x.id === 'tower_loan');
      if (tr) { tr.rate = fmt(Market.getCurrentBorrowingRate() + (A ? 1.5 : 0.5)); tr.quartersUntilMaturity = 20; tr.maturityYear = G.meta.year + 5; tr.label = NAME + __LS(' bonds (refinanced, ') + tr.rate + '%)'; tr.id = __LS('tower_bonds'); }
    }
    if (A && window.Directors) Directors.repChange(__LS('williams'), -30, __LS('the empty tower'));
    t.stage = __LS('open'); t.openQ = tq();
    Story.S().due = Story.S().due || __LS('tower_open');
    note(__LS('Completed. Road ') + t.road + '.');
  }

  /* Act 5 aftermath: occupancy follows the path chosen at the meeting. */
  function leaseUp(out) {
    const t = T(), p = tower();
    if (!p) { t.stage = __LS('sold'); return; }
    const cs = t.city ? t.city.share : 0, ok = t.success || cs > 0;          // round 33: with the city in, the tower can fill
    const A = t.road === 'A', top = Math.min(0.96, (A ? 0.70 : ok ? 0.93 : 0.78) + (ok && !A ? 0 : cs)), step = A ? 0.015 : ok ? 0.025 : 0.01;
    if (p.occupancy < top) p.occupancy = Math.min(top, fmt(p.occupancy + step));
    if (!A && ok && p.occupancy >= 0.90 && !t.trophy) {
      t.trophy = true; t.stage = __LS('trophy'); t.ending = __LS('trophy'); p.storyLock = false;
      p.currentValue = fmt(noiAt(p.annualNOI, p.occupancy) / 0.0525); p.baseValue = p.currentValue; p.vb = null;
      remember(__LS('williams'), 1.5, __LS('the tower is full')); remember(__LS('chen'), 1, __LS('the tower is a trophy'));
      out.push({ good: true, text: NAME + __LS(' is ') + pc(p.occupancy) + __LS(' let: a trophy tower, now valued at ') + money(p.currentValue) + '.', w: 10 });
      say(NORA, __LS('Reporter, ') + PAPER, NAME + __LS(' is full'), __LS('The Ledger: "Riverton’s skyline finally has a landmark people want to work in." ') + NAME + __LS(' is ') + pc(p.occupancy) + __LS(' let and valued at ') + money(p.currentValue) + '.', FACE(__LS('journalist')));
    }
  }
  function convert(out) {
    const t = T(), p = tower();
    if (!p) { t.stage = __LS('sold'); return; }
    t.convQ--;
    if (t.convQ > 0) return;
    const f = t.f || 1;
    Object.assign(p, { underConstruction: false, constructionType: null, sector: __LS('multifamily'), label: __LS('Apartments'), occupancy: 0.75, annualNOI: fmt(10.5 * f * (t.size === 'small' ? 0.63 : 1) * shareOf()), vb: null, storyLock: false });
    p.currentValue = fmt(noiAt(p.annualNOI, 0.75) / 0.055); p.baseValue = p.currentValue;
    t.stage = __LS('converted'); t.ending = __LS('apartments');
    out.push({ good: true, text: NAME + __LS(' reopens as apartments: 75% let, valued at ') + money(p.currentValue) + '.', w: 8 });
  }

  // ============================================================================
  // THE CARDS
  // ============================================================================
  const spendable = () => (window.Revolver && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash;
  const CARDS = [
    { id: __LS('tower_plot'), system: true, story: true,
      build() {
        const t = T(); if (t.stage !== 'plot') return null;
        const P = plan(t.size), war = warOn(), price = fmt(P.plot * (war ? 1.1 : 1));
        return { title: __LS('The Fifth Street lot goes to auction'), from: SEBN + ', ' + SEBR, face: SEB.face,
          body: __LS('"The city is auctioning the Fifth Street lot next week. This is where Celestial Heights stands. I have already ordered the groundbreaking shovel (gold)."') +
                nums([[__LS('Price'), money(P.plot) + (war ? __LS(' (Kessler is bidding too: ') + money(price) + __LS(' to beat him)') : '')], [__LS('Then'), __LS('construction ') + money(P.build) + __LS(' over 10 quarters')], [__LS('Your cash plus credit line'), money(spendable())]]) +
                voice(__LS('okafor'), __LS('"Once we own the dirt, there is no going back."')),
          choices: [
            { label: __LS('Buy it: ') + money(price), check: () => spendable() >= price, checkMsg: __LS('Not enough cash plus credit line'),
              apply() { buyLot(price); return __LS('The Fifth Street lot is ours. Sebastian posed with the gold shovel.'); } },
            ...(war ? [{ label: __LS('Make the land office "lose" Kessler’s bid: ') + money(P.plot) + __LS(' (1 political capital)'), detail: __LS('Tex or Chen makes a call.'), costType: __LS('capital'), cost: 1, check: () => spendable() >= P.plot && cap() >= 1, checkMsg: __LS('Needs 1 political capital and the cash'),
              apply() { spendPC(1); buyLot(P.plot); if (window.War) War.W().log.push({ q: tq(), t: __LS('Beat Kessler to the Fifth Street lot.') }); return __LS('Kessler’s bid arrived "after the deadline". The lot is ours.'); } }] : []),
            { label: __LS('Not this year'), detail: __LS('The lot waits for next year’s auction. Williams −0.5.'),   /* round 46: it came back every quarter and crowded out every other card */
              apply() { t.plotQ = tq() + 4; remember(__LS('williams'), -0.5, __LS('you delayed his tower')); return __LS('Postponed. Williams asked twice why.'); } },
          ] };
      } },
    { id: __LS('tower_finance'), system: true, story: true,
      build() {
        const t = T(); if (t.stage !== 'finance') return null;
        const P = plan(t.size), f = t.f || 1, cfo = window.Staff && Staff.hasRole && Staff.hasRole(__LS('cfo'));
        const navPS = GameState.ratios.navPerShare || 0, pnav = navPS > 0 ? GameState.company.sharePrice / navPS : 1;
        const eqDone = GameState.company.equityIssuanceYear === GameState.meta.year;
        return { title: __LS('How do we pay for ') + NAME + '?', from: cfo ? Staff.getStaff(__LS('cfo')).name + __LS(', CFO') : __LS('Jenkins, Chief of Staff'), face: cfo ? null : FACE(__LS('jenkins')),
          body: __LS('Construction starts as soon as the money is in place: ') + money(P.build) + __LS(' over 10 quarters. Pick one package for about half of it; the rest comes from our cash, bonds and credit line as usual.') +
                nums([[__LS('Each quarter'), __LS('about ') + money(P.build / 10) + __LS(' of building bills')], [__LS('Your cash plus credit line'), money(spendable())], [__LS('Debt / assets now'), Math.round((GameState.ratios.debtToAssets || 0) * 100) + '%'], [__LS('Share price / NAV'), Math.round(pnav * 100) + '%']]) +
                voice(__LS('okafor'), __LS('"Whatever we choose, nothing comes back for three years."')) + voice(__LS('petrova'), __LS('"No new shares below NAV. Please."')),
          choices: [
            { label: __LS('Construction loan: up to ') + money(P.build * 0.625), detail: __LS('From a bank, drawn as we build. Floating: base rate +3% (now ') + ((GameState.market.baseInterestRate || 3) + 3).toFixed(1) + __LS('%). At completion it becomes bonds at whatever rates are then. Counts as debt for your covenant. Chen +0.5.'),
              apply() { const m = finance(__LS('loan')); remember(__LS('chen'), 0.5, __LS('the construction loan')); return m; } },
            { label: __LS('Preferred shares: ') + money(Math.min(90 * f, Financials.prefRoom())) + __LS(' at ') + (Financials.prefRate() * 100).toFixed(2) + '%', detail: __LS('The board approves them for the tower only. Not debt: no covenant, no rating hit. ') + money(Math.min(90 * f, Financials.prefRoom()) * Financials.prefRate()) + __LS(' a year to the preferred holders from day one, before any common dividend, while the tower earns nothing. Fixed at the base rate + our spread + 2.5%, callable after 5 years. Okafor and Petrova can live with it.'),
              check: () => Financials.prefBoardOK() && Financials.prefRoom() >= 5, checkMsg: Financials.prefBoardOK() ? __LS('Preferred shares are capped at 30% of total assets') : __LS('The Chairman will not approve it while the board is this unhappy'),
              apply() { const m = finance(__LS('pref')); remember(__LS('okafor'), 0.5, __LS('no new debt for the tower')); remember(__LS('petrova'), 0.5, __LS('no new common shares')); return m; } },
            { label: __LS('New common shares: about ') + money(Math.min(80 * f, GameState.company.sharesOutstanding * 0.2 * GameState.company.sharePrice)), detail: __LS('At ') + Math.round(pnav * 100) + __LS('% of NAV (the normal rules: ') + (pnav >= 1 ? __LS('cheap above NAV') : pnav >= 0.8 ? __LS('a moderate discount') : __LS('a harsh discount')) + '). ' + (pnav < 1 ? __LS('Petrova −2.') : ''),
              check: () => !eqDone, checkMsg: __LS('Already sold shares this year'),
              apply() { const m = finance(__LS('equity')); if (pnav < 1) remember(__LS('petrova'), -2, __LS('new shares below NAV for the tower')); return m; } },
            { label: __LS('A partner: Fjordhavn takes 49%'), detail: __LS('The Norwegian pension fund pays 49% of everything, including the lot (') + money(t.plotPaid * 0.49) + __LS(' back now), and owns 49% of the rent and the value. Okafor +1, Williams −1 ("half my tower belongs to Norwegians").'),
              apply() { return finance(__LS('jv')); } },
          ] };
      } },
    { id: __LS('tower_overrun'), system: true, story: true,
      build() {
        const t = T(); if (t.stage !== 'build') return null;
        const over = fmt(t.build * 0.12 * (1 - (window.Agents ? Agents.strength(__LS('tower')) : 0))), mine = fmt(over * shareOf());
        return { title: NAME + __LS(': steel and lifts 12% over budget'), from: __LS('Brightline Construction'), face: null,
          body: __LS('Our contractor writes: steel prices and the lift contract have gone up. The tower will cost ') + money(over) + __LS(' more') + (t.jv ? ' (' + money(mine) + __LS(' our share)') : '') + __LS('. Five quarters of work are left.') +
                voice(__LS('williams'), __LS('"Pay it. One does not build a landmark on a budget."')) + voice(lead(__LS('okafor'), __LS('petrova')), __LS('"Cut the sky lounge. Nobody signs a lease for a lounge."')),
          choices: [
            { label: __LS('Pay it: ') + money(mine), detail: __LS('Spread over the remaining five quarters. Williams +0.5.'), apply() { t.extra = over; remember(__LS('williams'), 0.5, __LS('you paid for his tower')); return __LS('Brightline thanks you for your understanding.'); } },
            { label: __LS('Cut the sky lounge'), detail: __LS('Cost back to plan. The tower is worth about 4% less when finished. Williams −1, and Sebastian sulks for a year.'), apply() { t.loungeCut = true; t.sebNext = tq() + 4; remember(__LS('williams'), -1, __LS('you cut the sky lounge')); return __LS('The sky lounge is now "a future amenity space". Sebastian did not come to work on Monday.'); } },
            { label: __LS('Pause for two quarters and renegotiate'), detail: __LS('The overrun halves (') + money(mine / 2) + __LS('); the tower opens two quarters later.'), apply() { t.extra = fmt(over / 2); t.paused = 2; return __LS('Works paused. Brightline is "disappointed but flexible".'); } },
          ] };
      } },
    { id: __LS('tower_open'), system: true, story: true,
      build() {
        const t = T(), p = tower(); if (!p || t.stage !== 'open') return null;
        const A = t.road === 'A', loss = t.impair || 0;
        return { title: A ? NAME + __LS(' opens into a pandemic') : NAME + __LS(' opens: ') + pc(p.occupancy) + __LS(' let'), from: NORA + ', ' + PAPER, face: FACE(__LS('journalist')),
          body: (A ? __LS('The ribbon was cut in an empty lobby. A pandemic was declared the same month, and offices nobody has moved into yet are the first to be abandoned. ') + NAME + __LS(' is ') + pc(p.occupancy) + __LS(' let. Buyers now price empty offices at a 7% yield.')
                   : __LS('A big opening: the mayor, a string quartet, Sebastian in a white suit. But the tower is ') + pc(p.occupancy) + __LS(' let, and buyers will not pay a trophy price for a tower that is not full: a 6.25% yield.')) +
                nums([[__LS('Cost'), money(t.cost)], [__LS('Valued at'), money(p.currentValue)], [__LS('Written down'), money(loss)], [__LS('Rent after costs now'), money(noiAt(p.annualNOI, p.occupancy)) + __LS(' a year (') + money(noiAt(p.annualNOI, 0.92)) + __LS(' when 92% let)')]]) +
                (A ? voice(lead(__LS('okafor'), __LS('petrova')), __LS('"It is in the minutes from Year 9."')) : voice(lead(__LS('chen'), __LS('williams')), __LS('"Give it two years."'))) +
                __LS('<div class="dv-nums">The board decides what to do with it at the next meeting.</div>'),
          choices: [{ label: __LS('Understood'), apply() { return __LS('The board will take it up at the meeting.'); } }] };
      } },
  ];
  /* round 17: every big cheque can be paid with preferred shares (financials.js prefChoice) */
  const withPref = (c, amt) => { const b = c.build; c.build = function () { const k = b.apply(this, arguments);
    if (k && k.choices && k.choices[0] && window.Financials && Financials.prefChoice) { const a = amt(); if (a > 0) { const pc = Financials.prefChoice(k.choices[0], a, { why: k.title }); k.choices.splice(1, 0, pc); if (Financials.splitChoice) k.choices.splice(2, 0, Financials.splitChoice(k.choices[0], a, { why: k.title }));   /* round 27: or split it */ k.body = (k.body || '') + Financials.prefDebateHTML(pc.rate); } } return k; }; };
  CARDS.forEach(c => { if (c.id === 'tower_plot') withPref(c, () => { const t = T(); return t.size ? plan(t.size).plot * (warOn() ? 1.1 : 1) : 0; }); });
  if (window.World && World.DECISIONS) CARDS.forEach(c => { if (!World.DECISIONS.some(d => d.id === c.id)) World.DECISIONS.push(c); });

  /* The ending card (ending.js). */
  function ending() {
    const t = T();
    if (t.ending) return t.ending;
    if (t.stage === 'held' || t.stage === 'open') return t.road === 'A' ? __LS('ghost') : __LS('fine');
    if (t.stage === 'build' || t.stage === 'finance' || t.stage === 'plot' && tower()) return __LS('unfinished');
    if (t.stage === 'convert') return __LS('apartments');
    return __LS('none');
  }
  /* Williams votes against you the year after you refuse his tower. */
  const williamsAgainst = () => !!T().williamsAgainst && T().williamsAgainst === GameState.meta.year;

  function debug(o) { Object.assign(T(), o || {}); return T(); }

  return { T, agenda, noiAt, processQuarter, ending, plan, williamsAgainst, debug, successionItem, tower };
})();
