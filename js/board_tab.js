/* ============================================================================
   board_tab.js — the Board screen (round 4, part 1).

   Five directors with a Football Manager-style satisfaction marker (colour,
   word, trend arrow) and the reason behind it; their red line; who they side
   with; what they remember. Below: the scorecard of exactly what they are
   judging, this year so far. Rule: no director judges you on a number you
   can't see.
   ========================================================================== */

window.BoardTab = (() => {

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': __LS('&amp;'), '<': __LS('&lt;'), '>': __LS('&gt;'), '"': __LS('&quot;') })[c]);
  const BASE = [__LS('williams'), __LS('petrova'), __LS('chen'), __LS('okafor'), __LS('hassan'), __LS('mansour'), __LS('grace'), __LS('tex'), __LS('activist'), __LS('voss')];

  function render() {
    const cards = document.getElementById('bd-cards');
    if (!cards || !window.Directors || !window.GameState || !GameState.board || !GameState.board.directors) return;
    const G = GameState, b = G.board;

    const top = document.getElementById('bd-top');
    if (top) {
      const q = G.meta.quarter, toGo = 5 - q;
      const meet = G.meta.year === 1 ? __LS('First meeting (practice, no vote) after Q4')
                 : __LS('Annual meeting and vote ') + (toGo === 1 ? __LS('after this quarter') : __LS('in ') + toGo + __LS(' quarters'));
      top.innerHTML =
        __LS('<span>') + meet + __LS('</span>') +
        __LS('<span>Political capital <b>') + (b.politicalCapital || 0) + ' / ' + (b.maxCapital || 5) + __LS('</b></span>') +
        (b.probation ? __LS('<span class="bd-prob">On probation: lose the next vote and you are out</span>') : __LS('<span class="bd-ok">Not on probation</span>')) +
        (window.Story && Story.esgScore ? __LS('<span title="60 or more: ESG funds buy your shares, share price bracket +5%">ESG score <b>') + Story.esgScore() + '</b>' +
          (Story.esgScore() >= Story.ESG_LINE ? __LS(' \u00b7 in the ESG bracket (+5%)') : __UN(' / 60 for the ESG bracket', ' / 60 分（ESG 档门槛）')) + __LS('</span>') : '') +
        (window.Pay ? (w => __LS('<span title="Your own money, not the company\u2019s: salary, bonuses, vested shares, the dividends on them, and awards. Unvested shares are lost if the board fires you.">Your wealth <b>$') + w.total.toFixed(1) + 'M</b> ($' + w.cash.toFixed(1) + __LS('M cash + ') +
          w.shares.toLocaleString() + __LS(' shares') + (w.divs ? ', $' + w.divs.toFixed(2) + __LS('M of dividends received so far') : '') + (w.unvested ? '; ' + w.unvested.toLocaleString() + __LS(' unvested, $') + w.unvestedValue.toFixed(1) + 'M' : '') + ') \u00b7 ' + Pay.PKG[Pay.L().pkg].label.toLowerCase() + __LS(' contract</span>'))(Pay.wealth()) : '');
    }

    const ORDER = BASE.filter(id => (b.directors || []).some(d => d.id === id));
    cards.classList.toggle('six', ORDER.length > 5);
    cards.innerHTML = ORDER.map(id => {
      const c = Directors.card(id); if (!c) return '';
      const arrow = c.trend > 0.15 ? __LS('<span class="up">▲</span>') : c.trend < -0.15 ? __LS('<span class="down">▼</span>') : __LS('<span class="flat">●</span>');
      return __LS('<div class="bd-card">') +
        __LS('<div class="bd-head"><img src="') + c.face + __LS('" alt=""><div>') +
          __LS('<div class="bd-name">') + esc(c.name) + __LS('</div><div class="bd-role">') + esc(c.role) + __LS('</div></div></div>') +
        __LS('<div class="bd-mood ') + c.cls + __LS('" title="Satisfaction ') + c.attitude.toFixed(1) + ' / 10">' + arrow + ' ' + (window.Mod && Mod.mood ? Mod.mood(c.label) : c.label) + __LS('</div>') +
        __LS('<div class="bd-rep" title="') + esc(__LS('Reputation ') + c.rep + ' / 100. ' + __UN('Below ', '低于 ') + Directors.REP_LINE + __LS(' at the annual meeting and the board pushes them out. ') + (c.repWhy || []).join('; ')) + '">' +
          __LS('<span class="bd-rep-k">Reputation</span><span class="bd-rep-bar"><i style="width:') + c.rep + __LS('%" class="') + (c.rep < Directors.REP_LINE ? __LS('low') : c.rep < 45 ? __LS('mid') : '') + __LS('"></i><b style="left:') + Directors.REP_LINE + __LS('%"></b></span></div>') +
        __LS('<div class="bd-cause">') + esc(c.cause.replace(/^./, m => m.toUpperCase())) + __LS('</div>') +
        __LS('<div class="bd-meta') + (c.redNow ? __LS(' crossed') : '') + __LS('"><b>Red line:</b> ') + esc(c.red) + (c.redNow ? __LS(' <b>(crossed)</b>') : '') + __LS('</div>') +
        (c.ally ? __LS('<div class="bd-meta"><b>Sides with</b> ') + c.ally + __LS('</div>') : '') +
        (c.rival ? __LS('<div class="bd-meta"><b>Pulls against</b> ') + c.rival + __LS('</div>') : '') +
        (!c.ally && !c.rival ? __LS('<div class="bd-meta"><b>Swing vote</b></div>') : '') +
        (c.stake ? __LS('<div class="bd-meta"><b>Owns</b> ') + c.stake.n.toLocaleString() + __LS(' shares, $') + c.stake.value.toFixed(1) + __LS('M <span class="') + (GameState.company.sharePrice >= c.stake.avg ? __LS('up') : __LS('down')) + '">(' +
          ((GameState.company.sharePrice / c.stake.avg - 1) >= 0 ? '+' : '\u2212') + Math.abs((GameState.company.sharePrice / c.stake.avg - 1) * 100).toFixed(0) + __LS('% on cost)</span></div>') : '') +
        (c.bond ? __LS('<div class="bd-bond ') + (c.bond.pts > 0 ? __LS('pos') : __LS('neg')) + '"><b>' + c.bond.label + __LS(' toward you</b> ') + esc(c.bond.why) + __LS('</div>') : '') +
        (c.memory.length ? __LS('<div class="bd-mem"><b>Remembers</b>') + c.memory.slice(0, 2).map(m => __LS('<div>') + esc(m) + __LS('</div>')).join('') + __LS('</div>') : '') +
      __LS('</div>');
    }).join('');

    // the league: you and the three rivals by total return (round 5)
    const lg = document.getElementById('bd-league');
    if (lg && window.Rivals && G.rivals) {
      const n = (G.meta.quarter - 1) || 4, rows = Rivals.league(n), pc = v => (v >= 0 ? '+' : '\u2212') + Math.abs(v * 100).toFixed(1) + '%';
      const lab = document.getElementById('bd-league-label'); if (lab) lab.textContent = __LS('total return, ') + (G.meta.quarter === 1 ? __LS('last year') : __LS('this year so far')) + __LS(' \u00b7 click a rival for their profile');
      lg.innerHTML = __LS('<table class="bd-lg"><tr><th></th><th></th><th>Company</th><th>') + (G.meta.quarter === 1 ? __LS('Last year') : __LS('This year')) + __LS('</th><th>Since you started</th><th>Dividend yield</th><th>Debt / assets</th><th>Buildings</th><th>Rating</th></tr>') +
        rows.map(r => __LS('<tr class="') + (r.key === 'you' ? __LS('me') : __LS('rv-row')) + __LS('" data-rival="') + (r.key === 'you' ? '' : r.key) + '">' +
          __LS('<td class="rk">') + r.rank + __LS('</td><td>') + (r.face ? __LS('<img src="') + r.face + __LS('" alt="">') : '') + __LS('</td>') +
          __LS('<td><b>') + esc(r.key === 'you' ? r.name + __LS(' (you)') : r.name) + '</b>' + (r.ceo ? __LS('<div class="sml-note">') + esc(r.ceo) + __LS('</div>') : '') + __LS('</td>') +
          __LS('<td class="n ') + (r.ret >= 0 ? __LS('up') : __LS('down')) + '">' + pc(r.ret) + __LS('</td><td class="n">') + pc(r.since) + __LS('</td>') +
          __LS('<td class="n">') + (r.yld * 100).toFixed(1) + __LS('%</td><td class="n">') + Math.round(r.lev * 100) + __LS('%</td><td class="n">') + r.count + __LS('</td><td class="n">') + esc(r.rating) + __LS('</td></tr>')).join('') + __LS('</table>');
      lg.querySelectorAll('tr.rv-row').forEach(tr => tr.onclick = () => Rivals.openProfile(tr.dataset.rival));
    }

    // board changes and Grace's initiatives (round 8)
    let hp = document.getElementById('bd-history');
    if (!hp) {
      const view = document.getElementById('view-board');
      if (view) { const p = document.createElement(__LS('div')); p.className = __LS('panel'); p.innerHTML = __LS('<div class="panel-header"><span class="panel-title">The board over time</span><span class="sml-note">who left, who joined, and why</span></div><div class="panel-body" id="bd-history"></div>'); view.appendChild(p); hp = p.querySelector('#bd-history'); }
    }
    if (hp) {
      const start = (b.startBoard || [__LS('williams'), __LS('petrova'), __LS('chen'), __LS('okafor'), __LS('hassan')]).map(id => Directors.name(id).replace(/^(Chairman|Director) /, '')).join(', ');
      const items = window.Story && Story.esgItems ? Story.esgItems() : [];
      hp.innerHTML = __LS('<div class="bd-hist"><div><b>At the start:</b> ') + esc(start) + __LS('</div>') +
        (b.history || []).map(h => __LS('<div><span class="bd-hq">') + esc(h.label) + __LS('</span> ') + esc(h.text) + __LS('</div>')).join('') +
        (!(b.history || []).length ? __LS('<div class="sml-note">No changes yet.</div>') : '') + __LS('</div>') +
        (items.length ? __LS('<div class="bd-esg"><b>Sustainability initiatives</b> (ESG score ') + Story.esgScore() + ')' + items.map(i =>
          __LS('<div class="bd-esg-r"><span>') + esc(i.name) + __LS('</span><span>') + (i.rec != null ? '$' + i.rec.toFixed(2) + __LS('M a year') : __LS('one-off')) + __LS(' \u00b7 ESG +') + i.now + __LS('</span>') +
          (i.rec != null ? __LS('<button class="bd-esg-x" data-esg="') + i.id + __LS('" title="Saves the cost. Grace\u2019s red line.">Cancel</button>') : __LS('<span></span>')) + __LS('</div>')).join('') + __LS('</div>') : '');
      hp.querySelectorAll('.bd-esg-x').forEach(x => x.onclick = () => {
        const msg = Story.esgCancel(x.dataset.esg); if (msg && window.UI && UI.showToast) UI.showToast(msg, __LS('info'));
        if (window.UI && UI.renderAll) UI.renderAll(); else render();
      });
    }

    const sc = document.getElementById('bd-scorecard');
    if (sc) {
      const rows = Directors.scorecard(), y = Directors.ytd();
      const lab = document.getElementById('bd-sc-label'); if (lab) lab.textContent = y ? y.label : __LS('this year so far');
      sc.innerHTML = __LS('<table class="bd-sc">') + rows.map(r =>
        __LS('<tr><td><img src="assets/faces/') + r.id + __LS('.jpg" alt="" title="') + esc(Directors.card(r.id).name) + __LS('"></td>') +
        __LS('<td>') + esc(r.k) + __LS('</td><td class="v">') + esc(r.v) + __LS('</td><td class="w">') + esc(r.want) + __LS('</td>') +
        __LS('<td class="s">') + (r.ok == null ? __LS('<span class="na">—</span>') : r.ok ? __LS('<span class="ok">✓</span>') : __LS('<span class="no">✗</span>')) + __LS('</td></tr>')).join('') +
        __LS('</table><div class="sml-note" style="margin-top:6px">Each director judges their own line. Your return is judged against the three rivals\u2019 average.</div>');
    }
  }

  return { render };
})();
