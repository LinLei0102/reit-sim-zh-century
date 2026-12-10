/* ============================================================================
   ending.js — THE ENDING, like a visual novel (round 14).

   When the run ends (fired, taken over, defaulted, or at REIT_MOD.maxYears —
   100 in the MOD build, 15 in the original), a short
   sequence plays before the score screen:
     1. YOUR ENDING: one big image and a few lines, the first that applies:
        shown the door · the prey · the receivers · the clean exit ·
        the emperor · divine status · the builder · the rich survivor ·
        the caretaker
     2. WHAT BECAME OF THEM: one card each, from the decisions you made:
        Bob Harlow, Brett Kessler, Celestial Heights, Williams and Sebastian,
        the index, your board (faces then and now), and you.
   The text states facts, never verdicts (design doc: complicity, not satire).

   Images: assets/endings/<key>.jpg. Until a file exists the card falls back
   to an existing photo or portrait, then to a plain panel naming the file it
   wants (ENDING_IMAGE_PROMPTS.md has a prompt for each).
   ========================================================================== */

window.Ending = (() => {

  const fmt = n => Math.round(n * 100) / 100;
  const money = n => '$' + Math.abs(n).toFixed(1) + 'M';
  const pctA = n => (n >= 0 ? '' : '−') + Math.abs(n * 100).toFixed(1) + '%';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': __LS('&amp;'), '<': __LS('&lt;'), '>': __LS('&gt;'), '"': __LS('&quot;') })[c]);
  const has = id => window.Directors && Directors.has(id);
  const nm = id => window.Directors ? Directors.name(id).replace(/^(Chairman|Chair|Director) /, '') : id;
  const FACE = k => 'assets/faces/' + k + __LS('.jpg');
  const RICH = 18;                                     // $M of your own: "rich"
  const DIVINE_W = 25, DIVINE_GAP = 0.02;              // divine: $25M+ AND 2+ points a year over the rivals AND not on probation
  /* MOD「百年长局」: the run is REIT_MOD.maxYears long, so the prose takes its
     length from the mod instead of hard-coding "Fifteen years". */
  const MODY = () => (window.Mod ? Mod.yearsUpper() : __LS('Fifteen years'));

  /* -- the facts ---------------------------------------------------------------- */
  function facts() {
    const G = GameState, years = Math.max(0.25, (G.meta.totalQuarters || 0) / 4);
    const p0 = G._p0 || (G.history && G.history[0] && G.history[0].sharePrice) || G.company.sharePrice;
    const divs = (G.history || []).reduce((a, h) => a + (h.dividendPerShare || 0), 0);
    const tsr = p0 ? (G.company.sharePrice + divs) / p0 - 1 : 0;
    const ann = r => Math.pow(Math.max(0.0001, 1 + r), 1 / years) - 1;
    let rivals = null;
    try { const L = Rivals.league(4).filter(r => r.key !== 'you'); if (L.length) rivals = L.reduce((a, r) => a + r.since, 0) / L.length; } catch (e) {}
    const w = window.Pay ? Pay.wealth() : { total: 0, forfeited: 0 };
    return { years, tsr, tsrA: ann(tsr), rivals, rivalsA: rivals == null ? null : ann(rivals), beat: rivals == null ? tsr > 0 : tsr > rivals, wealth: w.total, forfeited: w.forfeited || 0 };
  }

  /* -- 1. your ending ------------------------------------------------------------- */
  function kind() {
    const G = GameState, why = G.meta.gameOverReason || '';
    if (window.War && War.W().ending === 'prey') return __LS('prey');
    if (/voted .* to remove you|board voted/i.test(why)) return __LS('fired');
    if (/administrators|defaulted|owes more than it owns/i.test(why)) return __LS('receivers');
    if (G.meta.resigned) return __LS('exit');
    const f = facts();
    if (G.board.chair === 'you') return __LS('emperor');
    if (f.beat && f.wealth >= DIVINE_W && (f.rivalsA == null || f.tsrA - f.rivalsA >= DIVINE_GAP) && !G.board.probation) return __LS('divine');

    /* MOD「百年长局」：四个只在长局里成立的结局。短局（maxYears < 40）根本进不来，
       15 年制仍然走下面的 builder / rich / caretaker。判定顺序＝从稀有到常见。 */
    if (window.Mod && Mod.maxYears && Mod.maxYears() >= 40) {
      const q = G.meta.totalQuarters || 0;
      const props = (G.portfolio || []).length;
      const assets = (G.balance && G.balance.totalAssets) || 0;
      const sold = (G.board.brain || {}).soldN || 0;

      /* 指数状态：原作 listing.js 的 tests 一年跑两次，玩家可能完全没走"指数长征"那三张牌
         就被动进了成分——那就该认这条结局。持续在成分里满 8 年、且从没被剔除才算数。 */
      let inIdx = false, idxYears = 0, idxDropped = 0;
      try {
        const x = (window.IndexFund && IndexFund.X) ? IndexFund.X() : null;
        if (x) {
          inIdx = x.stage === 'in';
          const tqNow = (G.meta.year - 1) * 4 + G.meta.quarter;
          idxYears = x.inQ ? (tqNow - x.inQ) / 4 : 0;
          idxDropped = x.dropped || 0;
        }
      } catch (e) {}

      /* 顺序＝从稀有到常见。原来 century_ceo 在最前面，q>=396 几乎总成立，
         等于把另外三个结局全挡住了——现在改成"规模 → 指数 → 清算 → 坐满"。 */
      if (props >= 10 && assets >= 1200) return __LS('dynasty');
      if (inIdx && !idxDropped && idxYears >= 8) return __LS('index_prince');
      if (sold >= 8 && props <= 4) return __LS('liquidator');
      if (q >= 396 && !G.board.probation) return __LS('century_ceo');
    }

    if (f.beat) return __LS('builder');
    if (f.wealth >= RICH) return __LS('rich');
    return __LS('caretaker');
  }
  function mainCard() {
    const G = GameState, f = facts(), k = kind(), co = G.company.name;
    const ret = __LS('Shareholders made ') + pctA(f.tsrA) + __LS(' a year') + (f.rivalsA != null ? __LS('; the rivals made ') + pctA(f.rivalsA) + '.' : '.');
    const you = __LS('You made ') + money(f.wealth) + (f.forfeited ? __LS(', and left ') + money(f.forfeited) + __LS(' of unvested shares behind.') : '.');
    const yrs = Math.round(f.years * 4) / 4, Y = yrs === 1 ? __LS('one year') : (Number.isInteger(yrs) ? yrs : yrs.toFixed(1)) + __LS(' years');
    const T = {
      fired:     [__LS('Shown the door'), [Y + __LS(' as CEO of ') + co + __LS('. The board voted you out.'), ret, you, __LS('Security walked you to the lift. Jenkins carried the box.')]],
      prey:      [__LS('The prey'), [__LS('Rennick Capital took over ') + co + __LS(' after ') + Y + '.', __LS('Brett Kessler kept the buildings and moved into your office.'), ret, you]],
      receivers: [__LS('The receivers'), [Y + '. ' + co + __LS(' owed more than it owned, and the lenders took the keys.'), ret, you, __LS('The administrators changed the locks on a Tuesday.')]],
      exit:      [__LS('The clean exit'), [__LS('You resigned after ') + Y + __LS(' and walked out with what had vested.'), ret, you]],
      emperor:   [__LS('The emperor'), [MODY() + __UN('. You ended them as chairman and CEO of ', '。你以董事长兼 CEO 的身份结束这段任期，执掌 ') + co + __UN(', setting the agenda of the board that set your pay.', '——议程由你定，包括你自己的薪酬。'), ret, you]],
      divine:    [__LS('Divine status'), [MODY() + __UN(' as CEO of ', '，执掌 ') + co + __UN('.', ' 的首席执行官。'), ret, you, __LS('The portrait in the lobby is yours now.')]],
      builder:   [__LS('The builder'), [MODY() + __UN(' as CEO of ', '，执掌 ') + co + __UN(', ', '，离任时公司名下有 ') + G.portfolio.length + __UN(' buildings at the end.', ' 栋楼。'), ret, you]],
      rich:      [__LS('The rich survivor'), [MODY() + __UN(' as CEO of ', '，执掌 ') + co + __UN('.', '。'), ret, you]],
      caretaker: [__LS('The caretaker'), [MODY() + __UN(' as CEO of ', '，执掌 ') + co + __UN('. The lights stayed on.', '。灯一直亮着。'), ret, you]],
      century_ceo: [__UN('The century CEO', '世纪 CEO'), [MODY() + __UN(' as CEO of ', '，执掌 ') + co + __UN('. Nobody else in Riverton has held the chair this long.', '。Riverton 没有第二个人坐这把椅子这么久。'), ret, you,
                     __UN('The board stopped asking whether you would last. It started asking what you would do next.', '董事会早就不再问你撑不撑得住，开始问下一步做什么。')]],
      dynasty:     [__UN('The dynasty builder', '王朝建造者'), [MODY() + __UN(' as CEO of ', '，执掌 ') + co + __UN(', ', '，期末 ') + G.portfolio.length + __UN(' buildings and ', ' 栋楼、') + money((G.balance && G.balance.totalAssets) || 0) + __UN(' of assets at the end.', ' 资产。'), ret, you,
                     __UN('The portfolio is a city within the city now.', '这个组合如今是城中之城。')]],
      index_prince:[__UN('The index darling', '指数宠儿'), [MODY() + __UN(' as CEO of ', '，执掌 ') + co + __UN('. The index funds own it, and they vote with you.', '。指数基金持有它，而且投票站你这边。'), ret, you,
                     __UN('A passive fund with 4% of you has more patience than any board.', '一个拿着你 4% 的被动基金，比任何董事会都有耐心。')]],
      liquidator:  [__UN('The liquidator', '清算者'), [MODY() + __UN(' as CEO of ', '，执掌 ') + co + __UN('. You sold most of it and kept the lights on.', '。你卖掉了大半，却把灯留着。'), ret, you,
                     __UN('What is left is smaller, and owed to nobody.', '剩下的更小，但谁的都不欠。')]],
    }[k];
    // MOD: one line for the century itself (number of crises, the length of it)
    if (window.Mod && Mod.centuryNote) { const cn = Mod.centuryNote(); if (cn) T[1].push(cn); }
    // round 21: the liquidator. Facts only: what you sold, what was left.
    const br = G.board.brain || {}, boughtN = (br.buys || []).reduce((t, x) => t + x.n, 0);
    if ((br.soldN || 0) >= 4 && br.soldN > boughtN)
      T[1].splice(1, 0, __LS('You sold ') + br.soldN + __LS(' buildings for ') + money(br.soldV || 0) + __LS(' and bought ') + boughtN + __LS('. The company owned ') + G.portfolio.length + __LS(' at the end.'));
    const fall = { fired: FACE(__LS('williams')), prey: FACE(__LS('ceo_ren')), receivers: 'assets/photos/office_tier2_a.jpg', emperor: 'assets/board/boardroom2.png', divine: 'assets/board/boardroom2.png', builder: 'assets/photos/supertower.jpg', rich: 'assets/photos/multifamily_tier1_a.jpg', caretaker: 'assets/photos/office_suburban_a.jpg', exit: 'assets/photos/office_tier1_a.jpg',
                 century_ceo: 'assets/photos/supertower.jpg', dynasty: 'assets/photos/office_tier1_a.jpg',
                 index_prince: 'assets/board/boardroom2.png', liquidator: 'assets/photos/office_suburban_a.jpg' }[k];
    // round 29: two pictures for being fired; the company name picks one, so a run always shows the same
    const key = k === 'fired' && [...String(co)].reduce((a, c) => a + c.charCodeAt(0), 0) % 2 ? __LS('ending_fired2') : __LS('ending_') + k;
    return { key, fallback: fall, label: __LS('Your ending'), title: T[0], lines: T[1], big: true };
  }

  /* -- 2. what became of them ------------------------------------------------------ */
  function cards() {
    const out = [], G = GameState;
    // Bob Harlow
    const h = window.Story && Story.H ? Story.H() : null;
    if (h && h.stage !== 'wait') {
      const r = h.result, dcMine = (G.portfolio || []).some(p => p.id === 'ind_hdc'), sold = !!h.yachtSold;   // round 36: you made Bob sell the yacht
      const v = (r === 'healthy' || r === 'survived' || r === 'repaid') ? [__LS('harlow_thriving'), __LS('Harlow Grocers runs 140 stores now.') + (sold ? __LS(' Bob never got over selling the yacht.') : __LS(' Bob still has the yacht.')), sold ? __LS('There is a photo of it in every store.') : __LS('He sends a card every Christmas. It is always late.')]
              : r === 'refinanced' ? [__LS('harlow_cold'), __LS('Bob refinanced with another lender and repaid us in full.'), __LS('He never called again.')]
              : r === 'partial' ? [__LS('harlow_cold2'), __LS('Harlow sold six stores to repay most of what it owed.'), __LS('Bob runs what is left, from a smaller office.')]
              : r === 'bust' ? (sold ? [__LS('harlow_cold'), __LS('Harlow Grocers went bankrupt anyway. Bob had already sold the yacht to pay us back.'), __LS('Bob consults for grocery chains now. His first slide is about leverage.')]
                                     : [__LS('harlow_bust'), __LS('Harlow Grocers went bankrupt. The yacht was sold at auction.'), __LS('Bob consults for grocery chains now. His first slide is about leverage.')])
              // round 35: the rescues
              : r === 'bust_williams' ? [__LS('harlow_bust'), __LS('Harlow Grocers went bankrupt. Williams found a new grocer for the centre in a week.'), __LS('Hassan took the blame and left the board. Bob consults for grocery chains now.')]
              : r === 'bust_cfo' ? [__LS('harlow_bust'), __LS('Harlow Grocers went bankrupt. Your CFO refinanced everything and sold the trucks.'), __LS('Bob consults for grocery chains now. His first slide is about leverage.')]
              : r === 'family' ? [__LS('harlow_family'), __LS('Harlow Grocers is Family Groceries now, run by Gary. Your stake pays every year.'), __LS('Gary\u2019s face is on every apron. Bob shops there on Sundays.')]
              : r === 'turnaround' ? [__LS('harlow_thriving'), __LS('The turnaround worked. Harlow Grocers is smaller, profitable, and 70% yours.'), __LS('Bob was offered a consultancy. He declined, then asked if the offer still stood.')]
              : r === 'turnaround_failed' ? [__LS('harlow_bust'), __LS('The turnaround failed and the stores closed for good.'), __LS('Bob consults for grocery chains now. His first slide is about leverage.')]
              : !dcMine && !h.loan ? [__LS('harlow_never'), __LS('You never did business with Bob Harlow.'), __LS('Harlow Grocers was bought by a national chain in the end.')]
              : [__LS('harlow_thriving'), __LS('Harlow Grocers is still your tenant.'), __LS('Bob still calls Hassan on his birthday.')];
      if (sold && v[0] === 'harlow_bust') v[0] = __LS('harlow_cold');   // round 36: no yacht auction picture once the yacht is long gone
      out.push({ key: v[0], fallback: FACE(v[0] === 'harlow_family' ? __LS('gary') : __LS('bob')), label: v[0] === 'harlow_family' ? __LS('Bob Harlow and Gary') : __LS('Bob Harlow'), lines: [v[1], v[2]] });
    }
    // Brett Kessler
    if (window.War) {
      const w = War.W(), e = w.ending || (w.stage === 'crisis' || w.blocked ? __LS('siege') : w.stage === 'war' ? __LS('cold') : null);
      const K = { takeover: [__LS('kessler_golf'), __LS('Rennick Capital is part of ') + G.company.name + __LS('. Brett Kessler plays golf in Florida.'), __LS('He still says second place is the first loser. Nobody asks him who came first.')],
                  siege: [__LS('kessler_shadow'), __LS('Rennick survived, smaller, after every sale you blocked.'), __LS('Kessler runs it from one floor of the building he once wanted to buy from Jack.')],
                  truce: [__LS('kessler_truce'), __LS('Rennick and ') + G.company.name + __LS(' are still across the street from each other.'), __LS('Kessler and Williams have lunch twice a year.')],
                  prey: [__LS('kessler_prey'), __LS('Brett Kessler sits at your desk.'), __LS('He kept the plant in the corner. He watered it once.')],
                  none: [__LS('kessler_landlord'), __LS('Kessler bought Morrow Plaza from Jack, and much else.'), __LS('Rennick is Riverton’s biggest landlord.')],
                  cold: [__LS('kessler_cold'), __LS('The war with Rennick never ended. It just got quieter.'), __LS('Nora Whitlock still has both your numbers.')] }[e];
      if (K) out.push({ key: K[0], fallback: FACE(__LS('ceo_ren')), label: __LS('Brett Kessler'), lines: [K[1], K[2]] });
    }
    // Celestial Heights
    if (window.Tower) {
      const t = Tower.T(), e = Tower.ending(), p = Tower.tower();
      const C = { trophy: [__LS('tower_trophy'), __LS('Celestial Heights is full. It is the building on every postcard of Riverton.'), __LS('Williams’s name is on the lobby wall.')],
                  ghost: [__LS('tower_ghost'), __LS('Celestial Heights is still half empty. The Ledger calls it "the ghost tower".'), __LS('The sky lounge lights come on at night for nobody.')],
                  fine: [__LS('tower_fine'), __LS('Celestial Heights is ') + (p ? Math.round(p.occupancy * 100) : 75) + __LS('% let. A good building, not a landmark.'), __LS('Sebastian still calls it "the vision".')],
                  sold: [__LS('tower_sold'), __LS('Celestial Heights belongs to someone else now.'), (GameState.rivals && GameState.rivals.ren && !GameState.rivals.ren.gone) ? __LS('The new owner renamed it. Kessler\u2019s name is on the door now.') : __LS('The new owner renamed it.')],
                  apartments: [__LS('tower_apartments'), __LS('Celestial Heights is apartments now. Mostly let.'), __LS('The residents love the sky lounge.')],
                  never: [__LS('tower_carpark'), __LS('The Fifth Street lot is still a car park.'), __LS('Williams parks there on Tuesdays and looks up.')],
                  unfinished: [__LS('tower_crane'), __LS('Celestial Heights was still a building site when you left.'), __LS('Your successor will cut the ribbon.')] }[e];
      if (C) out.push({ key: C[0], fallback: e === 'never' ? 'assets/photos/land_downtown_a.jpg' : 'assets/photos/supertower.jpg', label: __LS('Celestial Heights'), lines: [C[1], C[2]] });
      // Williams and Sebastian
      if (t.seb || t.williamsGone) {
        const W = t.williamsGone === 'fell' ? [__LS('williams_fell'), __LS('Williams stepped down after the tower. Sebastian opened a nightclub in Dubai.'), __LS('It is called Celestial.')]
                : t.williamsGone ? [__LS('williams_honour'), __LS('Williams retired') + (t.williamsGone === 'honour' ? __LS(' with honour. His name is on the lobby wall of the tower.') : __LS('. He sails now.')), __LS('Sebastian left for "a project in Dubai".')]
                : [__LS('williams_honour'), __LS('Williams chaired the board to the end.'), __LS('Sebastian is still Chief Vision Officer. Nobody knows what he does.')];
        out.push({ key: W[0], fallback: FACE(__LS('williams')), label: __LS('Williams and Sebastian'), lines: [W[1], W[2]] });
      }
    }
    // Gary
    if (window.Gary && Gary.ending() !== 'none') {
      const g = Gary.S(), e = Gary.ending();
      const R = { dock: [__LS('gary_dock'), __LS('Gary sold Lakeside and bought a second lake house.'), __LS('You own a share of the dock.') + (g.sold ? __LS(' Your 40% came to ') + money(g.sold) + '.' : '')],
                  rennick: [__LS('gary_rennick'), __LS('Gary sold Lakeside to Rennick Capital.'), __LS('Kessler sent him a fruit basket. Gary still says it was the right call.')],
                  still: [__LS('gary_still'), __LS('Gary still manages your buildings.'), g.earned > 0 ? __LS('Your share of Lakeside paid you ') + money(g.earned) + '.' : __LS('The lake house is booked for August, as always.')],
                  thanksgiving: [__LS('gary_thanksgiving'), __LS('You have not been invited to Thanksgiving since Year ') + (g.endedYear || '') + '.', __LS('Gary tells the story every year, to everyone else.')],
                  notfamily: [__LS('gary_never'), __LS('The board turned Gary down. He went back to running the family scrap yard.'), __LS('He still says the board "is not family".')],
                  never: [__LS('gary_never'), __LS('Gary never got the contract. He runs the family scrap yard now.'), __LS('He still brings it up, usually over the noise of the crusher.')] }[e];
      if (R) out.push({ key: R[0], fallback: FACE(__LS('gary')), label: __LS('Gary, your brother-in-law'), lines: [R[1], R[2]] });
    }
    // round 30: the old yard (gary.js)
    if (window.Gary && Gary.yardEnding && Gary.yardEnding()) {
      const e = Gary.yardEnding(), y = Gary.Y();
      out.push({ key: __LS('yard_') + e, fallback: 'assets/photos/industrial_riverside_salvage.jpg', label: __LS('The old yard'),
        lines: e === 'exposed' ? [__LS('The Ledger ran "The CEO\u2019s scrap yard" on page one.'), __LS('Riverside Salvage still pays the rent. Petrova still brings it up.')]
                               : [__LS('Riverside Salvage still leases the old yard from ') + G.company.name + '.', __LS('Your half of the premium came to ') + money(y.mine || 0) + __LS('. Gary calls it "our little arrangement".')] });
    }
    // Eleanor and Port Logistics
    if (window.Port && Port.ending() !== 'none') {
      const e = Port.ending(), pp = Port.P(), own = (G.portfolio || []).some(b => b.id === 'ind_02');
      const L = own && (e === 'owned' || e === 'won' || e === 'settled' || e === 'blamed') ? [__LS('eleanor_card'), __LS('Eleanor sends a Christmas card every year. It always has a fire extinguisher on it.'), e === 'owned' ? __LS('Atlas Cold Chain still pays the rent on time, every quarter.') : __LS('Port Logistics is yours. The lawsuit is a framed copy in your drawer.')]
              : e === 'lost' ? [__LS('eleanor_ruling'), __LS('Eleanor framed the court ruling. It hangs in Wexmoor\u2019s lobby.'), __LS('Mayor Kowalczyk did not run again.')]
              : e === 'blamed' || e === 'settled' ? [__LS('eleanor_ruling'), __LS('Eleanor settled, and tells the story at every industry dinner.'), pp.blamed ? Directors.name(pp.blamed).replace(/^(Director|Chair) /, '') + __LS(' has not spoken to you since.') : __LS('Nobody at Wexmoor returns your calls.')]
              : [__LS('eleanor_held'), __LS('Eleanor still owns Port Logistics. Atlas renewed for twenty years.'), __LS('Nice try, she says, whenever she sees you.')];
      out.push({ key: L[0], fallback: FACE(__LS('ceo_wex')), label: __LS('Eleanor Whitcombe'), lines: [L[1], pp.mayor ? L[2] + __LS(' Frank Kowalczyk was re-elected twice.') : L[2]] });
    }
    // round 33: the mayor's floors (mayor.js)
    if (window.Mayor && Mayor.ending()) {
      const e = Mayor.ending(), m = Mayor.M(), B = ((G.portfolio || []).find(b => b.id === m.bld) || {}).name || __LS('our building');
      const F = { clean: [__LS('City Hall still rents four floors of ') + B + __LS(', at the budget rate.'), __LS('Frank cut the ribbon on his own office.')],
                  sweet_quiet: [__LS('The city still pays above market for four floors of ') + B + '.', __LS('Nobody has checked. Frank is in his third term.')],
                  sweet_exposed: [__LS('The council cut the city’s rent to market after the inquiry.'), __LS('Frank resigned "to spend more time with his family".')],
                  skim_quiet: [__LS('Kowalczyk Interiors has a new office. You gave four very well-paid speeches that year.'), __LS('Nobody remembers what they were about. Neither do you.')],
                  skim_exposed: [__LS('You paid ') + money(m.fine || 7.5) + __LS(' to the state. Frank paid more.'), __LS('You still get invited to give speeches. You decline.')],
                  refused: [__LS('The inquiry reached every landlord in Riverton but you.'), __LS('Frank still calls you "the one who said no". It is not a compliment.')],
                  refused_kessler: [__LS('Rennick took the city’s floors. The inquiry took Rennick’s reputation.'), __LS('Kessler still says it was a perfectly normal lease.')],
                  clean_pending: null }[e] || (/_pending$/.test(e) ? [__LS('The inquiry into City Hall’s leases was still open when you left.'), __LS('Your successor gets the phone calls.')] : null);
      const PIC = { clean: __LS('clean'), sweet_quiet: __LS('quiet'), skim_quiet: __LS('quiet'), sweet_exposed: __LS('exposed'), skim_exposed: __LS('exposed'), refused: __LS('refused'), refused_kessler: __LS('refused') };   // 8 outcomes, 4 pictures
      if (F) out.push({ key: __LS('mayor_') + (PIC[e] || e), fallback: FACE(__LS('mayor')), label: __LS('Mayor Frank Kowalczyk'), lines: F });
    }
    // Levi
    if (window.Levi && Levi.ending() !== 'none') {
      const e = Levi.ending(), l = Levi.L();
      const V = { stayed: [__LS('Levi is still there. His fifth paper was accepted: "Residuals of a Real Estate Company (n = 1)".'), (window.Levi && Levi.gemsTaken ? Levi.gemsTaken() : 0) + __LS(' of his finds acted on. He has framed none of them.')],
                  quit: [__LS('Levi resigned because nobody read his work, and wrote a paper about you.'), __LS('It has been cited twice. Both times by Levi.')],
                  passed: [__LS('Levi went to work for Eleanor at Wexmoor.'), __LS('Wexmoor saw the crisis coming.')] }[e];
      if (V) out.push({ key: __LS('levi_') + e, fallback: FACE(__LS('levi')), label: __LS('Dr. Levi Cohen'), lines: V });
    }
    // Tex
    const texEver = has(__LS('tex')) || (G.board.history || []).some(h => /Tex/.test(h.text || ''));
    if (texEver) {
      const viaGranite = window.IndexFund && IndexFund.X().asks && IndexFund.X().asks.tex === 'agreed';
      const T = has(__LS('tex')) ? [__LS('tex_still'), __LS('Tex is still on the board.'), __LS('He still calls you partner, and still votes with you.')]
              : viaGranite ? [__LS('tex_gone'), __LS('Tex stepped down when Granite asked.'), __LS('He sent a bottle of bourbon anyway.')]
              : [__LS('tex_gone'), __LS('Tex left the board after the Ledger story.'), __LS('He is back in Dallas, buying strip malls.')];
      out.push({ key: T[0], fallback: FACE(__LS('tex')), label: __LS('Tex Brennan'), lines: [T[1], T[2]] });
    }
    // the index
    if (window.IndexFund) {
      const e = IndexFund.ending();
      const I = { in: [__LS('index_in'), __LS('Index funds own 15% of ') + G.company.name + __LS(' and cannot sell.'), __LS('Granite’s Henrik Dahl votes on your successor’s pay every year.')],
                  dropped: [__LS('index_out'), G.company.name + __LS(' was in the ') + IndexFund.INDEX + __LS(' once.'), __LS('Index funds sold on the day it was dropped.')] }[e];
      if (I) out.push({ key: I[0], fallback: FACE(__LS('dahl')), label: __LS('The ') + IndexFund.INDEX, lines: [I[1], I[2]] });
    }
    // round 29: where are they now, your directors (ENDING_TEXTS_review.md section 4)
    directors(out);
    // your board, then and now
    const start = G.board.startBoard || [__LS('williams'), __LS('petrova'), __LS('chen'), __LS('okafor'), __LS('hassan')], now = (G.board.directors || []).map(d => d.id);
    const gone = start.filter(id => now.indexOf(id) < 0), came = now.filter(id => start.indexOf(id) < 0);
    out.push({ key: null, label: __LS('Your board'), faces: { start, now },
      lines: [gone.length ? __LS('Left: ') + gone.map(nm).join(', ') + '.' : __LS('Nobody left the board.'), came.length ? __LS('Joined: ') + came.map(nm).join(', ') + '.' : __LS('Nobody new joined.'),
              G.board.chair === 'you' ? __LS('You chaired it.') : __LS('Chair at the end: ') + nm(Directors.chair()) + '.'] });
    // you
    const f = facts(), tier = f.wealth >= 30 ? [__LS('you_island'), __LS('An island.')] : f.wealth >= 12 ? [__LS('you_vineyard'), __LS('A vineyard.')] : [__LS('you_lakehouse'), __LS('A lake house.')];
    out.push({ key: tier[0], fallback: 'assets/photos/multifamily_suburban_a.jpg', label: __LS('You'), lines: [tier[1], money(f.wealth) + __LS(' of your own') + (f.forfeited ? ', ' + money(f.forfeited) + __LS(' left behind in unvested shares') : '') + '.'] });
    return out;
  }

  /* Petrova, Chen, Okafor, Hassan (if they were on your board at the start) and
     Jenkins, each from what you did to them. */
  function directors(out) {
    const G = GameState, H = G.history || [], f = facts(), start = G.board.startBoard || [__LS('williams'), __LS('petrova'), __LS('chen'), __LS('okafor'), __LS('hassan')];
    const was = id => start.indexOf(id) > -1 || has(id);
    const peakD2A = H.reduce((m, h) => Math.max(m, h.debtToAssets || 0), 0);
    const sold = Math.max(0, (G.company.sharesOutstanding || 10) - (G.company.compShares || 0)) / 10 - 1;   // shares sold for money since day one
    const bought = ((G.board.brain || {}).buys || []).reduce((t, x) => t + x.n, 0);
    const hb = window.Story && Story.H ? Story.H() : null, port = window.Port ? Port.P() : null;
    const card = (id, key, a, b) => out.push({ key, fallback: FACE(id), label: id === 'jenkins' ? __LS('Jenkins') : nm(id), lines: [a, b] });
    if (was(__LS('petrova'))) {
      if (f.beat) card(__LS('petrova'), __LS('petrova_fund'), __LS('Petrova runs her own fund now.'), __LS('Your returns are on page 3 of her pitch deck.'));
      else if (sold > 0.3) card(__LS('petrova'), __LS('petrova_oped'), __LS('Petrova wrote an opinion piece on share dilution.'), __LS('Your company is the example. It was syndicated.'));
    }
    if (was(__LS('chen'))) {
      if (port && port.leaked && port.blamed === 'chen') card(__LS('chen'), __LS('chen_consultant'), __LS('Chen is a consultant now.'), __LS('His profile says "value creation".'));
      else if (bought >= 6) card(__LS('chen'), __LS('chen_ceo'), __LS('Chen is CEO of a rival REIT.'), __LS('He is buying your old buildings.'));
    }
    if (was(__LS('okafor'))) {
      if (peakD2A <= 0.52) card(__LS('okafor'), __LS('okafor_bank'), __LS('Okafor chairs the audit committee of a large bank.'), __LS('He still reads every footnote.'));
      else card(__LS('okafor'), __LS('okafor_teacher'), __LS('Okafor teaches a course on bond covenants.'), __LS('You are week three.'));
    }
    if (was(__LS('hassan'))) {
      if (hb && hb.result === 'bust') card(__LS('hassan'), __LS('hassan_mall'), __LS('Hassan manages a small strip mall in Ohio.'), __LS('Every unit is let.'));
      else card(__LS('hassan'), __LS('hassan_farm'), __LS('Hassan retired to a farm.'), __LS('He still checks the occupancy of the barn.'));
    }
    card(__LS('jenkins'), __LS('jenkins_next'), __LS('Jenkins is chief of staff to your successor.'), __LS('Who calls him "boss".'));
  }

  /* -- round 32: what went wrong (the game over screen, when the run ended early) --------
     Built from your own history: the few numbers that sank you, worst first. */
  function postmortem() {
    const G = GameState, H = G.history || [], out = [], pc = n => Math.round(n * 100) + '%';
    if (H.length < 2) return out;
    const first = H[0], last = H[H.length - 1];
    const peak = H.reduce((m, h) => Math.max(m, h.debtToAssets || 0), 0);
    if (peak >= 0.55) out.push([3, __LS('Debt reached ') + pc(peak) + __LS(' of assets. Okafor\u2019s line is 55%; your bonds stop at 60%.')]);
    const R = [__LS('AAA'), __LS('AA'), 'A', __LS('BBB'), __LS('BB'), 'B', __LS('CCC')], r0 = R.indexOf(first.creditRating || __LS('BBB')), r1 = R.indexOf(G.credit.rating);
    if (r1 > r0) out.push([2 + r1 - r0, __LS('Your credit rating fell from ') + R[r0] + __LS(' to ') + R[r1] + __LS(': every new loan cost more (lenders charge ') + ({ A: '1.2', BBB: '1.8', BB: '3', B: '4.5', CCC: '7' }[R[r1]] || '?') + __LS(' points over the base rate at ') + R[r1] + ').']);
    const bl = (G.portfolio || []).filter(p => !p.underConstruction), val = bl.reduce((t, p) => t + p.currentValue, 0), noi = bl.reduce((t, p) => t + p.annualNOI * p.occupancy, 0);
    const debt = (G.debtTranches || []).reduce((t, d) => t + d.amount, 0), cost = debt > 0 ? (G.debtTranches || []).reduce((t, d) => t + d.amount * d.rate, 0) / debt : 0;
    if (val > 0 && cost > 0 && cost > noi / val * 100 - 0.5) out.push([3, __LS('Your buildings earn ') + (noi / val * 100).toFixed(1) + __LS('% on their value; your debt costs ') + cost.toFixed(1) + __LS('%. Borrowing to buy lost money.')]);
    const pr = window.Financials && Financials.payoutRatio ? Financials.payoutRatio() : null;
    if (pr != null && pr > 1) out.push([2, pr >= 9 ? __LS('You paid a dividend with no cash profit behind it.') : __LS('You paid out ') + pc(pr) + __LS(' of your cash profit as dividends: the difference came out of the company.')]);
    const a0 = H.slice(0, 4).reduce((t, h) => t + (h.affoPerShare || 0), 0), a1 = H.slice(-4).reduce((t, h) => t + (h.affoPerShare || 0), 0);
    if (H.length >= 8 && a1 < a0 * 0.85) out.push([2, __LS('Cash profit per share fell from $') + a0.toFixed(2) + __LS(' to $') + a1.toFixed(2) + __LS(' a year.')]);
    const f = facts();
    if (f.rivalsA != null && f.tsrA < f.rivalsA - 0.01) out.push([1, __LS('Shareholders made ') + pctA(f.tsrA) + __LS(' a year; the rivals made ') + pctA(f.rivalsA) + __LS('. Petrova judges you on that gap.')]);
    const rev = G.board._lastReview || [], missed = rev.filter(r => r.achieved === false && !r.skipped).length, broken = (G.board._lastPromises || []).filter(p => !p.kept).length;
    if (missed || broken) out.push([2, (missed ? missed + __LS(' of last year\u2019s demands missed') : '') + (missed && broken ? __LS(', and ') : '') + (broken ? broken + __LS(' promise') + (broken > 1 ? 's' : '') + __LS(' broken (a broken promise costs more than no promise)') : '') + '.']);
    const against = (G.board.directors || []).filter(d => d.attitude < 3 && d.id !== 'voss').map(d => nm(d.id) + ': ' + (window.Directors ? Directors.card(d.id).cause : ''));
    if (against.length) out.push([1, __LS('Unhappy at the end: ') + against.join('; ') + '.']);
    return out.sort((a, b) => b[0] - a[0]).slice(0, 5).map(x => x[1]);
  }

  /* -- the screen -------------------------------------------------------------------- */
  function img(c) {
    if (c.faces) {
      const row = ids => ids.map(id => __LS('<img src="') + FACE(id) + __LS('" alt="" title="') + esc(nm(id)) + '">').join('');
      return __LS('<div class="en-faces"><div><span>Year 1</span>') + row(c.faces.start) + __LS('</div><div><span>The end</span>') + row(c.faces.now) + __LS('</div></div>');
    }
    const want = 'assets/endings/' + c.key + __LS('.jpg');
    return __LS('<div class="en-img"><img src="') + want + __LS('" data-fb="') + esc(c.fallback || '') + __LS('" data-want="') + esc(want) + __LS('" alt=""><div class="en-ph hidden">') + esc(want) + __LS('</div></div>');
  }
  function wireImg(root) {
    root.querySelectorAll('.en-img img').forEach(im => {
      im.onerror = () => {
        const fb = im.dataset.fb;
        if (fb && im.getAttribute('src') !== fb) { im.src = fb; im.classList.add('en-fb'); return; }
        im.style.display = __LS('none'); im.nextElementSibling.classList.remove('hidden');
      };
    });
  }
  /* -- round 25: the ending gallery. Endings you have seen are remembered in
     this browser across games (not in the save), and shown on the title
     screen: a collection to complete, like finisher medals. -------------- */
  const GKEY = __LS('reitsim2.endings');
  const ALL = [
    [__LS('divine'), __LS('Divine status'), MODY() + __UN(', two points a year ahead of the rivals, $25M of your own, never on probation.', '，每年领先对手两个点，自有资产 2500 万美元，从未进入观察期。')],
    [__LS('emperor'), __LS('The emperor'), MODY() + __UN(', ending as chairman and CEO.', '，最终以董事长兼 CEO 的身份收场。')],
    [__LS('builder'), __LS('The builder'), MODY() + __UN(', ahead of the rivals.', '，跑赢对手。')],
    [__LS('rich'), __LS('The rich survivor'), MODY() + __UN(', $18M of your own.', '，自有资产 1800 万美元。')],
    [__LS('caretaker'), __LS('The caretaker'), MODY() + __UN('. Just make it to the end.', '。只要撑到终点。')],
    [__LS('century_ceo'), __UN('The century CEO', '世纪 CEO'), __UN('Serve the whole century without a single probation vote.', '坐满一百年，一次观察期都没进过。')],
    [__LS('dynasty'), __UN('The dynasty builder', '王朝建造者'), __UN('End with ten buildings and $1.2bn of assets.', '期末 10 栋楼、12 亿美元资产。')],
    [__LS('index_prince'), __UN('The index darling', '指数宠儿'), __UN('Be in the index when the run ends.', '残局时仍在指数成分里。')],
    [__LS('liquidator'), __UN('The liquidator', '清算者'), __UN('Sell eight buildings and still be standing.', '卖掉八栋楼，而且还没倒。')],
    [__LS('exit'), __LS('The clean exit'), __LS('Resign while you are ahead.')],
    [__LS('fired'), __LS('Shown the door'), __LS('Lose the board vote.')],
    [__LS('receivers'), __LS('The receivers'), __LS('Run out of money.')],
    [__LS('prey'), __LS('The prey'), __LS('Let Rennick take you over.')],
  ];
  function gallery() { try { return JSON.parse(localStorage.getItem(GKEY)) || { main: {}, cards: {} }; } catch (e) { return { main: {}, cards: {} }; } }
  function record(k, pages) {
    const g = gallery(), G = GameState, isNew = !g.main[k];
    if (isNew) g.main[k] = { co: G.company.name, y: G.meta.year };
    pages.slice(1).forEach(c => { if (c.key && !g.cards[c.key]) g.cards[c.key] = c.label; });
    try { localStorage.setItem(GKEY, JSON.stringify(g)); } catch (e) {}
    return { isNew, found: Object.keys(g.main).length };
  }
  function galleryHTML() {
    const g = gallery(), n = Object.keys(g.main).length, stories = Object.keys(g.cards).length;
    return __LS('<details class="eg"><summary class="eg-h"><b>Endings found: ') + n + __LS(' of ') + ALL.length + __LS('</b> <span class="eg-stars">') + ALL.map(x => g.main[x[0]] ? '\u2605' : '\u2606').join('') + __LS('</span>') + (stories ? __LS(' <span>· ') + stories + __LS(' story outcome') + (stories === 1 ? '' : 's') + __LS(' seen</span>') : '') + __LS('</summary><div class="eg-grid">') +
      ALL.map(a => { const f = g.main[a[0]];
        return __LS('<div class="eg-c') + (f ? __LS(' on') : '') + __LS('" title="') + esc(a[2]) + __LS('"><div class="eg-img">') + (f ? __LS('<img src="assets/endings/ending_') + a[0] + __LS('.jpg" alt="" onerror="this.remove()">') : '') + __LS('<span>') + (f ? '\u2605' : '?') + __LS('</span></div>') +
               __LS('<div class="eg-t">') + esc(a[1]) + __LS('</div><div class="eg-s">') + (f ? esc(f.co) + __LS(', Year ') + f.y : esc(a[2])) + __LS('</div></div>'); }).join('') + __LS('</div></details>');
  }

  function show(done) {
    const pages = [mainCard()].concat(cards());
    // MOD：结局之后再来两页——百年成绩单，然后是你的一百年（编年史）
    try { if (window.Mod && Mod.scorecardCard) { const sc = Mod.scorecardCard(); if (sc) pages.push(sc); } } catch (e) {}
    try { if (window.Mod && Mod.chronicleCard) { const mc = Mod.chronicleCard(); if (mc) pages.push(mc); } } catch (e) {}
    if (window.Telemetry) Telemetry.ending(kind());   // round 23
    const rec = record(kind(), pages);
    if (rec.isNew) pages[0].badge = __LS('New ending unlocked: ') + rec.found + __LS(' of ') + ALL.length;
    let i = 0;
    let o = document.getElementById('ending-overlay');
    if (!o) { o = document.createElement(__LS('div')); o.id = __LS('ending-overlay'); document.body.appendChild(o); }
    const render = () => {
      const c = pages[i], last = i === pages.length - 1;
      o.innerHTML = __LS('<div class="en-box') + (c.big ? __LS(' en-big') : '') + '">' + img(c) +
        __LS('<div class="en-text">') + (c.badge ? __LS('<div class="en-badge">\u2605 ') + esc(c.badge) + __LS('</div>') : '') + __LS('<div class="en-label">') + esc(c.label) + (i > 0 && !c.plain ? __LS(' · what became of them') : '') + __LS('</div>') + (c.title ? '<h1>' + esc(c.title) + '</h1>' : '') +
        c.lines.map(l => '<p>' + esc(l) + '</p>').join('') +
        __LS('<div class="en-nav"><span class="en-dots">') + pages.map((_, k) => __LS('<i class="') + (k === i ? __LS('on') : '') + '"></i>').join('') + __LS('</span>') +
        (i > 0 ? __LS('<button class="en-back">Back</button>') : '') +
        (last && window.Telemetry ? __LS('<button class="en-back en-fb">Rate the game</button>') : '') +
        __LS('<button class="en-next">') + (last ? __LS('The scores') : __LS('Next')) + __LS('</button>') +
        __LS('</div><div class="en-ai">Pictures generated with AI.</div></div></div>');   // round 34: no skip. Round 42: AI disclosure.
      o.classList.remove('hidden'); wireImg(o);
      const fin = () => { o.classList.add('hidden'); if (done) done(); };
      o.querySelector('.en-next').onclick = () => { if (last) fin(); else { i++; render(); } };
      const bk = o.querySelector('.en-back:not(.en-fb)'); if (bk) bk.onclick = () => { i--; render(); };
      const fb = o.querySelector('.en-fb'); if (fb) fb.onclick = () => Telemetry.openFeedback();
    };
    render();
  }

  return { show, kind, facts, mainCard, cards, RICH, DIVINE_W, gallery, galleryHTML, ALL, postmortem };
})();
