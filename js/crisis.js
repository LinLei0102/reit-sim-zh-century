/* ============================================================================
   crisis.js — round 38: tools for fighting a crisis, and the board's memory of it.
   window.Crisis

   In a crisis (or the aftershock):
   - The emergency dividend cut (financials.js) is allowed, covered or not:
     Williams −1, Okafor +1.
   - Pledge the dividend back (Williams's own lever): promise to restore it
     within 4 quarters after the crisis ends. Williams +1 now; miss it and he is
     −3, and you lose 1 political capital.
   - Ask the market for trust (Dealroom): once per crisis, 1 political capital,
     $0.1M. Share price +3% for 2 quarters, Petrova +1.
   - A lease-up, or incentives on an empty building: Hassan (or Mansour) +0.5,
     once a quarter.
   After the crisis, once the dividend is covered again, Williams asks at the
   meeting for the pre-crisis dividend: restore it now (+1), halfway now and the
   rest within 4 quarters (−0.5 now, −3 if missed), or refuse (−3).
   ========================================================================== */

window.Crisis = (() => {

  const fmt = n => Math.round(n * 100) / 100;
  const tq = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;
  const aq = () => (GameState.totalQuartersElapsed ? GameState.totalQuartersElapsed() : tq());   // Arc's clock
  const phase = () => (window.Arc && Arc.phase ? Arc.phase() : '');
  const inCrisis = () => [__LS('crisis'), __LS('aftershock')].indexOf(phase()) > -1;
  const has = id => window.Directors && Directors.has(id);
  const remember = (id, d, why) => { if (has(id)) Directors.remember(id, d, why); };
  const C = () => GameState._crisis || (GameState._crisis = { trust: {}, creditQ: -1 });
  const pc = () => (GameState.board.politicalCapital || 0);
  const spendPC = n => { GameState.board.politicalCapital = Math.max(0, pc() - n); };
  const div = () => GameState.company.dividendPerShare || 0;
  const yq = q => __LS('Year ') + (Math.floor((q - 1) / 4) + 1) + ' Q' + ((q - 1) % 4 + 1);
  const spendable = () => (window.Revolver && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash;
  const say = (text, cat) => { if (window.News && News.add) News.add(text, cat || __LS('dividend')); };

  /* -- Hassan: fighting for tenants in a crisis ------------------------------- */
  function credit() {
    if (!inCrisis() || C().creditQ === tq()) return;
    const who = has(__LS('hassan')) ? __LS('hassan') : has(__LS('mansour')) ? __LS('mansour') : null; if (!who) return;
    C().creditQ = tq();
    remember(who, 0.5, __LS('you fought to fill the buildings in the crisis'));
  }

  /* -- Williams: pledge the dividend back ------------------------------------- */
  function canPledge() {
    const G = GameState, e = G._eCut;
    if (!inCrisis() || !e || e.restored) return { ok: false, show: false };
    if (G._pledge) return { ok: false, show: true, why: __LS('Pledged: back to $') + G._pledge.from.toFixed(2) + __LS(' by ') + yq(G._pledge.dueTq) };
    return { ok: true, show: true };
  }
  function pledge() {
    const c = canPledge(), G = GameState, a = G.arc; if (!c.ok) return { success: false, message: c.why || __LS('Not now.') };
    const end = phase() === 'aftershock' ? a.afterEnd : a.crisisEnd;   // Arc quarters
    const dueTq = tq() + Math.max(1, end - aq()) + 4;
    G._pledge = { from: G._eCut.from, dueTq, q: tq() };
    remember(__LS('williams'), 1, __LS('you pledged the dividend back'));
    say(G.company.name + __LS('’s CEO pledges to restore the full dividend once the downturn ends.'));
    return { success: true, message: __LS('You told the shareholders: the full $') + G._eCut.from.toFixed(2) + __LS(' comes back within a year of the crisis ending (by ') + yq(dueTq) + __LS('). Williams: "That is a man I can stand behind." Miss it: Williams −3 and 1 political capital.') };
  }

  /* -- Petrova: ask the market for trust (Dealroom) ---------------------------- */
  function canTrust() {
    if (!inCrisis()) return { ok: false, show: false };
    if (C().trust[phase()]) return { ok: false, show: true, why: __LS('Done once in this ') + (phase() === 'crisis' ? __LS('crisis') : __LS('aftershock')) };
    if (pc() < 1) return { ok: false, show: true, why: __LS('Needs 1 political capital') };
    if (spendable() < 0.1) return { ok: false, show: true, why: __LS('Not enough cash') };
    return { ok: true, show: true };
  }
  function trust() {
    const c = canTrust(), G = GameState; if (!c.ok) return { success: false, message: c.why || __LS('Not now.') };
    C().trust[phase()] = true; spendPC(1);
    G._pendingUnusual = fmt((G._pendingUnusual || 0) - 0.1);
    if (window.PR && PR.P) PR.P().boosts.push({ id: __LS('trust'), name: __LS('You asked the market for trust'), lift: 0.03, until: tq() + 2 });
    remember(__LS('petrova'), 1, __LS('you faced the shareholders in the crisis'));
    say(G.company.name + __LS('’s CEO to shareholders: "We have the cash, the covenants and the buildings. We are not going anywhere."'), __LS('capital'));
    return { success: true, message: __LS('A short video to the shareholders, then every call they asked for. Share price +3% for 2 quarters. Petrova +1. ($0.1M, 1 political capital.)') };
  }

  /* -- after the crisis: Williams wants it back -------------------------------- */
  function fullCovered() {   // would the pre-crisis dividend be paid from cash profit?
    const e = GameState._eCut, pr = Financials.payoutRatio ? Financials.payoutRatio() : null;
    if (!e || pr == null || div() <= 0) return false;
    return pr * e.from / div() <= 1.0;
  }
  const frozen = () => !!(window.Revolver && Revolver.dividendFrozen && Revolver.dividendFrozen()) || !!(window.CfoAid && CfoAid.strings());   // round 45: or the government loan
  function agenda(year, items) {
    const G = GameState, e = G._eCut;
    if (!e || e.restored || inCrisis() || !has(__LS('williams'))) return;
    if (div() >= e.from - 0.005) { e.restored = true; return; }
    const pr = Financials.payoutRatio ? Financials.payoutRatio() : null;
    if (G._pledge) {
      items.push({ lines: [[__LS('williams'), __LS('The storm has passed. You gave the shareholders your word: $') + G._pledge.from.toFixed(2) + __LS(' a share by ') + yq(G._pledge.dueTq) + __LS('. I have not forgotten it.')]], effect: () => '' });
      return;
    }
    if (G._restore) {
      items.push({ lines: [[__LS('williams'), __LS('Halfway is not all the way, son. The rest by ') + yq(G._restore.dueTq) + __LS(', as agreed.')]], effect: () => '' });
      return;
    }
    if (pr == null || pr > 1.0) return;   // not covered yet: he waits
    const half = fmt(div() + (e.from - div()) / 2), okFull = fullCovered() && !frozen();
    items.push({ lines: [[__LS('williams'), __LS('The storm has passed. We cut the dividend to $') + div().toFixed(2) + __LS(' to get through it. I want it back where it was: $') + e.from.toFixed(2) + __LS(' a share.')],
                         [has(__LS('okafor')) ? __LS('okafor') : __LS('petrova'), __LS('As long as we can pay it from what we earn.')]],
      title: __LS('Williams wants the dividend back'),
      choices: [
        { label: __LS('Restore it now: $') + e.from.toFixed(2) + __LS(' a share'), primary: true, detail: __LS('Williams +1.'),
          disabled: !okFull, why: frozen() ? __LS('Your bank has frozen dividend increases') : __LS('The full dividend would not be covered by cash profit yet'),
          go: () => { G.company.dividendPerShare = e.from; e.restored = true; remember(__LS('williams'), 1, __LS('you restored the dividend'));
                      say(G.company.name + __LS(' restores its full dividend after the downturn.')); return __LS('The dividend is back to $') + e.from.toFixed(2) + __LS('. Williams: "That is what I wanted to hear."'); } },
        { label: __LS('Halfway now ($') + half.toFixed(2) + __LS('), the rest within a year'), detail: __LS('Williams −0.5 now. Miss the full dividend by then: −3.'),
          disabled: frozen(), why: __LS('Your bank has frozen dividend increases'),
          go: () => { G.company.dividendPerShare = half; G._restore = { from: e.from, dueTq: tq() + 4 }; remember(__LS('williams'), -0.5, __LS('only half the dividend back'));
                      return __LS('The dividend goes to $') + half.toFixed(2) + __LS(' now; the full $') + e.from.toFixed(2) + __LS(' by ') + yq(tq() + 4) + '.'; } },
        { label: __LS('Refuse: keep it where it is'), detail: __LS('Williams −3.'),
          go: () => { e.restored = __LS('refused'); remember(__LS('williams'), -3, __LS('you refused to restore the dividend')); return __LS('Williams said nothing for a long time. Then: "I see."'); } },
      ] });
  }

  /* -- round 43: restore it yourself, from the Dividend panel -------------------- */
  function canRestore() {
    const G = GameState, e = G._eCut;
    if (!e || e.restored === true || e.restored === 'refused' || inCrisis() || div() >= e.from - 0.005) return { show: false };
    if (frozen()) return { show: true, ok: false, why: __LS('Your bank has frozen dividend increases'), from: e.from };
    return { show: true, ok: true, from: e.from };
  }
  function restoreNow() {
    const c = canRestore(), G = GameState; if (!c.ok) return { success: false, message: c.why || __LS('Not now.') };
    G.company.dividendPerShare = c.from; G._eCut.restored = true; G._pledge = null; G._restore = null;
    remember(__LS('williams'), 1, __LS('you restored the dividend'));
    say(G.company.name + __LS(' restores its full dividend after the downturn.'));
    return { success: true, message: __LS('The dividend is back to $') + c.from.toFixed(2) + __LS(' a share. Williams: "That is what I wanted to hear." Williams +1.') };
  }

  /* -- each quarter: promises kept or broken ----------------------------------- */
  function processQuarter(out) {
    const G = GameState, now = tq();
    [[__LS('_pledge'), __LS('your pledge to restore the dividend')], [__LS('_restore'), __LS('your promise to restore the dividend')]].forEach(([k, what]) => {
      const p = G[k]; if (!p) return;
      if (div() >= p.from - 0.005) {
        G[k] = null; if (G._eCut) G._eCut.restored = true;
        remember(__LS('williams'), 0.5, __LS('you kept ') + what);
        out.push({ good: true, text: __LS('You kept ') + what + __LS(': the full $') + p.from.toFixed(2) + __LS(' is back. Williams +0.5.') });
      } else if (now > p.dueTq) {
        G[k] = null; if (G._eCut) G._eCut.restored = __LS('broken');
        remember(__LS('williams'), -3, __LS('you broke ') + what);
        if (k === '_pledge') spendPC(1);
        out.push({ good: false, text: __LS('You broke ') + what + __LS('. Williams −3') + (k === '_pledge' ? __LS(', and 1 political capital') : '') + '.' });
      }
    });
    return out;
  }

  return { credit, canPledge, pledge, canTrust, trust, agenda, processQuarter, inCrisis, canRestore, restoreNow };
})();
