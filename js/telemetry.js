/* ============================================================================
   telemetry.js — HOW FAR DO PLAYERS GET? (round 23). window.Telemetry

   Anonymous counts through GoatCounter (albanacht.goatcounter.com): no
   accounts, no cookies, no names. Each event is a name you see on the
   GoatCounter dashboard, counted once per game:
     game-start, game-continue           a new game / a saved game reopened
     q1-played                           pressed Advance at least once
     reached-y2 … reached-y15            the funnel: where people stop
     ending-<kind>                       how runs end (fired, receivers, divine…)
     used-offer, used-land, used-build,  did they find the round 22 features?
     used-agent, used-campaign
     feedback-stars-<1..5>, feedback-stuck-<topic>, feedback-again-<yes|maybe|no>
   Free-text feedback goes to a form (FORM_URL) when there is one.

   Never breaks the game: if an ad blocker stops count.js, events are dropped.
   Nothing is sent from your own machine (a file opened from disk or
   localhost), so testing is not counted. It still counts inside a frame
   (itch.io).
   ========================================================================== */

window.Telemetry = (() => {

  const SITE = 'https://albanacht.goatcounter.com/count';   // the GoatCounter site code; if you rename it on GoatCounter, change it here too
  const SCRIPT = 'https://gc.zgo.at/count.js';
  const FORM_URL = 'https://docs.google.com/forms/d/1YIkXgphOrqXpwmALmeuoy19nicTmClY-k0HvoMd4JLo/viewform';   // written feedback (the player link, not /edit)
  const queue = [];

  /* Load count.js once (it also counts the page view). */
  function boot() {
    if (document.querySelector('script[data-goatcounter]')) return;
    // not from your own machine (a file opened from disk, or localhost): only the live site counts
    if (location.protocol === 'file:' || /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname)) return;
    const s = document.createElement(__LS('script'));
    s.async = true; s.src = SCRIPT; s.setAttribute('data-goatcounter', SITE);
    s.setAttribute('data-goatcounter-settings', '{"allow_frame": true}');   // so it still counts if the game is embedded (itch.io)
    s.onload = flush;
    document.head.appendChild(s);
  }
  function flush() {
    if (!window.goatcounter || !window.goatcounter.count) return;
    while (queue.length) { const e = queue.shift(); try { window.goatcounter.count({ path: e, title: e, event: true }); } catch (x) {} }
  }
  /* Send an event now (or when count.js arrives). */
  function ev(name) {
    queue.push(String(name).replace(/[^a-z0-9-]/gi, '-').toLowerCase());
    flush();
  }
  /* Once per game: remembered in the save, so a reload does not count twice. */
  function once(name) {
    const G = window.GameState; if (!G) return;
    G._tele = G._tele || {};
    if (G._tele[name]) return;
    G._tele[name] = 1; ev(name);
  }

  /* -- hooks, called from the game ------------------------------------------- */
  function started() { if (window.GameState) GameState._tele = {}; once(__LS('game-start')); }
  function continued() { ev(__LS('game-continue')); }
  const MILES = [2, 3, 5, 8, 10, 13, 15];
  function quarter() {
    const G = window.GameState; if (!G) return;
    once(__LS('q1-played'));
    MILES.forEach(y => { if (G.meta.year >= y) once(__LS('reached-y') + y); });
  }
  function ending(kind) { once(__LS('ending-') + kind); }
  const used = what => once(__LS('used-') + what);

  /* -- feedback: three taps, sent as counts; words go to the form ------------ */
  const STUCK = [[__LS('finance'), __LS('Money: bonds, the credit line, shares')], [__LS('board'), __LS('The board and its demands')], [__LS('buildings'), __LS('Buying, selling, leasing')],
                 [__LS('numbers'), __LS('Too many numbers at once')], [__LS('stories'), __LS('The stories and decisions')], [__LS('nothing'), __LS('Nothing, it was clear')]];
  function openFeedback() {
    if (!window.UI) return;
    const pick = { stars: 0, stuck: null, again: null };
    const btn = (group, val, label) => __LS('<button class="fb-b" data-g="') + group + __LS('" data-v="') + val + '">' + label + __LS('</button>');
    UI.showModal(__LS('How was it?'),
      __LS('<div class="fb">') +
      __LS('<div class="fb-q">Your rating</div><div class="fb-row">') + [1, 2, 3, 4, 5].map(n => btn(__LS('stars'), n, '★'.repeat(n))).join('') + __LS('</div>') +
      __LS('<div class="fb-q">Where did you get stuck?</div><div class="fb-row">') + STUCK.map(s => btn(__LS('stuck'), s[0], s[1])).join('') + __LS('</div>') +
      __LS('<div class="fb-q">Would you play again?</div><div class="fb-row">') + btn(__LS('again'), __LS('yes'), __LS('Yes')) + btn(__LS('again'), __LS('maybe'), __LS('Maybe')) + btn(__LS('again'), __LS('no'), __LS('No')) + __LS('</div>') +
      __LS('<div class="sml-note">Anonymous: no names, no email. ') + (FORM_URL ? __LS('Want to say more? There is a short form for that.') : '') + __LS('</div></div>'),
      [{ label: __LS('Send'), style: __LS('btn-primary'), onClick: () => {
          if (pick.stars) ev(__LS('feedback-stars-') + pick.stars);
          if (pick.stuck) ev(__LS('feedback-stuck-') + pick.stuck);
          if (pick.again) ev(__LS('feedback-again-') + pick.again);
          if (UI.showToast) UI.showToast(pick.stars || pick.stuck || pick.again ? __LS('Thank you. It helps more than you think.') : __LS('Nothing picked, nothing sent.'), __LS('success'));
        } }].concat(FORM_URL ? [{ label: __LS('Write more (form)'), onClick: () => window.open(FORM_URL, __LS('_blank'), __LS('noopener')) }] : []));
    document.querySelectorAll('#modal-body .fb-b').forEach(b => b.onclick = () => {
      const g = b.dataset.g; pick[g] = g === 'stars' ? +b.dataset.v : b.dataset.v;
      document.querySelectorAll(__LS('#modal-body .fb-b[data-g="') + g + '"]').forEach(x => x.classList.toggle('on', x === b));
    });
  }

  try { boot(); } catch (e) {}
  return { ev, once, started, continued, quarter, ending, used, openFeedback, SITE, FORM_URL };
})();
