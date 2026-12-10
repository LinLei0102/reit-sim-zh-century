// ============================================================
// staff.js — Executive hiring system
// 5 roles, hidden skill revealed after 2-4 quarters,
// each unlocks a unique function. Unlock lost if fired.
// REIT Simulator Game
// ============================================================

window.Staff = (function() {

  function fmt(n, d) { d = d === undefined ? 2 : d; return Math.round(n * Math.pow(10,d)) / Math.pow(10,d); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function randBetween(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(randBetween(a, b + 1)); }

  // ----------------------------------------------------------
  // ROLE DEFINITIONS
  // ----------------------------------------------------------
  // Each role: id, title, salary range (per quarter $M), the
  // function it unlocks, and how its hidden skill scales effect.
  // ----------------------------------------------------------
  var ROLES = {
    acquisitions: {
      id:        __LS("acquisitions"),
      title:     __LS("Acquisitions Lead"),
      blurb:     __LS("Buys cheaper: sellers ask 2 to 6% less, and you hear their number. Half the fees. Finds buyers for what you sell. Pays for himself if you buy off-market (Dealroom) or sell buildings; for one market purchase a year, a luxury."),
      salaryMin: 0.3,   // round 35: was 0.4-0.9, a third dearer than the other roles after round 29's halving
      salaryMax: 0.6,
      unlocks:   __LS("Cheaper offers + the seller's price + lower fees + buyers for your listings"),
      candidateNames: [__LS("Marcus Webb"), __LS("Diana Cho"), __LS("Rafael Ortiz"), __LS("Susan Bell")],
      hints: [
        __LS("Strong track record in industrial markets."),
        __LS("Known for aggressive deal sourcing."),
        __LS("Built a reputation on off-market transactions."),
        __LS("Former investment banker turned dealmaker.")
      ],
    },
    asset: {
      id:        __LS("asset"),
      title:     __LS("Asset Manager"),
      blurb:     __LS("Unlocks lease-up, renovation and repositioning. Lifts occupancy."),
      salaryMin: 0.3,
      salaryMax: 0.7,
      unlocks:   __LS("Lease-up, renovation, repositioning + occupancy uplift"),
      candidateNames: [__LS("Priya Nair"), __LS("Tom Fletcher"), __LS("Elena Vasquez"), __LS("James Okoro")],
      hints: [
        __LS("Specialist in turning around underperforming assets."),
        __LS("Hands-on operational background."),
        __LS("Known for tenant retention expertise."),
        __LS("Came up through property management.")
      ],
    },
    cfo: {
      id:        __LS("cfo"),
      title:     __LS("Chief Financial Officer"),
      blurb:     __LS("Unlocks unsecured notes and the bond covenant amendment. In a crisis: rent deferrals for struggling shops and offices, and once a game a government loan if we qualify."),
      salaryMin: 0.3,
      salaryMax: 0.6,
      unlocks:   __LS("Unsecured notes + covenant amendment + better odds with the bank. In a crisis: rent deferrals, and a government loan if debt is 55–65% of assets. Not a bailout: borrow past that and no CFO can help."),
      candidateNames: [__LS("Margaret Liu"), __LS("David Stern"), __LS("Aisha Rahman"), __LS("Peter Novak")],
      hints: [
        __LS("Former treasury head at a large REIT."),
        __LS("Reputation for creative financing."),
        __LS("Strong relationships with credit agencies."),
        __LS("Conservative but effective capital manager.")
      ],
    },
    ir: {
      id:        __LS("ir"),
      title:     __LS("Head of Investor Relations"),
      blurb:     __LS("A slight lift to the share price. When bad news hits, wins back 30% of the drop. Brings PR campaigns more often and cheaper."),
      salaryMin: 0.2,
      salaryMax: 0.5,
      unlocks:   __LS("Softer bad news + a small price lift + better campaigns"),
      candidateNames: [__LS("Charlotte Reed"), __LS("Sam Patel"), __LS("Nina Falk"), __LS("George Adler")],
      hints: [
        __LS("Ex-equity analyst with deep market contacts."),
        __LS("Polished communicator, trusted by institutions."),
        __LS("Known for managing difficult announcements."),
        __LS("Background in financial PR.")
      ],
    },
    operations: {
      id:        __LS("operations"),
      title:     __LS("Head of Operations"),
      blurb:     __LS("Preventive maintenance cuts capex and trims G&A. Worth more as you scale."),
      salaryMin: 0.2,
      salaryMax: 0.5,
      unlocks:   __LS("Lower capex reserve + lower G&A (preventive maintenance)"),
      candidateNames: [__LS("Laura Simmons"), __LS("Hassan Ali"), __LS("Greg Thornton"), __LS("Mei Lin")],
      hints: [
        __LS("Relentless cost controller."),
        __LS("Engineering background, detail-obsessed."),
        __LS("Known for streamlining operations."),
        __LS("Built efficient teams at scale.")
      ],
    },
  };

  // ----------------------------------------------------------
  // TIERS — what the player sees (stars) maps to a hidden skill band.
  // Bands OVERLAP so a lucky cheap hire can match an unlucky premium one.
  // ----------------------------------------------------------
  var STAFF_COST = 0.5;   // round 29
  var TIERS = {
    1: { stars: "★",   skillMin: 2, skillMax: 6, costMult: 0.70, traitChance: 0.40, negBias: 0.60 },
    2: { stars: "★★",  skillMin: 4, skillMax: 8, costMult: 1.00, traitChance: 0.50, negBias: 0.35 },
    3: { stars: "★★★", skillMin: 7, skillMax: 10, costMult: 1.35, traitChance: 0.60, negBias: 0.15 },
  };

  // ----------------------------------------------------------
  // TRAITS — revealed after 2-4 quarters. Skill stays hidden forever
  // (player only feels it through results). Cost traits bake in at
  // generation. Board-drift traits apply once per year at year-end.
  // ----------------------------------------------------------
  var TRAITS = {
    // ---- generic positive (any role) ----
    frugal:     { id:__LS("frugal"),     label:__LS("Frugal"),         positive:true,  generic:true,  desc:__LS("Function cost 15% below tier norm.") },
    connected:  { id:__LS("connected"),  label:__LS("Connected"),      positive:true,  generic:true,  desc:__LS("+0.5/year to one board member (not the Chairman).") },
    efficient:  { id:__LS("efficient"),  label:__LS("Efficient"),      positive:true,  generic:true,  desc:__LS("Trims a little extra G&A each quarter.") },
    // ---- generic negative ----
    expensive:  { id:__LS("expensive"),  label:__LS("Expensive Taste"),positive:false, generic:true,  desc:__LS("Function cost 15% above tier norm.") },
    abrasive:   { id:__LS("abrasive"),   label:__LS("Abrasive"),       positive:false, generic:true,  desc:__LS("-0.5/year to one board member (not the Chairman).") },
    highmaint:  { id:__LS("highmaint"),  label:__LS("High Maintenance"),positive:false,generic:true,  desc:__LS("Small fixed G&A overhead each quarter.") },
    complacent: { id:__LS("complacent"), label:__LS("Complacent"),     positive:false, generic:true,  desc:__LS("Delivers below their tier — underperforms.") },
    // ---- role-specific positive ----
    rainmaker:  { id:__LS("rainmaker"),  label:__LS("Rainmaker"),      positive:true,  role:__LS("acquisitions"), desc:__LS("One off-market deal a year, and 1% more off every price.") },
    steady:     { id:__LS("steady"),     label:__LS("Steady"),         positive:true,  role:__LS("operations"),   desc:__LS("Preventive maintenance: 6% more off capex and overheads.") },
    disciplined:{ id:__LS("disciplined"),label:__LS("Disciplined"),    positive:true,  role:__LS("cfo"),          desc:__LS("New bonds cost 0.25% less.") },
    silvertongue:{id:__LS("silvertongue"),label:__LS("Silver Tongue"), positive:true,  role:__LS("ir"),           desc:__LS("Wins back half of a bad-news drop, not 30%.") },
  };

  function traitsForRole(roleId, positive) {
    return Object.keys(TRAITS).filter(function(k) {
      var t = TRAITS[k];
      if (t.positive !== positive) return false;
      if (t.generic) return true;
      return t.role === roleId;
    });
  }

  // ----------------------------------------------------------
  // PORTRAIT → NAME POOLS — names match each portrait's appearance
  // (gender, and ethnicity where the face clearly suggests it) so we
  // never get a bearded man called "Diana". port13 = A. Crow easter egg.
  // ----------------------------------------------------------
  // 2.0: photoreal staff faces (assets/staff/s01..s30.jpg, Sept 2026).
  // v1's cartoon port*.png set is archived in _masters/staff_v1.
  var STAFF_FACES = 30;
  var PORTRAIT_NAMES = {
    "s01.jpg": [__LS("Priya Nair"), __LS("Anjali Mehta"), __LS("Sunita Rao"), __LS("Kavya Shah"), __LS("Neha Kapoor")],          // South Asian woman, charcoal blazer
    "s02.jpg": [__LS("Tom Fletcher"), __LS("David Stern"), __LS("Peter Novak"), __LS("Greg Thornton"), __LS("Marcus Webb")],     // tired man, loosened tie
    "s03.jpg": [__LS("Sam Parker"), __LS("George Adler"), __LS("Daniel Frost"), __LS("Kevin Ross"), __LS("Eric Lund")],         // young analyst
    "s04.jpg": [__LS("Richard Vance"), __LS("Charles Mercer"), __LS("William Hale"), __LS("Robert Knox"), __LS("Edward Grant")],// stern man, 60s
    "s05.jpg": [__LS("Jake Mullins"), __LS("Danny Pike"), __LS("Ross Calder"), __LS("Nate Brooks"), __LS("Leo Hart")],          // relaxed man, open collar
    "s06.jpg": [__LS("Elena Vasquez"), __LS("Patricia Wynn"), __LS("Helen Ashford"), __LS("Rosa Marin"), __LS("Catherine Moss")],// elegant woman, 60s
    "s07.jpg": [__LS("Sebastian Cole"), __LS("Victor Lane"), __LS("Adrian Voss"), __LS("Julian Reyes"), __LS("Chris Morgan")],  // ambitious man, fade cut
    "s08.jpg": [__LS("Maya Santos"), __LS("Clarissa Tan"), __LS("Dewi Hartono"), __LS("Grace Lim"), __LS("Nina Reyes")],        // Southeast Asian woman, black blazer
    "s09.jpg": [__LS("Riya Patel"), __LS("Aisha Khan"), __LS("Nisha Kapoor"), __LS("Meera Shah"), __LS("Zara Ahmed")],          // young South Asian woman, grey blazer
    "s10.jpg": [__LS("Alexander Crow")],                                                          // the game's author (easter egg)
    "s11.jpg": [__LS("Owen Brett"), __LS("Felix Roe"), __LS("Caleb Storm"), __LS("Greg Mason"), __LS("Ethan Cole")],            // bearded man, blazer and t-shirt
    "s12.jpg": [__LS("Nadia Khoury"), __LS("Miriam Katz"), __LS("Sofia Rossi"), __LS("Layla Haddad"), __LS("Rachel Adler")],    // curly-haired woman, glasses
    "s13.jpg": [__LS("James Okoro"), __LS("Marcus Adebayo"), __LS("Daniel Mensah"), __LS("Andre Coleman"), __LS("Theo Banks")], // Black man, navy suit
    "s14.jpg": [__LS("Hank Brewer"), __LS("Bill Tucker"), __LS("Duane Foss"), __LS("Earl Maddox"), __LS("Roy Stubbs")],        // weathered man, moustache
    "s15.jpg": [__LS("Norman Pratt"), __LS("Clive Easton"), __LS("Gordon Sykes"), __LS("Ray Dobbs"), __LS("Alan Pierce")],      // bald man, grey suit
    "s16.jpg": [__LS("Anjali Rao"), __LS("Meera Shah"), __LS("Sunita Das"), __LS("Kamala Iyer"), __LS("Leela Menon")],          // South Asian woman, 50s
    "s17.jpg": [__LS("Diego Ramos"), __LS("Luis Ortega"), __LS("Mateo Cruz"), __LS("Carlos Vega"), __LS("Rafael Soto")],         // Latino man, navy suit
    "s18.jpg": [__LS("Grace Adeyemi"), __LS("Tanya Brooks"), __LS("Ruth Mensah"), __LS("Ama Owusu"), __LS("Joy Adebola")],       // Black woman, 40s
    "s19.jpg": [__LS("Howard Klein"), __LS("Martin Shaw"), __LS("Peter Doyle"), __LS("Walter Brand"), __LS("Gerald Combe")],     // bald man, white beard
    "s20.jpg": [__LS("Fiona Walsh"), __LS("Kate Morrison"), __LS("Emma Clarke"), __LS("Siobhan Kelly"), __LS("Molly Reid")],     // red hair, glasses
    "s21.jpg": [__LS("Karim Haddad"), __LS("Omar Nasser"), __LS("Tariq Mansour"), __LS("Rami Farouk"), __LS("Ziad Karam")],     // Middle Eastern man, beard
    "s22.jpg": [__LS("Judith Marsh"), __LS("Anne Keller"), __LS("Carol Webb"), __LS("Diane Foster"), __LS("Susan Hale")],       // woman, 60s, auburn hair
    "s23.jpg": [__LS("Kevin Zhou"), __LS("Ryan Park"), __LS("Daniel Kim"), __LS("Jason Liu"), __LS("Andrew Wong")],             // young East Asian man
    "s24.jpg": [__LS("Lucia Moreno"), __LS("Ana Torres"), __LS("Isabel Vega"), __LS("Carmen Diaz"), __LS("Paula Rios")],        // Latina woman, 40s
    "s25.jpg": [__LS("Victor Asante"), __LS("Paul Nwosu"), __LS("Samuel Reid"), __LS("Joseph Boateng"), __LS("Emmanuel Osei")], // Black man, grey beard
    "s26.jpg": [__LS("Shreya Joshi"), __LS("Ananya Gupta"), __LS("Kiran Desai"), __LS("Divya Menon"), __LS("Pooja Iyer")],      // young South Asian woman, ponytail
    "s27.jpg": [__LS("Adam Novak"), __LS("Luca Bianchi"), __LS("Tom Keller"), __LS("Nick Varga"), __LS("Jonah Weiss")],         // man, 30s, short beard
    "s28.jpg": [__LS("Selam Tadesse"), __LS("Hanna Bekele"), __LS("Ruth Alemu"), __LS("Miriam Haile"), __LS("Sara Getachew")],  // East African woman, pearls
    "s29.jpg": [__LS("Jacob Levin"), __LS("Sam Rosen"), __LS("Ethan Brody"), __LS("Max Feld"), __LS("Daniel Stein")],           // curly hair, glasses
    "s30.jpg": [__LS("Layla Amin"), __LS("Noor Aziz"), __LS("Mariam Saleh"), __LS("Dina Sabbagh"), __LS("Rania Hadid")],        // Middle Eastern woman, 30s
  };
  /* Alexander Crow, the easter egg, returns when he has a face:
     set CROW_FACE to his file name (e.g. "crow.jpg") and add it to assets/staff. */
  var CROW_FACE = "s10.jpg";   // round 30: s10 is Alexander himself, so his face is always Alexander Crow

  function rollTrait(roleId, tier) {
    var cfg = TIERS[tier];
    if (Math.random() > cfg.traitChance) return null;  // no trait
    var wantNegative = Math.random() < cfg.negBias;
    var pool = traitsForRole(roleId, !wantNegative);
    if (pool.length === 0) pool = traitsForRole(roleId, wantNegative); // fallback
    if (pool.length === 0) return null;
    return TRAITS[pick(pool)].id;
  }
  function generateCandidate(roleId, usedPortraits) {
    var role = ROLES[roleId];
    if (!role) return null;
    usedPortraits = usedPortraits || [];

    // Pick a tier (roughly even, slight lean to mid)
    var r = Math.random();
    var tier = r < 0.38 ? 1 : r < 0.72 ? 2 : 3;
    var cfg  = TIERS[tier];

    // Hidden skill within the tier's band
    var skill = randInt(cfg.skillMin, cfg.skillMax);

    // Base cost from role range, scaled by tier multiplier, with light noise
    var midCost = role.salaryMin + (role.salaryMax - role.salaryMin) * 0.5;
    // round 29: half what it was. A full team of five cost about $8M a year, 40% of a young REIT's rent profit;
    // real small REITs spend about 1% of assets on all overheads together.
    var cost = midCost * cfg.costMult * randBetween(0.92, 1.08) * STAFF_COST;

    // Roll a trait (may be null)
    var traitId = rollTrait(roleId, tier);

    // Cost-modifying traits bake in NOW (fixed for employment)
    if (traitId === "frugal")    cost *= 0.85;
    if (traitId === "expensive") cost *= 1.15;
    cost = fmt(Math.max(0.1, cost), 2);

    // Portrait — pick one not already used this refresh AND not already on
    // staff (so you can't end up with two of the same person, e.g. two Crows).
    var employedPortraits = (GameState.staff || []).map(function(s) { return s.portrait; });
    var portrait;
    var attempts = 0;
    do {
      portrait = (CROW_FACE && Math.random() < 1 / (STAFF_FACES + 1)) ? CROW_FACE
               : "s" + ("0" + randInt(1, STAFF_FACES)).slice(-2) + __LS(".jpg");
      attempts++;
    } while (
      (usedPortraits.indexOf(portrait) !== -1 || employedPortraits.indexOf(portrait) !== -1 ||
       (typeof Rivals !== "undefined" && GameState.rivals && Rivals.staffPortraits().indexOf(portrait) !== -1))   // they work for a rival
      && attempts < 40
    );
    usedPortraits.push(portrait);

    var name, hint;
    if (CROW_FACE && portrait === CROW_FACE) {
      name = __LS("Alexander Crow");
      hint = __LS("Unusually confident. Won't say where he's from.");
    } else {
      // Name matches the portrait's appearance, not the role
      var namePool = PORTRAIT_NAMES[portrait] || role.candidateNames;
      name = pick(namePool);
      hint = pick(role.hints);
    }

    // Board target for connected/abrasive — picked once, never Williams
    var boardTarget = null;
    if (traitId === "connected" || traitId === "abrasive") {
      boardTarget = pick([__LS("chen"), __LS("okafor"), __LS("petrova"), __LS("hassan")]);
    }

    return {
      roleId:           roleId,
      title:            role.title,
      name:             name,
      portrait:         portrait,
      tier:             tier,
      stars:            cfg.stars,
      salary:           cost,           // $M per quarter ("Function Cost")
      skill:            skill,          // HIDDEN, never shown as a number
      skillRevealed:    false,
      traitId:          traitId,
      traitRevealed:    false,
      boardTarget:      boardTarget,
      hint:             hint,
      hiredQuarter:     null,
      quartersEmployed: 0,
    };
  }

  // ----------------------------------------------------------
  // GENERATE THE TALENT MARKET — refreshed each year
  // 3 candidates per unfilled role, so hiring is a real choice
  // ----------------------------------------------------------
  function refreshTalentMarket() {
    var market = [];
    var usedPortraits = [];
    Object.keys(ROLES).forEach(function(roleId) {
      if (!isRoleFilled(roleId)) {
        for (var i = 0; i < 3; i++) {
          market.push(generateCandidate(roleId, usedPortraits));
        }
      }
    });
    GameState._talentMarket = market;
    return market;
  }

  // ----------------------------------------------------------
  // QUERIES
  // ----------------------------------------------------------
  function isRoleFilled(roleId) {
    // round 17: older code asks for 'financial'; the role is 'cfo'. Either name finds the CFO.
    var ids = (roleId === "financial" || roleId === "cfo") ? [__LS("cfo"), __LS("financial")] : [roleId];
    return GameState.staff.some(function(s) { return ids.indexOf(s.roleId) > -1; });
  }

  function getStaff(roleId) {
    var ids = (roleId === "financial" || roleId === "cfo") ? [__LS("cfo"), __LS("financial")] : [roleId];
    return GameState.staff.find(function(s) { return ids.indexOf(s.roleId) > -1; });
  }

  function hasRole(roleId) {
    return isRoleFilled(roleId);
  }

  // Skill multiplier 0.0-1.0 for scaling effects. Complacent shaves it down,
  // so an overpaid premium hire quietly underdelivers (felt, never shown as a number).
  function skillFactor(roleId) {
    var s = getStaff(roleId);
    if (!s) return 0;
    var eff = s.skill;
    if (s.traitId === "complacent") eff = Math.max(1, eff - 3);
    return eff / 10;
  }

  function hasTrait(roleId, traitId) {
    var s = getStaff(roleId);
    return s && s.traitId === traitId;
  }

  // ----------------------------------------------------------
  // HIRE
  // ----------------------------------------------------------
  function hire(candidate) {
    if (isRoleFilled(candidate.roleId)) {
      return { success: false, message: __LS("You already have a ") + candidate.title + __LS(". Fire them first.") };
    }
    candidate.hiredQuarter     = GameState.meta.totalQuarters;
    candidate.quartersEmployed = 0;
    candidate.skillRevealed    = false;
    GameState.staff.push(candidate);

    // Remove from talent market
    if (GameState._talentMarket) {
      GameState._talentMarket = GameState._talentMarket.filter(function(c) {
        return c.roleId !== candidate.roleId;
      });
    }

    if (typeof News !== "undefined" && News.staffHired) {
      News.staffHired(candidate.name, candidate.title);
    }

    // A Head of IR pleases Petrova (the share-price / shareholder-value
    // director) — a polished investor story reassures the market.
    if (candidate.roleId === "ir" && typeof Board !== "undefined" && Board.getDirectorState) {
      var pe = Board.getDirectorState(__LS("petrova"));
      if (pe) pe.attitude = Math.min(10, fmt(pe.attitude + 0.75, 2));
    }

    return { success: true, message: candidate.name + __LS(" hired as ") + candidate.title + __LS(" at $") + candidate.salary + __LS("M/quarter.") };
  }

  // ----------------------------------------------------------
  // FIRE — lose unlock, pay one quarter severance
  // ----------------------------------------------------------
  function fire(roleId) {
    var s = getStaff(roleId);
    if (!s) return { success: false, message: __LS("No one in that role.") };

    var severance = fmt(s.salary, 2);  // one quarter severance
    GameState.balance.cash = fmt(GameState.balance.cash - severance);
    GameState.staff = GameState.staff.filter(function(x) { return x.roleId !== roleId; });

    if (typeof News !== "undefined" && News.staffFired) {
      News.staffFired(s.name, s.title);
    }

    return { success: true, message: s.name + __LS(" dismissed. Severance $") + severance + __LS("M paid. ") + ROLES[roleId].title + __LS(" functions are now locked.") };
  }

  // ----------------------------------------------------------
  // QUARTERLY PROCESSING
  // - Tick employment counter
  // - Reveal TRAIT after 2-4 quarters (skill number never shown)
  // - Asset Manager occupancy uplift
  // - High Maintenance / Efficient G&A adjustments
  // - Return total salary for G&A inclusion
  // ----------------------------------------------------------
  function processQuarter() {
    var totalSalary = 0;
    var gaAdjust = 0;   // extra G&A from traits (+/-)

    GameState.staff.forEach(function(s) {
      s.quartersEmployed += 1;
      totalSalary += s.salary;

      // Reveal trait after 2-4 quarters (deterministic per hire)
      if (!s.traitRevealed) {
        if (!s._revealAt) s._revealAt = randInt(2, 4);
        if (s.quartersEmployed >= s._revealAt) {
          s.traitRevealed = true;
          s.skillRevealed = true; // keep both flags in sync
        }
      }

      // Asset Manager passive: occupancy uplift scaled by effective skill
      if (s.roleId === "asset") {
        var uplift = 0.003 + skillFactor(__LS("asset")) * 0.007; // 0.3%-1.0%/qtr
        GameState.portfolio.forEach(function(p) {
          if (!p.underConstruction && !(typeof Tenants !== "undefined" && Tenants.isLocked(p))) {   // single-tenant: 100% or 0%
            p.occupancy = Math.min(0.98, fmt(p.occupancy + uplift, 3));
          }
        });
      }

      // Trait-based G&A tweaks
      if (s.traitId === "highmaint") gaAdjust += 0.05;            // fixed overhead
      if (s.traitId === "efficient") gaAdjust -= 0.04;            // trims G&A
    });

    GameState._staffSalaryThisQuarter = fmt(totalSalary, 2);
    GameState._staffGAAdjust = fmt(gaAdjust, 2);
    return fmt(totalSalary, 2);
  }

  // Called once per year at year-end: applies Connected/Abrasive board drift
  function processYearEnd() {
    GameState.staff.forEach(function(s) {
      if (!s.boardTarget) return;
      var dir = (typeof Board !== "undefined" && Board.getDirectorState) ? Board.getDirectorState(s.boardTarget) : null;
      if (!dir) return;
      // round 22: moods are recalculated every quarter (directors.js), so a direct nudge vanished; a memory lasts
      if (typeof Directors !== "undefined" && Directors.remember) {
        if (s.traitId === "connected") Directors.remember(s.boardTarget, 1, s.name + __LS(" (your ") + s.title + __LS(") keeps in touch"));
        if (s.traitId === "abrasive")  Directors.remember(s.boardTarget, -1, s.name + __LS(" (your ") + s.title + __LS(") rubbed him the wrong way"));
        return;
      }
      if (s.traitId === "connected") dir.attitude = Math.min(10, fmt(dir.attitude + 0.5, 2));
      if (s.traitId === "abrasive")  dir.attitude = Math.max(0,  fmt(dir.attitude - 0.5, 2));
    });
  }

  // Total quarterly salary (for G&A display / calculation)
  function totalSalary() {
    var base = GameState.staff.reduce(function(sum, s) { return sum + s.salary; }, 0);
    return fmt(base + (GameState._staffGAAdjust || 0), 2);
  }

  // ----------------------------------------------------------
  // TRAIT DISPLAY — what the player sees in the trait column.
  // Before reveal: "Assessing…". After: the trait name (or "—" if none).
  // The skill NUMBER is never shown.
  // ----------------------------------------------------------
  function traitLabel(s) {
    if (!s.traitRevealed) {
      return __LS("Assessing… (") + s.quartersEmployed + "q)";
    }
    if (!s.traitId) return __LS("No notable trait");
    return TRAITS[s.traitId] ? TRAITS[s.traitId].label : "—";
  }

  function traitColor(s) {
    if (!s.traitRevealed) return __LS("text-muted");
    if (!s.traitId) return __LS("text-muted");
    var t = TRAITS[s.traitId];
    if (!t) return __LS("text-muted");
    return t.positive ? __LS("text-green") : __LS("text-red");
  }

  function traitDesc(s) {
    if (!s.traitRevealed || !s.traitId) return "";
    return TRAITS[s.traitId] ? TRAITS[s.traitId].desc : "";
  }

  // ----------------------------------------------------------
  // INIT / RESET
  // ----------------------------------------------------------
  function init() {
    GameState.staff = [];
    GameState._talentMarket = [];
    GameState._staffSalaryThisQuarter = 0;
    refreshTalentMarket();
  }

  // ----------------------------------------------------------
  // PUBLIC API
  // ----------------------------------------------------------
  return {
    ROLES:              ROLES,
    init:               init,
    refreshTalentMarket:refreshTalentMarket,
    generateCandidate:  generateCandidate,
    isRoleFilled:       isRoleFilled,
    getStaff:           getStaff,
    hasRole:            hasRole,
    hasTrait:           hasTrait,
    skillFactor:        skillFactor,
    hire:               hire,
    fire:               fire,
    processQuarter:     processQuarter,
    processYearEnd:     processYearEnd,
    totalSalary:        totalSalary,
    traitLabel:         traitLabel,
    traitColor:         traitColor,
    traitDesc:          traitDesc,
    TRAITS:             TRAITS,
    TIERS:              TIERS,
  };

})();
