/* ============================================================================
   scores.js — THE 2.0 LEADERBOARD (round 28). window.Scores

   Ranked by YOUR OWN WEALTH at the end of the run (the game's score), with
   the company's total return per year beside it, the ending you reached and
   how many years you lasted. Any ending can post a score: you can lose the
   company and still win the board.

   Stored in one JSONBin bin, separate from v1's: { "scores": [ ... ] }.
   Set BIN and KEY below (an Access Key with Read + Update on that bin only).
   Until they are set the board says "opens soon" and nothing is sent.
   Read-modify-write: two players posting in the same second can lose one
   entry. Fine for a small circle; a server would be the fix if it ever grows.
   ========================================================================== */

window.Scores = (() => {

  const BIN = __LS('6ad88dd6ac6210605a45383e');   // "SCORES 2.0", public to read
  const KEY = __LS('$2a$10$OuhOso53.f6YBigNLXEjiOJWl2.zN2tV5sAC1AomFiynI62X2B4Se');   // Access Key: Read + Update on this bin only (round 40)
  const MAX = 200, SHOW = 10;
  let testOn = false;                                   // tools/browser_round28.js: fetch stubbed
  const on = () => !!BIN || testOn;                     // the board can be read
  const canPost = () => !!(KEY && /^\$2[aby]\$/.test(KEY)) || testOn;
  const URL = () => 'https://api.jsonbin.io/v3/b/' + BIN;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': __LS('&amp;'), '<': __LS('&lt;'), '>': __LS('&gt;'), '"': __LS('&quot;') })[c]);
  const money = n => '$' + (+n || 0).toFixed(1) + 'M';
  const pctA = n => (n >= 0 ? '+' : '−') + Math.abs((n || 0) * 100).toFixed(1) + '%';
  let cache = null, posting = false;

  async function fetchAll() {
    if (!on()) return [];
    try {
      const h = { 'X-Bin-Meta': __LS('false') }; if (canPost() && KEY) h['X-Access-Key'] = KEY;
      const r = await fetch(URL() + __LS('/latest'), { headers: h });
      if (!r.ok) throw new Error(__LS('HTTP ') + r.status);
      const d = await r.json(); cache = (d && (d.scores || (d.record && d.record.scores))) || []; return cache;
    } catch (e) { if (window.console) console.warn(__LS('scores'), e); return cache || []; }
  }

  /* What this run posts. */
  function entry(name) {
    const G = GameState, f = window.Ending ? Ending.facts() : { wealth: 0, tsrA: 0, rivalsA: null };
    const k = window.Ending ? Ending.kind() : __LS('caretaker'), T = window.Ending ? (Ending.ALL.find(a => a[0] === k) || [k, k])[1] : k;
    return { name: String(name || G.player.name || __LS('CEO')).slice(0, 24), company: String(G.company.name || '').slice(0, 30),
             wealth: Math.round(f.wealth * 10) / 10, tsrA: Math.round((f.tsrA || 0) * 1000) / 1000,
             rivalsA: f.rivalsA == null ? null : Math.round(f.rivalsA * 1000) / 1000,
             ending: k, endingTitle: T, years: Math.min(15, G.meta.year), date: new Date().toISOString().slice(0, 10), v: 2 };
  }
  async function post(name) {
    if (!on() || !canPost()) return { success: false, message: __LS('Posting opens soon. The board is read only for now.') };
    if (GameState._scorePosted) return { success: false, message: __LS('This run is already on the board.') };
    if (posting) return { success: false, message: __LS('Posting…') };   // round 41: auto-post: never twice at once
    posting = true;
    try {
      const list = await fetchAll(), e = entry(name);
      const all = list.concat([e]).sort((a, b) => b.wealth - a.wealth).slice(0, MAX);
      const r = await fetch(URL(), { method: __LS('PUT'), headers: { 'Content-Type': __LS('application/json'), 'X-Access-Key': KEY }, body: JSON.stringify({ scores: all }) });
      if (!r.ok) throw new Error(__LS('HTTP ') + r.status);
      cache = all; GameState._scorePosted = true;
      const rank = all.indexOf(e) + 1;
      if (window.Telemetry) Telemetry.once(__LS('score-posted'));
      return { success: true, rank, of: all.length, message: rank ? __LS('On the board: #') + rank + __LS(' of ') + all.length + '.' : __LS('Posted. Not in the top ') + MAX + __LS(' this time.') };
    } catch (err) { return { success: false, message: __LS('Could not reach the leaderboard. Check your connection.') }; }
    finally { posting = false; }
  }

  function tableHTML(list, mine) {
    if (!list.length) return __LS('<div class="lb2-empty">No scores yet. Be the first.</div>');
    return __LS('<table class="lb2"><tr><th>#</th><th>CEO</th><th>Your wealth</th><th>Shareholders a year</th><th>Ending</th><th>Years</th></tr>') +
      list.slice(0, SHOW).map((e, i) => __LS('<tr') + (mine && e.name === mine.name && e.date === mine.date && e.wealth === mine.wealth ? __LS(' class="me"') : '') + __LS('><td>') + (i + 1) + __LS('</td><td><b>') + esc(e.name) + __LS('</b><span>') + esc(e.company) + __LS('</span></td><td class="w">') + money(e.wealth) + __LS('</td><td>') + pctA(e.tsrA) +
        (e.rivalsA != null ? __LS('<span>rivals ') + pctA(e.rivalsA) + __LS('</span>') : '') + __LS('</td><td>') + esc(__LS(e.endingTitle)) + __LS('</td><td>') + e.years + __LS('</td></tr>')).join('') + __LS('</table>');
  }
  /* Title screen: a folded section. */
  async function renderTitle() {
    const box = document.getElementById('lb2-title'); if (!box) return;
    if (!on()) { box.innerHTML = __LS('<details class="lb2-d"><summary>Leaderboard</summary><div class="lb2-empty">Opens soon: finish a run, and your wealth goes on the board.</div></details>'); return; }
    box.innerHTML = __LS('<details class="lb2-d" open><summary>Leaderboard: the richest CEOs</summary><div class="lb2-body">Loading…</div></details>');   // round 41: open
    const list = await fetchAll(); const b = box.querySelector('.lb2-body'); if (b) b.innerHTML = tableHTML(list);
  }
  /* Game over screen: post, then see where you stand. */
  function renderGameOver() {
    const box = document.getElementById('lb2-gameover'); if (!box) return;
    if (!on()) { box.innerHTML = ''; return; }
    const e = entry();
    box.innerHTML = __LS('<div class="lb2-post">') +   // round 41: the score itself is the headline above
      (!canPost() ? __LS('<div class="lb2-msg">Posting scores opens soon.</div>') : GameState._scorePosted ? __LS('<div class="lb2-msg">Already on the board.</div>') :
       __LS('<div class="lb2-row"><input id="lb2-name" maxlength="24" value="') + esc(GameState.player.name || '') + __LS('" placeholder="Your name"><button id="lb2-go" class="btn btn-primary">Post to the leaderboard</button></div>')) +
      __LS('<div class="lb2-msg" id="lb2-msg"></div><div id="lb2-table"></div></div>');
    const rankEl = () => document.getElementById('gw-rank');
    const send = async name => { const r = await post(name), m = document.getElementById('lb2-msg'), t = document.getElementById('lb2-table');
      if (m) m.textContent = r.message; if (t) t.innerHTML = tableHTML(cache || [], r.success ? entry(name) : null);
      if (r.success && rankEl()) rankEl().textContent = '#' + r.rank + __LS(' on the leaderboard, of ') + r.of;
      return r; };
    const go = document.getElementById('lb2-go');
    if (go) go.onclick = async () => { go.disabled = true; const r = await send((document.getElementById('lb2-name') || {}).value); if (!r.success) go.disabled = false; else { const row = go.parentNode; if (row) row.remove(); } };
    // round 41: posted automatically under the name from the start screen; only the default "CEO" asks for a name first
    const nm = (GameState.player.name || '').trim();
    if (canPost() && !GameState._scorePosted && nm && nm !== 'CEO') { const row = go && go.parentNode; if (row) row.remove(); const m = document.getElementById('lb2-msg'); if (m) m.textContent = __LS('Posting your score…'); send(nm); return; }
    fetchAll().then(list => { const t = document.getElementById('lb2-table'); if (t && !t.innerHTML) t.innerHTML = tableHTML(list); });
  }

  return { on, test: v => { testOn = !!v; }, fetchAll, post, entry, tableHTML, renderTitle, renderGameOver };
})();
