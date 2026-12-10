/* ============================================================================
   meeting.js — the annual board meeting (design doc B.1a §8, round 4 part 2).

   One scene a year, after Q4. Replaces v1's dark annual report AND the old
   sprite boardroom. Five portraits with live satisfaction markers on top, a
   chat below (typing dots, click to skip), your choices at the bottom.

     1. Chairman opens with the scorecard (the numbers each director judges)
     2. Last year's demands: met or missed, markers move as they speak
        (+ promises you made last year: kept or broken)
     3. The unhappiest director raises an issue: promise / argue / capital / deflect
     4. Three demands for next year, in tension: accept / push back / refuse
     5. The vote, one by one, swing vote last; a final appeal if it is close
   Year 1 is practice: no vote. Two strikes: a lost vote = probation.
   ========================================================================== */

window.Meeting = (() => {

  // Hassan (swing) votes last. The activist sits only if you gave him a seat.
  const BASE = [__LS('williams'), __LS('petrova'), __LS('chen'), __LS('okafor'), __LS('activist'), __LS('voss'), __LS('grace'), __LS('tex'), __LS('mansour'), __LS('hassan')];
  const order = () => BASE.filter(id => dir(id));
  const CH = () => Directors.chair();                                  // round 14: the chair can change
  const chairNo = () => G().board.chair !== 'you' && S.votes[CH()] === 'AGAINST';   // executive chairman: the casting vote is yours
  /* Lost on a majority against; on a tie the Chairman's side wins (casting vote). */
  const lostWith = (n, chairAgainst) => n * 2 > order().length || (n * 2 === order().length && chairAgainst);
  const AGAINST = 3;                                                   // Unhappy or Furious votes against (directors.js bands)
  let S = null;                                                        // this meeting only (not saved)

  const G = () => GameState;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': __LS('&amp;'), '<': __LS('&lt;'), '>': __LS('&gt;'), '"': __LS('&quot;') })[c]);
  const cap = s => String(s || '').replace(/^./, m => m.toUpperCase());
  const dir = id => G().board.directors.find(d => d.id === id);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const nm = id => Directors.name(id);
  const sn = id => nm(id).replace(/^(Chairman|Director) /, '');

  // ---------------------------------------------------------------- the scene
  function dom() {
    let m = document.getElementById('meeting');
    if (m) return m;
    m = document.createElement(__LS('div'));
    m.id = __LS('meeting'); m.className = __LS('hidden');
    m.innerHTML = __LS('<div class="mt-box"><div class="mt-head"><span id="mt-title"></span><span class="mt-speed" id="mt-speed">') +
        [['normal', '正常'], ['fast', '快'], ['instant', '瞬间']].map(function (p) {
          /* data-sp keeps the English key the player-speed logic reads; only the label is localised */
          return __LS('<button data-sp="') + p[0] + '">' + __UN(p[0].charAt(0).toUpperCase() + p[0].slice(1), p[1]) + __LS('</button>');
        }).join('') + __LS('</span>') +
        __LS('<button class="mt-skip" id="mt-skip" title="Show this part now">Skip ▸▸</button></div>') +
      __LS('<div class="mt-portraits" id="mt-portraits"></div><div class="mt-chat" id="mt-chat"></div><div class="mt-actions" id="mt-actions"></div></div>');
    document.body.appendChild(m);
    m.querySelector('#mt-chat').addEventListener('click', nextNow);   // round 43: a click (or Space) shows the next line now
    document.addEventListener('keydown', e => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      const mm = document.getElementById('meeting'); if (!mm || mm.classList.contains('hidden') || !S) return;
      if (/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
      e.preventDefault();
      if (S.q.length || S.timer) { nextNow(); return; }
      const btns = [...document.querySelectorAll('#mt-actions .mt-btn')].filter(b => !b.disabled);
      if (btns.length === 1) btns[0].click();          // Space on a lone Continue moves on
    });
    m.querySelector('#mt-skip').addEventListener('click', flush);
    m.querySelectorAll('#mt-speed button').forEach(b => b.addEventListener('click', () => { setSpeed(b.dataset.sp); if (speed === 'instant') flush(); }));
    markSpeed();
    return m;
  }

  /* round 40: as executive chairman you sit at the head of the table (no photo of you exists: a silhouette) */
  const YOU_FACE = __LS('data:image/svg+xml;utf8,') + encodeURIComponent(__LS('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#d9e4ef"/><circle cx="50" cy="38" r="18" fill="#7f93a8"/><path d="M14 100 C16 72 32 62 50 62 C68 62 84 72 86 100 Z" fill="#7f93a8"/></svg>'));
  function portraits() {
    const box = document.getElementById('mt-portraits'); if (!box) return;
    const chairYou = G().board.chair === 'you';
    // round 32: every guest of the year sits at the table from the start; the one on the agenda now is lit
    const gs = (S.guests || []).slice(); if (S.guest && !gs.some(g => g.name === S.guest.name)) gs.push(S.guest);
    // round 35: guests sit apart, behind a divider, with their role under the name
    box.style.gridTemplateColumns = __LS('repeat(') + (order().length + (chairYou ? 1 : 0)) + __LS(', 1fr)') + (gs.length ? __LS(' 34px repeat(') + gs.length + __LS(', 1fr)') : '');
    box.innerHTML = (chairYou ? __LS('<div class="mt-p you') + (S.speaking === 'you' ? __LS(' talking') : '') + __LS('"><img src="') + YOU_FACE + __LS('" alt=""><div class="mt-pn">You</div><div class="mt-mood mt-chairyou">Chairman &amp; CEO</div></div>') : '') + order().map(id => {
      const a = S.shown[id] != null ? S.shown[id] : dir(id).attitude, L = Directors.level(a);
      const v = S.votes[id];
      return __LS('<div class="mt-p') + (S.speaking === id ? __LS(' talking') : '') + __LS('" id="mtp-') + id + '">' +
        __LS('<img src="') + Directors.face(id) + __LS('" alt=""><div class="mt-pn">') + esc(sn(id)) + __LS('</div>') +
        __LS('<div class="mt-mood ') + L[2] + '">' + (window.Mod && Mod.mood ? Mod.mood(L[1]) : L[1]) + __LS('</div>') +
        (v ? __LS('<div class="mt-stamp ') + (v === 'FOR' ? __LS('for') : __LS('against')) + '">' + v + __LS('</div>') : '') + __LS('</div>');
    }).join('') + (gs.length ? __LS('<div class="mt-gdiv"><span>Guests</span></div>') : '') + gs.map(g => { const on = S.guest && S.guest.name === g.name;
      return __LS('<div class="mt-p guest') + (on ? __LS(' on') : __LS(' waiting')) + (on && S.speaking === 'guest' ? __LS(' talking') : '') + __LS('"><img src="') + g.face + __LS('" alt=""><div class="mt-pn">') + esc(g.name) + __LS('</div>') +
        (g.role ? __LS('<div class="mt-grole">') + esc(g.role) + __LS('</div>') : '') + __LS('<div class="mt-mood mt-guest">') + (on ? __LS('Speaking') : __LS('Waiting')) + __LS('</div></div>'); }).join('');
  }

  /* round 42: a readable pace. Each line stays in view in proportion to its length
     (about 22 characters a second, like normal reading), then the next one types.
     Normal / Fast / Instant, remembered in the browser. Click the chat or Skip for the
     rest of this part at once. */
  let speed = (() => { try { return localStorage.getItem(__LS('reitMeetSpeed')) || __LS('fast'); } catch (e) { return __LS('fast'); } })();   // round 43: Fast by default
  const SPEED = { normal: 1, fast: 0.45, instant: 0 };
  function setSpeed(k) { speed = SPEED[k] != null ? k : __LS('normal'); try { localStorage.setItem(__LS('reitMeetSpeed'), speed); } catch (e) {} markSpeed(); }
  function markSpeed() { document.querySelectorAll('#mt-speed button').forEach(b => b.classList.toggle('on', b.dataset.sp === speed)); }
  const plain = it => String(it.text || '') + String(it.html || '').replace(/<[^>]+>/g, ' ');
  const readMs = it => !it ? 0 : Math.min(6000, 350 + plain(it).replace(/\s+/g, ' ').trim().length * 45);
  /* The chat: lines queue up, each appears after a short "typing" pause. */
  function say(who, text, html) { S.q.push({ who, text, html, g: who === 'guest' ? S.guest : null }); }
  function pump(then) {
    S.then = then || S.then;
    if (S.timer) return;
    const next = () => {
      if (!S) return;                                   // the meeting was closed mid-line
      if (!S.q.length) { S.timer = null; S.speaking = null; portraits(); const t = S.then; S.then = null; if (t) t(); return; }
      const it = S.q[0];
      S.speaking = it.who; portraits();
      const chat = document.getElementById('mt-chat');
      const typing = document.createElement(__LS('div')); typing.className = __LS('mt-typing');
      typing.textContent = (it.who === 'you' ? __LS('You are') : it.who === 'note' ? '' : (it.g ? it.g.name : sn(it.who)) + __LS(' is')) + (it.who === 'note' ? '' : __LS(' typing…'));
      if (it.who !== 'note') chat.appendChild(typing);
      chat.scrollTop = chat.scrollHeight;
      const f = SPEED[speed] != null ? SPEED[speed] : 1;
      const wait = S.fast || !f ? 0 : f * ((it.who === 'note' ? 150 : 450) + readMs(S.lastShown) + (it.drama ? 900 : 0));   // read the last line, then the next types (a vote waits a beat longer)
      S.timer = setTimeout(() => { typing.remove(); if (!S) return; const sh = S.q.shift(); show(sh); S.lastShown = sh; next(); }, wait);
    };
    next();
  }
  function show(it) {
    const chat = document.getElementById('mt-chat'), el = document.createElement(__LS('div'));
    if (it.who === 'note') { el.className = __LS('mt-note'); el.innerHTML = it.html || esc(it.text); }
    else if (it.who === 'you') { el.className = __LS('mt-line you'); el.innerHTML = __LS('<div class="mt-bub">') + esc(it.text) + __LS('</div>'); }
    else el.className = __LS('mt-line') + (it.g ? __LS(' guest') : ''),
      el.innerHTML = __LS('<img src="') + (it.g ? it.g.face : Directors.face(it.who)) + __LS('" alt=""><div><div class="mt-who">') + esc(it.g ? it.g.name + ', ' + it.g.role : nm(it.who)) + __LS('</div><div class="mt-bub">') + (it.html || esc(it.text)) + __LS('</div></div>');
    if (it.mood) { S.shown[it.who] = it.mood; }
    if (it.vote) S.votes[it.who] = it.vote;   // round 42: the stamp lands with the words
    chat.appendChild(el); chat.scrollTop = chat.scrollHeight;
    portraits();
  }
  /* round 43: show the next waiting line at once, then carry on at the chosen pace */
  function nextNow() {
    if (!S) return;
    if (!S.q.length) return;
    if (S.timer) { clearTimeout(S.timer); S.timer = null; }
    document.querySelectorAll('#mt-chat .mt-typing').forEach(t => t.remove());
    const sh = S.q.shift(); show(sh); S.lastShown = sh;
    pump();
  }
  function flush() {
    if (!S) return;
    S.fast = true; if (S.timer) { clearTimeout(S.timer); S.timer = null; }
    document.querySelectorAll('#mt-chat .mt-typing').forEach(t => t.remove());
    while (S.q.length) show(S.q.shift());
    S.speaking = null; portraits();
    const t = S.then; S.then = null; S.fast = false; if (t) t();
  }
  function actions(list, prompt) {
    const box = document.getElementById('mt-actions');
    box.innerHTML = (prompt ? __LS('<div class="mt-prompt">') + prompt + __LS('</div>') : '') + __LS('<div class="mt-btns">') + list.map((a, i) =>
      __LS('<button class="mt-btn') + (a.primary ? __LS(' primary') : '') + '"' + (a.disabled ? __LS(' disabled title="') + esc(a.why || '') + '"' : '') + __LS(' data-i="') + i + '">' +
      '<b>' + esc(a.label) + '</b>' + (a.detail ? __LS('<span>') + esc(a.detail) + __LS('</span>') : '') + (a.disabled && a.why ? __LS('<span class="mt-why">\u{1F512} ') + esc(a.why) + __LS('</span>') : '') + __LS('</button>')).join('') + __LS('</div>');
    box.querySelectorAll('.mt-btn').forEach(b => b.onclick = () => { if (b.disabled) return; box.innerHTML = ''; list[+b.dataset.i].go(); });
  }
  /* round 42: Jenkins takes the minutes at the first two meetings and explains, briefly */
  const jOn = () => G().tutorialOff !== true && G()._tutorialEnabled !== false;
  const jnote = t => { if (jOn()) say(__LS('note'), '', __LS('<div class="mt-jen"><img src="assets/faces/jenkins.jpg" alt=""><div><b>Jenkins, taking the minutes:</b> ') + t + __LS('</div></div>')); };
  const mood = id => { Directors.refresh(); S.shown[id] = dir(id).attitude; portraits(); };
  /* round 32: the meeting reads in chunks. After each block of talk, you press Continue. */
  function pause(next, label) { if (!S) return; actions([{ label: label || __LS('Continue'), primary: true, go: () => { S.lastShown = null; next(); } }]); }

  // ---------------------------------------------------------------- open
  function open() {
    const g = G(), b = g.board, year = g.meta.year - 1;
    g._boardMeetingOpen = true; g._pendingBoardMeeting = false;
    const m = dom(); m.classList.remove('hidden');
    document.getElementById('mt-chat').innerHTML = ''; document.getElementById('mt-actions').innerHTML = '';
    // round 39: last = the final meeting. MOD: the final meeting is the start of
    // the last year of REIT_MOD.maxYears (100), not Year 15.
    const MOD_LAST = (window.Mod && Mod.maxYears) ? Mod.maxYears() : 15;
    S = { year, practice: year < 2, last: g.meta.year >= MOD_LAST, q: [], shown: {}, votes: {}, timer: null };
    document.getElementById('mt-title').textContent = __LS('Board meeting · end of Year ') + year + (S.practice ? __LS(' · practice, no vote') : '');
    order().forEach(id => { S.shown[id] = dir(id).attitude; });         // moods before the review

    // once a year: settle last year's demands and promises, earn capital
    if (b._meetingYear !== year) {
      b._meetingYear = year;
      const res = (b.activeMandates || []).length ? Board.evaluateMandates() : [];
      b._lastReview = res.map(r => ({ id: r.mandate.directorId, text: r.mandate.text, achieved: r.achieved, skipped: r.skipped }));
      b._lastPromises = settlePromises();
      b._lastEarned = Board.earnPoliticalCapital();
      /* round 38: Tex sits for 3-year terms. Renewal costs 2 political capital at every
         third meeting, nothing in between. Can't pay: his term ends, no hard feelings. */
      if (Directors.has(__LS('tex'))) {
        b.texMeetings = (b.texMeetings || 0) + 1;
        // round 39: below the reputation line he offers to resign (saving him renews the term); no renewal charge first
        if (b.texMeetings % 3 === 0 && Directors.rep(__LS('tex')) < Directors.REP_LINE) {
          b._texRenewWithSave = true;
          b._lastEarned = (b._lastEarned || []).concat([__LS('Tex\u2019s 3-year term is up, and his reputation is below ') + Directors.REP_LINE + __LS(': no renewal charge. The board will discuss his seat.')]);
        } else if (b.texMeetings % 3 === 0) {
          if ((b.politicalCapital || 0) >= 2) {
            b.politicalCapital -= 2;
            b._lastEarned = (b._lastEarned || []).concat([__LS('Tex\u2019s 3-year term renewed (calls to the big shareholders, favours with the nominating committee): \u22122 political capital')]);
          } else {
            Directors.removeDirector(__LS('tex'), __LS('Tex Brennan\u2019s term ended. Not enough influence to renew it.'));
            b._lastEarned = (b._lastEarned || []).concat([__LS('Tex\u2019s 3-year term ended: renewing it needs 2 political capital. He left on good terms: "Call me if you need me, partner."')]);
          }
        } else b._lastEarned = (b._lastEarned || []).concat([__LS('Tex\u2019s seat: renewal at ') + (b.texMeetings % 3 === 2 ? __LS('next year\u2019s meeting') : __LS('the meeting after next')) + __LS(' (2 political capital).')]);
      }
      Directors.refresh();
    }
    if (window.Story && Story.agenda && b._storyYear !== year) { b._storyYear = year; S.items = Story.agenda(year) || []; }   // round 32: guests known from the start
    S.guests = []; (S.items || []).forEach(it => { if (it.guest && !S.guests.some(g => g.name === it.guest.name)) S.guests.push(it.guest); });
    portraits();
    beatOpen();
  }

  // ---------------------------------------------------------------- 1. open
  function beatOpen() {
    const y = Directors.ytd(), rows = Directors.scorecard();
    if (G().board.chair === 'you') say(__LS('you'), pick([__LS('Good morning, everyone. I\u2019ll chair today. Year ') + S.year + __LS(' in numbers, then your questions.'), __LS('Thank you all for coming. Let\u2019s begin: Year ') + S.year + __LS(' in numbers.')]));   // round 40: you chair it
    else say(CH(), pick([__LS('Let’s begin. Year ') + S.year + __LS(' in numbers.'), __LS('Good morning. The numbers first, then the questions.')]));
    // round 32: the room knows when the economy turns
    const ph = window.Arc && Arc.phase ? Arc.phase() : null;
    if (ph === 'crisis' || ph === 'aftershock') say(CH(), CH() === 'williams' ? __LS('Son, we are in a crisis. Nobody expects records this year. I expect us to be standing next year: cash, covenants, no surprises.') : __LS('We are in a crisis. Keep us afloat this year: cash, covenants, no surprises.'));
    else if (ph === 'warning' && dir(__LS('okafor'))) say(__LS('okafor'), __LS('Before the numbers: the banks are getting nervous. Whatever we decide today, decide it as if money will cost more next year.'));
    else if (ph === 'recovery') say(CH(), __LS('The worst is behind us. Prices are low. This is when good companies buy.'));
    say(__LS('note'), '', __LS('<table class="mt-sc">') + rows.map(r => __LS('<tr><td>') + esc(r.k) + __LS('</td><td class="v">') + esc(r.v) + __LS('</td><td class="w">') + esc(r.want) +
      __LS('</td><td>') + (r.ok == null ? '—' : r.ok ? __LS('<span class="ok">✓</span>') : __LS('<span class="no">✗</span>')) + __LS('</td><td class="who">') + esc(sn(r.id)) + __LS('</td></tr>')).join('') + __LS('</table>'));
    if (y) say(__LS('petrova'), y.you >= y.sector - 0.005
      ? pick([__LS('We returned ') + pct(y.you) + __LS(' against ') + (y.bench === 'rivals' ? __LS('the rivals’ average of ') : __LS('the sector’s ')) + pct(y.sector) + __LS('. Shareholders can live with that.'), pct(y.you) + __LS(', ahead of ') + (y.bench === 'rivals' ? __LS('the rivals at ') : __LS('the sector at ')) + pct(y.sector) + __LS('. Good.')])
      : pick([__LS('We returned ') + pct(y.you) + '. ' + (y.bench === 'rivals' ? __LS('The rivals averaged ') : __LS('The sector did ')) + pct(y.sector) + __LS('. Investors noticed the gap.'), pct(y.you) + __LS(' against ') + pct(y.sector) + (y.bench === 'rivals' ? __LS(' for our rivals') : __LS(' for the sector')) + __LS('. That is the number I hear about.')]));
    const sp = priceSpark(); if (sp) say(__LS('note'), '', sp);
    (G().board._lastEarned || []).forEach(e => say(__LS('note'), e));
    if (S.practice) jnote(__LS('That table is the scorecard. Each line is what one director judges you on: \u2713 you deliver, \u2717 you don\u2019t. Their mood follows it.'));
    pump(() => pause(beatPersonal));
  }
  const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%';
  /* round 24: the share price since you started, and against what the buildings are worth (NAV) */
  function priceSpark() {
    const h = (G().history || []).filter(e => e.sharePrice);
    if (h.length < 2) return '';
    const P = h.map(e => e.sharePrice), N = h.map(e => (e.sharePrice && e.marketCap) ? e.totalEquity / (e.marketCap / e.sharePrice) : null);
    const all = P.concat(N.filter(v => v != null && v > 0)), hi = Math.max.apply(null, all) * 1.08, lo = Math.max(0, Math.min.apply(null, all) * 0.9);
    const W = 520, Hh = 110, x = i => 8 + i * (W - 16) / (h.length - 1), y = v => Hh - 14 - (v - lo) / Math.max(0.01, hi - lo) * (Hh - 28);
    const path = arr => arr.map((v, i) => v == null ? '' : (i && arr[i - 1] != null ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
    const yr = Math.max(0, h.length - 4), p0 = P[0], p1 = P[P.length - 1], py = P[yr];
    const ch = (a, b) => (b >= a ? '+' : '−') + Math.abs((b / a - 1) * 100).toFixed(0) + '%';
    return __LS('<div class="mt-spark"><div class="mt-spark-h"><b>Share price</b> $') + p1.toFixed(2) + __LS(' · this year ') + ch(py, p1) + __LS(' · since you started ') + ch(p0, p1) +
      (N[N.length - 1] ? ' · ' + Math.round(p1 / N[N.length - 1] * 100) + __LS('% of NAV') : '') + __LS('</div>') +
      __LS('<svg viewBox="0 0 ') + W + ' ' + Hh + __LS('" width="100%" height="') + Hh + '">' +
      __LS('<rect x="') + x(yr).toFixed(1) + __LS('" y="0" width="') + (x(h.length - 1) - x(yr) + 6).toFixed(1) + __LS('" height="') + Hh + __LS('" fill="#eef4fb"/>') +
      __LS('<path d="') + path(N) + __LS('" fill="none" stroke="#14a38b" stroke-width="1.6" stroke-dasharray="5 4"/>') +
      __LS('<path d="') + path(P) + __LS('" fill="none" stroke="#2f6fb0" stroke-width="2.2"/>') +
      __LS('<circle cx="') + x(h.length - 1).toFixed(1) + __LS('" cy="') + y(p1).toFixed(1) + __LS('" r="3.5" fill="#2f6fb0"/>') +
      __LS('<text x="8" y="') + (Hh - 2) + __LS('" font-size="10" fill="#7a8796">Year 1</text><text x="') + (W - 8) + '" y="' + (Hh - 2) + __LS('" font-size="10" fill="#7a8796" text-anchor="end">now</text>') +
      __LS('</svg><div class="sml-note"><span style="color:#2f6fb0">━</span> share price &nbsp; <span style="color:#14a38b">╍</span> NAV per share (what the buildings are worth) &nbsp; shaded: this year</div></div>');
  }

  // ---------------------------------------------------------------- 1b. personal moments, hints
  function beatPersonal() {
    const b = G().board;
    if (b._personalYear !== S.year) {                 // once a year, even if the meeting reopens
      b._personalYear = S.year;
      b._personal = Directors.personal ? Directors.personal() : [];
      b._hint = Directors.hint ? Directors.hint() : null;
    }
    (b._personal || []).forEach(p => {
      say(p.id, p.text);
      if (p.kind === 'bought') say(__LS('note'), '', sn(p.id) + __LS(' bought <b>10,000 more shares</b>. If the stake falls 10% or more below what ') + sn(p.id) + __LS(' paid, it costs you mood, up to −2.5. Up 15%: a bonus.'));
      if (p.kind === 'sold') say(__LS('note'), __LS('A director selling shares is noticed. Share price −1.5%.'));
    });
    if (b._hint) say(b._hint.id, b._hint.text);
    pump(beatReview);
  }

  // ---------------------------------------------------------------- 2. review
  function beatReview() {
    const rev = G().board._lastReview || [], pro = G().board._lastPromises || [];
    if (!rev.length && !pro.length) { beatDeparture(); return; }
    // round 42: one small table for last year's demands; only a director whose demand you missed speaks
    const shownRev = rev.filter(r => !r.skipped && dir(r.id));
    if (shownRev.length) say(__LS('note'), '', __LS('<b>Last year\u2019s demands</b><table class="mt-sc">') + shownRev.map(r => __LS('<tr><td>') + esc(r.text) + __LS('</td><td class="who">') + esc(sn(r.id)) + __LS('</td><td>') + (r.achieved ? __LS('<span class="ok">\u2713</span>') : __LS('<span class="no">\u2717</span>')) + __LS('</td></tr>')).join('') + __LS('</table>'));
    shownRev.filter(r => !r.achieved).forEach(r => {
      say(r.id, pick([__LS('You missed it. I remember these things.'), __LS('Not done. I asked once; I won\u2019t ask nicely again.')]));
      S.q[S.q.length - 1].mood = dir(r.id).attitude;
    });
    pro.forEach(p => {
      if (!dir(p.id)) return;
      say(p.id, p.kept ? __LS('Last year you promised to fix it. You did. I’ll trust your word next time.') : __LS('You gave me your word last year. You didn’t keep it.'));
      S.q[S.q.length - 1].mood = dir(p.id).attitude;
    });
    pump(() => pause(beatDeparture));
  }

  // ---------------------------------------------------------------- 2b. a director pushed out (round 8)
  /* Reputation below Directors.REP_LINE: the board wants them gone. Save them
     once for 2 political capital, or let them go and choose who comes in.
     The chairman and the activist have their own stories; not here. */
  const CANDIDATES = [__LS('mansour'), __LS('grace')];
  const PROFILE = {
    mansour: () => __LS('Born in Cairo; twenty years running operations for a Gulf retail group, then a US supermarket chain. Judges occupancy a little harder than Hassan did: wants 87% (Hassan: 86%), and no building below 75%. Red line: any building below 75%. Starts Content.'),
    grace:  () => __LS('Sustainability champion. Judges your ESG score (wants 60, you are at ') + Story.esgScore() + __LS('). Proposes a new initiative every year, and they cost money. At ESG 60, ESG funds buy your shares: share price +5%. Happy for you to borrow.'),
  };
  function beatDeparture() {
    const b = G().board;
    // round 39: after a Harlow bust Hassan offers to resign whatever his reputation, unless Gary's Family Groceries kept Bob's stores open
    const HH = window.Story && Story.H ? Story.H() : {};
    const forced = !S.practice && b._departYear !== S.year && !b._hassanForcedDone && dir(__LS('hassan')) && CH() !== 'hassan' && HH.bust && HH.hassanDiscredited && HH.rescue !== 'family';
    const out = S.practice || b._departYear === S.year ? null
      : forced ? __LS('hassan')
      : order().filter(id => id !== 'williams' && id !== CH() && id !== 'activist' && Directors.rep(id) < Directors.REP_LINE)[0];
    if (!out) { beatStory(); return; }
    if (forced) b._hassanForcedDone = true;
    b._departYear = S.year; b.saved = b.saved || {};
    const c = Directors.card(out), pc = b.politicalCapital || 0, why = (c.repWhy || []).slice(0, 3).join('; ');
    const harlow = out === 'hassan' && window.Story && Story.H && Story.H().hassanDiscredited;
    say(CH(), (harlow ? __LS('Hassan backed Harlow from the first day, and the shareholders have not forgotten it. ') : '') +
      sn(out) + __LS(' has offered ') + (out === 'mansour' ? __LS('her') : __LS('his')) + __LS(' resignation. The board is minded to accept it.'));
    say(__LS('note'), '', forced ? __LS('<b>Hassan brought Bob Harlow to this board.</b> Harlow went bust; the shareholders want a name. Reputation ') + c.rep + ' / 100.'
                           : '<b>' + esc(sn(out)) + __LS('\u2019s reputation: ') + c.rep + __LS(' / 100</b> (below ') + Directors.REP_LINE + ')' + (why ? __LS('<div class="mt-sub">') + esc(why) + __LS('</div>') : ''));
    pump(() => actions([
      { label: __LS('Save ') + sn(out) + __LS(' (2 political capital)'), primary: true,
        detail: (out === 'tex' && b._texRenewWithSave ? __LS('This also renews his 3-year term. ') : '') + __LS('Reputation back to ') + Math.max(35, c.rep) + '. ' + sn(out) + __LS(' becomes your ally (relationship +2): a near-certain vote for you. Petrova \u22121, Okafor \u22121: "you protect your friends". Once only.'),
        disabled: pc < 2 || b.saved[out], why: b.saved[out] ? __LS('You already saved ') + sn(out) + __LS(' once') : __LS('Needs 2 political capital'), go: () => {
          b.politicalCapital = pc - 2; b.saved[out] = true;
          if (Directors.rep(out) < 35) Directors.repChange(out, 35 - Directors.rep(out), __LS('you saved the seat'));
          if (out === 'tex') b._texRenewWithSave = false;
          Directors.bond(out, 2, __LS('you saved the seat'));
          [__LS('petrova'), __LS('okafor')].forEach(id => { if (id !== out && dir(id)) Directors.remember(id, -1, __LS('you protected ') + sn(out)); });
          say(__LS('you'), __LS('I want ') + sn(out) + __LS(' on this board. I\u2019ll stand behind that.'));
          say(out, __LS('Thank you. I won\u2019t forget it.')); mood(out); pump(beatStory); } },
      { label: __LS('Let ') + sn(out) + __LS(' go'),
        detail: __LS('Leaves the board today. The search firm has candidates') + (pc >= 3 ? __LS(', or you can nominate your own.') : '.'),
        go: () => {
          const bd = Directors.bondOf(out);
          say(out, bd && bd.pts > 0 ? __LS('You stood by me when it counted. Good luck with the rest of them.')
                 : bd && bd.pts < 0 ? __LS('You never backed me when it mattered. I hope it was worth it.')
                 : __LS('It was an honour. Mostly.'));
          Directors.removeDirector(out, sn(out) + __LS(' left the board') + (harlow ? __LS(' after Harlow') : '') + __LS(' (reputation ') + c.rep + ').');
          delete S.shown[out]; portraits();
          pump(() => replacement(out));
        } },
    ], esc(sn(out)) + __LS('\u2019s seat · political capital: ') + pc));
  }
  function replacement(left) {
    const b = G().board, pc = b.politicalCapital || 0;
    const pool = CANDIDATES.filter(id => !dir(id) && !(b.formerly || {})[id]);
    say(CH(), pool.length ? __LS('The search firm has a shortlist.') : __LS('The seat stays empty for now.'));
    if (!pool.length && (pc < 3 || (b.formerly || {}).tex)) { pump(beatStory); return; }   // round 38: Tex does not come back
    const join = (id, att, line) => {
      Directors.addDirector(id, att, ({ mansour: __LS('Salma Mansour'), grace: __LS('Julian Grace'), tex: __LS('Tex Brennan (your nominee)') })[id] + __LS(' joined the board, in ') + sn(left) + __LS('\u2019s seat.'));
      if (window.Story && Story.onDirectorJoin) Story.onDirectorJoin(id);
      Directors.refresh(); S.shown[id] = dir(id).attitude; portraits();
      say(id, line); pump(beatStory);
    };
    pump(() => actions(pool.map(id => ({ label: __LS('Appoint ') + ({ mansour: __LS('Salma Mansour'), grace: __LS('Julian Grace') })[id], detail: PROFILE[id](), go: () => join(id, 5,
        id === 'mansour' ? __LS('Thank you. I\u2019ve read the rent roll. We have work to do.') : __LS('Thank you! I\u2019ve brought a few ideas. Twelve, actually.')) })).concat([
      { label: __LS('Nominate your friend Tex Brennan (3 political capital)'),
        detail: __LS('Your friend from Texas real estate. Votes with you unless 4 others are already against. He sits for 3-year terms: renewing costs 2 political capital every third meeting; if you can\u2019t pay, he leaves on good terms. In a good year he moves a special pay award for you, in cash or shares, and the board votes on it. Board fees +$0.3M a year. Petrova \u22121 for good (board independence). Reputation starts at 40: one bad press story could push him out.'),
        hide: (b.formerly || {}).tex,
        disabled: pc < 3, why: __LS('Needs 3 political capital'), go: () => { b.politicalCapital = pc - 3; b.texMeetings = 0; join(__LS('tex'), 6, __LS('Howdy, y\u2019all. Call me Tex. Everybody does.')); } },
    ]).filter(o => !o.hide), __LS('Who takes the seat?')));
  }

  // ---------------------------------------------------------------- 2c. the stories' agenda (round 11)
  /* Stories bring their big beats to the meeting (story.js agenda()): a
     director proposes, another objects, a guest may speak, you decide here. */
  function beatStory() {
    if (!window.Story || !Story.agenda) { beatAgenda(); return; }
    const b = G().board;
    if (b._storyYear !== S.year) { b._storyYear = S.year; S.items = Story.agenda(S.year) || []; } else S.items = S.items || [];
    if (S.items.length) say(CH(), pick([__LS('Now, business. ') + (S.guests.length ? __LS('We have guests today.') : ''), __LS('To the agenda.') + (S.guests.length ? __LS(' Our guests have waited long enough.') : '')]).trim());
    pump(() => runItems(S.items, 0, beatAgenda));
  }
  /* Play agenda items one by one (stories, the pay committee):
     { lines, guest, note, card | choices | effect } */
  function runItems(list, i, done) {
    if (!list || i >= list.length) { S.guest = null; portraits(); done(); return; }
    const it = list[i];
    // round 45: the agenda is written when the meeting opens; skip what no longer applies (Tex left earlier in this meeting)
    if (it.when && !it.when()) { runItems(list, i + 1, done); return; }
    S.guest = it.guest || null; portraits();
    ((typeof it.lines === 'function' ? it.lines() : it.lines) || []).forEach(l => { if (l[0] === 'note' || l[0] === 'guest' || dir(l[0])) say(l[0], l[1]); });
    if (it.note) say(__LS('note'), it.note);
    // round 32: a breath between items. Round 38: not before an announcement (no talk, no choice), it just follows.
    const nx = list[i + 1], quiet = nx && nx.effect && !(typeof nx.lines === 'function' || (nx.lines || []).length) && !nx.guest;
    const next = () => { S.guest = null; portraits(); pump(() => (nx && !quiet ? pause(() => runItems(list, i + 1, done)) : runItems(list, i + 1, done))); };
    if (it.effect) { pump(() => { const msg = it.effect(); if (msg) say(__LS('note'), msg); Directors.refresh(); next(); }); return; }
    if (it.choices) {
      pump(() => actions(it.choices.map(ch => ({ label: ch.label, detail: ch.detail, primary: ch.primary, disabled: ch.disabled, why: ch.why,
        go: () => { say(__LS('you'), ch.label); const msg = ch.go(); if (msg) say(__LS('note'), msg); Directors.refresh(); order().forEach(id => { S.shown[id] = dir(id).attitude; }); next(); } })),
        esc((it.title || '').toString()) || ''));
      return;
    }
    if (!it.card) { next(); return; }
    const c = window.World && World.DECISIONS.find(x => x.id === it.card);
    let card = null; try { card = c ? c.build() : null; } catch (e) { card = null; }
    if (!card) { next(); return; }
    card.id = it.card; card.isWorld = true; card.headline = card.title;
    pump(() => {
      // the guest already said it in the room: drop the card's opening quote, keep the numbers
      say(__LS('note'), '', '<b>' + esc(card.title) + __LS('</b><div>') + String(card.body || '').replace(/^\s*"[^<]*"/, '') + __LS('</div>'));
      pump(() => {
        const opts = card.choices.map((ch, k) => {
          const ok = !ch.check || ch.check(), cap = ch.costType === 'capital' && (G().board.politicalCapital || 0) < (ch.cost || 1);
          return { label: ch.label, detail: ch.detail, primary: k === 0, disabled: !ok || cap, why: !ok ? (ch.checkMsg || __LS('Not available')) : __LS('Not enough political capital'),
                   go: () => { say(__LS('you'), ch.label); const r = World.applyChoice(card, k); say(__LS('note'), r.message || ''); Directors.refresh(); order().forEach(id => { S.shown[id] = dir(id).attitude; }); next(); } };
        });
        if (it.later) opts.push({ label: __LS('Decide later (it goes to your inbox)'), detail: __LS('Time to find the money. It waits in your inbox, where you can put it on hold.'),
          go: () => { say(__LS('you'), __LS('Let me come back to the board on this.')); if (window.Story) Story.S().due = it.card; next(); } });
        actions(opts, esc(card.title));
      });
    });
  }
  /* The pay committee, after the vote (pay.js). */
  function payCommittee(done) {
    if (!window.Pay || !Pay.meeting) { done(); return; }
    const items = Pay.meeting(S.year);
    if (!items.length) { done(); return; }
    say(CH(), __LS('One more item, and then you may go. Your pay.'));
    pump(() => runItems(items, 0, done));
  }

  // ---------------------------------------------------------------- 3. agenda
  function beatAgenda() {
    if (S.last && G().board.chair === 'you') { pump(beatDemands); return; }   // round 39: your last meeting as chairman: no complaints
    const unhappy = order().map(id => dir(id)).filter(d => d.attitude < 4.75).sort((a, b) => a.attitude - b.attitude)[0];
    if (!unhappy) { say(CH(), __LS('No complaints worth the board’s time. On to next year.')); pump(beatDemands); return; }
    const id = unhappy.id, c = Directors.card(id), b = G().board;
    // round 24: a director's own shares are personal: said in his own voice, not as a line item
    const stk = /^own [\d,]+ shares, down/.test(c.cause) && c.stake ? c.stake : null;
    if (stk) {
      const down = Math.round((1 - G().company.sharePrice / stk.avg) * 100);
      say(id, id === 'williams'
        ? __LS('I own ') + stk.n.toLocaleString() + __LS(' shares of this company, son. They are down ') + down + __LS('% since I bought them. I expect them to go up from here, and I expect a hefty dividend. That is what the shareholders elected us for.')
        : __LS('I own ') + stk.n.toLocaleString() + __LS(' shares of this company. They are down ') + down + __LS('% since I bought them. I would like to see them go up, and so would every other shareholder.'));
    } else if (c.causeKind === 'memory')   // round 43: something you did, not a number: no "explain the tower"
      say(id, pick([__LS('I haven\u2019t forgotten ') + c.cause.replace(/\.$/, '') + __LS('. I want your word it won\u2019t happen again.'), __LS('Before we move on: ') + c.cause.replace(/\.$/, '') + __LS('. That cannot happen again.')]));
    else
    say(id, pick([__LS('Before we move on. ') + cap(c.cause) + __LS('. I want to hear what you will do about it.'), cap(c.cause) + __LS('. Explain that to me.')]));
    const mem = c.causeKind === 'memory';
    pump(() => {
      const pc = b.politicalCapital || 0, dodged = (b.deflected || {})[id];
      const promiseD = Board.demandFor(id), other = OPPOSE[id] && dir(OPPOSE[id]) ? OPPOSE[id] : null;
      actions([
        { label: mem ? __LS('Promise: no more surprises like that') : __LS('Promise to fix it'), detail: __LS('+1 mood now, and ') + (mem ? sn(id) + __LS('\u2019s priority') : __LS('the fix')) + __LS(' becomes ') + sn(id) + __LS('\u2019s demand for next year') + (promiseD ? ' ("' + promiseD.text.replace(/\.$/, '') + '")' : '') + __LS('. Kept: +3.5 mood. Broken: −4.'), primary: true, go: () => {
            say(__LS('you'), mem ? __LS('You have my word: nothing like that again without this board behind it.') : __LS('You have my word: this will be fixed by next year’s meeting.'));
            S.first = id; S.promised = true;
            Directors.remember(id, 1, __LS('you promised to fix: ') + c.cause);
            say(id, pick([__LS('I will hold you to that.'), __LS('Noted. Don’t make me remind you.')])); mood(id); S.q[S.q.length - 1].mood = dir(id).attitude; pump(beatDemands); } },
        // round 11: "Argue with the facts" changed nothing you could not already see. A trade costs something real.
        ...(id === 'petrova' && /new shares/.test(c.cause) ? [] : [{ label: other ? __LS('Offer a trade: side with ') + sn(id) + __LS(' against ') + sn(other) : __LS('Offer a trade'), detail: other
            ? sn(id) + __LS(' +1.5 now, and ') + sn(id) + __LS('\u2019s priority comes first in next year\u2019s demands. ') + sn(other) + __LS(' \u22121: you sold them out.')
            : __LS('No one on the board to trade against.'), disabled: !other, why: __LS('No opposing director on the board'), go: () => {
            say(__LS('you'), sn(id) + __LS(', you have a point. Next year your priority comes first') + (other ? __LS(', even if ') + sn(other) + __LS(' won\u2019t like it.') : '.'));
            S.first = id; S.promised = false;
            Directors.remember(id, 1.5, __LS('you sided with him on his priority'));
            Directors.remember(other, -1, __LS('you sold him out to ') + sn(id));
            say(id, pick([__LS('That is all I wanted to hear.'), __LS('Good. That is a deal.')])); say(other, pick([__LS('Noted.'), __LS('I see how it is.')]));
            mood(id); mood(other); S.q[S.q.length - 1].mood = dir(other).attitude; pump(beatDemands); } }]),   // round 39: Petrova's "explain" takes the trade's place: never more than 4 options
        // round 35: shares that bought buildings are an answer Petrova accepts
        ...(id === 'petrova' && /new shares/.test(c.cause) ? [{ label: __LS('Explain: the money bought buildings'), detail: Directors.issueInvested() ? __LS('True: what we bought this year is worth what the shares raised. +1.5 mood, and the new shares stop counting against you.') : __LS('Not true yet: the money is still mostly cash.'),
          disabled: !Directors.issueInvested(), why: __LS('The money from the shares has not been spent on buildings yet'), go: () => {
            say(__LS('you'), __LS('Every dollar from those shares went into buildings that pay rent. Look at the portfolio.'));
            Directors.explainIssue(); say(id, __LS('Fair. As long as they keep paying. Next time, sell shares when they are dear.')); mood(id); S.q[S.q.length - 1].mood = dir(id).attitude; pump(beatDemands); } }] : []),
        { label: __LS('Spend 1 political capital'), detail: __LS('Private lunch: +1.5 mood. You have ') + pc + __LS(' capital.'), disabled: pc < 1, why: __LS('No political capital left'), go: () => {
            b.politicalCapital = pc - 1; say(__LS('you'), __LS('Let’s talk properly. Lunch tomorrow, just us.'));
            Directors.remember(id, 1.5, __LS('you made time for his concerns'));
            say(id, __LS('Fine. I appreciate being taken seriously.')); mood(id); S.q[S.q.length - 1].mood = dir(id).attitude; pump(beatDemands); } },
        { label: __LS('Deflect'), detail: dodged ? __LS('Second time: −1 mood.') : __LS('No change this time. A second dodge costs −1 mood.'), go: () => {
            b.deflected = Object.assign({}, b.deflected, { [id]: true });
            say(__LS('you'), __LS('It’s on my list. Let’s look at next year first.'));
            if (dodged) Directors.remember(id, -1, __LS('you dodged him again'));
            say(id, dodged ? __LS('You said that last time.') : __LS('Hm. Fine.')); mood(id); S.q[S.q.length - 1].mood = dir(id).attitude; pump(beatDemands); } },
      ], esc(sn(id)) + __LS(' wants an answer.'));
    });
  }

  /* Who pulls against whom (round 11 trades). */
  const OPPOSE = { chen: __LS('okafor'), okafor: __LS('chen'), williams: __LS('okafor'), petrova: __LS('chen'), hassan: __LS('okafor'), mansour: __LS('okafor'), grace: __LS('okafor'), activist: __LS('williams') };

  // ---------------------------------------------------------------- 4. demands
  /* Demands must pull against each other: at least one asks you to grow or
     pay out (spend), at least one asks you to hold back (save). */
  const SPEND = [__LS('div_raise'), __LS('div_raise2'), __LS('acquisitions'), __LS('ffo_growth'), __LS('portfolio_sz'), __LS('price_growth')];
  const SAVE = [__LS('leverage'), __LS('int_coverage'), __LS('no_overdraft'), __LS('no_debt_grow'), __LS('no_equity'), __LS('share_price')];
  function beatDemands() {
    const b = G().board;
    if (S.last) { beatFinal(); return; }                                 // round 39: the last meeting sets no demands
    const one = b.chair === 'you';
    if (b._demandsYear !== S.year) {
      Board.generateDemands({ first: S.first, promise: S.promised, max: one ? 1 : 2 });     // round 11: two, tied to what is wrong
      b._demandsYear = S.year; b._demandsDone = 0;
    }
    const n = (b.activeMandates || []).length;
    if (S.practice) jnote(__LS('Now the demands for next year. <b>Accept</b> is safe. <b>Push back</b> costs 1 political capital and may ease the target. <b>Refuse</b> costs their goodwill. Every demand you meet earns political capital.'));
    say(CH(), one ? (n ? __LS('You set the agenda now, so one demand from the board this year. We will hold you to it.') : __LS('No demands from the board this year.'))
                  : __LS('Now, next year. Two demands, and we will hold you to both.'));
    pump(() => nextDemand());
  }
  /* -- round 39: the last meeting (the start of the final year, Year 100 in the MOD) --
     There is no meeting after it, so no demands: each director says one last thing.
     As executive chairman you are not voted on; the board pays tribute instead. */
  const FINAL = {
    okafor:   __LS('One more year. Don\u2019t borrow anything you can\u2019t repay by Christmas.'),
    petrova:  __LS('Finish clean. The shareholders remember the last chapter.'),
    chen:     __LS('If you see a bargain, take it. Your successor will thank you.'),
    williams: __LS('One last year, son. Keep the dividend where it is and I will sleep fine.'),
    hassan:   __LS('Keep the buildings full. That is the whole job, in the end.'),
    mansour:  __LS('I will be checking the rent roll every week until the end. Habit.'),
    grace:    __LS('One last initiative? No? Fine. Next CEO, then.'),
    activist: __LS('One year left. Make it the year the share price finally catches up.'),
    tex:      __LS('Last lap, partner. Don\u2019t trip on the way to the finish.'),
    voss:     __LS('Mr Kessler sends his regards. He always does.'),
  };
  const TRIBUTE = {
    okafor:   __LS('I disagreed with half of what you did. The balance sheet disagrees with me.'),
    petrova:  __LS('The governance people will write about this board for years. Not kindly. Congratulations.'),
    chen:     (window.Mod ? Mod.yearsUpper() : __LS('Fifteen years')) + __UN('. I have worked for worse. Mostly for worse.', '。我替更糟的老板干过，多半更糟。'),
    williams: __LS('I always said you had it in you, son.'),
    hassan:   __LS('You kept the lights on and the tenants in. Thank you.'),
    mansour:  __LS('Every building let, near enough. I would sign that rent roll.'),
    grace:    __LS('I have prepared a short speech. Twelve pages. I will email it.'),
    activist: __LS('My fund made money. I never thought I would say this in this room: well done.'),
    tex:      __LS('Told y\u2019all.'),
    voss:     __LS('Mr Kessler asked me to say nothing. So: nothing.'),
  };
  function beatFinal() {
    const b = G().board;
    b.activeMandates = []; b._demandsYear = S.year; b._demandsDone = 0;
    const chair = b.chair === 'you';
    const MOD_Y = (window.Mod && Mod.maxYears) ? Mod.maxYears() : 15;
    say(__LS('note'), '', __UN('<b>The last meeting.</b> The game ends after Year ' + MOD_Y + ', so the board sets no demands this year.',
                              '<b>最后一次会议。</b>比赛在第 ' + MOD_Y + ' 年结束，今年董事会不设任何要求。') + (chair ? __LS(' You chair it: no vote.') : ''));
    order().forEach(id => { const t = chair ? TRIBUTE[id] : FINAL[id]; if (t) say(id, t); });
    if (chair) {
      say(__LS('you'), __LS('Thank you. Let\u2019s make the last year count. Meeting closed.'));
      pump(() => payCommittee(() => actions(leave(__LS('Back to work')))));
      return;
    }
    say(CH(), __LS('Now, the vote. Each of us in turn.'));
    pump(() => vote(0, 0));
  }
  function nextDemand() {
    const b = G().board, list = b.activeMandates || [], i = b._demandsDone || 0;
    if (i >= list.length) { wrapDemands(); return; }
    const m = list[i], id = m.directorId, d = Board.DIRECTORS.find(x => x.id === id);
    const N = Board.mandateNumbers(m);
    say(id, m.text + ' ' + pick([__LS('By next year’s meeting.'), __LS('I’ll be checking.'), __LS('That is my condition.')]));
    say(__LS('note'), '', N.binary ? __LS('<b>Pass or fail.</b> ') + esc(N.nowLabel) + ': ' + esc(N.now)
                             : __LS('<b>Target ') + N.sign + ' ' + esc(N.target) + '</b> · ' + esc(N.nowLabel) + ': ' + esc(N.now) + (N.how ? __LS('<div class="mt-sub">How: ') + esc(N.how) + __LS('.</div>') : ''));
    pump(() => {
      const pc = b.politicalCapital || 0, binary = N.binary;
      // round 34: asked to buy while debt is high or in a crisis, Okafor takes your side
      const buyAsk = /acquisitions|accretive/.test(m.metric), d2a = G().ratios.debtToAssets || 0, crisisNow = Directors.crisis && Directors.crisis();
      const backed = buyAsk && (d2a >= 0.50 || crisisNow) && Directors.has(__LS('okafor')) && id !== 'okafor';
      const odds = Math.round(Math.min(0.9, (d.negotiateSuccessRate || 0.5) * (0.6 + dir(id).attitude / 10) + (backed ? 0.2 : 0)) * 100);
      const ally = { williams: __LS('petrova'), petrova: __LS('williams') }[id];
      const done = r => { m.response = r; b._demandsDone = i + 1; Directors.refresh(); S.q.length && (S.q[S.q.length - 1].mood = dir(id).attitude); pump(nextDemand); };
      actions([
        { label: __LS('Accept'), detail: (binary ? '' : __LS('Target ') + N.sign + ' ' + N.target + '. ') + (m.promise ? __LS('Your promise. Met: +3.5 mood, +1 capital. Missed: −4 mood.') : __LS('Met: +2.5 mood, +1 capital. Missed: −3 mood.')), primary: true, go: () => { done(__LS('accept')); } },   // round 42: the choice says it; no "Agreed" / "Good"
        { label: __LS('Push back (1 capital)'), detail: binary
              ? (isBinaryReal(m) ? __LS('Ask them to drop it. ') : __LS('Ask for no target this year. ')) + odds + __LS('% chance') + (backed ? __LS(' (Okafor backs you: ') + (crisisNow ? __LS('we are in a crisis') : __LS('debt is ') + Math.round(d2a * 100) + '%') + ')' : '') + __LS('. If they say no: −0.5 mood and it stays.')
              : __LS('Ask for ') + N.sign + ' ' + N.eased + __LS(' instead of ') + N.target + '. ' + odds + __LS('% chance. Eased and met: +1 mood, +1 capital; missed: −1.5. If they say no: −0.5 mood, target stays.'),
          disabled: pc < 1, why: __LS('No political capital left'), go: () => {
            b.politicalCapital = pc - 1; say(__LS('you'), binary ? (buyAsk ? __LS('Not this year. We cannot afford to buy right now.') : __LS('I can’t promise that this year. Drop it.')) : __LS('That target is too tight. ') + N.sign + ' ' + N.eased + __LS(' is realistic.'));
            if (backed) say(__LS('okafor'), __LS('I agree with the CEO. Not with debt where it is.'));
            if (Math.random() * 100 < odds) {
              if (binary) { say(id, buyAsk ? __LS('Fine. Not this year. Next year I expect us to be buying.') : __LS('Fine. Off the list.')); done(__LS('reject')); return; }
              say(id, __LS('All right. ') + N.sign + ' ' + N.eased + __LS(' instead of ') + N.target + __LS('. But I want it met.'));
              m.text = m.text.replace(/\.$/, '') + __LS(' (eased to ') + N.sign + ' ' + N.eased + ')'; done(__LS('negotiate'));
            } else { Directors.remember(id, -0.5, __LS('you tried to bargain down his demand')); say(id, __LS('No. ') + (binary ? __LS('It stands.') : N.sign + ' ' + N.target + __LS(' stands.'))); done(__LS('accept')); } } },
        { label: __LS('Refuse'), detail: __LS('No target. −1.5 mood now') + (ally ? __LS(', and −0.5 for ') + sn(ally) + '.' : '.'), go: () => {
            say(__LS('you'), __LS('No. I won’t commit to that.'));
            Directors.remember(id, -1.5, __LS('you refused his demand: ') + m.text);
            if (ally) Directors.remember(ally, -0.5, __LS('you refused ') + sn(id) + __LS('’s demand'));
            say(id, pick([__LS('Noted. Very clearly noted.'), __LS('Then we’ll see how the year goes.')])); done(__LS('reject')); } },
      ], __LS('Demand ') + (i + 1) + __LS(' of ') + list.length + __LS(' · political capital: ') + pc + __LS(' · mood runs 0 to 10, below 3.0 they vote against'));
    });
  }
  const isBinaryReal = m => m.target === 1 && !/ThisYear$|Pct$/.test(m.metric);
  function wrapDemands() {
    const list = G().board.activeMandates || [];
    say(__LS('note'), '', __LS('<b>Your demands for next year</b>') + list.map(m => __LS('<div>• ') + esc(sn(m.directorId)) + ': ' + esc(m.text) +
      (m.response === 'reject' ? __LS(' <i>(refused)</i>') : '') + __LS('</div>')).join('') + __LS('<div class="mt-sub">They are on the Board tab, with progress, all year.</div>'));
    if (S.practice) {
      say(CH(), __LS('That’s Year 1. From next year this board votes on you. Use the year well.'));
      jnote(__LS('Next year they vote. A director votes against you when he is unhappy and his own line is \u2717, or when he is Furious. Lose the vote once: probation. Twice: you\u2019re out.'));
      pump(() => payCommittee(() => actions([{ label: __LS('Back to work'), primary: true, go: close }])));
      return;
    }
    say(CH(), __LS('Now, the vote.'));
    if (S.year === 2) jnote(__LS('Watch the mood under each portrait. Unhappy with a \u2717 on the scorecard, or Furious: that\u2019s a vote against you. Most of the room against you means probation.'));
    pump(() => pause(() => vote(0, 0), __LS('Call the vote')));
  }

  // ---------------------------------------------------------------- 5. the vote
  function vote(i, against) {
    const O = order();
    if (i >= O.length) { result(against); return; }
    const id = O[i], b = G().board, last = i === O.length - 1, chair = chairNo();
    // the last vote decides it: one final appeal
    if (last && !lostWith(against, chair) && lostWith(against + 1, chair) && !S.appealed && Directors.votesAgainst(id)) {
      S.appealed = true;
      const pc = b.politicalCapital || 0;
      say(__LS('note'), (against === 2 ? __LS('Two') : __LS('Three')) + __LS(' votes against. ') + sn(id) + __LS(' decides it.'));
      pump(() => actions([
        { label: __LS('Final appeal to ') + sn(id) + __LS(' (1 capital)'), detail: __LS('About +1.5 mood. ') + sn(id) + __LS(' is at ') + dir(id).attitude.toFixed(1) + __LS('; below 3.0 he votes against. You have ') + pc + __LS(' capital.'), primary: true, disabled: pc < 1, why: __LS('No political capital left'), go: () => {
            b.politicalCapital = pc - 1; say(__LS('you'), sn(id) + __LS(', give me one more year. You know what I can do.'));
            Directors.remember(id, 1.5, __LS('your final appeal')); Directors.refresh(); S.shown[id] = dir(id).attitude; pump(() => vote(i, against)); } },
        { label: __LS('Let the vote stand'), go: () => vote(i, against) },
      ]));
      return;
    }
    const a = dir(id).attitude, no = id === 'tex' ? against >= 4 : Directors.votesAgainst(id);
    const c = Directors.card(id);
    say(id, no ? pick([__LS('Against. ') + cap(c.cause) + '.', __LS('I can’t support this. ') + cap(c.cause) + '.'])
               : (a >= 7.5 ? pick([__LS('For. A good year.'), __LS('For.')]) : a < 3 ? __LS('For. Just.') : __LS('For.')));
    Object.assign(S.q[S.q.length - 1], { mood: a, vote: no ? __LS('AGAINST') : __LS('FOR'), drama: true });   // round 42: a beat, then the words and the stamp together
    pump(() => vote(i + 1, against + (no ? 1 : 0)));
  }

  function result(against) {
    const g = G(), b = g.board, lost = lostWith(against, chairNo()), forN = order().length - against;
    if (lost && against * 2 === order().length) say(__LS('note'), __LS('A tie. The Chairman has the casting vote, and he voted against you.'));
    if (!lost) {
      say(CH(), __LS('The board backs you, ') + forN + __LS(' to ') + against + (forN === against ? __LS(', on the Chairman\u2019s casting vote') : '') + '.' + (b.probation ? __LS(' The probation is lifted.') : ''));
      if (b.probation) b.probation = null;
      pump(() => payCommittee(() => texMotion(() => actions(leave(__LS('Back to work'))))));
    } else if (!b.probation) {
      b.probation = { since: S.year }; if (window.Nerd) Nerd.noteProbation();   /* round 43 */
      say(CH(), against + __LS(' to ') + forN + __LS(' against. You keep the job for one more year, on probation. Lose next year’s vote and you are out.'));
      pump(() => payCommittee(() => texMotion(() => actions(leave(__LS('Back to work, on probation'))))));
    } else {
      say(CH(), against + __LS(' to ') + forN + __LS('. You were on probation. Thank you for your service.'));
      if (window.Pay) Pay.onFired();                        // the unvested shares go with the job
      g.meta.gameOver = true;
      g.meta.gameOverReason = __LS('The board voted ') + against + '-' + forN + __LS(' to remove you as CEO of ') + g.company.name + __LS(' after Year ') + S.year + __LS(', a year after putting you on probation.');
      pump(() => actions([{ label: __LS('Leave the boardroom'), primary: true, go: () => { close(); UI.showGameOver(); } }]));
    }
  }

  // ---------------------------------------------------------------- 6. Tex's motion (round 8)
  /* In a year that gives him an excuse (2 of 5 checks), and not more than
     once every 6 quarters, Tex moves a special award for you. You choose the
     form; the board votes, each director with their own odds. */
  function texMotion(done) {
    const g = G(), b = g.board, now = (g.meta.year - 1) * 4 + g.meta.quarter;
    // round 18: never at the meeting where he takes his seat; after that, at most once a year
    if (!dir(__LS('tex')) || S.practice || (b.texJoinQ != null && now - b.texJoinQ < 3) || (b._texMotionQ && now - b._texMotionQ < 4)) { done(); return; }
    const checks = Story.texChecks(), passed = checks.filter(c => c.ok).length;
    if (passed < 2) { done(); return; }
    b._texMotionQ = now;
    say(__LS('tex'), __LS('Before we break, friends. Look at this year. ') + passed + __LS(' out of 5 by my count. I move that the board grants our CEO a special award. Earned, every cent.'));
    say(__LS('note'), '', __LS('<b>Tex\u2019s case</b><table class="mt-sc">') + checks.map(c => __LS('<tr><td>') + esc(c.k) + __LS('</td><td class="v">') + esc(c.v) + __LS('</td><td class="w">') + esc(c.want) +
      __LS('</td><td>') + (c.ok ? __LS('<span class="ok">✓</span>') : __LS('<span class="no">✗</span>')) + __LS('</td></tr>')).join('') + __LS('</table>'));
    const oc = Story.awardOdds(__LS('cash'), checks), os = Story.awardOdds(__LS('shares'), checks), flag = Story.flagOdds(passed);
    const val = Story.AWARD_SHARES * g.company.sharePrice / 1e6;
    const vote = kind => {
      const o = kind === 'cash' ? oc : os;
      say(__LS('you'), kind === 'cash' ? __LS('If the board agrees, I\u2019ll take it in cash.') : __LS('If the board agrees, I\u2019ll take it in shares. I\u2019d rather own more of this company.'));
      let yes = 0, chairYes = false;
      o.per.forEach(x => {
        const y = Math.random() < x.p; if (y) yes++; if (x.id === CH()) chairYes = y;
        say(x.id, x.id === 'tex' ? __LS('Aye, obviously.') : y ? pick([__LS('Aye.'), __LS('Fine. It was a good year.'), __LS('In favour.')]) : pick([__LS('No.'), __LS('Not with our shareholders\u2019 money.'), __LS('Against. It looks terrible.')]));
      });
      const N = o.per.length, pass = yes * 2 > N || (yes * 2 === N && chairYes);
      if (pass) {
        Story.payAward(kind, passed);
        say(CH(), __LS('The award is approved, ') + yes + __LS(' to ') + (N - yes) + '. ' + (kind === 'cash' ? '$' + Story.AWARD_CASH.toFixed(1) + 'M' : Story.AWARD_SHARES.toLocaleString() + __LS(' shares')) + __LS(' to the CEO. Minute it, please.'));
        Directors.remember(__LS('tex'), 0.5, __LS('his motion passed'));
      } else {
        say(CH(), __LS('The motion fails, ') + yes + __LS(' to ') + (N - yes) + '.');
        Directors.repChange(__LS('tex'), -5, __LS('his pay motion for the CEO failed'));
        o.per.forEach(x => { if (x.id !== 'tex' && x.p < 0.5) Directors.remember(x.id, -0.5, __LS('you let Tex ask for a special award')); });
      }
      pump(done);
    };
    pump(() => actions([
      { label: __LS('Take it in cash: $') + Story.AWARD_CASH.toFixed(1) + 'M', primary: true,
        detail: __LS('Board approval about ') + oc.approve + __LS('%. The company books a $') + Story.AWARD_CASH.toFixed(1) + __LS('M one-off cost. Okafor dislikes cash out if debt is above 45%. If paid, ') + flag + __LS('% chance the proxy advisers notice.'),
        go: () => vote(__LS('cash')) },
      { label: __LS('Take it in shares: ') + Story.AWARD_SHARES.toLocaleString(),
        detail: __LS('Board approval about ') + os.approve + __LS('%. Worth about $') + val.toFixed(1) + __LS('M today; no cash out, ') + (Story.AWARD_SHARES / 1e6 / g.company.sharesOutstanding * 100).toFixed(1) + __LS('% dilution, which Petrova dislikes. If paid, ') + flag + __LS('% chance the proxy advisers notice.'),
        go: () => vote(__LS('shares')) },
      { label: __LS('Ask Tex to withdraw it'),
        detail: __LS('No vote, no risk. Tex shrugs: "Your call, partner." Nothing else changes.'),
        go: () => { say(__LS('you'), __LS('Thank you, Tex, but not this year.')); say(__LS('tex'), __LS('Your call, partner.')); pump(done); } },
    ], __LS('Tex\u2019s motion · approval depends on the checks, each director\u2019s mood and character')));
  }

  // ---------------------------------------------------------------- promises
  /* A promise is kept if that director's scorecard lines are on target. */
  function settlePromises() {
    const b = G().board, due = (b.promises || []).filter(p => p.year <= G().meta.year - 1), out = [];
    due.forEach(p => {
      const kept = Directors.scorecard().filter(r => r.id === p.id).every(r => r.ok !== false);
      Directors.remember(p.id, kept ? 2 : -3, kept ? __LS('you kept your promise') : __LS('you broke your promise about: ') + p.cause);
      out.push({ id: p.id, kept });
    });
    b.promises = (b.promises || []).filter(p => due.indexOf(p) === -1);
    return out;
  }

  // ---------------------------------------------------------------- close
  /* round 15: you may resign at the end of any annual meeting from Year 2:
     keep what has vested, forfeit the rest, and the run is scored now. */
  function leave(label) {
    const w = window.Pay ? Pay.wealth() : { total: 0, unvestedValue: 0 };
    return [{ label, primary: true, go: close },
            { label: __LS('Resign as CEO'), detail: __LS('Leave with ') + '$' + w.total.toFixed(1) + __LS('M of your own. Unvested shares worth $') + (w.unvestedValue || 0).toFixed(1) + __LS('M are forfeited. The run ends and is scored now.'),
              go: () => { say(__LS('you'), __LS('Before we close. I have decided to step down.')); say(CH(), __LS('Are you certain? There is no taking it back.'));
                pump(() => actions([{ label: __LS('Yes: resign now'), go: resignNow }, { label: __LS('No, I will stay'), primary: true, go: () => { say(__LS('you'), __LS('Forget I said it.')); pump(() => actions([{ label, primary: true, go: close }])); } }])); } }];
  }
  function resignNow() {
    const g = G();
    if (window.Pay) Pay.onFired();
    g.meta.gameOver = true; g.meta.resigned = true;
    g.meta.gameOverReason = __LS('You resigned as CEO of ') + g.company.name + __LS(' after Year ') + S.year + '.';
    close(); if (window.UI && UI.showGameOver) UI.showGameOver();
  }
  function close() {
    const g = G();
    document.getElementById('meeting').classList.add('hidden');
    g._boardMeetingOpen = false;
    if (S && S.timer) clearTimeout(S.timer);
    S = null;
    if (!g.meta.gameOver) { Board.resetYearTracking(); if (window.Staff && Staff.refreshTalentMarket) Staff.refreshTalentMarket(); }
    if (window.UI && UI.renderAll) UI.renderAll();
  }

  return { open, close, flush, nextNow };
})();
