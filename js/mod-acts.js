/* ============================================================================
   mod-acts.js — 「百年长局」第二幕：老故事在新十年里接着演
   ----------------------------------------------------------------------------
   原作的一次性剧本（Kessler 之战、Harlow、Celestial Heights、Gary、Port
   Logistics、Levi）在第 15 年之前就都收尾了。MOD 不去改它们的状态机——风险太
   大——而是「读结局、写续集」：

     · 只读：Story.S().tower / gary / port / levi 的 stage、War.W().ending、
       Story.H() 的 result；
     · 每张续集牌一局只出一次（GameState.mod.acts 记年份，跟着存档走）；
     · 数值只落在安全旋钮上：现金、全组合 NOI、出租率、股息、政治资本、董事好感。

   牌仍然挂在 World.DECISIONS 上，和城市决策、时代牌共用一个牌堆与弹窗。
   ========================================================================== */
(function () {

  const T = (en, zh) => (window.__I18N && __I18N.lang && __I18N.lang() === 'en') ? en : zh;
  const G = () => window.GameState || {};
  const money = v => '$' + Math.abs(v).toFixed(1) + 'M';
  const assets = () => (G().balance && G().balance.totalAssets) || 400;
  const props = () => (G().portfolio || []).filter(p => p && !p.underConstruction);
  const occAvg = () => { const p = props(); return p.length ? p.reduce((a, x) => a + (x.occupancy || 0), 0) / p.length : 0; };
  const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(0) + '%';

  function cash(d) { const g = G(); g.balance.cash = Math.round((g.balance.cash + d) * 100) / 100; }
  function noi(p) { props().forEach(x => { x.annualNOI = Math.round(x.annualNOI * (1 + p) * 10) / 10; }); }
  function occ(dp) { props().forEach(x => { x.occupancy = Math.min(0.99, Math.max(0.15, Math.round((x.occupancy + dp) * 1000) / 1000)); }); }
  function pol(d) { const b = G().board; b.politicalCapital = Math.max(0, (b.politicalCapital || 0) + d); }
  function div(p) { const c = G().company; c.dividendPerShare = Math.round(c.dividendPerShare * (1 + p) * 1000) / 1000; }
  function remember(id, pts, why) { try { if (window.Directors && Directors.has(id)) Directors.remember(id, pts, why); } catch (e) {} }
  /* ESG 是 Story 算出来的（base + 各项举措），所以这里塞一条 rec: 0 的举措。 */
  function esg(d) {
    try {
      if (!(window.Story && Story.S)) return;
      const s = Story.S(); if (!s.esg) return;
      const e = s.esg; e.items = e.items || [];
      const g = G(), q = (g.totalQuartersElapsed ? g.totalQuartersElapsed() : 1);
      e.items.push({ id: 'act_' + Math.random().toString(36).slice(2, 8), name: T('the century programme', '世纪工程'), pts: Math.round(d), rec: 0, q: q, y: g.meta ? g.meta.year : 1 });
    } catch (e) {}
  }

  const acts = () => { const g = G(); if (!g.mod) g.mod = {}; if (!g.mod.acts) g.mod.acts = {}; return g.mod.acts; };
  /* 第二幕选了哪一条，第三幕要接着往下写。 */
  const picks = () => { const g = G(); if (!g.mod) g.mod = {}; if (!g.mod.picks) g.mod.picks = {}; return g.mod.picks; };
  const once = id => !acts()[id];
  const mark = (id, pick) => { const g = G(); if (g.meta) acts()[id] = g.meta.year; if (pick) picks()[id] = pick; };
  const pickOf = id => { try { return picks()[id] || ''; } catch (e) { return ''; } };

  /* -- 只读别人的状态：任何一步读不到就当作"还没发生" ------------------------- */
  const SS = () => { try { return (window.Story && Story.S) ? Story.S() : {}; } catch (e) { return {}; } };
  const stage = k => { try { return (SS()[k] || {}).stage || 'wait'; } catch (e) { return 'wait'; } };
  const war = () => { try { return (window.War && War.W) ? War.W() : null; } catch (e) { return null; } };
  const harlow = () => { try { return (window.Story && Story.H) ? Story.H() : null; } catch (e) { return null; } };
  const towerEnd = () => { try { return (window.Tower && Tower.ending) ? Tower.ending() : 'none'; } catch (e) { return 'none'; } };

  /* 哪张牌在"故事没演过"的情况下、从哪一年起也能出；以及该配哪段迟到开场 */
  const LATE_YEAR = { act_kessler_2: 30, act_harlow_2: 26, act_tower_2: 32, act_gary_2: 24, act_port_2: 24, act_levi_2: 28 };
  const LATE_KIND = { act_kessler_2: ['war', 'Kessler'], act_harlow_2: ['harlow', 'Harlow'], act_tower_2: ['tower', 'Celestial Heights'],
                      act_gary_2: ['gary', 'Gary'], act_port_2: ['port', 'Port Logistics'], act_levi_2: ['levi', 'Levi'] };

  const act = (id, minYear, when, build, fallbackYear) => ({
    id: id,
    validIn: null,
    when: () => {
      const g = G();
      if (!g.meta || g.meta.gameOver) return false;
      if (g.meta.year < minYear) return false;
      if (!once(id)) return false;
      try { if (when()) return true; } catch (e) { /* fall through to the late gate */ }
      /* 百年局的关键：玩家可能在第 3–15 年根本没把这条剧本推到终局。
         那就别让它永远锁着——到了 fallbackYear，机会换一副面孔再回来。 */
      const fy = fallbackYear || LATE_YEAR[id] || 0;
      return !!(fy && g.meta.year >= fy);
    },
    build: () => {
      const k = build();
      try {
        const lk = LATE_KIND[id];
        if (k && lk && !started(lk[0])) k.body = latePrelude(lk[0], lk[1]) + (k.body || '');
      } catch (e) {}
      return k;
    },
  });

  /* 这条故事线到底"演过没有" */
  const STARTED = {
    war:    () => { const w = war(); return !!(w && (w.ending || ['war', 'crisis', 'siege'].indexOf(w.stage) > -1)); },
    harlow: () => { const h = harlow(); return !!(h && h.result); },
    tower:  () => towerEnd() !== 'none',
    gary:   () => ['run', 'sold', 'ended', 'voted_down'].indexOf(stage('gary')) > -1,
    port:   () => ['owned', 'settled', 'won', 'lost', 'declined', 'walked', 'held'].indexOf(stage('port')) > -1,
    levi:   () => ['hired', 'passed', 'quit'].indexOf(stage('levi')) > -1,
  };
  const started = k => { try { return !!(STARTED[k] && STARTED[k]()); } catch (e) { return false; } };

  /* 迟到版开场：告诉玩家"当年这事没演完，现在换了条件重来" */
  function latePrelude(kind, who) {
    if (started(kind)) return '';
    return T('<i>(You never took ' + who + ' to the end back then — the city moved on without you. The same problem comes back around, on different terms.)</i><br><br>',
             '<i>（当年你没把' + who + '这件事推到终局——城市自己往下走了。同样的麻烦换了条件，又回来了。）</i><br><br>');
  }

  const CARDS = [

    /* 1. Kessler 的第二代 */
    act('act_kessler_2', 22, () => { const w = war(); return w && (w.ending || ['war', 'crisis', 'siege'].indexOf(w.stage) > -1); }, () => {
      const w = war() || {}, end = w.ending || (w.stage === 'war' ? 'cold' : 'siege');
      const beaten = end === 'takeover' || end === 'prey';
      const px = Math.max(30, Math.round(assets() * 0.08));
      return {
        title: T('A Kessler comes back', 'Kessler 家的人回来了'),
        body: (beaten
                ? T('Rennick is a shell now, and Brett Kessler\'s daughter runs what is left of it. She wants to sell us the last building her father would not part with, at the price he once quoted us.',
                    'Rennick 如今只剩个空壳，Brett Kessler 的女儿在打理剩下的东西。她想把父亲当年死也不卖的那栋楼卖给我们，价钱还是他当年报的那个。')
                : T('Rennick survived the war and Brett Kessler has retired to Florida. His daughter runs it now, and she is not her father: she wants a deal, not a feud.',
                    'Rennick 熬过了那场战争，Brett Kessler 退到佛罗里达去了。现在是他女儿在管，她不是她父亲：她要的是交易，不是世仇。')) +
              T('<br><br><i>The old hostility is a decade old. Buildings, however, do not care who owns them.</i>',
                '<br><br><i>那点宿怨已经是十年前的事了。楼本身并不在乎谁拥有它。</i>'),
        choices: [
          { label: T('Buy the landmark at her price', '按她的价钱买下那栋地标'),
            detail: T('Cash −' + money(px) + ', NOI +6%, Chen +1.', '现金 −' + money(px) + '，NOI +6%，Chen +1。'),
            apply() { mark('act_kessler_2', 'buy'); cash(-px); noi(0.06); remember('chen', 1, T('you bought the Kessler landmark', '你买下了 Kessler 的地标'));
              return T('Signed in the same room her father tore up the last offer in.', '签约的房间，正是她父亲当年撕掉报价的那间。'); } },
          { label: T('Poach her leasing team instead', '挖走她的租赁团队'),
            detail: T('Cash −' + money(Math.round(px * 0.25)) + ', occupancy +3 pts, Kessler family −.', '现金 −' + money(Math.round(px * 0.25)) + '，出租率 +3 个点。'),
            apply() { mark('act_kessler_2', 'poach'); cash(-Math.round(px * 0.25)); occ(0.03); remember('mansour', 1, T('the leasing team came over', '租赁团队跳槽过来了'));
              return T('Four brokers and their contact books walked across the street.', '四名经纪人带着客户名单过街而来。'); } },
          { label: T('Let the family be', '让这一家人安静过日子'),
            detail: T('Nothing changes; Williams notes the restraint.', '什么都不变；Williams 注意到了这份克制。'),
            apply() { mark('act_kessler_2', 'be'); remember('williams', 1, T('you let the Kesslers be', '你没再找 Kessler 家的麻烦'));
              return T('No deal. Some feuds are worth ending by simply stopping.', '没做。有些世仇，停下就算结束了。'); } },
        ],
      };
    }),

    /* 2. Harlow 的 20 年租约 */
    act('act_harlow_2', 20, () => { const h = harlow(); return !!(h && h.result && props().length); }, () => {
      const h = harlow() || {};
      const good = /healthy|survived|repaid|turnaround|family/.test(h.result || '');
      const sale = Math.max(25, Math.round(assets() * 0.09));
      const fresh = Math.max(4, Math.round(assets() * 0.015));
      return {
        title: T('Twenty years on: the Harlow lease', '二十年后：Harlow 的租约'),
        body: (good
                ? T('Harlow Grocers is still in the distribution centre, and the twenty-year lease is up. Bob is retired; the company is run by people who were in school when we signed it.',
                    'Harlow Grocers 还在那个配送中心里，二十年租约到期了。Bob 已经退休，如今管公司的人，当年签这份租约时还在念书。')
                : T('The tenant in the distribution centre is not Harlow any more: the receivers sold the brand years ago. The lease, however, is still ours to negotiate.',
                    '配送中心里的租户早就不是 Harlow 了：清算人多年前就把品牌卖了。但租约还在我们手上重新谈。')) +
              T('<br><br><i>Twenty years of a good tenant is the best thing that happens to a landlord, and it is now just a line in a rent roll.</i>',
                '<br><br><i>二十年好租户，是业主能遇到的最好的事；此刻它只是租金账上的一行。</i>'),
        choices: [
          { label: T('Re-let at today’s market rent', '按今天的市场租金重签'),
            detail: T('Rent +5%, occupancy −2 pts while it re-lets.', '租金 +5%，重租期间出租率 −2 个点。'),
            apply() { mark('act_harlow_2'); noi(0.05); occ(-0.02); remember('williams', 0.5, T('you pushed the rent up', '你把租金提了上去'));
              return T('New lease, new rent, three empty months in between.', '新租约、新租金，中间空了三个月。'); } },
          { label: T('Sell the centre', '卖掉配送中心'),
            detail: T('Cash +' + money(sale) + ', NOI −6%. Chen +0.5 (capital recycled).', '现金 +' + money(sale) + '，NOI −6%。Chen +0.5（资本回收）。'),
            apply() { mark('act_harlow_2', 'sold'); cash(sale); noi(-0.06); remember('chen', 0.5, T('you recycled the capital', '你回收了资本'));
              return T('Sold above the guide. The buyer wants it for data, not groceries.', '高于指导价成交。买家要改数据中心，不要杂货。'); } },
          { label: T('Keep the tenant, keep the rent', '留住租户，维持租金'),
            detail: T('Rent +1%, occupancy +2 pts, Hassan +1.', '租金 +1%，出租率 +2 个点，Hassan +1。'),
            apply() { mark('act_harlow_2', 'keep'); noi(0.01); occ(0.02); remember('hassan', 1, T('you kept the building let', '你让楼继续租满'));
              return T('Signed for another ten years at almost the old number.', '又签了十年，租金几乎是老价钱。'); } },
        ],
      };
    }),

    /* 3. 塔楼的第二十五年 */
    act('act_tower_2', 25, () => towerEnd() !== 'none', () => {
      const e = towerEnd();
      const invest = Math.max(20, Math.round(assets() * 0.06));
      return {
        title: T('The tower is twenty-five', '塔楼二十五岁了'),
        body: (e === 'ghost' ? T('The tower never filled. At twenty-five it is an expensive monument with a famous lobby.',
                                 '塔楼始终没填满。二十五年过去，它是一座有着著名大堂的昂贵纪念碑。')
              : T('Celestial Heights is twenty-five: the lifts, the plant, the curtain wall are all due at once. It is also, finally, the address people want.',
                  'Celestial Heights 二十五岁了：电梯、机电、幕墙同时到期。但它终于是人们想进的地址了。')) +
              T('<br><br><i>Every trophy asset reaches this year. What you do in it decides whether it becomes a landmark or a liability.</i>',
                '<br><br><i>每一栋招牌楼都会走到这一年。你在这一年做的事，决定它是地标还是包袱。</i>'),
        choices: [
          { label: T('Refurbish it properly', '正经翻新'),
            detail: T('Cash −' + money(invest) + ', NOI +8%, Hassan +1.', '现金 −' + money(invest) + '，NOI +8%，Hassan +1。'),
            apply() { mark('act_tower_2'); cash(-invest); noi(0.08); remember('hassan', 1, T('you kept the tower fit for purpose', '你让塔楼继续配得上它的位置'));
              return T('Two years of works, then the best building in Riverton again.', '两年施工，然后又是 Riverton 最好的楼。'); } },
          { label: T('Convert the lower floors to flats', '把低层改成公寓'),
            detail: T('Cash −' + money(Math.round(invest * 0.5)) + ', occupancy +4 pts, NOI −2%.', '现金 −' + money(Math.round(invest * 0.5)) + '，出租率 +4 个点，NOI −2%。'),
            apply() { mark('act_tower_2'); cash(-Math.round(invest * 0.5)); occ(0.04); noi(-0.02); remember('mansour', 1, T('you converted the tower', '你改造了塔楼'));
              return T('Forty flats in the podium, and the lifts finally fill.', '裙楼里做了四十套公寓，电梯终于有人用了。'); } },
          { label: T('Sell it while it is famous', '趁它还有名卖掉'),
            detail: T('Cash +' + money(Math.max(40, Math.round(assets() * 0.12))) + ', NOI −10%, Williams −1.', '现金 +' + money(Math.max(40, Math.round(assets() * 0.12))) + '，NOI −10%，Williams −1。'),
            apply() { mark('act_tower_2'); cash(Math.max(40, Math.round(assets() * 0.12))); noi(-0.10); remember('williams', -1, T('you sold Sebastian’s tower', '你卖掉了 Sebastian 的塔楼'));
              return T('Sold to a sovereign fund. The plaque in the lobby will stay.', '卖给了一家主权基金。大堂里的铜牌会留下。'); } },
        ],
      };
    }),

    /* 4. Gary 的合同 */
    act('act_gary_2', 18, () => ['run', 'sold', 'ended', 'voted_down'].indexOf(stage('gary')) > -1, () => {
      const fee = Math.max(1, Math.round(assets() * 0.004 * 10) / 10);
      return {
        title: T('Gary wants to renew Lakeside', 'Gary 想续签 Lakeside'),
        body: T('The management contract is up for renewal. Gary has brought a spreadsheet, a golf story and a proposal: another ten years, and he will cut his fee slightly.',
                '管理合同到期了。Gary 带着一张表、一个高尔夫的故事和一个提案来了：再签十年，他愿意把费用略微降一点。') +
              T('<br><br><i>Family is cheaper than the market until it is not.</i>',
                '<br><br><i>家人比市场便宜——直到有一天不再便宜。</i>'),
        choices: [
          { label: T('Renew at the lower fee', '按更低的费用续签'),
            detail: T('Cash −' + money(fee) + ', NOI +2%, Gary stays happy.', '现金 −' + money(fee) + '，NOI +2%，Gary 满意。'),
            apply() { mark('act_gary_2'); cash(-fee); noi(0.02);
              return T('Signed over Thanksgiving. He brought a pie.', '感恩节签的。他带了个派来。'); } },
          { label: T('Bring it in-house', '收回自营'),
            detail: T('Cash −' + money(Math.max(3, Math.round(assets() * 0.01))) + ', occupancy +2 pts.', '现金 −' + money(Math.max(3, Math.round(assets() * 0.01))) + '，出租率 +2 个点。'),
            apply() { mark('act_gary_2'); cash(-Math.max(3, Math.round(assets() * 0.01))); occ(0.02);
              return T('A team of six, hired properly. Gary did not come to Thanksgiving.', '正经招了六个人的团队。Gary 没来感恩节。'); } },
          { label: T('End it', '终止合同'),
            detail: T('Cash 0, NOI −3%, occupancy −2 pts, but the overheads go.', '现金 0，NOI −3%，出租率 −2 个点，但管理费省下了。'),
            apply() { mark('act_gary_2'); noi(-0.03); occ(-0.02);
              return T('Terminated. The buildings noticed first.', '终止了。最先察觉到的是楼。'); } },
        ],
      };
    }),

    /* 5. Port Logistics 的冷库 */
    act('act_port_2', 18, () => ['owned', 'settled', 'won', 'lost', 'declined', 'walked', 'held'].indexOf(stage('port')) > -1, () => {
      const capex = Math.max(8, Math.round(assets() * 0.03 * 10) / 10);
      return {
        title: T('The cold store needs new plant', '冷库要换设备'),
        body: T('Ammonia, not refrigerant; forty years old; the insurer has written twice. Replacing it costs <b>' + money(capex) + '</b>, and the operator will sign another fifteen years for it.',
                '氨制冷，不用氟利昂；四十年了；保险公司已经写了两封信。换掉要 <b>' + money(capex) + '</b>，运营商愿意为此再签十五年。') +
              T('<br><br><i>Industrial assets are a machine. The machine has a maintenance schedule, and you have a board.</i>',
                '<br><br><i>工业资产就是一台机器。机器有自己的保养表，而你有董事会。</i>'),
        choices: [
          { label: T('Replace the plant', '换新设备'),
            detail: T('Cash −' + money(capex) + ', NOI +6%, Okafor +0.5 (it is also the safer choice).', '现金 −' + money(capex) + '，NOI +6%，Okafor +0.5（这也是更安全的选择）。'),
            apply() { mark('act_port_2'); cash(-capex); noi(0.06); remember('okafor', 0.5, T('you replaced the plant', '你换了设备'));
              return T('Installed over two summers. The premium fell by 40%.', '两个夏天装完。保费降了四成。'); } },
          { label: T('Re-let to a new operator instead', '换个运营商重租'),
            detail: T('Cash +' + money(Math.round(capex * 0.6)) + ' (a contribution), NOI −3%, occupancy +2 pts.', '现金 +' + money(Math.round(capex * 0.6)) + '（对方出的一部分），NOI −3%，出租率 +2 个点。'),
            apply() { mark('act_port_2'); cash(Math.round(capex * 0.6)); noi(-0.03); occ(0.02);
              return T('The new operator put the money in and took the risk.', '新运营商出钱、担风险。'); } },
          { label: T('Patch it and carry on', '修修补补继续用'),
            detail: T('Cash −' + money(Math.round(capex * 0.15)) + ', NOI unchanged; Okafor −1.', '现金 −' + money(Math.round(capex * 0.15)) + '，NOI 不变；Okafor −1。'),
            apply() { mark('act_port_2'); cash(-Math.round(capex * 0.15)); remember('okafor', -1, T('you patched the cold store', '你只是补了补冷库'));
              return T('The insurer asked for a third letter.', '保险公司发来了第三封信。'); } },
        ],
      };
    }),

    /* 6. Levi 的模型，十年之后 */
    act('act_levi_2', 20, () => ['hired', 'passed', 'quit'].indexOf(stage('levi')) > -1, () => {
      const hired = stage('levi') === 'hired';
      const fee = Math.max(1, Math.round(assets() * 0.003 * 10) / 10);
      return {
        title: T('Levi’s model, ten years on', 'Levi 的模型，十年之后'),
        body: (hired
                ? T('He has been right twice and wrong once, and he wants to publish the model. Publishing it would replace our forecasts with a public one, and our advantage with a footnote.',
                    '他两次对了，一次错了，现在他想把模型发表。发表之后，我们的预测会变成公开的，而我们的优势会变成一行脚注。')
                : T('Levi never signed. He is at Wexmoor now, and he has published the model. He is on the phone offering to consult — at a price.',
                    'Levi 当年没签。他现在在 Wexmoor，模型已经发表。他打电话来问要不要咨询——按市价。')) +
              T('<br><br><i>Analysts are not assets. They are rented, like everything else in this business.</i>',
                '<br><br><i>分析师不是资产。和这行里其他东西一样，他们只出租。</i>'),
        choices: [
          { label: T('Keep it inside', '留在内部'),
            detail: T('Political capital +1, Petrova +0.5 (governance is clean).', '政治资本 +1，Petrova +0.5（治理干净）。'),
            apply() { mark('act_levi_2'); pol(1); remember('petrova', 0.5, T('you kept the model private', '你把模型留在内部'));
              return T('The paper stays in the drawer. So does the advantage.', '论文留在抽屉里。优势也是。'); } },
          { label: T('Publish it', '发表'),
            detail: T('Cash −' + money(fee) + ' (a conference and lawyers), ESG +? no: reputation; Chen +1.', '现金 −' + money(fee) + '（会议与律师），Chen +1。'),
            apply() { mark('act_levi_2'); cash(-fee); remember('chen', 1, T('you published the research', '你发表了这份研究'));
              return T('The journal took it. Three rivals started using our language.', '期刊收了。三家对手开始用我们的说法。'); } },
          { label: T('Let him go his own way', '让他自己走'),
            detail: T('Nothing spent; he takes the model to Wexmoor.', '不花钱；他把模型带到 Wexmoor。'),
            apply() { mark('act_levi_2'); remember('petrova', -0.5, T('Levi left with the model', 'Levi 带着模型走了'));
              return T('He was polite about it. He always is.', '他很客气地说了再见。他一向客气。'); } },
        ],
      };
    }),

    /* ---- 第三幕：第二幕之后十几年，同一条线的终局 ---- */

    act('act_kessler_3', 34, () => { const y = acts()['act_kessler_2']; return !!y && G().meta.year >= y + 12; }, () => {
      const p = pickOf('act_kessler_2');
      const buyback = Math.max(40, Math.round(assets() * 0.12));
      const rump = Math.max(30, Math.round(assets() * 0.10));
      const body = p === 'buy'
        ? T('She wants the landmark back. Rennick\'s rump has merged into a fund, and the fund will pay a premium for the address her father built.',
            '她想把那栋地标买回去。Rennick 剩下的东西并进了一家基金，而基金愿意为她父亲盖的那个门牌付溢价。')
        : p === 'poach'
          ? T('The leasing team we took has been calling our tenants. She is not her father: she does not want a war, she wants our rent roll.',
              '当年挖过来的租赁团队，如今在给我们的租户打电话。她不是她父亲：她要的不是战争，是我们的租金账。')
          : T('The Kesslers have wound the company up. The last buildings go to a fund that has no interest in Riverton and no memory of the feud.',
              'Kessler 家把公司清盘了。最后几栋楼落到一家对 Riverton 毫无兴趣、也完全不记得那场宿怨的基金手里。');
      return {
        title: T('Rennick, the last chapter', 'Rennick 的最后一章'),
        body: body + T('<br><br><i>Every rivalry ends the same way: one of you becomes an institution and the other becomes a footnote.</i>',
                       '<br><br><i>所有宿怨的结局都一样：一方成了机构，另一方成了脚注。</i>'),
        choices: [
          { label: T('Sell the landmark back at her premium', '按她的溢价把地标卖回去'),
            detail: T('Cash +' + money(buyback) + ', NOI −6%; Williams −0.5.', '现金 +' + money(buyback) + '，NOI −6%；Williams −0.5。'),
            apply() { mark('act_kessler_3', 'sell'); cash(buyback); noi(-0.06); remember('williams', -0.5, T('you sold the landmark', '你卖掉了那栋地标'));
              return T('The plaque on the door changes. The building does not care.', '门上的牌子换了。楼并不在乎。'); } },
          { label: T('Take her fund\'s rump portfolio', '接下她基金剩下的一揽子物业'),
            detail: T('Cash −' + money(rump) + ', NOI +9%; Chen +1.', '现金 −' + money(rump) + '，NOI +9%；Chen +1。'),
            apply() { mark('act_kessler_3', 'rump'); cash(-rump); noi(0.09); remember('chen', 1, T('you bought Rennick\'s rump', '你买下 Rennick 的剩余资产'));
              return T('Four buildings, two of them decent, at a price nobody else would pay.', '四栋楼，其中两栋还行，价钱没人愿意出。'); } },
          { label: T('Hold everything and let her wait', '按住不动，让她等着'),
            detail: T('No cash moves; Hassan +1 (nothing sold).', '不动现金；Hassan +1（什么都没卖）。'),
            apply() { mark('act_kessler_3', 'hold'); remember('hassan', 1, T('you kept the portfolio intact', '你让组合保持完整'));
              return T('She wrote three more letters. Nobody on our side read them.', '她又写了三封信。我们这边没人看。'); } },
        ],
      };
    }),

    act('act_harlow_3', 32, () => { const y = acts()['act_harlow_2']; return !!y && G().meta.year >= y + 12; }, () => {
      const p = pickOf('act_harlow_2');
      const back = Math.max(35, Math.round(assets() * 0.12));
      const grow = Math.max(20, Math.round(assets() * 0.07));
      const body = p === 'sold'
        ? T('The buyer turned our distribution centre into a data hall, and it is worth four times what we sold it for. The fund that owns it now wants a partner with a rent roll.',
            '买家把我们的配送中心改成了数据机房，如今价值是我们卖出价的四倍。持有它的基金想要一个带租金账的合伙人。')
        : T('Grocery has consolidated into three national chains. The one that owns our tenant wants every distribution centre on the corridor — including ours.',
            '杂货业已经并成三家全国连锁。持有我们租户的那一家，想要走廊上所有配送中心——包括我们这座。');
      return {
        title: T('What the warehouse became', '那间仓库后来变成了什么'),
        body: body + T('<br><br><i>The best industrial decisions are made twenty years after the lease is signed.</i>',
                       '<br><br><i>工业物业最好的决定，往往在租约签下二十年后才做。</i>'),
        choices: [
          { label: T('Buy into the data conversion', '入股数据中心改造'),
            detail: T('Cash −' + money(grow) + ', NOI +7%, ESG +2.', '现金 −' + money(grow) + '，NOI +7%，ESG +2。'),
            apply() { mark('act_harlow_3', 'data'); cash(-grow); noi(0.07); remember('chen', 0.5, T('you bought into the conversion', '你入股了改造'));
              return T('Half the hall is ours. The tenants are companies nobody in Riverton has heard of.', '机房有一半是我们的。租户是 Riverton 没人听说过的公司。'); } },
          { label: T('Sell to the national chain', '卖给那家全国连锁'),
            detail: T('Cash +' + money(back) + ', NOI −5%.', '现金 +' + money(back) + '，NOI −5%。'),
            apply() { mark('act_harlow_3', 'sell2'); cash(back); noi(-0.05); remember('williams', 0.5, T('you sold at the top of the cycle', '你在周期顶部卖出'));
              return T('Sold above guide. Two hundred jobs moved to Ohio.', '高于指导价成交。两百个岗位搬去了俄亥俄。'); } },
          { label: T('Extend the lease and regear the rent', '续租并重定租金'),
            detail: T('Rent +3%, occupancy +2 pts, Hassan +1.', '租金 +3%，出租率 +2 个点，Hassan +1。'),
            apply() { mark('act_harlow_3', 'extend'); noi(0.03); occ(0.02); remember('hassan', 1, T('you kept the corridor let', '你让走廊继续租满'));
              return T('Another fifteen years, indexed to inflation, which it turns out is the whole game.', '又十五年，挂钩通胀——说到底这门生意就是这个。'); } },
        ],
      };
    }),

    act('act_tower_3', 36, () => { const y = acts()['act_tower_2']; return !!y && G().meta.year >= y + 12; }, () => {
      const spinCash = () => Math.max(50, Math.round(assets() * 0.14));   // 注意别遮住模块级的 cash()
      return {
        title: T('What the tower is for', '塔楼到底用来做什么'),
        body: T('The tower has outlived every argument about it. It is now simply the address in Riverton, and the city wants to put its name on the observation deck.',
                '关于这座塔的争论，它自己活过了所有。如今它就是 Riverton 的那个门牌，而城市想在观景台上署自己的名。') +
              T('<br><br><i>A trophy is only worth what you can do with it in the third decade.</i>',
                '<br><br><i>招牌资产的价值，取决于第三个十年你拿它做什么。</i>'),
        choices: [
          { label: T('Give the city the deck', '把观景台交给城市'),
            detail: T('Political capital +2, ESG +6; Williams +0.5.', '政治资本 +2，ESG +6；Williams +0.5。'),
            apply() { mark('act_tower_3', 'city'); pol(2); esg(6); remember('williams', 0.5, T('the tower became a civic building', '塔楼成了市政建筑'));
              return T('The deck is free on Sundays. So is the publicity.', '周日观景台免费。宣传效果也是。'); } },
          { label: T('Spin it into its own listed vehicle', '把它拆成独立上市平台'),
            detail: T('Cash +' + money(spinCash()) + ', NOI −3%; Chen +1.', '现金 +' + money(spinCash()) + '，NOI −3%；Chen +1。'),
            apply() { mark('act_tower_3', 'spin'); cash(spinCash()); noi(-0.03); remember('chen', 1, T('you spun the tower out', '你把塔楼分拆上市'));
              return T('A separate listed company, one asset, a very good lobby.', '一家独立上市公司，一项资产，一个很棒的大堂。'); } },
          { label: T('Keep it and keep it full', '留着，继续租满'),
            detail: T('Rent +4%, occupancy +2 pts, Hassan +1.', '租金 +4%，出租率 +2 个点，Hassan +1。'),
            apply() { mark('act_tower_3', 'keep'); noi(0.04); occ(0.02); remember('hassan', 1, T('you kept the tower let', '你让塔楼保持满租'));
              return T('Ninety-six per cent let, twenty-two years after the ribbon.', '剪彩二十二年后，出租率 96%。'); } },
        ],
      };
    }),

    act('act_gary_3', 30, () => { const y = acts()['act_gary_2']; return !!y && G().meta.year >= y + 10; }, () => {
      const buyFirm = Math.max(6, Math.round(assets() * 0.015));
      return {
        title: T('Gary wants to sell you Lakeside', 'Gary 想把 Lakeside 卖给我们'),
        body: T('He is sixty-eight and his daughter does not want the business. He would rather sell it to family — at a price that is, he says, family.',
                '他六十八岁了，女儿不想要这门生意。他更愿意卖给自家人——按他的说法，是个"家里人价"。') +
              T('<br><br><i>Family prices are never family prices. That is the whole point of the phrase.</i>',
                '<br><br><i>"家里人价"从来不是家里人价。这句话的意义正在于此。</i>'),
        choices: [
          { label: T('Buy the firm at his number', '按他的价钱买下公司'),
            detail: T('Cash −' + money(buyFirm) + ', NOI +3%, Hassan +1.', '现金 −' + money(buyFirm) + '，NOI +3%，Hassan +1。'),
            apply() { mark('act_gary_3', 'buy'); cash(-buyFirm); noi(0.03); remember('hassan', 1, T('you bought Lakeside', '你买下了 Lakeside'));
              return T('Eleven staff, one van, forty years of keys.', '十一名员工、一辆面包车、四十年的钥匙。'); } },
          { label: T('Offer him a management buyout instead', '让他自己做管理层收购'),
            detail: T('Cash +' + money(Math.max(1, Math.round(buyFirm * 0.2))) + ' (we sell the stake), NOI −2%.', '现金 +' + money(Math.max(1, Math.round(buyFirm * 0.2))) + '（卖掉我们的股份），NOI −2%。'),
            apply() { mark('act_gary_3', 'mbo'); cash(Math.max(1, Math.round(buyFirm * 0.2))); noi(-0.02);
              return T('He borrowed against the van and the contracts. Good luck to him.', '他拿面包车和合同去抵押借钱。祝他好运。'); } },
          { label: T('Say no, and mean it', '拒绝，并且说清楚'),
            detail: T('Petrova +0.5 (no related-party deal), Gary stops calling.', 'Petrova +0.5（没有关联交易），Gary 不再打电话。'),
            apply() { mark('act_gary_3', 'no'); remember('petrova', 0.5, T('you refused the family deal', '你拒绝了家族交易'));
              return T('He sold it to a competitor in the spring.', '他春天卖给了一家竞争对手。'); } },
        ],
      };
    }),

    act('act_port_3', 30, () => { const y = acts()['act_port_2']; return !!y && G().meta.year >= y + 10; }, () => {
      const offer = Math.max(45, Math.round(assets() * 0.14));
      return {
        title: T('A cold-chain REIT wants Port Logistics', '一家冷链 REIT 想要 Port Logistics'),
        body: T('They have money, a listing and a map of the eastern seaboard with one hole in it. The hole is ours.',
                '他们有钱、有上市平台，还有一张东海岸地图，上面有一个窟窿。那个窟窿就是我们。') +
              T('<br><br><i>Every asset has one buyer for whom it is worth more than it is worth.</i>',
                '<br><br><i>每一项资产，都存在一个觉得它比它本身更值钱的买家。</i>'),
        choices: [
          { label: T('Sell at their premium', '按他们的溢价卖掉'),
            detail: T('Cash +' + money(offer) + ', NOI −9%; Chen +1.', '现金 +' + money(offer) + '，NOI −9%；Chen +1。'),
            apply() { mark('act_port_3', 'sell'); cash(offer); noi(-0.09); remember('chen', 1, T('you sold Port at a premium', '你溢价卖掉了 Port'));
              return T('Signed in a hotel bar. The ammonia plant is their problem now.', '在酒店酒吧签的字。氨制冷设备现在是他们的问题了。'); } },
          { label: T('Do a joint venture instead', '改成合资'),
            detail: T('Cash +' + money(Math.round(offer * 0.4)) + ', NOI −2%, Okafor +0.5.', '现金 +' + money(Math.round(offer * 0.4)) + '，NOI −2%，Okafor +0.5。'),
            apply() { mark('act_port_3', 'jv'); cash(Math.round(offer * 0.4)); noi(-0.02); remember('okafor', 0.5, T('you kept a share of Port', '你保留了 Port 的一部分'));
              return T('Forty-nine per cent sold, the keys still ours.', '卖掉 49%，钥匙还在我们手上。'); } },
          { label: T('Keep it', '留着'),
            detail: T('Nothing moves; the offer expires in a quarter.', '什么都不动；报价一个季度后失效。'),
            apply() { mark('act_port_3', 'hold'); remember('williams', 0.5, T('you did not sell the cold store', '你没有卖掉冷库'));
              return T('They bought a site in Delaware instead. We kept the ammonia.', '他们改在特拉华买了块地。我们把氨制冷留着。'); } },
        ],
      };
    }),

    act('act_levi_3', 34, () => { const y = acts()['act_levi_2']; return !!y && G().meta.year >= y + 12; }, () => {
      const fee = Math.max(2, Math.round(assets() * 0.004 * 10) / 10);
      return {
        title: T('Levi takes a board seat', 'Levi 进了董事会的席位'),
        body: T('He has been appointed to the board of a rival. He is not hostile; he is worse — he is informed. He calls to say so, politely.',
                '他被任命为一家对手的董事。他并不敌意；比敌意更麻烦——他什么都知道。他打电话来，客客气气地告诉你这件事。') +
              T('<br><br><i>Nothing in this industry is a secret for more than a quarter.</i>',
                '<br><br><i>这一行里，任何事保密都不超过一个季度。</i>'),
        choices: [
          { label: T('Put his firm on retainer', '把他的公司聘为顾问'),
            detail: T('Cash −' + money(fee) + ', political capital +1, Okafor −0.5.', '现金 −' + money(fee) + '，政治资本 +1，Okafor −0.5。'),
            apply() { mark('act_levi_3', 'retain'); cash(-fee); pol(1); remember('okafor', -0.5, T('you paid the analyst again', '你又给分析师付了钱'));
              return T('A retainer and a confidentiality clause. He signed both in ten minutes.', '一份顾问合同和一份保密条款。他十分钟就都签了。'); } },
          { label: T('Publish our own numbers first', '先把我们自己的数字公开'),
            detail: T('Chen +1, Petrova +0.5, ESG +? no: nothing spent.', 'Chen +1，Petrova +0.5，不花钱。'),
            apply() { mark('act_levi_3', 'publish'); remember('chen', 1, T('you published first', '你先公开了')); remember('petrova', 0.5, T('you chose disclosure', '你选择了披露'));
              return T('Our version went out on the wire at eight. His at ten.', '我们的版本八点发稿，他十点。'); } },
          { label: T('Ignore him', '不理他'),
            detail: T('Nothing spent; he will read our filings anyway.', '不花钱；他本来也会读我们的公告。'),
            apply() { mark('act_levi_3', 'ignore'); return T('He was on the call for eleven seconds.', '那通电话持续了十一秒。'); } },
        ],
      };
    }),

    /* ---- 世纪收购战：一条三段的线（威胁 → 代理权 → 表决） ---- */

    act('threat_stake', 45, () => true, () => {
      const buy = Math.max(40, Math.round(assets() * 0.05));
      return {
        title: T('Someone has bought 9.9% of us', '有人买下了我们 9.9%'),
        body: T('A sovereign fund has disclosed a stake just under the line that would force a bid. They say they are "supportive of management". Nobody says that and means it.',
                '一家主权基金披露了持股，刚好压在强制要约的门槛之下。他们说"支持现有管理层"。说这话的人从来不是这个意思。') +
              T('<br><br><i>The first disclosure is the cheapest moment to do something. It is also the moment nobody believes it is needed.</i>',
                '<br><br><i>第一次披露，是做点什么最便宜的时刻，也是所有人都不觉得需要做点什么的时刻。</i>'),
        choices: [
          { label: T('Buy back what we can', '能回购多少就回购多少'),
            detail: T('Cash −' + money(buy) + ', their stake diluted; Petrova +0.5.', '现金 −' + money(buy) + '，他们的持股被稀释；Petrova +0.5。'),
            apply() { mark('threat_stake', 'buy'); cash(-buy); remember('petrova', 0.5, T('you bought back stock', '你回购了股份'));
              return T('Treasury bought at market. They kept buying anyway.', '公司按市价回购。他们照样继续买。'); } },
          { label: T('Adopt a rights plan', '启用毒丸计划'),
            detail: T('Cash −' + money(Math.max(2, Math.round(assets() * 0.01))) + ', political capital −1; Williams −0.5.', '现金 −' + money(Math.max(2, Math.round(assets() * 0.01))) + '，政治资本 −1；Williams −0.5。'),
            apply() { mark('threat_stake', 'pill'); cash(-Math.max(2, Math.round(assets() * 0.01))); pol(-1); remember('williams', -0.5, T('you adopted a poison pill', '你启用了毒丸'));
              return T('The plan is filed. Two proxy advisers called it "entrenchment".', '计划已备案。两家代理顾问称之为"自我固守"。'); } },
          { label: T('Meet them properly', '正经见一面'),
            detail: T('Political capital +1; you learn what they actually want.', '政治资本 +1；你会知道他们到底想要什么。'),
            apply() { mark('threat_stake', 'talk'); pol(1);
              return T('They want a board seat, a buyback and no press. In that order.', '他们要一个董事席位、一次回购，以及没有媒体。按这个顺序。'); } },
        ],
      };
    }),

    act('threat_proxy', 46, () => { const y = acts()['threat_stake']; return !!y && G().meta.year >= y + 2; }, () => {
      return {
        title: T('They are running a slate', '他们提名了董事候选人'),
        body: T('The fund has nominated three directors for the annual meeting. Their letter uses the word "underperformance" eleven times and our name four.',
                '这家基金为年度会议提名了三名董事。他们的信里"表现落后"出现十一次，我们的名字出现四次。') +
              T('<br><br><i>A proxy fight is a referendum on you, held in public, with your own shareholders as the electorate.</i>',
                '<br><br><i>代理权之争就是一场针对你的公投，公开举行，选民是你的股东。</i>'),
        choices: [
          { label: T('Rally the long-term holders', '拉拢长期持有人'),
            detail: T('Political capital −2, Chen +1; the institutions hear from you first.', '政治资本 −2，Chen +1；机构先听到你的说法。'),
            apply() { mark('threat_proxy', 'rally'); pol(-2); remember('chen', 1, T('you fought for the vote', '你为表决全力一搏'));
              return T('Eleven calls in four days. Two of the three biggest funds are with us.', '四天打了十一个电话。三家最大基金里有两家站我们这边。'); } },
          { label: T('Give them one seat', '给他们一个席位'),
            detail: T('Political capital −0.5, Okafor +1; peace, for now.', '政治资本 −0.5，Okafor +1；暂时的和平。'),
            apply() { mark('threat_proxy', 'seat'); pol(-0.5); remember('okafor', 1, T('you settled with the fund', '你和基金谈和了'));
              return T('One seat, no slate. They will be back for the second seat.', '一个席位，撤回提名。他们会回来要第二个。'); } },
          { label: T('Buy the vote with a special dividend', '用特别股息买票'),
            detail: T('Cash −' + money(Math.max(20, Math.round(assets() * 0.04))) + ', dividend +3%; Petrova −0.5.', '现金 −' + money(Math.max(20, Math.round(assets() * 0.04))) + '，股息 +3%；Petrova −0.5。'),
            apply() { mark('threat_proxy', 'div'); cash(-Math.max(20, Math.round(assets() * 0.04))); div(0.03); remember('petrova', -0.5, T('you bought the vote with cash', '你用现金买了票'));
              return T('The special dividend was announced the same morning as their letter. Nobody missed the timing.', '特别股息和他们的公开信同一天上午宣布。没人看不懂这个时间点。'); } },
        ],
      };
    }),

    act('threat_vote', 47, () => { const y = acts()['threat_proxy']; return !!y && G().meta.year >= y + 2; }, () => {
      const p = pickOf('threat_proxy');
      const body = p === 'rally'
        ? T('The votes are in and it is close. Our side has the two big index funds; theirs has everyone who thinks we have been lucky for thirty years.',
            '票数出来了，很接近。我们这边是两家大指数基金；他们那边是所有认为我们这三十年只是运气好的人。')
        : p === 'seat'
          ? T('The compromise held: one seat, no fight. At the meeting their new director asked three questions that were better than ours.',
              '妥协生效了：一个席位，没有开战。会上他们的新董事问了三个问题，比我们的都好。')
          : T('The special dividend did its work, and the slate failed. Everyone knows what it cost, and nobody says it out loud.',
              '特别股息起了作用，提名落败。所有人都知道代价，但没人说出口。');
      return {
        title: T('The vote', '表决'),
        body: body + T('<br><br><i>Whatever happens today, the fund will still own the shares tomorrow.</i>',
                       '<br><br><i>不管今天结果如何，明天那家基金照样持有那些股份。</i>'),
        choices: [
          { label: T('Fight to the end', '战斗到底'),
            detail: T('Cash −' + money(Math.max(10, Math.round(assets() * 0.02))) + ', political capital −1; you win clean.', '现金 −' + money(Math.max(10, Math.round(assets() * 0.02))) + '，政治资本 −1；赢得干净。'),
            apply() { mark('threat_vote', 'fight'); cash(-Math.max(10, Math.round(assets() * 0.02))); pol(-1);
              return T('Two of three seats held. The fund\'s letter said "we respect the outcome". It did not.', '三个席位保住两个。基金的信里说"我们尊重结果"。它并不尊重。'); } },
          { label: T('Offer a standstill', '签一份停战协议'),
            detail: T('Cash −' + money(Math.max(15, Math.round(assets() * 0.03))) + ', political capital +1; three years of quiet.', '现金 −' + money(Math.max(15, Math.round(assets() * 0.03))) + '，政治资本 +1；三年安静。'),
            apply() { mark('threat_vote', 'standstill'); cash(-Math.max(15, Math.round(assets() * 0.03))); pol(1);
              return T('They agreed not to buy more for three years. In exchange, they got the second seat.', '他们答应三年内不再增持。代价是第二个席位。'); } },
          { label: T('Sell them the company', '把公司整个卖给他们'),
            detail: T('Run ends today. Cash +' + money(Math.max(60, Math.round(assets() * 0.18))) + ' for holders; you are done.', '今天就结束。股东拿到 ' + money(Math.max(60, Math.round(assets() * 0.18))) + '；你的任期到此。'),
            apply() { mark('threat_vote', 'sellout');
              const g = G();
              try { const s = Story.S(); s.war = s.war || {}; s.war.ending = 'prey'; } catch (e) {}
              try { if (window.Pay && Pay.onFired) Pay.onFired(); } catch (e) {}
              g.meta.gameOver = true; g.meta.gameWon = false;
              g.meta.gameOverReason = T('The board accepted the fund\u2019s offer. ' + ((g.company && g.company.name) || 'The company') + ' is theirs, and your term ended with the signature.',
                                        '董事会接受了基金的报价。' + ((g.company && g.company.name) || '公司') + ' 归他们了，你的任期在签字那天结束。');
              return T('Settlement in two quarters. The plaque in the lobby keeps the name until they change it.', '两个季度后交割。大堂的铜牌会留着，直到他们改名字。'); } },
          { label: T('Let them in as a partner', '让他们以合伙人身份进来'),
            detail: T('Cash +' + money(Math.max(40, Math.round(assets() * 0.10))) + ', NOI +2%, Chen −1.', '现金 +' + money(Math.max(40, Math.round(assets() * 0.10))) + '，NOI +2%，Chen −1。'),
            apply() { mark('threat_vote', 'partner'); cash(Math.max(40, Math.round(assets() * 0.10))); noi(0.02); remember('chen', -1, T('you sold a stake to the fund', '你把股份卖给了那家基金'));
              return T('They bought 15% at a premium and brought two of their buildings into our management.', '他们溢价买入 15%，并把两栋楼交给我们管理。'); } },
        ],
      };
    }),

    /* ---- 指数长征：给「指数宠儿」这个结局一条真正的路径 ---- */

    act('index_push_1', 26, () => {
      try { return !(window.IndexFund && IndexFund.included && IndexFund.included()); } catch (e) { return false; }
    }, () => {
      const irCost = Math.max(4, Math.round(assets() * 0.02 * 10) / 10);
      const buyCost = Math.max(20, Math.round(assets() * 0.06 * 10) / 10);
      return {
        title: T('The index provider publishes its tests', '指数供应商把测试标准贴在墙上'),
        body: T('Three tests, reviewed twice a year: size, no loss year, and no single holder above the line. Everybody in Riverton knows the tests. Almost nobody plans for them.',
                '三项测试，一年复核两次：市值够不够、有没有亏损年、有没有单一持有人越过门槛。Riverton 人人都知道这三条，几乎没人真的为它做准备。') +
              T('<br><br><i>Index money is the cheapest capital in the market, and it is allocated by a spreadsheet.</i>',
                '<br><br><i>指数资金是市场上最便宜的钱，而它是由一张表格分配的。</i>'),
        choices: [
          { label: T('Build an investor-relations function', '搭一个投资者关系团队'),
            detail: T('Cash −' + money(irCost) + ', political capital +1; the story gets told properly.', '现金 −' + money(irCost) + '，政治资本 +1；故事终于被好好讲出去。'),
            apply() { mark('index_push_1', 'ir'); cash(-irCost); pol(1);
              return T('Two analysts, one phone line, and a deck that finally answers the questions.', '两位分析师、一条电话线，和一份终于能回答问题的材料。'); } },
          { label: T('Buy scale that shows up in the numbers', '买一栋立刻增厚数字的楼'),
            detail: T('Cash −' + money(buyCost) + ', NOI +5%.', '现金 −' + money(buyCost) + '，NOI +5%。'),
            apply() { mark('index_push_1', 'scale'); cash(-buyCost); noi(0.05); remember('chen', 0.5, T('you bought for size', '你为规模买楼'));
              return T('One building, one quarter, one line in the index test.', '一栋楼、一个季度、指数测试上的一行。'); } },
          { label: T('Let the numbers speak for themselves', '让数字自己说话'),
            detail: T('Nothing spent. Also nothing done.', '不花钱，也不做事。'),
            apply() { mark('index_push_1', 'wait');
              return T('The tests will be run anyway. They always are.', '测试照样会跑。它们一直是照跑的。'); } },
        ],
      };
    }),

    act('index_push_2', 27, () => { const y = acts()['index_push_1']; return !!y && G().meta.year >= y + 2; }, () => {
      return {
        title: T('The consultation paper', '征询文件'),
        body: T('Before the review they publish a paper: free float, board independence, and "engagement with index providers". There is a box to tick if you want to be heard.',
                '评审之前他们会发一份征询文件：流通盘、董事会独立性，以及"与指数供应商的沟通"。想被听见，就在框里打勾。') +
              T('<br><br><i>Most companies do not reply. That is why the ones that do get remembered.</i>',
                '<br><br><i>大多数公司不回。所以回了的那些会被记住。</i>'),
        choices: [
          { label: T('Place shares to widen the float', '增发扩大流通盘'),
            detail: T('Cash +' + money(Math.max(15, Math.round(assets() * 0.04))) + '; dilution; Petrova −0.5.', '现金 +' + money(Math.max(15, Math.round(assets() * 0.04))) + '；稀释；Petrova −0.5。'),
            apply() { mark('index_push_2', 'float'); const amt = Math.max(15, Math.round(assets() * 0.04)); cash(amt);
              const c = G().company; c.sharesOutstanding = Math.round((c.sharesOutstanding + amt / Math.max(1, c.sharePrice)) * 100) / 100;
              remember('petrova', -0.5, T('you placed shares for the index', '为进指数增发'));
              return T('A clean placing to four institutions. The float test gets easier.', '向四家机构干净配售。流通盘那一项变容易了。'); } },
          { label: T('Appoint an independent director', '任命一位独立董事'),
            detail: T('Political capital −1; governance test met.', '政治资本 −1；治理那一项达标。'),
            apply() { mark('index_push_2', 'indep'); pol(-1);
              return T('She has no ties to the family, the city or the industry. The paper approves.', '她与家族、城市和这个行业都没有关系。文件里表示认可。'); } },
          { label: T('Refuse to engage', '拒绝配合'),
            detail: T('Nothing spent; the paper is filed without our answer.', '不花钱；我们的回复栏空着归档。'),
            apply() { mark('index_push_2', 'no');
              return T('Two paragraphs in the trade press called it "a governance signal".', '行业媒体用两段话把这件事称作"治理信号"。'); } },
        ],
      };
    }),

    act('index_push_3', 28, () => { const y = acts()['index_push_2']; return !!y && G().meta.year >= y + 2; }, () => {
      const p1 = pickOf('index_push_1'), p2 = pickOf('index_push_2');
      const serious = p1 === 'ir' || p1 === 'scale' || p2 === 'float' || p2 === 'indep';
      const body = p2 === 'no'
        ? T('The review came and went. We are not on the candidates list, and the paper records why: the company "did not engage".',
            '评审过去了。我们没进候选名单，文件里记着原因：公司"未参与沟通"。')
        : serious
          ? T('The review put us on the candidates list. One more clean pass and the index funds buy, and cannot sell while we stay in.',
              '评审把我们放进了候选名单。再干净地通过一次，指数基金就会买入——只要我们还在成分里，他们就不能卖。')
          : T('The review said we were "close on size, unclear on governance". Close is a word for people who did not decide.',
              '评审说我们"规模接近、治理尚不清晰"。对没下决心的人来说，"接近"就是结论。');
      return {
        title: T('The review', '评审结果'),
        body: body + T('<br><br><i>Nobody remembers the year a company did not join an index. Everybody remembers the first day it did.</i>',
                       '<br><br><i>没人记得某家公司哪一年没进指数。所有人都记得它进去的第一天。</i>'),
        choices: [
          { label: T('Take the candidate slot', '接下候选名单'),
            detail: T('Listed as a candidate: one more clean review and we are in. Price +3%.', '列入候选：再过一次干净的评审就进去了。股价 +3%。'),
            apply() { mark('index_push_3', 'accept');
              try { if (window.IndexFund && IndexFund.debug) IndexFund.debug({ stage: 'candidate', coolUntil: 0 }); } catch (e) {}
              const c = G().company; c.sharePrice = Math.round(c.sharePrice * 1.03 * 100) / 100;
              if (window.Mod && Mod.log) Mod.log('act', T('Index candidate: one more clean review.', '进入指数候选名单：再通过一次评审即可。'));
              return T('The letter is one paragraph long and it changed the share price by three per cent.', '那封信念起来只有一段，股价动了三个点。'); } },
          { label: T('Stay out of the process', '不参与这套流程'),
            detail: T('Nothing changes; the index money goes to someone else.', '什么都不变；指数资金去了别家。'),
            apply() { mark('index_push_3', 'decline');
              try { if (window.IndexFund && IndexFund.debug) IndexFund.debug({ coolUntil: 8 }); } catch (e) {}
              return T('We will be reviewed again in two years. Everyone will.', '两年后还会被审一次。所有人都会。'); } },
        ],
      };
    }),
  ];

  function ensureInDeck() {
    try {
      const g = window.GameState;
      if (!g || !Array.isArray(g._deck) || !g.meta) return;
      if (g.meta.year % 4 !== 0) return;                     // 每四年找一次机会
      const live = CARDS.filter(c => { try { return c.when(); } catch (e) { return false; } });
      if (!live.length) return;
      const c = live[Math.floor(Math.random() * live.length)];
      if (g._deck.indexOf(c.id) === -1) g._deck.push(c.id);
    } catch (e) {}
  }

  function install() {
    try {
      if (!window.World || !Array.isArray(World.DECISIONS)) return;
      CARDS.forEach(c => { if (!World.DECISIONS.some(d => d.id === c.id)) World.DECISIONS.push(c); });
      const g = window.GameState;
      if (g && Array.isArray(g._deck)) CARDS.forEach(c => { if (g._deck.indexOf(c.id) === -1) g._deck.push(c.id); });
    } catch (e) { try { console.warn('[MOD] acts', e); } catch (_) {} }
  }

  window.ModActs = { install: install, CARDS: CARDS, ensureInDeck: ensureInDeck };
})();
