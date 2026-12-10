// ============================================================
// world.js — THE WORLD ACTING ON YOU
// REIT SIM 2.0  ·  replaces the v1 events.js / decisions.js selection logic
// ============================================================
// WHAT WAS WRONG IN v1 (measured, not guessed — see tools/sim_events.js)
//   - 23 decision popups per run, but only 10 decision types existed, and TWO
//     of them were 49% of everything the player ever saw.
//   - Cause: every decision had its own eligibility gate, then first-eligible
//     won the single slot. Permissive events (zoning) were eligible nearly
//     every quarter and monopolised it; strict events (a tenant actually
//     failing) almost never got a turn. Shuffling the check order did not help,
//     because shuffling first-eligible-wins is still first-eligible-wins.
//   - The 23 "random" events never popped up at all. They were appended as
//     text to the quarter report, so the half of the world carrying the most
//     texture was something you scrolled past.
//   - Benign events fired unthrottled while harmful ones were rationed, giving
//     a measured benign:harmful ratio of 1.81 : 1. The world was twice as
//     generous as it was dangerous.
//
// THE TWO LAYERS
//   BACKGROUND — frequent, small, never blocking. Always attached to a NAMED
//     property with a NUMBER. This is the texture: buildings lose a tenant,
//     rents tick up, a road opens. Shown in the quarter card, not a modal.
//   DECISIONS — at most ONE PER YEAR, blocking, a genuine choice. Drawn from a
//     SHUFFLED DECK WITHOUT REPLACEMENT, so across a 15-year run you see 15
//     DIFFERENT decisions, and a different 15 next run.
//
// THE DECK IS THE WHOLE FIX. Independent probability rolls always let the
// likeliest option dominate. A deck cannot: once a card is drawn it is gone.
//
// RULES FOR EDITING THIS FILE:
// - Content lives in CATALOGUE arrays. Selection logic never mentions a
//   specific event by id.
// - Every decision declares validIn (situation states) so nothing offers you
//   an acquisition while you are insolvent.
// - Every background event must name a property and carry a number.
// ============================================================

window.World = (() => {

  const rnd   = () => Math.random();
  const pick  = a => a[Math.floor(rnd() * a.length)];
  const fmt   = n => Math.round(n * 100) / 100;
  const money = n => "$" + fmt(n) + "M";
  const S     = () => (window.Situation ? Situation.get() : { state: __LS("stable"), isBad: false });

  // ==========================================================================
  // LAYER 1 — BACKGROUND
  // Small, frequent, always about a specific building. No popup, no choice.
  // Each returns a line for the quarter card, or null if it cannot apply.
  // ==========================================================================

  // story buildings (story.js, e.g. Harlow's centre) are scripted: random events leave them alone
  const mine = () => (GameState.portfolio || []).filter(p => !p.underConstruction && !p.storyLock);
  const bySector = s => mine().filter(p => p.sector === s);

  /* Buildings whose occupancy can drift. Single-tenant and operator-leased
     buildings are 100% or 0% — small nudges make no sense for them. */
  const drifting = () => mine().filter(p => !(window.Tenants && Tenants.isLocked(p)));

  function nudgeOcc(p, delta) {
    if (window.Tenants && Tenants.isLocked(p)) {
      // a big enough blow means the single occupier leaves outright
      if (delta <= -0.1) { Tenants.leave(p); return -100; }
      return 0;
    }
    const before = p.occupancy;
    p.occupancy = Math.max(0.35, Math.min(0.99, fmt(p.occupancy + delta)));
    return Math.round((p.occupancy - before) * 1000) / 10;   // percentage points
  }
  function nudgeNOI(p, pctChange) {
    const before = p.annualNOI;
    p.annualNOI = fmt(p.annualNOI * (1 + pctChange));
    return fmt(p.annualNOI - before);
  }

  const BACKGROUND = [
    {
      id: __LS("lease_signed"), good: true, weight: 10,
      when: () => drifting().some(p => p.occupancy < 0.95),
      fire() {
        const p = pick(drifting().filter(x => x.occupancy < 0.95));
        const pp = nudgeOcc(p, 0.02 + rnd() * 0.04);
        return { good: true, text: __L`${p.name} signed a new tenant: occupancy up ${Math.abs(pp)} points, to ${Math.round(p.occupancy*100)}%.` };
      }
    },
    {
      id: __LS("tenant_left"), good: false, weight: 10,
      when: () => drifting().some(p => p.occupancy > 0.55),
      fire() {
        const p = pick(drifting().filter(x => x.occupancy > 0.55));
        const pp = nudgeOcc(p, -(0.02 + rnd() * 0.05));
        return { good: false, text: __L`A tenant at ${p.name} did not renew: occupancy down ${Math.abs(pp)} points, to ${Math.round(p.occupancy*100)}%.` };
      }
    },
    {
      id: __LS("rent_escalation"), good: true, weight: 7,
      when: () => mine().length > 0,
      fire() {
        const p = pick(mine());
        const d = nudgeNOI(p, 0.02 + rnd() * 0.02);
        return { good: true, text: __L`Contractual rent escalations at ${p.name} — NOI +${money(d)}/yr.` };
      }
    },
    {
      id: __LS("opex_creep"), good: false, weight: 7,
      when: () => mine().length > 0,
      fire() {
        const p = pick(mine());
        const d = nudgeNOI(p, -(0.015 + rnd() * 0.025));
        return { good: false, text: __L`Insurance and utilities repriced at ${p.name} — NOI ${money(d)}/yr.` };
      }
    },
    {
      id: __LS("capex_surprise"), good: false, weight: 5,
      when: () => mine().length > 0,
      fire() {
        const p = pick(mine());
        const cost = fmt(p.currentValue * (0.004 + rnd() * 0.008));
        GameState.balance.cash = fmt(GameState.balance.cash - cost);
        const what = pick([__LS("a roof replacement"), __LS("a failed chiller"), __LS("elevator modernisation"), __LS("a parking deck repair")]);
        return { good: false, text: __L`Unplanned ${what} at ${p.name} — ${money(cost)} out of cash.` };
      }
    },
    {
      id: __LS("submarket_improves"), good: true, weight: 4,
      when: () => mine().length > 1,
      fire() {
        const p = pick(mine());
        const d = nudgeNOI(p, 0.03 + rnd() * 0.03);
        const why = pick([__LS("a new transit stop opened nearby"), __LS("the district got streetscape money"),
                          __LS("a large employer moved in down the road")]);
        return { good: true, text: __L`Near ${p.name}, ${why} — NOI +${money(d)}/yr.` };
      }
    },
    {
      id: __LS("submarket_decays"), good: false, weight: 4,
      when: () => drifting().length > 1,
      fire() {
        const p = pick(drifting());
        const pp = nudgeOcc(p, -(0.015 + rnd() * 0.03));
        const why = pick([__LS("a nearby block went vacant"), __LS("the neighbourhood lost its grocery anchor"),
                          __LS("reported break-ins rose sharply")]);
        return { good: false, text: __L`Around ${p.name}, ${why} — occupancy ${pp}pp.` };
      }
    },
    {
      id: __LS("flight_to_quality"), good: false, weight: 5,
      when: () => drifting().some(p => p.sector === "office" && p.location !== "tier1"),
      fire() {
        const p = pick(drifting().filter(x => x.sector === "office" && x.location !== "tier1"));
        const pp = nudgeOcc(p, -(0.02 + rnd() * 0.04));
        return { good: false, text: __L`Tenants at ${p.name} traded up to newer space downtown — occupancy ${pp}pp. Commodity office keeps losing to Class A.` };
      }
    },
    {
      id: __LS("logistics_demand"), good: true, weight: 5,
      when: () => bySector(__LS("industrial")).length > 0,
      fire() {
        const p = pick(bySector(__LS("industrial")));
        const d = nudgeNOI(p, 0.03 + rnd() * 0.04);
        return { good: true, text: __L`Distribution demand pushed asking rents at ${p.name} — NOI +${money(d)}/yr.` };
      }
    },
    {
      id: __LS("apartment_turnover"), good: false, weight: 4,
      when: () => bySector(__LS("multifamily")).length > 0,
      fire() {
        const p = pick(bySector(__LS("multifamily")));
        const cost = fmt(p.currentValue * 0.003);
        GameState.balance.cash = fmt(GameState.balance.cash - cost);
        return { good: false, text: __L`Heavy unit turnover at ${p.name} — ${money(cost)} of make-ready costs.` };
      }
    },
    // round 35: small, true-to-life, a bit funny. Each happens at most once a game.
    {
      id: __LS("film_crew"), good: true, weight: 2,
      when: () => !seen(__LS("film_crew")) && mine().some(p => p.sector === "office" || p.sector === "retail"),
      fire() {
        once(__LS("film_crew")); const p = pick(mine().filter(x => x.sector === "office" || x.sector === "retail"));
        GameState.balance.cash = fmt(GameState.balance.cash + 0.3);
        return { good: true, text: __L`A film crew rented the lobby of ${p.name} for a week to shoot a bank heist. +$0.3M. The security guard is in the trailer, briefly.` };
      }
    },
    {
      id: __LS("birds_ac"), good: false, weight: 2,
      when: () => !seen(__LS("birds_ac")) && mine().length > 0,
      fire() {
        once(__LS("birds_ac")); const p = pick(mine()); const names = pick([__LS("Bob and Linda"), __LS("Gordon and Patricia"), __LS("Mr and Mrs Fluff")]);
        GameState.balance.cash = fmt(GameState.balance.cash - 0.1);
        return { good: false, text: __L`A family of birds moved into the air conditioning at ${p.name}. Moving them out humanely cost $0.1M. The tenants had already named them ${names}.` };
      }
    },
    {
      id: __LS("influencer_mall"), good: true, weight: 2,
      when: () => !seen(__LS("influencer_mall")) && bySector(__LS("retail")).some(p => p.occupancy < 0.97),
      fire() {
        once(__LS("influencer_mall")); const p = pick(bySector(__LS("retail")).filter(x => x.occupancy < 0.97));
        const pp = nudgeOcc(p, 0.02);
        return { good: true, text: __L`An influencer with two million followers called ${p.name} "so aesthetic". Shoppers came for photos and stayed for coffee: occupancy +${pp}pp.` };
      }
    },
    {
      id: __LS("sewage_leak"), good: false, weight: 2,
      when: () => !seen(__LS("sewage_leak")) && mine().length > 0,
      fire() {
        once(__LS("sewage_leak")); const p = pick(mine());
        GameState.balance.cash = fmt(GameState.balance.cash - 0.2);
        return { good: false, text: __L`During repair works at ${p.name}, the maintenance team cracked a sewage pipe. Tenants complained about the smell for a week. Compensation: $0.2M.` };
      }
    },
    {
      id: __LS("green_fountain"), good: true, weight: 2,
      when: () => !seen(__LS("green_fountain")) && bySector(__LS("multifamily")).length > 0,
      fire() {
        once(__LS("green_fountain")); const p = pick(bySector(__LS("multifamily")));
        GameState.balance.cash = fmt(GameState.balance.cash - 0.1); const pp = nudgeOcc(p, 0.01);
        return { good: true, text: __L`Kids painted the lobby fountain at ${p.name} green for St Patrick's Day. Repainting: $0.1M. An Irish family who saw the photos signed a lease the same week: occupancy +${pp}pp.` };
      }
    },
  ];
  const seen = id => !!(GameState._funny && GameState._funny[id]);
  const once = id => { GameState._funny = GameState._funny || {}; GameState._funny[id] = true; };

  // How many background lines per quarter, and how the balance tilts.
  // v1 measured 1.81 benign per harmful. A world that hands out nearly twice as
  // much good news as bad cannot feel dangerous. Below, the tilt follows the
  // CYCLE instead of being a constant.
  function badOdds() {
    const c = GameState.market ? GameState.market.cycle : __LS("stable");
    return { expanding: 0.38, stable: 0.50, contracting: 0.62, recession: 0.72 }[c] || 0.5;
  }

  function rollBackground() {
    const out = consequences();
    const n = 1 + (rnd() < 0.55 ? 1 : 0) + (rnd() < 0.2 ? 1 : 0);   // 1-3 per quarter
    const usedIds = {};
    for (let i = 0; i < n; i++) {
      const wantBad = rnd() < badOdds();
      const pool = BACKGROUND.filter(e =>
        e.good !== wantBad && !usedIds[e.id] && (!e.when || e.when()));
      if (!pool.length) continue;
      // weighted draw
      const total = pool.reduce((a, e) => a + e.weight, 0);
      let r = rnd() * total, chosen = pool[0];
      for (const e of pool) { r -= e.weight; if (r <= 0) { chosen = e; break; } }
      const res = chosen.fire();
      if (res) { usedIds[chosen.id] = true; out.push(res); }
    }
    return out;
  }

  // ==========================================================================
  // LAYER 2 — DECISIONS
  // At most one per year. Shuffled deck, no replacement.
  // ==========================================================================

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function ensureDeck() {
    if (!GameState._deck || !GameState._deck.length) {
      GameState._deck = shuffle(DECISIONS.filter(d => !d.system).map(d => d.id));
      GameState._deckRecycled = (GameState._deckRecycled || 0) + 1;
    }
    return GameState._deck;
  }

  /* ONE per year, and only from Y2 (Y1 is orientation). We walk the deck from
     the top and take the first card that FITS the current situation; anything
     that does not fit stays in the deck for later rather than being burned. */
  function checkDecision() {
    const G = GameState;
    if (G.meta.year < 2) return null;
    if (G._lastDecisionYear === G.meta.year) return null;      // one per year, hard
    // land it somewhere in the year rather than always Q1
    const q = G.meta.quarter;
    const odds = { 1: 0.22, 2: 0.3, 3: 0.4, 4: 1.0 }[q];        // guaranteed by Q4
    if (rnd() > odds) return null;

    const deck = ensureDeck();
    for (let i = 0; i < deck.length; i++) {
      const d = DECISIONS.find(x => x.id === deck[i]);
      if (!d) { deck.splice(i, 1); i--; continue; }
      if (d.validIn && d.validIn.indexOf(S().state) === -1) continue;
      if (d.when && !d.when()) continue;
      deck.splice(i, 1);                                        // drawn — gone
      G._lastDecisionYear = G.meta.year;
      const built = d.build();
      if (!built) return null;
      built.id = d.id;
      /* ui.js already knows how to render a decision: it wants .headline and
         .choices[].label/.detail. Emit that shape rather than teaching the UI
         a second one. */
      built.headline = built.title;
      built.isWorld = true;
      if (d.holdQ != null && built.holdQ == null) built.holdQ = d.holdQ;   // round 38: the card's own hold rule reaches the UI
      return built;
    }
    return null;
  }

  // -- helpers the catalogue uses -------------------------------------------
  const worst = () => mine().slice().sort((a, b) => a.occupancy - b.occupancy)[0];
  const best  = () => mine().slice().sort((a, b) => b.currentValue - a.currentValue)[0];
  const anyMine = () => mine().length ? pick(mine()) : null;
  function cash(d) { GameState.balance.cash = fmt(GameState.balance.cash + d); }
  function pc(d)   { const b = GameState.board;
                     b.politicalCapital = Math.max(0, Math.min(b.maxCapital, b.politicalCapital + d)); }
  function attitude(id, d) { GameState._attCause = GameState._attCause || {};
                             if (GameState._decisionCtx) GameState._attCause[id] = GameState._decisionCtx;
                             const x = (GameState.board.directors || []).find(v => v.id === id);
                             if (x) x.attitude = Math.max(0, Math.min(10, x.attitude + d)); }
  /* One-off cash items. Decisions are answered DURING the turn, and runQuarter
     zeroes unusualItems when it starts, so an in-turn charge must be held
     until then (financials.js picks up _pendingUnusual). v1 wrote straight
     to pnl.unusualItems and every such charge was silently erased.
     unusualNow() is for consequences that run inside the quarter itself. */
  function unusual(d)    { GameState._pendingUnusual = fmt((GameState._pendingUnusual || 0) + d); }
  function unusualNow(d) { GameState.pnl.unusualItems = fmt((GameState.pnl.unusualItems || 0) + d); }


  // -- helpers for deck 2 --------------------------------------------------
  // what the player can spend: cash plus the unused credit line (revolver.js)
  const spend = () => (window.Revolver && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash;
  const RIVALS = [__LS("wex"), __LS("ren"), __LS("hal")];
  // faces shown with a decision in the inbox and the decision dialog
  const FACE = k => "assets/faces/" + k + __LS(".jpg");
  const CEO_FACE = r => FACE(__LS("ceo_") + r);
  const OWNFULL = k => { const O = (window.PROPERTIES_MASTER && PROPERTIES_MASTER.OWNERS) || {}; return (O[k] && O[k].name) || __LS("A rival"); };
  const staffFace = s => s && s.portrait ? "assets/staff/" + s.portrait : FACE(__LS("jenkins"));
  const OWN = k => { const O = (window.PROPERTIES_MASTER && PROPERTIES_MASTER.OWNERS) || {}; return (O[k] && O[k].short) || __LS("A rival"); };
  const arcPhase = () => (window.Arc && Arc.phase ? Arc.phase() : null);
  const priceToNav = () => { const n = GameState.ratios.navPerShare; return n > 0 ? GameState.company.sharePrice / n : 1; };
  const divYield = () => GameState.company.sharePrice > 0 ? GameState.company.dividendPerShare * 4 / GameState.company.sharePrice : 0;
  const tq = () => (GameState.meta.year - 1) * 4 + GameState.meta.quarter;

  /* A building for sale that the player could plausibly buy (deterministic,
     so when() and build() agree). */
  function inReach() {
    const c = GameState.balance.cash;
    return (GameState.propertyMarket || [])
      .filter(p => !p.underConstruction && (p.askingPrice || p.currentValue) >= 8 && (p.askingPrice || p.currentValue) <= c + 15)
      .sort((a, b) => (b.annualNOI / (b.askingPrice || b.currentValue)) - (a.annualNOI / (a.askingPrice || a.currentValue)))[0] || null;
  }
  /* Buy any building (market or rival) at a set price, through the normal
     purchase path so fees, news and the board's acquisition count all apply. */
  function buyAt(p, price) {
    const seller = p.owner && GameState.rivals && GameState.rivals[p.owner] ? p.owner : null;   // round 5: rivals get paid
    GameState.cityRivals = (GameState.cityRivals || []).filter(x => x !== p);
    if (GameState.propertyMarket.indexOf(p) === -1) GameState.propertyMarket.push(p);
    p.askingPrice = fmt(price); p.owner = null;
    const r = Properties.buyProperty(p.id);
    if (r.success) {
      GameState.board.acquisitionsThisYear = (GameState.board.acquisitionsThisYear || 0) + 1;
      if (seller && window.Rivals) Rivals.onDispose(seller, price);
    }
    return r.message;
  }
  function toRival(p, r, price) {
    const seller = p.owner && GameState.rivals && GameState.rivals[p.owner] ? p.owner : null;
    GameState.propertyMarket = GameState.propertyMarket.filter(x => x !== p);
    GameState.cityRivals = (GameState.cityRivals || []).filter(x => x !== p);
    p.owner = r; p.listedByOwner = false; p.askingPrice = null;
    GameState.cityRivals.push(p);
    if (window.Rivals && GameState.rivals) {                      // the money moves too
      const px = price || p.currentValue;
      if (seller) Rivals.onDispose(seller, px);
      Rivals.onAcquire(r, p, px);
    }
  }
  function rivalWith(n) {
    const c = {}; (GameState.cityRivals || []).forEach(p => { c[p.owner] = (c[p.owner] || 0) + 1; });
    const k = RIVALS.filter(r => (c[r] || 0) >= n).sort((a, b) => c[b] - c[a])[0];
    return k || null;
  }
  const starStaff = () => (GameState.staff || []).filter(s => s.skill >= 7 && (s.quartersEmployed || 0) >= 2)
                                                  .sort((a, b) => b.skill - a.skill)[0] || null;
  function skilled() {
    const g = id => window.Staff && Staff.getStaff ? Staff.getStaff(id) : null;
    return [g(__LS("cfo")), g(__LS("acquisitions"))].filter(s => s && s.skill >= 6).sort((a, b) => b.skill - a.skill)[0] || null;
  }
  function shortOfCash() {
    const c = GameState.balance.cash;
    const due = (GameState.debtTranches || []).filter(t => ((t.maturityYear - 1) * 4 + t.maturityQuarter) - tq() <= 4)
                                              .reduce((a, t) => a + t.amount, 0);
    return c < 12 || due > c;
  }
  const jvTarget = () => mine().filter(p => !p.jv && p.currentValue >= 30).sort((a, b) => b.currentValue - a.currentValue)[0] || null;
  function buyoutCandidate() {
    let best = null;
    mine().forEach(p => {
      if (!p.lease || p.lease.type === "residential") return;
      p.lease.positions.forEach(pos => {
        const t = GameState.tenants && GameState.tenants[pos.t];
        if (pos.vacant || !t || t.status !== "active" || pos.q < 8 || (window.Story && Story.protects && Story.protects(t.id))) return;
        if (!best || pos.share > best.pos.share) best = { p, pos, t };
      });
    });
    return best;
  }

  /* Delayed consequences of deck-2 choices. Runs inside the quarter, first
     thing in rollBackground, so its lines land in that quarter's inbox. */
  function consequences() {
    const out = [], G = GameState;
    if (G._inIndex && divYield() < 0.045) {
      G._inIndex = false; G.company.sharePrice = fmt(G.company.sharePrice * 0.95);
      out.push({ good: false, text: __LS("Removed from the Premium Yield REIT Index: your yield fell below 4.5% and index funds sold. Share price -5%.") });
    }
    if (G._contam) {
      const p = mine().find(x => x.id === G._contam.id);
      if (!p) G._contam = null;
      else if (rnd() < 0.07) {
        const f = fmt(p.currentValue * 0.12); unusualNow(-f); G._contam = null;
        out.push({ good: false, text: __L`The regulator found the leaking tank at ${p.name}. Cleanup order and fine: ${money(f)}.` });
      }
    }
    if (G._deferRepay && G._deferRepay.left > 0) {
      unusualNow(G._deferRepay.per); G._deferRepay.left -= 1;
      out.push({ good: true, text: __L`Tenants repaid ${money(G._deferRepay.per)} of deferred rent.` });
      if (G._deferRepay.left <= 0) G._deferRepay = null;
    }
    if (G._gary && G._gary.since && G.meta.quarter === 4 && rnd() < 0.10) {
      G._gary.since = null;                                  // only once
      attitude(__LS("petrova"), -2); attitude(__LS("hassan"), -1); G.company.sharePrice = fmt(G.company.sharePrice * 0.97);
      out.push({ good: false, text: __LS("An analyst found Gary's contract on page 212 of the proxy statement. Share price -3%. Petrova is asking about lake houses.") });
    }
    return out;
  }

  // ==========================================================================
  // THE DECISION CATALOGUE
  // Grounded in what actually happens to REITs. Sources noted per entry.
  // ==========================================================================
  const DECISIONS = [

    // ---- TENANT CREDIT ----------------------------------------------------
    {
      id: __LS("tenant_support_loan"), system: true,     // round 7: replaced by story.js "the tenant who keeps borrowing"
      validIn: [__LS("stable"), __LS("distress"), __LS("overheated"), __LS("crisis")],
      when: () => { const t = window.Tenants && Tenants.myWeakest(); return !!(t && t.coverage < 1.3); },
      build() {
        const t = Tenants.myWeakest();
        const rent = fmt((GameState.portfolio || []).reduce((a, p) =>
          a + (p.lease ? p.lease.positions.filter(x => x.t === t.id && !x.vacant)
                                     .reduce((b, x) => b + p.annualNOI * x.share, 0) : 0), 0));
        const loan = fmt(Math.max(1, rent * 1.5));
        return {
          title: __L`${t.name} asks you for a loan`,
          body: __L`<b>${t.name}</b> pays you <b>${money(rent)}/yr</b> — ${t.pct}% of your rent — and its rent coverage has fallen to <b>${t.coverage}x</b>. ` +
                __L`Its CFO says it cannot make the next payments without help and asks for <b>${money(loan)}</b> as a short-term facility.<br><br>` +
                __L`<i>This is the Medical Properties Trust sequence: lending to a tenant so it can keep paying you rent. It keeps the space let today, and puts a loan to a company that cannot pay onto your balance sheet.</i>`,
          choices: [
            { label: __L`Lend ${money(loan)}`,
              detail: __LS("Rent keeps coming. You now hold their credit risk twice — as landlord and as lender."),
              apply() { cash(-loan);
                        const g = GameState.tenants[t.id];
                        if (g) { g.coverage = fmt(g.coverage + 0.45); g.base = Math.max(g.base || 0, g.coverage); g.trend = 0; }
                        GameState._tenantLoans = fmt((GameState._tenantLoans || 0) + loan);
                        return __L`Lent ${money(loan)}. ${t.name} is back to ${g ? g.coverage : "?"}x — for now.`; } },
            { label: __LS("Refuse. Let them fail."),
              detail: __LS("They default. You take the vacancy now and re-let clean."),
              apply() { const line = Tenants.forceDefault(t.id);
                        return line ? line.text : __L`${t.name} failed.`; } },
          ]
        };
      }
    },
    {
      id: __LS("anchor_goes_dark"),
      validIn: [__LS("stable"), __LS("distress"), __LS("opportunity"), __LS("overheated")],
      when: () => bySector(__LS("retail")).length > 0,
      build() {
        const p = pick(bySector(__LS("retail")));
        return {
          title: __LS("Anchor bankruptcy triggers co-tenancy"),
          body: __L`The anchor at <b>${p.name}</b> filed and is closing. Co-tenancy clauses in the in-line leases have triggered: those tenants may now <b>reset their rent to roughly half</b> for about a year, or walk.<br><br>` +
                __L`<i>Standard co-tenancy terms in US retail leases. This is why anchor loss is a cliff, not a slope.</i>`,
          choices: [
            { label: __LS("Pay to backfill fast"),
              detail: __LS("Heavy tenant improvement money to land a replacement anchor this year."),
              apply() { const c = fmt(p.currentValue * 0.09); cash(-c); nudgeOcc(p, -0.08);
                        return __L`Spent ${money(c)} on TI and a broker. A replacement is signing — co-tenancy avoided.`; } },
            { label: __LS("Let the rent resets run"),
              detail: __LS("No cash out. In-line rents halve for a year and some tenants leave."),
              apply() { const d = nudgeNOI(p, -0.35); const pp = nudgeOcc(p, -0.15);
                        return __L`Rents reset across the centre — NOI ${money(d)}/yr, occupancy ${pp}pp.`; } },
          ]
        };
      }
    },

    // ---- STRUCTURAL / SECTOR ---------------------------------------------
    {
      id: __LS("wfh_structural"),
      validIn: [__LS("stable"), __LS("distress"), __LS("opportunity"), __LS("overheated")],
      when: () => bySector(__LS("office")).length > 0,
      build() {
        const p = pick(bySector(__LS("office")));
        return {
          title: __LS("Your office tenants want half the space"),
          body: __L`Two tenants at <b>${p.name}</b> are up for renewal and both want to cut their footprint by roughly half. Office attendance has settled far below pre-pandemic levels and the whole market is repricing commodity space.<br><br>` +
                __L`<i>US office occupancy has been running around 54% of pre-pandemic levels, with vacancy near 19% — and a sharp split between Class A and everything below it.</i>`,
          choices: [
            { label: __LS("Renew them small, keep the credit"),
              detail: __LS("Less rent, but the space stays occupied and the tenants stay solvent."),
              apply() { const d = nudgeNOI(p, -0.18); nudgeOcc(p, -0.04);
                        return __L`Renewed at reduced footprints — NOI ${money(d)}/yr, but no vacancy.`; } },
            { label: __LS("Hold out for full-floor tenants"),
              detail: __LS("Refuse the downsizing. If nobody bites, the floors go dark."),
              apply() { if (rnd() < 0.35) { const d = nudgeNOI(p, 0.05);
                          return __L`A full-floor tenant appeared — NOI +${money(d)}/yr. The gamble paid.`; }
                        const pp = nudgeOcc(p, -0.22);
                        return __L`They left. ${p.name} occupancy ${pp}pp and the floors sit empty.`; } },
          ]
        };
      }
    },
    {
      id: __LS("logistics_hub_arrives"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated")],
      when: () => bySector(__LS("industrial")).length > 0,
      build() {
        const p = pick(bySector(__LS("industrial")));
        return {
          title: __LS("A national operator is building its own hub"),
          body: __L`A major logistics company has bought land on the far side of Riverton and will build a one-million-square-foot automated facility. Your tenants at <b>${p.name}</b> will be able to lease newer, better-located space in about two years.<br><br>` +
                __L`<i>Purpose-built logistics supply is the single biggest driver of obsolescence in older industrial stock.</i>`,
          choices: [
            { label: __LS("Lock your tenants in now on long leases"),
              detail: __LS("Give rent concessions today to secure term before the new supply lands."),
              apply() { const d = nudgeNOI(p, -0.10); GameState._lockedIn = true;
                        return __L`Signed early renewals at ${money(d)}/yr below market — but they cannot leave.`; } },
            { label: __LS("Do nothing and ride the rents up first"),
              detail: __LS("Collect market rent now. Face the competition when it opens."),
              apply() { const d = nudgeNOI(p, 0.06);
                        GameState._pendingOversupply = { id: p.id, quarters: 8 };
                        return __L`NOI +${money(d)}/yr for now. The new facility opens in about two years.`; } },
          ]
        };
      }
    },
    {
      id: __LS("state_tax_poaching"),
      validIn: [__LS("stable"), __LS("distress"), __LS("overheated")],
      when: () => bySector(__LS("office")).length > 0 || bySector(__LS("industrial")).length > 0,
      build() {
        const pool = bySector(__LS("office")).concat(bySector(__LS("industrial")));
        const p = pick(pool);
        return {
          title: __LS("A neighbouring state is buying your tenants"),
          body: __L`A neighbouring state has announced relocation grants and a decade of property-tax abatement for employers who move. Two tenants at <b>${p.name}</b> have been approached directly.<br><br>` +
                __L`<i>Sun Belt states are projected to add roughly 11 million people over the next decade against about 475,000 everywhere else — incentive competition for employers is real and persistent.</i>`,
          choices: [
            { label: __LS("Match it out of your own pocket"),
              detail: __LS("Fund an abatement equivalent yourself to keep them."),
              apply() { const c = fmt(p.annualNOI * 0.8); cash(-c);
                        return __L`Paid ${money(c)} to keep both tenants. They signed five more years.`; } },
            { label: __LS("Lobby the city for a local abatement"),
              detail: __LS("Costs political capital, uncertain, but no cash."),
              apply() { pc(-2);
                        if (rnd() < 0.55) return __L`The city granted the abatement. Both tenants stayed.`;
                        const pp = nudgeOcc(p, -0.16);
                        return __L`The council declined. One tenant left — occupancy ${pp}pp.`; } },
            { label: __LS("Let them go"),
              detail: __LS("Take the vacancy and re-lease at market."),
              apply() { const pp = nudgeOcc(p, -0.20);
                        return __L`Both relocated. ${p.name} occupancy ${pp}pp.`; } },
          ]
        };
      }
    },
    {
      id: __LS("office_conversion_offer"),
      validIn: [__LS("stable"), __LS("distress"), __LS("opportunity")],
      when: () => bySector(__LS("office")).some(p => p.occupancy < 0.75),
      build() {
        const p = pick(bySector(__LS("office")).filter(x => x.occupancy < 0.75));
        const price = fmt(p.currentValue * 0.72);
        return {
          title: __LS("A residential developer wants your empty tower"),
          body: __L`A multifamily developer has offered <b>${money(price)}</b> for <b>${p.name}</b> — about 28% below your carrying value — to convert it to apartments. The city is offering conversion incentives.<br><br>` +
                __L`<i>Roughly 55,000 office-to-apartment conversions were planned in 2024, up 357% on 2021, as values fell far enough to make the maths work.</i>`,
          choices: [
            { label: __L`Sell at ${money(price)}`,
              detail: __LS("Crystallise the loss, free the capital, remove the vacancy problem."),
              apply() { Properties.handOver(p, __LS('none'));   // stays in the city
                        cash(price);
                        return __L`Sold ${p.name} for ${money(price)}. The loss is booked and the building is someone else's problem.`; } },
            { label: __LS("Refuse. It will lease eventually."),
              detail: __LS("Keep the asset and the vacancy."),
              apply() { attitude(__LS("chen"), -1);
                        return __L`You held. Chen thinks you are anchoring on the price you paid.`; } },
          ]
        };
      }
    },

    // ---- CAPITAL / BALANCE SHEET -----------------------------------------
    {
      id: __LS("sale_leaseback_offer"),
      validIn: [__LS("opportunity"), __LS("stable")],
      when: () => false,               // round 17: Harlow is the sale-and-leaseback story; this nameless one bolted onto an existing building
      build() {
        const size = fmt(28 + rnd() * 40);
        return {
          title: __LS("A sale-leaseback portfolio comes to market"),
          body: __L`An operator needs cash and will sell you <b>${money(size)}</b> of property and lease it straight back on a long term at an attractive yield. Their credit is weak — that is precisely why they are selling.<br><br>` +
                __L`<i>Sale-leaseback sellers are cash-hungry by definition, which is what makes the resulting tenant roster fragile.</i>`,
          choices: [
            { label: __LS("Buy the portfolio"),
              detail: __LS("High going-in yield, one weak tenant across several buildings."),
              apply() { if (GameState.balance.cash < size) return __LS("You could not fund it.");
                        cash(-size);
                        const p = anyMine();
                        if (p) { p.currentValue = fmt(p.currentValue + size); p.annualNOI = fmt(p.annualNOI + size * 0.092); }
                        GameState._weakTenantExposure = fmt((GameState._weakTenantExposure || 0) + size);
                        return __L`Acquired at a 9.2% going-in yield. Your exposure to one operator just grew by ${money(size)}.`; } },
            { label: __LS("Pass"),
              detail: __LS("The yield is compensation for credit risk you would rather not hold."),
              apply() { attitude(__LS("okafor"), 1); attitude(__LS("chen"), -1);
                        return __L`You passed. Okafor approved; Chen did not.`; } },
          ]
        };
      }
    },
    {
      id: __LS("refi_wall"),
      validIn: [__LS("distress"), __LS("crisis"), __LS("overheated")],
      when: () => (GameState.debtTranches || []).length > 0,
      build() {
        const t = (GameState.debtTranches || []).slice().sort((a,b) =>
          (a.quartersUntilMaturity||99) - (b.quartersUntilMaturity||99))[0];
        if (!t) return null;
        return {
          title: __LS("Your lender will not roll the loan"),
          body: __L`<b>${t.label}</b> matures soon and the bank has declined to extend on the current terms. They will refinance at a materially higher rate, or you find the money elsewhere.<br><br>` +
                __L`<i>Refinancing risk is the mechanism that actually kills leveraged REITs — not operations.</i>`,
          choices: [
            { label: __LS("Accept the repricing"),
              detail: __LS("Roll it, at a punitive spread."),
              apply() { t.rate = fmt(t.rate + 2.2); t.quartersUntilMaturity = 12; t.maturityYear = GameState.meta.year + 3; t.maturityQuarter = GameState.meta.quarter;   // round 18: the date must move too, or it matures on the old one
                        return __L`Rolled at ${t.rate}% — ${money(t.amount * 0.022)}/yr of extra interest.`; } },
            { label: __LS("Sell an asset to repay it"),
              detail: __LS("Forced seller, weak price, but the debt goes away."),
              apply() { const p = worst(); if (!p) return __LS("Nothing to sell.");
                        const px = fmt(p.currentValue * 0.88);
                        Properties.handOver(p, __LS('none'));   // stays in the city
                        cash(px);
                        return __L`Sold ${p.name} for ${money(px)} — 12% below carrying value. Everyone knew you had to sell.`; } },
          ]
        };
      }
    },
    {
      id: __LS("defer_impairment"),
      validIn: [__LS("distress"), __LS("crisis")],
      when: () => mine().some(p => p.occupancy < 0.70),
      build() {
        const p = pick(mine().filter(x => x.occupancy < 0.70));
        const hit = fmt(p.currentValue * 0.18);
        return {
          title: __LS("The auditors want a writedown"),
          body: __L`The valuers say <b>${p.name}</b> should be marked down by <b>${money(hit)}</b>. Your CFO points out the impairment test allows judgement about recoverability, and a credible leasing plan would support holding the carrying value another year.<br><br>` +
                __L`<i>Impairment timing is genuine management judgement. Deferring is legal and defensible. Doing it repeatedly is a pattern analysts eventually price in.</i>`,
          choices: [
            { label: __LS("Take the writedown now"),
              detail: __LS("Book the loss, clean the balance sheet, disappoint the board."),
              apply() { p.baseValue = fmt((p.baseValue || p.currentValue) - hit);
                        p.currentValue = fmt(p.currentValue - hit);
                        attitude(__LS("petrova"), -1); attitude(__LS("okafor"), 2);   // non-cash: value only
                        return __L`Marked ${p.name} down ${money(hit)}. Okafor respects it. The market will not.`; } },
            { label: __LS("Defer it — the leasing plan supports recovery"),
              detail: __LS("Carrying value holds. Analyst suspicion accumulates."),
              apply() { GameState._deferrals = (GameState._deferrals || 0) + 1;
                        attitude(__LS("petrova"), 1);
                        const n = GameState._deferrals;
                        return __L`Deferred. That is ${n} deferral${n>1?"s":""} now — Hartline has started asking about it.`; } },
          ]
        };
      }
    },

    // ---- OPPORTUNITY ------------------------------------------------------
    {
      id: __LS("distressed_seller"),
      validIn: [__LS("opportunity")],
      build() {
        const size = fmt(20 + rnd() * 30);
        return {
          title: __LS("A forced seller needs to close this quarter"),
          body: __L`A private owner is facing his own maturity and will sell a building worth about <b>${money(size)}</b> at roughly <b>18% below</b> market — but the money has to be wired this quarter.<br><br>` +
                __L`<i>Buying from distressed sellers at wide cap rates is how REITs make their best returns. It requires liquidity precisely when everyone else is short of it.</i>`,
          choices: [
            { label: __LS("Buy it"),
              detail: __LS("Requires the cash now."),
              apply() { const px = fmt(size * 0.82);
                        if (spend() < px) return __LS("You did not have the money. The moment passed.");
                        cash(-px);
                        const p = anyMine();
                        if (p) { p.currentValue = fmt(p.currentValue + size); p.baseValue = fmt((p.baseValue||p.currentValue) + size);
                                 p.annualNOI = fmt(p.annualNOI + size * 0.085); }
                        attitude(__LS("chen"), 2);
                        return __L`Bought ${money(size)} of property for ${money(px)}. Chen is delighted.`; } },
            { label: __LS("Pass — stay liquid"),
              detail: __LS("Cash has option value when the cycle turns."),
              apply() { attitude(__LS("okafor"), 1); attitude(__LS("chen"), -2);
                        return __L`You passed. Chen is furious; Okafor is not.`; } },
          ]
        };
      }
    },
    {
      id: __LS("data_centre_interest"),
      validIn: [__LS("opportunity"), __LS("stable")],
      when: () => bySector(__LS("industrial")).length > 0,
      build() {
        const p = pick(bySector(__LS("industrial")));
        const premium = fmt(p.currentValue * 1.45);
        return {
          title: __LS("A data-centre developer wants your site"),
          body: __L`A hyperscale developer has identified <b>${p.name}</b> for its power capacity and fibre access. They will pay <b>${money(premium)}</b> — a 45% premium — but need vacant possession, which means terminating your tenant's lease early.<br><br>` +
                __L`<i>Data centres are the most aggressively bid property type in the market, and power access is the binding constraint.</i>`,
          choices: [
            { label: __LS("Take the premium, buy out the lease"),
              detail: __LS("Pay the tenant to leave, then sell well above carrying value."),
              apply() { const buyout = fmt(p.annualNOI * 1.2);
                        Properties.handOver(p, __LS('none'));   // stays in the city
                        cash(premium - buyout); attitude(__LS("petrova"), 2);
                        return __L`Sold for ${money(premium)} less ${money(buyout)} of lease buyout. A clean gain.`; } },
            { label: __LS("Keep the income"),
              detail: __LS("A reliable industrial tenant is worth more than a one-off gain."),
              apply() { return __L`You kept ${p.name}. The developer bought the site next door instead.`; } },
          ]
        };
      }
    },

    // ---- GOVERNANCE / REPUTATION -----------------------------------------
    {
      id: __LS("short_report"),
      validIn: [__LS("distress"), __LS("crisis"), __LS("overheated")],
      build() {
        return {
          title: __LS("A short seller has published on you"), face: FACE(__LS("journalist")), from: __LS("The financial press"),
          body: __L`A research firm has published a report alleging your carrying values are stale and your tenant credit is weaker than disclosed. The stock is down sharply on the day and journalists are calling.<br><br>` +
                __L`<i>Short reports on REITs almost always attack the same two things: valuation judgement and tenant quality.</i>`,
          choices: [
            { label: __LS("Rebut line by line, publicly"),
              detail: __LS("Costs political capital and management time. Usually works if the numbers hold."),
              apply() { pc(-2);
                        const clean = (GameState._deferrals || 0) < 2;
                        if (clean) { GameState.company.sharePrice = fmt(GameState.company.sharePrice * 1.04);
                                     return __L`Your disclosure held up. The report was picked apart and the stock recovered.`; }
                        GameState.company.sharePrice = fmt(GameState.company.sharePrice * 0.92);
                        return __L`The rebuttal drew attention to your deferred impairments. It went worse than saying nothing.`; } },
            { label: __LS("Say nothing and keep operating"),
              detail: __LS("No engagement. The story runs its course either way."),
              apply() { GameState.company.sharePrice = fmt(GameState.company.sharePrice * 0.96);
                        attitude(__LS("petrova"), -2);
                        return __L`No comment. The stock drifted lower and Petrova fielded the calls.`; } },
          ]
        };
      }
    },
    {
      id: __LS("green_retrofit_mandate"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated")],
      when: () => mine().length > 2,
      build() {
        const cost = fmt(mine().reduce((s, p) => s + p.currentValue, 0) * 0.02);
        return {
          title: __LS("The city passes a building-emissions ordinance"),
          body: __L`Buildings above a size threshold must meet emissions limits within four years or pay penalties. Compliance across your portfolio is estimated at <b>${money(cost)}</b>.<br><br>` +
                __L`<i>Local emissions ordinances now bind in several major US markets and are priced into institutional bids.</i>`,
          choices: [
            { label: __LS("Retrofit now, in one programme"),
              detail: __LS("Expensive immediately, cheaper than doing it late, and tenants pay more for compliant space."),
              apply() { cash(-cost); mine().forEach(p => nudgeNOI(p, 0.02));
                        attitude(__LS("hassan"), 2);
                        return __L`Spent ${money(cost)}. Rents firmed across the portfolio and Hassan is pleased.`; } },
            { label: __LS("Do the minimum and pay penalties"),
              detail: __LS("Preserve cash now. A recurring drag later."),
              apply() { GameState._penaltyPerQuarter = fmt((GameState._penaltyPerQuarter || 0) + cost * 0.02);
                        return __L`Deferred. Penalties of about ${money(cost*0.02)}/quarter begin once the deadline passes.`; } },
          ]
        };
      }
    },

    // ======================================================================
    // DECK 2 (design doc B.1f). Each card has an eligibility rule and one
    // dry line in italics. The satire is in what people say, never in a
    // verdict from the game.
    // ======================================================================

    // ---- RIVALS ------------------------------------------------------------
    {
      id: __LS("bidding_war"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress")],
      when: () => !!inReach(),
      build() {
        const p = inReach(), r = window.Rivals && GameState.rivals ? Rivals.wantsWho(p) : pick(RIVALS), ask = p.askingPrice || p.currentValue;
        const hi = fmt(ask * 1.06);
        return {
          title: __L`${OWN(r)} wants the same building`, face: CEO_FACE(r), from: OWNFULL(r),
          body: __L`${OWN(r)} has bid for <b>${p.name}</b> (asking ${money(ask)}). The seller takes the first firm offer this quarter.<br><br>` +
                __L`<i>${OWN(r)}'s CEO told the press he "doesn't lose deals". He has lost four this year.</i>`,
          choices: [
            { label: __L`Pre-empt: offer ${money(hi)} (+6%)`,
              detail: __LS("Yours today. You paid up, and everyone saw."),
              check: () => spend() >= hi * 1.03, checkMsg: __L`Need about ${money(hi * 1.03)} cash`,
              apply() { const m = buyAt(p, hi); attitude(__LS("chen"), 1); return m; } },
            { label: __LS("Walk away"),
              detail: __L`${OWN(r)} gets it, and gets bigger.`,
              apply() { toRival(p, r, ask); return __L`${OWN(r)} bought ${p.name}.`; } },
            { label: __L`Tell the seller about ${OWN(r)}'s financing`,
              detail: __LS("Their lender is nervous. A quiet word and the seller takes your offer at asking. Words travel."),
              costType: __LS("capital"), cost: 1,
              check: () => spend() >= ask * 1.03, checkMsg: __L`Need about ${money(ask * 1.03)} cash`,
              apply() { pc(-1); const m = buyAt(p, ask);
                        if (rnd() < 0.25) { attitude(__LS("petrova"), -2); attitude(__LS("hassan"), -1);
                          return m + __L` It leaked. Petrova spent a morning explaining "market colour" to a journalist.`; }
                        return m + __LS(" Nobody will ever know. Probably."); } },
          ]
        };
      }
    },
    {
      id: __LS("staff_poached"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      when: () => !!starStaff(),
      build() {
        const s = starStaff(), r = pick(RIVALS);
        const grant = fmt(s.salary * 3), shares = fmt(grant / Math.max(0.5, GameState.company.sharePrice));
        return {
          title: __L`${OWN(r)} wants your ${s.title}`, face: CEO_FACE(r), from: OWNFULL(r),
          body: __L`${OWN(r)} has offered <b>${s.name}</b>, your ${s.title}, 40% more money. ${s.name.split(" ")[0]} is "keeping an open mind".<br><br>` +
                __L`<i>That is what people say after they have said yes.</i>`,
          choices: [
            { label: __LS("Match it (+40% salary)"),
              detail: __L`${money(s.salary)} a quarter becomes ${money(s.salary * 1.4)}. For ever.`,
              apply() { s.salary = fmt(s.salary * 1.4); return __L`${s.name} stays, at ${money(s.salary)} a quarter.`; } },
            { label: __L`Retention shares (${shares}M new shares)`,
              detail: __LS("Shares that vest only if they stay. Cheaper in cash, a little dilution."),
              apply() { GameState.company.sharesOutstanding = fmt(GameState.company.sharesOutstanding + shares);
                        attitude(__LS("petrova"), -1);
                        return __L`${s.name} stays, holding ${shares}M shares that vest in three years.`; } },
            { label: __LS("Let them go"),
              detail: __L`${OWN(r)} gets a good ${s.title}. You get the vacancy.`,
              apply() { GameState.staff = GameState.staff.filter(x => x !== s);
                        // round 5: they really do join the rival
                        const rv = GameState.rivals && GameState.rivals[r];
                        if (rv) { rv.staff = rv.staff.filter(x => x.role !== s.roleId).concat([{ role: s.roleId, title: s.title, name: s.name, portrait: s.portrait, skill: s.skill, stars: s.stars }]); }
                        return __L`${s.name} left for ${OWN(r)}. The farewell card was signed by nine people and a plant.`; } },
          ]
        };
      }
    },
    {
      id: __LS("activist"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      // activists hunt laggards: cheap against NAV AND cheaper than the rivals
      when: () => GameState.meta.year >= 3 && priceToNav() < 0.8 && !(window.Directors && Directors.has(__LS("activist"))) &&
                  priceToNav() < ((window.Rivals && GameState.rivals && Rivals.pnavAvg) ? Rivals.pnavAvg() : 0.9) - 0.1,
      build() {
        const pnav = Math.round(priceToNav() * 100);
        const bbShares = fmt(GameState.company.sharesOutstanding * 0.05);
        const bbCost = fmt(bbShares * GameState.company.sharePrice);
        return {
          title: __LS("An activist fund has bought 5% of you"), face: FACE(__LS("activist")), from: __LS("Sterling Park Capital"),
          body: __L`Sterling Park Capital owns 5% and has published a letter: your shares trade at <b>${pnav}% of NAV</b> and "management appears to be the discount". They want a board seat, a buyback, or both.<br><br>` +
                __L`<i>The letter is 41 pages long. Page 3 is a photo of your car.</i>`,
          choices: [
            { label: __LS("Give them a board seat"),
              detail: __L`Director Marlowe joins: a 6th vote, grumpy from day one (mood 3.5/10), always has a demand, wants your price / NAV up to the rivals' level (${Math.round(Directors.actWant() * 100)}% now, you are at ${pnav}%) and your return ahead of theirs. Board fees +$0.3M a year. Petrova +1.`,
              apply() { attitude(__LS("petrova"), 1);
                        return Directors.addActivist() + __LS(" Board meetings now run forty minutes longer."); } },
            { label: __L`Buy back 5% of shares (${money(bbCost)})`,
              detail: __LS("Shrinks the discount. Spends cash you might want later."),
              check: () => spend() >= bbCost, checkMsg: __L`Need ${money(bbCost)} cash`,
              apply() { cash(-bbCost); GameState.company.sharesOutstanding = fmt(GameState.company.sharesOutstanding - bbShares);
                        GameState.company.sharePrice = fmt(GameState.company.sharePrice * 1.03);
                        attitude(__LS("petrova"), 2); attitude(__LS("okafor"), -1);
                        return __L`Bought back ${bbShares}M shares. Sterling Park called it "a start".`; } },
            { label: __LS("Fight them"),
              detail: __LS("2 political capital to rally the other shareholders. 55% chance they sell out. Lose, and Marlowe gets the seat anyway, already annoyed (and Williams −1)."),
              costType: __LS("capital"), cost: 2,
              apply() { pc(-2);
                        if (rnd() < 0.55) { GameState.company.sharePrice = fmt(GameState.company.sharePrice * 0.98);
                          return __LS("Shareholders backed you. Sterling Park sold out quietly and at a loss."); }
                        attitude(__LS("williams"), -1); const msg = Directors.addActivist();
                        Directors.remember(__LS("activist"), -1, __LS("you fought his fund in public"));
                        return __LS("You lost the vote. ") + msg + __LS(" He has not forgotten the fight."); } },
          ]
        };
      }
    },
    {
      id: __LS("rival_distress"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      // round 5: a rival in real trouble (its own books), or the crisis with a big rival
      when: () => { const d = window.Rivals && GameState.rivals ? Rivals.distressed() : null;
                    return (d && Rivals.bldg(d).length >= 2) || ((arcPhase() === "crisis" || arcPhase() === "recovery") && !!rivalWith(3)); },
      build() {
        const d = window.Rivals && GameState.rivals ? Rivals.distressed() : null;
        const r = d && Rivals.bldg(d).length >= 2 ? d : rivalWith(3);
        // the three smallest: what a stressed owner sells first to raise cash fast
        const three = GameState.cityRivals.filter(p => p.owner === r).sort((a, b) => a.currentValue - b.currentValue).slice(0, 3);
        const val = fmt(three.reduce((a, p) => a + p.currentValue, 0)), all = fmt(val * 0.85);
        const best = three.slice().sort((a, b) => (b.annualNOI / b.currentValue) - (a.annualNOI / a.currentValue))[0];
        const one = fmt(best.currentValue * 0.85);
        const other = pick(RIVALS.filter(x => x !== r));
        return {
          title: __L`${OWN(r)} has to sell, this quarter`, face: CEO_FACE(r), from: OWNFULL(r),
          body: __L`${OWN(r)}'s lenders want cash. It offers <b>${three.map(p => p.name).join(", ")}</b> (worth ${money(val)}) at <b>85% of value</b>, all three or one, closing this quarter.<br><br>` +
                __L`<i>The press release calls it "portfolio optimisation". Their CFO's profile now says "open to new challenges".</i>`,
          choices: [
            { label: __L`Buy all three (${money(all)})`,
              detail: __LS("The cheapest property you will ever buy. Needs the cash now."),
              check: () => spend() >= all * 1.03, checkMsg: __L`Need about ${money(all * 1.03)} cash`,
              apply() { const got = three.filter(p => { buyAt(p, fmt(p.currentValue * 0.85)); return GameState.portfolio.indexOf(p) > -1; });
                        three.filter(p => got.indexOf(p) === -1).forEach(p => toRival(p, other));
                        attitude(__LS("chen"), 2); attitude(__LS("okafor"), -1);
                        return __L`Bought ${got.length} building${got.length === 1 ? "" : "s"} from ${OWN(r)} at 85% of value.`; } },
            { label: __L`Take the best one: ${best.name} (${money(one)})`,
              detail: __LS("The highest-yielding of the three."),
              check: () => spend() >= one * 1.03, checkMsg: __L`Need about ${money(one * 1.03)} cash`,
              apply() { const m = buyAt(best, one); three.filter(p => p !== best).forEach(p => toRival(p, other, fmt(p.currentValue * 0.85))); attitude(__LS("chen"), 1);
                        return m + __L` ${OWN(other)} took the other two.`; } },
            { label: __LS("Pass"),
              detail: __L`${OWN(other)} buys them instead.`,
              apply() { three.forEach(p => toRival(p, other, fmt(p.currentValue * 0.85))); attitude(__LS("chen"), -2);
                        return __L`${OWN(other)} bought all three. Chen watched it happen.`; } },
          ]
        };
      }
    },

    // ---- CAPITAL MARKETS -------------------------------------------------
    {
      id: __LS("index_inclusion"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress")],
      when: () => !GameState._inIndex && divYield() >= 0.055 && (GameState.ratios.dividendCoverage || 0) >= 1.0,
      build() {
        const y = (divYield() * 100).toFixed(1);
        const n = fmt(GameState.company.sharesOutstanding * 0.08);
        const px = fmt(GameState.company.sharePrice * 1.03), raise = fmt(n * px);
        return {
          title: __LS("You are joining a high-yield REIT index"),
          body: __L`Your dividend yield of <b>${y}%</b> gets you into the Riverton Premium Yield REIT Index. Index funds must buy about 4% of your shares on the effective date. <b>Stay above a 4.5% yield or you are removed, and they sell.</b><br><br>` +
                __L`<i>The index committee has never seen one of your buildings. It has seen your dividend.</i>`,
          choices: [
            { label: __L`Sell them new shares (${n}M at ${money(px).replace("M", "")})`,
              detail: __L`Raise ${money(raise)} into guaranteed demand, at a premium. No price drop this time.`,
              apply() { GameState._inIndex = true; cash(raise);
                        GameState.company.sharesOutstanding = fmt(GameState.company.sharesOutstanding + n); attitude(__LS("petrova"), -1);
                        return __L`Raised ${money(raise)} from index funds. They did not ask any questions. They never do.`; } },
            { label: __LS("Let the price run"),
              detail: __LS("Share price +5% as the funds buy."),
              apply() { GameState._inIndex = true; GameState.company.sharePrice = fmt(GameState.company.sharePrice * 1.05); attitude(__LS("petrova"), 1);
                        return __LS("Included. The stock rose 5% on the day, for reasons unrelated to anything you did."); } },
          ]
        };
      }
    },
    {
      id: __LS("rating_watch"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      when: () => (GameState.ratios.debtToAssets || 0) > 0.48 || ((GameState.ratios.interestCoverage || 9) < 2.0 && GameState.debtTranches.length > 0),
      build() {
        const w = worst(), largest = GameState.debtTranches.slice().sort((a, b) => b.amount - a.amount)[0];
        const n = fmt(GameState.company.sharesOutstanding * 0.12), px = fmt(GameState.company.sharePrice * 0.93), raise = fmt(n * px);
        return {
          title: __LS("The rating agency has put you on negative watch"),
          body: __L`Leverage is ${Math.round((GameState.ratios.debtToAssets || 0) * 100)}% of assets and interest cover ${(GameState.ratios.interestCoverage || 0).toFixed(1)}x. Your rating (<b>${GameState.credit.rating}</b>) will be cut unless you show a plan this quarter.<br><br>` +
                __L`<i>The analyst covers 140 companies. Your call is booked for eleven minutes.</i>`,
          choices: [
            { label: __L`Sell ${w ? w.name : __LS("a building")} and repay debt`,
              detail: __LS("Your weakest building goes; the proceeds pay down your largest loan."),
              check: () => !!w && !!largest, checkMsg: __LS("Nothing to sell or repay"),
              apply() { const r = Properties.sellProperty(w.id); if (!r.success) return r.message;
                        const pay = Math.min(largest.amount, fmt(r.salePrice * 0.95));
                        largest.amount = fmt(largest.amount - pay); cash(-pay);
                        GameState.debtTranches = GameState.debtTranches.filter(t => t.amount > 0.05);
                        attitude(__LS("okafor"), 2); return __L`${r.message} Repaid ${money(pay)} of debt. The agency noted your "constructive engagement".`; } },
            { label: __L`Issue shares (${n}M at a 7% discount)`,
              detail: __L`Raise ${money(raise)}. The price falls about 6%.`,
              apply() { cash(raise); GameState.company.sharesOutstanding = fmt(GameState.company.sharesOutstanding + n);
                        GameState.company.sharePrice = fmt(GameState.company.sharePrice * 0.94);
                        attitude(__LS("petrova"), -2); attitude(__LS("okafor"), 1);
                        return __L`Raised ${money(raise)}. The rating holds. Petrova does not.`; } },
            { label: __LS("Accept the downgrade"),
              detail: __LS("One notch down now, and no upgrade for a year whatever you do. New debt costs more."),
              apply() { const order = [__LS("AAA"),__LS("AA"),"A",__LS("BBB"),__LS("BB"),"B",__LS("CCC")];
                        const i = Math.min(6, order.indexOf(GameState.credit.rating) + 1);
                        GameState.credit.rating = order[i]; GameState.credit.upgradeLockQ = 4; attitude(__LS("okafor"), -2);
                        return __L`Downgraded to ${order[i]}. The agency's press release used the word "headwinds" six times.`; } },
          ]
        };
      }
    },
    {
      id: __LS("scrip_dividend"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      // round 38: only in a real crisis, and only when the dividend is not covered
      when: () => GameState.company.dividendPerShare > 0 && !(GameState._scripQ > 0) &&
                  window.Arc && Arc.phase && [__LS("crisis"), __LS("aftershock")].indexOf(Arc.phase()) >= 0 &&
                  (GameState.ratios.dividendCoverage || 9) < 1,
      build() {
        const cfo = window.Staff && Staff.getStaff && Staff.getStaff(__LS("cfo"));
        const who = cfo ? cfo.name : __LS("Jenkins");
        const d = GameState.company.dividendPerShare;
        return {
          title: __LS("Pay the dividend in shares?"), face: cfo ? staffFace(cfo) : FACE(__LS("jenkins")),
          from: cfo ? cfo.name + __LS(", CFO") : __LS("Jenkins, Chief of Staff"),
          body: __L`${who}: "We are paying out more than we earn. REITs did this in 2009: pay 90% of the dividend in new shares for a year. The dividend per share stays at $${d.toFixed(2)}. It just is not cash."<br><br>` +
                __L`<i>"Technically," ${who.split(" ")[0]} adds, "it is still a dividend. Please do not ask what technically means."</i>`,
          choices: [
            { label: __LS("Pay 90% in shares for a year"),
              detail: __LS("Keeps the cash. The headline dividend never changes. The share count rises every quarter."),
              apply() { GameState._scripQ = 4; attitude(__LS("petrova"), -2);
                        return __LS("Scrip dividend for four quarters. Williams checked the dividend per share, saw it unchanged, and went back to lunch."); } },
            { label: __LS("Cut the dividend in half"),
              detail: __LS("Honest and immediate. Williams will take it personally."),
              apply() { Financials.setDividend(fmt(d * 0.5)); attitude(__LS("okafor"), 1);
                        return __L`Dividend cut to $${fmt(d * 0.5).toFixed(2)}.`; } },
            { label: __LS("Keep paying cash"),
              detail: __LS("Nothing changes, including the hole."),
              apply() { attitude(__LS("okafor"), -1); return __LS("Cash dividend maintained. Okafor asked for the cash-flow forecast. Twice."); } },
          ]
        };
      }
    },

    // ---- TENANTS AND BUILDINGS -------------------------------------------
    {
      id: __LS("tenant_buyout"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      when: () => !!buyoutCandidate(),
      build() {
        const { p, pos, t } = buyoutCandidate();
        const rent = fmt(p.annualNOI * pos.share), fee = fmt(rent * 1.5), yrs = Math.round(pos.q / 4);
        return {
          title: __L`${t.name} wants to buy its way out`,
          body: __L`${t.name} pays <b>${money(rent)}/yr</b> at ${p.name} with ${yrs} years left. It offers <b>${money(fee)}</b>, eighteen months of rent, to leave now.<br><br>` +
                __L`<i>Their letter says the space "no longer aligns with our journey". The journey is to a cheaper building across the river.</i>`,
          choices: [
            { label: __L`Take ${money(fee)} and re-let`,
              detail: __LS("Cash today, a vacancy to fill."),
              apply() { cash(fee); Tenants.release(p, t.id); return __L`${t.name} paid ${money(fee)} and left ${p.name}.`; } },
            { label: __LS("Refuse. A lease is a lease."),
              detail: __LS("They stay and pay. They will not enjoy it."),
              apply() { return __L`${t.name} stays. Their Christmas card this year is just a signature.`; } },
            { label: __LS("Blend and extend"),
              detail: __LS("Cut their rent 10% for five more years on the lease."),
              apply() { p.annualNOI = fmt(p.annualNOI - rent * 0.10); pos.q += 20;
                        return __L`${t.name} signs five more years at 10% less. Longer income, lower income.`; } },
          ]
        };
      }
    },
    {
      id: __LS("tax_reassessment"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      when: () => mine().length >= 2,
      build() {
        const ps = mine().slice(0, Math.min(3, mine().length)), p0 = ps[0];
        const hit = fmt(ps.reduce((a, p) => a + p.annualNOI * 0.04, 0));
        const odds = 0.55 + (window.Staff && Staff.hasRole && Staff.hasRole(__LS("asset")) ? 0.2 : 0);
        return {
          title: __LS("The county has reassessed your buildings"),
          body: __L`Property tax assessments on <b>${ps.map(p => p.name).join(", ")}</b> are up 20%. If it stands, NOI falls about <b>${money(hit)}/yr</b>.<br><br>` +
                __L`<i>The assessor valued ${p0.name} using a comparable sale of a building twice its size. The form has no box for that.</i>`,
          choices: [
            { label: __LS("Appeal ($0.3M in fees)"),
              detail: __L`Usually works${odds > 0.6 ? __LS(", and your Asset Manager has done this before") : ""}.`,
              apply() { cash(-0.3);
                        if (rnd() < odds) return __LS("Appeal won. The assessor has been asked to use buildings of the same size.");
                        ps.forEach(p => nudgeNOI(p, -0.04)); return __L`Appeal lost. NOI down ${money(hit)}/yr and $0.3M in fees.`; } },
            { label: __LS("Accept it"),
              detail: __LS("No fees. The tax rises."),
              apply() { ps.forEach(p => nudgeNOI(p, -0.04)); return __L`Accepted. NOI down ${money(hit)}/yr.`; } },
            { label: __LS("Have a word with the county board"),
              detail: __LS("Political capital, spent locally."),
              costType: __LS("capital"), cost: 1,
              apply() { pc(-1);
                        if (rnd() < 0.15) { attitude(__LS("hassan"), -1); return __LS("Reassessment withdrawn. The local paper noticed the timing."); }
                        return __LS("The reassessment was withdrawn for \"clerical reasons\"."); } },
          ]
        };
      }
    },
    {
      id: __LS("contamination"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      when: () => bySector(__LS("industrial")).length > 0 && !GameState._contam,
      build() {
        const p = pick(bySector(__LS("industrial"))), c = fmt(p.currentValue * 0.06), sale = fmt(p.currentValue * 0.8);
        return {
          title: __L`Contamination found at ${p.name}`,
          body: __L`A routine survey found an old fuel tank leaking under <b>${p.name}</b>. Cleanup is about <b>${money(c)}</b>.<br><br>` +
                __L`<i>The previous owner's disclosure said "no known issues". He was right: nobody had looked.</i>`,
          choices: [
            { label: __L`Clean it up (${money(c)})`,
              detail: __LS("Expensive, final."),
              apply() { cash(-c); attitude(__LS("hassan"), 1); return __L`Cleaned up for ${money(c)}. The regulator sent a letter saying nothing, which is the good outcome.`; } },
            { label: __L`Sell as-is (${money(sale)}, 20% off)`,
              detail: __LS("Somebody else's fuel tank now."),
              apply() { cash(sale); Properties.handOver(p, __LS("none"));
                        return __L`Sold ${p.name} for ${money(sale)}. The buyer's survey will be more thorough than yours.`; } },
            { label: __LS("Leave it for now"),
              detail: __LS("No cost today. The regulator may find it first."),
              apply() { GameState._contam = { id: p.id, name: p.name };
                        return __L`Noted, filed, not mentioned. ${p.name} keeps operating.`; } },
          ]
        };
      }
    },
    {
      id: __LS("building_fire"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      when: () => mine().length > 1,
      build() {
        const p = anyMine(), ded = fmt(Math.max(0.3, p.currentValue * 0.02)), up = fmt(p.currentValue * 0.12), site = fmt(p.currentValue * 0.92);
        return {
          title: __L`Fire at ${p.name}`,
          body: __L`An electrical fire has closed <b>${p.name}</b>. Insurance covers the rebuild and the lost rent, less a <b>${money(ded)}</b> deductible.<br><br>` +
                __L`<i>The fire marshal found the cause in an hour. The insurer will need eighteen months to agree with him.</i>`,
          choices: [
            { label: __L`Rebuild as it was (${money(ded)})`,
              detail: __LS("Back as before. A few tenants will not come back."),
              apply() { cash(-ded); const d = nudgeOcc(p, -0.05); return __L`Rebuilt. Occupancy ${d}pp.`; } },
            { label: __L`Rebuild better (${money(ded + up)})`,
              detail: __LS("Spend more while the walls are open: NOI +10%, value +12%."),
              check: () => spend() >= ded + up, checkMsg: __L`Need ${money(ded + up)} cash`,
              apply() { cash(-(ded + up)); nudgeNOI(p, 0.10);
                        p.baseValue = fmt((p.baseValue || p.currentValue) * 1.12); p.currentValue = fmt(p.currentValue * 1.12);
                        return __L`${p.name} reopens better than before. The insurer is still not sure what happened.`; } },
            { label: __L`Take the payout and sell the site (${money(site)})`,
              detail: __LS("Cash now. One fewer building."),
              apply() { cash(site); Properties.handOver(p, __LS("none")); return __L`Took ${money(site)} for ${p.name}'s insurance and land.`; } },
          ]
        };
      }
    },
    {
      id: __LS("rent_control"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      when: () => bySector(__LS("multifamily")).length > 0 && !GameState._rentControl,
      build() {
        const mf = bySector(__LS("multifamily"));
        const passes = () => { GameState._rentControl = true; mf.forEach(p => nudgeNOI(p, -0.05)); };
        return {
          title: __LS("Rent control is on the ballot"),
          body: __L`A ballot measure would cap apartment rent increases at 3% a year. It hits <b>${mf.map(p => p.name).join(", ")}</b>.<br><br>` +
                __L`<i>Both campaigns hired the same consultant. He bills each for "message discipline".</i>`,
          choices: [
            { label: __LS("Fund the No campaign ($0.8M)"),
              detail: __LS("Usually enough to win."),
              apply() { cash(-0.8);
                        if (rnd() < 0.65) return __LS("The measure failed. The consultant is available for the next one.");
                        passes(); return __LS("It passed anyway. Apartment NOI -5%. The consultant sent an invoice and his condolences."); } },
            { label: __LS("Stay out of it"),
              detail: __LS("Save the money. Roughly even odds."),
              apply() { if (rnd() < 0.45) { passes(); return __LS("It passed. Apartment NOI -5%."); }
                        return __LS("It failed without you. Nobody thanked you for your restraint."); } },
          ]
        };
      }
    },
    {
      id: __LS("rent_deferral"),
      validIn: [__LS("distress"), __LS("crisis"), __LS("stable"), __LS("overheated")],
      when: () => (GameState.market.cycle === "recession" || arcPhase() === "crisis") && mine().length > 0 && !GameState._deferRepay,
      build() {
        const qNOI = fmt(mine().reduce((a, p) => a + p.annualNOI, 0) / 4), owed = fmt(qNOI * 0.25);
        return {
          title: __LS("Tenants ask to defer rent"),
          body: __L`Tenants paying about a quarter of your rent ask to defer <b>three months</b> and repay over the next year. That is <b>${money(owed)}</b> of rent, later.<br><br>` +
                __L`<i>One request came from a tenant whose CEO just bought a boat. It is, his CFO says, a "working boat".</i>`,
          choices: [
            { label: __L`Grant it (${money(owed)} now, repaid over a year)`,
              detail: __LS("Keeps tenants alive through the trough. Your cash dips now."),
              apply() { unusual(-owed); GameState._deferRepay = { per: fmt(owed / 4), left: 4 }; attitude(__LS("hassan"), 1);
                        return __L`Deferred ${money(owed)}. Repayments start next quarter.`; } },
            { label: __LS("Refuse"),
              detail: __LS("Rent is due. Some tenants will not survive it."),
              apply() { const t = Tenants.myWeakest(); const line = t ? Tenants.forceDefault(t.id) : null;
                        return line ? __LS("Refused. ") + line.text : __LS("Refused. Everyone paid, eventually."); } },
          ]
        };
      }
    },
    {
      id: __LS("upzoning"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated")],
      when: () => mine().some(p => p.location !== "tier1" && !p.underConstruction),
      build() {
        const p = pick(mine().filter(x => x.location !== "tier1"));
        const offer = fmt(p.currentValue * 1.3), cost = fmt(p.currentValue * 0.4);
        return {
          title: __L`The city has upzoned ${p.name}'s block`,
          body: __L`The block around <b>${p.name}</b> can now take a building three times the size. A developer offers <b>${money(offer)}</b> (130% of value). Redeveloping it yourself costs about <b>${money(cost)}</b> and takes a year.<br><br>` +
                __L`<i>The planning report calls it "transit-oriented". The nearest bus runs twice a day.</i>`,
          choices: [
            { label: __L`Redevelop it yourself (${money(cost)}, a year offline)`,
              detail: __LS("No rent for four quarters, then roughly twice the building."),
              check: () => spend() >= cost, checkMsg: __L`Need ${money(cost)} cash`,
              apply() { cash(-cost); p.preRedevNOI = p.annualNOI; p.preRedevValue = p.currentValue;
                        p.underConstruction = true; p.constructionType = __LS("redevelopment"); p.constructionQuartersLeft = 4;
                        attitude(__LS("chen"), 2); return __L`${p.name} closes for redevelopment. Back in a year.`; } },
            { label: __L`Sell to the developer (${money(offer)})`,
              detail: __LS("Take the premium and let someone else pour concrete."),
              apply() { cash(offer); Properties.handOver(p, __LS("none")); return __L`Sold ${p.name} for ${money(offer)}.`; } },
            { label: __LS("Hold"),
              detail: __LS("The zoning stays with the land. Value +8%."),
              apply() { p.baseValue = fmt((p.baseValue || p.currentValue) * 1.08); p.currentValue = fmt(p.currentValue * 1.08);
                        return __L`${p.name} is worth 8% more for doing nothing. Real estate.`; } },
          ]
        };
      }
    },
    {
      id: __LS("jv_partner"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress"), __LS("crisis")],
      when: () => !!jvTarget() && (shortOfCash() || (skilled() && GameState.balance.cash < 25)),
      build() {
        const p = jvTarget(), who = skilled();
        const full = who && who.skill >= 7;
        const price = fmt(p.currentValue * 0.49 * (full ? 1.0 : 0.92));
        const from = who ? `${who.name}, ${who.title}` : __LS("Jenkins, Chief of Staff");
        return {
          title: __L`A sovereign fund wants half of ${p.name}`, face: who ? staffFace(who) : FACE(__LS("jenkins")),
          from,
          body: __L`${from.split(",")[0]}: "The Gulf Crescent fund will buy <b>49% of ${p.name}</b> for <b>${money(price)}</b>${full ? __LS(", full value") : __LS(", 8% under value")}. We keep 51%, keep running it, and charge them a management fee."<br><br>` +
                __L`<i>Their due diligence was one visit, lunch included. They liked the lunch.</i>`,
          choices: [
            { label: __L`Sell 49% (${money(price)})`,
              detail: __LS("Cash now without losing the building. You keep 51% of its income, plus a fee."),
              apply() { cash(price);
                        p.jv = { partner: __LS("Gulf Crescent Fund"), share: 0.49 };
                        p.annualNOI = fmt(p.annualNOI * 0.51 * 1.04);            // our 51% + a 4% management fee
                        p.currentValue = fmt(p.currentValue * 0.51);
                        p.baseValue = fmt((p.baseValue || p.currentValue / 0.51) * 0.51);
                        if (p.purchasePrice) p.purchasePrice = fmt(p.purchasePrice * 0.51);
                        return __L`Sold 49% of ${p.name} for ${money(price)}. It now shows as a joint venture, 51% yours.`; } },
            { label: __LS("Keep all of it"),
              detail: __LS("No partner, no cash."),
              apply() { return __LS("Declined. The fund bought half of something of Rennick's instead."); } },
          ]
        };
      }
    },

    // ---- THE CEO -----------------------------------------------------------
    {
      id: __LS("related_party"),
      validIn: [__LS("stable"), __LS("opportunity"), __LS("overheated"), __LS("distress")],
      when: () => false,               // round 15: Gary is a story now (gary.js)
      build() {
        const extra = fmt(mine().reduce((a, p) => a + p.annualNOI, 0) * 0.012);
        return {
          title: __LS("Your brother-in-law would like the management contract"), face: FACE(__LS("gary")), from: __LS("Gary, your brother-in-law"),
          body: __L`Gary's firm has bid for the property management contract: about <b>${money(extra)}/yr</b> more than the lowest bid. Gary has "a lot of experience with buildings". He has owned one.<br><br>` +
                __L`<i>Gary mentions his lake house is free most summers.</i>`,
          choices: [
            { label: __LS("Give Gary the contract"),
              detail: __L`Costs the company ${money(extra)}/yr. The lake house is yours most summers. It goes in the proxy statement, on page 212.`,
              apply() { GameState._gaSurcharge = fmt((GameState._gaSurcharge || 0) + extra / 4);
                        GameState._gary = { since: GameState.meta.year, extra };
                        GameState.ceoPerks = (GameState.ceoPerks || []).concat([__LS("Gary's lake house")]);
                        return __LS("Gary is your property manager. Thanksgiving has never been warmer."); } },
            { label: __LS("Run an open tender"),
              detail: __LS("The lowest bid wins."),
              apply() { GameState._gary = { declined: true }; attitude(__LS("hassan"), 1);
                        return __LS("The lowest bidder won. Thanksgiving is going to be awkward."); } },
          ]
        };
      }
    },

    // ---- SYSTEM CARD (never in the deck): the bank's terms at a bad renewal ----
    {
      id: __LS("revolver_renewal"), system: true,
      build() {
        const T = GameState._renewalTerms; if (!T) return null;
        const cfo = window.Staff && Staff.getStaff && Staff.getStaff(__LS("cfo"));
        const who = cfo ? cfo.name : __LS("Jenkins");
        const why = T.worse.map(w => ({ rating: __LS("your credit rating fell"), leverage: __LS("you borrowed more"), cover: __LS("interest cover got thinner") })[w]).join(", ") ||
                    __LS("lending markets are in crisis");
        const r = GameState.revolver;
        return {
          title: __LS("The bank wants new terms for your credit line"),
          from: cfo ? cfo.name + __LS(", CFO") : __LS("Jenkins, Chief of Staff"), face: cfo ? "assets/staff/" + cfo.portrait : "assets/faces/jenkins.jpg",
          body: __L`${who}: "The bank reviewed us: ${why}${T.crunch && T.worse.length ? __LS(", and markets are in crisis") : ""}. They will renew the ${money(r.limit)} line only on these terms: ` +
                __L`the line cut by ${Math.round(T.cut * 100)}%, the rate up ${T.spread.toFixed(2)}%, and ` +
                (T.conds.length ? T.conds.map(c => Revolver.COND[c.id].text(c)).join("; ") : __LS("no other conditions")) + __L`."<br><br>` +
                __L`<i>The relationship manager who called you "a valued partner" in January is on holiday. His replacement uses the word "exposure" a lot.</i>`,
          choices: [
            { label: __LS("Accept the terms"),
              detail: __LS("Keep the line, on worse terms. Break a condition and it freezes anyway."),
              apply() { return Revolver.acceptTerms(); } },
            { label: __LS("Push back"),
              detail: __LS("Your ") + (cfo ? __LS("CFO") : __LS("chief of staff")) + __LS(" negotiates (about ") + Math.round(Revolver.pushOdds() * 100) + __LS("% chance): keep the rate nearly flat and drop the dividend freeze. If it fails, the bank adds a little more."),
              apply() { return Revolver.pushBack(); } },
            { label: __LS("Call in a favour (") + Revolver.FAVOUR.terms + __LS(" political capital)"),
              detail: __LS("Williams calls the bank's chairman. Rate +0.25% only, no conditions, the line cut by ") + Math.round(T.cut * 50) + __LS("% instead of ") + Math.round(T.cut * 100) + __LS("%. You have ") + ((GameState.board && GameState.board.politicalCapital) || 0) + ".",
              check: () => Revolver.canFavour(__LS("terms")), checkMsg: __LS("Needs ") + Revolver.FAVOUR.terms + __LS(" political capital"),
              apply() { return Revolver.favourTerms(); } },
            { label: __LS("Refuse"),
              detail: __LS("The line freezes: repay only, no new draws. Profits pay it down; needing more than you owe is a default."),
              apply() { attitude(__LS("okafor"), -2); return Revolver.refuseTerms(); } },
          ]
        };
      }
    },
    // ---- SYSTEM CARD: the 3-year review when your numbers held up ----
    {
      id: __LS("revolver_review"), system: true,
      build() {
        const O = GameState._renewalOffer; if (!O) return null;
        const cfo = window.Staff && Staff.getStaff && Staff.getStaff(__LS("cfo"));
        const used = Revolver.drawn(), fee = n => money(n * Revolver.FEE / 100);
        return {
          title: __LS("Your credit line is up for review"),
          from: cfo ? cfo.name + __LS(", CFO") : __LS("Jenkins, Chief of Staff"), face: cfo ? "assets/staff/" + cfo.portrait : "assets/faces/jenkins.jpg",
          body: __L`The bank is happy to renew for another 3 years. How big a line do you want? ` +
                __L`A bigger line is a bigger safety net, but you pay ${Revolver.FEE}% a year on the part you don't use. ` +
                (used > 0 ? __L`You are using ${money(used)} right now.` : __L`You are not using it right now.`) + __L`<br><br>` +
                __L`<i>The meeting is at a golf club. Nobody plays golf.</i>`,
          choices: [
            { label: __L`Keep ${money(O.same)}`,
              detail: __L`Same size. Unused fee up to ${fee(O.same)} a year.`,
              apply() { return Revolver.acceptOffer(__LS('same')); } },
            { label: __L`Ask for ${money(O.bigger)}`,
              detail: __L`More room for a crisis or a deal. About ${Math.round(Revolver.bigOdds() * 100)}% chance they say yes (your debt level, rating and CFO). Unused fee up to ${fee(O.bigger)} a year.`,
              apply() { return Revolver.acceptOffer(__LS('bigger')); } },
            { label: __L`Ask for ${money(O.bigger)}, with a favour (${Revolver.FAVOUR.bigger} political capital)`,
              detail: __L`The Chairman puts in a word: about ${Math.round(Revolver.favourOdds() * 100)}% chance instead of ${Math.round(Revolver.bigOdds() * 100)}%. You have ${(GameState.board && GameState.board.politicalCapital) || 0}.`,
              check: () => Revolver.canFavour(__LS("bigger")), checkMsg: __L`Needs ${Revolver.FAVOUR.bigger} political capital`,
              apply() { return Revolver.favourBigger(); } },
            { label: __L`Shrink to ${money(O.smaller)}`,
              detail: __L`Saves fees. Less of a cushion.`,
              check: () => Revolver.drawn() <= O.smaller, checkMsg: __LS("You are using more than that right now"),
              apply() { return Revolver.acceptOffer(__LS('smaller')); } },
          ]
        };
      }
    },
  ];

  // ==========================================================================
  function init() {
    GameState._deck = null;
    GameState._lastDecisionYear = 0;
    GameState._deferrals = 0;
    GameState._tenantLoans = 0;
    // deck 2 state (newGame edits GameState in place, so clear it here)
    GameState._inIndex = false; GameState._contam = null; GameState._deferRepay = null;
    GameState._gary = null; GameState._rentControl = false; GameState._scripQ = 0;
    GameState._pendingUnusual = 0; GameState.ceoPerks = [];
    GameState._renewalTerms = null; GameState._renewalOffer = null;
    if (GameState.credit) GameState.credit.upgradeLockQ = 0;
    if (window.Story) Story.init();
    ensureDeck();
  }

  /* Applied by ui.js's makeDecision(). Returns the v1 result contract so the
     existing modal plumbing works unchanged. */
  function applyChoice(evt, index) {
    if (!evt || !evt.choices || !evt.choices[index])
      return { success: false, message: __LS("That option is not available.") };
    let msg;
    GameState._decisionCtx = (evt.headline || evt.title || __LS('a decision')) + ': ' + evt.choices[index].label;
    try { msg = evt.choices[index].apply(); }
    catch (e) { return { success: false, message: __LS("That option could not be completed.") }; }
    if (window.Story && Story.dueCard() === evt.id) Story.S().due = null;      // a story beat answered
    if (window.Story && Story.S().held) delete Story.S().held[evt.id];
    return { success: true, message: msg || __LS("Done.") };
  }

  const deckState = () => ({
    remaining: (GameState._deck || []).length,
    total: DECISIONS.length,
    recycled: GameState._deckRecycled || 0,
  });

  /* The bank's renewal terms jump the queue: a system card, outside the deck. */
  function systemDecision() {
    let id = GameState._renewalTerms ? __LS("revolver_renewal") : GameState._renewalOffer ? __LS("revolver_review") : null;
    // then the story (story.js): a thread beat waiting for an answer
    const story = !id && window.Story ? Story.dueCard() : null;
    if (story) id = story;
    if (!id) return null;
    const c = DECISIONS.find(d => d.id === id);
    const b = c && c.build();
    if (!b) { if (story) Story.S().due = null; return null; }
    b.id = c.id; b.headline = b.title; b.isWorld = true;
    if (c.holdQ != null && b.holdQ == null) b.holdQ = c.holdQ;   // round 38: holdQ: 0 means no "put it on hold"
    if (c.lapse != null && b.lapse == null) b.lapse = c.lapse;
    return b;
  }

  return { rollBackground, checkDecision, applyChoice, init, deckState, systemDecision, buyAt, toRival,
           BACKGROUND, DECISIONS, badOdds };
})();
