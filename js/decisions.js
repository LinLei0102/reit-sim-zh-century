// ============================================================
// decisions.js — Interactive decision events
// 6 events, 3 choices each: cash / income / political capital
// REIT Simulator Game
// ============================================================

window.Decisions = (function() {

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function fmt(n, d) { d = d === undefined ? 1 : d; return Math.round(n * Math.pow(10,d)) / Math.pow(10,d); }

  // Per-event cooldown: once an event fires, it can't recur for ~3 years
  // (12 quarters), forcing variety. Tracked per event id in GameState.
  var EVENT_COOLDOWN_QUARTERS = 12;
  function onCooldown(eventId) {
    if (!GameState._eventLastFired) GameState._eventLastFired = {};
    var last = GameState._eventLastFired[eventId];
    if (last === undefined) return false;
    return (GameState.meta.totalQuarters - last) < EVENT_COOLDOWN_QUARTERS;
  }
  function markFired(eventId) {
    if (!GameState._eventLastFired) GameState._eventLastFired = {};
    GameState._eventLastFired[eventId] = GameState.meta.totalQuarters;
  }

  // One-time share-price shock that the existing bond-proxy mechanic will
  // mean-revert over subsequent quarters. pct is e.g. -0.20 for a 20% drop.
  function shockSharePrice(pct) {
    GameState.company.sharePrice = fmt(GameState.company.sharePrice * (1 + pct), 2);
    if (GameState.company.sharePrice < 1) GameState.company.sharePrice = 1;
  }

  var TENANT_NAMES = [__LS("RetailCo Inc"),__LS("LogiTrans Ltd"),__LS("MegaMart Group"),__LS("TechSpace Corp"),
    __LS("National Grocers"),__LS("FastShip LLC"),__LS("UrbanFit Gyms"),__LS("CityBank Branch"),__LS("CloudBase Inc"),__LS("BuildRight Co")];

  // ----------------------------------------------------------
  // EVENT 1: TENANT IN DISTRESS
  // Most frequent. Trigger: sector risk × market cycle
  // ----------------------------------------------------------
  function checkTenantDistress() {
    if (GameState.portfolio.length === 0) return null;
    // Never in Year 1 (orientation), and at most once per year.
    if (GameState.meta.year <= 1) return null;
    var lastFired = GameState._lastTenantDistressYear || 0;
    if (GameState.meta.year <= lastFired) return null;

    var cycle = GameState.market.cycle;
    var mult  = cycle==="recession"?2 : cycle==="contracting"?1.3 : cycle==="stable"?1 : 0.3;
    // Lower base odds, and capped against portfolio size so big portfolios
    // don't get hit constantly. Roughly 1% per property per quarter in stable.
    var risk  = { retail:0.013, office:0.008, multifamily:0.005, industrial:0.003 };
    var hits  = GameState.portfolio.filter(function(p) {
      return Math.random() < (risk[p.sector]||0.006) * mult;
    });
    if (hits.length === 0) return null;
    GameState._lastTenantDistressYear = GameState.meta.year;
    return pick(hits);
  }

  function generateTenantDistress(prop) {
    var tenant      = pick(TENANT_NAMES);
    var concession  = fmt(prop.annualNOI * 0.20 / 4, 2); // quarterly income loss
    var relettingCost = fmt(prop.annualNOI * 0.10, 2);   // one-time cash cost

    return {
      id:       __LS("tenant_distress"),
      prop:     prop,
      headline: __LS("⚠️ Tenant in Financial Distress"),
      body:     tenant + __LS(" at ") + prop.name + __LS(" cannot meet rent obligations.\n") +
                __LS("Sector: ") + prop.sector + __LS(" | Occupancy: ") + fmt(prop.occupancy*100,0) + "%\n" +
                __LS("Market cycle: ") + GameState.market.cycle,
      choices: [
        {
          label:  __LS("💰 Re-let — evict and find new tenant"),
          detail: __LS("Pay re-letting fee $") + relettingCost + __LS("M now.\n") +
                  __LS("Occupancy drops ~25% for 2-3 quarters.\n") +
                  __LS("New tenant at market rate after.\n") +
                  __LS("COST TYPE: Cash ($") + relettingCost + __LS("M immediate)"),
          costType: __LS("cash"),
          outcome: function() {
            GameState.balance.cash = fmt(GameState.balance.cash - parseFloat(relettingCost));
            prop.occupancy = Math.max(0.30, fmt(prop.occupancy - prop.occupancy*0.25, 3));
            var ok = Board.getDirectorState(__LS("okafor"));
            if (ok) ok.attitude = Math.min(10, ok.attitude + 0.3);
            return __LS("Tenant evicted. Re-letting begun. Cost: $") + relettingCost + "M.";
          }
        },
        {
          label:  __LS("📉 Grant rent concession — reduce 20% until market recovers"),
          detail: __LS("NOI on this property drops 20% ($") + concession + __LS("M/qtr).\n") +
                  __LS("Lasts until market cycle returns to Expanding.\n") +
                  __LS("No cash cost. Tenant stays.\n") +
                  __LS("COST TYPE: Income (unknown duration)"),
          costType: __LS("income"),
          outcome: function() {
            prop.concessionActive = true;
            prop.annualNOI = fmt(prop.annualNOI * 0.80);
            var ha = Board.getDirectorState(__LS("hassan"));
            if (ha) ha.attitude = Math.min(10, ha.attitude + 0.5);
            return __LS("Concession granted. NOI reduced 20% until market recovers.");
          }
        },
        {
          label:  __LS("💡 Spend 1 Political Capital — city retention scheme"),
          detail: __LS("Use board connections to access city business support.\n") +
                  __LS("Tenant saved at zero cash cost, full rent preserved.\n") +
                  __LS("COST TYPE: 1 Political Capital"),
          costType: __LS("capital"),
          cost: 1,
          outcome: function() {
            var ok = Board.getDirectorState(__LS("okafor"));
            if (ok) ok.attitude = Math.min(10, ok.attitude + 0.3);
            return __LS("City retention scheme approved. Tenant remains at full rent.");
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // EVENT 2: DISTRESSED PROPERTY OPPORTUNITY
  // Trigger: contracting or recession, 10% chance
  // ----------------------------------------------------------
  function checkDistressedProperty() {
    var cycle = GameState.market.cycle;
    if (cycle !== "contracting" && cycle !== "recession") return null;
    return Math.random() < 0.16 ? true : null;
  }

  function generateDistressedProperty() {
    var sectors   = [__LS("office"),__LS("retail"),__LS("industrial"),__LS("multifamily")];
    var locations = [__LS("tier1"),__LS("tier2"),__LS("suburban")];
    var s = pick(sectors), l = pick(locations);
    var prop = Properties.generateProperty(s, l, false, true);
    var price = fmt(prop.currentValue * 0.65, 1); // 35% discount
    prop.askingPrice = price;
    var interestCost = fmt(price * (GameState.market.baseInterestRate + GameState.credit.spread) / 100 / 4, 2);

    return {
      id:       __LS("distressed_property"),
      prop:     prop,
      headline: __LS("🏢 Distressed Property Available"),
      body:     prop.name + " (" + s + " · " + l + __LS(") at 35% below market.\n") +
                __LS("Market value: $") + fmt(prop.currentValue,1) + __LS("M | Asking: $") + price + "M\n" +
                __LS("NOI: $") + fmt(prop.annualNOI,1) + __LS("M/yr | Occupancy: ") + fmt(prop.occupancy*100,0) + "%",
      choices: [
        {
          label:  __LS("💰 Buy with cash — $") + price + "M",
          detail: __LS("Immediate acquisition at 35% discount. Uses your cash on hand.\n") +
                  __LS("COST TYPE: Cash ($") + price + "M)",
          costType: __LS("cash"),
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= parseFloat(price); },
          checkMsg: __LS("Not enough cash — try financing it with debt instead."),
          outcome: function() {
            GameState.balance.cash = fmt(GameState.balance.cash - parseFloat(price));
            prop.purchasePrice = parseFloat(price);
            prop.quarterOwned  = 0;
            GameState.portfolio.push(prop);
            GameState.board.acquisitionsThisYear = (GameState.board.acquisitionsThisYear||0)+1;
            var ch = Board.getDirectorState(__LS("chen"));
            if (ch) ch.attitude = Math.min(10, ch.attitude+1.0);
            return prop.name + __LS(" acquired for $") + price + __LS("M — 35% below market.");
          }
        },
        {
          label:  __LS("🏦 Finance with debt — borrow $") + price + "M",
          detail: __LS("Take a loan to fund the purchase (subject to your borrowing limits). A CFO lets you exceed the property-backed cap.\n") +
                  __LS("COST TYPE: New debt + interest"),
          costType: __LS("none"),
          outcome: function() {
            // Try secured first; if that fails and a CFO exists, try unsecured.
            var r = Financials.issueDebt(parseFloat(price), 7, false);
            if (!r.success && typeof Staff !== "undefined" && Staff.hasRole(__LS("financial"))) {
              r = Financials.issueDebt(parseFloat(price), 7, true);
            }
            if (!r.success) {
              return __LS("Lenders wouldn't fund the full amount — you're at your borrowing ceiling. The deal fell through.");
            }
            // Debt issuance added the cash; now spend it on the property.
            GameState.balance.cash = fmt(GameState.balance.cash - parseFloat(price));
            prop.purchasePrice = parseFloat(price);
            prop.quarterOwned  = 0;
            GameState.portfolio.push(prop);
            GameState.board.acquisitionsThisYear = (GameState.board.acquisitionsThisYear||0)+1;
            var ch = Board.getDirectorState(__LS("chen"));
            if (ch) ch.attitude = Math.min(10, ch.attitude+0.8);
            return prop.name + __LS(" acquired with debt financing for $") + price + "M.";
          }
        },
        {
          label:  __LS("💡 Spend 1 Political Capital — co-investor partner"),
          detail: __LS("Bring in a silent co-investor. You fund only 50% and own 70%.\n") +
                  __LS("COST TYPE: 1 Political Capital + half the cash"),
          costType: __LS("capital"),
          cost: 1,
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= parseFloat(price) * 0.50; },
          checkMsg: __LS("Need at least half the price ($") + fmt(parseFloat(price)*0.5,1) + __LS("M) in cash for your share."),
          outcome: function() {
            var halfPrice = fmt(parseFloat(price) * 0.50);
            GameState.balance.cash = fmt(GameState.balance.cash - halfPrice);
            prop.purchasePrice = parseFloat(price);
            prop.currentValue  = fmt(prop.currentValue * 0.70);
            prop.annualNOI     = fmt(prop.annualNOI * 0.70);
            prop.quarterOwned  = 0;
            GameState.portfolio.push(prop);
            GameState.board.acquisitionsThisYear = (GameState.board.acquisitionsThisYear||0)+1;
            var ch = Board.getDirectorState(__LS("chen"));
            if (ch) ch.attitude = Math.min(10, ch.attitude+0.7);
            return prop.name + __LS(" acquired via co-investment. You own 70% for $") + halfPrice + "M.";
          }
        },
        {
          label:  __LS("🚶 Pass on it"),
          detail: __LS("Let the opportunity go. No cost."),
          costType: __LS("none"),
          outcome: function() {
            return __LS("You passed on ") + prop.name + __LS(". Another buyer will snap it up.");
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // EVENT 3: ZONING OPPORTUNITY
  // Trigger: suburban property owned, 8% chance
  // ----------------------------------------------------------
  function checkZoning() {
    var sub = GameState.portfolio.filter(function(p) { return p.location==="suburban"; });
    if (sub.length === 0) return null;
    return Math.random() < 0.22 ? pick(sub) : null;
  }

  function generateZoning(prop) {
    var valueGain = fmt(prop.currentValue * 0.20, 1);
    var noiGain   = fmt(prop.annualNOI * 0.12, 2);
    var lobbyCost = fmt(Math.max(0.5, prop.currentValue * 0.025), 2);
    var noiFee    = fmt(prop.annualNOI * 0.05 / 4, 2); // quarterly planning fee

    return {
      id:       __LS("zoning_opportunity"),
      prop:     prop,
      headline: __LS("📋 Zoning Change Opportunity"),
      body:     __LS("City planning is reviewing mixed-use zoning for ") + prop.name + ".\n" +
                __LS("Approval adds residential use rights — value +$") + valueGain + __LS("M, NOI +$") + noiGain + __LS("M/yr.\n") +
                __LS("You must decide this quarter."),
      choices: [
        {
          label:  __LS("💰 Formal application — $") + lobbyCost + __LS("M in fees"),
          detail: __LS("60% approval: value +$") + valueGain + __LS("M, NOI +$") + noiGain + __LS("M/yr.\n") +
                  __LS("40% rejected: fees lost.\n") +
                  __LS("COST TYPE: Cash ($") + lobbyCost + __LS("M immediate, risky)"),
          costType: __LS("cash"),
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= parseFloat(lobbyCost); },
          checkMsg: __LS("Insufficient cash for application fees."),
          outcome: function() {
            GameState.balance.cash = fmt(GameState.balance.cash - parseFloat(lobbyCost));
            if (Math.random() < 0.60) {
              prop.currentValue = fmt(prop.currentValue + parseFloat(valueGain));
              prop.annualNOI    = fmt(prop.annualNOI + parseFloat(noiGain));
              return __LS("Zoning approved! ") + prop.name + __LS(" value +$") + valueGain + "M.";
            }
            return __LS("Application rejected. $") + lobbyCost + __LS("M in fees lost.");
          }
        },
        {
          label:  __LS("📉 Self-fund planning process — reduces NOI"),
          detail: __LS("Dedicate internal resources. Slower (2 quarters).\n") +
                  __LS("NOI reduced $") + noiFee + __LS("M/qtr for 2 quarters while process runs.\n") +
                  __LS("75% approval rate — more thorough.\n") +
                  __LS("COST TYPE: Income ($") + noiFee + __LS("M/qtr for 2 quarters)"),
          costType: __LS("income"),
          outcome: function() {
            prop.zoningInProgress = 2; // quarters remaining
            prop.annualNOI = fmt(prop.annualNOI * 0.95);
            prop.zoningValueGain = parseFloat(valueGain);
            prop.zoningNOIGain   = parseFloat(noiGain);
            prop.zoningSuccessRate = 0.75;
            return __LS("Internal planning process started. Takes 2 quarters. NOI slightly reduced.");
          }
        },
        {
          label:  __LS("💡 Spend 2 Political Capital — board connections"),
          detail: __LS("Board network fast-tracks approval.\n") +
                  __LS("90% success rate. No cash. Instant.\n") +
                  __LS("COST TYPE: 2 Political Capital"),
          costType: __LS("capital"),
          cost: 2,
          outcome: function() {
            if (Math.random() < 0.90) {
              prop.currentValue = fmt(prop.currentValue + parseFloat(valueGain));
              prop.annualNOI    = fmt(prop.annualNOI + parseFloat(noiGain));
              return __LS("Board connections secured approval. ") + prop.name + __LS(" value +$") + valueGain + "M.";
            }
            return __LS("Despite connections, planning committee rejected the application.");
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // EVENT 4: TENANT EXPANSION REQUEST
  // Trigger: property > 85% occupancy, 12% chance
  // ----------------------------------------------------------
  function checkExpansion() {
    var candidates = GameState.portfolio.filter(function(p) {
      return p.occupancy >= 0.85 && p.occupancy < 0.97;
    });
    return candidates.length > 0 && Math.random() < 0.30 ? pick(candidates) : null;
  }

  function generateExpansion(prop) {
    var tenant   = pick(TENANT_NAMES);
    var noiBoost = fmt(prop.annualNOI * 0.15, 2);
    var incentive= fmt(prop.annualNOI * 0.05, 2); // fit-out incentive cost

    return {
      id:       __LS("tenant_expansion"),
      prop:     prop,
      headline: __LS("📈 Tenant Expansion Request"),
      body:     tenant + __LS(" at ") + prop.name + __LS(" wants to expand into vacant space.\n") +
                __LS("Current occupancy: ") + fmt(prop.occupancy*100,0) + __LS("% → potential: 97%\n") +
                __LS("They need your answer this quarter."),
      choices: [
        {
          label:  __LS("💰 Offer fit-out incentive — $") + incentive + "M",
          detail: __LS("Pay tenant fit-out costs to secure them immediately.\n") +
                  __LS("Occupancy → 97%. Lease locked 5 years.\n") +
                  __LS("NOI +") + noiBoost + __LS("M/yr guaranteed.\n") +
                  __LS("COST TYPE: Cash ($") + incentive + __LS("M immediate)"),
          costType: __LS("cash"),
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= parseFloat(incentive); },
          checkMsg: __LS("Insufficient cash for fit-out incentive."),
          outcome: function() {
            GameState.balance.cash = fmt(GameState.balance.cash - parseFloat(incentive));
            prop.occupancy  = 0.97;
            prop.annualNOI  = fmt(prop.annualNOI * 1.15);
            return tenant + __LS(" expansion secured with incentive. Occupancy 97%, NOI +") + noiBoost + __LS("M/yr.");
          }
        },
        {
          label:  __LS("📉 Negotiate 15% rent increase — risk tenant walks"),
          detail: __LS("Push for higher rent on expanded space.\n") +
                  __LS("60%: occupancy 97%, NOI +") + noiBoost + __LS("M/yr.\n") +
                  __LS("40%: tenant declines entirely, occupancy drops 10%.\n") +
                  __LS("COST TYPE: Income risk (no upfront cost but downside possible)"),
          costType: __LS("income"),
          outcome: function() {
            if (Math.random() < 0.60) {
              prop.occupancy = 0.97;
              prop.annualNOI = fmt(prop.annualNOI * 1.15);
              return tenant + __LS(" accepted 15% increase. Occupancy 97%, NOI +") + noiBoost + __LS("M/yr.");
            }
            prop.occupancy = fmt(Math.max(0.60, prop.occupancy - 0.10), 3);
            return tenant + __LS(" rejected the increase and reduced their footprint. Occupancy fell 10%.");
          }
        },
        {
          label:  __LS("💡 Spend 1 Political Capital — lock in anchor status"),
          detail: __LS("Use connections to formalize as anchor tenant.\n") +
                  __LS("Occupancy → 97%. 7-year lease. NOI +") + noiBoost + __LS("M/yr.\n") +
                  __LS("No cash cost. Best lease terms in market.\n") +
                  __LS("COST TYPE: 1 Political Capital"),
          costType: __LS("capital"),
          cost: 1,
          outcome: function() {
            prop.occupancy = 0.97;
            prop.annualNOI = fmt(prop.annualNOI * 1.15);
            var ha = Board.getDirectorState(__LS("hassan"));
            if (ha) ha.attitude = Math.min(10, ha.attitude + 0.5);
            return tenant + __LS(" locked in as anchor for 7 years. Occupancy 97%, NOI +") + noiBoost + __LS("M/yr.");
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // EVENT 5: ACTIVIST INVESTOR
  // Trigger: Year 3+, share price down >15%, 8% per year
  // ----------------------------------------------------------
  function checkActivist() {
    if (GameState.meta.year < 3) return null;
    var start = GameState.board.startYearSharePrice || GameState.company.sharePrice;
    if (GameState.company.sharePrice > start * 0.85) return null;
    return Math.random() < 0.08 ? true : null;
  }

  function generateActivist() {
    var funds  = [__LS("Citadel Partners"),__LS("Elliott Management"),__LS("Third Point LLC"),__LS("ValueAct Capital")];
    var fund   = pick(funds);
    var newDiv = fmt(GameState.company.dividendPerShare * 1.15, 2);
    var gaoCut = fmt(GameState.pnl.gAndA * 0.10, 2);

    return {
      id:       __LS("activist_investor"),
      headline: __LS("📢 Activist Investor Takes Stake"),
      body:     fund + __LS(" acquired 6% of ") + GameState.company.name + __LS(" and filed a public letter.\n") +
                __LS("They cite poor share performance and demand immediate changes."),
      choices: [
        {
          label:  __LS("💰 Cut G&A costs — $") + gaoCut + __LS("M savings per quarter"),
          detail: __LS("Restructure management team. G&A -10% immediately.\n") +
                  __LS("Activist satisfied. Share price +5%.\n") +
                  __LS("Hassan -0.5 (operational disruption).\n") +
                  __LS("COST TYPE: Cash (severance $") + fmt(parseFloat(gaoCut)*2,2) + __LS("M one-time)"),
          costType: __LS("cash"),
          outcome: function() {
            var severance = parseFloat(gaoCut) * 2;
            GameState.balance.cash = fmt(GameState.balance.cash - severance);
            GameState.company.sharePrice = fmt(GameState.company.sharePrice * 1.05);
            var ha = Board.getDirectorState(__LS("hassan"));
            if (ha) ha.attitude = Math.max(0, ha.attitude - 0.5);
            var pe = Board.getDirectorState(__LS("petrova"));
            if (pe) pe.attitude = Math.min(10, pe.attitude + 0.5);
            return fund + __LS(" satisfied with restructuring. Share price +5%.");
          }
        },
        {
          label:  __LS("📉 Commit to dividend increase to $") + newDiv + __LS("/share"),
          detail: __LS("Raise dividend 15% — permanent income commitment.\n") +
                  __LS("Share price +8%. Activist backs off.\n") +
                  __LS("Williams +1.0.\n") +
                  __LS("COST TYPE: Income (permanent dividend increase)"),
          costType: __LS("income"),
          outcome: function() {
            Financials.setDividend(parseFloat(newDiv));
            GameState.company.sharePrice = fmt(GameState.company.sharePrice * 1.08);
            var w = Board.getDirectorState(__LS("williams"));
            if (w) w.attitude = Math.min(10, w.attitude + 1.0);
            return fund + __LS(" satisfied with dividend commitment. Share +8%.");
          }
        },
        {
          label:  __LS("💡 Spend 2 Political Capital — negotiate privately"),
          detail: __LS("Private meeting. No public commitments.\n") +
                  __LS("Activist reduces stake quietly.\n") +
                  __LS("Board stays united. No financial cost.\n") +
                  __LS("COST TYPE: 2 Political Capital"),
          costType: __LS("capital"),
          cost: 2,
          outcome: function() {
            GameState.company.sharePrice = fmt(GameState.company.sharePrice * 1.03);
            return __LS("Private deal struck. ") + fund + __LS(" agreed to reduce stake. No public commitments.");
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // EVENT 6: DISTRESSED MICRO-REIT ACQUISITION (very rare)
  // Trigger: Year 3+, BBB+ rating, 4% per year
  // ----------------------------------------------------------
  function checkMicroReit() {
    if (GameState.meta.year < 3) return null;
    var order = [__LS("CCC"),"B",__LS("BB"),__LS("BBB"),"A",__LS("AA"),__LS("AAA")];
    if (order.indexOf(GameState.credit.rating) < order.indexOf("BBB")) return null;
    return Math.random() < 0.04 ? true : null;
  }

  // CFO preferred-stock lifeline — once per game, only when the CFO is hired
  // and the company is genuinely stressed (negative AFFO or low cash).
  function checkPreferredOffer() {
    return null;   // round 17b: retired. Preferred shares are only sold for the big story decisions, with the board's approval (financials.js)
    if (typeof Staff === "undefined" || !Staff.hasRole(__LS("financial"))) return null;
    if (GameState.preferred && GameState.preferred.issued) return null;
    if (GameState._preferredOffered) return null;
    // Broader stress detection: negative AFFO, low cash, OR cash draining fast.
    var lowCash   = GameState.balance.cash < 15;
    var negAffo   = GameState.pnl && GameState.pnl.affo < 0;
    var draining  = GameState.pnl && GameState.pnl.retainedCash < -2; // losing >$2M/qtr
    var stressed  = lowCash || negAffo || draining;
    if (!stressed) return null;
    // When genuinely stressed, the CFO reliably steps in (not a coin flip).
    return Math.random() < 0.85 ? true : null;
  }

  function generatePreferredOffer() {
    GameState._preferredOffered = true;
    var cfo = Staff.getStaff(__LS("financial"));
    var cfoName = cfo ? cfo.name : __LS("Your CFO");
    // round 17: same terms as every other preferred issue (financials.js), sized to the 30% cap
    var rate = Financials.prefRate ? Financials.prefRate() : 0.065, par = 25;
    var proceeds = Math.max(5, Math.min(75, Math.floor(Financials.prefRoom ? Financials.prefRoom() : 75)));
    var shares = fmt(proceeds / par);
    var qtrCost = fmt(proceeds * rate / 4);
    return {
      id: __LS("preferred_offer"),
      title: "💼 " + cfoName + __LS(" — Preferred Stock Opportunity"),
      isMacro: false,
      body: cfoName + __LS(" (CFO): \"Boss, I've worked my connections at the banks and pension funds. We can issue ") + shares + __LS("M preferred shares at $") + par + __LS(" par — $") + proceeds + __LS("M, fully spoken for by Halverson Bank and the Westgate County pension fund. The rate's just ") + (rate*100) + __LS("% annually ($") + qtrCost + __LS("M/quarter), paid before common dividends. It's not debt, so it won't touch our leverage or credit rating — pure breathing room. Shall I close it?\""),
      choices: [
        {
          label: __LS("Issue $") + proceeds + __LS("M preferred (") + (rate * 100).toFixed(1) + "%)",
          detail: "$" + fmt(proceeds * rate) + __LS("M a year to the preferred holders, paid before the common dividend. Not debt."),
          costType: __LS("none"),
          apply: function() {
            var r = Financials.issuePreferredFor ? Financials.issuePreferredFor(proceeds) : Financials.issuePreferred(shares, par, rate);
            return r.message;
          }
        },
        {
          label: __LS("Decline — keep the cap table clean"),
          detail: __LS("No new preferred shares."),
          costType: __LS("none"),
          apply: function() { return __LS("You declined the preferred stock issuance."); }
        }
      ]
    };
  }

  // CFO-gated one-time PRIVATE PLACEMENT — a $100M high-yield institutional
  // loan. In v1 this only unlocked during the Celestial Heights build; with
  // that storyline removed (A.12) it now unlocks on genuine balance-sheet
  // stress, which is when a real REIT would reach for private capital:
  // leverage above 55% or thin interest coverage, from Y4 onward.
  function checkPrivatePlacement() {
    return null;   // round 35: retired. Boss Alex: it came when he did not need it. The CFO's rescue facility (story.js, Harlow) replaces it
    if (typeof Staff === "undefined" || !Staff.hasRole(__LS("financial"))) return null;
    if (GameState._privatePlacementUsed) return null;
    if (GameState.meta.year < 4) return null;
    var d2a = GameState.ratios.debtToAssets || 0;
    var cov = GameState.ratios.interestCoverage || 99;
    if (d2a < 0.55 && cov > 1.6) return null;   // not stressed enough to need it
    return true;
  }

  function generatePrivatePlacement() {
    GameState._privatePlacementUsed = true;
    var cfo = Staff.getStaff(__LS("financial"));
    var cfoName = cfo ? cfo.name : __LS("Your CFO");
    var amount = 100, rate = 9.5, years = 8;
    return {
      id: __LS("private_placement"),
      title: "💼 " + cfoName + __LS(" — Private Placement Opportunity"),
      isMacro: false,
      body: cfoName + __LS(" (CFO): \"Boss, with our leverage where it is, the public debt markets are tapped out — but I've arranged a <strong>private placement</strong>. A consortium of insurance companies and a sovereign fund will lend us <strong>$") + amount + __LS("M</strong> directly, ") + years + __LS("-year term at <strong>") + rate + __LS("%</strong>. It's expensive and unsecured, but it's committed capital that doesn't touch our LTV — exactly the bridge we need. This is a one-time window. Take it?\""),
      choices: [
        {
          label: __LS("Accept $") + amount + __LS("M private placement (") + rate + "%)",
          costType: __LS("none"),
          apply: function() {
            GameState.debtTranches.push({
              id: __LS("pp") + Date.now(),
              amount: amount,
              rate: rate,
              maturityQuarter: GameState.meta.quarter,
              maturityYear: GameState.meta.year + years,
              quartersUntilMaturity: years * 4,
              label: rate + __LS("% Private Placement due Y") + (GameState.meta.year + years) + "Q" + GameState.meta.quarter,
              unsecured: true,
            });
            GameState.balance.cash = fmt(GameState.balance.cash + amount);
            if (typeof News !== "undefined" && News.add) News.add(GameState.company.name + __LS(" secures a $") + amount + __LS("M private placement from institutional lenders to fund construction."), "capital");
            return __LS("Private placement closed. $") + amount + __LS("M in committed capital raised at ") + rate + __LS("% — your bridge through the construction years.");
          }
        },
        {
          label: __LS("Decline — find another way"),
          costType: __LS("none"),
          apply: function() { return __LS("You declined the private placement. The construction drain continues."); }
        }
      ]
    };
  }

  function generateMicroReit() {
    var sectors   = [__LS("office"),__LS("retail"),__LS("industrial")];
    var locations = [__LS("tier2"),__LS("tier2"),__LS("suburban")];
    var props = [], totalValue = 0, totalNOI = 0;

    for (var i = 0; i < 3; i++) {
      var p = Properties.generateProperty(sectors[i], locations[i], false, true);
      p.occupancy     = fmt(0.60 + Math.random()*0.15, 3);
      p.currentValue  = fmt(p.currentValue * 0.65);
      p.purchasePrice = p.currentValue;
      p.quarterOwned  = 0;
      p.annualNOI     = fmt(p.annualNOI * p.occupancy / 0.88);
      props.push(p);
      totalValue += p.currentValue;
      totalNOI   += p.annualNOI;
    }

    var totalV    = fmt(totalValue, 1);
    var totalNOIf = fmt(totalNOI, 1);
    var inheritedDebt = fmt(totalValue * 0.55, 1);
    var cashNeeded    = fmt(totalValue * 0.45, 1);
    var rate = fmt(GameState.market.baseInterestRate + GameState.credit.spread + 1.5, 2);
    var interestCost  = fmt(parseFloat(inheritedDebt) * parseFloat(rate) / 100 / 4, 2);

    return {
      id:       __LS("micro_reit"),
      props:    props,
      headline: __LS("🏦 Distressed Micro-REIT Available"),
      body:     __LS("A private REIT with 3 properties is in administration. 35% below NAV.\n") +
                props.map(function(p) {
                  return "▸ " + p.name + " (" + p.sector + ") $" + fmt(p.currentValue,1) + "M | " + fmt(p.occupancy*100,0) + __LS("% occ");
                }).join("\n") +
                __LS("\nTotal: $") + totalV + __LS("M | Inherited debt: $") + inheritedDebt + "M\n" +
                __LS("Debt interest cost: $") + interestCost + __LS("M/qtr"),
      choices: [
        {
          label:  __LS("💰 Acquire — cash funded ($") + cashNeeded + __LS("M equity)"),
          detail: __LS("+3 properties, $") + inheritedDebt + __LS("M inherited debt on balance sheet.\n") +
                  __LS("Leverage jumps. Chen +2.0 | Okafor -1.5.\n") +
                  __LS("COST TYPE: Cash ($") + cashNeeded + __LS("M immediate)"),
          costType: __LS("cash"),
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= parseFloat(cashNeeded); },
          checkMsg: __LS("Need $") + cashNeeded + __LS("M cash for equity portion."),
          outcome: function() {
            GameState.balance.cash = fmt(GameState.balance.cash - parseFloat(cashNeeded));
            props.forEach(function(p) { GameState.portfolio.push(p); });
            GameState.debtTranches.push({
              id: __LS("d_micro_")+Date.now(), amount: parseFloat(inheritedDebt),
              rate: parseFloat(rate), maturityQuarter: GameState.meta.quarter,
              maturityYear: GameState.meta.year+5, quartersUntilMaturity: 20,
              label: rate+__LS("% Inherited Debt due Y")+(GameState.meta.year+5)
            });
            GameState.board.acquisitionsThisYear = (GameState.board.acquisitionsThisYear||0)+3;
            var ch=Board.getDirectorState(__LS("chen")); if(ch) ch.attitude=Math.min(10,ch.attitude+2.0);
            var ok=Board.getDirectorState(__LS("okafor")); if(ok) ok.attitude=Math.max(0,ok.attitude-1.5);
            return __LS("Micro-REIT acquired. 3 properties added. $") + inheritedDebt + __LS("M inherited debt on balance sheet.");
          }
        },
        {
          label:  __LS("📉 Acquire — cut dividend 20% to fund it"),
          detail: __LS("Reduce dividend to free up cash for acquisition.\n") +
                  __LS("+3 properties, $") + inheritedDebt + __LS("M inherited debt.\n") +
                  __LS("Williams -1.0 | Chen +2.0.\n") +
                  __LS("COST TYPE: Income (permanent dividend reduction)"),
          costType: __LS("income"),
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= parseFloat(cashNeeded)*0.5; },
          checkMsg: __LS("Need at least $") + fmt(parseFloat(cashNeeded)*0.5,1) + __LS("M cash."),
          outcome: function() {
            var partCash = fmt(parseFloat(cashNeeded)*0.5);
            GameState.balance.cash = fmt(GameState.balance.cash - partCash);
            var newDiv = fmt(GameState.company.dividendPerShare * 0.80, 2);
            Financials.setDividend(newDiv);
            props.forEach(function(p) { GameState.portfolio.push(p); });
            GameState.debtTranches.push({
              id: __LS("d_micro2_")+Date.now(), amount: parseFloat(inheritedDebt),
              rate: parseFloat(rate), maturityQuarter: GameState.meta.quarter,
              maturityYear: GameState.meta.year+5, quartersUntilMaturity: 20,
              label: rate+__LS("% Inherited Debt due Y")+(GameState.meta.year+5)
            });
            GameState.board.acquisitionsThisYear = (GameState.board.acquisitionsThisYear||0)+3;
            var ch=Board.getDirectorState(__LS("chen")); if(ch) ch.attitude=Math.min(10,ch.attitude+2.0);
            var w=Board.getDirectorState(__LS("williams")); if(w) w.attitude=Math.max(0,w.attitude-1.0);
            return __LS("Micro-REIT acquired. Dividend cut to $") + newDiv + __LS("/share. Williams displeased.");
          }
        },
        {
          label:  __LS("💡 Spend 2 Political Capital — bring silent partner"),
          detail: __LS("Use connections to bring in an institutional co-investor.\n") +
                  __LS("You fund 30%, get 60% of properties.\n") +
                  __LS("Much lower cash cost: $") + fmt(parseFloat(cashNeeded)*0.30,1) + "M.\n" +
                  __LS("COST TYPE: 2 Political Capital"),
          costType: __LS("capital"),
          cost: 2,
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= parseFloat(cashNeeded)*0.30; },
          checkMsg: __LS("Need $") + fmt(parseFloat(cashNeeded)*0.30,1) + __LS("M cash."),
          outcome: function() {
            var partCash = fmt(parseFloat(cashNeeded)*0.30);
            GameState.balance.cash = fmt(GameState.balance.cash - partCash);
            props.forEach(function(p) {
              p.currentValue = fmt(p.currentValue * 0.60);
              p.annualNOI    = fmt(p.annualNOI * 0.60);
              GameState.portfolio.push(p);
            });
            GameState.debtTranches.push({
              id: __LS("d_micro3_")+Date.now(), amount: fmt(parseFloat(inheritedDebt)*0.60),
              rate: parseFloat(rate), maturityQuarter: GameState.meta.quarter,
              maturityYear: GameState.meta.year+5, quartersUntilMaturity: 20,
              label: rate+__LS("% Inherited Debt (60% share) due Y")+(GameState.meta.year+5)
            });
            GameState.board.acquisitionsThisYear = (GameState.board.acquisitionsThisYear||0)+3;
            var ch=Board.getDirectorState(__LS("chen")); if(ch) ch.attitude=Math.min(10,ch.attitude+1.5);
            return __LS("Co-investor brought in. 60% ownership of 3 properties for $") + partCash + "M.";
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // NEW EVENT A: LABOUR UNION WALKOUT (Year 3+)
  // pay-now (lawyer, one-time) vs bleed-later (G&A up) vs capital
  // ----------------------------------------------------------
  function checkUnionWalkout() {
    if (GameState.meta.year < 3) return null;
    if (onCooldown(__LS("union_walkout"))) return null;
    return Math.random() < 0.20 ? true : null;
  }
  function generateUnionWalkout() {
    var gaHit   = fmt(0.4 + GameState.portfolio.length * 0.05, 1); // permanent $/q
    var lawyer  = fmt(gaHit * 6, 1);                               // one-time, ~6q worth
    return {
      id: __LS("union_walkout"),
      headline: __LS("🪧 Labour Union Walkout Threatened"),
      body: __LS("The union representing your building management and maintenance staff threatens an immediate strike, citing wage stagnation amid inflation. Operations across the portfolio are at risk."),
      choices: [
        {
          label: __LS("🤝 Agree to wage increase (G&A +$") + gaHit + __LS("M/qtr, permanent)"),
          detail: __LS("Settle now. Avoids disruption but a permanent operating cost.\nCOST TYPE: Recurring G&A"),
          costType: __LS("income"),
          outcome: function() {
            GameState._gaSurcharge = fmt((GameState._gaSurcharge || 0) + gaHit);
            return __LS("You settled with the union. G&A rises $") + gaHit + __LS("M/quarter going forward.");
          }
        },
        {
          label: __LS("⚖️ Hire a labour lawyer (one-time $") + lawyer + "M)",
          detail: __LS("Threaten legal action and renegotiate. Cheaper over time than the permanent raise — if you have the cash.\nCOST TYPE: Cash (one-time)"),
          costType: __LS("cash"),
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= lawyer; },
          checkMsg: __LS("Need $") + lawyer + __LS("M cash to retain counsel."),
          outcome: function() {
            GameState.balance.cash = fmt(GameState.balance.cash - lawyer);
            return __LS("Your lawyer defused the strike for a one-time $") + lawyer + __LS("M. No permanent cost.");
          }
        },
        {
          label: __LS("💡 Spend 2 Political Capital — calm them through connections"),
          detail: __LS("Use your influence and goodwill to broker peace. No financial cost.\nCOST TYPE: 2 Political Capital"),
          costType: __LS("capital"),
          cost: 2,
          outcome: function() {
            return __LS("You leaned on your political connections. The union stood down at no financial cost.");
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // NEW EVENT B: ACTIVIST SHORT-SELLER (Year 4+)
  // PR (one-time cash) vs do-nothing (-20% price shock) vs capital
  // ----------------------------------------------------------
  function checkShortSeller() {
    if (GameState.meta.year < 4) return null;
    if (onCooldown(__LS("short_seller"))) return null;
    return Math.random() < 0.15 ? true : null;
  }
  function generateShortSeller() {
    var funds = [__LS("Kerrisdale Capital"),__LS("Muddy Waters"),__LS("Hindenburg Research"),__LS("Glaucus Research")];
    var fund  = pick(funds);
    var prCost = fmt(2 + GameState.portfolio.length * 0.2, 1);
    return {
      id: __LS("short_seller"),
      headline: __LS("🔻 Activist Short-Seller Attack"),
      body: fund + __LS(" published a 40-page dossier claiming ") + GameState.company.name + __LS("'s assets are vastly overvalued, and announced a large short position. The market is reacting."),
      choices: [
        {
          label: __LS("📣 Launch a PR & investor-relations campaign (one-time $") + prCost + "M)",
          detail: __LS("Aggressively rebut the report. Share price protected.\nCOST TYPE: Cash (one-time)"),
          costType: __LS("cash"),
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= prCost; },
          checkMsg: __LS("Need $") + prCost + __LS("M cash for the campaign."),
          outcome: function() {
            GameState.balance.cash = fmt(GameState.balance.cash - prCost);
            return __LS("Your IR campaign rebutted the dossier. Share price held steady.");
          }
        },
        {
          label: __LS("💡 Spend 2 Political Capital — discredit them quietly"),
          detail: __LS("Use your network to undermine the short thesis behind the scenes.\nCOST TYPE: 2 Political Capital"),
          costType: __LS("capital"),
          cost: 2,
          outcome: function() {
            return __LS("Your connections quietly discredited the attack. Share price unaffected.");
          }
        },
        {
          label: __LS("🤷 Do nothing — ride it out"),
          detail: __LS("Ignore the noise. Share price drops ~20% now, then drifts back over time.\nCOST TYPE: Share price shock"),
          costType: __LS("none"),
          outcome: function() {
            shockSharePrice(-0.20);
            var pe = Board.getDirectorState(__LS("petrova"));
            if (pe) pe.attitude = Math.max(0, pe.attitude - 1.0);
            return __LS("You ignored the short-seller. Share price fell ~20% — it should recover gradually.");
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // NEW EVENT C: CARBON EMISSIONS MANDATE (Year 5+)
  // pay-to-install (one-time) vs penalties (recurring 7q) vs capital
  // ----------------------------------------------------------
  function checkCarbonMandate() {
    if (GameState.meta.year < 5) return null;
    if (onCooldown(__LS("carbon_mandate"))) return null;
    return Math.random() < 0.18 ? true : null;
  }
  function generateCarbonMandate() {
    var installCost = fmt(4 + GameState.portfolio.length * 0.4, 1); // one-time
    var penalty     = fmt(0.8 + GameState.portfolio.length * 0.08, 1); // per quarter x7
    return {
      id: __LS("carbon_mandate"),
      headline: __LS("🌿 Carbon Emissions Mandate"),
      body: __LS("A coalition of municipal governments introduced a stringent 'Green Building' ordinance for commercial real estate. You must cut emissions across your Tier 1 and Tier 2 properties this year, or face severe recurring penalties."),
      choices: [
        {
          label: __LS("🏗️ Pay to retrofit now (one-time $") + installCost + "M)",
          detail: __LS("Install compliant systems portfolio-wide. Done with it.\nCOST TYPE: Cash (one-time)"),
          costType: __LS("cash"),
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= installCost; },
          checkMsg: __LS("Need $") + installCost + __LS("M cash for the retrofit."),
          outcome: function() {
            GameState.balance.cash = fmt(GameState.balance.cash - installCost);
            return __LS("Retrofit complete. You're compliant — no penalties.");
          }
        },
        {
          label: __LS("💡 Spend 3 Political Capital — secure an exemption"),
          detail: __LS("Lobby for a compliance waiver. No financial cost.\nCOST TYPE: 3 Political Capital"),
          costType: __LS("capital"),
          cost: 3,
          outcome: function() {
            return __LS("You secured a regulatory exemption through your connections. No cost.");
          }
        },
        {
          label: __LS("🚫 Refuse — accept the penalties"),
          detail: __LS("Pay recurring fines of $") + penalty + __LS("M/qtr for 7 quarters (Unusual Items).\nCOST TYPE: Recurring penalty"),
          costType: __LS("none"),
          outcome: function() {
            if (!GameState._recurringPenalties) GameState._recurringPenalties = [];
            GameState._recurringPenalties.push({ amount: penalty, quartersLeft: 7, source: __LS("Carbon non-compliance") });
            return __LS("You refused to comply. Fines of $") + penalty + __LS("M/quarter will hit for the next 7 quarters.");
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // NEW EVENT D: KEY MANAGER DEFECTION (Year 3+)
  // counter-offer (one-time + small permanent) vs let-walk (NOI drift)
  // vs promote-from-within (free gamble)
  // ----------------------------------------------------------
  function checkTalentDefection() {
    if (GameState.meta.year < 3) return null;
    if (GameState.portfolio.length < 2) return null;
    if (onCooldown(__LS("talent_defection"))) return null;
    return Math.random() < 0.16 ? true : null;
  }
  function generateTalentDefection() {
    var bonus  = fmt(2 + GameState.portfolio.length * 0.15, 1); // one-time
    var gaBump = 0.2;                                            // small permanent
    return {
      id: __LS("talent_defection"),
      headline: __LS("👔 Star Property Manager Poached"),
      body: __LS("A rival REIT is trying to poach your best-performing property manager, who oversees your strongest assets. Lose them and occupancy could slip."),
      choices: [
        {
          label: __LS("💵 Counter-offer to retain (one-time $") + bonus + "M + G&A +$" + gaBump + __LS("M/qtr)"),
          detail: __LS("Keep your star. Retention bonus now, modest permanent salary bump.\nCOST TYPE: Cash + small recurring"),
          costType: __LS("cash"),
          check: function() { return ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= bonus; },
          checkMsg: __LS("Need $") + bonus + __LS("M cash for the retention bonus."),
          outcome: function() {
            GameState.balance.cash = fmt(GameState.balance.cash - bonus);
            GameState._gaSurcharge = fmt((GameState._gaSurcharge || 0) + gaBump);
            return __LS("You retained your star manager. Occupancy stays strong.");
          }
        },
        {
          label: __LS("🎓 Promote from within (free — but a gamble)"),
          detail: __LS("Elevate a junior. No cost, but occupancy may dip if they're not ready (~50/50).\nCOST TYPE: Risk"),
          costType: __LS("none"),
          outcome: function() {
            if (Math.random() < 0.5) {
              return __LS("Your internal promotion worked out. No disruption, no cost.");
            } else {
              GameState.portfolio.forEach(function(p) {
                p.occupancy = fmt(Math.max(0.5, p.occupancy - 0.04), 3);
              });
              return __LS("The new manager struggled early — occupancy dipped ~4% across the portfolio.");
            }
          }
        },
        {
          label: __LS("👋 Let them walk"),
          detail: __LS("Save the money. Occupancy drifts down on your best assets for a few quarters.\nCOST TYPE: Recurring NOI drag"),
          costType: __LS("none"),
          outcome: function() {
            GameState.portfolio.forEach(function(p) {
              p.occupancy = fmt(Math.max(0.5, p.occupancy - 0.05), 3);
            });
            return __LS("You let your manager leave. Occupancy slipped ~5% on your properties.");
          }
        }
      ]
    };
  }

  // ----------------------------------------------------------
  // CHECK FOR EVENT THIS QUARTER
  // ----------------------------------------------------------
  function checkForEvent() {
    if (GameState.meta.totalQuarters < 2) return null;

    // Priority lifelines — checked BEFORE the cooldown gate so a company in
    // real trouble always sees its rescue, even if another event fired recently.
    var lifelines = [
      { check: checkPrivatePlacement, gen: generatePrivatePlacement },
      { check: checkPreferredOffer,   gen: generatePreferredOffer    },
    ];
    for (var L = 0; L < lifelines.length; L++) {
      if (lifelines[L].check()) {
        var lev = lifelines[L].gen();
        if (lev) { GameState._lastDecisionQuarter = GameState.meta.totalQuarters; return lev; }
      }
    }

    // Regular decision events respect the 2-quarter breather.
    if (GameState._lastDecisionQuarter &&
        GameState.meta.totalQuarters - GameState._lastDecisionQuarter < 2) return null;

    /* 2.0: the regular catalogue is retired — world.js owns decisions now, one
       per year from a shuffled deck. Only the two LIFELINES above still fire,
       because a company in real trouble must always be able to see its rescue.
       The list below is kept (unreferenced) so the content is not lost if we
       want to port any of it into world.js later. */
    return null;

    var checks = [
      { check: checkTenantDistress,    gen: generateTenantDistress    },
      { check: checkDistressedProperty,gen: generateDistressedProperty},
      { check: checkZoning,            gen: generateZoning            },
      { check: checkExpansion,         gen: generateExpansion         },
      { check: checkActivist,          gen: generateActivist          },
      { check: checkMicroReit,         gen: generateMicroReit         },
      { check: checkUnionWalkout,      gen: generateUnionWalkout      },
      { check: checkShortSeller,       gen: generateShortSeller       },
      { check: checkCarbonMandate,     gen: generateCarbonMandate     },
      { check: checkTalentDefection,   gen: generateTalentDefection   },
    ];

    // Shuffle so no single event type gets first-check priority each quarter
    // (Fisher-Yates). Without this, tenant distress always won the tie.
    for (var s = checks.length - 1; s > 0; s--) {
      var j = Math.floor(Math.random() * (s + 1));
      var tmp = checks[s]; checks[s] = checks[j]; checks[j] = tmp;
    }

    for (var i = 0; i < checks.length; i++) {
      var result = checks[i].check();
      if (result) {
        var evt = checks[i].gen(result === true ? undefined : result);
        if (evt) {
          GameState._lastDecisionQuarter = GameState.meta.totalQuarters;
          if (evt.id) markFired(evt.id);
          return evt;
        }
      }
    }
    return null;
  }

  // ----------------------------------------------------------
  // APPLY CHOICE
  // ----------------------------------------------------------
  function applyChoice(event, choiceIndex) {
    var choice = event.choices[choiceIndex];
    if (!choice) return { success: false, message: __LS("Invalid choice.") };

    if (choice.costType === "capital") {
      var cost = choice.cost || 1;
      if ((GameState.board.politicalCapital||0) < cost) {
        return { success: false, message: __LS("Need ") + cost + __LS(" political capital. You have ") + (GameState.board.politicalCapital||0) + "." };
      }
      GameState.board.politicalCapital -= cost;
    }

    if (choice.check && !choice.check()) {
      return { success: false, message: choice.checkMsg || __LS("Cannot select this option.") };
    }

    // round 17: the CFO lifelines use apply(), the old catalogue used outcome(); calling only outcome() froze the game
    var msg = typeof choice.outcome === "function" ? choice.outcome() : typeof choice.apply === "function" ? choice.apply() : "";
    return { success: true, message: msg };
  }

  function init() {
    GameState._lastDecisionQuarter = 0;
  }

  return { init: init, checkForEvent: checkForEvent, applyChoice: applyChoice };

}());
