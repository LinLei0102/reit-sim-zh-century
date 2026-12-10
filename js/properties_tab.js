/* ============================================================================
   properties.js — the Properties tab.

   The map answers "where". This answers "which": sorting, comparing, spotting
   the weak assets, shopping the market. Three sections in one scroll:
     1. Your portfolio   2. On the market   3. Rest of the city
   ========================================================================== */

window.PROPS = (() => {

  const R = window.REIT;
  const OWN = () => R.OWNERS;

  let grp = __LS('none'), filter = null, sortK = 'v', sortDir = -1;
  const open = new Set();

  /* -- the three buckets --------------------------------------------------- */
  const mine   = () => R.city().mine;
  const market = () => R.city().market.filter(p => p.listed);
  const rest   = () => { const c = R.city();
                         return c.market.filter(p => !p.listed).concat(c.rivals); };
  const lots   = () => R.city().lots;

  /* -- small pieces -------------------------------------------------------- */
  function occBar(o) {
    const c = o >= 92 ? '#18794e' : o >= 84 ? '#b8860b' : '#c2410c';
    return o + __LS('%<span class="bar"><i style="width:') + o + __LS('%;background:') + c + __LS('"></i></span>');
  }
  function nameCell(o, sub) {
    // round 38: an arrow says the row opens (actions: lease up, renovate, sell)
    const chev = o.id ? __LS('<span class="chev">') + (open.has(o.id) ? '&#9662;' : '&#9656;') + __LS('</span>') : '';
    return __LS('<div class="nm">') + chev + R.photoImg(o.ph) +
           __LS('<div><div class="t1">') + R.esc(o.n) + __LS('</div>') +
           __LS('<div class="t2">') + sub + __LS('</div></div></div>');
  }
  const typeSub = p => R.TN[p.t] + __LS(' &middot; ') + R.TI[p.ti] + (p.count ? __LS(' &middot; ') + p.count : '') +
    (p.jv ? __LS(' &middot; <b>JV ') + p.jv.mine + __LS('% yours</b>') : '');

  /* round 38: condition, from years since built or renovated */
  function condTag(p) {
    const raw = p._raw; if (!raw || !Properties.condition || raw.underConstruction) return '';
    const c = Properties.condition(raw);
    return __LS(' &middot; <span class="cond cond-') + c.cls + __LS('" title="') + c.w + __LS(' years since built or renovated. New under 3, Good 3-6, Worn 6-10 (renovate again), Tired 10+ (lets a little worse)">') + c.label + __LS('</span>');
  }
  function statusBadge(p) {
    if (R.listedByMe(p))         return __LS('<span class="badge b-listed">Listed ') + R.money(p.ask) + __LS('</span>');
    if (p.status === 'renovating') return __LS('<span class="badge b-reno">Renovating</span>');
    if (p.status === 'leaseup')    return __LS('<span class="badge b-lease">Leasing up</span>');
    if (p.status === 'land')       return __LS('<span class="badge b-lot">Land</span>');
    if (p.status === 'building')   return __LS('<span class="badge b-reno">Building</span>');
    return __LS('<span class="badge b-active">Active</span>');
  }

  /* -- KPI chips ----------------------------------------------------------- */
  function kpis() {
    const m = mine();
    const s = R.summarise(m);
    const basis = m.reduce((a, p) => a + (p.basis || 0), 0);
    const wyoc  = basis ? (s.noi / basis * 100) : 0;
    const low    = m.filter(p => p.occ < 85).length;
    const listed = m.filter(R.listedByMe).length;

    const box = (k, v, cls, f) =>
      __LS('<div class="kpi ') + (cls || '') + (filter === f ? __LS(' on') : '') + '"' +
      (f ? __LS(' data-f="') + f + '"' : '') + '>' +
      __LS('<div class="k">') + k + __LS('</div><div class="v">') + v + __LS('</div></div>');

    document.getElementById('kpis').innerHTML =
      box(__LS('Portfolio value'), R.money(s.value)) +
      box(__LS('Rent if fully let'),      R.money(s.noi)) +
      box(__LS('Avg cap rate'),    s.cap + '%') +
      box(__LS('Avg yield today'), s.yNow + '%') +
      box(__LS('Avg occupancy'),   s.occ + '%') +
      box(__LS('Low occupancy'),   low,    __LS('click warn'), __LS('low')) +
      box(__LS('Listed for sale'), listed, __LS('click'),      __LS('listed'));

    document.querySelectorAll('.kpi[data-f]').forEach(el => el.onclick = () => {
      filter = (filter === el.dataset.f) ? null : el.dataset.f;
      render();
    });
  }

  /* -- columns ------------------------------------------------------------- */
  const COLS_MINE = [['n',__LS('Property'),'l'],['v',__LS('Value')],[__LS('cap'),__LS('Cap rate')],[__LS('yNow'),__LS('Yield today')],
                     [__LS('occ'),__LS('Occupancy')],[__LS('status'),__LS('Status'),'l'],[__LS('act'),'','l']];
  const COLS_MKT  = [['n',__LS('Property'),'l'],[__LS('ask'),__LS('Asking')],[__LS('cap'),__LS('Cap rate')],[__LS('yNow'),__LS('Yield today')],
                     [__LS('occ'),__LS('Occupancy')],[__LS('qlist'),__LS('Listed'),'l'],[__LS('act'),'','l']];
  const COLS_REST = [['n',__LS('Property'),'l'],['v',__LS('Est. value')],[__LS('cap'),__LS('Cap rate')],[__LS('yNow'),__LS('Yield today')],[__LS('occ'),__LS('Occupancy')],
                     ['o',__LS('Owner'),'l'],[__LS('act'),'','l']];

  function head(cols) {
    return __LS('<thead><tr>') + cols.map(c => {
      const arrow = (sortK === c[0] && c[0] !== 'act')
        ? __LS(' <span class="arrow">') + (sortDir === 1 ? '&#9650;' : '&#9660;') + __LS('</span>') : '';
      return __LS('<th class="') + (c[2] || '') + __LS('" data-k="') + c[0] + '">' + c[1] + arrow + __LS('</th>');
    }).join('') + __LS('</tr></thead>');
  }

  function sortRows(rows) {
    return rows.slice().sort((a, b) => {
      let x = a[sortK], y = b[sortK];
      if (sortK === 'n') { x = a.n; y = b.n; }
      if (sortK === 'o') { x = (OWN()[a.o]||OWN().none).short; y = (OWN()[b.o]||OWN().none).short; }
      if (sortK === 'act' || sortK === 'status') { x = a.occ; y = b.occ; }
      if (typeof x === 'string') return sortDir * x.localeCompare(y);
      return sortDir * ((x || 0) - (y || 0));
    });
  }

  /* -- rows ---------------------------------------------------------------- */
  function rowMine(p) {
    return __LS('<tr class="row') + (R.listedByMe(p) ? __LS(' listed') : '') + __LS('" data-id="') + p.id + '">' +
      __LS('<td class="l">') + nameCell(p, typeSub(p) + condTag(p)) + __LS('</td>') +
      __LS('<td>') + R.money(p.v) + __LS('</td>') +
      __LS('<td>') + R.pct(p.cap) + __LS('</td><td>') + R.pct(p.yNow) + __LS('</td>') +
      __LS('<td>') + occBar(p.occ) + __LS('</td>') +
      __LS('<td class="l">') + statusBadge(p) +
        (R.listedByMe(p) ? __LS('<div class="sml">') + p.qlist + __LS(' qtrs listed</div>') : '') + __LS('</td>') +
      __LS('<td class="l"><button class="act" data-v1="sell" data-id="') + p.id + __LS('">Sell</button></td></tr>') + drawer(p, 7);
  }

  function rowMarket(p) {
    return __LS('<tr class="row" data-id="') + p.id + '">' +
      __LS('<td class="l">') + nameCell(p, typeSub(p)) + __LS('</td>') +
      __LS('<td>') + R.money(p.ask) + __LS('<div class="sml">est ') + R.money(p.v) + __LS('</div></td>') +
      __LS('<td>') + R.pct(p.cap) + __LS('</td><td>') + R.pct(p.yNow) + __LS('</td>') +
      __LS('<td>') + occBar(p.occ) + __LS('</td>') +
      __LS('<td class="l"><span class="sml">') + (p.qlist || 0) + __LS(' qtrs</span></td>') +
      __LS('<td class="l"><button class="act buy" data-v1="buy" data-id="') + p.id + __LS('">Buy</button> <button class="act" data-a="offer" data-id="') + p.id + __LS('" title="Offer less than the asking price">Offer</button></td>') +
      __LS('</tr>') + drawer(p, 7);
  }

  function rowLot(l) {
    const rsv = window.Deals && Deals.reserved(l);
    return __LS('<tr class="row">') +
      __LS('<td class="l">') + nameCell({ n:l.name, ph:l.photo }, __LS('Vacant land &middot; zoned ') + R.TN[l.zone]) + __LS('</td>') +
      __LS('<td>~') + R.money(l.cost) + __LS('</td>') +
      __LS('<td class="sml">&mdash;</td><td class="sml">&mdash;</td><td class="sml">&mdash;</td>') +
      __LS('<td class="l"><span class="badge b-lot">') + (rsv ? __LS('&#128274; Reserved') : __LS('Auction')) + __LS('</span></td>') +
      __LS('<td class="l"><button class="act bid" data-a="bid" data-id="') + l.id + '"' + (rsv ? __LS(' title="') + R.esc(rsv) + '"' : '') + '>' + (rsv ? __LS('Why reserved?') : __LS('Place bid')) + __LS('</button></td></tr>');
  }

  function rowRest(p) {
    const o = OWN()[p.o] || OWN().none;
    return __LS('<tr class="row" data-id="') + p.id + '">' +
      __LS('<td class="l">') + nameCell(p, typeSub(p)) + __LS('</td>') +
      __LS('<td>') + R.money(p.v) + __LS('</td>') +
      __LS('<td>') + R.pct(p.cap) + __LS('</td><td>') + R.pct(p.yNow) + __LS('</td>') +   // round 37
      __LS('<td>') + occBar(p.occ) + __LS('</td>') +
      __LS('<td class="l">') + (R.isRival(p) ? __LS('<a class="rv-link" data-rival="') + p.o + __LS('"><span class="dot" style="background:') + o.color + __LS('"></span>') + o.short + '</a>' : __LS('<span class="dot" style="background:') + o.color + __LS('"></span>') + o.short) + __LS('</td>') +
      __LS('<td class="l">') + (function () {   // round 22: every building takes an offer (deals.js), unless something blocks it
        const why = window.Deals && Deals.blocked(p.id);
        return why ? __LS('<button class="act mute" title="') + R.esc(why) + __LS('" data-a="offer" data-id="') + p.id + '">' + (/war/.test(why) ? __LS('At war') : __LS('Not now')) + __LS('</button>')
                   : __LS('<button class="act" data-a="offer" data-id="') + p.id + __LS('">Make an offer</button>');
      })() +
      __LS('</td></tr>') + drawer(p, 7);
  }

  /* -- expandable detail --------------------------------------------------- */
  function drawer(p, cols) {
    if (!open.has(p.id)) return '';

    let capital;
    if (p.basis) {
      const gain = p.v - p.basis, pc = gain / p.basis * 100;
      capital =
        (p.jv ? dl(__LS('Ownership'), p.jv.mine + __LS('% &middot; JV with ') + R.esc(p.jv.partner)) : '') +
        dl(__LS('Cost basis'), R.money(p.basis)) +
        dl(__LS('Held'), R.heldLabel(p.held)) +
        dl(__LS('Current value'), R.money(p.v)) +
        dl(__LS('Gain / loss'), __LS('<span style="color:') + (gain >= 0 ? __LS('var(--good)') : __LS('var(--bad)')) + '">' +
           (gain >= 0 ? '+' : '') + R.money(gain) + ' (' + (gain >= 0 ? '+' : '') + pc.toFixed(0) + __LS('%)</span>')) +
        dl(__LS('Cap rate on what you paid'), p.purchasePrice > 0 ? R.pct(Math.round(p.cap * p.v / p.purchasePrice * 10) / 10) : '—');
    } else {
      capital = dl(__LS('Cost basis'), __LS('<span class="sml">not disclosed</span>')) +
                dl(__LS('Current value'), R.money(p.v)) +
                dl(p.atAsk ? __LS('Cap rate at asking') : __LS('Cap rate'), R.pct(p.cap)) + dl(__LS('Yield today'), R.pct(p.yNow)) + (p.areaCap != null ? dl(__LS('Area cap rate'), R.pct(p.areaCap)) : '');
    }

    const story = p.story
      ? __LS('<p style="margin:0 0 8px;font-size:12px;">') + R.esc(p.story) + '</p>'
      : __LS('<div class="soon">No history written for this building yet.</div>');

    return __LS('<tr class="dr"><td colspan="') + cols + __LS('"><div class="drawer">') +
      __LS('<div><h4>Capital</h4><div class="dl">') + capital + __LS('</div></div>') +
      __LS('<div><h4>Tenants &amp; leases</h4>') + tenantPanel(p) + __LS('</div>') +
      __LS('<div><h4>About</h4>') + story + ownerActions(p) +
        __LS('<div style="margin-top:8px"><button class="act" data-a="map" data-id="') + p.id + '">' +
        __LS('Locate on map</button></div></div>') +
      __LS('</div></td></tr>');
  }

  /* -- what you can do with a building you own ---------------------------
     These are v1's Portfolio-list actions, moved here when that list retired.
     They call the same UI.confirm* functions, so the rules are unchanged. */
  function ownerActions(p) {
    if (!R.isMine(p)) return '';
    const raw = p._raw || {};
    const b = (a, t, tip) => __LS('<button class="act" data-v1="') + a + __LS('" data-id="') + p.id + '"' +
      (tip ? __LS(' title="') + tip + '"' : '') + '>' + t + __LS('</button>');
    const out = [];
    if (raw.underConstruction) {
      out.push(raw.devId ? __LS('<span class="sml">Development: see the Dealroom</span>') :
               __LS('<span class="sml">') + (raw.constructionType === 'renovation' ? __LS('Renovating') : __LS('Repositioning')) +
               ', ' + raw.constructionQuartersLeft + __LS(' qtr left</span>'));
    } else {
      const locked = window.Tenants && Tenants.isLocked && Tenants.isLocked(raw);
      if (!locked && (raw.occupancy < 0.90 || (Tenants.vacantSpace && Tenants.vacantSpace(raw))) && window.Staff && Staff.hasRole && Staff.hasRole(__LS('asset'))) {   // round 40: or a tenant's empty space
        out.push(raw.leaseUpYear === GameState.meta.year
          ? __LS('<span class="sml">Leased up this year</span>')
          : b(__LS('lease'), __LS('Lease up'), Tenants.vacantSpace && Tenants.vacantSpace(raw) ? __LS('Fill the empty tenant space first: a new tenant signs next quarter') : __LS('Pay brokers and incentives to fill space now')));
      }
      // round 37: an empty single-tenant building: offer incentives (or renovate first, for full rent)
      if (locked && Tenants.canIncent) { const ci = Tenants.canIncent(raw);
        if (ci.ok) out.push(b(__LS('incent'), __LS('Offer incentives'), __LS('A tenant signs next quarter at ') + Math.round(ci.pct * 100) + __LS('% of the old rent, stepping up over a year. Broker\u2019s fee $') + ci.fee.toFixed(1) + 'M.' + (ci.pct >= 1 || !Properties.canRenovate(raw).ok ? '' : __LS(' Renovate first for 100%.'))));
        else if (/Asset Manager/.test(ci.why)) out.push(__LS('<button class="act mute" title="') + ci.why + __LS('" disabled>Offer incentives</button>')); }
      // round 42: always shown; greyed with a short reason when it can't be done yet
      if (Properties.canRenovate) { const cr = Properties.canRenovate(raw);
        out.push(cr.ok ? b(__LS('renovate'), __LS('Renovate $') + (raw.currentValue * 0.10).toFixed(1) + 'M' + (locked ? __LS(' (then 100% rent)') : ''), __LS('Two quarters of works with the tenants in (rent \u221210%), then rents +10% over a year. Condition back to New.'))
                       : __LS('<button class="act mute" disabled title="') + R.esc(cr.reason || '') + __LS('">\uD83D\uDD12 Renovate: ') + R.esc(cr.short || cr.reason || __LS('not now')) + __LS('</button>')); }
      if (Properties.canReposition && Properties.canReposition(raw).ok)
        out.push(b(__LS('reposition'), __LS('Reposition $') + (raw.currentValue * 0.15).toFixed(1) + 'M'));
    }
    out.push(b(__LS('sell'), __LS('Sell')));
    return __LS('<div class="own-acts" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px">') + out.join('') + __LS('</div>');
  }

  /* -- who pays the rent (tenants.js) ------------------------------------- */
  const CREDIT_CLASS = { Strong:__LS('c-strong'), Fine:__LS('c-fine'), Watch:__LS('c-watch'), Distressed:__LS('c-bad'), Government:__LS('c-gov') };
  function tenantPanel(p) {
    const raw = p._raw || {};
    const l = raw.lease;
    if (!l) return __LS('<div class="soon">No lease data for this building.</div>');

    if (l.type === 'residential' && l.mgmt !== 'operator') {
      const who = l.mgmt === 'thirdparty' ? __LS('a third-party manager') : __LS('your in-house team');
      return __LS('<div class="tn-res"><b>') + l.units + __LS(' units</b> &middot; ') + p.occ + __LS('% occupied<br>') +
             __LS('<span class="sml">Hundreds of households on one-year leases, run by ') + who + __LS('.</span></div>');
    }

    const rows = p.tenants.map(t => {
      if (t.vacant)
        return __LS('<div class="tn tn-vacant"><div class="tn-n">Vacant</div>') +
               __LS('<div class="sml">') + R.money(t.rent) + __LS('/yr of rent dark &middot; re-letting, ~') + (t.relet || '?') + __LS(' qtrs</div></div>');
      const arrow = t.trend > 0 ? ' &#9650;' : t.trend < 0 ? ' &#9660;' : '';
      const cov = t.coverage == null ? '' : t.coverage.toFixed(1) + 'x' + arrow + ' ';
      return __LS('<div class="tn"><div class="tn-n">') + R.esc(t.name) +
             __LS(' <span class="cb ') + (CREDIT_CLASS[t.label] || '') + '">' + cov + t.label + __LS('</span></div>') +
             __LS('<div class="sml">') + R.esc(t.industry || '') + __LS(' &middot; ') + R.money(t.rent) + __LS('/yr') +
             (l.type === 'multi' ? ' (' + Math.round(t.share * 100) + __LS('% of rent)') : '') +
             __LS(' &middot; ') + t.years + __LS(' yrs left</div></div>');
    }).join('');

    let foot = '';
    if (l.type === 'multi') {
      const others = Math.max(0, (l.count || 0) - l.positions.length);
      if (others) foot = __LS('<div class="sml" style="margin-top:4px">+ ') + others + __LS(' smaller tenants</div>');
    } else if (l.type === 'single') {
      foot = __LS('<div class="sml" style="margin-top:4px">Single tenant, triple-net: they pay taxes, insurance and upkeep. ') +
             __LS('100% let or empty — nothing in between.</div>');
    } else {
      foot = __LS('<div class="sml" style="margin-top:4px">Master-leased to an operator: fixed rent, their credit risk.</div>');
    }
    return rows + foot;
  }
  const dl = (k, v) => __LS('<span class="k">') + k + __LS('</span><span class="v">') + v + __LS('</span>');

  /* -- grouping ------------------------------------------------------------ */
  function groupRows(rows, renderer, cols) {
    if (grp === 'none') return sortRows(rows).map(renderer).join('');
    const keys = {};
    rows.forEach(p => { (keys[p[grp]] = keys[p[grp]] || []).push(p); });
    return Object.keys(keys).sort().map(k => {
      const g = keys[k], s = R.summarise(g);
      const label = (grp === 't' ? R.TN[k] : R.TI[k]) + ' (' + g.length + ')';
      return __LS('<tr class="grp"><td class="l" colspan="3">') + label + __LS('</td>') +
        __LS('<td colspan="') + (cols - 3) + __LS('" style="text-align:right">') +
        R.money(s.value) + __LS(' value &middot; ') + R.money(s.noi) + __LS(' NOI &middot; ') + s.cap + __LS('% cap') +
        __LS('</td></tr>') + sortRows(g).map(renderer).join('');
    }).join('');
  }

  /* -- render -------------------------------------------------------------- */
  function render() {
    // Same guard as map.js — refresh() can arrive before init().
    if (!document.getElementById('tMine')) return;
    let m = mine();
    if (filter === 'low')    m = m.filter(p => p.occ < 85);
    if (filter === 'listed') m = m.filter(R.listedByMe);

    // round 42: a filter is loud, and one click clears it (a playtester lost his buildings to a forgotten filter)
    const fn = document.getElementById('filterNote');
    fn.innerHTML = filter ? __LS('<span class="flt-chip">Showing only: ') + (filter === 'low' ? __LS('occupancy below 85%') : __LS('listed for sale')) + ' (' + m.length + __LS(' of ') + mine().length + __LS(') <button id="flt-clear">\u2715 Show all</button></span>') : '';
    const fc = document.getElementById('flt-clear'); if (fc) fc.onclick = () => { filter = null; render(); };

    document.getElementById('tMine').innerHTML =
      head(COLS_MINE) + __LS('<tbody class="body">') + groupRows(m, rowMine, 7) + __LS('</tbody>');

    document.getElementById('tMarket').innerHTML =
      head(COLS_MKT) + __LS('<tbody class="body">') +
      sortRows(market()).map(rowMarket).join('') + lots().map(rowLot).join('') + __LS('</tbody>');

    document.getElementById('tRest').innerHTML =
      head(COLS_REST) + __LS('<tbody class="body">') + sortRows(rest()).map(rowRest).join('') + __LS('</tbody>');

    document.getElementById('n1').textContent = mine().length;
    document.getElementById('n2').textContent = market().length + lots().length;
    document.getElementById('n3').textContent = rest().length;

    document.querySelectorAll('.toggle[data-g]').forEach(b => b.classList.toggle('on', b.dataset.g === grp));

    kpis();
    tenantsPanel();
    wire();
  }

  /* -- round 24: who pays your rent, and how healthy they are ------------------
     A ring of the biggest tenants' share of your rent (named tenants only; the
     rest is apartments and small tenants), and each one's rent cover: their
     profit divided by the rent they owe. Below 1.0x they pay you from savings. */
  const RING = [__LS('#2f6fb0'), '#e69500', '#14a38b', __LS('#7a5cd0'), '#d33b3b', __LS('#5a9bd8'), '#b8860b', '#3a4756'];
  const HEALTH = { Strong: '#18794e', Fine: __LS('#2f6fb0'), Watch: '#b8860b', Distressed: '#c2410c', Government: '#5a6b7d' };
  function tenantsPanel() {
    const box = document.getElementById('tenantsPanel');
    if (!box || !window.Tenants || !Tenants.myTopTenants) return;
    const all = Tenants.myTopTenants().filter(t => t.pct > 0), top = all.slice(0, 7);
    if (!top.length) { box.innerHTML = ''; return; }
    const named = top.reduce((a, t) => a + t.pct, 0), rest = Math.max(0, 100 - named);
    const segs = top.map((t, i) => ({ v: t.pct, c: RING[i % RING.length] })).concat(rest > 0.5 ? [{ v: rest, c: __LS('#d8e2ec') }] : []);
    let a0 = -Math.PI / 2;
    const arc = (v, c) => { const a1 = a0 + v / 100 * 2 * Math.PI, r = 46, R = 60, cx = 64, cy = 64, big = a1 - a0 > Math.PI ? 1 : 0;
      const p = (rr, a) => (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1);
      const d = 'M' + p(R, a0) + ' A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + p(R, a1) + ' L' + p(r, a1) + ' A' + r + ' ' + r + ' 0 ' + big + ' 0 ' + p(r, a0) + ' Z';
      a0 = a1; return __LS('<path d="') + d + __LS('" fill="') + c + '"/>'; };
    const biggest = top[0], warn = biggest && biggest.pct > 15;
    const arrow = t => t.trend > 0 ? ' \u25b2' : t.trend < 0 ? ' \u25bc' : '';
    box.innerHTML = __LS('<div class="tn-panel"><svg viewBox="0 0 128 128" width="128" height="128">') + segs.map(s => arc(s.v, s.c)).join('') +
      __LS('<text x="64" y="62" text-anchor="middle" font-size="15" font-weight="800" fill="#2b3a4a">') + Math.round(named) + __LS('%</text><text x="64" y="78" text-anchor="middle" font-size="9" fill="#7a8796">named tenants</text></svg>') +
      __LS('<div class="tn-list"><div class="tn-h"><b>Who pays your rent</b> <span class="sml">share of your rent \u00b7 rent cover (their profit \u00f7 rent; below 1.0x they pay from savings)</span></div>') +
      top.map((t, i) => __LS('<div class="tn-r"><i style="background:') + RING[i % RING.length] + __LS('"></i><span class="tn-nm">') + R.esc(t.name) + __LS('</span><span class="tn-pc">') + t.pct.toFixed(1) + __LS('%</span>') +
        __LS('<span class="tn-cv" style="color:') + (HEALTH[t.label] || '#5a6b7d') + '">' + (t.coverage != null ? t.coverage.toFixed(1) + 'x' + arrow(t) + ' ' : '') + t.label + __LS('</span></div>')).join('') +
      (rest > 0.5 ? __LS('<div class="tn-r"><i style="background:#d8e2ec"></i><span class="tn-nm">Apartments and small tenants</span><span class="tn-pc">') + rest.toFixed(1) + __LS('%</span><span class="tn-cv"></span></div>') : '') +
      (warn ? __LS('<div class="tn-warn">') + R.esc(biggest.name) + __LS(' pays ') + biggest.pct.toFixed(0) + __LS('% of your rent. Above 15%, one tenant\u2019s trouble is your trouble.</div>') : '') +
      __LS('</div></div>');
  }

  function wire() {
    document.querySelectorAll('#tab-properties th[data-k]').forEach(th => th.onclick = () => {
      const k = th.dataset.k;
      if (k === 'act') return;
      if (sortK === k) sortDir *= -1; else { sortK = k; sortDir = (k === 'n' || k === 'o') ? 1 : -1; }
      render();
    });

    document.querySelectorAll('#tab-properties tr.row').forEach(tr => tr.onclick = e => {
      if (e.target.closest('button')) return;
      const id = tr.dataset.id;
      if (!id) return;
      open.has(id) ? open.delete(id) : open.add(id);
      render();
    });

    document.querySelectorAll('#tab-properties .rv-link').forEach(a => a.onclick = e => { e.stopPropagation(); if (window.Rivals) Rivals.openProfile(a.dataset.rival); });
    const V1 = { sell:__LS('confirmSellProperty'), buy:__LS('confirmBuyProperty'), lease:__LS('leaseUp'),
                 renovate:__LS('confirmRenovate'), reposition:__LS('confirmReposition'), incent:__LS('offerIncentives') };
    document.querySelectorAll('#tab-properties button[data-v1]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      const fn = window.UI && UI[V1[b.dataset.v1]];
      if (fn) fn(b.dataset.id);
    });

    document.querySelectorAll('#tab-properties button[data-a]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      R.modal(b.dataset.a, b.dataset.id);
    });
  }

  function init() {
    if (!document.getElementById('tMine')) return;   // properties tab not present
    document.querySelectorAll('.toggle[data-g]').forEach(b => b.onclick = () => { grp = b.dataset.g; render(); });
    document.getElementById('restToggle').onclick = function () {
      const t = document.getElementById('tRest');
      t.classList.toggle('collapsed');
      this.textContent = t.classList.contains('collapsed') ? __UN('show', '展开') : __UN('hide', '收起');
    };
    render();
  }

  /* Open one of your buildings from elsewhere (the map). */
  function focus(id) {
    if (typeof showView === 'function') showView(__LS('properties'));
    open.add(id); render();
    const tr = document.querySelector(__LS('#tab-properties tr.row[data-id="') + id + '"]');
    if (tr && tr.scrollIntoView) tr.scrollIntoView({ block: __LS('center') });
  }

  function reset() { filter = null; open.clear(); }   // round 42: a new game starts unfiltered
  return { init, render, focus, reset };
})();
