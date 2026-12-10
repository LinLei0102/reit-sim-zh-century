/* ============================================================================
   mod-eras.js — 「百年长局」的长线内容包：第 16 年之后的时代事件
   ----------------------------------------------------------------------------
   原作的脚本支线（Harlow、Kessler、市长、摩天楼、Gary、Eleanor、Levi）都在头
   15 年里演完。为了让第 16–100 年不是空转，这里往 World.DECISIONS 里追加一组
   "时代牌"：和原作的城市决策同一套牌堆、同一个弹窗、同一套存档语义
   （{ id, when(), build() -> { title, body, choices:[{label, detail, apply()}] } }），
   一年最多抽到一张。

   用到的数值都限定在安全的旋钮上：现金、全组合 NOI、出租率、股息、政治资本、
   董事好感。不新增物业对象、不改评级、不碰剧本状态机——坏也不会坏到存档。

   加载：index.html 里排在 mod.js 之后、其余模块之前；Mod.install() 时挂到
   World.DECISIONS 末尾并塞进当轮牌堆。
   ========================================================================== */
(function () {

  const T = (en, zh) => (window.__I18N && __I18N.lang && __I18N.lang() === 'en') ? en : zh;
  const G = () => window.GameState || {};
  const money = v => '$' + Math.abs(v).toFixed(1) + 'M';
  const assets = () => (G().balance && G().balance.totalAssets) || 400;
  const props = () => (G().portfolio || []).filter(p => p && !p.underConstruction);
  const NOI = () => props().reduce((a, p) => a + (p.annualNOI || 0), 0);
  const occAvg = () => { const p = props(); return p.length ? p.reduce((a, x) => a + (x.occupancy || 0), 0) / p.length : 0; };
  const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(0) + '%';

  function cash(d) { const g = G(); g.balance.cash = Math.round((g.balance.cash + d) * 100) / 100; return d; }
  function noi(p) { props().forEach(x => { x.annualNOI = Math.round(x.annualNOI * (1 + p) * 10) / 10; }); }
  function occ(dp) { props().forEach(x => { x.occupancy = Math.min(0.99, Math.max(0.15, Math.round((x.occupancy + dp) * 1000) / 1000)); }); }
  function pol(d) { const b = G().board; b.politicalCapital = Math.max(0, (b.politicalCapital || 0) + d); }
  function div(p) { const c = G().company; c.dividendPerShare = Math.round(c.dividendPerShare * (1 + p) * 1000) / 1000; }
  function remember(id, pts, why) { try { if (window.Directors && Directors.has(id)) Directors.remember(id, pts, why); } catch (e) {} }
  /* ESG 没有独立的分数变量：Story 把它算成 base + 各项举措的分。所以这里塞一条
     rec: 0 的"世纪工程"举措——它不进 G&A，也不会按年衰减（rec != null 即长期有效）。 */
  function esg(d) {
    try {
      if (!(window.Story && Story.S)) return;
      const s = Story.S(); if (!s.esg) return;
      const e = s.esg; e.items = e.items || [];
      const g = G(), q = (g.totalQuartersElapsed ? g.totalQuartersElapsed() : 1);
      e.items.push({ id: 'era_' + Math.random().toString(36).slice(2, 8), name: T('the century programme', '世纪工程'), pts: Math.round(d), rec: 0, q: q, y: g.meta ? g.meta.year : 1 });
    } catch (e) {}
  }

  /* 一张"时代牌"的公共形状 */
  /* 时代牌的"后续"：选项里 chainSet('refit')，过几年再来一张牌把后果演完。
     状态存在 GameState.mod.chains，跟着存档走；后续牌用过一次就清掉。 */
  function chains() { const g = G(); if (!g.mod) g.mod = {}; if (!g.mod.chains) g.mod.chains = {}; return g.mod.chains; }
  function chainSet(id) { const g = G(); if (g.meta) chains()[id] = g.meta.year; }
  function chainAt(id) { let v = 0; try { v = chains()[id] || 0; } catch (e) {} return v; }
  function chainClear(id) { try { delete chains()[id]; } catch (e) {} }

  /* 个别牌的冷却比别的短（闲置现金那种压力牌要常常回访） */
  const COOLDOWN = { era_deploy_cash: 4 };   // 资金配置是百年局的高频问题，压力牌 4 年回来一次

  const card = (id, minYear, when, build) => ({
    id: id,
    validIn: null,
    when: () => {
      const g = G();
      if (!g.meta) return false;
      if (g.meta.year < (16 + (minYear || 0))) return false;
      if (g.meta.gameOver) return false;
      const gap = COOLDOWN[id] || 18;                    // 默认 18 年（百年实测 12 年太密）
      const last = (g.mod && g.mod.eraLast && g.mod.eraLast[id]) || 0;
      if (last && g.meta.year - last < gap) return false;
      try { return when ? !!when() : true; } catch (e) { return false; }
    },
    build: build,
  });

  const CARDS = [

    /* 1. 全组合大修 —— 百年老楼的第一次中年危机 */
    card('era_grand_refit', 0, () => props().length >= 3 && occAvg() < 0.95, () => {
      const cost = Math.max(8, Math.round(assets() * 0.055 * 10) / 10);
      const gain = 0.12;
      return {
        title: T('The great refit', '世纪大修'),
        body: T(
          'Every building in the portfolio is now old enough to vote. The engineering report is blunt: roofs, lifts, plant, facades. ' +
          '<b>' + money(cost) + '</b> buys a ten-year programme, and rents reset <b>' + pct(gain) + '</b> across the whole portfolio.',
          '资产组合里的每一栋楼都到了该翻修的年纪。工程报告很直白：屋顶、电梯、机电、外立面。' +
          '花 <b>' + money(cost) + '</b> 做十年计划，全组合租金一次性上调 <b>' + pct(gain) + '</b>。') +
          T('<br><br><i>Defer it and the buildings keep ageing, and every tenant renewal gets harder to win.</i>',
            '<br><br><i>拖下去，楼继续老，每一次续租都更难谈。</i>'),
        choices: [
          { label: T('Fund the whole programme', '全额投入翻新'),
            detail: T('Cash −' + money(cost) + ', rent ' + pct(gain) + ', every building New again.', '现金 −' + money(cost) + '，租金 ' + pct(gain) + '，每栋楼焕新。'),
            apply() { chainSet('refit'); cash(-cost); noi(gain); occ(0.02); remember('hassan', 1, T('you refitted the portfolio', '你翻新了整个组合')); remember('chen', 0.5, T('you put capital to work', '你把资本投了出去'));
              return T('Signed with three contractors. Dust for a year, and better buildings for twenty.', '与三家承包商签约。扬尘一年，好楼二十年。'); } },
          { label: T('Do the two worst buildings only', '只修最差的两栋'),
            detail: T('Cash −' + money(Math.round(cost * 0.35 * 10) / 10) + ', rent ' + pct(0.04) + '.', '现金 −' + money(Math.round(cost * 0.35 * 10) / 10) + '，租金 ' + pct(0.04) + '。'),
            apply() { const c = Math.round(cost * 0.35 * 10) / 10; cash(-c); noi(0.04); occ(0.005);
              return T('Two buildings done. The other two keep leaking.', '两栋修好了，另外两栋继续漏水。'); } },
          { label: T('Patch and pray', '小修小补'),
            detail: T('Cash −' + money(1) + ', rent ' + pct(-0.03) + ', occupancy −2 pts. Hassan −1.', '现金 −' + money(1) + '，租金 ' + pct(-0.03) + '，出租率 −2 个点。Hassan −1。'),
            apply() { cash(-1); noi(-0.03); occ(-0.02); remember('hassan', -1, T('the buildings were let go', '你把楼放养了'));
              return T('The roofs held. The tenants noticed anyway.', '屋顶没塌，租户照样看在眼里。'); } },
        ],
      };
    }),

    /* 2. 指数基金扩容 */
    card('era_index_reweight', 0, () => true, () => {
      const px = G().company.sharePrice || 10, nav = (G().ratios || {}).navPerShare || 0;
      const rich = nav > 0 && px > nav * 1.05;
      return {
        title: T('The index fund calls', '指数基金来了电话'),
        body: T('Granite\'s stewardship team wants to lift their weight in us. They will buy whatever we sell into the index, at a fair price — ' +
                (rich ? 'and today fair is <b>rich</b>: we trade above NAV.' : 'though today the price is not flattered.'),
                'Granite 的受托团队想把在咱们身上的权重提上去。只要我们按市价放货，他们照单全收——' +
                (rich ? '而今天的"市价"相当漂亮：股价高于 NAV。' : '只是今天的价格并不算好看。')) +
              T('<br><br><i>Selling shares into an index bid is the cheapest capital a REIT ever gets, and the loudest dilution a board ever forgives.</i>',
                '<br><br><i>把股份卖给指数基金，是 REIT 能拿到的最便宜资本，也是董事会最容易原谅的一次稀释。</i>'),
        choices: [
          { label: T('Sell them ' + money(Math.max(15, Math.round(assets() * 0.05))), '卖给他们 ' + money(Math.max(15, Math.round(assets() * 0.05)))),
            detail: T('Cash +' + money(Math.max(15, Math.round(assets() * 0.05))) + '; price −4%; Petrova −0.5.', '现金 +' + money(Math.max(15, Math.round(assets() * 0.05))) + '；股价 −4%；Petrova −0.5。'),
            apply() { const amt = Math.max(15, Math.round(assets() * 0.05)); cash(amt); div(0);
              const c = G().company; c.sharesOutstanding = Math.round((c.sharesOutstanding + amt / Math.max(1, c.sharePrice)) * 100) / 100;
              remember('petrova', -0.5, T('you sold into the index', '你趁指数买入增发')); remember('chen', 1, T('you raised cheap capital', '你拿到了便宜资本'));
              return T('Placed with the index funds. ' + money(amt) + ' of new money in the bank.', '配售给指数基金，' + money(amt) + ' 新钱到账。'); } },
          { label: T('Buy back instead', '反过来回购'),
            detail: T('Cash −' + money(Math.max(6, Math.round(assets() * 0.02))) + '; Petrova +1, Chen −0.5.', '现金 −' + money(Math.max(6, Math.round(assets() * 0.02))) + '；Petrova +1，Chen −0.5。'),
            apply() { const amt = Math.max(6, Math.round(assets() * 0.02)); cash(-amt);
              remember('petrova', 1, T('you bought back stock', '你回购了股份')); remember('chen', -0.5, T('you shrank instead of growing', '你选择缩表而不是扩张'));
              return T('Bought back ' + money(amt) + '. The fund waited and bought elsewhere.', '回购了 ' + money(amt) + '。基金转头去买了别家。'); } },
          { label: T('Thank them and decline', '道谢并婉拒'),
            detail: T('Nothing changes. Bondholders breathe.', '什么都不变。债权人松了一口气。'),
            apply() { remember('okafor', 0.5, T('you did not stretch the balance sheet', '你没有拉长资产负债表'));
              return T('No deal. Granite notes it in the file.', '没做。Granite 把这件事记在了档案里。'); } },
        ],
      };
    }),

    /* 3. 再融资窗口 */
    card('era_refi_window', 0, () => (G().debtTranches || []).some(t => t.amount > 5), () => {
      const cut = 0.75, fee = Math.max(2, Math.round(assets() * 0.008 * 10) / 10);
      return {
        title: T('The window is open', '窗口开了'),
        body: T('Two banks are competing for our business and the credit markets are calm. We can term out the whole stack at roughly ' +
                cut.toFixed(2) + '% off the current coupons, for a ' + money(fee) + ' arrangement fee.',
                '两家银行在抢我们的业务，信用市场很平静。我们可以把整笔债务拉长期限，票息下调约 ' +
                cut.toFixed(2) + ' 个百分点，代价是 ' + money(fee) + ' 的安排费。') +
              T('<br><br><i>In a century you get maybe six of these. The rest of the time you pay whatever the market says.</i>',
                '<br><br><i>一百年里这样的窗口大概只有六次。其余时候市场说多少就是多少。</i>'),
        choices: [
          { label: T('Term out everything now', '现在就全部置换'),
            detail: T('Cash −' + money(fee) + '; every tranche coupon −' + cut.toFixed(2) + '%.', '现金 −' + money(fee) + '；全部票息 −' + cut.toFixed(2) + ' 个点。'),
            apply() { cash(-fee); G().debtTranches.forEach(t => { if (t.amount > 0) t.rate = Math.max(1.5, Math.round((t.rate - cut) * 100) / 100); });
              remember('okafor', 1.5, T('you took the cheap refinancing', '你抓住了便宜的再融资'));
              return T('Signed. The interest line falls from next quarter.', '签了。利息支出从下季度开始下降。'); } },
          { label: T('Refinance only the dearest half', '只置换最贵的一半'),
            detail: T('Cash −' + money(Math.round(fee / 2 * 10) / 10) + '; half the coupons −' + cut.toFixed(2) + '%.', '现金 −' + money(Math.round(fee / 2 * 10) / 10) + '；一半票息 −' + cut.toFixed(2) + ' 个点。'),
            apply() { const f = Math.round(fee / 2 * 10) / 10; cash(-f);
              const list = G().debtTranches.slice().sort((a, b) => b.rate - a.rate).slice(0, Math.ceil(G().debtTranches.length / 2));
              list.forEach(t => { t.rate = Math.max(1.5, Math.round((t.rate - cut) * 100) / 100); });
              remember('okafor', 0.75, T('you refinished half the stack', '你置换了一半债务'));
              return T('Half done. The rest keeps its old coupons.', '换了一半，其余还是老价钱。'); } },
          { label: T('Stay put. Rates may fall further.', '不动。利率也许还能更低。'),
            detail: T('Okafor −0.5: he hates leaving free money on the table.', 'Okafor −0.5：他最恨放过白给的钱。'),
            apply() { remember('okafor', -0.5, T('you passed on a cheap refinancing', '你放过了便宜的钱'));
              return T('The window closes in a quarter. It usually does.', '窗口一个季度后就关了——通常都这样。'); } },
        ],
      };
    }),

    /* 4. 大租户要长约 */
    card('era_anchor_lease', 0, () => props().length > 0 && !!(window.Tenants), () => {
      const drop = 0.07;
      return {
        title: T('The anchor wants ten years', '大租户要签十年'),
        body: T('Our largest tenant will commit for a decade — but at <b>' + pct(-drop) + '</b> on the rent, with a break at year five. ' +
                'Right now our average occupancy is ' + Math.round(occAvg() * 100) + '%.',
                '我们最大的租户愿意签十年，条件是把租金降 <b>' + pct(-drop) + '</b>，第五年有一次解约权。' +
                '目前组合平均出租率是 ' + Math.round(occAvg() * 100) + '%。') +
              T('<br><br><i>Term is worth money: a decade of rent at 7% less usually beats two years of full rent and then a void.</i>',
                '<br><br><i>期限本身就是钱：少收 7% 但收十年，通常比满租两年再空一年划算。</i>'),
        choices: [
          { label: T('Sign the decade', '签十年'),
            detail: T('Rent ' + pct(-drop) + ', occupancy +3 pts, tenant credit healthier.', '租金 ' + pct(-drop) + '，出租率 +3 个点，租户更稳。'),
            apply() { noi(-drop); occ(0.03); remember('hassan', 1, T('you locked the rent roll', '你把租金账锁住了'));
              return T('Signed. The rent roll is boring for ten years, which is the point.', '签了。十年内租金账会无聊——这正是目的。'); } },
          { label: T('Hold the rent, take the risk', '守住租金，赌一把'),
            detail: T('Occupancy −5 pts if they walk; Williams +0.5 for holding the line.', '他们走则出租率 −5 个点；守价换 Williams +0.5。'),
            apply() { occ(-0.05); remember('williams', 0.5, T('you did not give away the rent', '你没有让掉租金')); remember('hassan', -0.5, T('you gambled with occupancy', '你拿出租率去赌'));
              return T('They went month to month. Vacancy came back to the building.', '他们改成逐月续租，空置率又回来了。'); } },
          { label: T('Split it: five years, ' + pct(-0.03), '折中：五年，' + pct(-0.03)),
            detail: T('Rent ' + pct(-0.03) + ', occupancy +1 pt. Nobody is delighted.', '租金 ' + pct(-0.03) + '，出租率 +1 个点。谁都不算满意。'),
            apply() { noi(-0.03); occ(0.01); return T('Five years at a smaller discount. The compromise everyone grumbles about.', '五年、折扣小一点。所有人都嘟囔一句的折中方案。'); } },
        ],
      };
    }),

    /* 5. 气候立法 */
    card('era_climate_code', 0, () => true, () => {
      const cost = Math.max(6, Math.round(assets() * 0.03 * 10) / 10);
      return {
        title: T('The city passes a buildings code', '城市通过了建筑能效法'),
        body: T('Insulation, heat pumps, metering: every landlord has five years to comply. Ours is ' + money(cost) + ' if we start now, ' +
                'and double if we wait for the deadline.',
                '保温、热泵、分户计量：所有业主五年内必须达标。现在就动手要 ' + money(cost) + '，拖到期限翻倍。') +
              T('<br><br><i>Grace wants to start today. Okafor wants to see the payback. Both are right.</i>',
                '<br><br><i>Grace 想今天就开工，Okafor 想先看回本。两个都对。</i>'),
        choices: [
          { label: T('Comply now, ahead of the deadline', '现在就合规，抢在期限前'),
            detail: T('Cash −' + money(cost) + ', ESG +8, Grace +2, rent +2% (green premium).', '现金 −' + money(cost) + '，ESG +8，Grace +2，租金 +2%（绿色溢价）。'),
            apply() { cash(-cost); esg(8); remember('grace', 2, T('you complied early', '你提前达标')); noi(0.02);
              return T('Compliant four years early. The green premium is real and small.', '提前四年达标。绿色溢价是真的，但不大。'); } },
          { label: T('Lobby for an extension', '游说争取延期'),
            detail: T('Cash −' + money(1) + ', political capital −1, ESG −5, Grace −2.', '现金 −' + money(1) + '，政治资本 −1，ESG −5，Grace −2。'),
            apply() { cash(-1); pol(-1); esg(-5); remember('grace', -2, T('you lobbied against the code', '你游说了这条法规'));
              return T('Two more years. Nobody in the council chamber believed the numbers.', '多给两年。议会厅里没人信那套数字。'); } },
          { label: T('Do the cheap half now', '先做便宜的一半'),
            detail: T('Cash −' + money(Math.round(cost * 0.45 * 10) / 10) + ', ESG +3.', '现金 −' + money(Math.round(cost * 0.45 * 10) / 10) + '，ESG +3。'),
            apply() { cash(-Math.round(cost * 0.45 * 10) / 10); esg(3); remember('grace', 0.5, T('you started complying', '你开始合规了'));
              return T('Half the work, half the credit.', '做了一半，拿了一半的功劳。'); } },
        ],
      };
    }),

    /* 6. 董事会世代更替 */
    card('era_board_generation', 1, () => true, () => {
      return {
        title: T('A long-serving director retires', '老董事退休了'),
        body: T('One of the seats has emptied after a very long tenure. The search firm sends two files: a growth operator who wants to ' +
                'lever up and buy, and a risk officer who wants covenants and buybacks.',
                '一个坐了极久的席位空了出来。猎头送来两份档案：一位想加杠杆买楼的增长派，一位要契约和回购的风控派。') +
              T('<br><br><i>Whoever you seat will judge you on their own line for decades.</i>',
                '<br><br><i>你让谁坐上去，他就会用自己那条线审你几十年。</i>'),
        choices: [
          { label: T('Appoint the growth operator', '任命增长派'),
            detail: T('Chen +1.5, Okafor −1. Buying gets easier to defend at the meeting.', 'Chen +1.5，Okafor −1。会议上买楼更好交代。'),
            apply() { chainSet('growth'); remember('chen', 1.5, T('you appointed a growth voice', '你请来一位增长派')); remember('okafor', -1, T('the new seat wants leverage', '新席位偏爱杠杆'));
              return T('She took the seat and asked for the acquisition pipeline in her first hour.', '她坐下了，第一个小时就要看收购管线。'); } },
          { label: T('Appoint the risk officer', '任命风控派'),
            detail: T('Okafor +1.5, Chen −1. Leverage and coverage come under a harder eye.', 'Okafor +1.5，Chen −1。杠杆与覆盖会被盯得更紧。'),
            apply() { chainSet('risk'); remember('okafor', 1.5, T('you appointed a risk voice', '你请来一位风控派')); remember('chen', -1, T('the new seat is cautious', '新席位偏保守'));
              return T('He read the debt schedule twice before saying hello.', '他打招呼之前先把债务表读了两遍。'); } },
          { label: T('Leave the seat empty for now', '先空着'),
            detail: T('Political capital +1 (nobody to please), but the board is thinner.', '政治资本 +1（没人要讨好），但董事会变薄了。'),
            apply() { pol(1); return T('An empty chair. Cheaper, and quieter.', '一把空椅子。更便宜，也更安静。'); } },
        ],
      };
    }),

    /* 7. 世纪捐赠 */
    card('era_gift', 1, () => true, () => {
      const cost = Math.max(4, Math.round(assets() * 0.02 * 10) / 10);
      return {
        title: T('The hospital asks for your name', '医院想用你的名字'),
        body: T('The city wants a new wing and would like it to carry the company\'s name. ' + money(cost) + ' buys the plaque, the goodwill and every ' +
                'front page in Riverton for a week.',
                '城市要盖一座新楼，希望挂公司的名字。' + money(cost) + ' 就能买下那块牌子、那份人情，以及 Riverton 一整周的头版。'),
        choices: [
          { label: T('Give them the wing', '捐了'),
            detail: T('Cash −' + money(cost) + ', political capital +2, ESG +6, Grace +1.', '现金 −' + money(cost) + '，政治资本 +2，ESG +6，Grace +1。'),
            apply() { chainSet('gift'); cash(-cost); pol(2); esg(6); remember('grace', 1, T('the gift was made', '这笔捐赠做成了'));
              return T('Your name is over the door. Williams came to the opening.', '名字挂上了门楣，Williams 亲自来了开幕式。'); } },
          { label: T('Give a smaller amount, quietly', '低调地少捐一点'),
            detail: T('Cash −' + money(Math.round(cost * 0.3 * 10) / 10) + ', political capital +1.', '现金 −' + money(Math.round(cost * 0.3 * 10) / 10) + '，政治资本 +1。'),
            apply() { cash(-Math.round(cost * 0.3 * 10) / 10); pol(1);
              return T('No plaque. The mayor remembers anyway.', '没有牌子。市长照样记得。'); } },
          { label: T('Decline. Shareholders first.', '拒绝。股东优先。'),
            detail: T('Okafor +1, Williams −0.5, and the local paper runs a piece about landlords.', 'Okafor +1，Williams −0.5，本地报纸会写一篇关于业主的文章。'),
            apply() { remember('okafor', 1, T('you kept the money in the business', '你把钱留在了公司')); remember('williams', -0.5, T('you said no to the city', '你拒绝了这座城市'));
              return T('The wing is named after a bank instead.', '那座楼最后用一家银行的名字命名。'); } },
        ],
      };
    }),

    /* 8. 泡沫：趁高减持 */
    card('era_bubble', 2, () => {
      const r = G().ratios || {}; return r.navPerShare > 0 && G().company.sharePrice > r.navPerShare * 1.15;
    }, () => {
      const nav = (G().ratios || {}).navPerShare || 0;
      const px = G().company.sharePrice || 0;
      return {
        title: T('The shares are dear', '股价贵得离谱'),
        body: T('We trade at <b>' + Math.round(px / nav * 100) + '% of what the buildings are worth</b>. That never lasts, and while it does, ' +
                'every share we print is bought at a premium.',
                '我们的股价是资产净值（NAV）的 <b>' + Math.round(px / nav * 100) + '%</b>。这种局面从来不会久，但在它结束之前，我们印的每一股都溢价售出。') +
              T('<br><br><i>The classic REIT error in both directions: selling when cheap, and refusing to sell when dear.</i>',
                '<br><br><i>REIT 最经典的两个错误：便宜时增发，贵时不敢增发。</i>'),
        choices: [
          { label: T('Issue ' + money(Math.max(20, Math.round(assets() * 0.08))), '增发 ' + money(Math.max(20, Math.round(assets() * 0.08)))),
            detail: T('Cash +' + money(Math.max(20, Math.round(assets() * 0.08))) + '; price −5%; Chen +1.', '现金 +' + money(Math.max(20, Math.round(assets() * 0.08))) + '；股价 −5%；Chen +1。'),
            apply() { const amt = Math.max(20, Math.round(assets() * 0.08)); cash(amt);
              const c = G().company; c.sharesOutstanding = Math.round((c.sharesOutstanding + amt / Math.max(1, c.sharePrice)) * 100) / 100;
              remember('chen', 1, T('you sold shares while they were dear', '你在高位增发')); remember('petrova', -0.5, T('you diluted at a good price, which is still dilution', '你在好价钱上增发，但那依然是稀释'));
              return T('Placed at a premium. ' + money(amt) + ' to spend on buildings.', '溢价配售完成，' + money(amt) + ' 可用于买楼。'); } },
          { label: T('Buy back a little', '小额回购'),
            detail: T('Cash −' + money(Math.max(5, Math.round(assets() * 0.015))) + '; price +3% for a quarter.', '现金 −' + money(Math.max(5, Math.round(assets() * 0.015))) + '；股价当季 +3%。'),
            apply() { const amt = Math.max(5, Math.round(assets() * 0.015)); cash(-amt); remember('petrova', 1, T('you bought back dear stock', '你在高位回购'));
              return T('Small buyback. It looks like confidence, which is half the point.', '小额回购。看起来像信心——这就是一半的目的。'); } },
          { label: T('Do nothing', '什么都不做'),
            detail: T('The window closes by itself.', '窗口自己会关。'),
            apply() { return T('No deal. The premium faded within a year.', '没做。溢价一年内就消散了。'); } },
        ],
      };
    }),

    /* 9. 税制改革 */
    card('era_tax_reform', 2, () => true, () => {
      const cost = Math.max(5, Math.round(assets() * 0.02 * 10) / 10);
      return {
        title: T('The REIT tax rule changes', 'REIT 税法变了'),
        body: T('The payout requirement is going up. Either we pay out more of what we earn, or we restructure and take a one-off hit of ' + money(cost) + '.',
                '法定派息比例要上调。要么把赚的更多分出去，要么重组架构、一次性承担 ' + money(cost) + ' 的成本。') +
              T('<br><br><i>A higher payout is cheaper than it looks: it is money the shareholders get, not money lost.</i>',
                '<br><br><i>提高派息没有看上去那么贵：那是股东拿到的钱，不是丢掉的钱。</i>'),
        choices: [
          { label: T('Raise the dividend', '提高股息'),
            detail: T('Dividend +6%; Williams +1.5; less retained cash.', '股息 +6%；Williams +1.5；留存现金变少。'),
            apply() { div(0.06); remember('williams', 1.5, T('you raised the dividend', '你提高了股息'));
              return T('The payout goes up. Williams calls it statesmanship.', '派息率上去了。Williams 称之为"政治家风度"。'); } },
          { label: T('Restructure', '重组架构'),
            detail: T('Cash −' + money(cost) + ', political capital −1, Petrova −1.', '现金 −' + money(cost) + '，政治资本 −1，Petrova −1。'),
            apply() { chainSet('tax'); cash(-cost); pol(-1); remember('petrova', -1, T('you restructured instead of paying', '你选择重组而不是派息'));
              return T('New holding structure, new advisers, same buildings.', '新的控股结构、新的顾问、同样的楼。'); } },
          { label: T('Do the minimum and wait for guidance', '先按最低要求做，等细则'),
            detail: T('Nothing now; the rule bites next year anyway.', '现在什么都不做；明年规则照样生效。'),
            apply() { return T('Filed for an extension. The tax office is patient and exact.', '申请了延期。税务局很有耐心，也很精确。'); } },
        ],
      };
    }),

    /* 10. 接班人 */
    card('era_succession', 3, () => true, () => {
      return {
        title: T('The board asks about succession', '董事会问起接班人'),
        body: T('A very long tenure invites the question. Do we name a deputy and teach her the job, or keep the decision to yourself?',
                '任期太长，这个问题迟早会来。是任命一位副手、手把手教，还是把决定权留在自己手里？'),
        choices: [
          { label: T('Name a deputy and train her', '任命副手并培养'),
            detail: T('Political capital +1; board calmer; Grace +0.5; Okafor −0.5 (he wanted the seat).', '政治资本 +1；董事会更放心；Grace +0.5；Okafor −0.5（他本来想要那个位置）。'),
            apply() { pol(1); remember('grace', 0.5, T('you planned for succession', '你安排了接班')); remember('okafor', -0.5, T('a deputy was named over him', '副手人选压过了他'));
              return T('She starts in the spring. Half the board relaxes.', '她明年春天到任。一半董事会松了一口气。'); } },
          { label: T('Keep it to yourself', '握在自己手里'),
            detail: T('Share price +3% this quarter (founder premium); Petrova −1.', '股价当季 +3%（创始人溢价）；Petrova −1。'),
            apply() { remember('petrova', -1, T('you refused to plan succession', '你拒绝安排接班'));
              return T('The question is noted as unanswered. It will come back.', '这个问题被记为"未回答"。它还会回来。'); } },
        ],
      };
    }),

    /* ---- 后续牌（chain）：上一张时代牌的后果，几年后回来 ---- */

    /* A. 翻新之后：第一轮重定 */
    card('era_refit_reset', 0, () => { const y = chainAt('refit'); return !!y && G().meta.year >= y + 3; }, () => {
      return {
        title: T('The first reset after the refit', '翻新后的第一轮重定'),
        body: T('The refitted buildings let well. The first leases signed during the works are up, and the market is paying more than they do.',
                '翻新过的楼招得不错。施工期间签的第一批租约到期了，而市场价比它们高。'),
        choices: [
          { label: T('Reset to market', '按市场价重定'),
            detail: T('Rent +6%, occupancy −3 pts (some tenants walk), Hassan −0.5.', '租金 +6%，出租率 −3 个点（有人走），Hassan −0.5。'),
            apply() { chainClear('refit'); noi(0.06); occ(-0.03); remember('hassan', -0.5, T('you pushed the rent too fast', '你把租金推得太急'));
              return T('Full market rent. Two tenants left on principle.', '按市场价收租。两家租户赌气走了。'); } },
          { label: T('Give the old tenants first refusal', '老租户优先续'),
            detail: T('Rent +2%, occupancy +2 pts, Hassan +1.', '租金 +2%，出租率 +2 个点，Hassan +1。'),
            apply() { chainClear('refit'); noi(0.02); occ(0.02); remember('hassan', 1, T('you kept the tenants', '你留住了租户'));
              return T('Cheaper rent, full building. Hassan calls it the right instinct.', '租金低一点，楼是满的。Hassan 说这才是对的直觉。'); } },
          { label: T('Refinance the refit with a green bond', '用绿色债券给翻新再融资'),
            detail: T('Cash +' + money(Math.max(8, Math.round(assets() * 0.02))) + ', ESG +3, rent +1%.', '现金 +' + money(Math.max(8, Math.round(assets() * 0.02))) + '，ESG +3，租金 +1%。'),
            apply() { chainClear('refit'); cash(Math.max(8, Math.round(assets() * 0.02))); esg(3); noi(0.01); remember('grace', 1, T('the refit was financed green', '翻新走了绿色融资'));
              return T('The green bond was three times oversubscribed.', '绿色债券超额认购三倍。'); } },
        ],
      };
    }),

    /* B. 增长派兑现他的提案 */
    card('era_growth_deal', 0, () => { const y = chainAt('growth'); return !!y && G().meta.year >= y + 2; }, () => {
      const dep = Math.max(6, Math.round(assets() * 0.03 * 10) / 10);
      return {
        title: T('The growth seat brings a deal', '增长派带来一桩交易'),
        body: T('She has an off-market building on the table: a deposit of <b>' + money(dep) + '</b> locks the price for two quarters, ' +
                'and the rent would add about <b>7%</b> to our NOI.',
                '她带来一栋场外标的：付 <b>' + money(dep) + '</b> 定金可以把价格锁定两个季度，租金大约能给我们的 NOI 加 <b>7%</b>。') +
              T('<br><br><i>This is what a growth director is for, and exactly how portfolios get bought badly.</i>',
                '<br><br><i>这就是增长董事存在的意义，也正是一个组合被买坏的方式。</i>'),
        choices: [
          { label: T('Pay the deposit', '付定金锁定'),
            detail: T('Cash −' + money(dep) + ', NOI +7%, Chen +1 (it was her deal).', '现金 −' + money(dep) + '，NOI +7%，Chen +1（这是她的交易）。'),
            apply() { chainClear('growth'); cash(-dep); noi(0.07); remember('chen', 1, T('you backed her deal', '你支持了她的交易'));
              return T('Locked. Due diligence starts Monday.', '锁定了。下周一开始尽调。'); } },
          { label: T('Pass, politely', '礼貌地放过'),
            detail: T('Chen −1, Okafor +0.5. Cash kept.', 'Chen −1，Okafor +0.5。钱留着。'),
            apply() { chainClear('growth'); remember('chen', -1, T('you passed on her deal', '你放过了她的交易')); remember('okafor', 0.5, T('you did not chase the deal', '你没有追这单'));
              return T('She wrote "declined" on the file and said nothing at the meeting.', '她在文件上写了"已拒绝"，会上一个字没提。'); } },
          { label: T('Due diligence only', '只做尽调'),
            detail: T('Cash −' + money(Math.round(dep / 3 * 10) / 10) + ', Chen +0.25, no rent yet.', '现金 −' + money(Math.round(dep / 3 * 10) / 10) + '，Chen +0.25，暂无租金。'),
            apply() { chainClear('growth'); cash(-Math.round(dep / 3 * 10) / 10); remember('chen', 0.25, T('you took her deal seriously', '你认真对待了她的交易'));
              return T('The survey found a roof problem. The price is still there if we want it.', '勘察发现屋顶有问题。价钱还在，想要还是能要。'); } },
        ],
      };
    }),

    /* C. 风控派要收拾资产负债表 */
    card('era_risk_plan', 0, () => { const y = chainAt('risk'); return !!y && G().meta.year >= y + 2; }, () => {
      const pay = Math.max(10, Math.round(assets() * 0.06 * 10) / 10);
      return {
        title: T('The risk seat wants a cleaner balance sheet', '风控派要收拾资产负债表'),
        body: T('He has run the numbers twice. Paying down <b>' + money(pay) + '</b> of debt now takes our leverage out of the danger band for good.',
                '他把数字算了两遍：现在提前还掉 <b>' + money(pay) + '</b> 的债，就能让杠杆永久退出危险区间。'),
        choices: [
          { label: T('Pay the debt down', '提前还债'),
            detail: T('Cash −' + money(pay) + ', Okafor +1.5, interest bill falls.', '现金 −' + money(pay) + '，Okafor +1.5，利息支出下降。'),
            apply() { chainClear('risk'); cash(-pay);
              const list = (G().debtTranches || []).filter(t => t.amount > 0).sort((a, b) => b.rate - a.rate);
              let left = pay;
              list.forEach(t => { if (left <= 0) return; const cut = Math.min(t.amount, left); t.amount = Math.round((t.amount - cut) * 10) / 10; left -= cut; });
              remember('okafor', 1.5, T('you paid the debt down', '你还了债'));
              return T('Repaid ' + money(pay) + '. The interest line falls next quarter.', '还了 ' + money(pay) + '。下季度利息支出就降。'); } },
          { label: T('Amend the covenant instead', '改契约而不是还钱'),
            detail: T('Cash −' + money(Math.max(2, Math.round(assets() * 0.008 * 10) / 10)) + ', political capital −1, Okafor −0.5.', '现金 −' + money(Math.max(2, Math.round(assets() * 0.008 * 10) / 10)) + '，政治资本 −1，Okafor −0.5。'),
            apply() { chainClear('risk'); cash(-Math.max(2, Math.round(assets() * 0.008 * 10) / 10)); pol(-1); remember('okafor', -0.5, T('you amended instead of repaying', '你改了契约而不是还钱'));
              return T('The lenders agreed, for a fee. The covenant is looser; the debt is the same.', '贷款方收了钱就同意了。契约松了，债还是那么多。'); } },
          { label: T('Do nothing', '什么都不做'),
            detail: T('Okafor −1; the next crisis will find the debt still there.', 'Okafor −1；下一轮危机会发现债还在那儿。'),
            apply() { chainClear('risk'); remember('okafor', -1, T('you ignored the leverage plan', '你无视了去杠杆方案'));
              return T('He put the memo in the drawer. He will bring it out again.', '他把备忘录放进抽屉，早晚还会拿出来。'); } },
        ],
      };
    }),

    /* D. 市长还人情 */
    card('era_mayor_favour', 0, () => { const y = chainAt('gift'); return !!y && G().meta.year >= y + 3; }, () => {
      return {
        title: T('The mayor returns the favour', '市长还这个人情'),
        body: T('The wing is open and his name is on the programme next to ours. He asks what the city can do for us.',
                '那座楼开张了，节目单上他的名子和我们并排。他问，城市能为我们做点什么。'),
        choices: [
          { label: T('Ask for the zoning', '要容积率'),
            detail: T('Rent +5% on the whole portfolio; political capital −1; Hassan +1.', '全组合租金 +5%；政治资本 −1；Hassan +1。'),
            apply() { chainClear('gift'); noi(0.05); pol(-1); remember('hassan', 1, T('you won the upzoning', '你拿到了容积率'));
              return T('The council approved it 7–2. Two of them will remember at the next election.', '议会 7 比 2 通过。其中两位会在下次选举时记着。'); } },
          { label: T('Ask for a tax abatement', '要税收减免'),
            detail: T('Cash +' + money(Math.max(6, Math.round(assets() * 0.02))) + ', no other strings.', '现金 +' + money(Math.max(6, Math.round(assets() * 0.02))) + '，别的条件没有。'),
            apply() { chainClear('gift'); cash(Math.max(6, Math.round(assets() * 0.02)));
              return T('Ten years of abatement on the city\'s share. The paper calls it a giveaway.', '市政那一份减免十年。报纸说这是白送。'); } },
          { label: T('Ask for nothing', '什么都不要'),
            detail: T('Political capital +1; he remembers that you did not ask.', '政治资本 +1；他会记得你没开口。'),
            apply() { chainClear('gift'); pol(1);
              return T('He looked surprised, then relieved.', '他先是一愣，然后松了口气。'); } },
        ],
      };
    }),

    /* E. 税务稽查 */
    card('era_audit', 0, () => { const y = chainAt('tax'); return !!y && G().meta.year >= y + 3; }, () => {
      const bill = Math.max(5, Math.round(assets() * 0.03 * 10) / 10);
      return {
        title: T('The audit arrives', '稽查来了'),
        body: T('The restructured holding company has been picked for review. Their first assessment is <b>' + money(bill) + '</b>.',
                '重组后的控股架构被抽中复查。他们第一轮的认定金额是 <b>' + money(bill) + '</b>。'),
        choices: [
          { label: T('Pay it', '全额补缴'),
            detail: T('Cash −' + money(bill) + '; nobody remembers it by Friday.', '现金 −' + money(bill) + '；周五就没人记得了。'),
            apply() { chainClear('tax'); cash(-bill); return T('Paid in full. The file is closed.', '全额缴清，案卷结案。'); } },
          { label: T('Fight it', '打官司'),
            detail: T('Cash −' + money(Math.max(2, Math.round(bill * 0.3 * 10) / 10)) + ' in fees; half the time you win it all back.', '律师费 −' + money(Math.max(2, Math.round(bill * 0.3 * 10) / 10)) + '；一半概率全赢回来。'),
            apply() { chainClear('tax'); const fee = Math.max(2, Math.round(bill * 0.3 * 10) / 10); cash(-fee);
              const win = Math.random() < 0.5;
              if (win) { cash(bill * 0.6); return T('The tribunal found for us on all but one point. We keep most of it.', '仲裁几乎全部支持我们，只在一个点上让步。'); }
              cash(-bill * 0.5); return T('The tribunal found for them, plus interest. It cost more than paying would have.', '仲裁支持他们，还要加利息。比一开始就缴更贵。'); } },
          { label: T('Send a director to smooth it over', '让董事去说情'),
            detail: T('Political capital −2, cash −' + money(Math.round(bill * 0.15 * 10) / 10) + '.', '政治资本 −2，现金 −' + money(Math.round(bill * 0.15 * 10) / 10) + '。'),
            apply() { chainClear('tax'); pol(-2); cash(-Math.round(bill * 0.15 * 10) / 10); remember('petrova', -1, T('a director lobbied the tax office', '董事去游说了税务局'));
              return T('The assessment was quietly revised down. Petrova heard about the lunch.', '认定金额被悄悄调低。Petrova 听说了那顿饭。'); } },
        ],
      };
    }),

    /* 11. 账上躺着一堆现金（压力牌：每 6 年回来一次） */
    card('era_deploy_cash', 0, () => {
      const g = G(), a = (g.balance && g.balance.totalAssets) || 0, c = (g.balance && g.balance.cash) || 0;
      const aps = (g.ratios && g.ratios.affoPerShare) || 0;
      const payout = aps > 0.02 ? ((g.company.dividendPerShare || 0) * 4) / aps : 1;
      /* 三种"资金配置不对劲"：现金太多、派得太少、派得太多（>85% 就没钱扩张了） */
      return (a > 0 && c > a * 0.25) || payout < 0.65 || payout > 0.85;
    }, () => {
      const a = assets(), c = (G().balance && G().balance.cash) || 0;
      const sp1 = Math.round(c * 0.15 * 10) / 10, sp2 = Math.round(c * 0.12 * 10) / 10, sp3 = Math.round(c * 0.18 * 10) / 10;
      return {
        title: T('The cash is just sitting there', '钱就那么躺着'),
        body: T('We hold <b>' + money(c) + '</b> in the bank — <b>' + Math.round(c / a * 100) + '% of everything we own</b>. Petrova has started asking what it is for. It is a fair question: cash earns nothing while the buildings could.',
                '账上趴着 <b>' + money(c) + '</b>——占我们全部资产的 <b>' + Math.round(c / a * 100) + '%</b>。Petrova 已经开始问这笔钱是干什么用的。这问题问得对：现金不生息，楼可以。') +
              T('<br><br><i>In a hundred-year run, the hardest habit to break is holding cash "just in case" for a century.</i>',
                '<br><br><i>在一百年里，最难改掉的习惯就是"以防万一"地攥着现金一百年。</i>'),
        choices: [
          { label: T('Pay a special dividend', '派一次特别股息'),
            detail: T('Cash −' + money(sp1) + '; dividend +5%; Petrova +1, Williams +1.', '现金 −' + money(sp1) + '；股息 +5%；Petrova +1，Williams +1。'),
            apply() { cash(-sp1); div(0.05); remember('petrova', 1, T('the special dividend', '特别股息')); remember('williams', 1, T('the special dividend', '特别股息'));
              return T('Paid and forgotten by the market within a week.', '派出去了，市场一周内就忘了。'); } },
          { label: T('Buy back shares', '回购股份'),
            detail: T('Cash −' + money(sp2) + '; share price +3% this quarter; Petrova +0.5.', '现金 −' + money(sp2) + '；股价当季 +3%；Petrova +0.5。'),
            apply() { cash(-sp2); const cc = G().company; cc.sharePrice = Math.round(cc.sharePrice * 1.03 * 100) / 100;
              remember('petrova', 0.5, T('the buyback', '回购'));
              return T('Treasury stock at market. The float gets thinner, the file gets thicker.', '按市价回购。流通盘更薄，档案更厚。'); } },
          { label: T('Put it into the portfolio', '投进资产组合'),
            detail: T('Cash −' + money(sp3) + '; NOI +7%; Chen +1.', '现金 −' + money(sp3) + '；NOI +7%；Chen +1。'),
            apply() { cash(-sp3); noi(0.07); remember('chen', 1, T('you deployed the cash', '你把现金投了出去'));
              return T('Two acquisitions and a refurbishment programme, closed in one quarter.', '两笔收购加一个翻新计划，一个季度里完成。'); } },
        ],
      };
    }),
  ];

  /* 牌堆是"抽一张少一张"，原作的四十来张卡一年一张要抽三十多年才轮完。
     所以每年往牌堆前面塞一张当下可用的时代牌：第 16 年起，每个十年都稳定
     有时代事件，而不是等到第 35 年才轮到。 */
  function ensureInDeck() {
    try {
      const g = window.GameState;
      if (!g || !Array.isArray(g._deck) || !g.meta || g.meta.year < 16) return;
      if (g.meta.year % 3 !== 0) return;                    // 每三年塞一张：一局里时代牌约占三分之一
      const live = CARDS.filter(c => { try { return c.when(); } catch (e) { return false; } });
      if (!live.length) return;
      const c = live[Math.floor(Math.random() * live.length)];
      if (g._deck.indexOf(c.id) !== -1) return;
      g._deck.push(c.id);      // 放在牌堆末尾：城市决策先抽，时代牌是"抽不到别的"时的常备货
    } catch (e) {}
  }

  function install() {
    try {
      if (!window.World || !Array.isArray(World.DECISIONS)) return;
      let added = 0;
      CARDS.forEach(c => {
        if (!World.DECISIONS.some(d => d.id === c.id)) { World.DECISIONS.push(c); added++; }
      });
      /* 牌堆已经抽过一半的话，把新牌塞到堆底，别等它自己循环回来 */
      const G = window.GameState;
      if (G && Array.isArray(G._deck)) CARDS.forEach(c => { if (G._deck.indexOf(c.id) === -1) G._deck.push(c.id); });

      /* 记下每张时代牌的出手年份，做 12 年冷却（见 card().when） */
      if (window.World && typeof World.checkDecision === 'function' && !World.checkDecision.__eraWrapped) {
        const orig = World.checkDecision;
        const wrapped = function () {
          const evt = orig.apply(this, arguments);
          try {
            if (evt && /^era_|^act_/.test(evt.id) && window.GameState) {
              const g = window.GameState;
              if (!g.mod) g.mod = {};
              g.mod.eraLast = g.mod.eraLast || {};
              if (/^era_/.test(evt.id)) g.mod.eraLast[evt.id] = g.meta.year;
              if (window.Mod && Mod.log) Mod.log(/^era_/.test(evt.id) ? 'era' : 'act', evt.headline || evt.title || evt.id);
            }
          } catch (e) {}
          return evt;
        };
        wrapped.__eraWrapped = true;
        World.checkDecision = wrapped;
      }
      void added;
    } catch (e) { try { console.warn('[MOD] eras', e); } catch (_) {} }
  }

  window.ModEras = { install: install, CARDS: CARDS, ensureInDeck: ensureInDeck };
})();
