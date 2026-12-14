/* ============================================================================
   mod-rentguard.js — 「百年长局」背景事件租金基数修复
   ----------------------------------------------------------------------------
   症状（玩家反馈）：某几栋自有楼每季度自动增值 2%～4%，租金也跟着涨，
   资本化率看起来正常；几十年后一栋几千万的楼被复利成原始价值的数倍。

   根因：原作 world.js 的 `rollBackground()` 每季度抽 1–3 条背景事件，其中有
   三条会【永久乘在单栋楼的 annualNOI 上】：
       rent_escalation      +2%～4%   权重 7
       submarket_improves   +3%～6%   权重 4（只要自有楼 ≥2 就进池）
       logistics_demand     +3%～7%   权重 5（持有工业楼时进池）
   而唯一的反向 NOI 事件 opex_creep（−1.5%～−4%，权重 7）抵消不了三条正向事件；
   15 年制里不明显，100 年制里被复利放大。`recalculatePropertyValues()` 用
   fairValue = annualNOI / capRate 估值，于是楼值跟着租金复利上涨，资本化率
   自然看不出异常。这就是"房子自动升值"。

   修法：MOD 版把背景事件的 NOI 永久增减改成【一次性现金流 / 可均值回归的
   出租率变化】，不再改写年度租金基数 annualNOI。租金基数此后只由玩家行为
   （翻新、重定位、时代牌、剧本牌）、招租/续租、年度老化/通胀改变。
   只影响 MOD；原始 repo/ 不受影响。可在 REIT_MOD.backgroundNoiDrift 关闭。
   ========================================================================== */
(function () {
  var T = function (en, zh) { try { return (window.__I18N && __I18N.lang && __I18N.lang() === 'en') ? en : zh; } catch (e) { return zh; } };
  var rnd = function () { return Math.random(); };
  var pick = function (a) { return a[Math.floor(rnd() * a.length)]; };
  var fmt2 = function (n) { return Math.round(n * 100) / 100; };
  var mine = function () { return ((window.GameState && window.GameState.portfolio) || []).filter(function (p) { return p && !p.underConstruction && !p.storyLock; }); };
  var drifting = function () {
    return mine().filter(function (p) { return !(window.Tenants && Tenants.isLocked && Tenants.isLocked(p)); });
  };
  function addCash(d) {
    var G = window.GameState; G.balance.cash = fmt2((G.balance.cash || 0) + d);
    return d;
  }
  function bumpOcc(p, lo, hi) {
    var before = p.occupancy || 0;
    var delta = lo + rnd() * (hi - lo);
    p.occupancy = Math.min(0.99, Math.round((before + delta) * 1000) / 1000);
    return Math.round((p.occupancy - before) * 1000) / 10;
  }

  function install() {
    try {
      var M = window.REIT_MOD || {};
      if (M.backgroundNoiDrift === true) return;   // true = 恢复原版（会让背景事件继续永久叠加租金）
      if (!window.World || !Array.isArray(window.World.BACKGROUND)) return;
      var byId = {};
      window.World.BACKGROUND.forEach(function (e) { byId[e.id] = e; });

      /* 1) 合同租金上调：改成一次性追补过去一年的差额，不改年度租金基数 */
      if (byId.rent_escalation) {
        byId.rent_escalation.fire = function () {
          var ps = mine(); if (!ps.length) return null;
          var p = pick(ps);
          var rate = 0.02 + rnd() * 0.02;
          var d = addCash(fmt2((p.annualNOI || 0) * rate));
          return { good: true, text: T(
            'Rent review at ' + p.name + ': the tenant pays the back-dated increase in one go — +' + '$' + d.toFixed(2) + 'M cash this quarter (the rent base is unchanged).',
            p.name + '进行租金复核：租户一次性补缴差额，本季现金 +$' + d.toFixed(2) + 'M（年度租金基数不变）。') };
        };
      }

      /* 2) 周边改善：改成对出租率的温和提振（有上限、会向均值回归），不动租金基数 */
      if (byId.submarket_improves) {
        byId.submarket_improves.fire = function () {
          var ds = drifting(); if (!ds.length) return null;
          var p = pick(ds);
          var pp = bumpOcc(p, 0.02, 0.05);
          var why = pick([
            T('a new transit stop opened nearby', '附近新增一座交通站点'),
            T('the district got streetscape money', '该区拿到街道景观改造拨款'),
            T('a large employer moved in down the road', '一家大型雇主搬到了附近')
          ]);
          return { good: true, text: T(
            'Near ' + p.name + ', ' + why + ' — occupancy +' + pp + 'pp to ' + Math.round((p.occupancy || 0) * 100) + '%.',
            p.name + '周边，' + why + '：出租率 +' + pp + ' 个百分点，至 ' + Math.round((p.occupancy || 0) * 100) + '%。') };
        };
      }

      /* 3) 物流需求：改成一次性仓储/装卸服务增收，不动租金基数 */
      if (byId.logistics_demand) {
        byId.logistics_demand.fire = function () {
          var inds = mine().filter(function (p) { return p.sector === 'industrial'; });
          if (!inds.length) return null;
          var p = pick(inds);
          var rate = 0.03 + rnd() * 0.04;
          var d = addCash(fmt2((p.annualNOI || 0) * rate * 0.5));
          return { good: true, text: T(
            'Distribution demand is booming around ' + p.name + ': one-off handling income +$' + d.toFixed(2) + 'M this quarter (the rent base is unchanged).',
            p.name + '的配送需求旺盛：本季一次性增收 $' + d.toFixed(2) + 'M（年度租金基数不变）。') };
        };
      }

      /* 4) 运营成本上涨：与之对称，也改成一次性支出，不再永久削减单楼租金基数 */
      if (byId.opex_creep) {
        byId.opex_creep.fire = function () {
          var ps = mine(); if (!ps.length) return null;
          var p = pick(ps);
          var rate = 0.015 + rnd() * 0.025;
          var cost = fmt2((p.annualNOI || 0) * rate * 0.25);
          addCash(-cost);
          return { good: false, text: T(
            'Insurance and utilities at ' + p.name + ' repriced: one-off extra cost of $' + cost.toFixed(2) + 'M this quarter (the rent base is unchanged).',
            p.name + '的保险与公用事业重新定价：本季一次性多支出 $' + cost.toFixed(2) + 'M（年度租金基数不变）。') };
        };
      }
      if (window.console) console.info('[MOD] rent guard installed: background events no longer compound annualNOI');
    } catch (e) { try { console.warn('[MOD] rentguard', e); } catch (_) {} }
  }

  window.ModRentGuard = { install: install };
})();
