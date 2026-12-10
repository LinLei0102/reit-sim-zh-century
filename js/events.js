// ============================================================
// events.js — Random event engine
// REIT Simulator Game
// ============================================================
// RULES FOR EDITING THIS FILE:
// - This file generates and applies random events each quarter
// - Events target specific sectors, locations, or the whole portfolio
// - This file WRITES to GameState.portfolio (occupancy, NOI)
// - This file WRITES to GameState.pnl.unusualItems
// - This file WRITES to GameState.market (for macro events)
// - Never touches debt or equity — financials.js does that
// ============================================================

window.Events = (() => {

  // ----------------------------------------------------------
  // EVENT CATALOGUE
  // Each event has:
  //   id, name, description
  //   type: "macro" | "sector" | "property"
  //   target: which sectors/locations it can hit (null = any)
  //   probability: base chance per quarter (0–1)
  //   cycleBias: which cycles make this more likely
  //   effect: function(targets) that applies the impact
  //   narrativeTemplates: array of strings, one picked randomly
  // ----------------------------------------------------------

  // ----------------------------------------------------------
  // UTILITY
  // ----------------------------------------------------------
  function randBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function fmt(n) {
    return Math.round(n * 10) / 10;
  }

  // Get portfolio properties matching a filter
  function getMatching(filter) {
    return GameState.portfolio.filter(filter);
  }

  // Apply occupancy hit to a set of properties
  function applyOccupancyHit(properties, minHit, maxHit) {
    const impacts = [];
    properties.forEach(prop => {
      const hit = randBetween(minHit, maxHit);
      const oldOcc = prop.occupancy;
      prop.occupancy = Math.max(0.30, fmt(prop.occupancy - hit));
      impacts.push({ name: prop.name, from: oldOcc, to: prop.occupancy });
    });
    return impacts;
  }

  // Apply NOI change to a set of properties
  function applyNOIChange(properties, minPct, maxPct) {
    const impacts = [];
    properties.forEach(prop => {
      const pct = randBetween(minPct, maxPct);
      const oldNOI = prop.annualNOI;
      prop.annualNOI = Math.max(0.1, fmt(prop.annualNOI * (1 + pct)));
      impacts.push({ name: prop.name, from: oldNOI, to: prop.annualNOI });
    });
    return impacts;
  }

  // Add to unusual items (one-time P&L hit or gain)
  function addUnusualItem(amount) {
    GameState.pnl.unusualItems = fmt(GameState.pnl.unusualItems + amount);
  }

  // ----------------------------------------------------------
  // EVENT DEFINITIONS
  // ----------------------------------------------------------
  const EVENT_CATALOGUE = [

    // ---- MACRO EVENTS ----------------------------------------

    {
      id: __LS("fed_rate_hike"),
      name: __LS("Federal Reserve Rate Hike"),
      type: __LS("macro"),
      target: null,
      baseProbability: 0.15,
      cycleBias: { expanding: 2.0, stable: 1.0, contracting: 0.3, recession: 0.1 },
      apply(narrative) {
        const hike = pick([0.25, 0.25, 0.50]);
        GameState.market.baseInterestRate = fmt(
          Math.min(12, GameState.market.baseInterestRate + hike)
        );
        const msg = pick([
          __L`The Federal Reserve raised its benchmark rate by ${hike*100}bps to ${GameState.market.baseInterestRate}%, citing persistent inflation. New debt issuance will be more expensive.`,
          __L`In a widely anticipated move, the Fed hiked rates ${hike*100}bps. Your floating-rate exposure is now a concern.`,
          __L`The Fed delivered a ${hike*100}bps hike, pushing the base rate to ${GameState.market.baseInterestRate}%. Refinancing costs are rising.`,
        ]);
        return { isMacro: true, harmful: true, headline: __LS("🏦 Fed Raises Rates"), body: msg, impact: __LS("Base rate now ") + GameState.market.baseInterestRate + __LS("% — borrowing costs up") };
      },
    },

    {
      id: __LS("fed_rate_cut"),
      name: __LS("Federal Reserve Rate Cut"),
      type: __LS("macro"),
      target: null,
      baseProbability: 0.12,
      cycleBias: { expanding: 0.1, stable: 0.5, contracting: 2.0, recession: 3.0 },
      apply() {
        const cut = pick([0.25, 0.25, 0.50]);
        GameState.market.baseInterestRate = fmt(
          Math.max(2, GameState.market.baseInterestRate - cut)
        );
        const msg = pick([
          __L`The Federal Reserve cut rates by ${cut*100}bps to ${GameState.market.baseInterestRate}%, providing relief on new borrowings.`,
          __L`A surprise ${cut*100}bps cut from the Fed. Your refinancing window just got more attractive.`,
          __L`Fed eases by ${cut*100}bps. Cap rates may follow over coming quarters.`,
        ]);
        return { isMacro: true, headline: __LS("🏦 Fed Cuts Rates"), body: msg, impact: __LS("Base rate now ") + GameState.market.baseInterestRate + __LS("% — borrowing cheaper") };
      },
    },

    {
      id: __LS("credit_crunch"),
      name: __LS("Credit Market Freeze"),
      type: __LS("macro"),
      target: null,
      baseProbability: 0.05,
      cycleBias: { expanding: 0.1, stable: 0.3, contracting: 1.5, recession: 3.0 },
      apply() {
        // Temporarily widen all spreads by forcing a rating drop
        const ratingOrder = [__LS("AAA"),__LS("AA"),"A",__LS("BBB"),__LS("BB"),"B",__LS("CCC")];
        const idx = ratingOrder.indexOf(GameState.credit.rating);
        if (idx < ratingOrder.length - 1) {
          GameState.credit.rating = ratingOrder[idx + 1];
          const spreads = { AAA:0.5,AA:0.8,A:1.1,BBB:1.6,BB:2.5,B:3.8,CCC:6.0 };
          GameState.credit.spread = spreads[GameState.credit.rating];
        }
        addUnusualItem(-randBetween(2, 6));
        const msg = pick([
          __LS("Credit markets have seized up following a banking sector scare. Lenders are pulling back and spreads have blown out. Your effective credit rating has been marked down one notch."),
          __LS("A sudden risk-off move in credit markets has tightened lending standards. Your borrowing costs have increased and one tranche was repriced at a higher spread."),
        ]);
        return { isMacro: true, headline: __LS("🔒 Credit Market Freeze"), body: msg, impact: __LS("Rating marked down 1 notch") };
      },
    },

    {
      id: __LS("pandemic_shock"),
      name: __LS("Pandemic / Public Health Crisis"),
      type: __LS("macro"),
      target: null,
      baseProbability: 0.03,
      cycleBias: { expanding: 0.5, stable: 1.0, contracting: 1.0, recession: 0.5 },
      apply() {
        // Crushes retail and office, spares industrial
        const retailProps = getMatching(p => p.sector === "retail");
        const officeProps = getMatching(p => p.sector === "office");
        const indProps    = getMatching(p => p.sector === "industrial");

        applyOccupancyHit(retailProps, 0.15, 0.30);
        applyOccupancyHit(officeProps, 0.10, 0.20);
        applyNOIChange(indProps, 0.02, 0.06); // e-commerce boost

        // round 35: the one-off, explained
        const total = randBetween(5, 15), relief = fmt(total * 0.55), safety = fmt(total * 0.30), legal = fmt(total - relief - safety);
        addUnusualItem(-fmt(total));
        const msg = __L`A public health emergency has been declared. Shops are under forced closure and office workers have gone home. Industrial is busier than ever: everyone is ordering online.<br><br><b>What it cost us this quarter: $${fmt(total)}M.</b> Rent relief for tenants ordered to close: $${relief}M. Cleaning, ventilation and safety work in our buildings: $${safety}M. Lawyers for tenants who stopped paying: $${legal}M.<br><br>Jenkins: "Boss, the closures will pass. The empty space will take longer. Watch the cash."`;
        return { isMacro: true, headline: __LS("🦠 Pandemic Shock"), body: msg, impact: __LS("Retail & Office occupancy -15–30%; one-off $") + fmt(total) + __LS("M (rent relief, safety work, legal)") };
      },
    },

    {
      id: __LS("interest_rate_shock"),
      name: __LS("Unexpected Rate Shock"),
      type: __LS("macro"),
      target: null,
      baseProbability: 0.06,
      cycleBias: { expanding: 1.5, stable: 0.8, contracting: 0.5, recession: 0.3 },
      apply() {
        const shock = randBetween(0.50, 1.00);
        GameState.market.baseInterestRate = fmt(
          Math.min(12, GameState.market.baseInterestRate + shock)
        );
        const msg = __L`Inflation data came in dramatically above expectations, forcing an emergency rate response. The base rate jumped ${fmt(shock*100)}bps to ${GameState.market.baseInterestRate}%. Bond markets are repricing and cap rates are expected to follow.`;
        return { isMacro: true, headline: __LS("⚡ Rate Shock"), body: msg, impact: __L`+${fmt(shock*100)}bps emergency hike` };
      },
    },

    // ---- SECTOR EVENTS ----------------------------------------

    {
      id: __LS("retail_oversupply"),
      name: __LS("Retail Oversupply Crisis"),
      type: __LS("sector"),
      target: { sector: __LS("retail") },
      baseProbability: 0.12,
      cycleBias: { expanding: 0.5, stable: 1.0, contracting: 2.0, recession: 2.5 },
      apply() {
        const props = getMatching(p => p.sector === "retail");
        if (props.length === 0) return null;
        applyOccupancyHit(props, 0.05, 0.15);
        applyNOIChange(props, -0.05, -0.10);
        const msg = pick([
          __LS("A wave of retailer bankruptcies has hit the sector. Several anchor tenants have vacated, and your retail properties are seeing significant occupancy pressure."),
          __LS("Online competition has accelerated store closures across the retail sector. Your shopping centers are feeling the heat with rising vacancies and falling rents."),
          __LS("National retail chains announced mass store closure programs this quarter, directly impacting occupancy across your retail portfolio."),
        ]);
        return { headline: __LS("🏬 Retail Sector Crisis"), body: msg, impact: __LS("Retail occupancy & NOI down") };
      },
    },

    {
      id: __LS("office_wfh"),
      name: __LS("Work-From-Home Structural Shift"),
      type: __LS("sector"),
      target: { sector: __LS("office") },
      baseProbability: 0.10,
      cycleBias: { expanding: 0.7, stable: 1.2, contracting: 1.5, recession: 1.8 },
      apply() {
        const props = getMatching(p => p.sector === "office");
        if (props.length === 0) return null;
        // Suburban office hit hardest
        const suburban = props.filter(p => p.location === "suburban");
        const others   = props.filter(p => p.location !== "suburban");
        applyOccupancyHit(suburban, 0.08, 0.18);
        applyOccupancyHit(others,   0.03, 0.08);
        const msg = pick([
          __LS("Major corporations announced permanent hybrid work policies this quarter, triggering lease non-renewals across suburban office markets. Your CBD assets are more resilient but not immune."),
          __LS("A survey of Fortune 500 tenants shows significant planned footprint reductions. Suburban office is most exposed; flight-to-quality continues to benefit Tier 1 assets."),
        ]);
        return { headline: __LS("🏠 WFH Structural Shift"), body: msg, impact: __LS("Office occupancy down, suburban worst") };
      },
    },

    {
      id: __LS("industrial_boom"),
      name: __LS("Industrial / Logistics Boom"),
      type: __LS("sector"),
      target: { sector: __LS("industrial") },
      baseProbability: 0.14,
      cycleBias: { expanding: 2.0, stable: 1.5, contracting: 0.8, recession: 0.4 },
      apply() {
        const props = getMatching(p => p.sector === "industrial");
        if (props.length === 0) return null;
        applyNOIChange(props, 0.03, 0.08);
        props.forEach(p => {
          p.occupancy = Math.min(1.0, fmt(p.occupancy + randBetween(0.01, 0.04)));
        });
        const msg = pick([
          __LS("E-commerce demand continues to surge, driving record absorption of industrial space. Your logistics assets are benefiting from strong rent growth and near-full occupancy."),
          __LS("Supply chain restructuring is driving demand for last-mile logistics facilities. Your industrial portfolio is commanding premium rents at lease renewal."),
        ]);
        return { headline: __LS("📦 Industrial Boom"), body: msg, impact: __LS("Industrial NOI & occupancy up") };
      },
    },

    {
      id: __LS("multifamily_oversupply"),
      name: __LS("Housing Oversupply"),
      type: __LS("sector"),
      target: { sector: __LS("multifamily") },
      baseProbability: 0.10,
      cycleBias: { expanding: 1.5, stable: 1.0, contracting: 0.8, recession: 0.5 },
      apply() {
        const props = getMatching(p =>
          p.sector === "multifamily" && p.location === "suburban"
        );
        if (props.length === 0) return null;
        applyOccupancyHit(props, 0.04, 0.10);
        applyNOIChange(props, -0.03, -0.07);
        const msg = pick([
          __LS("A construction boom over the past two years has flooded suburban apartment markets with new supply. Concessions are rising and renewal rents are flat to down."),
          __LS("Suburban multifamily is absorbing a surge of new completions. Your suburban apartment communities are facing higher vacancy and lower effective rents."),
        ]);
        return { headline: __LS("🏘️ Multifamily Oversupply"), body: msg, impact: __LS("Suburban multifamily NOI & occupancy down") };
      },
    },

    {
      id: __LS("multifamily_shortage"),
      name: __LS("Housing Shortage Windfall"),
      type: __LS("sector"),
      target: { sector: __LS("multifamily") },
      baseProbability: 0.10,
      cycleBias: { expanding: 1.5, stable: 1.2, contracting: 0.8, recession: 0.3 },
      apply() {
        const props = getMatching(p => p.sector === "multifamily");
        if (props.length === 0) return null;
        applyNOIChange(props, 0.04, 0.09);
        props.forEach(p => {
          p.occupancy = Math.min(1.0, fmt(p.occupancy + randBetween(0.01, 0.03)));
        });
        const msg = __LS("A chronic shortage of housing supply combined with strong population growth has pushed rents sharply higher. Your multifamily portfolio is seeing strong mark-to-market rent gains at lease expiry.");
        return { headline: __LS("🏠 Housing Shortage Windfall"), body: msg, impact: __LS("Multifamily NOI & occupancy up") };
      },
    },

    // ---- PROPERTY-LEVEL EVENTS ----------------------------------------

    {
      id: __LS("major_tenant_bankruptcy"),
      name: __LS("Major Tenant Bankruptcy"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.18,
      cycleBias: { expanding: 0.5, stable: 0.8, contracting: 1.8, recession: 2.5 },
      apply() {
        if (GameState.portfolio.length === 0) return null;
        // Pick one property at random, weighted toward retail and office
        const weighted = GameState.portfolio.flatMap(p =>
          p.sector === "retail" ? [p, p] :
          p.sector === "office" ? [p, p] : [p]
        );
        const prop = pick(weighted);
        const hit = randBetween(0.08, 0.20);
        const oldOcc = prop.occupancy;
        prop.occupancy = Math.max(0.30, fmt(prop.occupancy - hit));
        const cost = randBetween(0.5, 2.0);
        addUnusualItem(-fmt(cost));
        const msg = pick([
          __L`A major tenant at ${prop.name} filed for Chapter 11 bankruptcy protection, vacating ${fmt(hit*100)}% of leasable area. We incurred $${fmt(cost)}M in lease termination and re-leasing costs.`,
          __L`${prop.name} lost its anchor tenant to insolvency this quarter. Occupancy fell from ${fmt(oldOcc*100)}% to ${fmt(prop.occupancy*100)}%. Re-leasing efforts are underway but will take 2–3 quarters.`,
        ]);
        return { headline: __LS("💥 Tenant Bankruptcy"), body: msg, impact: __L`${prop.name} occupancy -${fmt(hit*100)}%` };
      },
    },

    {
      id: __LS("major_repair"),
      name: __LS("Unexpected Capital Repair"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.15,
      cycleBias: { expanding: 1.0, stable: 1.0, contracting: 1.0, recession: 1.0 },
      apply() {
        if (GameState.portfolio.length === 0) return null;
        // Older properties more likely
        const weighted = GameState.portfolio.flatMap(p =>
          p.age > 15 ? [p, p, p] : p.age > 8 ? [p, p] : [p]
        );
        const prop = pick(weighted);
        const cost = randBetween(1.0, fmt(prop.currentValue * 0.04));
        addUnusualItem(-fmt(cost));
        const msg = pick([
          __L`${prop.name} (age ${prop.age} years) required emergency roof replacement and HVAC system upgrade this quarter, resulting in a $${fmt(cost)}M unplanned capital expense.`,
          __L`An inspection at ${prop.name} revealed significant structural issues requiring immediate remediation. The $${fmt(cost)}M repair program has been expensed this quarter.`,
          __L`Fire suppression system failure at ${prop.name} required full system replacement. Insurance covered 40% of the $${fmt(cost*1.67)}M cost; our net expense was $${fmt(cost)}M.`,
        ]);
        return { headline: __LS("🔧 Emergency Repair Required"), body: msg, impact: __L`-$${fmt(cost)}M unusual expense` };
      },
    },

    {
      id: __LS("new_lease_windfall"),
      name: __LS("Major New Lease Signed"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.14,
      cycleBias: { expanding: 2.0, stable: 1.2, contracting: 0.6, recession: 0.3 },
      apply() {
        if (GameState.portfolio.length === 0) return null;
        // Prefer properties with room to improve
        const candidates = GameState.portfolio.filter(p => p.occupancy < 0.92);
        if (candidates.length === 0) return null;
        const prop = pick(candidates);
        const gain = randBetween(0.03, 0.09);
        prop.occupancy = Math.min(1.0, fmt(prop.occupancy + gain));
        applyNOIChange([prop], 0.02, 0.05);
        const msg = pick([
          __L`We are pleased to announce a long-term lease agreement at ${prop.name} with a creditworthy national tenant. Occupancy at the property has increased to ${fmt(prop.occupancy*100)}%.`,
          __L`${prop.name} signed a 10-year anchor lease this quarter, meaningfully improving occupancy and locking in above-market rents for the next decade.`,
        ]);
        return { headline: __LS("✅ Major Lease Signed"), body: msg, impact: __L`${prop.name} occupancy +${fmt(gain*100)}%` };
      },
    },

    {
      id: __LS("zoning_approval"),
      name: __LS("Zoning / Development Approval"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.08,
      cycleBias: { expanding: 1.5, stable: 1.2, contracting: 0.8, recession: 0.5 },
      apply() {
        if (GameState.portfolio.length === 0) return null;
        const prop = pick(GameState.portfolio);
        const valueGain = randBetween(0.03, 0.08);
        prop.currentValue = fmt(prop.currentValue * (1 + valueGain));
        const msg = __L`Planning authorities approved a density uplift application at ${prop.name}, allowing for additional development rights. Independent appraisers have marked the property up ${fmt(valueGain*100)}% to reflect the enhanced entitlement value.`;
        return { headline: __LS("📋 Zoning Approval"), body: msg, impact: __L`${prop.name} value +${fmt(valueGain*100)}%` };
      },
    },

    {
      id: __LS("natural_disaster"),
      name: __LS("Natural Disaster / Extreme Weather"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.06,
      cycleBias: { expanding: 1.0, stable: 1.0, contracting: 1.0, recession: 1.0 },
      apply() {
        if (GameState.portfolio.length === 0) return null;
        // Hit suburban properties more (less resilient infrastructure)
        const weighted = GameState.portfolio.flatMap(p =>
          p.location === "suburban" ? [p, p] : [p]
        );
        const prop = pick(weighted);
        const cost = randBetween(2.0, fmt(prop.currentValue * 0.06));
        const occHit = randBetween(0.05, 0.15);
        prop.occupancy = Math.max(0.30, fmt(prop.occupancy - occHit));
        addUnusualItem(-fmt(cost));
        const msg = pick([
          __L`Severe flooding caused significant damage to ${prop.name}. Insurance claims are underway but the net uninsured cost is estimated at $${fmt(cost)}M. Occupancy has been temporarily impacted while repairs are completed.`,
          __L`${prop.name} sustained structural damage from an extreme weather event. Emergency repairs are costing $${fmt(cost)}M. Several tenants have invoked force majeure clauses on their leases.`,
        ]);
        return { headline: __LS("🌪️ Natural Disaster"), body: msg, impact: __L`-$${fmt(cost)}M + occupancy hit` };
      },
    },

    {
      id: __LS("hurricane_citywide"),
      name: __LS("Hurricane Sweeps the City"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.05,
      cycleBias: { expanding: 1.0, stable: 1.0, contracting: 1.0, recession: 1.0 },
      apply() {
        if (GameState.portfolio.length === 0) return null;
        // Citywide — hits several properties, suburban/coastal worse
        var hits = 0, totalCost = 0;
        GameState.portfolio.forEach(function(p) {
          var exposure = p.location === "suburban" ? 0.7 : p.location === "tier2" ? 0.5 : 0.35;
          if (Math.random() < exposure) {
            var occHit = randBetween(0.03, 0.10);
            p.occupancy = Math.max(0.30, fmt(p.occupancy - occHit));
            var c = randBetween(0.4, fmt(p.currentValue * 0.025));
            totalCost += c; hits++;
          }
        });
        if (hits === 0) return null;
        addUnusualItem(-fmt(totalCost));
        return { headline: __LS("🌀 Hurricane Hits the City"), body: __LS("A major hurricane swept across the metro area, damaging ") + hits + __LS(" of our properties. Cleanup, repairs and tenant disruption cost $") + fmt(totalCost) + __LS("M this quarter, with occupancy dented across the affected assets. Recovery will be gradual."), impact: "-$" + fmt(totalCost) + "M, " + hits + __LS(" properties hit") };
      },
    },

    {
      id: __LS("obsolete_equipment"),
      name: __LS("Obsolete Equipment (Industrial)"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.10,
      cycleBias: { expanding: 1.2, stable: 1.0, contracting: 0.8, recession: 0.6 },
      apply() {
        var industrial = GameState.portfolio.filter(function(p) { return p.sector === "industrial"; });
        if (industrial.length === 0) return null;
        var prop = pick(industrial);
        var cost = randBetween(1.0, fmt(prop.currentValue * 0.05));
        addUnusualItem(-fmt(cost));
        // Upgrading preserves NOI; we model auto-upgrade (keeps the tenant)
        return { headline: __LS("🏭 Equipment Modernization"), body: prop.name + __LS("'s anchor tenant demanded modernization of aging loading docks and climate systems to renew their lease. We funded the $") + fmt(cost) + __LS("M upgrade to retain them — the alternative was losing a major tenant."), impact: "-$" + fmt(cost) + __LS("M capital upgrade") };
      },
    },

    {
      id: __LS("crime_wave_suburban"),
      name: __LS("Crime Wave (Suburban)"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.09,
      cycleBias: { expanding: 0.6, stable: 1.0, contracting: 1.4, recession: 1.8 },
      apply() {
        var suburban = GameState.portfolio.filter(function(p) { return p.location === "suburban"; });
        if (suburban.length === 0) return null;
        var prop = pick(suburban);
        var cost = randBetween(0.3, 0.8);
        var occHit = randBetween(0.03, 0.08);
        prop.occupancy = Math.max(0.30, fmt(prop.occupancy - occHit));
        addUnusualItem(-fmt(cost));
        return { headline: __LS("🚨 Rising Crime Hits Suburb"), body: __LS("A spike in property crime around ") + prop.name + __LS(" has spooked tenants. We've engaged a private security firm ($") + fmt(cost) + __LS("M) but some tenants didn't renew — occupancy slipped ") + fmt(occHit*100) + "%.", impact: prop.name + __LS(" occupancy -") + fmt(occHit*100) + "%" };
      },
    },

    {
      id: __LS("anchor_renegotiation"),
      name: __LS("Anchor Tenant Renegotiation (Retail)"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.10,
      cycleBias: { expanding: 0.6, stable: 1.0, contracting: 1.5, recession: 2.0 },
      apply() {
        var retail = GameState.portfolio.filter(function(p) { return p.sector === "retail"; });
        if (retail.length === 0) return null;
        var prop = pick(retail);
        // Anchor demands rent cut; we model accepting a modest NOI reduction
        var noiCut = randBetween(0.04, 0.10);
        prop.annualNOI = fmt(prop.annualNOI * (1 - noiCut));
        return { headline: __LS("🏬 Anchor Tenant Squeeze"), body: __LS("The anchor tenant at ") + prop.name + __LS(" leveraged soft retail conditions to renegotiate their lease downward. We accepted a ") + fmt(noiCut*100) + __LS("% rent reduction to keep them — losing them would have been worse."), impact: prop.name + __LS(" NOI -") + fmt(noiCut*100) + "%" };
      },
    },

    {
      id: __LS("environmental_remediation"),
      name: __LS("Environmental Remediation"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.07,
      cycleBias: { expanding: 1.0, stable: 1.0, contracting: 1.0, recession: 1.0 },
      apply() {
        var eligible = GameState.portfolio.filter(function(p) { return p.sector === "office" || p.sector === "industrial"; });
        if (eligible.length === 0) return null;
        var prop = pick(eligible);
        var cost = randBetween(1.0, fmt(prop.currentValue * 0.045));
        addUnusualItem(-fmt(cost));
        return { headline: __LS("☣️ Environmental Cleanup"), body: __LS("Mandatory environmental testing at ") + prop.name + __LS(" uncovered asbestos and soil contamination requiring remediation. Regulators gave us no choice — the $") + fmt(cost) + __LS("M cleanup was expensed this quarter."), impact: "-$" + fmt(cost) + __LS("M remediation") };
      },
    },

    {
      id: __LS("tax_reassessment"),
      name: __LS("Property Tax Reassessment"),
      type: __LS("market"),
      target: null,
      baseProbability: 0.09,
      cycleBias: { expanding: 1.4, stable: 1.0, contracting: 0.7, recession: 0.5 },
      apply() {
        if (GameState.portfolio.length === 0) return null;
        // Citywide reassessment nudges NOI down a touch across the portfolio
        var noiCut = randBetween(0.01, 0.03);
        GameState.portfolio.forEach(function(p) { p.annualNOI = fmt(p.annualNOI * (1 - noiCut)); });
        return { headline: __LS("🏛️ Tax Reassessment"), body: __LS("The city reassessed commercial property values upward, raising our property tax burden across the portfolio. Net operating income takes a ") + fmt(noiCut*100) + __LS("% haircut. We could appeal, but the odds and legal costs rarely favor it."), impact: __LS("Portfolio NOI -") + fmt(noiCut*100) + "%" };
      },
    },

    {
      id: __LS("viral_prestige_moment"),
      name: __LS("Viral / Prestige Moment"),
      type: __LS("property"),
      target: null,
      baseProbability: 0.08,
      cycleBias: { expanding: 1.5, stable: 1.0, contracting: 0.7, recession: 0.4 },
      apply() {
        if (GameState.portfolio.length === 0) return null;
        var prop = pick(GameState.portfolio);
        var occBoost = randBetween(0.03, 0.07);
        prop.occupancy = Math.min(0.99, fmt(prop.occupancy + occBoost));
        return { headline: __LS("✨ A Property Goes Viral"), body: prop.name + __LS(" caught fire on social media after a viral moment, and a prestige tenant signed on to be associated with it. Leasing demand surged — occupancy climbed ") + fmt(occBoost*100) + __LS("%. Sometimes you get lucky."), impact: prop.name + __LS(" occupancy +") + fmt(occBoost*100) + "%" };
      },
    },


    {
      id: __LS("acquisition_offer"),
      name: __LS("Unsolicited Acquisition Offer"),
      type: __LS("property"),
      target: null,
      baseProbability: 1.0,   // gating handled inside apply() (once/year, skill-scaled)
      cycleBias: { expanding: 1.0, stable: 1.0, contracting: 1.0, recession: 1.0 },
      apply() {
        if (GameState.portfolio.length === 0) return null;
        // Requires Acquisitions Lead — they source the buyers
        if (typeof Staff === "undefined" || !Staff.hasRole(__LS("acquisitions"))) return null;

        // Once per year only
        if (GameState._lastBuyerFindYear === GameState.meta.year) return null;
        GameState._lastBuyerFindYear = GameState.meta.year;

        // Chance of FINDING a buyer scales with skill: ~50% (low) to ~90% (high)
        var findChance = 0.50 + Staff.skillFactor(__LS("acquisitions")) * 0.40;
        if (Math.random() > findChance) {
          // He looked but found nothing this year — quiet, no popup
          return null;
        }

        // Prefer an underperforming property (the AL finds buyers for weak assets)
        var underperformers = GameState.portfolio.filter(function(p) { return p.occupancy < 0.82 && !p.underConstruction; });
        const prop = underperformers.length > 0 ? pick(underperformers) : pick(GameState.portfolio);
        if (prop.underConstruction) return null;

        // Premium scales with skill: ~10% (low) to ~25% (high)
        const premium = 0.10 + Staff.skillFactor(__LS("acquisitions")) * 0.15;
        const offerPrice = fmt(prop.currentValue * (1 + premium));
        const al = Staff.getStaff(__LS("acquisitions"));
        GameState._pendingOffer = {
          propertyId: prop.id,
          propertyName: prop.name,
          offerPrice,
          premium: fmt(premium * 100),
          expiresNextQuarter: true,
          alName: al.name,
          alPortrait: al.portrait,
        };
        const msg = al.name + __LS(" (Acquisitions): \"Boss, I found a buyer for ") + prop.name + __LS(" at $") + offerPrice + "M — a " + fmt(premium*100) + __LS("% premium to appraised value. ") + (prop.occupancy < 0.82 ? __LS("Good chance to offload an underperformer. ") : "") + __LS("We can accept or decline next quarter.\"");
        return { headline: "💼 " + al.name + __LS(" Found a Buyer"), body: msg, impact: __LS("Offer: $") + offerPrice + __LS("M for ") + prop.name };
      },
    },

  ]; // end EVENT_CATALOGUE

  // ----------------------------------------------------------
  // ROLL EVENTS FOR THE QUARTER
  // Returns array of events that fired this quarter
  // ----------------------------------------------------------
  function rollEvents() {
    const cycle = GameState.market.cycle;
    const year = GameState.meta.year;
    const firedEvents = [];

    // Base number of event slots per quarter (increases with years)
    const eventSlots = Math.min(4, 2 + Math.floor(year / 4));

    // Events that inflict damage (cost / occupancy loss) — throttled by cooldown
    var HARMFUL_IDS = {
      credit_crunch:true, pandemic_shock:true, interest_rate_shock:true,
      retail_oversupply:true, office_wfh:true, multifamily_oversupply:true,
      major_tenant_bankruptcy:true, major_repair:true, natural_disaster:true,
      hurricane_citywide:true, obsolete_equipment:true, crime_wave_suburban:true,
      anchor_renegotiation:true, environmental_remediation:true, tax_reassessment:true,
    };

    /* 2.0: events.js is now MACRO ONLY — rate moves, cycle shifts, sector-wide
       repricing. Property-level texture (a tenant leaves, a roof fails, rents
       escalate) moved to world.js, which attaches every line to a NAMED
       building with a NUMBER and shows it in the quarter card. Keeping both
       would double-count the same kinds of shock. */
    const candidates = EVENT_CATALOGUE.filter(e => e.type === "macro")
      .filter(e => !(typeof Arc !== "undefined" && Arc.suppresses && Arc.suppresses(e.id)))
      .map(evt => {
      const bias = evt.cycleBias[cycle] || 1.0;
      evt.harmful = !!HARMFUL_IDS[evt.id];
      // Harmful events ramp hard after Year 5; benign ones stay flat.
      /* round 10: no ramp after Year 5, and fewer of them. The Arc now owns
         the big crisis; these macro shocks on top of it made every run a
         survival game (one to two a year, stacked). */
      var yearMod = evt.harmful ? 0.6 : 1;
      return {
        evt,
        probability: Math.min(0.70, evt.baseProbability * bias * yearMod),
      };
    });

    // Roll harmful events FIRST (so positive events don't eat the slots), then
    // benign ones. A short global cooldown keeps it from being every single
    // quarter, but the world should bite regularly — especially late-game.
    const firedIds = new Set();
    var negativeCooldown = GameState._negEventCooldown || 0;
    var firedNegativeThisQuarter = 0;
    var maxNegPerQuarter = 1;                   // round 10: never two shocks in one quarter

    // Harmful pass
    candidates.filter(c => c.evt.harmful).forEach(({ evt, probability }) => {
      if (firedIds.has(evt.id)) return;
      if (year <= 1) return;                                   // Year 1 shielded
      if (negativeCooldown > 0) return;                        // global breather
      if (firedNegativeThisQuarter >= maxNegPerQuarter) return;
      if (Math.random() < probability) {
        const result = evt.apply();
        if (result) {
          result.harmful = true;
          // round 35: a city-wide or sector shock is not your doing: the board judges the numbers gently for a year
          if ((evt.type === 'macro' || evt.type === 'sector' || evt.id === 'hurricane_citywide') && typeof Directors !== 'undefined' && Directors.shock)
            Directors.shock(evt.id === 'hurricane_citywide' ? __LS('the hurricane hit us all') : evt.type === 'macro' ? __LS('the economy hit us all') : __LS('the whole sector took the hit'));
          firedIds.add(evt.id);
          firedEvents.push(result);
          firedNegativeThisQuarter++;
          // Shorter cooldown (1-2 quarters) so setbacks come regularly.
          GameState._negEventCooldown = 3 + Math.floor(Math.random() * 3);   // round 10: 3 to 5 quarters of breathing room
        }
      }
    });

    // Benign pass
    candidates.filter(c => !c.evt.harmful).forEach(({ evt, probability }) => {
      if (firedIds.has(evt.id)) return;
      if (Math.random() < probability) {
        const result = evt.apply();
        if (result) { result.harmful = false; firedIds.add(evt.id); firedEvents.push(result); }
      }
    });

    if (negativeCooldown > 0) GameState._negEventCooldown = negativeCooldown - 1;

    // Cap at eventSlots to avoid chaos
    return firedEvents.slice(0, eventSlots);
  }

  // ----------------------------------------------------------
  // INITIALISE — clear any pending offers at game start
  // ----------------------------------------------------------
  function init() {
    GameState._pendingOffer = null;
  }

  // ----------------------------------------------------------
  // PUBLIC API
  // ----------------------------------------------------------
  return {
    init,
    rollEvents,
    EVENT_CATALOGUE,
  };

})();
