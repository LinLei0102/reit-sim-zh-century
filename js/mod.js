/* ============================================================================
   mod.js — 「百年长局」MOD（REIT SIM 2.0 简体中文汉化版 · MOD 版）
   ----------------------------------------------------------------------------
   本文件是 MOD 层：原作的残局在第 15 年，这里改成第 100 年（可配置），
   并补上让"一百年"真的能玩下去的东西：

     1) 残局年份      REIT_MOD.maxYears，默认 100。金融/界面/结局全部跟着走。
     2) 循环危机      scripted 危机弧（arc.js）只排一轮；百年局里每 10–16 年
                      重排一轮，同一套机制，百年前后有 7~8 次大危机。
     3) 租金指数化    楼宇 NOI 每年 -1.25% 老化；MOD 每年 +1.25% 租金指数化只抵消物理老化，
                      让百年后的租金基数不被磨没，涨幅必须来自翻新、招租和经营决策。
     4) 十年回顾      每 10 年一封 Jenkins 的信 + 董事会续一点人情资本。
     5) 存档瘦身      inbox 条目与董事会记忆按年裁剪，400 个季度也塞得进
                      localStorage 的 5MB。

   加载顺序：i18n-zh.js → i18n-zh-mod.js → i18n.js → mod.js → 其余模块。
   安装：页面末尾 inline 脚本调用 Mod.install()（所有模块加载完之后）。
   一切挂载都包在 try/catch 里：MOD 出问题也只掉一句日志，不会卡住主循环。
   ========================================================================== */
(function () {

  var DEFAULT_MAX_YEARS = 100;

  window.REIT_MOD = Object.assign({
    maxYears:     DEFAULT_MAX_YEARS,
    crisisEvery:  [4, 7],     // 从"危机结束"起算，隔多少年排下一轮（不是余震结束）
    rentInflation: 0.0125,    // 每年租金通胀指数化，仅抵消 applyAnnualDecay 的 1.25%/年物理老化；不再叠加背景事件的复利涨租
    premiumBand:  1.20,       // 股价高于 NAV 的这个倍数时开始被往回拽
    premiumPull:  0.70,       // 每季度按超出幅度拽回多少
    premiumMax:   0.20,       // 单季度最多拽回 20%
    decadeLetters: true,      // 每十年一封回顾信
    backgroundNoiDrift: false, // false = 修复：背景事件不再永久改写单栋楼 annualNOI（见 mod-rentguard.js）；true = 恢复原版
    version:      '1.0.0',
  }, window.REIT_MOD || {});

  /* 想在浏览器里改长度：index.html?years=50（写进 REIT_MOD.maxYears） */
  try {
    var mYears = /[?&]years=(\d+)/.exec(window.location.search || '');
    if (mYears) window.REIT_MOD.maxYears = Math.max(2, parseInt(mYears[1], 10) || DEFAULT_MAX_YEARS);
  } catch (e) {}

  var M  = function () { return window.REIT_MOD || {}; };
  var G  = function () { return window.GameState || {}; };
  var q  = function () {
    var g = window.GameState;
    return (g && g.totalQuartersElapsed) ? g.totalQuartersElapsed() : 1;
  };
  var rint = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var warn = function (e) { try { console.warn('[MOD]', e && e.message ? e.message : e); } catch (_) {} };
  var ZH = function () { try { return window.__I18N && __I18N.lang ? __I18N.lang() === 'zh' : true; } catch (e) { return true; } };
  var T  = function (en, zh) { return ZH() ? zh : en; };

  /* ---------------------------------------------------------------- 年份文本 */
  var ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
              'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  function enWords(n) {
    n = Math.round(n);
    if (n < 20) return ONES[n] || String(n);
    if (n < 100) { var t = Math.floor(n / 10), o = n % 10; return TENS[t] + (o ? '-' + ONES[o] : ''); }
    var h = Math.floor(n / 100), r = n % 100;
    return (ONES[h] || h) + ' hundred' + (r ? ' ' + enWords(r) : '');
  }

  function maxYears() {
    var n = Math.round(Number(M().maxYears) || DEFAULT_MAX_YEARS);
    return n < 2 ? 2 : n;
  }

  /* 供改过的源码调用：一百年 / one hundred years */
  function yearsLower() { return T(enWords(maxYears()) + ' years', maxYears() + ' 年'); }
  function yearsUpper() { var s = enWords(maxYears()); return T(s.charAt(0).toUpperCase() + s.slice(1) + ' years', maxYears() + ' 年'); }
  function ofTotal()    { return T('of ' + maxYears(), '共 ' + maxYears() + ' 年'); }

  /* ---------------------------------------------------------------- MOD 状态 */
  function state() {
    var g = window.GameState;
    if (!g) return {};
    if (!g.mod) g.mod = { crises: 0, nextAt: 0, lastDecade: 0, started: q() };
    // 开局那一轮剧本危机也算一次（arc.js 自己排的那一轮）
    if (!g.mod.crises && g.arc && g.arc.active) g.mod.crises = 1;
    return g.mod;
  }

  /* ---------------------------------------------------------------- 循环危机 */
  /* arc.js 的 init() 用绝对季度号排一轮剧本危机；百年局要一轮接一轮。
     这里不改 arc.js：只把 GameState.arc 换成以"现在"为锚的新一轮，
     相位判定、利率、利差、租户冲击、新闻全部沿用原作。 */
  var VARIANTS = ['rate_shock', 'credit_crunch', 'sector_collapse'];

  function arcDone(a) {
    var endCrisis = (a.crisisEnd || 0) + 8;               // 危机结束 + 8 个季度复苏
    var endAfter  = a.afterStart && a.afterStart < 999 ? (a.afterEnd || a.afterStart) : 0;
    return Math.max(endCrisis, endAfter);
  }

  function scheduleArc(t) {
    if (!window.Arc || !Arc.DIFF) return;
    var st = state();
    var raw = G().meta && G().meta.difficulty;
    var dk = Arc.DIFF[raw] ? raw : 'normal';
    var D = Arc.DIFF[dk];

    var variant = pick(VARIANTS);
    var warnLen = rint(D.warn[0], D.warn[1]);
    var crisisStart = t + warnLen + rint(2, 8);
    var crisisEnd = crisisStart + rint(8, 12);   // 百年实测：6–10 个季度太短，后期危机一年就过去了
    var afterStart = D.after ? crisisEnd + rint(8, 18) : 999;
    var afterEnd = D.after ? afterStart + rint(3, 4) : 999;

    G().arc = {
      active: true, difficulty: dk,
      variant: variant,
      sector: variant === 'sector_collapse' ? pick(['office', 'retail']) : null,
      warnStart: crisisStart - warnLen, crisisStart: crisisStart, crisisEnd: crisisEnd,
      afterStart: afterStart, afterEnd: afterEnd,
      afterVariant: pick(VARIANTS.filter(function (v) { return v !== variant; })),
      sev: D.sev, afterSev: D.afterSev,
      warnIdx: 0, announced: {},
      modCycle: (st.crises || 0) + 1,
    };

    st.crises = (st.crises || 0) + 1;
    /* 从 crisisEnd 起算（不是 afterEnd）。实测：从余震结束起算会把"危机到危机"拉到
       15–18 年，因为余震本身还要 2–4.5 年。arcTick 里仍然会等到余震走完才排下一轮，
       所以不会出现两轮危机叠在一起。 */
    st.nextAt = crisisEnd + rint((M().crisisEvery || [4, 7])[0], (M().crisisEvery || [4, 7])[1]) * 4;

    log('crisis', T('A new cycle: the crisis window opens in Year ' + (Math.floor((crisisStart - 1) / 4) + 1) + '.',
                    '周期换页：新危机的窗口在第 ' + (Math.floor((crisisStart - 1) / 4) + 1) + ' 年打开。'));

    try {
      if (window.News && News.add) {
        News.add(T('The cycle turns: banks, tenants and buyers are all starting again from a different place.',
                   '周期换页：银行、租户和买家都从另一个起点重新开始。'), T('market', '市场'));
      }
    } catch (e) {}
  }

  function arcTick() {
    var a = G().arc;
    if (!a || !a.active) return;
    var t = q(), st = state();
    if (t <= arcDone(a)) return;                 // 这一轮还没走完
    if (t < (st.nextAt || 0)) return;            // 还在间歇期
    scheduleArc(t);
  }

  /* ---------------------------------------------------------------- 年份滚动 */
  function rentInflation() {
    var r = Number(M().rentInflation) || 0;
    if (r <= 0) return;
    var g = window.GameState; if (!g) return;
    (g.portfolio || []).forEach(function (p) {
      if (!p || p.underConstruction) return;
      if (typeof p.annualNOI === 'number') p.annualNOI = Math.round(p.annualNOI * (1 + r) * 10) / 10;
    });
  }

  function ord(n) {
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function decadeLetter() {
    if (!M().decadeLetters) return;
    var g = window.GameState; if (!g || !g.meta) return;
    var y = g.meta.year;
    if (y < 20 || y % 10 !== 0) return;
    var st = state();
    if (st.lastDecade === y) return;
    st.lastDecade = y;

    // 董事会续一点人情资本（上限不动）
    var bc = g.board || {};
    bc.politicalCapital = Math.min(bc.maxCapital || 8, (bc.politicalCapital || 0) + 1);

    var co = (g.company && g.company.name) || '';
    var b = g.balance || {}, r = g.ratios || {}, c = g.company || {};
    var props = (g.portfolio || []).length;
    var nav = r.navPerShare || 0, px = c.sharePrice || 0;
    var pnav = nav > 0 ? Math.round(px / nav * 100) : null;
    var rating = (g.credit && g.credit.rating) || '—';
    var crises = (state().crises || 0);

    /* 这十年里最值得回看的两条，直接抄进信里，让信和年表对得上。
       注意要在 body 之前算好——用 let 挪到后面会踩 TDZ，整封信都发不出去。 */
    var quotes = '';
    try {
      var fromY = y - 10;
      var q = chronicle().filter(function (e) {
        return e.y > fromY && e.y <= y && (e.k === 'crisis' || e.k === 'act' || e.k === 'era');
      }).slice(-2);
      if (q.length) quotes = '<div style="margin-top:8px">' + T('This decade, on the record:', '这十年记下的事：') +
        q.map(function (e) { return '<div style="font-size:12px;color:#5a6b7b">· Y' + e.y + ' ' + String(e.t).replace(/<[^>]+>/g, '') + '</div>'; }).join('') + '</div>';
    } catch (e) {}

    var line = function (k, v) { return '<div><b>' + k + '</b> ' + v + '</div>'; };
    var body =
      T('Boss, the decade is up. Here is what the room is saying about ', '老板，又一个十年过去了。会议室里是这么说的：') + co + '.' +
      line(T('Buildings', '楼宇'), props) +
      line(T('Total assets', '总资产'), '$' + (b.totalAssets || 0).toFixed(1) + 'M') +
      line(T('Share price', '股价'), '$' + px.toFixed(2) + (pnav != null ? ' · ' + pnav + T('% of NAV', '% 的 NAV') : '')) +
      line(T('Dividend', '股息'), '$' + (c.dividendPerShare || 0).toFixed(2) + T('/share a quarter', '/股每季度')) +
      line(T('Rating', '评级'), rating) +
      line(T('Crises so far', '经历危机'), crises) +
      quotes +
      '<div style="margin-top:6px">' +
      (y >= 50
        ? T('Half a century in this chair. Nobody in Riverton has run a company this long without selling it.',
            '这把椅子坐了半个世纪。Riverton 还没有人把一家公司做这么久又不卖掉。')
        : T('Every board in this city has changed its mind three times about you. Yours keeps renewing the contract.',
            '这座城市的每家董事会都对你改过三次主意。你的这一家还在续约。')) +
      '</div>';

    log('decade', T('Decade ' + (y / 10) + ': ' + props + ' buildings, the board still voting.',
                    '第 ' + (y / 10) + ' 个十年：' + props + ' 栋楼，董事会还在投票。'));

    try {
      if (window.Inbox && Inbox.message) {
        Inbox.message('Jenkins', T('Chief of Staff', '幕僚长'),
          T('Decade ' + (y / 10) + ' · Year ' + y, '第 ' + (y / 10) + ' 个十年 · 第 ' + y + ' 年'),
          body, 'assets/faces/jenkins.jpg');
      }
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- 存档瘦身 */
  function trimInbox() {
    var g = window.GameState; if (!g || !g.inbox || !Array.isArray(g.inbox.items)) return;
    var s = g.inbox;
    if (s.items.length <= 360) return;
    var keep = [], drop = [];
    s.items.forEach(function (i) {
      if (!i) return;
      if (i.kind === 'decision' || i.id === s.pendingId || i.task) keep.push(i); else drop.push(i);
    });
    var tail = drop.slice(-300);
    s.items = s.items.filter(function (i) { return keep.indexOf(i) >= 0 || tail.indexOf(i) >= 0; });
  }

  function trimMemory() {
    var g = window.GameState; if (!g || !g.board) return;
    var mem = g.board.memory;
    if (Array.isArray(mem) && mem.length > 160) g.board.memory = mem.slice(-160);
  }

  /* 百年局实测：第 50 年后现金能占资产 95%，董事会、债主、危机全都推不动你。
     让"钱躺着"本身变成一种压力：连续四个季度闲置，Petrova 每年记一笔。 */
  /* 百年实测算出来的真问题：第 30 年后现金能占到资产的 40%→90%，因为赚的钱没处去。
     REIT 本来就是"必须把收益分出去"的物种，所以这里补一条派息纪律：
     派息率（年化股息 ÷ 每股 AFFO）连续四个季度低于 55%，董事会每年记一笔。
     这不是新数值，是让原作里"股息必须涨"的那条线在百年尺度上真正咬人。 */
  function payoutTick() {
    try {
      const g = window.GameState;
      if (!g || !g.meta || !g.company) return;
      const aps = (g.ratios && g.ratios.affoPerShare) || 0;
      const annual = (g.company.dividendPerShare || 0) * 4;
      if (aps <= 0.02) return;                          // 没利润的年份不算派息纪律
      const payout = annual / aps;
      const st = state();
      if (payout < 0.65) {
        st.lowPayQ = (st.lowPayQ || 0) + 1;
        if (st.lowPayQ >= 4) {
          try {
            if (window.Directors && Directors.remember) {
              if (Directors.has('petrova')) Directors.remember('petrova', -0.3, T('a payout ratio of ' + Math.round(payout * 100) + '%', '派息率只有 ' + Math.round(payout * 100) + '%'));
              if (Directors.has('williams')) Directors.remember('williams', -0.2, T('cash kept instead of paid', '留着现金不派出去'));
            }
          } catch (e) {}
          if (!st.lastPayLog || g.meta.year - st.lastPayLog >= 4) {
            st.lastPayLog = g.meta.year;
            log('era', T('Payout ratio ' + Math.round(payout * 100) + '%: the board wants the cash distributed.', '派息率 ' + Math.round(payout * 100) + '%：董事会要求把现金分出去。'));
          }
        }
      } else { st.lowPayQ = 0; }
    } catch (e) {}
  }

  /* 百年局第二个结构问题：Riverton 的楼是有限的（原作 refreshMarket 是空函数），
     买到第 25 栋之后就没东西可买，现金只能躺着。这里每年往市场补 1–2 个挂牌：
     克隆一栋现有物业（优先市面挂牌，其次竞争对手的楼），换新 id、名字加"（临街）"，
     按当年资本化率重估价格。租约结构原样带过来，买下就能收租。 */
  /* 真正"生成"一栋新楼：自己起名字、自己算价值、自己配租户。
     旧的"克隆隔壁那栋"本质是另一栋一模一样的楼（连租约都一样）；这里从零构造一个
     合法物业对象——字段与 properties_master / world.js 产出的一致，所以买下之后
     租约、招租、翻新、出售、租户违约全都照常工作。 */
  const NEW_NAMES = {
    office:      [['Meridian', 'Civic', 'Halcyon', 'Larch', 'Granite', 'Kestrel'], ['House', 'Court', 'Exchange', 'Quay']],
    retail:      [['Market', 'Corner', 'Beltline', 'Copper', 'Willow'], ['Galleria', 'Parade', 'Arcade', 'Row']],
    industrial:  [['Dock', 'Foundry', 'Kiln', 'Northgate', 'Basin'], ['Works', 'Yard', 'Depot', 'Terminal']],
    multifamily: [['Rowan', 'Alder', 'Sparrow', 'Mill', 'Cedar'], ['Flats', 'Residences', 'Terrace', 'Gardens']],
  };
  const NEW_ZH = {
    office:      [['子午', '市政', '晴岚', '落叶松', '花岗', '红隼'], ['大厦', '庭院', '交易所', '码头']],
    retail:      [['集市', '街角', '环线', '铜', '柳'], ['长廊', '广场', '拱廊', '商业街']],
    industrial:  [['码头', '铸造', '窑', '北门', '水盆'], ['工厂', '场地', '仓库', '货运站']],
    multifamily: [['花楸', '赤杨', '麻雀', '磨坊', '雪松'], ['公寓', '住宅', '台地', '花园']],
  };
  const NEW_LABEL = {
    office:      ['A new office building', '一栋新建写字楼'],
    retail:      ['A new retail parade', '一排新建商铺'],
    industrial:  ['A new warehouse', '一座新建仓库'],
    multifamily: ['A new apartment block', '一栋新建公寓'],
  };
  let newPropSeq = 0;
  const rndPick = function (a) { return a[Math.floor(Math.random() * a.length)]; };

  function makeListing(year) {
    const g = window.GameState;
    if (!g || !g.meta) return null;
    const sector = rndPick(['office', 'retail', 'industrial', 'multifamily']);
    /* 层级只有三个值：tier1 / tier2 / suburban —— properties.js 的 PROFILES 就是按这三个键
       建表的，写 tier3 会在 occupancy 结算时读到 undefined（实测直接崩在 runQuarter）。 */
    const tierRoll = Math.random();
    const tier = tierRoll < 0.25 ? 'tier1' : tierRoll < 0.75 ? 'tier2' : 'suburban';
    const zoneByTier = { tier1: ['cbd', 'riverfront'], tier2: ['midtown', 'westside'], suburban: ['southside', 'northend'] };
    const zone = rndPick(zoneByTier[tier]);

    const caps = (g.market && g.market.capRates) || {};
    const capBase = (caps[sector] && caps[sector][tier]) || 8;
    const cap = Math.round((capBase + (Math.random() - 0.5) * 0.8) * 100) / 100;

    /* 价值跟城市走：拿全城现有物业的中位数当锚，乘 0.55–1.45，
       所以第 100 年生成的是"这一年的楼"，不是 15 年制里的价。 */
    const all = (g.portfolio || []).concat(g.propertyMarket || [], g.cityRivals || [])
      .filter(function (p) { return p && p.currentValue > 0 && !p.underConstruction; })
      .map(function (p) { return p.currentValue; }).sort(function (a, b) { return a - b; });
    const med = all.length ? all[Math.floor(all.length / 2)] : 90;
    const value = Math.round(med * (0.55 + Math.random() * 0.9) * 10) / 10;
    const noi = Math.round(value * cap / 100 * 10) / 10;
    const occ = Math.round((0.80 + Math.random() * 0.16) * 100) / 100;

    const enPair = NEW_NAMES[sector], zhPair = NEW_ZH[sector];
    const i = Math.floor(Math.random() * enPair[0].length), j = Math.floor(Math.random() * enPair[1].length);
    // 中英词表长度可能不一致：取模兜底，绝不让 undefined 进名字
    const n1 = enPair[0][i] || 'Meridian', n2 = enPair[1][j] || 'House';
    const z1 = zhPair[0][i % zhPair[0].length] || '子午', z2 = zhPair[1][j % zhPair[1].length] || '大厦';
    let name = T(n1 + ' ' + n2, z1 + z2);
    const taken = {};
    (g.cityRivals || []).concat(g.portfolio || [], g.propertyMarket || []).forEach(function (p) { if (p && p.name) taken[p.name] = 1; });
    if (taken[name]) name = name + T(' · ' + year + ' building', ' · ' + year + ' 期');

    /* 租户：借同板块、城里已经在签约的租户 id，保证租约对象合法。
       一栋楼都没有同板块租户时返回 null，交给调用方退回"复制一栋"的兜底。 */
    const tpool = [];
    (g.cityRivals || []).concat(g.portfolio || [], g.propertyMarket || []).forEach(function (p) {
      if (!p || p.sector !== sector || !p.lease || !p.lease.positions) return;
      p.lease.positions.forEach(function (pos) { if (pos && pos.t && tpool.indexOf(pos.t) < 0) tpool.push(pos.t); });
    });
    if (!tpool.length) return null;

    const nPos = Math.min(3, tpool.length, 1 + Math.floor(Math.random() * 3));
    const chosen = [];
    let guard = 0;
    while (chosen.length < nPos && guard++ < 40) { const cand = rndPick(tpool); if (chosen.indexOf(cand) < 0) chosen.push(cand); }
    const anchorShare = occ * (0.45 + Math.random() * 0.15);
    const rest = Math.max(0, occ - anchorShare);
    const positions = chosen.map(function (id, k) {
      const share = k === 0
        ? Math.round(anchorShare * 100) / 100
        : Math.round((rest / Math.max(1, chosen.length - 1)) * 100) / 100;
      return { t: id, share: share, q: 8 + Math.floor(Math.random() * 32) };
    });

    newPropSeq++;
    return {
      id: 'mod_new_' + year + '_' + newPropSeq + '_' + Math.floor(Math.random() * 1000),
      name: name,
      sector: sector,
      location: tier,
      label: T(NEW_LABEL[sector][0], NEW_LABEL[sector][1]),
      purchasePrice: null,
      currentValue: value,
      baseValue: value,
      baseCapRate: cap,
      askingPrice: Math.round(value * (1.02 + Math.random() * 0.08) * 10) / 10,
      annualNOI: noi,
      occupancy: occ,
      age: 1 + Math.floor(Math.random() * 30),
      capexReserve: 0.3,
      quarterOwned: 0,
      encumbered: false,
      daysOnMarket: 0,
      photo: sector + '_' + tier + '_' + rndPick(['a', 'b', 'c']),
      x: Math.round((10 + Math.random() * 80) * 10) / 10,
      y: Math.round((10 + Math.random() * 80) * 10) / 10,
      zone: zone,
      listedByOwner: true,
      story: '',
      traits: [],
      lease: { type: sector, count: positions.length, anchor: positions[0].t, positions: positions },
      vb: null,
    };
  }

  function topUpMarket() {
    try {
      const g = window.GameState;
      if (!g || !g.meta || g.meta.year < 18) return;
      const m = g.propertyMarket || [];
      const want = Math.min(10, 3 + Math.floor(g.meta.year / 20));   // 市场随年份变大：第 20 年 4 个，第 100 年 8 个
      if (m.length >= want) return;
      const adds = m.length < want / 2 ? 2 : 1;                       // 跟不上时一年补两个
      for (let n = 0; n < adds; n++) {
        const fresh = makeListing(g.meta.year);
        if (fresh) { g.propertyMarket.push(fresh); continue; }
        /* 兜底：全城都没有同板块租户时，才退回旧方案（复制一栋）。 */
        const pool = m.concat(g.cityRivals || [], g.portfolio || []).filter(function (p) { return p && !p.underConstruction; });
        if (!pool.length) return;
        const src = pool[Math.floor(Math.random() * pool.length)];
        const copy = JSON.parse(JSON.stringify(src));
        copy.id = 'mod_list_' + g.meta.year + '_' + n + '_' + Math.floor(Math.random() * 10000);
        copy.name = String(src.name || 'Building') + T(' (annex)', '（临街）');
        copy.vb = null; copy.underConstruction = false; copy.jv = null;
        copy.owner = 'none'; copy.listedByOwner = true; copy.daysOnMarket = 0;
        copy.purchasePrice = null; copy.quarterOwned = null;
        copy.askingPrice = Math.round((copy.currentValue || 50) * (1.02 + Math.random() * 0.08) * 10) / 10;
        g.propertyMarket.push(copy);
      }
    } catch (e) {}
  }

  function debugMakeListing() { return makeListing((window.GameState && window.GameState.meta && window.GameState.meta.year) || 1); }

  function yearTick() {
    try { payoutTick(); } catch (e) { warn(e); }
    try { topUpMarket(); } catch (e) { warn(e); }
    // 被动进/出指数也记一笔：这样"指数宠儿"这条结局在年表上看得见来路
    try {
      const x = (window.IndexFund && IndexFund.X) ? IndexFund.X() : null;
      if (x) {
        const st = state();
        if (x.stage === 'in' && st.idxIn !== true) {
          st.idxIn = true;
          log('act', T('Added to the index: the funds buy without asking.', '被纳入指数成分：指数基金不问价就买。'));
        } else if (x.stage !== 'in' && st.idxIn === true) {
          st.idxIn = false;
          log('act', T('Dropped from the index.', '被剔除出指数。'));
        }
      }
    } catch (e) { warn(e); }
    // 编年史的第一行：你接手的第一年
    try {
      const g = window.GameState;
      if (g && g.meta && g.meta.year >= 2 && !chronicle().length) {
        log('start', T('You took the chair at ' + ((g.company && g.company.name) || 'the company') + '.',
                       '你在 ' + ((g.company && g.company.name) || '这家公司') + ' 接任。'));
      }
    } catch (e) { warn(e); }
    try { if (window.ModEras && ModEras.ensureInDeck) ModEras.ensureInDeck(); } catch (e) { warn(e); }
    try { if (window.ModActs && ModActs.ensureInDeck) ModActs.ensureInDeck(); } catch (e) { warn(e); }
    try { decadeLetter(); } catch (e) { warn(e); }
    try { trimInbox(); } catch (e) { warn(e); }
    try { trimMemory(); } catch (e) { warn(e); }
  }

  /* ---------------------------------------------------------------- 编年史 */
  /* 百年局需要一个"后来发生了什么"的账本。这里只记事件，不记数字：危机、十年、
     时代牌、第二/三幕、被收购的威胁……每一项都带年份，结局与故事页都能翻。 */
  function chronicle() {
    const g = window.GameState;
    if (!g) return [];
    if (!g.mod) g.mod = {};
    if (!g.mod.chronicle) g.mod.chronicle = [];
    return g.mod.chronicle;
  }

  function log(kind, text) {
    try {
      const g = window.GameState;
      if (!g || !g.meta || !text) return;
      const c = chronicle();
      if (c.length > 240) c.splice(0, c.length - 240);
      c.push({ y: g.meta.year, q: g.meta.quarter, k: kind, t: String(text).slice(0, 220) });
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- 结局文案 */
  function centuryDone(companyName) {
    return T(enWords(maxYears()).replace(/^./, function (m) { return m.toUpperCase(); }) +
             ' years. Your term as CEO of ' + companyName + ' is complete.',
             maxYears() + ' 年。你作为 ' + companyName + ' 首席执行官的任期结束了。');
  }

  /* 结局里加一页"你的百年成绩单"：只用已经存在的数据算，不加状态。 */
  function scorecardCard() {
    try {
      const g = G();
      if (!g.meta || !g.company) return null;
      const h = g.history || [];
      const px1 = g.company.sharePrice || 0;
      const px0 = g._p0 || (h[0] && h[0].sharePrice) || px1;
      const prices = h.map(function (e) { return e.sharePrice; }).filter(function (v) { return v != null; });
      const hi = prices.length ? Math.max.apply(null, prices) : px1;
      const lo = prices.length ? Math.min.apply(null, prices) : px1;
      let divs = 0, cuts = 0;
      for (var i = 0; i < h.length; i++) {
        divs += (h[i].dividendPerShare || 0);
        if (i > 0 && (h[i].dividendPerShare || 0) < (h[i - 1].dividendPerShare || 0) - 0.001) cuts++;
      }
      const st = state();
      const crises = st.crises || 0;
      const acts = Object.keys(st.acts || {}).length;
      const boards = (g.board && g.board.history || []).length;
      const props = (g.portfolio || []).length;
      const assets = (g.balance && g.balance.totalAssets) || 0;
      const wealth = (window.Pay && Pay.wealth) ? (Pay.wealth().total || 0) : 0;
      const yrs = Math.round(((g.meta.totalQuarters || 0) / 4) * 10) / 10;
      const money = function (v) { return '$' + Math.abs(v).toFixed(1) + 'M'; };
      const chg = px0 > 0 ? (px1 / px0 - 1) : 0;

      const L = [];
      L.push(T('Years in the chair: ' + yrs + ' (' + Math.round((g.meta.totalQuarters || 0)) + ' quarters).',
               '在位 ' + yrs + ' 年（' + Math.round((g.meta.totalQuarters || 0)) + ' 个季度）。'));
      L.push(T('Crises weathered: ' + crises + '.  Decisions taken from the century deck: ' + acts + '.',
               '经历危机 ' + crises + ' 轮；从百年牌堆里做过的决定 ' + acts + ' 个。'));
      L.push(T('Share price: $' + px0.toFixed(2) + ' → $' + px1.toFixed(2) + ' (' + (chg >= 0 ? '+' : '−') + Math.abs(chg * 100).toFixed(0) + '%). High $' + hi.toFixed(2) + ', low $' + lo.toFixed(2) + '.',
               '股价：$' + px0.toFixed(2) + ' → $' + px1.toFixed(2) + '（' + (chg >= 0 ? '+' : '−') + Math.abs(chg * 100).toFixed(0) + '%）。最高 $' + hi.toFixed(2) + '，最低 $' + lo.toFixed(2) + '。'));
      L.push(T('Dividends paid per share: $' + divs.toFixed(2) + ' over the run; cuts: ' + cuts + '.',
               '累计每股派息 $' + divs.toFixed(2) + '；削减次数 ' + cuts + '。'));
      L.push(T('Board changes: ' + boards + '.  Buildings at the end: ' + props + '.  Total assets ' + money(assets) + '.',
               '董事会变动 ' + boards + ' 次；期末 ' + props + ' 栋楼，总资产 ' + money(assets) + '。'));
      L.push(T('Your own money at the end: ' + money(wealth) + '.',
               '你自己的钱：' + money(wealth) + '。'));

      return { key: 'ending_mod_scorecard', fallback: 'assets/photos/office_tier1_a.jpg', plain: true,
               label: T('The century, in numbers', '百年成绩单'), lines: L };
    } catch (e) { return null; }
  }

  /* 结局里加一页"你的一百年"：把编年史压成十几行，跟着结局卡一起翻。 */
  function chronicleCard() {
    try {
      const c = chronicle();
      if (c.length < 3) return null;
      const g = G();
      const picks = c.filter(e => e.k !== 'start');
      const tail = picks.slice(-13);
      const lines = [
        T('One hundred years at ' + ((g.company && g.company.name) || 'the company') + ', written down as they happened.',
          '在 ' + ((g.company && g.company.name) || '这家公司') + ' 的一百年，按发生的顺序记下来。')
      ];
      tail.forEach(e => {
        const kind = e.k === 'crisis' ? T('crisis', '危机') : e.k === 'decade' ? T('decade', '十年') : e.k === 'act' ? T('act', '一幕') : T('era', '时代');
        lines.push('Y' + e.y + ' · ' + kind + ' · ' + String(e.t).replace(/<[^>]+>/g, ''));
      });
      lines.push(T('Everything else is in the filings.', '其余的都在公告里。'));
      return { key: 'ending_mod_chronicle', fallback: 'assets/board/boardroom2.png', plain: true,
               label: T('The century, year by year', '一百年，一年一行'), lines: lines };
    } catch (e) { return null; }
  }

  function centuryNote() {
    if (!window.GameState || maxYears() === 15) return '';
    var st = state();
    var crises = st.crises || 0;
    return T('One hundred years, ' + crises + ' crises, and the same rent roll to answer for.',
             '一百年，' + crises + ' 轮危机，最后要交代的还是那本租金账。');
  }

  /* ---------------------------------------------------------------- 安装 */
  function wrap(obj, key, after) {
    if (!obj || typeof obj[key] !== 'function' || obj[key].__modWrapped) return;
    var orig = obj[key];
    var fn = function () {
      var out = orig.apply(this, arguments);
      try { after(); } catch (e) { warn(e); }
      return out;
    };
    fn.__modWrapped = true;
    obj[key] = fn;
  }

  function install() {
    var flag = '__modInstalled';
    if (window[flag]) return;
    window[flag] = true;

    // 标题也跟着年份走（?years=50 时不要还写着 100 年）
    try {
      var n = maxYears();
      document.title = ZH()
        ? 'REIT 大亨 2.0：用 ' + n + ' 年经营一家上市地产公司'
        : 'REIT SIM 2.0: run a real estate company for ' + n + ' years';
    } catch (e) {}

    try { if (window.ModEras && ModEras.install) ModEras.install(); } catch (e) { warn(e); }   // 时代事件牌
    try { if (window.ModActs && ModActs.install) ModActs.install(); } catch (e) { warn(e); }   // 第二幕续集牌
    try { if (window.Chronicle && Chronicle.install) Chronicle.install(); } catch (e) { warn(e); }   // 编年史面板
    try { if (window.ModRentGuard && ModRentGuard.install) ModRentGuard.install(); } catch (e) { warn(e); }   // 背景事件不再永久改写租金基数

    wrap(window.Arc, 'processQuarter', arcTick);              // 每季度：排下一轮危机
    wrap(window.Market, 'applyYearlyEscalation', yearTick);   // 每年：十年信 + 存档瘦身
    wrap(window.Properties, 'applyAnnualDecay', rentInflation);// 每年：租金指数化（抵消老化）

    // 老存档：读进来时补上 MOD 状态，并把开局那一轮剧本危机也算进账
    try {
      if (window.GameState && window.GameState.meta) {
        var st = state();
        if (window.GameState.arc && window.GameState.arc.active && !st.crises) st.crises = 1;
      }
    } catch (e) {}
    try {
      if (window.News && News.add) {
        News.add(T('REIT SIM · Century run: the board reviews you until Year ' + maxYears() + '.',
                   'REIT 大亨 · 百年长局：董事会一路审到第 ' + maxYears() + ' 年。'), T('market', '市场'));
      }
    } catch (e) {}
  }

  /* 董事心情词。原作的 LEVELS 用英文单词做逻辑判断（'Delighted' / 'Furious' 参与投票
     与写信判定），所以中英对照只能放在显示层，不能塞进语言包——否则判断会全部失效。 */
  var MOOD = {
    Delighted: function () { return T('Delighted', '极满意'); },
    Content:   function () { return T('Content', '满意'); },
    Uneasy:    function () { return T('Uneasy', '不安'); },
    Unhappy:   function () { return T('Unhappy', '不满'); },
    Furious:   function () { return T('Furious', '愤怒'); },
  };
  function mood(word) { var f = MOOD[word]; return f ? f() : word; }

  window.Mod = {
    install: install, maxYears: maxYears, yearsLower: yearsLower, yearsUpper: yearsUpper,
    mood: mood,
    ofTotal: ofTotal, state: state, centuryDone: centuryDone, centuryNote: centuryNote,
    arcTick: arcTick, yearTick: yearTick, scheduleArc: scheduleArc,
    trimInbox: trimInbox, trimMemory: trimMemory, log: log, chronicle: chronicle,
    chronicleCard: chronicleCard, scorecardCard: scorecardCard, makeListing: debugMakeListing,
    label: function () { return T('Century run (Year ' + maxYears() + ')', '百年长局（第 ' + maxYears() + ' 年）'); },
  };

})();
