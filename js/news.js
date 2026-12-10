// ============================================================
// news.js — Financial news terminal
// Purely DESCRIPTIVE headlines that translate the game's math
// into narrative consequence. No mechanical effects.
// Categories: capital, debt, dividend, rating, market, board,
//             property, staff, ambient
// ============================================================

window.News = (function() {

  function fmt(n, d) { d = d === undefined ? 1 : d; return Math.round(n * Math.pow(10,d)) / Math.pow(10,d); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // Rolling feed — newest first, capped
  var MAX_ITEMS = 60;

  function ensureFeed() {
    if (!GameState._newsFeed) GameState._newsFeed = [];
    return GameState._newsFeed;
  }

  // ----------------------------------------------------------
  // ADD a headline. category drives the colour tag.
  // ----------------------------------------------------------
  function add(text, category, tone) {
    var feed = ensureFeed();
    feed.unshift({
      text:    text,
      category: category || __LS("market"),
      tone:    tone || __LS("neutral"),   // "good" | "bad" | "neutral" | "action"
      year:    GameState.meta ? GameState.meta.year : 1,
      quarter: GameState.meta ? GameState.meta.quarter : 1,
      t:       Date.now(),
    });
    if (feed.length > MAX_ITEMS) feed.length = MAX_ITEMS;
  }

  // ----------------------------------------------------------
  // TEMPLATED HEADLINE HELPERS — translate math into narrative.
  // Called by other modules at the moment an action happens.
  // ----------------------------------------------------------
  var R = function() { return (GameState.company && GameState.company.name) ? GameState.company.name : __LS("The REIT"); };

  // Equity issuance / dilution
  function equityIssued(pctDilution, priceDropPct) {
    var sev = pctDilution >= 15 ? __LS("aggressive") : pctDilution >= 8 ? __LS("sizeable") : __LS("modest");
    if (pctDilution >= 12) {
      add(__LS("Analysts flag capital-allocation concerns after ") + R() + "'s " + sev + " " + fmt(pctDilution) + __LS("% equity raise; shares slide ") + fmt(priceDropPct) + "%.", __LS("capital"));
    } else {
      add(R() + __LS(" raises equity (") + fmt(pctDilution) + __LS("% dilution); shares ease ") + fmt(priceDropPct) + __LS("% as new stock prices in."), __LS("capital"));
    }
  }

  // Debt issued
  function debtIssued(amount, rate, years) {
    add(R() + __LS(" issues $") + fmt(amount) + __LS("M of ") + years + __LS("-year notes at ") + fmt(rate,2) + "%.", __LS("debt"));
  }

  // Dividend changes
  function dividendChanged(oldPS, newPS) {
    var pct = oldPS > 0 ? fmt((newPS - oldPS) / oldPS * 100) : 0;
    if (newPS > oldPS) {
      add(R() + __LS(" lifts quarterly dividend ") + Math.abs(pct) + __LS("% to $") + fmt(newPS,2) + __LS("/share; income investors cheer."), __LS("dividend"));
    } else if (newPS < oldPS) {
      add(R() + __LS(" cuts dividend ") + Math.abs(pct) + __LS("% to $") + fmt(newPS,2) + __LS("/share; market reads it as a warning sign."), __LS("dividend"));
    }
  }

  // Credit rating change
  function ratingChanged(oldR, newR, up) {
    if (up) {
      add(__LS("Credit agencies upgrade ") + R() + __LS(" to ") + newR + __LS(" on a stronger balance sheet; borrowing costs to ease."), __LS("rating"));
    } else {
      add(__LS("Credit agencies cut ") + R() + __LS(" to ") + newR + __LS("; funding costs set to rise across the board."), __LS("rating"));
    }
  }

  // Property bought / sold
  function propertyBought(name, price) {
    add(R() + __LS(" acquires ") + name + __LS(" for $") + fmt(price) + "M.", __LS("property"));
  }
  function propertySold(name, price, gain) {
    var tail = (gain !== undefined && gain !== null)
      ? (gain >= 0 ? __LS(" booking a $") + fmt(Math.abs(gain)) + __LS("M gain.") : __LS(" at a $") + fmt(Math.abs(gain)) + __LS("M loss."))
      : ".";
    add(R() + __LS(" divests ") + name + __LS(" for $") + fmt(price) + "M" + tail, __LS("property"));
  }

  // Board outcome
  function boardOutcome(text) { add(text, __LS("board")); }

  // Staff hire/fire
  function staffHired(name, title) { add(R() + __LS(" appoints ") + name + __LS(" as ") + title + ".", __LS("staff")); }
  function staffFired(name, title) { add(name + __LS(" departs ") + R() + " (" + title + ").", __LS("staff")); }

  // ----------------------------------------------------------
  // AMBIENT NEWS — flavour reflecting the market cycle/sectors.
  // Purely atmospheric, no REIT-specific consequence. 0-1 per quarter.
  // ----------------------------------------------------------
  var AMBIENT = {
    expanding: [
      __LS("Capital floods commercial real estate as investors chase yield."),
      __LS("Industrial rents hit record highs on e-commerce demand."),
      __LS("Office leasing rebounds in prime districts."),
      __LS("Multifamily occupancy tightens as renting outpaces buying."),
    ],
    stable: [
      __LS("Real estate markets steady as rate expectations settle."),
      __LS("Cap rates hold firm across major sectors this quarter."),
      __LS("Lenders report healthy appetite for quality REIT paper."),
    ],
    contracting: [
      __LS("Investors turn cautious as financing conditions tighten."),
      __LS("Retail landlords brace for softer foot traffic."),
      __LS("Cap rates drift higher as buyers demand discounts."),
    ],
    recession: [
      __LS("Commercial property values slide as the downturn deepens."),
      __LS("Distressed sales mount as overleveraged owners capitulate."),
      __LS("Credit markets freeze for all but the strongest borrowers."),
      __LS("Vacancy rises across office and retail as tenants retrench."),
    ],
  };

  function rollAmbient() {
    if (Math.random() > 0.55) return; // ~55% chance of an ambient line per quarter
    var cycle = (GameState.market && GameState.market.cycle) ? GameState.market.cycle : __LS("stable");
    var pool = AMBIENT[cycle] || AMBIENT.stable;
    add(pick(pool), __LS("ambient"));
  }

  // ----------------------------------------------------------
  // GET feed for rendering
  // ----------------------------------------------------------
  function getFeed() { return ensureFeed(); }

  function init() {
    GameState._newsFeed = [];
    add(__LS("Markets open. ") + R() + __LS(" begins operations under new leadership."), __LS("market"));
  }

  return {
    add:             add,
    equityIssued:    equityIssued,
    debtIssued:      debtIssued,
    dividendChanged: dividendChanged,
    ratingChanged:   ratingChanged,
    propertyBought:  propertyBought,
    propertySold:    propertySold,
    boardOutcome:    boardOutcome,
    staffHired:      staffHired,
    staffFired:      staffFired,
    rollAmbient:     rollAmbient,
    getFeed:         getFeed,
    init:            init,
  };

})();
