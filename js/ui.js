// ============================================================
// ui.js — Game interface, rendering, player actions
// REIT Simulator Game
// ============================================================

window.UI = (function() {

  function fmt(n, d) {
    if (d === undefined) d = 2;
    if (n === null || n === undefined || isNaN(n)) return "—";
    return Number(n).toFixed(d);
  }
  function fmtM(n)   { return "$" + fmt(n, 1) + "M"; }
  function fmtPct(n) { return fmt(n * 100, 1) + "%"; }
  function fmtPS(n)  { return "$" + fmt(n, 2); }
  function el(id)    { return document.getElementById(id); }
  function setText(id, val) { var e = el(id); if (e) e.textContent = val; }

  // ----------------------------------------------------------
  // MODAL
  // ----------------------------------------------------------
  function showModal(title, body, actions) {
    if (!actions) actions = [];
    var overlay = el(__LS("modal-overlay"));
    if (!overlay) return;
    el(__LS("modal-title")).textContent = title;
    el(__LS("modal-body")).innerHTML = body.replace(/\n/g, "<br>");
    el(__LS("modal-actions")).innerHTML = "";
    actions.forEach(function(a) {
      var btn = document.createElement(__LS("button"));
      btn.textContent = a.label;
      btn.className = __LS("btn ") + (a.style || __LS("btn-secondary"));
      if (a.disabled) { btn.disabled = true; btn.title = a.why || ""; if (a.why) btn.textContent = a.label + " (" + a.why + ")"; }   // round 46: show what can't work, and why
      btn.onclick = function() { if (a.disabled) return; a.onClick(); closeModal(); };
      el(__LS("modal-actions")).appendChild(btn);
    });
    var closeBtn = document.createElement(__LS("button"));
    closeBtn.textContent = __LS("Close");
    closeBtn.className = __LS("btn btn-secondary");
    closeBtn.onclick = closeModal;
    el(__LS("modal-actions")).appendChild(closeBtn);
    overlay.classList.remove("hidden");
  }

  function closeModal() {
    var o = el(__LS("modal-overlay"));
    if (o) o.classList.add("hidden");
    var mb = document.querySelector("#modal-overlay .modal-box"); if (mb) mb.classList.remove("wide");   // rival profiles widen it
    /* Clear the contents, not just the visibility. A hidden modal that still
       holds the last decision's buttons is stale DOM: it confused an automated
       test into thinking a new decision had opened, and it would let a stray
       click land on a choice that no longer applies. */
    var b = el(__LS("modal-body"));    if (b) b.innerHTML = "";
    var a = el(__LS("modal-actions")); if (a) a.innerHTML = "";
  }

  // ----------------------------------------------------------
  // JENKINS TUTORIAL — Year 1 quarterly guidance (optional)
  // ----------------------------------------------------------
  /* round 42: Jenkins teaches the why, with the player's own numbers. One idea per
     message: a REIT makes money on the gap (buildings earn more than the money
     costs), and every step is a way to widen that gap or a risk to it. */
  function jn() {   // the live numbers Jenkins quotes
    var G = GameState, px = G.company.sharePrice || 1, nav = G.ratios.navPerShare || 0;
    var ps = (G.portfolio || []).filter(function(p) { return p.currentValue > 0 && !p.underConstruction; });
    var cap = ps.length ? ps.reduce(function(a, p) { return a + p.annualNOI; }, 0) / ps.reduce(function(a, p) { return a + p.currentValue; }, 0) * 100 : 7;
    var r7 = typeof Financials !== "undefined" && Financials.getCurrentBorrowingRateForTerm ? Financials.getCurrentBorrowingRateForTerm(7) : 5;
    return { cap: cap.toFixed(1), r7: r7.toFixed(1), gap: (cap - r7).toFixed(1), dy: ((G.company.dividendPerShare || 0) * 4 / px * 100).toFixed(1), pn: nav > 0 ? Math.round(px / nav * 100) : 100 };
  }
  var TUTORIAL_SCRIPT = {
    "1-1": [
      {
        title: __LS("Step 1: Borrow"), task: __LS("borrow"),
        body: function() { var n = jn(); return __LS("Welcome aboard, boss. One idea runs this business: <strong>we make money on the gap</strong>. Our buildings earn about <strong>") + n.cap + __LS("%</strong> a year; new 7-year bonds cost us about <strong>") + n.r7 + __LS("%</strong>. Every dollar borrowed and put into buildings earns the difference.<br><br>") +
              __LS("Open <strong>Finance</strong>. Under <strong>Borrow</strong>, enter <strong>$50M</strong> for <strong>7 years</strong>. Long, so nothing falls due when times turn bad."); }
      },
      {
        title: __LS("Step 2: A little equity"), task: __LS("equity"),
        body: function() { var n = jn(); return __LS("The other way to raise money: sell new company shares. <strong>The money goes to the company, not to you.</strong> Our shares cost us about <strong>") + n.dy + __LS("%</strong> a year in dividends; buildings earn ") + n.cap + __LS("%. Cheap money.<br><br>") +
              __LS("The catch: only while the share price is near what our buildings are worth (NAV, now ") + n.pn + __LS("%). Below that we sell the company cheap, and <strong>Petrova</strong> notices.<br><br>") +
              __LS("Still on <strong>Finance</strong>, under <strong>Issue company shares</strong>, sell about <strong>2M</strong>."); }
      }
    ],
    "1-2": [
      {
        title: __LS("Step 3: Buy a building"), task: __LS("buy"),
        body: function() { var n = jn(); return __LS("Now put the money to work. The <strong>cap rate</strong> is what a building earns a year on its price. Pick one well above what money costs us (about ") + n.r7 + __LS("%): that's the gap.<br><br>") +
              __LS("Higher isn't always better: the highest yields are usually the riskiest (weak tenants, empty floors). Open <strong>Properties</strong>, find one <strong>for sale</strong>, press <strong>Buy</strong>. Click a row to see who pays the rent."); }
      }
    ],
    "1-3": [
      {
        title: __LS("Read the results: cash profit"),
        body: __LS("Each quarter's results end with <strong>cash profit</strong> (AFFO): rent, minus interest, overheads and upkeep. That's what we really earned.<br><br>") +
              __LS("The <strong>dividend must come out of it</strong>. Pay more than we earn and we're borrowing to pay shareholders. The board watches that line more than any other.")
      },
      {
        title: __LS("Step 4: Hire a CFO"), task: __LS("cfo"),
        body: __LS("Open <strong>Staff</strong> and hire a <strong>CFO</strong>. Why: our lenders stop us at 60% of assets. A CFO can raise <strong>unsecured notes</strong> beyond that, dearer money for when a great deal comes along (Okafor will hate them).<br><br>") +
              __LS("Later: an Asset Manager keeps buildings full, an Acquisitions Lead finds cheaper deals.")
      }
    ],
    "1-4": [
      {
        title: __LS("The board"),
        body: __LS("From next year the <strong>board votes</strong> on whether you keep your job. Each director judges one thing. <strong>Chairman Williams</strong> matters most: he wants a <strong>rising dividend</strong>, paid from profit.<br><br>") +
              __LS("Good results earn <strong>political capital</strong>, which you spend to win board fights and handle tough events. I'll sit in on the first meeting and take the minutes.<br><br>When you're ready, press <strong>Advance quarter</strong>.")
      }
    ],
    // round 42: the goodbye
    "2-1": [
      {
        title: __LS("You know the basics, boss"),
        body: __LS("That's the tutorial done. The whole game in three lines:<br>1. Buildings must earn more than the money costs.<br>2. Pay the dividend from cash profit, not from debt.<br>3. Never let a bond fall due in a storm.<br><br>") +
              __LS("I'll let you run it. When something new comes up, I'll write.")
      }
    ],
  };

  function maybeShowTutorial() {
    if (!GameState._tutorialEnabled) return false;
    if (GameState.meta.year > 2) return false;   // round 42: Year 1, and the goodbye at the start of Year 2
    var key = GameState.meta.year + "-" + GameState.meta.quarter;
    var entry = TUTORIAL_SCRIPT[key];
    if (!entry) return false;
    if (GameState._tutorialShown && GameState._tutorialShown[key]) return false;
    GameState._tutorialShown = GameState._tutorialShown || {};
    GameState._tutorialShown[key] = true;
    var steps = Array.isArray(entry) ? entry : [entry];
    showJenkinsSequence(steps, 0);
    return true;
  }

  // Show a chain of Jenkins popups one after another (each "Got it" advances).
  function showJenkinsSequence(steps, i) {
    if (i >= steps.length) return;
    var step = steps[i];
    var moreLabel = (i < steps.length - 1) ? __LS("Next") : __LS("Got it");
    // 2.0: tutorial steps are inbox messages that tick themselves off
    if (typeof Inbox !== "undefined" && step.task) {
      Inbox.message(__LS("Jenkins"), __LS("Chief of Staff"), step.title, typeof step.body === "function" ? step.body() : step.body, null, step.task);
      showJenkinsSequence(steps, i + 1);
      return;
    }
    showJenkinsPopup(step.title, typeof step.body === "function" ? step.body() : step.body, moreLabel, function() {
      showJenkinsSequence(steps, i + 1);
    });
  }

  // Jenkins portrait popup (tutorial + advisories)
  function showJenkinsPopup(title, body, btnLabel, onClose) {
    /* 2.0: Jenkins no longer interrupts. His notes arrive in the inbox beside
       the map; a sequence (tutorial steps) arrives as separate messages. */
    if (typeof Inbox !== "undefined") {
      Inbox.message(__LS("Jenkins"), __LS("Chief of Staff"), String(title).replace(/^Jenkins\s*[—-]\s*/, ""), body);
      if (typeof onClose === "function") onClose();
      return;
    }
    var overlay = el(__LS("modal-overlay"));
    if (!overlay) return;
    el(__LS("modal-title")).textContent = title;
    el(__LS("modal-body")).innerHTML =
      __LS('<div style="display:flex;gap:12px;align-items:flex-start;">') +
        __LS('<div style="font-size:13px;line-height:1.6;">') + body + __LS('</div>') +
      __LS('</div>');
    el(__LS("modal-actions")).innerHTML = "";
    var btn = document.createElement(__LS("button"));
    btn.textContent = btnLabel || __LS("Got it");
    btn.className = __LS("btn btn-primary");
    btn.onclick = function() {
      closeModal();
      if (typeof onClose === "function") setTimeout(onClose, 250);
    };
    el(__LS("modal-actions")).appendChild(btn);
    overlay.classList.remove("hidden");
  }

  // ----------------------------------------------------------
  // TOAST
  // ----------------------------------------------------------
  function showToast(message, type) {
    if (!type) type = __LS("info");
    var container = el(__LS("toast-container"));
    if (!container) return;
    var toast = document.createElement(__LS("div"));
    toast.className = __LS("toast toast-") + type;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(function() { toast.classList.add("toast-visible"); }, 10);
    setTimeout(function() {
      toast.classList.remove("toast-visible");
      setTimeout(function() { if (toast.parentNode) toast.remove(); }, 400);
    }, 3500);
  }

  // ----------------------------------------------------------
  // RENDER FUNCTIONS
  // ----------------------------------------------------------
  function renderHeader() {
    setText(__LS("hdr-company"),   GameState.company.name);
    setText(__LS("hdr-period"),    GameState.currentPeriodLabel());
    setText(__LS("hdr-price"),     fmtPS(GameState.company.sharePrice));
    setText(__LS("hdr-marketcap"), fmtM(GameState.company.marketCap));
    setText(__LS("hdr-rating"),    GameState.credit.rating);
    setText(__LS("hdr-cycle"),     GameState.market.cycle.charAt(0).toUpperCase() + GameState.market.cycle.slice(1));
    setText(__LS("hdr-rate"),      fmt(GameState.market.baseInterestRate, 2) + "%");
    setText(__LS("hdr-borrow"),    fmt(GameState.market.baseInterestRate + GameState.credit.spread, 2) + "%");
    var pct = GameState.board.pressurePoints / GameState.board.maxPressure;
    var bar = el(__LS("board-pressure-bar"));
    var lbl = el(__LS("board-pressure-label"));
    if (bar) {
      bar.style.width = Math.min(100, pct * 100) + "%";
      bar.style.background = pct > 0.75 ? __LS("#ef4444") : pct > 0.50 ? "#f59e0b" : "#22c55e";
    }
    if (lbl) {
      var tag = GameState.meta.tutorialYear ? __LS(" [ORIENTATION — Safe]") : "";
      lbl.textContent = __LS("Board: ") + GameState.board.mood.toUpperCase() + tag + " — " + GameState.board.pressurePoints + "/" + GameState.board.maxPressure + __LS(" pressure points");
    }
  }

  function renderPnL() {
    var p = GameState.pnl;
    setText(__LS("pnl-gpr"),       fmtM(p.grossPotentialRent));
    setText(__LS("pnl-vacancy"),   "(" + fmtM(p.vacancyLoss) + ")");
    setText(__LS("pnl-opex"),      "(" + fmtM(p.operatingExpenses) + ")");
    setText(__LS("pnl-noi"),       fmtM(p.noi));
    setText(__LS("pnl-ga"),        "(" + fmtM(p.gAndA) + ")");
    setText(__LS("pnl-interest"),  "(" + fmtM(p.interestExpense) + ")");
    setText(__LS("pnl-depr"),      "(" + fmtM(p.depreciation) + ")");
    setText(__LS("pnl-unusual"),   fmtM(p.unusualItems));
    var cir = el(__LS("pnl-cashint-row")); if (cir) { cir.style.display = p.cashInterest ? "" : __LS("none"); setText(__LS("pnl-cashint"), fmtM(p.cashInterest || 0)); }   // round 38
    var lir = el(__LS("pnl-loanint-row")); if (lir) { lir.style.display = p.loanInterest ? "" : __LS("none"); setText(__LS("pnl-loanint"), fmtM(p.loanInterest || 0)); }
    setText(__LS("pnl-netincome"), fmtM(p.netIncome));
    setText(__LS("pnl-ffo"),       fmtM(p.ffo));
    setText(__LS("pnl-affo"),      fmtM(p.affo));
    // round 28: lease ups in AFFO; renovations and building shown, not costed
    var lr = el(__LS("pnl-leasing-row")); if (lr) lr.style.display = p.leasingCosts > 0 ? "" : __LS("none"); setText(__LS("pnl-leasing"), "(" + fmtM(p.leasingCosts || 0) + ")");
    var pr = el(__LS("pnl-projects-row")); if (pr) pr.style.display = p.projects > 0 ? "" : __LS("none"); setText(__LS("pnl-projects"), fmtM(p.projects || 0));
    setText(__LS("pnl-prefdiv"),   p.preferredDiv > 0 ? "(" + fmtM(p.preferredDiv) + ")" : "—");
    setText(__LS("pnl-divpaid"),   "(" + fmtM(p.dividendsPaid) + ")");
    setText(__LS("pnl-retained"),  fmtM(p.retainedCash));
    var retEl = el(__LS("pnl-retained"));
    if (retEl) retEl.className = p.retainedCash >= 0 ? __LS("text-green") : __LS("text-red");
    var niEl = el(__LS("pnl-netincome"));
    if (niEl) niEl.className = p.netIncome >= 0 ? __LS("text-green") : __LS("text-yellow");
  }

  function renderRatios() {
    var r = GameState.ratios;
    function sr(id, val, good, bad) {
      var e = el(id);
      if (!e) return;
      e.textContent = val;
      if (good !== undefined) e.className = good ? __LS("text-green") : bad ? __LS("text-red") : __LS("text-yellow");
    }
    sr(__LS("ratio-ffo-ps"),     fmtPS(r.ffoPerShare));
    sr(__LS("ratio-affo-ps"),    fmtPS(r.affoPerShare));
    sr(__LS("ratio-div-cov"),    r.dividendCoverage === null ? "N/A" : fmt(r.dividendCoverage, 2) + "x",  r.dividendCoverage !== null && r.dividendCoverage >= 1.2,    r.dividendCoverage !== null && r.dividendCoverage < 1.0);
    sr(__LS("ratio-payout"),     r.payoutRatio === null ? "N/A" : fmtPct(r.payoutRatio),             r.payoutRatio !== null && r.payoutRatio < 0.85,         r.payoutRatio !== null && r.payoutRatio > 1.0);
    sr(__LS("ratio-d2a"),        r.debtToAssets === null ? "N/A" : fmtPct(r.debtToAssets),            r.debtToAssets !== null && r.debtToAssets < 0.40,        r.debtToAssets !== null && r.debtToAssets > 0.60);
    sr(__LS("ratio-d2e"),        r.debtToEbitda === null ? "N/A" : fmt(r.debtToEbitda, 1) + "x",      r.debtToEbitda !== null && r.debtToEbitda < 5,           r.debtToEbitda !== null && r.debtToEbitda > 8);
    sr(__LS("ratio-int-cov"),    r.interestCoverage >= 99 ? "N/A" : fmt(r.interestCoverage, 1) + "x",  r.interestCoverage >= 2.5,    r.interestCoverage < 1.5);
    sr(__LS("ratio-occ"),        fmtPct(r.occupancyPortfolio),      r.occupancyPortfolio >= 0.92, r.occupancyPortfolio < 0.80);
    sr(__LS("ratio-noi-margin"), fmtPct(r.noiMargin),               r.noiMargin >= 0.45,          r.noiMargin < 0.30);
    sr(__LS("ratio-cap-rate"),   fmt(r.impliedCapRate, 2) + "%");
    sr(__LS("ratio-nav"),        fmtPS(r.navPerShare));
    sr(__LS("ratio-pffo"),       r.pToFFO === null ? "N/A" : fmt(r.pToFFO, 1) + "x");
    sr(__LS("ratio-paffo"),      r.pToAFFO === null ? "N/A" : fmt(r.pToAFFO, 1) + "x");
    sr(__LS("ratio-div-yield"),  fmt(r.dividendYield, 2) + "%",     r.dividendYield > 4,          r.dividendYield < 2);
  }

  function renderBalanceSheet() {
    var b = GameState.balance;
    setText(__LS("bs-cash"),   fmtM(b.cash));
    setText(__LS("bs-assets"), fmtM(b.totalAssets));
    var ta = (typeof Story !== "undefined") ? Story.otherAssets() : 0, lr = el(__LS("bs-loans-row"));
    if (lr) { lr.style.display = ta > 0 ? "" : __LS("none"); setText(__LS("bs-loans"), fmtM(ta)); }
    // live: bonds plus whatever is drawn on the credit line right now (round 3)
    setText(__LS("bs-debt"),   fmtM(GameState.debtTranches.reduce(function(a, t) { return a + t.amount; }, 0) + Math.max(0, -GameState.balance.cash)));
    var prefEl = el(__LS("bs-preferred"));
    if (prefEl) {
      var prefRow = prefEl.closest ? prefEl.closest(".bs-item") : null;
      if ((b.preferredEquity || 0) > 0) {
        setText(__LS("bs-preferred"), fmtM(b.preferredEquity));
        if (prefRow) prefRow.style.display = "";
      } else {
        if (prefRow) prefRow.style.display = __LS("none");
      }
    }
    setText(__LS("bs-equity"), fmtM(b.totalEquity));
    setText(__LS("bs-shares"), fmt(GameState.company.sharesOutstanding, 2) + "M");
    setText(__LS("bs-divps"),  fmtPS(GameState.company.dividendPerShare));
    var cashEl = el(__LS("bs-cash"));
    if (cashEl) {
      if (b.cash < 0)  cashEl.className = __LS("bs-value text-red");
      else if (b.cash < 10) cashEl.className = __LS("bs-value text-red");
      else if (b.cash < 25) cashEl.className = __LS("bs-value text-yellow");
      else cashEl.className = __LS("bs-value text-green");
      // 2.0: below zero is the credit line in use
      if (b.cash < 0) {
        cashEl.textContent = fmtM(b.cash) + __LS(" (credit line)");
      }
    }
  }

  function renderDebtPanel() {
    var container = el(__LS("debt-tranches-list"));
    if (!container) return;
    if (GameState.debtTranches.length === 0) {
      container.innerHTML = __LS('<p class="text-muted">No debt outstanding.</p>');
      return;
    }
    var html = "";
    GameState.debtTranches.forEach(function(t) {
      var u = t.quartersUntilMaturity <= 3 ? __LS("tranche-red") : t.quartersUntilMaturity <= 7 ? __LS("tranche-yellow") : __LS("tranche-green");
      html += __LS('<div class="tranche-row ') + u + '">' +
        __LS('<div class="tranche-info">') +
        __LS('<span class="tranche-label">') + t.label + __LS('</span>') +
        __LS('<span class="tranche-meta">') + t.quartersUntilMaturity + 'q · ' + t.rate + '% · $' + fmt(t.amount, 1) + __LS('M</span>') +
        __LS('</div><div class="tranche-actions">') +
        __LS('<button class="btn btn-sm btn-danger" onclick="UI.confirmRetireDebt(\'') + t.id + __LS('\')">Call</button>') +
        __LS('</div></div>');
    });
    container.innerHTML = html;
    var countEl = el(__LS("debt-tranche-count"));
    if (countEl) {
      var c = GameState.debtTranches.length;
      countEl.textContent = c + __UN("/12 bonds", "/12 只债券");
      countEl.className = c >= 9 ? __LS("text-red") : c >= 7 ? __LS("text-yellow") : __LS("text-green");
    }
  }

  // BOARD ATTITUDES PANEL
  // NEWS TERMINAL (legacy element removed — feed now merged into the quarter report)
  function renderNews() {
    var feed = el(__LS("news-feed"));
    if (!feed) return; // panel removed; actions now render inside the quarter report
    var items = (typeof News !== "undefined" && News.getFeed) ? News.getFeed() : [];
    if (items.length === 0) {
      feed.innerHTML = __LS('<p class="text-muted" style="font-size:11px">No headlines yet.</p>');
      return;
    }
    var catColor = {
      capital:__LS("news-capital"), debt:__LS("news-debt"), dividend:__LS("news-dividend"),
      rating:__LS("news-rating"), market:__LS("news-market"), board:__LS("news-board"),
      property:__LS("news-property"), staff:__LS("news-staff"), ambient:__LS("news-ambient")
    };
    var html = "";
    items.slice(0, 30).forEach(function(it) {
      var cls = catColor[it.category] || __LS("news-market");
      html += __LS('<div class="news-item">') +
        __LS('<span class="news-period">Y') + it.year + 'Q' + it.quarter + __LS('</span>') +
        __LS('<span class="news-dot ') + cls + __LS('">●</span>') +
        __LS('<span class="news-text">') + it.text + __LS('</span>') +
        __LS('</div>');
    });
    feed.innerHTML = html;
  }

  // STAFF ROSTER + TALENT MARKET
  /* round 43: staff as five seats (Football Manager style, simpler). A filled seat
     shows the person; an empty one a grey head and "Hire". Clicking a seat shows
     that role's candidates underneath. */
  var _staffRole = null;
  var EMPTY_HEAD = __LS('data:image/svg+xml;utf8,') + encodeURIComponent(__LS('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#e3e9ef"/><circle cx="50" cy="38" r="18" fill="#b6c3d1"/><path d="M14 100 C16 72 32 62 50 62 C68 62 84 72 86 100 Z" fill="#b6c3d1"/></svg>'));
  var SEAT_ORDER = [__LS("cfo"), __LS("asset"), __LS("acquisitions"), __LS("operations"), __LS("ir")];
  function selectStaffRole(r) { _staffRole = _staffRole === r ? null : r; renderStaff(); }
  function renderStaff() {
    var roster = el(__LS("staff-roster"));
    var market = el(__LS("talent-market"));
    if (!roster || !market) return;
    var tm = GameState._talentMarket || [];
    var roles = SEAT_ORDER.filter(function(r) { return Staff.ROLES[r]; }).concat(Object.keys(Staff.ROLES).filter(function(r) { return SEAT_ORDER.indexOf(r) < 0; }));
    var seats = roles.map(function(r) {
      var R = Staff.ROLES[r], s = Staff.getStaff(r), n = tm.filter(function(c) { return c.roleId === r; }).length, on = _staffRole === r;
      if (s) {
        var traitTxt = Staff.traitLabel(s), traitDesc = Staff.traitDesc(s);
        return __LS('<div class="seat filled') + (on ? __LS(' on') : '') + '">' +
          __LS('<img src="assets/staff/') + (s.portrait || "s01.jpg") + __LS('" alt="">') +
          __LS('<div class="seat-role">') + R.title + __LS('</div><div class="seat-name">') + s.name + __LS(' <span class="staff-stars">') + (s.stars || "") + __LS('</span></div>') +
          __LS('<div class="seat-un">') + R.unlocks + __LS('</div>') +
          __LS('<div class="seat-tr ') + Staff.traitColor(s) + __LS('" title="') + (traitDesc || '').replace(/"/g, '&quot;') + '">' + traitTxt + __LS('</div>') +
          __LS('<div class="seat-foot"><span>$') + fmt(s.salary, 2) + __LS('M/q</span><button class="btn btn-sm btn-danger" onclick="UI.fireStaff(\'') + s.roleId + __LS('\')">Fire</button></div></div>');
      }
      return __LS('<div class="seat empty') + (on ? __LS(' on') : '') + __LS('" onclick="UI.selectStaffRole(\'') + r + '\')">' +
        __LS('<img src="') + EMPTY_HEAD + __LS('" alt="">') +
        __LS('<div class="seat-role">') + R.title + __LS('</div><div class="seat-name text-muted">Empty seat</div>') +
        __LS('<div class="seat-un">') + R.unlocks + __LS('</div>') +
        __LS('<div class="seat-foot"><button class="btn btn-sm ') + (n ? __LS('btn-primary') : __LS('btn-secondary')) + '"' + (n ? '' : __LS(' disabled')) + '>' + (n ? __LS('Hire: ') + n + __UN(n > 1 ? ' candidates' : ' candidate', ' 名候选人') : __LS('No candidates this year')) + __LS('</button></div></div>');
    }).join('');
    var lv = (typeof Levi !== "undefined" && Levi.staffHTML) ? Levi.staffHTML() : "";   // round 20: the strategy advisor
    roster.innerHTML = lv + __LS('<div class="seats">') + seats + __LS('</div>');

    // the candidates for the chosen seat (or the first empty seat with candidates)
    var header = el(__LS("talent-market-header"));
    var pickR = _staffRole && !Staff.getStaff(_staffRole) ? _staffRole : (roles.filter(function(r) { return !Staff.getStaff(r) && tm.some(function(c) { return c.roleId === r; }); })[0] || null);
    var list = tm.map(function(c, i) { return { c: c, i: i }; }).filter(function(e) { return e.c.roleId === pickR; });
    if (!pickR || !list.length) {
      if (header) header.style.display = __LS("none");
      var allFilled = Object.keys(Staff.ROLES).every(function(r) { return Staff.isRoleFilled(r); });
      market.innerHTML = allFilled ? __LS('<p class="text-muted" style="font-size:12px">Every seat is filled. Fire someone to open a search.</p>') : __LS('<p class="text-muted" style="font-size:12px">Click an empty seat to see its candidates. New candidates appear each year.</p>');
      return;
    }
    if (header) { header.style.display = ""; var ht = header.querySelector(".panel-title"); if (ht) ht.textContent = __LS("Candidates: ") + Staff.ROLES[pickR].title; }
    market.innerHTML = list.map(function(e) { var c = e.c, i = e.i;
      return __LS('<div class="candidate-card">') +
        __LS('<img class="candidate-portrait" src="assets/staff/') + (c.portrait || "s01.jpg") + __LS('" alt="') + c.name + '">' +
        __LS('<div class="candidate-body"><div class="candidate-head"><span class="candidate-title">') + c.name + __LS(' <span class="staff-stars">') + (c.stars || "") + __LS('</span></span>') +
        __LS('<span class="candidate-salary">$') + fmt(c.salary, 2) + __LS('M/q</span></div>') +
        __LS('<div class="candidate-hint">"') + c.hint + __LS('"</div>') +
        __LS('<button class="btn btn-sm btn-primary" onclick="UI.hireStaff(') + i + __LS(')">Hire — $') + fmt(c.salary, 2) + __LS('M/q</button></div></div>'); }).join('');
  }

  function hireStaff(marketIndex) {
    var tm = GameState._talentMarket || [];
    var candidate = tm[marketIndex];
    if (!candidate) return;
    var r = Staff.hire(candidate);
    showToast(r.message, r.success ? __LS("success") : __LS("error"));
    if (r.success) renderAll();
  }

  function fireStaff(roleId) {
    var s = Staff.getStaff(roleId);
    if (!s) return;
    showModal(__LS("Dismiss ") + s.name + "?",
      __LS("Role: ") + s.title + "\n" +
      __LS("Severance: $") + fmt(s.salary, 2) + __LS("M (one quarter)\n\n") +
      __LS("WARNING: Firing removes all functions this role unlocks. ") +
      __LS("Any in-progress benefits will stop."),
      [{ label: __LS("Confirm Dismissal"), style: __LS("btn-danger"), onClick: function() {
        var r = Staff.fire(roleId);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) renderAll();
      }}]);
  }

  function renderBoardAttitudes() {
    var container = el(__LS("board-attitudes-list"));
    var capEl     = el(__LS("ba-capital-display"));
    if (!container) return;

    var directors = GameState.board.directors;
    if (!directors || directors.length === 0) {
      container.innerHTML = __LS('<p class="text-muted" style="font-size:11px">Start game to see board.</p>');
      return;
    }

    var names = { williams:__LS("Williams"), chen:__LS("Chen"), okafor:__LS("Okafor"), petrova:__LS("Petrova"), hassan:__LS("Hassan") };
    var focus = {
      williams:__LS("Dividends"),
      chen:__LS("Growth & FFO"),
      okafor:__LS("Leverage & Risk"),
      petrova:__LS("Share Price"),
      hassan:__LS("Occupancy")
    };
    var html = "";
    directors.forEach(function(d) {
      var att      = Math.round(d.attitude * 10) / 10;
      var pct      = (d.attitude / 10) * 100;
      var color    = d.attitude < 3 ? __LS("#ef4444") : d.attitude >= 7 ? "#22c55e" : "#f59e0b";
      var hostile  = d.attitude < 3 ? " 🔴" : "";
      html += __LS('<div class="ba-row">') +
        __LS('<span class="ba-name">') + (names[d.id] || d.id) + hostile +
          __LS('<span class="ba-focus">') + (focus[d.id] || "") + __LS('</span>') +
        __LS('</span>') +
        __LS('<div class="ba-bar"><div class="ba-bar-fill" style="width:') + pct + __LS('%;background:') + color + __LS('"></div></div>') +
        __LS('<span class="ba-score" style="color:') + color + '">' + fmt(att, 1) + __LS('</span>') +
        __LS('</div>');
    });
    container.innerHTML = html;

    if (capEl) {
      var cap = GameState.board.politicalCapital || 0;
      var max = GameState.board.maxCapital || 5;
      var dots = "";
      for (var i = 0; i < max; i++) dots += i < cap ? "●" : "○";
      capEl.textContent = dots + " (" + cap + "/" + max + ")";
    }
  }

  // Jenkins maturity warning: fires when a tranche matures within 2 quarters
  // and current cash can't cover it.
  function getJenkinsMaturityWarning() {
    if (!GameState.debtTranches || GameState.debtTranches.length === 0) return null;
    var soon = GameState.debtTranches.filter(function(t) {
      return t.quartersUntilMaturity > 0 && t.quartersUntilMaturity <= 2;
    });
    if (soon.length === 0) return null;
    var totalDue = soon.reduce(function(sum, t) { return sum + t.amount; }, 0);
    var have = (typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash;
    if (have >= totalDue) return null;
    var shortfall = fmt(totalDue - have);
    var q = Math.max.apply(null, soon.map(function(t) { return t.quartersUntilMaturity; }));   // round 46: the furthest of them ("within 1 quarter" was wrong when one was 2 away)
    return "$" + fmt(totalDue) + __LS("M of debt matures within ") + q + __LS(" quarter") + (q === 1 ? "" : "s") +
           __LS(" and we're $") + shortfall + __LS("M short. Issue debt now while our rating holds, or sell an asset before we're forced to at fire-sale prices.");
  }

  // MARKET CONDITIONS PANEL
  function renderMarketConditions() {
    var container = el(__LS("market-conditions-list"));
    if (!container) return;

    var capRates  = GameState.market.capRates;
    // Use stored baseline or current rates as baseline if no history
    var baselines = GameState.market.baselineCapRates || {
      office: 6.1, industrial: 5.0, multifamily: 5.5, retail: 6.6
    };
    var sectors   = [__LS("office"), __LS("industrial"), __LS("multifamily"), __LS("retail")];
    var labels    = { office:__LS("Office"), industrial:__LS("Industrial"), multifamily:__LS("Multifamily"), retail:__LS("Retail") };

    var html = "";

    // Jenkins advisory — maturity shortfall warning (1-2 quarters out)
    var jenkinsWarning = getJenkinsMaturityWarning();
    if (jenkinsWarning) {
      html += __LS('<div class="jenkins-warning">⚠ <strong>Jenkins:</strong> ') + jenkinsWarning + __LS('</div>');
    }

    sectors.forEach(function(s) {
      // Average cap rate across locations for this sector
      var avg = (capRates[s].tier1 + capRates[s].tier2 + capRates[s].suburban) / 3;
      avg = Math.round(avg * 100) / 100;
      var base = baselines[s];
      var diff = avg - base;

      var icon, signal;
      if (diff > 1.5)       { icon = "🔴"; signal = __LS("Distressed — buy opportunity"); }
      else if (diff > 0.5)  { icon = "🟡"; signal = __LS("Weakening — values falling"); }
      else if (diff > -0.5) { icon = "🔵"; signal = __LS("Stable"); }
      else                   { icon = "🟢"; signal = __LS("Booming — values rising"); }

      var arrow = diff > 0.1 ? "↑" : diff < -0.1 ? "↓" : "≈";
      var rateColor = diff > 0.5 ? __LS("text-red") : diff < -0.5 ? __LS("text-green") : "";

      html += __LS('<div class="mc-row">') +
        __LS('<span class="mc-icon">') + icon + __LS('</span>') +
        __LS('<span class="mc-sector">') + labels[s] + __LS('</span>') +
        __LS('<span class="mc-rate ') + rateColor + '">' + fmt(avg, 1) + '% ' + arrow + __LS('</span>') +
        __LS('<span class="mc-signal">') + signal + __LS('</span>') +
        __LS('</div>');
    });
    container.innerHTML = html;
  }

  // Board Goals panel — shows the current year's active mandates with live
  // met/unmet indicators, driven by the real mandate system.
  function renderGoalsPanel() {
    var container = el(__LS("goals-list"));
    var yearLabel = el(__LS("goals-year-label"));
    if (!container) return;

    var mandates = GameState.board.activeMandates || [];
    if (mandates.length === 0) {
      container.innerHTML = __LS('<p class="text-muted" style="font-size:12px">The board sets your targets at the first annual meeting (end of Year 1).</p>');
      if (yearLabel) yearLabel.textContent = __LS("Board Goals");
      return;
    }
    if (yearLabel) yearLabel.textContent = __LS("Year ") + GameState.meta.year + __LS(" Board Mandates");

    var r = GameState.ratios;
    var co = GameState.company;
    var b = GameState.board;
    var curPortfolio = GameState.portfolio.reduce(function(s, p) { return s + p.currentValue; }, 0);
    var worstOcc = GameState.portfolio.length > 0
      ? Math.min.apply(null, GameState.portfolio.map(function(p) { return p.occupancy; })) : 1;

    // Live current value for each metric (mirrors evaluateMandates)
    function liveValue(metric) {
      switch (metric) {
        case "dividendGrowthPct":   return b.startYearDividend > 0 ? (co.dividendPerShare - b.startYearDividend) / b.startYearDividend * 100 : 0;
        case "noDividendCut":       return co.dividendPerShare >= (b.startYearDividend || 0) ? 1 : 0;
        case "acquisitionsThisYear":return b.acquisitionsThisYear || 0;
        case "accretiveBuysThisYear":return b.accretiveBuysThisYear || 0;
        case "noUnsecured":         return GameState.debtTranches.some(function(t) { return t.unsecured; }) ? 0 : 1;
        case "ffoGrowthPct":        return GameState._lastFFOGrowthPct || 0;
        case "portfolioGrowthPct":  return (b.startYearPortfolio > 0) ? (curPortfolio - b.startYearPortfolio) / b.startYearPortfolio * 100 : 0;
        case "debtToAssets":        return (r.debtToAssets || 0) * 100;
        case "interestCoverage":    return r.interestCoverage >= 99 ? 99 : r.interestCoverage;
        case "noOverdraft":         return b.noOverdraftBroken ? 0 : 1;
        case "noDebtIncrease":      return GameState.balance.totalDebt <= (b.startYearDebt || GameState.balance.totalDebt) + 0.5 ? 1 : 0;
        case "sharePriceHeld":      return co.sharePrice >= (b.startYearSharePrice || co.sharePrice) ? 1 : 0;
        case "sharePriceGrowthPct": return (b.startYearSharePrice > 0) ? (co.sharePrice - b.startYearSharePrice) / b.startYearSharePrice * 100 : 0;
        case "noEquityIssued":      return b.noEquityBroken ? 0 : 1;
        case "noCheapEquity":       return (b.cheapIssueThisYear || 0) > 0 ? 0 : 1;   // round 35
        case "dividendRestored":    return GameState._eCut && GameState.company.dividendPerShare >= GameState._eCut.from - 0.005 ? 1 : 0;   // round 37
        case "occupancyPortfolio":  return (r.occupancyPortfolio || 0) * 100;
        case "worstOccupancy":      return worstOcc * 100;
        case "leaseUpsThisYear":    return b.leaseUpsThisYear || 0;
        default: return 0;
      }
    }

    // 2.0: every goal shows where you stand and the number to hit
    var now = Board.metricNow();
    var html = "";
    mandates.forEach(function(m) {
      if (m.response === "reject") {
        html += __LS('<div class="goal-row"><span class="goal-icon">⊘</span><span class="goal-metric">') + dirShort(m.directorId) + ': ' + m.text + __LS('</span><span class="goal-target text-muted">refused</span></div>');
        return;
      }
      var t = Board.targetFor(m), v = now[m.metric];
      var met = m.higher ? v >= t : v <= t;
      var nums = Board.mandateNumbers(m);
      var tgt = nums.binary ? "" : (m.higher ? "≥ " : "≤ ") + Board.fmtMetric(m, t);
      html += __LS('<div class="goal-row">') +
        __LS('<span class="goal-icon ') + (met ? __LS("text-green") : __LS("text-yellow")) + '">' + (met ? "✓" : "…") + __LS('</span>') +
        __LS('<span class="goal-metric" style="font-size:11px;">') + dirShort(m.directorId) + ': ' + m.text + (nums.how && !met ? __LS('<span style="display:block;color:#7a8794;font-size:10.5px">How: ') + nums.how + __LS('.</span>') : '') + __LS('</span>') +
        __LS('<span class="goal-target ') + (met ? __LS("text-green") : "") + __LS('" style="font-size:11px;white-space:nowrap">now ') + Board.fmtMetric(m, v) + (tgt ? " · " + tgt : "") + __LS('</span>') +
        __LS('</div>');
    });
    container.innerHTML = html;
  }

  function dirShort(id) {
    var names = { williams: __LS("Williams"), chen: __LS("Chen"), okafor: __LS("Okafor"), petrova: __LS("Petrova"), hassan: __LS("Hassan"), activist: __LS("Marlowe"), mansour: __LS("Mansour"), grace: __LS("Grace"), tex: __LS("Tex") };
    return names[id] || id;
  }

  function getPropertyIndicator(p) {
    if (p.underConstruction) {
      var label = p.constructionType === "renovation" ? __LS("Renovating") : __LS("Repositioning");
      return { icon: "🔨", tip: label + " — " + p.constructionQuartersLeft + __LS(" quarter(s) remaining") };
    }
    if (p.occupancy < 0.70)  return { icon: "🔴", tip: __LS("Critical — occupancy below 70%") };
    if (p.occupancy < 0.80)  return { icon: "🟡", tip: __LS("Needs attention — below 80%") };
    if (p.occupancy < 0.90)  return { icon: "🔵", tip: __LS("Stable — 80-90% occupied") };
    return { icon: "🟢", tip: __LS("Performing well — above 90%") };
  }

  function renderPortfolio() {
    var container = el(__LS("portfolio-list"));
    if (!container) return;
    if (GameState.portfolio.length === 0) {
      container.innerHTML = __LS('<p class="text-muted">No properties owned. Buy from the market.</p>');
      return;
    }
    var html = "";
    GameState.portfolio.forEach(function(p) {
      var oc = p.occupancy >= 0.90 ? __LS("text-green") : p.occupancy >= 0.80 ? __LS("text-yellow") : __LS("text-red");
      var gl = p.purchasePrice ? fmt(p.currentValue - p.purchasePrice, 1) : 0;
      var gc = gl >= 0 ? __LS("text-green") : __LS("text-red");
      // Lease Up button — requires Asset Manager, grey/disabled if used this year
      var leaseUpBtn = "";
      if (p.occupancy < 0.90 && !p.underConstruction && Staff.hasRole(__LS("asset"))) {
        var usedThisYear = p.leaseUpYear === GameState.meta.year;
        leaseUpBtn = usedThisYear
          ? __LS('<button class="btn btn-sm btn-secondary" disabled style="opacity:0.4;cursor:not-allowed" title="Already leased up this year — available Year ') + (GameState.meta.year + 1) + __LS('">✓ Leased Up</button>')
          : __LS('<button class="btn btn-sm btn-primary" onclick="UI.leaseUp(\'') + p.id + __LS('\')">Lease Up</button>');
      }

      // Upgrade buttons
      var upgradeHTML = "";
      if (p.underConstruction) {
        var constructionLabel = p.constructionType === "renovation" ? __LS("🔨 Renovating") : __LS("🔄 Repositioning");
        upgradeHTML = __LS('<span class="upgrade-badge">') + constructionLabel + ' — ' + p.constructionQuartersLeft + __LS('q left</span>');
      } else {
        var canRen = Properties.canRenovate(p);
        var canRepo = Properties.canReposition(p);
        if (canRen.ok) {
          var renCost = fmt(p.currentValue * 0.10, 1);
          upgradeHTML += __LS('<button class="btn btn-sm btn-upgrade" onclick="UI.confirmRenovate(\'') + p.id + __LS('\')">🔨 Renovate $') + renCost + __LS('M</button>');
        } else if (p.renovated) {
          upgradeHTML += __LS('<span class="upgrade-badge upgrade-done">✓ Renovated</span>');
        }
        if (canRepo.ok) {
          var repoCost = fmt(p.currentValue * 0.15, 1);
          upgradeHTML += __LS('<button class="btn btn-sm btn-upgrade-repo" onclick="UI.confirmReposition(\'') + p.id + __LS('\')">🔄 Reposition $') + repoCost + __LS('M</button>');
        } else if (p.repositioned) {
          upgradeHTML += __LS('<span class="upgrade-badge upgrade-done">✓ Repositioned</span>');
        }
      }
      var indicator = getPropertyIndicator(p);
      html += __LS('<div class="property-card">') +
        __LS('<div class="prop-header">') +
        __LS('<span class="prop-indicator" title="') + indicator.tip + '">' + indicator.icon + __LS('</span>') +
        __LS('<span class="prop-name">') + p.name + __LS('</span>') +
        __LS('<span class="prop-tag tag-') + p.sector + '">' + p.sector + ' · ' + p.location + __LS('</span></div>') +
        __LS('<div class="prop-stats">') +
        __LS('<span>Value: <strong>') + fmtM(p.currentValue) + __LS('</strong></span>') +
        __LS('<span>NOI: <strong>') + fmtM(p.annualNOI) + __LS('/yr</strong></span>') +
        __LS('<span>Occ: <strong class="') + oc + '">' + fmtPct(p.occupancy) + __LS('</strong></span>') +
        __LS('<span>G/L: <strong class="') + gc + '">' + (gl >= 0 ? "+" : "") + gl + __LS('M</strong></span>') +
        __LS('</div><div class="prop-actions">') +
        leaseUpBtn +
        upgradeHTML +
        __LS('<button class="btn btn-sm btn-danger" onclick="UI.confirmSellProperty(\'') + p.id + __LS('\')">Sell</button>') +
        __LS('</div></div>');
    });
    container.innerHTML = html;
  }

  function renderPropertyMarket() {
    var container = el(__LS("market-list"));
    if (!container) return;
    var html = "";
    GameState.propertyMarket.forEach(function(p) {
      // Actual cap rate of THIS property = NOI ÷ asking price (not the generic
      // sector market rate). This is what makes a mega-deal visibly attractive.
      var cr = p.askingPrice > 0 ? Math.round((p.annualNOI / p.askingPrice) * 1000) / 10 : 0;
      var ca = ((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) >= p.askingPrice;
      var megaTag = p.isMega
        ? __LS('<div class="mega-flag">★ Off-market mega-asset · ') + (p.megaCapRate ? p.megaCapRate + __LS('% cap rate · ') : '') + __LS('single tenant: ') + (p.megaTenant || __LS("anchor")) + __LS('</div>')
        : '';
      html += __LS('<div class="property-card ') + (ca ? "" : __LS("prop-unaffordable")) + (p.isMega ? __LS(" prop-mega") : "") + '">' +
        __LS('<div class="prop-header"><span class="prop-name">') + p.name + __LS('</span>') +
        __LS('<span class="prop-tag tag-') + p.sector + '">' + p.sector + ' · ' + p.location + __LS('</span></div>') +
        megaTag +
        __LS('<div class="prop-stats">') +
        __LS('<span>Ask: <strong>') + fmtM(p.askingPrice) + __LS('</strong></span>') +
        __LS('<span>NOI: <strong>') + fmtM(p.annualNOI) + __LS('/yr</strong></span>') +
        __LS('<span>Occ: <strong>') + fmtPct(p.occupancy) + __LS('</strong></span>') +
        __LS('<span>Cap: <strong>') + cr + __LS('%</strong></span>') +
        __LS('</div><div class="prop-actions">') +
        __LS('<button class="btn btn-sm btn-primary" onclick="UI.confirmBuyProperty(\'') + p.id + '\')" ' +
        (ca ? "" : __LS('disabled')) + __LS('>Buy ') + fmtM(p.askingPrice) + __LS('</button>') +
        __LS('</div></div>');
    });
    container.innerHTML = html;
  }

  function renderEarningsReport(report) {
    if (!report) return;
    var container = el(__LS("earnings-report"));
    if (!container) return;

    var y = GameState.meta.year, q = GameState.meta.quarter;

    // ---- EVENTS (loud — the things that happened TO you) ----
    var eventsHTML = "";
    if (report.firedEvents && report.firedEvents.length > 0) {
      report.firedEvents.forEach(function(e) {
        // tone: harmful = bad (red), explicit good keywords = good (green), else neutral
        var tone = __LS("neutral");
        if (e.harmful) tone = __LS("bad");
        else if (/Boom|Windfall|Signed|Approval|Surge|Prestige|Shortage|Rate Cut|Cuts Rates|cheaper|relief/i.test(e.headline + " " + (e.impact||""))) tone = __LS("good");
        else if (/Fed|Rate|Cycle|Regulation/i.test(e.headline)) tone = __LS("neutral");
        eventsHTML +=
          __LS('<div class="feed-event feed-') + tone + '">' +
          __LS('<div class="feed-event-head">') + e.headline + __LS('</div>') +
          (e.impact ? __LS('<div class="feed-event-impact">') + e.impact + __LS('</div>') : '') +
          __LS('</div>');
      });
    }

    // ---- YOUR ACTIONS (quiet — you already know you did these) ----
    var actionsHTML = "";
    var feed = (typeof News !== "undefined" && News.getFeed) ? News.getFeed() : [];
    var thisQ = feed.filter(function(it) {
      return it.year === y && it.quarter === q &&
        (it.category === "capital" || it.category === "debt" || it.category === "dividend" || it.category === "staff" || it.category === "property");
    });
    if (thisQ.length > 0) {
      actionsHTML = __LS('<div class="feed-actions">');
      thisQ.slice(0, 6).forEach(function(it) {
        actionsHTML += __LS('<div class="feed-action-line">· ') + it.text + __LS('</div>');
      });
      actionsHTML += __LS('</div>');
    }

    // ---- BOTTOM LINE (loud — the punchline) ----
    var rc = (report.retainedCash !== undefined) ? report.retainedCash
           : (GameState.pnl ? GameState.pnl.retainedCash : 0);
    var rcGood = rc >= 0;
    var verdict = rcGood ? __LS("gained ground") : __LS("lost ground");
    var bottomHTML =
      __LS('<div class="feed-bottom ') + (rcGood ? __LS("feed-good") : __LS("feed-bad")) + '">' +
        __LS('<span class="feed-bottom-label">Retained Cash this quarter</span>') +
        __LS('<span class="feed-bottom-num">') + (rc >= 0 ? "+" : "") + fmtM(rc) + ' ' + (rcGood ? "▲" : "▼") + __LS('</span>') +
        __LS('<span class="feed-bottom-verdict">') + verdict + __LS('</span>') +
      __LS('</div>') +
      __LS('<div class="feed-bottom-detail">Rental income ') + fmtM(report.netRentalIncome !== undefined ? report.netRentalIncome : (GameState.pnl ? GameState.pnl.noi : 0)) +
        __LS(' · interest ') + fmtM(-(GameState.pnl ? GameState.pnl.interestExpense : 0)) +
        (GameState.pnl && GameState.pnl.cashInterest ? __LS(' · interest on cash ') + fmtM(GameState.pnl.cashInterest) : '') +   // round 38
        (GameState.pnl && GameState.pnl.loanInterest ? __LS(' · loan interest received ') + fmtM(GameState.pnl.loanInterest) : '') +   // round 35: was missing
        __LS(' · dividends ') + fmtM(-(GameState.pnl ? GameState.pnl.dividendsPaid : 0)) +
        (GameState.pnl && GameState.pnl.unusualItems ? __LS(' · one-offs ') + fmtM(GameState.pnl.unusualItems) : '') +
        __LS('</div>');

    if (typeof Inbox !== "undefined") {
      var evs = (report.firedEvents || []).map(function(e) {
        var tone = __LS("neutral");
        if (e.harmful) tone = __LS("bad");
        else if (/Boom|Windfall|Signed|Approval|Surge|Prestige|Shortage|Rate Cut|Cuts Rates|cheaper|relief|renewed|re-let|New tenants/i.test(e.headline + " " + (e.impact||""))) tone = __LS("good");
        var why = e.more || (e.body ? String(e.body).replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : "");   // round 35: the explanation every event carries was never shown
        return { headline: e.headline, impact: e.impact, tone: tone, more: why && why !== e.impact ? why : "", macro: !!e.isMacro, src: e.src || __LS("news") };
      });
      // your actions belong to the quarter just played, not the one starting
      var dq = GameState.meta.totalQuarters, py = Math.floor((dq - 1) / 4) + 1, pq = (dq - 1) % 4 + 1;
      var acts = feed.filter(function(it) {
        return it.year === py && it.quarter === pq &&
          /^(capital|debt|dividend|staff|property)$/.test(it.category);
      }).map(function(it) { return it.text; });
      Inbox.ingestReport(report, evs, acts);
    }

    container.innerHTML =
      __LS('<div class="panel-header"><span class="panel-title">📋 Quarter Report — Year ') + y + ', Q' + q + __LS('</span></div>') +
      __LS('<div class="panel-body feed-body">') +
        (eventsHTML || __LS('<div class="feed-quiet-note">A quiet quarter — no major events.</div>')) +
        bottomHTML +
        actionsHTML +
      __LS('</div>');
  }

  // NEW: Updated to show term-adjusted rates
  function renderCapitalActions() {
    var baseRate = Market.getCurrentBorrowingRate();
    var getRateStr = function(y) { return Financials.getCurrentBorrowingRateForTerm ? fmt(Financials.getCurrentBorrowingRateForTerm(y), 2) : fmt(baseRate, 2); };
    setText(__LS("action-borrow-rate"),
      __LS("1yr: ") + getRateStr(1) + "% | " +
      __LS("3yr: ") + getRateStr(3) + "% | " +
      __LS("5yr: ") + getRateStr(5) + "% | " +
      __LS("7yr: ") + getRateStr(7) + "%"
    );
    // Live borrowing capacity (80% LTV against portfolio)
    var pv = GameState.portfolio.reduce(function(s, p) { return s + p.currentValue; }, 0);
    var cd = GameState.debtTranches.reduce(function(s, t) { return s + t.amount; }, 0);
    var cap = Math.max(0, Math.round((pv * 0.80 - cd) * 10) / 10);
    var capEl = el(__LS("action-borrow-capacity"));
    // 2.0 round 3: the binding limit is the bond covenant (total debt <= 60% of assets)
    var _dAll = cd + Math.max(0, -GameState.balance.cash), _aAll = pv + Math.max(0, GameState.balance.cash);
    var _lim = Financials.covenantLimit ? Financials.covenantLimit() : 0.60;
    var _room = Math.max(0, Math.floor((_lim * _aAll - _dAll) / (1 - _lim)));
    if (capEl) setText(__LS("action-borrow-capacity"), __LS("Room to borrow: ") + fmtM(Math.min(cap, _room)) + __LS(" (debt is ") + (_aAll > 0 ? Math.round(_dAll / _aAll * 100) : 0) + __LS("% of assets; bonds allow ") + Math.round(_lim * 100) + "%)");
    // Update dropdown to show rates next to each option
    var sel = el(__LS("input-debt-years"));
    if (sel) {
      [[1,__LS("1yr")],[2,__LS("2yr")],[3,__LS("3yr")],[5,__LS("5yr")],[7,__LS("7yr")]].forEach(function(t, i) {
        if (sel.options[i]) {
          sel.options[i].text = t[1] + " — " + getRateStr(t[0]) + "%";
        }
      });
    }
    setText(__LS("action-div-current"), "$" + fmt(GameState.company.dividendPerShare, 2) + __LS(" /share each quarter"));
    // round 37: the emergency cut, only in a crisis
    var ecr = el(__LS("emergency-cut-row"));
    if (ecr && Financials.canEmergencyCut) {
      var ec = Financials.canEmergencyCut();
      ecr.style.display = ec.show ? "" : __LS("none");
      ecr.innerHTML = ec.show ? __LS('<button class="btn btn-sm ') + (ec.ok ? __LS('btn-danger') : __LS('btn-secondary')) + __LS('" id="btn-emergency-cut"') + (ec.ok ? '' : __LS(' disabled title="') + (ec.why || '') + '"') + __LS('>Emergency cut: halve the dividend (1 political capital)</button>') +
        (ec.ok ? __LS('<div class="action-meta">The board approves it in a crisis. Williams \u22121, Okafor +1. Williams will want it back after.</div>') : __LS('<div class="action-meta">') + (ec.why || '') + __LS('</div>')) : '';
      // round 38: Williams's own lever, after the cut: pledge it back
      var pl = window.Crisis ? Crisis.canPledge() : { show: false };
      if (pl.show) { ecr.style.display = "";
        ecr.innerHTML += __LS('<div style="margin-top:6px"><button class="btn btn-sm ') + (pl.ok ? __LS('btn-primary') : __LS('btn-secondary')) + __LS('" id="btn-pledge"') + (pl.ok ? '' : __LS(' disabled')) + '>' + (pl.ok ? __LS('Pledge the dividend back') : __LS('Dividend pledged')) + __LS('</button>') +
          __LS('<div class="action-meta">') + (pl.ok ? __LS('Promise the full dividend within a year of the crisis ending. Williams +1 now; break it and he is \u22123, plus 1 political capital.') : (pl.why || '')) + __LS('</div></div>'); }
      var ecb = el(__LS("btn-emergency-cut")); if (ecb && ec.ok) ecb.onclick = function() {
        showModal(__LS("Emergency dividend cut"), __LS("Halve the dividend to $") + fmt(GameState.company.dividendPerShare / 2, 2) + __LS(" a share, with the board's approval.\n\nCosts 1 political capital. Williams accepts it as prudence (\u22121), not as a broken promise. Okafor +1. Share price \u22126% (a normal halving: \u221218%). After the crisis, his demand will be to restore it."),
          [{ label: __LS("Halve the dividend"), style: __LS("btn-danger"), onClick: function() { var r = Financials.emergencyCut(); showToast(r.message, r.success ? __LS("success") : __LS("error")); renderAll(); } }]);
      };
      // round 43: after the crisis, one click puts the dividend back
      var rs = window.Crisis && Crisis.canRestore ? Crisis.canRestore() : { show: false };
      if (rs.show) { ecr.style.display = "";
        ecr.innerHTML += __LS('<div style="margin-top:6px"><button class="btn btn-sm ') + (rs.ok ? __LS('btn-primary') : __LS('btn-secondary')) + __LS('" id="btn-restore-div"') + (rs.ok ? '' : __LS(' disabled title="') + (rs.why || '') + '"') + __LS('>Restore to pre-crisis: $') + fmt(rs.from, 2) + __LS('</button>') +
          __LS('<div class="action-meta">') + (rs.ok ? __LS('Williams +1. Check the cover first: it should come out of cash profit.') : (rs.why || '')) + __LS('</div></div>'); }
      var rsb = el(__LS("btn-restore-div")); if (rsb && rs.ok) rsb.onclick = function() { var r = Crisis.restoreNow(); showToast(r.message, r.success ? __LS("success") : __LS("error")); renderAll(); };
      var plb = el(__LS("btn-pledge")); if (plb && pl.ok) plb.onclick = function() {
        showModal(__LS("Pledge the dividend back"), __LS("Tell the shareholders the full dividend comes back within a year of the crisis ending.\n\nWilliams +1 now. Restore it in time: Williams +0.5. Miss it: Williams \u22123 and 1 political capital."),
          [{ label: __LS("Make the pledge"), style: __LS("btn-primary"), onClick: function() { var r = Crisis.pledge(); showToast(r.message, r.success ? __LS("success") : __LS("error")); renderAll(); } }]);
      };
    }
    var equityUsedThisYear = GameState.company.equityIssuanceYear === GameState.meta.year;
    var debtCooldown = GameState.company.debtIssuanceQuarter > 0 ?
      Math.max(0, 2 - (GameState.meta.totalQuarters - GameState.company.debtIssuanceQuarter)) : 0;
    setText(__LS("action-shares-out"), __LS("Shares: ") + fmt(GameState.company.sharesOutstanding, 2) + "M" +
      (equityUsedThisYear ? __LS(" ⚠ Equity used this year — available Year ") + (GameState.meta.year + 1) : ""));
    setText(__LS("action-debt-cooldown"), debtCooldown > 0 ?
      __LS("⚠ Debt on cooldown — available in ") + debtCooldown + __LS(" quarter(s)") : "");
    setText(__LS("action-cash-avail"),  GameState.balance.cash < 0 ? __LS("Cash: \u2212$") + fmt(-GameState.balance.cash, 1) + __LS("M (credit line in use)") : __LS("Cash available: ") + fmtM(GameState.balance.cash));   // round 34
    // Preferred stock redeem card — only when preferred is outstanding
    var prefGroup = el(__LS("preferred-redeem-group"));
    if (prefGroup) {
      var pref = GameState.preferred;
      if (pref && pref.issued && pref.outstanding > 0) {
        prefGroup.style.display = "";
        // round 17b: one row per series; each can be bought back at par once it is 5 years old
        var info = el(__LS("action-preferred-info")), list = Financials.prefList ? Financials.prefList() : [];
        if (info) info.innerHTML = list.map(function(s) {
          return __LS('<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin:3px 0">') +
            __LS('<span>') + fmtM(s.amount) + __LS(' at ') + (s.rate * 100).toFixed(2) + '%' + (s.why ? __LS(' <span style="color:#7a8794">(') + (Financials.prefPurpose ? Financials.prefPurpose(s.why) : s.why) + __LS(')</span>') : '') + __LS('<br><span style="color:#7a8794;font-size:11px">sold ') + s.issuedLabel + ' · ' + (s.callable ? __LS('callable now') : __LS('callable from ') + s.callLabel) + __LS('</span></span>') +
            __LS('<button class="btn btn-secondary btn-sm" onclick="UI.redeemPref(\'') + s.id + '\')"' + (s.callable ? '' : __LS(' disabled title="Preferred shares cannot be bought back in their first 5 years"')) + __LS('>Redeem at par</button></div>');
        }).join("") + __LS('<div style="color:#7a8794;font-size:11px;margin-top:4px">Total ') + fmtM(pref.outstanding) + ': ' + fmtM(pref.outstanding * pref.dividendRate / 4) + __LS(' a quarter before the common dividend. New preferred shares are only sold for the big decisions, with the board\u2019s approval.</div>');
        var rb = el(__LS("btn-redeem-preferred")); if (rb) rb.style.display = __LS("none");
      } else {
        prefGroup.style.display = __LS("none");
      }
    }
  }

  function renderAll(report) {
    renderHeader();
    renderPnL();
    renderRatios();
    renderBalanceSheet();
    renderDebtPanel();
    renderGoalsPanel();
    renderBoardAttitudes();
    renderMarketConditions();
    renderStaff();
    renderNews();
    renderPortfolio();
    renderPropertyMarket();
    renderCapitalActions();
    if (report) renderEarningsReport(report);
    Charts.renderAll();
    // 2.0 tabs (Map, Properties) redraw from live state on every refresh.
    if (window.REIT && REIT.refresh) REIT.refresh();
    // 2.0: autosave (save.js). Every render follows a quarter or an action.
    if (typeof Save !== "undefined") Save.save();
  }

  // ----------------------------------------------------------
  // ANNUAL REPORT
  // ----------------------------------------------------------
  function showAnnualReport(snapshot) {
    if (!snapshot) return;
    var overlay = el(__LS("annual-report-overlay"));
    var content = el(__LS("annual-report-content"));
    if (!overlay || !content) return;
    var isY1 = snapshot.year === 1;
    function arw(a, b) { return a < b ? __LS('<span class="text-green">▲</span>') : a > b ? __LS('<span class="text-red">▼</span>') : "→"; }
    var ratingOrder = [__LS("CCC"),"B",__LS("BB"),__LS("BBB"),"A",__LS("AA"),__LS("AAA")];
    var si = ratingOrder.indexOf(snapshot.startRating);
    var ei = ratingOrder.indexOf(snapshot.endRating);
    var ra = ei > si ? __LS('<span class="text-green">▲</span>') : ei < si ? __LS('<span class="text-red">▼</span>') : "→";
    var goalsHTML = "";
    if (snapshot.boardAssessment && snapshot.boardAssessment.goalResults) {
      goalsHTML = __LS('<div class="ar-section"><div class="ar-section-title">Goal Performance</div>');
      snapshot.boardAssessment.goalResults.forEach(function(g) {
        goalsHTML += __LS('<div class="ar-goal ') + (g.met ? __LS("ar-goal-met") : __LS("ar-goal-missed")) + '">' + (g.met ? "✅" : "❌") + ' ' + g.metric + ': ' + g.target + __LS('</div>');
      });
      goalsHTML += __LS('</div>');
    }
    var ngHTML = "";
    if (snapshot.nextYearGoals && snapshot.nextYearGoals.length > 0) {
      ngHTML = __LS('<div class="ar-section"><div class="ar-section-title">Year ') + (snapshot.year + 1) + __LS(' Board Targets</div>');
      snapshot.nextYearGoals.forEach(function(g) { ngHTML += __LS('<div class="ar-goal">▸ ') + g.metric + ': ' + g.target + __LS('</div>'); });
      ngHTML += __LS('</div>');
    }
    var evHTML = "";
    if (snapshot.yearEvents && snapshot.yearEvents.length > 0) {
      evHTML = __LS('<div class="ar-section"><div class="ar-section-title">Key Events</div>');
      snapshot.yearEvents.forEach(function(e) { evHTML += __LS('<div class="ar-event">▸ ') + e.headline + __LS('</div>'); });
      evHTML += __LS('</div>');
    }
    var sp = snapshot.boardAssessment ? (snapshot.boardAssessment.startingPressure || 0) : 0;
    var pnote = isY1 ? __LS('<p class="ar-pressure-note">Starting Year 2 with <strong>') + sp + __LS(' pressure point(s)</strong> on record.</p>') : "";
    content.innerHTML =
      __LS('<div class="ar-header">') +
      __LS('<div class="ar-logo">') + GameState.company.name + __LS('</div>') +
      __LS('<div class="ar-year">Annual Report — Year ') + snapshot.year + __LS('</div>') +
      (isY1 ? __LS('<div class="ar-badge">Orientation Year Complete</div>') : '') +
      __LS('</div>') +
      __LS('<div class="ar-grid">') +
      __LS('<div class="ar-section"><div class="ar-section-title">Share Performance</div>') +
      __LS('<div class="ar-row"><span>Share Price</span><span>') + arw(snapshot.endPrice, snapshot.startPrice) + ' $' + snapshot.startPrice + ' → $' + snapshot.endPrice + ' (' + (snapshot.priceChg >= 0 ? "+" : "") + snapshot.priceChg + __LS('%)</span></div></div>') +
      __LS('<div class="ar-section"><div class="ar-section-title">Full Year Financials</div>') +
      __LS('<div class="ar-row"><span>Total Revenue</span><span>') + fmtM(snapshot.totalRevenue) + __LS('</span></div>') +
      __LS('<div class="ar-row"><span>Total NOI</span><span>') + fmtM(snapshot.totalNOI) + __LS('</span></div>') +
      __LS('<div class="ar-row"><span>Total FFO</span><span class="text-green">') + fmtM(snapshot.totalFFO) + __LS('</span></div>') +
      __LS('<div class="ar-row"><span>Dividends Paid</span><span>') + fmtM(snapshot.totalDividends) + __LS('</span></div>') +
      __LS('<div class="ar-row"><span>Avg Coverage</span><span class="') + (snapshot.avgCoverage >= 1.0 ? __LS("text-green") : __LS("text-red")) + '">' + fmt(snapshot.avgCoverage, 2) + __LS('x</span></div>') +
      __LS('</div>') +
      __LS('<div class="ar-section"><div class="ar-section-title">Balance Sheet</div>') +
      __LS('<div class="ar-row"><span>Total Assets</span><span>') + arw(snapshot.endAssets, snapshot.startAssets) + ' ' + fmtM(snapshot.startAssets) + ' → ' + fmtM(snapshot.endAssets) + __LS('</span></div>') +
      __LS('<div class="ar-row"><span>Total Debt</span><span>') + fmtM(snapshot.startDebt) + ' → ' + fmtM(snapshot.endDebt) + __LS('</span></div>') +
      __LS('<div class="ar-row"><span>Credit Rating</span><span>') + ra + ' ' + snapshot.startRating + ' → ' + snapshot.endRating + __LS('</span></div>') +
      __LS('</div>') +
      __LS('<div class="ar-section"><div class="ar-section-title">Portfolio</div>') +
      __LS('<div class="ar-row"><span>Properties</span><span>') + snapshot.startProps + ' → ' + snapshot.endProps + __LS('</span></div>') +
      __LS('<div class="ar-row"><span>Avg Occupancy</span><span class="') + (snapshot.avgOccupancy >= 0.85 ? __LS("text-green") : __LS("text-yellow")) + '">' + fmtPct(snapshot.avgOccupancy) + __LS('</span></div>') +
      (snapshot.bestProp  ? __LS('<div class="ar-row"><span>Best</span><span class="text-green">')  + snapshot.bestProp.name  + ' (' + snapshot.bestProp.occ  + __LS('%)</span></div>') : '') +
      (snapshot.worstProp ? __LS('<div class="ar-row"><span>Worst</span><span class="text-red">')   + snapshot.worstProp.name + ' (' + snapshot.worstProp.occ + __LS('%)</span></div>') : '') +
      __LS('</div>') +
      evHTML + goalsHTML +
      __LS('</div>') +
      __LS('<div class="ar-board-letter"><div class="ar-section-title">Board Assessment</div>') +
      '<p>' + (snapshot.boardAssessment ? (snapshot.boardAssessment.letter || "") : "") + '</p>' +
      pnote + __LS('</div>') +
      ngHTML +
      __LS('<div class="ar-footer"><button class="btn btn-primary btn-lg" onclick="UI.closeAnnualReport()">Continue to Year ') + (snapshot.year + 1) + __LS(' →</button></div>');
    overlay.classList.remove("hidden");
  }

  function closeAnnualReport() {
    var o = el(__LS("annual-report-overlay"));
    if (o) o.classList.add("hidden");
    if (GameState.meta.gameOver) {
      setTimeout(showGameOver, 400);
    } else if (GameState._pendingBoardMeeting) {
      GameState._pendingBoardMeeting = false;
      setTimeout(showBoardMeeting, 400);
    }
  }

  // ----------------------------------------------------------
  // HELP
  // ----------------------------------------------------------
  function showHelp() { var o = el(__LS("help-overlay")); if (o) o.classList.remove("hidden"); }
  function closeHelp() { var o = el(__LS("help-overlay")); if (o) o.classList.add("hidden"); }
  function switchHelpTab(tabId, btn) {
    document.querySelectorAll(".help-tab-content").forEach(function(t) { t.classList.remove("active"); });
    document.querySelectorAll(".help-tab-btn").forEach(function(b) { b.classList.remove("active"); });
    var tab = document.getElementById(tabId);
    if (tab) tab.classList.add("active");
    if (btn) btn.classList.add("active");
  }

  // ----------------------------------------------------------
  // PLAYER ACTIONS
  // ----------------------------------------------------------
  function confirmBuyProperty(propertyId) {
    var prop = GameState.propertyMarket.find(function(p) { return p.id === propertyId; });
    if (!prop) return;
    // round 22: a building nobody is selling takes an offer (deals.js)
    if (!prop.listedByOwner && typeof Deals !== "undefined") { Deals.openOffer(propertyId); return; }
    // 2.0: the quick report (deal.js) instead of a line of raw numbers
    showModal(__LS("Buy ") + prop.name,
      (typeof Deal !== "undefined") ? Deal.preview(prop, __LS("buy")) :
      __LS("Asking: ") + fmtM(prop.askingPrice) + __LS("  |  NOI: ") + fmtM(prop.annualNOI) + __LS("/yr"),
      [{ label: __LS("Buy for ") + fmtM(prop.askingPrice), style: __LS("btn-primary"), onClick: function() {
        var r = Properties.buyProperty(propertyId);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) {
          GameState.board.acquisitionsThisYear = (GameState.board.acquisitionsThisYear || 0) + 1;
          renderAll();
        }
      }}].concat(typeof Deals !== "undefined" && Deals.openOffer ? [{ label: __LS("Make an offer"), style: __LS("btn-secondary"), onClick: function() {   // round 35: the map's buy window can negotiate too
        setTimeout(function() { Deals.openOffer(propertyId); }, 0); } }] : []));
  }

  /* round 10: selling takes time (sales.js). List it and wait for offers,
     or take a quick sale at a discount. */
  function confirmSellProperty(propertyId) {
    var prop = GameState.portfolio.find(function(p) { return p.id === propertyId; });
    if (!prop) return;
    var done = function(r) { showToast(r.message, r.success ? __LS("success") : __LS("error")); renderAll(); };
    var v = prop.currentValue, odds = function(m) { var save = prop.listing; prop.listing = { ask: v * Sales.MODES[m] }; var o = Math.round(Sales.offerOdds(prop) * 100); prop.listing = save; return o; };
    var preview = (typeof Deal !== "undefined") ? Deal.preview(prop, __LS("sell")) : "";
    if (prop.listing) {
      showModal(__LS("Sell ") + prop.name, __LS('<div class="dp-lead">Listed at <b>') + fmtM(prop.listing.ask) + __LS('</b> since Y') + (Math.floor((prop.listing.since - 1) / 4) + 1) + ' Q' + ((prop.listing.since - 1) % 4 + 1) +
        __LS('. About ') + Math.round(Sales.offerOdds(prop) * 100) + __LS('% chance of an offer each quarter.</div>') + preview,
        [{ label: __LS("Take it off the market"), style: __LS("btn-secondary"), onClick: function() { done(Sales.withdraw(propertyId)); } },
         { label: __LS("Quick sale now: ") + fmtM(v * Sales.QUICK), style: __LS("btn-danger"), onClick: function() { done(Sales.quick(propertyId)); } }]);
      return;
    }
    showModal(__LS("Sell ") + prop.name,
      __LS('<div class="dp-lead">Buyers take time. List it and offers arrive in your inbox over the coming quarters, or sell now to a fund at a discount.</div>') + preview,
      [{ label: __LS("List at value ") + fmtM(v) + " (" + odds(__LS("value")) + __LS("%/qtr)"), style: __LS("btn-primary"), onClick: function() { done(Sales.list(propertyId, __LS("value"))); } },
       { label: __LS("List high ") + fmtM(v * Sales.MODES.high) + " (" + odds(__LS("high")) + __LS("%/qtr)"), style: __LS("btn-secondary"), onClick: function() { done(Sales.list(propertyId, __LS("high"))); } },
       { label: __LS("List low ") + fmtM(v * Sales.MODES.low) + " (" + odds(__LS("low")) + __LS("%/qtr)"), style: __LS("btn-secondary"), onClick: function() { done(Sales.list(propertyId, __LS("low"))); } },
       { label: __LS("Quick sale now: ") + fmtM(v * Sales.QUICK), style: __LS("btn-danger"), onClick: function() { done(Sales.quick(propertyId)); } }]);
  }

  function confirmRetireDebt(trancheId) {
    var info = Financials.getCallInfo(trancheId);
    if (!info) return;
    showModal(__LS("Call ") + info.label + "?",
      __LS("Per the bond indenture, this tranche may be redeemed early by paying the outstanding principal plus a call premium.\n\n") +
      __LS("Principal: ") + fmtM(info.principal) + "\n" +
      __LS("Call premium (2.5%): ") + fmtM(info.premium) + "\n" +
      __LS("Total cost to call: ") + fmtM(info.total) + "\n\n" +
      __LS("Available cash: ") + fmtM(GameState.balance.cash) + "\n\n" +
      __LS("Calling retires the bond and eliminates its future interest. Proceed?"),
      [{ label: __LS("Call Bond"), style: __LS("btn-danger"), onClick: function() {
        var r = Financials.retireDebt(trancheId);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) renderAll();
      }}]);
  }

  // NEW: Lease Up action
  function confirmRenovate(propertyId) {
    var prop = GameState.portfolio.find(function(p) { return p.id === propertyId; });
    if (!prop) return;
    var cost = fmt(prop.currentValue * 0.10, 1), _ind = prop.sector === "industrial", _up = _ind ? 1.0406 : 1.1038;   // round 43
    showModal(__LS("Renovate: ") + prop.name,
      __LS("Cost: $") + cost + __LS("M (10% of value)\n") +
      __LS("Works: 2 quarters, the tenants stay. Rent \u221210% while they run (disruption).\n") +
      __LS("After: condition New. Rents rise ") + (_ind ? "4" : "10") + __LS("% over the next year as leases roll") + (_ind ? __LS(" (warehouse tenants care about the roof and the docks, not the lobby)") : "") + (prop.occupancy < 0.97 ? __LS("; empty space lets faster (about +") + fmt(Math.min(8, (0.97 - prop.occupancy) * 100), 0) + __LS(" points)") : "") + ".\n" +
      __LS("Rent now: ") + fmtM(prop.annualNOI) + __LS("/yr, then about ") + fmtM(prop.annualNOI * _up) + __LS("/yr.\n\n") +
      __LS("Return: about ") + fmt(prop.annualNOI * (_up - 1) / Math.max(0.1, prop.currentValue * 0.10) * 100, 1) + __LS("% a year on the cost. Worth it when that beats what money costs you (") + (typeof Market !== "undefined" ? fmt(Market.getCurrentBorrowingRate(), 1) + "%" : __LS("your bond rate")) + ").\n" +
      __LS("Cash plus credit line: ") + fmtM((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash),
      [{ label: __LS("Start Renovation — $") + cost + "M", style: __LS("btn-primary"), onClick: function() {
        var r = Properties.startRenovation(propertyId);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) renderAll();
      }}]);
  }

  function confirmReposition(propertyId) {
    var prop = GameState.portfolio.find(function(p) { return p.id === propertyId; });
    if (!prop) return;
    var targets = Properties.getRepositionTargets(prop);
    if (targets.length === 0) { showToast(__LS("No repositioning options available."), __LS("error")); return; }
    var cost = fmt(prop.currentValue * 0.15, 1);

    var targetText = targets.map(function(t) {
      var newCapRate = GameState.market.capRates[t][prop.location];
      var newNOI = fmt(prop.currentValue * newCapRate / 100, 1);
      return t + __LS(" (projected NOI: $") + newNOI + __LS("M/yr @ ") + newCapRate + __LS("% cap rate)");
    }).join("\n");

    showModal(__LS("Reposition: ") + prop.name,
      __LS("Current: ") + prop.sector + " · " + prop.location + __LS(" | NOI: ") + fmtM(prop.annualNOI) + __LS("/yr\n\n") +
      __LS("Available targets:\n") + targetText + "\n\n" +
      __LS("Cost: $") + cost + __LS("M (15% of value)\n") +
      __LS("Duration: 2 quarters offline\n") +
      __LS("Cash available: ") + fmtM(GameState.balance.cash),
      targets.map(function(t) {
        return {
          label: __LS("Reposition to ") + t.charAt(0).toUpperCase() + t.slice(1),
          style: __LS("btn-primary"),
          onClick: function() {
            var r = Properties.startRepositioning(propertyId, t);
            showToast(r.message, r.success ? __LS("success") : __LS("error"));
            if (r.success) renderAll();
          }
        };
      })
    );
  }

  /* round 37: an empty single-tenant building, marketed with incentives (tenants.js) */
  function offerIncentives(propertyId) {
    var p = GameState.portfolio.find(function(x) { return x.id === propertyId; }); if (!p || !Tenants.canIncent) return;
    var c = Tenants.canIncent(p); if (!c.ok) { showToast(c.why, __LS("error")); return; }
    showModal(__LS("Offer incentives: ") + p.name,
      __LS("The brokers find a tenant within a quarter, on a long lease at ") + Math.round(c.pct * 100) + __LS("% of the old rent") + (c.pct >= 1 ? __LS(" (renovated: full rent)") : Properties.canRenovate(p).ok ? __LS(" (renovate first and they pay 100%)") : "") +
      __LS(". The rent steps up: 25%, 50%, 75%, then full.\nBroker\u2019s fee: ") + fmtM(c.fee) + __LS(" (a quarter\u2019s rent)."),
      [{ label: __LS("Offer incentives: ") + fmtM(c.fee), style: __LS("btn-primary"), onClick: function() { var r = Tenants.offerIncentives(p); showToast(r.message, r.success ? __LS("success") : __LS("error")); renderAll(); } }]);
  }
  function leaseUp(propertyId) {
    var prop = GameState.portfolio.find(function(p) { return p.id === propertyId; });
    if (!prop) return;
    if (typeof Tenants !== "undefined" && Tenants.isLocked(prop)) { showToast(__LS("A single-tenant building is either let or empty. Your Asset Manager re-lets it when the tenant leaves."), __LS("info")); return; }
    // round 40: a tenant's empty space is filled first: the brokers sign a replacement for next quarter
    var gap = typeof Tenants !== "undefined" && Tenants.vacantSpace ? Tenants.vacantSpace(prop) : null;
    if (prop.occupancy >= 0.90 && !gap) { showToast(__LS("Occupancy already above 90% — no lease up needed."), __LS("info")); return; }
    // Once per property per year
    if (prop.leaseUpYear === GameState.meta.year) {
      showToast(__LS("Already leased up ") + prop.name + __LS(" this year. Wait until next year."), __LS("error")); return;
    }
    var cost = Math.round(prop.annualNOI * 0.12 * 10) / 10;
    var boost = prop.occupancy < 0.65 ? 0.08 : prop.occupancy < 0.75 ? 0.06 : prop.occupancy < 0.85 ? 0.05 : 0.03;
    if (gap) {
      showModal(__LS("Lease Up: ") + prop.name,
        __LS("Empty space: ") + gap.name + __LS("'s old space, ") + Math.round(gap.share * 100) + __LS("% of the building (") + fmtM(prop.annualNOI * gap.share) + __LS(" a year of rent).\n") +
        __LS("The brokers fill it first: a new tenant signs next quarter (instead of in ") + gap.relet + __LS(" quarters).\n") +
        __LS("Cost: $") + cost + __LS("M (12% of annual NOI)\n") +
        __LS("Cash plus credit line: ") + fmtM(((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash)),
        [{ label: __LS("Lease Up — $") + cost + "M", style: __LS("btn-primary"), onClick: function() {
          if (((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) < cost) { showToast(__LS("Not enough money: cash plus credit line is below $") + cost + "M.", __LS("error")); return; }
          GameState.balance.cash = Math.round((GameState.balance.cash - cost) * 100) / 100;
          if (Financials.noteSpend) Financials.noteSpend(__LS("leasing"), cost);
          gap.pos.relet = 1;                                  // tenants.js re-lets it at the next quarter
          showToast(prop.name + __LS(": the brokers have a tenant for the empty space. They move in next quarter."), __LS("success"));
          GameState.board.leaseUpsThisYear = (GameState.board.leaseUpsThisYear || 0) + 1;
          prop.leaseUpYear = GameState.meta.year;
          if (window.Crisis) Crisis.credit();
          renderAll();
        }}]);
      return;
    }
    showModal(__LS("Lease Up: ") + prop.name,
      __LS("Current occupancy: ") + fmtPct(prop.occupancy) + "\n" +
      __LS("Expected boost: +") + fmt(boost * 100, 0) + __LS("% immediately\n") +
      __LS("Cost: $") + cost + __LS("M (12% of annual NOI)\n") +
      __LS("Cash plus credit line: ") + fmtM(((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash)) + "\n\n" +
      __LS("Covers broker commissions, tenant improvements and free rent periods."),
      [{ label: __LS("Lease Up — $") + cost + "M", style: __LS("btn-primary"), onClick: function() {
        if (((typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash) < cost) { showToast(__LS("Not enough money: cash plus credit line is below $") + cost + "M.", __LS("error")); return; }
        GameState.balance.cash = Math.round((GameState.balance.cash - cost) * 100) / 100;
        if (Financials.noteSpend) Financials.noteSpend(__LS("leasing"), cost);   // round 28: shows in this quarter's AFFO
        prop.occupancy = Math.min(0.97, Math.round((prop.occupancy + boost) * 1000) / 1000);
        showToast(prop.name + __LS(" occupancy boosted to ") + fmtPct(prop.occupancy), __LS("success"));
        GameState.board.leaseUpsThisYear = (GameState.board.leaseUpsThisYear || 0) + 1;
        prop.leaseUpYear = GameState.meta.year;
        if (window.Crisis) Crisis.credit();   // round 38: Hassan notices, in a crisis
        renderAll();
      }}]);
  }

  function handleIssueDebt() {
    var amtEl = el(__LS("input-debt-amount")), yrEl = el(__LS("input-debt-years"));
    var amount = amtEl ? parseFloat(amtEl.value) : NaN;
    var years  = yrEl  ? parseInt(yrEl.value)    : NaN;
    if (isNaN(amount) || amount <= 0)            { showToast(__LS("Enter a valid amount"), __LS("error")); return; }
    if (isNaN(years) || years < 1 || years > 7) { showToast(__LS("Bonds run 1 to 7 years."), __LS("error")); return; }
    var rate = Financials.getCurrentBorrowingRateForTerm ? Financials.getCurrentBorrowingRateForTerm(years) : Market.getCurrentBorrowingRate();
    var room           = Financials.debtRoom();
    var d2aNow         = Math.round((GameState.ratios.debtToAssets || 0) * 100);
    var hasCFO         = typeof Staff !== "undefined" && Staff.hasRole(__LS("cfo"));
    var buttons = [{ label: __LS("Issue Secured at ") + fmt(rate, 2) + "%", style: __LS("btn-primary"), onClick: function() {
        var r = Financials.issueDebt(amount, years, false);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) { if (amtEl) amtEl.value = ""; renderAll(); }
      }}];
    if (hasCFO && room.secured < 1) {   // round 19: unsecured notes only once secured room is used up
      buttons.push({ label: __LS("Issue Unsecured at ") + fmt(rate + room.premium, 2) + "%", style: __LS("btn-secondary"), onClick: function() {
        var r = Financials.issueDebt(amount, years, true);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) { if (amtEl) amtEl.value = ""; renderAll(); }
      }});
    }
    showModal(__LS("Issue New Debt"),
      __LS("Amount: ") + fmtM(amount) + __LS("  |  Term: ") + years + __LS(" yrs  |  Secured rate: ") + fmt(rate, 2) + "%\n" +
      __LS("Debt / assets now: ") + d2aNow + "%\n" +
      __LS("Secured bonds: up to ") + Math.round(room.limit * 100) + __LS("% of assets (your covenant). Room: ") + fmtM(room.secured) + (room.refinancing > 0 ? __LS(" (includes ") + fmtM(room.refinancing) + __LS(" to refinance bonds due within 2 quarters)") : "") + "\n" +
      (room.secured >= 1 ? __LS("Unsecured notes open once secured room is used up.") :
        hasCFO ? __LS("Unsecured notes: a further ") + Math.round((room.unsecLimit - room.limit) * 100) + __LS("% of assets at +") + room.premium + __LS("% a year. Room: ") + fmtM(room.unsecured) + __LS(". Okafor will want them repaid within a year.")
               : __LS("Secured room is used up. A CFO can raise unsecured notes for a further ") + Math.round((room.unsecLimit - room.limit) * 100) + __LS("% of assets.")),
      buttons);
  }

  /* round 42: the "?" buttons. Three short lines, with the player's own numbers. */
  function explain(k) {
    var G = GameState, px = G.company.sharePrice || 1, d4 = (G.company.dividendPerShare || 0) * 4, dy = d4 / px * 100;
    var nav = G.ratios.navPerShare || 0, pn = nav > 0 ? Math.round(px / nav * 100) : null;
    var rate = typeof Market !== "undefined" && Market.getCurrentBorrowingRate ? Market.getCurrentBorrowingRate() : null;
    var caps = (G.portfolio || []).filter(function(p) { return p.currentValue > 0 && !p.underConstruction; }), cap = caps.length ? caps.reduce(function(a, p) { return a + p.annualNOI; }, 0) / caps.reduce(function(a, p) { return a + p.currentValue; }, 0) * 100 : null;
    var T = {
      borrow: [__LS("Borrowing"), __LS("We make money on the gap: buildings earn more than the money costs.") +
        (cap != null && rate != null ? __LS("\n\nOur buildings earn about <b>") + cap.toFixed(1) + __LS("%</b>. New bonds cost about <b>") + rate.toFixed(1) + "%</b>." : "") +
        __LS("\n\nBonds must be repaid when they fall due. Borrow long (7 years) so nothing falls due in a storm. Above 60% of assets, the lenders stop you.")],
      shares: [__LS("Issue company shares"), __LS("The company sells new shares to investors. <b>The money goes to the company, not to you.</b> Your own money is top left, in gold.") +
        __LS("\n\nOur shares cost us about <b>") + dy.toFixed(1) + __LS("%</b> a year in dividends; buildings earn about <b>") + (cap != null ? cap.toFixed(1) : "7") + __LS("%</b>. Selling shares to buy buildings pays.") +
        __LS("\n\nThe catch: only while the share price is near what our buildings are worth (NAV") + (pn ? __LS(": now <b>") + pn + "%</b>" : "") + __LS("). Below that you sell the company cheap, and Petrova notices.")],
      dividend: [__LS("The dividend"), __LS("What we pay shareholders each quarter, per share. Williams wants it to rise every year.") +
        __LS("\n\nIt must come out of <b>cash profit</b> (AFFO). Pay more than we earn and we are borrowing to pay it.") +
        __LS("\n\nNow: $") + fmt(G.company.dividendPerShare || 0, 2) + __LS(" a quarter, a ") + dy.toFixed(1) + __LS("% yield on the share price.")]
    };
    var t = T[k]; if (!t) return;
    showModal(t[0], t[1], []);
  }

  function handleIssueEquity() {
    var sharesEl = el(__LS("input-equity-shares"));
    var shares = sharesEl ? parseFloat(sharesEl.value) : NaN;
    if (isNaN(shares) || shares <= 0) { showToast(__LS("Enter valid shares"), __LS("error")); return; }
    var ip = GameState.company.sharePrice * 0.95;
    showModal(__LS("Issue company shares"),
      __LS("Shares: ") + fmt(shares, 1) + __LS("M  |  Price: ") + fmtPS(ip) + __LS(" (5% disc)\n") +
      __LS("Proceeds: ") + fmtM(shares * ip) + __LS(" to the company  |  Dilution: ") + fmt(shares / GameState.company.sharesOutstanding * 100, 1) + "%",
      [{ label: __LS("Issue Shares"), style: __LS("btn-primary"), onClick: function() {
        var r = Financials.issueEquity(shares);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) { if (sharesEl) sharesEl.value = ""; renderAll(); }
      }}]);
  }

  function handleBuyback() {
    var sharesEl = el(__LS("input-buyback-shares"));
    var shares = sharesEl ? parseFloat(sharesEl.value) : NaN;
    if (isNaN(shares) || shares <= 0) { showToast(__LS("Enter valid shares"), __LS("error")); return; }
    var maxShares = fmt(GameState.company.sharesOutstanding * 0.05, 2);
    var cost = shares * GameState.company.sharePrice;
    var alreadyDone = GameState.company.lastBuybackYear === GameState.meta.year;
    showModal(__LS("Share Buyback"),
      __LS("Shares: ") + fmt(shares, 1) + __LS("M  |  Cost: ") + fmtM(cost) + "\n" +
      __LS("Cash after: ") + fmtM(GameState.balance.cash - cost) + "\n\n" +
      __LS("Limit: max 5% of float per year (") + maxShares + __LS("M shares).\n") +
      (alreadyDone ? __LS("⚠ Already used this year — next available Year ") + (GameState.meta.year + 1) + "." : __LS("Available this year.")),
      [{ label: __LS("Buy Back"), style: __LS("btn-primary"), onClick: function() {
        var r = Financials.buybackShares(shares);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) { if (sharesEl) sharesEl.value = ""; renderAll(); }
      }}]);
  }

  function redeemPref(id) {
    var r = Financials.redeemSeries(id);
    showToast(r.message, r.success ? __LS("success") : __LS("error"));
    if (r.success) renderAll();
  }

  function handleRedeemPreferred() {
    var pref = GameState.preferred;
    if (!pref || !pref.issued || pref.outstanding <= 0) { showToast(__LS("No preferred stock outstanding."), __LS("error")); return; }
    showModal(__LS("Redeem Preferred Stock"),
      __LS("Outstanding: ") + fmtM(pref.outstanding) + " (" + pref.shares + __LS("M shares @ $") + pref.parValue + __LS(" par)\n") +
      __LS("Redemption cost (at par): ") + fmtM(pref.outstanding) + "\n" +
      __LS("Cash after: ") + fmtM(GameState.balance.cash - pref.outstanding) + "\n\n" +
      __LS("This buys back all preferred shares at par and ends the ") + (pref.dividendRate*100) + __LS("% preferred dividend. Proceed?"),
      [{ label: __LS("Redeem at Par"), style: __LS("btn-primary"), onClick: function() {
        var r = Financials.redeemPreferred();
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) renderAll();
      }}]);
  }

  function handleSetDividend() {
    var divEl = el(__LS("input-dividend"));
    var newDiv = divEl ? parseFloat(divEl.value) : NaN;
    if (isNaN(newDiv) || newDiv < 0) { showToast(__LS("Enter valid dividend"), __LS("error")); return; }
    var old   = GameState.company.dividendPerShare;
    var isCut    = newDiv < old - 0.001;
    var startDiv = GameState.board.startYearDividend || 0.10;
    var minDiv   = GameState.meta.year <= 1 ? fmt(old, 2) : fmt(startDiv * 0.50, 2);
    var floorNote = GameState.meta.year <= 1
      ? __LS("\n⚠ Year 1: dividend is locked — no cuts allowed.")
      : __LS("\nFloor this year: $") + minDiv + __LS("/share (50% of year-start $") + fmt(startDiv,2) + ")";
    var warn = isCut
      ? __LS("WARNING: Cutting dividend causes share price drop and board pressure.") + floorNote
      : newDiv > old + 0.001 ? __LS("Raising dividend signals confidence.") : __LS("No change.");
    showModal(__LS("Set Quarterly Dividend"),
      __LS("Current: ") + fmtPS(old) + __LS("  →  New: ") + fmtPS(newDiv) + __LS("\nQuarterly cost: ") + fmtM(newDiv * GameState.company.sharesOutstanding) + "\n\n" + warn,
      [{ label: isCut ? __LS("Cut Dividend") : __LS("Set Dividend"), style: isCut ? __LS("btn-danger") : __LS("btn-primary"), onClick: function() {
        var r = Financials.setDividend(newDiv);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) { if (divEl) divEl.value = ""; renderAll(); }
      }}]);
  }

  function handleDividendQuickRaise(pct) {
    var old = GameState.company.dividendPerShare;
    var newDiv = fmt(old * (1 + pct / 100), 4);
    // Round to a clean cent
    newDiv = Math.round(newDiv * 100) / 100;
    if (newDiv <= old) newDiv = fmt(old + 0.01, 2); // ensure it actually rises
    showModal(__LS("Raise Dividend +") + pct + "%",
      __LS("Current: ") + fmtPS(old) + __LS("  →  New: ") + fmtPS(newDiv) + __LS("\nQuarterly cost: ") + fmtM(newDiv * GameState.company.sharesOutstanding) + __LS("\n\nRaising the dividend pleases the board and signals confidence."),
      [{ label: __LS("Raise to ") + fmtPS(newDiv), style: __LS("btn-primary"), onClick: function() {
        var r = Financials.setDividend(newDiv);
        showToast(r.message, r.success ? __LS("success") : __LS("error"));
        if (r.success) renderAll();
      }}]);
  }


  var _boardMeetingState = {
    mandates:       [],
    currentIndex:   0,
    voteResult:     null,
    earnedCapital:  [],
    mandateResults: [],
    typingTimer:    null,
  };

  function showBoardMeeting() {
    if (typeof Meeting !== "undefined") { Meeting.open(); return; }   // 2.0 round 4
    GameState._boardMeetingOpen = true;   // save.js: a closed tab must not dodge the vote
    // Earn capital ONCE per board meeting (guard against re-entry inflating it)
    var capital;
    if (GameState.board._capitalEarnedYear !== GameState.meta.year) {
      capital = Board.earnPoliticalCapital();
      GameState.board._capitalEarnedYear = GameState.meta.year;
      GameState.board._lastEarnedCapital = capital;
    } else {
      capital = GameState.board._lastEarnedCapital || [];
    }
    var mandates;
    if (GameState.board._mandatesYear === GameState.meta.year && GameState.board._cachedMandates) {
      mandates = GameState.board._cachedMandates;
    } else {
      mandates = Board.generateMandates();
      GameState.board._mandatesYear = GameState.meta.year;
      GameState.board._cachedMandates = mandates;
    }
    var mandateResults = Board.evaluateMandates();

    _boardMeetingState.mandates       = mandates;
    _boardMeetingState.currentIndex   = 0;
    _boardMeetingState.earnedCapital  = capital;
    _boardMeetingState.mandateResults = mandateResults;

    var overlay = el(__LS("board-meeting-overlay"));
    if (overlay) overlay.classList.remove("hidden");

    renderBoardMeetingHeader();
    showCurrentMandate();
  }

  function renderBoardMeetingHeader() {
    var dirs = Board.DIRECTORS;
    var headerEl = el(__LS("bm-directors-row"));
    if (!headerEl) return;

    headerEl.innerHTML = dirs.map(function(d) {
      var ds   = Board.getDirectorState(d.id);
      var att  = ds ? ds.attitude : 5;
      var expr = Board.getExpression(att);
      var stars = "";
      for (var i = 0; i < 10; i++) {
        stars += i < Math.round(att) ? "★" : "☆";
      }
      var isCurrent = _boardMeetingState.mandates[_boardMeetingState.currentIndex] &&
        _boardMeetingState.mandates[_boardMeetingState.currentIndex].directorId === d.id;

      return __LS('<div class="bm-director ') + (isCurrent ? __LS("bm-director-active") : "") + __LS('" id="bm-dir-') + d.id + '">' +
        __LS('<div class="bm-portrait-wrap">') +
        (function() {
          var dims = { williams:{w:987,h:253}, chen:{w:949,h:263}, okafor:{w:938,h:266}, petrova:{w:950,h:262}, hassan:{w:949,h:263} };
          var dim  = dims[d.id] || {w:949,h:263};
          var containerH = 130;
          var scale = containerH / dim.h;
          var scaledW = Math.round(dim.w * scale);
          var xPos = expr === "neutral" ? "0%" : expr === "happy" ? "33.33%" : expr === "angry" ? "66.66%" : "100%";
          // If this director is the current speaker, force the speaking frame (4th)
          if (isCurrent) xPos = "100%";
          return __LS('<div class="bm-portrait" id="bm-sprite-') + d.id + __LS('" style="background-image:url(\'') + d.image + __LS('\');background-size:') + scaledW + __LS('px ') + containerH + __LS('px;background-position:') + xPos + __LS(' 0%;background-repeat:no-repeat;"></div>');
        })() +
        __LS('</div>') +
        __LS('<div class="bm-dir-name">') + d.name.split(" ")[1] + __LS('</div>') +
        __LS('<div class="bm-dir-focus">') + ({williams:__LS("Dividends"),chen:__LS("Growth"),okafor:__LS("Leverage"),petrova:__LS("Share Price"),hassan:__LS("Occupancy")}[d.id] || "") + __LS('</div>') +
        __LS('<div class="bm-dir-stars ') + (att < 3 ? __LS("text-red") : att >= 7 ? __LS("text-green") : __LS("text-yellow")) + '">' + fmt(att, 1) + __LS('/10</div>') +
        __LS('</div>');
    }).join("");
  }

  function showCurrentMandate() {
    var mandates = _boardMeetingState.mandates;
    var idx      = _boardMeetingState.currentIndex;

    if (idx >= mandates.length) {
      showBoardVote();
      return;
    }

    var mandate = mandates[idx];
    var director = Board.DIRECTORS.find(function(d) { return d.id === mandate.directorId; });
    var ds       = Board.getDirectorState(mandate.directorId);
    var attitude = ds ? ds.attitude : 5;

    // Update header — highlight speaking director
    renderBoardMeetingHeader();

    // Set speaking director info
    setText(__LS("bm-speaker-name"), director ? director.name : "");
    setText(__LS("bm-speaker-title"), director ? director.title : "");
    setText(__LS("bm-mandate-counter"), __LS("Mandate ") + (idx + 1) + __LS(" of ") + mandates.length);
    setText(__LS("bm-capital-display"), __LS("Political Capital: ") + GameState.board.politicalCapital + "/" + GameState.board.maxCapital);

    // Clear previous state BEFORE typing the new speech
    var voteBox = document.querySelector(".bm-vote-box");
    if (voteBox) voteBox.remove();

    // Generate and type speech
    var speech = Board.generateSpeech(mandate.directorId, mandate, attitude);
    typeText(__LS("bm-speech-text"), speech);

    // Update buttons
    var btnArea = el(__LS("bm-response-buttons"));
    if (btnArea) {
      btnArea.innerHTML = "";
      var bmButtons = [
      {r:__LS("accept"),    cls:__LS("btn-primary"),   label:__LS("Accept"),       icon:__LS("Accept"),    cost:""},
      {r:__LS("negotiate"), cls:__LS("btn-secondary"),  label:__LS("Negotiate Down"),icon:__LS("Negotiate"), cost:__LS(" (1 capital)")},
      {r:__LS("doubledown"),cls:__LS("btn-secondary"),  label:__LS("Double Down"),  icon:__LS("Double"),    cost:""},
      {r:__LS("reject"),    cls:__LS("btn-danger"),     label:__LS("Reject"),       icon:__LS("Reject"),    cost:__LS(" (2 capital)")},
    ];
    var html = "";
    bmButtons.forEach(function(b) {
      var btn = document.createElement(__LS("button"));
      btn.className = __LS("btn ") + b.cls + __LS(" bm-btn");
      btn.textContent = b.label + b.cost;
      btn.setAttribute("data-response", b.r);
      btn.onclick = function() { UI.boardResponse(b.r); };
      btnArea.appendChild(btn);
    });
    }

    // Update speaking director portrait to speaking expression
    var portraitDiv = el(__LS("bm-sprite-") + mandate.directorId);
    if (portraitDiv) portraitDiv.style.backgroundPosition = "100% 0%";
  }

  function boardResponse(response) {
    var mandates = _boardMeetingState.mandates;
    var idx      = _boardMeetingState.currentIndex;
    if (idx >= mandates.length) return;

    var mandate = mandates[idx];
    var capital = GameState.board.politicalCapital;

    // Check capital cost
    if (response === "negotiate" && capital < 1) {
      showToast(__LS("Insufficient political capital. Need 1."), __LS("error")); return;
    }
    if (response === "reject" && capital < 2) {
      showToast(__LS("Insufficient political capital. Need 2."), __LS("error")); return;
    }

    // Spend capital
    if (response === "negotiate") GameState.board.politicalCapital--;
    if (response === "reject")    GameState.board.politicalCapital -= 2;

    // Handle negotiate roll
    var outcome = response; // for dialogue lookup
    if (response === "negotiate") {
      var director = Board.DIRECTORS.find(function(d) { return d.id === mandate.directorId; });
      var successRate = director ? director.negotiateSuccessRate : 0.5;
      var success = Math.random() < successRate;

      if (success) {
        mandate.response = __LS("negotiate");
        mandate.target   = mandate.target * 0.55;
        outcome = __LS("negotiateOk");
      } else {
        var ds = Board.getDirectorState(mandate.directorId);
        if (ds) ds.attitude = Math.max(0, ds.attitude - 0.5);
        mandate.response = __LS("accept"); // falls back to accept at original target
        outcome = __LS("negotiateFail");
      }
    } else {
      mandate.response = response;
    }

    // Director replies in their own voice, shown in the speech area.
    var reply = directorSays(mandate.directorId, outcome);
    var nameEl = el(__LS("bm-speaker-name"));
    if (nameEl) nameEl.textContent = reply.name;
    typeText(__LS("bm-speech-text"), reply.line);
    // Hide the response buttons while the director replies.
    var btnArea = el(__LS("bm-response-buttons"));
    if (btnArea) btnArea.innerHTML = "";

    // Advance to next mandate after the reply is read.
    _boardMeetingState.currentIndex++;
    setTimeout(function() {
      showCurrentMandate();
      renderBoardMeetingHeader();
      setText(__LS("bm-capital-display"), __LS("Political Capital: ") + GameState.board.politicalCapital + "/" + GameState.board.maxCapital);
    }, 2200);
  }

  // In-character director dialogue for mandate responses. Each director speaks
  // in their own voice instead of a mechanical "reduced by 45%" toast.
  var DIRECTOR_DIALOGUE = {
    williams: {
      name: __LS("Chairman Williams"),
      negotiateOk:   [__LS("Hmph. Fine. But I expect the dividend to keep climbing — don't test my patience again."), __LS("Very well. I'll soften it this once. Shareholders still come first, always.")],
      negotiateFail: [__LS("The dividend is sacred. There is nothing to negotiate."), __LS("No. Shareholders are owed their due, and that is final.")],
      accept:        [__LS("Good. See that it's done."), __LS("As it should be. I'll be watching the payout.")],
      doubledown:    [__LS("Bold. I respect ambition — but fail and it's on your head."), __LS("Now that's the spirit. Don't disappoint me.")],
      reject:        [__LS("Rejecting me? Reckless. I won't forget this."), __LS("You overstep. The board will remember your defiance.")],
    },
    chen: {
      name: __LS("Director Chen"),
      negotiateOk:   [__LS("Reasonable. Growth takes time — I can live with a gentler pace this year."), __LS("Agreed. Let's set a target we can actually hit.")],
      negotiateFail: [__LS("No. This company must grow, and growth is non-negotiable."), __LS("Stagnation is death for a REIT. My target stands.")],
      accept:        [__LS("Excellent. Let's build something."), __LS("Good. I want to see this portfolio expand.")],
      doubledown:    [__LS("Ambitious! I like it. Deliver and you'll have my full backing."), __LS("Now we're talking. Go big.")],
      reject:        [__LS("Disappointing. Without growth, what are we even doing here?"), __LS("A mistake. The market rewards the bold, not the timid.")],
    },
    okafor: {
      name: __LS("Director Okafor"),
      negotiateOk:   [__LS("Prudent. I'll accept a measured approach — keep the balance sheet clean."), __LS("Fair enough. Discipline matters more than the exact figure.")],
      negotiateFail: [__LS("Risk is risk. I won't loosen my guard on this."), __LS("No. Over-leverage has sunk better firms than ours.")],
      accept:        [__LS("Sensible. Keep us solvent and we'll have no quarrel."), __LS("Good. Caution is never wasted.")],
      doubledown:    [__LS("A firm commitment to discipline — I approve wholeheartedly."), __LS("Resolute. That's what I like to see on risk.")],
      reject:        [__LS("Recklessness. You gamble with this company's survival."), __LS("Noted, and not favourably. Risk ignored is risk multiplied.")],
    },
    petrova: {
      name: __LS("Director Petrova"),
      negotiateOk:   [__LS("All right, I understand. Just don't let the share price slide too far this year."), __LS("Fine. I'll ease off — but the market is always watching, and so am I.")],
      negotiateFail: [__LS("My targets are firm. There's no further discussion."), __LS("The share price reflects everything. I won't compromise on it.")],
      accept:        [__LS("Good. The market will reward steady hands."), __LS("Wise. Keep the equity story intact.")],
      doubledown:    [__LS("Confident. If you can lift the stock, I'll be impressed."), __LS("Bold move. The shareholders are watching with me.")],
      reject:        [__LS("Unwise. The market punishes those who ignore it."), __LS("You'll regret dismissing the share price so lightly.")],
    },
    hassan: {
      name: __LS("Director Hassan"),
      negotiateOk:   [__LS("Acceptable. Keep the buildings full and I'll keep quiet."), __LS("Fine. A little flexibility — but occupancy is everything to me.")],
      negotiateFail: [__LS("Empty buildings earn nothing. My standard holds."), __LS("No. If the assets aren't leased, we have no business at all.")],
      accept:        [__LS("Good. Full buildings, happy tenants. That's the job."), __LS("Right answer. Keep those occupancy numbers up.")],
      doubledown:    [__LS("Strong commitment to operations — I respect that."), __LS("Ambitious on occupancy. Prove it to me.")],
      reject:        [__LS("Careless. Occupancy is the lifeblood of this portfolio."), __LS("A poor choice. Neglect the buildings and they'll neglect us.")],
    },
  };

  function directorSays(dirId, outcome) {
    var d = DIRECTOR_DIALOGUE[dirId];
    if (!d) return { name: __LS("The director"), line: __LS("Very well.") };
    var lines = d[outcome] || [__LS("Very well.")];
    return { name: d.name, line: lines[Math.floor(Math.random() * lines.length)] };
  }

  function showBoardVote() {
    var voteResult = Board.conductVote();
    _boardMeetingState.voteResult = voteResult;

    var btnArea = el(__LS("bm-response-buttons"));
    if (btnArea) btnArea.innerHTML = "";
    var speechEl3 = el(__LS("bm-speech-text"));
    if (speechEl3) speechEl3.textContent = "";

    // Show backroom deal option if any hostile and have capital
    var hostileDirs = voteResult.votes.filter(function(v) { return v.hostile; });
    var canDeal = hostileDirs.length > 0 && GameState.board.politicalCapital >= 3;

    var voteHTML = __LS('<div class="bm-vote-header">BOARD VOTE — Year ') + (GameState.meta.year - 1) + __LS('</div>') +
      __LS('<div class="bm-vote-grid">') +
      voteResult.votes.map(function(v) {
        return __LS('<div class="bm-vote-item">') +
          __LS('<div class="bm-vote-name">') + v.name + __LS('</div>') +
          __LS('<div class="bm-vote-att">') + fmt(v.attitude, 1) + __LS('/10</div>') +
          __LS('<div class="bm-vote-result ') + (v.hostile ? __LS("text-red") : __LS("text-green")) + '">' +
          (v.hostile ? __LS("⚑ HOSTILE") : __LS("✓ CONFIDENCE")) +
          (v.veto ? __LS(" (VETO)") : "") + __LS('</div>') +
          __LS('</div>');
      }).join("") +
      __LS('</div>') +
      __LS('<div class="bm-vote-summary">') +
      __LS('Confidence: ') + voteResult.confidenceCount + __LS(' | Hostile: ') + voteResult.hostileCount +
      (voteResult.williamsVeto ? __LS(' | Williams VETO active — need 4 confidence') : __LS(' | Need 3 confidence')) +
      __LS('</div>');

    typeText(__LS("bm-speech-text"), voteResult.fired
      ? __LS("The motion to remove management has passed. ") + voteResult.hostileCount + __LS(" directors have lost confidence.")
      : __LS("Management retains the board's confidence. ") + voteResult.confidenceCount + __LS(" votes in favour."));

    var speechEl = el(__LS("bm-speech-text"));
    if (speechEl) speechEl.insertAdjacentHTML(__LS("afterend"), __LS('<div class="bm-vote-box">') + voteHTML + __LS('</div>'));

    setText(__LS("bm-speaker-name"), __LS("BOARD VOTE"));
    setText(__LS("bm-speaker-title"), voteResult.fired ? __LS("Vote to remove — PASSED") : __LS("Vote of confidence — PASSED"));

    // Backroom deal button
    if (canDeal) {
      if (btnArea) btnArea.innerHTML =
        __LS('<button class="btn btn-danger bm-btn" onclick="UI.backroomDeal()">') +
        __LS('🤝 Backroom Deal — Reset 1 hostile director to 3 (costs 3 capital)</button>') +
        __LS('<button class="btn btn-primary bm-btn" onclick="UI.closeBoardMeeting()">') +
        (voteResult.fired ? __LS("Accept Termination") : __LS("Continue to Year ") + GameState.meta.year) + __LS('</button>');
    } else {
      if (btnArea) btnArea.innerHTML =
        __LS('<button class="btn btn-primary bm-btn" onclick="UI.closeBoardMeeting()">') +
        (voteResult.fired ? __LS("Accept Termination") : __LS("Continue to Year ") + GameState.meta.year) + __LS('</button>');
    }

    renderBoardMeetingHeader();
  }

  function backroomDeal() {
    var voteResult = _boardMeetingState.voteResult;
    if (!voteResult) return;
    if (GameState.board.politicalCapital < 3) { showToast(__LS("Need 3 political capital."), __LS("error")); return; }

    // Find most hostile director (lowest attitude)
    var hostile = voteResult.votes.filter(function(v) { return v.hostile; });
    if (hostile.length === 0) return;

    hostile.sort(function(a, b) { return a.attitude - b.attitude; });
    var target = hostile[0];
    var ds = Board.getDirectorState(target.id);
    if (ds) ds.attitude = 3;
    target.hostile = false;
    target.attitude = 3;

    GameState.board.politicalCapital -= 3;
    showToast(__LS("Backroom deal done. ") + target.name + __LS(" reset to 3/10."), __LS("success"));

    // Re-run vote
    var newResult = Board.conductVote();
    _boardMeetingState.voteResult = newResult;

    var voteBox = document.querySelector(".bm-vote-box");
    if (voteBox) voteBox.remove();

    showBoardVote();
  }

  function closeBoardMeeting() {
    GameState._boardMeetingOpen = false;
    var overlay = el(__LS("board-meeting-overlay"));
    if (overlay) overlay.classList.add("hidden");

    var voteResult = _boardMeetingState.voteResult;
    // 2.0 round 4: TWO STRIKES. A lost vote means probation; losing the next
    // one ends it. Winning while on probation lifts it.
    if (voteResult && voteResult.fired && !GameState.board.probation) {
      GameState.board.probation = { since: GameState.meta.year };
      if (typeof Inbox !== "undefined")
        Inbox.message(__LS("Chairman Williams"), __LS("Chairman"), __LS("You are on probation"),
          __LS("The board voted ") + voteResult.hostileCount + "-" + voteResult.confidenceCount + __LS(" against you. You keep the job for one more year. Lose next year\u2019s vote and you are out. Watch the Board tab: it shows what each of us is judging."),
          "assets/faces/williams.jpg");
      Board.resetYearTracking();
      Staff.refreshTalentMarket();
      return;
    }
    if (voteResult && !voteResult.fired && GameState.board.probation) {
      GameState.board.probation = null;
      if (typeof Inbox !== "undefined")
        Inbox.message(__LS("Chairman Williams"), __LS("Chairman"), __LS("Probation lifted"),
          __LS("The board backed you this year. The probation is lifted. Don\u2019t make us regret it."), "assets/faces/williams.jpg");
    }
    if (voteResult && voteResult.fired) {
      GameState.meta.gameOver = true;
      GameState.meta.gameOverReason = __LS("The board voted ") + voteResult.hostileCount + "-" + voteResult.confidenceCount +
        __LS(" to remove you as CEO of ") + GameState.company.name + __LS(" after Year ") + (GameState.meta.year - 1) + ".";
      setTimeout(function() {
        showGameOver();
        var scoreData = Leaderboard.calculateScore();
        setTimeout(function() { Leaderboard.showSubmitScreen(scoreData); }, 800);
      }, 400);
    } else {
      // Reset year tracking for new year
      Board.resetYearTracking();
      // Refresh the talent market with new candidates for unfilled roles
      Staff.refreshTalentMarket();
    }
  }

  function typeText(elementId, text) {
    var e = el(elementId);
    if (!e) return;
    if (_boardMeetingState.typingTimer) clearInterval(_boardMeetingState.typingTimer);
    e.textContent = "";
    var i = 0;
    _boardMeetingState.typingTimer = setInterval(function() {
      if (i < text.length) {
        e.textContent += text[i];
        i++;
      } else {
        clearInterval(_boardMeetingState.typingTimer);
      }
    }, 18);
  }

  // ----------------------------------------------------------
  // DECISION EVENT MODAL
  // ----------------------------------------------------------
  var _currentDecision = null;

  function showDecisionEvent(evt) {
    _currentDecision = evt;
    // 2.0: the person behind the decision, when there is one
    var who = evt.face ? __LS('<div class="decision-who"><img src="') + evt.face + __LS('" alt="" onerror="this.style.display=\'none\'">') +
      (evt.from ? __LS('<span>From <b>') + evt.from + __LS('</b></span>') : '') + __LS('</div>') : '';
    // the dialog title already shows the headline; no second copy (2.0)
    var html = who +
      __LS('<div class="decision-body">') + evt.body.replace(/\n/g,"<br>") + __LS('</div>') +
      __LS('<div class="decision-choices">');

    evt.choices.forEach(function(c, i) {
      var costBadge = c.costType === "capital"
        ? __LS('<span class="cost-badge cost-capital">💡 ') + (c.cost||1) + __LS(' Capital</span>')
        : c.costType === "cash"
        ? __LS('<span class="cost-badge cost-cash">💰 Cash</span>')
        : c.costType === "income"
        ? __LS('<span class="cost-badge cost-income">📉 Income</span>')
        : '';

      // Determine availability: capital cost and any custom check() must pass.
      var available = true, reason = "";
      if (c.costType === "capital" && (GameState.board.politicalCapital||0) < (c.cost||1)) {
        available = false; reason = __LS("Need ") + (c.cost||1) + __LS(" political capital (you have ") + (GameState.board.politicalCapital||0) + ")";
      }
      if (available && typeof c.check === "function" && !c.check()) {
        available = false; reason = c.checkMsg || __LS("Not available right now");
      }

      if (available) {
        html += __LS('<div class="decision-choice" onclick="UI.makeDecision(') + i + ')">' +
          __LS('<div class="choice-label">') + c.label + costBadge + __LS('</div>') +
          __LS('<div class="choice-detail">') + String(c.detail || '').replace(/\n/g,"<br>") + __LS('</div>') +
          __LS('</div>');
      } else {
        html += __LS('<div class="decision-choice decision-choice-disabled" title="') + reason + '">' +
          __LS('<div class="choice-label">') + c.label + costBadge + __LS('</div>') +
          __LS('<div class="choice-detail">') + String(c.detail || '').replace(/\n/g,"<br>") + __LS('</div>') +
          __LS('<div class="choice-unavailable">🔒 ') + reason + __LS('</div>') +
          __LS('</div>');
      }
    });

    /* 2.0 round 7: can't afford it yet? Put it on hold and find the money. */
    var blocked = evt.choices.some(function(c) {
      return (c.costType === "capital" && (GameState.board.politicalCapital||0) < (c.cost||1)) || (typeof c.check === "function" && !c.check());
    });
    if (blocked && evt.isWorld && !evt._heldItem && evt === GameState._pendingDecision && evt.holdQ !== 0) {
      var hq = evt.holdQ || 2, lc = evt.choices[lapseIndex(evt)];
      // round 39: a small link under the choices, not a fifth option
      html += __LS('<div class="decision-hold decision-hold-sm" onclick="UI.holdDecision()" title="It waits in your inbox and does not block Advance. If you don\u2019t decide: ') + (lc ? String(lc.label).replace(/"/g, '&quot;') : __LS('it lapses')) + '.">' +
        __LS('\u23F8 Not now: put it on hold for ') + hq + __LS(' quarter') + (hq > 1 ? 's' : '') + __LS(' and find the money</div>');
    }

    html += __LS('</div>') +
      __LS('<div class="decision-capital">💡 Political Capital: ') +
      (GameState.board.politicalCapital||0) + '/' + (GameState.board.maxCapital||5) + __LS('</div>');

    showModal(evt.headline, "", []);
    var body = el(__LS("modal-body"));
    if (body) body.innerHTML = html;
    var actions = el(__LS("modal-actions"));
    if (actions) actions.innerHTML = "";
  }

  /* The choice a held decision falls back to: the card's own, or the last
     option that needs no money. */
  function lapseIndex(evt) {
    if (evt.lapse != null) return evt.lapse;
    for (var i = evt.choices.length - 1; i >= 0; i--) if (!evt.choices[i].check && evt.choices[i].costType !== "capital") return i;
    return evt.choices.length - 1;
  }
  function holdDecision() {
    var evt = _currentDecision; if (!evt) return;
    var lc = evt.choices[lapseIndex(evt)];
    Inbox.hold(evt, evt.holdQ || 2, lc ? lc.label : "");
    GameState._pendingDecision = null;
    if (typeof Story !== "undefined" && Story.dueCard() === evt.id) Story.S().due = null;
    _currentDecision = null;
    closeModal();
    showToast(__LS("On hold. Find the money, then decide from your inbox."), __LS("info"));
    renderAll();
  }
  function openHeldDecision(id) {
    var evt = Inbox.heldEvt(id);
    if (!evt) { Inbox.resolveHeld(id, __LS("Lapsed"), __LS("The offer is no longer available.")); return; }
    evt._heldItem = id;
    showDecisionEvent(evt);
  }
  /* Held decisions past their deadline fall back to their default choice. */
  function lapseHeld() {
    if (typeof Inbox === "undefined" || !Inbox.heldDue) return;
    Inbox.heldDue().forEach(function(it) {
      var evt = Inbox.heldEvt(it.id);
      if (!evt) { Inbox.resolveHeld(it.id, __LS("Lapsed"), __LS("The offer is no longer available.")); return; }
      var idx = lapseIndex(evt), r = World.applyChoice(evt, idx);
      Inbox.resolveHeld(it.id, __LS("Lapsed: ") + evt.choices[idx].label, r.message);
    });
  }

  function makeDecision(choiceIndex) {
    if (!_currentDecision) return;
    if (_currentDecision._heldItem) {                        // answered from hold (round 7)
      var hev = _currentDecision, hres = World.applyChoice(hev, choiceIndex);
      if (!hres.success) { showToast(hres.message, __LS("error")); return; }
      Inbox.resolveHeld(hev._heldItem, hev.choices[choiceIndex].label, hres.message);
      _currentDecision = null; closeModal(); showToast(hres.message, __LS("success")); renderAll();
      return;
    }
    var result = (_currentDecision && _currentDecision.isWorld)
      ? World.applyChoice(_currentDecision, choiceIndex)
      : Decisions.applyChoice(_currentDecision, choiceIndex);
    if (!result.success) {
      // Invalid choice (e.g. not enough capital) — keep the modal open,
      // the player must choose a valid option. No free escape.
      showToast(result.message, __LS("error"));
      return;
    }
    var picked = _currentDecision.choices && _currentDecision.choices[choiceIndex];
    if (GameState._pendingDecision === _currentDecision) {
      // Inbox decision: answered during the turn. The quarter does NOT run;
      // the player may still act before pressing Advance.
      GameState._pendingDecision = null;
      _currentDecision = null;
      closeModal();
      if (typeof Inbox !== "undefined") Inbox.resolve(picked ? picked.label : "", result.message);
      showToast(result.message, __LS("success"));
      renderAll();
      return;
    }
    _currentDecision = null;
    closeModal();
    showToast(result.message, __LS("success"));
    // Now run the quarter
    setTimeout(runQuarterAndReport, 400);
  }

  // ----------------------------------------------------------
  // MACRO EVENT POPUP — shows before earnings report for major events
  // ----------------------------------------------------------
  // Same odds and deck as before (World one-per-year, v1 lifelines); only the
  // moment changes: right after the books close, for the turn now starting.
  function drawDecisionForNextTurn() {
    if (!GameState.meta.gameOver) lapseHeld();
    if (GameState.meta.gameOver || GameState._pendingDecision) return;
    var evt = (typeof World !== "undefined" && World.systemDecision) ? World.systemDecision() : null;   // the bank first
    if (!evt) evt = (typeof World !== "undefined" && World.checkDecision) ? World.checkDecision() : null;
    if (!evt && typeof Decisions !== "undefined") evt = Decisions.checkForEvent();
    if (!evt) return;
    GameState._pendingDecision = evt;
    if (typeof Inbox !== "undefined") Inbox.addDecision(evt);
  }
  function openPendingDecision() {
    if (GameState._pendingDecision) showDecisionEvent(GameState._pendingDecision);
  }

  function showMacroEventPopup(firedEvents, callback) {
    // Macro events (Fed rate moves, etc.) now flow into the unified quarter
    // feed like everything else — no separate popup. One place for all news.
    callback();
  }

  // ----------------------------------------------------------
  // ADVANCE QUARTER
  // ----------------------------------------------------------
  function advanceQuarter() {
    if (GameState.meta.gameOver) { showGameOver(); return; }
    if (GameState._pendingOffer) {
      var offer = GameState._pendingOffer;
      var portraitHTML = offer.alPortrait
        ? __LS('<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;"><img src="assets/staff/') + offer.alPortrait + __LS('" style="width:52px;height:52px;border-radius:6px;" alt="') + (offer.alName||"") + __LS('"><div style="font-size:12px;color:var(--text-muted);font-style:italic;">') + (offer.alName||__LS("Acquisitions")) + __LS(' sourced this buyer.</div></div>')
        : '';
      showModal(__LS("Offer Expiring: ") + offer.propertyName,
        portraitHTML + __LS("Offer: ") + fmtM(offer.offerPrice) + " (" + offer.premium + __LS("% premium)\nExpires this quarter — accept or decline?"),
        [
          { label: __LS("Accept ") + fmtM(offer.offerPrice), style: __LS("btn-primary"), onClick: function() {
            var r = Properties.sellProperty(offer.propertyId);
            if (r.success) {
              GameState.balance.cash = Math.round((GameState.balance.cash - r.salePrice + offer.offerPrice) * 100) / 100;
              showToast(__LS("Accepted: ") + fmtM(offer.offerPrice), __LS("success"));
            }
            GameState._pendingOffer = null;
            doAdvance();
          }},
          { label: __LS("Decline"), style: __LS("btn-secondary"), onClick: function() { GameState._pendingOffer = null; doAdvance(); }}
        ]);
      return;
    }
    doAdvance();
  }

  function doAdvance() {
    // Check for decision event BEFORE quarter runs
    /* 2.0: World.checkDecision() is the only source — one per year, drawn from
       a shuffled deck so nothing repeats within a run (see world.js). v1's
       Decisions.checkForEvent() fired ~23 times a run with two events making up
       half of them; it is retained only for its lifeline offers. */
    /* 2.0 (inbox): decisions are drawn when a quarter ENDS and wait in the
       inbox for the whole turn. Advance is blocked until one is answered;
       pressing it opens the decision. */
    if (GameState._pendingDecision) { showDecisionEvent(GameState._pendingDecision); return; }
    if (bondGate()) return;          // round 34: a bond we cannot repay stops the clock
    runQuarterAndReport();
  }

  /* -- round 34: THE BOND DUE STOP ------------------------------------------------
     A bond falls due at the end of this quarter and cash plus the credit line will
     not cover it: Advance opens this panel instead of walking into a default.
     Refinance (a new 5-year bond; refinancing a bond about to fall due is allowed
     above the covenant), sell new shares, ask the bondholders for one more year
     (once per bond, and it costs), or declare default. Selling a building is up to
     the player beforehand: Close, sell, come back. */
  // round 35: runQuarter moves the calendar on BEFORE it checks maturities, so a bond dated next quarter is repaid in this run (round 34 checked <= 0: the stop never fired)
  function bondsDue() { return (GameState.debtTranches || []).filter(function(t) { return GameState.quartersUntilMaturity(t.maturityYear, t.maturityQuarter) <= 1; }); }
  function spendableNow() { return (typeof Revolver !== "undefined" && GameState.revolver) ? Revolver.spendable() : GameState.balance.cash; }
  function bondShort() { var due = bondsDue().reduce(function(a, t) { return a + t.amount; }, 0); return { due: fmt(due, 1), have: fmt(spendableNow(), 1), short: due > 0 ? Math.round(Math.max(0, due - spendableNow()) * 10) / 10 : 0 }; }   // no bond due: no stop, whatever the cash
  function bondGate() { var s = bondShort(); if (s.short <= 0) return false; showBondPanel(''); return true; }
  function extendBonds() {
    var G = GameState, list = bondsDue().filter(function(t) { return !t.extended; }), fee = 0;
    list.forEach(function(t) {
      t.extended = true; t.maturityYear += 1; t.rate = Math.round((t.rate + 2) * 100) / 100; fee += t.amount * 0.02;
      t.label = t.rate + __LS("% bonds, extended to Y") + t.maturityYear + "Q" + t.maturityQuarter;
      t.quartersUntilMaturity = G.quartersUntilMaturity(t.maturityYear, t.maturityQuarter);
    });
    fee = Math.round(fee * 100) / 100;
    G._pendingUnusual = Math.round(((G._pendingUnusual || 0) - fee) * 100) / 100;
    G.company.sharePrice = Math.round(G.company.sharePrice * 0.95 * 100) / 100;
    G._ratingHit = { until: (G.meta.year - 1) * 4 + G.meta.quarter + 4 };
    if (typeof Directors !== "undefined") { Directors.remember(__LS('okafor'), -2, __LS('we begged the bondholders for more time')); Directors.remember(__LS('petrova'), -1, __LS('the bond extension')); }
    if (typeof Inbox !== "undefined") Inbox.message(__LS('Jenkins'), __LS('Chief of Staff'), __LS('One more year from the bondholders'), __LS('Boss, they agreed. One more year, at 2% more interest, and a ') + fmtM(fee) + __LS(' fee. The rating agencies call it a "distressed exchange", and they will mark us down for a year. Next time the money has to be there.'), 'assets/faces/jenkins.jpg');
    return __LS('Extended by a year at +2% interest. Fee ') + fmtM(fee) + __LS(', share price −5%, rating marked down for a year, Okafor −2.');
  }
  function showBondPanel(msg) {
    var G = GameState, s = bondShort(), due = bondsDue();
    var canExt = due.some(function(t) { return !t.extended; }), extList = due.filter(function(t) { return !t.extended; }).reduce(function(a, t) { return a + t.amount; }, 0);
    var px = G.company.sharePrice || 1, nShares = Math.ceil(s.short / (px * 0.95) * 10) / 10;
    var eqUsed = (G.company.equityIssuanceYear || 0) === G.meta.year, eqMax = Math.round(G.company.sharesOutstanding * 0.2 * 10) / 10;
    var rate = Financials.getCurrentBorrowingRateForTerm ? Financials.getCurrentBorrowingRateForTerm(5) : null;
    var rows = due.map(function(t) { return __LS('<tr><td>') + t.label + __LS('</td><td>') + fmtM(t.amount) + __LS('</td></tr>'); }).join('') +
      __LS('<tr><td>Cash plus credit line</td><td>') + fmtM(s.have) + __LS('</td></tr><tr><td><b>') + (s.short > 0 ? __LS('Short') : __LS('Covered')) + __LS('</b></td><td><b>') + (s.short > 0 ? fmtM(s.short) : '✓') + __LS('</b></td></tr>');
    var body = (msg ? __LS('<div class="dv-nums" style="margin-bottom:8px"><b>') + msg + __LS('</b></div>') : '') +
      (s.short > 0 ? __LS('A bond falls due at the end of this quarter, and we cannot repay it yet. Raise the money, or the company defaults.') : due.length ? __LS('The money is there. The bond will be repaid at the end of the quarter.') : __LS('Nothing falls due this quarter any more.')) +
      __LS('<table class="dv-nums">') + rows + __LS('</table>') +
      (s.short > 0 ? __LS('<div class="dv-nums">Or close this, sell a building (Map or Properties), and press Advance again.</div>') : '');
    var acts = [];
    if (s.short <= 0) acts.push({ label: due.length ? __LS('Repay and continue') : __LS('Continue'), style: __LS('btn-primary'), onClick: function() { setTimeout(runQuarterAndReport, 0); } });
    else {
      /* round 46: offer only what the bond market will actually lend (Boss Alex: the button
         asked for more than the covenant allowed, failed, and stayed clickable) */
      var room = Financials.debtRoom ? Financials.debtRoom() : { secured: s.short, unsecured: 0 };
      var full = (G.debtTranches || []).length >= 12, need = Math.ceil(s.short);
      var sec = full ? 0 : Math.min(need, Math.floor(room.secured));
      var cfoOn = typeof Staff !== "undefined" && Staff.hasRole && Staff.hasRole(__LS("cfo"));
      var uns = full || !cfoOn || room.secured >= 1 ? 0 : Math.min(need, Math.floor(room.unsecured));
      var uRate = rate ? rate + (room.premium || 2) : null;
      acts.push({ label: __LS('Refinance: a new 5-year bond for ') + fmtM(sec >= 1 ? sec : need) + (rate ? __LS(' at ') + rate.toFixed(2) + '%' : '') + (sec >= 1 && sec < need ? __LS(' (all the covenant allows; still short ') + fmtM(need - sec) + ')' : ''), style: __LS('btn-primary'),
        disabled: sec < 1, why: full ? __LS('already 12 bonds, the most allowed') : __LS('the covenant allows no more secured debt'),
        onClick: function() { var r = Financials.issueDebt(sec, 5, false); renderAll(); setTimeout(function() { showBondPanel(r.message); }, 0); } });
      if (sec < need && room.secured < 1) acts.push({ label: __LS('Unsecured notes for ') + fmtM(uns >= 1 ? uns : need) + (uRate ? __LS(' at ') + uRate.toFixed(2) + '%' : ''),
        disabled: uns < 1, why: full ? __LS('already 12 bonds') : !cfoOn ? __LS('needs a CFO') : __LS('the unsecured limit is used up too'),
        onClick: function() { var r = Financials.issueDebt(uns, 5, true); renderAll(); setTimeout(function() { showBondPanel(r.message); }, 0); } });
      if (!eqUsed && nShares <= eqMax) acts.push({ label: __LS('Sell ') + nShares + __LS('M new shares (about ') + fmtM(nShares * px * 0.95) + ')', onClick: function() {
        var r = Financials.issueEquity(nShares); renderAll(); setTimeout(function() { showBondPanel(r.message); }, 0); } });
      if (canExt) acts.push({ label: __LS('Ask the bondholders for one more year (') + fmtM(extList * 0.02) + __LS(' fee, +2% interest)'), onClick: function() {
        var m = extendBonds(); renderAll(); setTimeout(function() { showBondPanel(m); }, 0); } });
      acts.push({ label: __LS('Declare default'), style: __LS('btn-danger'), onClick: function() { setTimeout(runQuarterAndReport, 0); } });
      if (eqUsed || nShares > eqMax) body += __LS('<div class="dv-nums">New shares: ') + (eqUsed ? __LS('already sold this year.') : __LS('more than 20% of our shares would be needed; the market will not take it.')) + __LS('</div>');
      if (!canExt) body += __LS('<div class="dv-nums">The bondholders already gave us one extension on this bond. They will not give another.</div>');
    }
    showModal(s.short > 0 ? __LS('A bond falls due: ') + fmtM(s.due) : due.length ? __LS('Bond covered: ') + fmtM(s.due) : __LS('The bond is extended'), body, acts);
  }

  function runQuarterAndReport() {
    GameState._pendingAdvance = false;
    var qr = Financials.runQuarter();
    // Turn off tutorial BEFORE generating report
    if (GameState.meta.year === 2 && GameState.meta.quarter === 1) {
      GameState.meta.tutorialYear = false;
    }
    var br = Board.evaluateQuarter();
    var rp = Board.generateEarningsReport(qr, br);
    var justEndedYear = GameState.meta.quarter === 1 && GameState.meta.totalQuarters > 1;

    // NEW: Show macro event popup if any fired, then continue
    function continueAfterEvents() {
      // Year-15 victory (or any win) overrides the normal year-end flow.
      if (GameState.meta.gameOver && GameState.meta.gameWon) {
        renderAll(rp);
        var sdWin = Leaderboard.calculateScore();
        setTimeout(function() {
          showGameOver();
          setTimeout(function() { Leaderboard.showSubmitScreen(sdWin); }, 1200);
        }, 800);
        return;
      }
      if (justEndedYear) {
        var snap = Board.generateAnnualReport();
        renderAll(rp);
        // 2.0 round 4: one meeting a year (meeting.js) replaces the annual
        // report and the old boardroom. Year 1 is practice, no vote.
        GameState._pendingBoardMeeting = true;
        if (GameState.meta.gameOver) { GameState._pendingBoardMeeting = false; setTimeout(showGameOver, 600); }   // no meeting after a default
        else if (typeof Meeting !== "undefined") setTimeout(function() { Meeting.open(); }, 600);
        else if (GameState.meta.year === 2) setTimeout(function() { showAnnualReport(snap); }, 600);
        else setTimeout(function() { showAnnualReport(snap); }, 600);
      } else {
        renderAll(rp);
      }
      // 2.0: the report sits in the rail beside the map. Scrolling the window
      // to it (v1) pushed the map under the top bar; reset the rail instead.
      var rail = document.querySelector(".home-rail");
      if (rail) rail.scrollTop = 0;
      if (GameState.meta.gameOver && !justEndedYear) {
        var sd = Leaderboard.calculateScore();
        setTimeout(function() {
          showGameOver();
          setTimeout(function() { Leaderboard.showSubmitScreen(sd); }, 800);
        }, 1200);
      }
      if (qr.marketResult && qr.marketResult.cycleResult && qr.marketResult.cycleResult.cycleChanged) {
        var cy = qr.marketResult.cycleResult;
        setTimeout(function() { showToast(__LS("Market shift: ") + cy.label, __LS("warning")); }, 800);
      }

      // Acquisitions Lead mega-property find announcement
      if (GameState._pendingMegaFind) {
        var mf = GameState._pendingMegaFind;
        GameState._pendingMegaFind = null;
        var mfPortrait = mf.alPortrait
          ? __LS('<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;"><img src="assets/staff/') + mf.alPortrait + __LS('" style="width:52px;height:52px;border-radius:6px;" alt="') + (mf.alName||"") + __LS('"><div style="font-size:12px;color:var(--text-muted);font-style:italic;">') + (mf.alName||__LS("Acquisitions")) + __LS('</div></div>')
          : '';
        setTimeout(function() {
          showModal(__LS("★ Off-Market Opportunity"),
            mfPortrait +
            __LS('"Boss, I\'ve sourced something off-market — ') + mf.propName + ', a ' + mf.sector +
            __LS(' asset with a ') + mf.tenant + __LS(' on a long lease. These don\'t come up often. ') +
            __LS('It\'s in the Property Market now, asking ') + fmtM(mf.price) + __LS('. Worth a look before someone else takes it."'),
            [{ label: __LS("View the Market"), style: __LS("btn-primary"), onClick: function() {
              closeModal();
              // 2.0: the market lives in the Properties screen
              if (typeof showView === "function") showView(__LS("properties"));
            }},
             { label: __LS("Later"), style: __LS("btn-secondary"), onClick: closeModal }]
          );
        }, 1000);
      }

      drawDecisionForNextTurn();

      // Jenkins Year-1 tutorial (queued after other popups)
      setTimeout(function() {
        if (el(__LS("modal-overlay")) && !el(__LS("modal-overlay")).classList.contains("hidden")) return; // don't stack
        if (maybeShowTutorial()) return;
        // Q4 dividend-target reminder (every year), then board warning
        if (maybeShowDividendReminder()) return;
        // Q4 board warning (max once/year): if a director is angry before the vote
        maybeShowBoardWarning();
      }, 1200);
    }

    showMacroEventPopup(qr.firedEvents, continueAfterEvents);
  }

  // Jenkins warns before the annual meeting if a director is turning hostile.
  // Max once per year, only in Q4 (the meeting is imminent).
  function maybeShowBoardWarning() {
    if (GameState.meta.quarter !== 4) return;
    if (GameState.meta.year < 2) return; // no vote after Year 1
    if (GameState._boardWarnYear === GameState.meta.year) return;

    var directors = GameState.board.directors; // array of {id, attitude}
    if (!directors || !directors.length) return;

    // Find the angriest director below the danger threshold
    var worst = null;
    directors.forEach(function(d) {
      if (d.attitude < 3.8 && (!worst || d.attitude < worst.attitude)) worst = d;
    });
    if (!worst) return;

    GameState._boardWarnYear = GameState.meta.year;

    // Look up display info from the static directory
    var info = (Board.DIRECTORS || []).find(function(x) { return x.id === worst.id; }) || {};
    var dirName = info.name || __LS("A director");

    var body;
    if (worst.id === "williams") {
      var startDiv = GameState.board.startYearDividend || GameState.company.dividendPerShare;
      var dmw = (GameState.board.activeMandates || []).find(function(m) { return m.directorId === "williams" && m.metric === "dividendGrowthPct"; });
      var reqGrowth = dmw ? dmw.target / 100 : (typeof Directors !== "undefined" ? Directors.williamsTarget() : 0.05);
      var target = fmt(startDiv * (1 + reqGrowth), 2);
      body = __LS("Boss, remember our promise to <strong>Chairman Williams</strong> — we pledged to lift the dividend about <strong>") + Math.round(reqGrowth*100) + __LS("%</strong> this year, to <strong>$") + target + __LS("/share</strong>. ") +
             __LS("We're not there yet and he's losing patience. Raise it to that level before the vote and he'll come around — otherwise he may turn on us.");
    } else {
      body = __LS("Boss, <strong>") + dirName + __LS("</strong> is unhappy heading into the annual vote (watching ") + (info.watches || __LS("performance")) + "). " +
             __LS("We've this quarter to improve things — address their concern, or spend political capital to smooth it over before the meeting.");
    }
    showJenkinsPopup(__LS("Jenkins — Board Warning"), body);
  }

  // Q4 reminder of Williams' dividend target — fires every year in Q4 (Y2+)
  // even if he's not yet hostile, so the player always knows the number to hit.
  function maybeShowDividendReminder() {
    if (GameState.meta.quarter !== 4 || GameState.meta.year < 2) return false;
    if (GameState._divReminderYear === GameState.meta.year) return false;
    var w = Board.getDirectorState ? Board.getDirectorState(__LS("williams")) : null;
    if (!w) return false;
    GameState._divReminderYear = GameState.meta.year;
    var startDiv = GameState.board.startYearDividend || GameState.company.dividendPerShare;
    // round 17: the target he actually set at the meeting (a 2.0 demand), not v1's 10%
    var dm = (GameState.board.activeMandates || []).find(function(m) { return m.directorId === "williams" && m.metric === "dividendGrowthPct"; });
    if (!dm) return false;
    var reqGrowth = dm.target / 100;
    var target = fmt(startDiv * (1 + reqGrowth), 2);
    var actual = GameState.company.dividendPerShare;
    if (actual >= target - 0.001) return false; // already met — no nag
    showJenkinsPopup(__LS("Jenkins — Dividend Promise"),
      __LS("Boss, you remember we promised Chairman Williams a <strong>") + Math.round(reqGrowth*100) + __LS("%</strong> dividend hike this year — that means <strong>$") + target + __LS("/share</strong>. ") +
      __LS("We're at $") + fmt(actual, 2) + __LS(" right now. We should really deliver this before year-end, or he'll take it personally at the vote."));
    return true;
  }

  // ----------------------------------------------------------
  // GAME OVER
  // ----------------------------------------------------------
  function showGameOver() {
    var o = el(__LS("gameover-overlay"));
    if (!o) return;
    // round 14: the visual novel ending plays first (ending.js), then the scores
    if (typeof Ending !== "undefined" && !GameState._endingShown) {
      GameState._endingShown = true;
      try { Ending.show(function () { showGameOver(); }); return; } catch (e) { if (window.console) console.warn(__LS('ending'), e); }
    }
    var won = GameState.meta.gameWon;
    var titleEl = el(__LS("gameover-title"));
    var videoSlot = el(__LS("gameover-video-slot"));

    if (won) {
      // 2.0: no single victory title. The run simply ends after 60 quarters and
      // the dual-score epilogue (B.1/B.10) reports both numbers. Placeholder
      // until that screen exists.
      if (titleEl) { setText(__LS("gameover-title"), __LS("FIFTEEN YEARS")); titleEl.style.color = __LS("#fbbf24"); }
      // v1 played assets/victory.mp4 here as part of the "divine status"
      // celebration. That ending is cut in 2.0 (A.12) and the file was never
      // copied across, so it would render as a broken player. The dual-score
      // epilogue (B.10) will own this screen.
      if (videoSlot) videoSlot.innerHTML = "";
    } else {
      // round 28: the title of the ending you actually reached (not always "fired")
      var _k = (typeof Ending !== "undefined") ? Ending.kind() : __LS("fired"), _t = (typeof Ending !== "undefined" && Ending.ALL) ? (Ending.ALL.find(function (a) { return a[0] === _k; }) || [0, __LS("You're fired")])[1] : __LS("You're fired");
      if (titleEl) { setText(__LS("gameover-title"), _k === "fired" ? __LS("YOU'RE FIRED") : String(_t).toUpperCase()); titleEl.style.color = /fired|receivers|prey/.test(_k) ? "" : __LS("#fbbf24"); }
      // No video on a firing — remove it from the DOM entirely.
      if (videoSlot) videoSlot.innerHTML = "";
    }

    // round 12: the two scores, side by side (the full epilogue comes with the ending work)
    var _w = (typeof Pay !== "undefined") ? Pay.wealth() : null;
    var _p0 = GameState._p0 || 10, _divs = (GameState.history || []).reduce(function(a, h) { return a + (h.dividendPerShare || 0); }, 0);
    var _tsr = (GameState.company.sharePrice + _divs) / _p0 - 1;
    // round 41: the score leads: your wealth, your rank (filled in when the score posts), the shareholders beside it
    var gw = el(__LS("gameover-wealth"));
    if (gw && _w) {
      var _e = (typeof Scores !== "undefined" && Scores.entry) ? Scores.entry() : null, _pa = function(v) { return (v >= 0 ? "+" : "\u2212") + Math.abs(v * 100).toFixed(1) + "%"; };
      gw.innerHTML = __LS('<div class="gw-k">YOUR WEALTH</div><div class="gw-v">$') + _w.total.toFixed(1) + __LS('M</div><div class="gw-rank" id="gw-rank"></div>') +
        __LS('<div class="gw-sh">Your shareholders: ') + (_tsr >= 0 ? "+" : "\u2212") + Math.abs(Math.round(_tsr * 100)) + __LS('% in total') + (_e ? ' (' + _pa(_e.tsrA) + __LS(' a year') + (_e.rivalsA != null ? __LS('; the rivals ') + _pa(_e.rivalsA) : '') + ')' : '') + __LS('</div>');
    }
    // round 41: wealth and shareholders are in the headline now; the letter keeps the reason, and what you left behind
    setText(__LS("gameover-reason"), GameState.meta.gameOverReason + (_w && _w.forfeited ? __LS("\n\nUnvested shares left behind: $") + _w.forfeited.toFixed(1) + "M." : ""));
    setText(__LS("gameover-quarters"), __LS("Survived ") + GameState.meta.totalQuarters + __LS(" quarters (") + GameState.meta.year + __LS(" years)"));
    setText(__LS("gameover-ffo"),      fmtPS(GameState.ratios.ffoPerShare));
    setText(__LS("gameover-occ"),      fmtPct(GameState.ratios.occupancyPortfolio));
    setText(__LS("gameover-d2a"),      fmtPct(GameState.ratios.debtToAssets));
    setText(__LS("gameover-props"),    GameState.portfolio.length + __LS(" properties"));
    var btn = el(__LS("btn-new-game"));
    if (btn) btn.textContent = won ? __LS("Play Again") : __LS("Try Again");
    if (typeof Scores !== "undefined") Scores.renderGameOver();   // round 28
    var nc = el(__LS("nerd-career")); if (nc && typeof Nerd !== "undefined") nc.innerHTML = Nerd.careerHTML();   // round 43
    // round 32: what went wrong, when the run ended early
    var pmBox = el(__LS("postmortem"));
    if (pmBox) { var _kk = (typeof Ending !== "undefined") ? Ending.kind() : ""; var pm = (/fired|receivers|prey/.test(_kk) && Ending.postmortem) ? Ending.postmortem() : [];
      pmBox.innerHTML = pm.length ? __LS('<div class="pm"><div class="pm-h">What went wrong</div>') + pm.map(function (t) { return __LS('<div class="pm-r">\u2022 ') + t + __LS('</div>'); }).join('') + __LS('<div class="pm-f">Next time: watch the Board tab\u2019s scorecard during the year. Every line there is what a director will judge you on.</div></div>') : ''; }
    o.classList.remove("hidden");
  }

  // ----------------------------------------------------------
  // NEW GAME
  // ----------------------------------------------------------
  function newGame() {
    var ni = el(__LS("input-player-name"));
    var ri = el(__LS("input-reit-name"));
    var tut = el(__LS("input-tutorial"));
    var playerName = (ni && ni.value.trim()) ? ni.value.trim() : __LS("CEO");
    var reitName   = (ri && ri.value.trim()) ? ri.value.trim() : __LS("My");

    if (window.PROPS && PROPS.reset) PROPS.reset();   // round 42
    GameState.player.name     = playerName;
    GameState.player.reitName = reitName;
    GameState.company.name    = reitName + __LS(" REIT");

    // Tutorial mode — Jenkins Year-1 guidance (default on)
    GameState._tutorialEnabled = tut ? tut.checked : true;
    GameState._tutorialShown   = {};
    // 2.0 state that newGame() must clear by hand (GameState is edited in place)
    GameState.inbox            = null;   // inbox.js
    GameState._pendingDecision = null;   // decision waiting in the inbox
    GameState._p0              = null;   // TSR start price (shell.js HUD)
    GameState._endingShown     = false;  // ending.js
    GameState._belt            = null;   // round 34: belt-tightening (levi.js)
    GameState._ratingHit       = null;   // round 34: a bond extension marks the rating down for a year
    GameState._funny           = null;   // round 35: the once-a-game small events (world.js)
    GameState._crisis = null; GameState._pledge = null; GameState._restore = null;   // round 38
    GameState._lessons = null; GameState._myDefaults = 0; GameState._nerd = null;   // round 43
    GameState._eCut = null; GameState._eCutUsed = null; GameState._noBonusYear = null; GameState._covWaiver = null;   // round 37 / 36
    GameState._shock           = null;   // round 35: board grace after a shock you did not cause (directors.js)
    GameState.deals = null; GameState.agents = null; GameState.pr = null;   // round 22: deals.js, agents.js, pr.js
    GameState._spendQ = { leasing: 0, projects: 0 };
    GameState._scorePosted = false;
    GameState._staffCostV  = 2;                                              // round 29: staff salaries already at the new level                                          // round 28: scores.js                        // round 28: this quarter's lease ups and building spend
    if (window.Telemetry) Telemetry.started();   // round 23: anonymous counts (telemetry.js)
    GameState.meta._negEqQ     = 0;      // insolvency counter (financials.js)

    GameState.meta.quarter        = 1;
    GameState.meta.year           = 1;
    GameState.meta.totalQuarters  = 0;
    GameState.meta.gameOver       = false;
    GameState.meta.gameOverReason = "";
    GameState.meta.gameWon = false;
    GameState.meta.resigned = false;     // round 15: resignation (meeting.js)
    GameState.meta.started        = true;
    GameState.meta.tutorialYear   = true;

    GameState.company.sharePrice          = 10.00;
    GameState.company.sharesOutstanding   = 10;
    GameState.company.compShares          = 0;     // round 24: shares paid as pay (pay.js, directors.js)
    GameState.company.marketCap           = 100;
    GameState.company.dividendPerShare    = 0.10;   // mirror of state.js
    GameState.company.dividendHistory     = [];
    GameState.company.dividendCutQuarters = 0;
    GameState.company.equityIssuanceCount    = 0;
    GameState.company.equityIssuanceYear     = 0;
    GameState.company.equitySuppressQuarters = 0;
    GameState.company.debtIssuanceQuarter    = 0;
    GameState.board.acquisitionsThisYear     = 0;
    GameState.board.accretiveBuysThisYear    = 0;
    GameState.board.leaseUpsThisYear         = 0;
    GameState.board.noOverdraftBroken        = false;
    GameState.board.noEquityBroken           = false;
    GameState.board.politicalCapital         = 2;
    GameState.board._capitalEarnedYear = 0;
    GameState.board._lastEarnedCapital = [];
    GameState.board._mandatesYear = 0;
    GameState.board._cachedMandates = null;
    GameState.board.activeMandates           = [];
    Decisions.init();
    if (typeof World !== "undefined") World.init();
    GameState._lastTenantDistressYear = 0;
    GameState.balance.cash                = 40;

    GameState.debtTranches = [
      { id: "d001", amount: 35, rate: 5.0, maturityQuarter: 2, maturityYear: 4, quartersUntilMaturity: 13, label: __LS("5.0% Sr Notes due Y4Q2") },
      { id: "d002", amount: 35, rate: 5.5, maturityQuarter: 4, maturityYear: 6, quartersUntilMaturity: 23, label: __LS("5.5% Sr Notes due Y6Q4") },
    ];

    GameState.history         = [];
    GameState.eventLog        = [];
    GameState.annualSnapshots = [];
    GameState._pendingOffer   = null;
    GameState._pendingMegaFind = null;
    GameState._lastMegaRollYear = 0;
    GameState._lastBuyerFindYear = 0;
    GameState.preferred = { outstanding:0, shares:0, parValue:25, dividendRate:0.05, issued:false };
    GameState.balance.preferredEquity = 0;
    GameState._preferredOffered = false;
    GameState._privatePlacementUsed = false;
    GameState._gaSurcharge = 0;
    GameState._recurringPenalties = [];
    GameState._eventLastFired = {};
    GameState._lastDecisionQuarter = 0;
    GameState._negEventCooldown = 0;
    GameState._esgJustFired = false;
    GameState._divReminderYear = 0;

    Market.init();
    // Store baseline cap rates for market conditions indicator
    GameState.market.baselineCapRates = {
      office:      (GameState.market.capRates.office.tier1 + GameState.market.capRates.office.tier2 + GameState.market.capRates.office.suburban) / 3,
      industrial:  (GameState.market.capRates.industrial.tier1 + GameState.market.capRates.industrial.tier2 + GameState.market.capRates.industrial.suburban) / 3,
      multifamily: (GameState.market.capRates.multifamily.tier1 + GameState.market.capRates.multifamily.tier2 + GameState.market.capRates.multifamily.suburban) / 3,
      retail:      (GameState.market.capRates.retail.tier1 + GameState.market.capRates.retail.tier2 + GameState.market.capRates.retail.suburban) / 3,
    };
    Properties.init();
    if (typeof Story !== "undefined") Story.ensure();       // story buildings (Harlow's distribution centre)
    if (Properties.rebaseValues) Properties.rebaseValues(); // round 35b: everything starts at fair value
    Board.init();
    Staff.init();
    if (typeof News !== "undefined") News.init();
    Events.init();
    Financials.init();
    if (typeof Revolver !== "undefined") Revolver.init();   // the revolving credit facility (round 3)
    if (typeof Rivals !== "undefined") Rivals.init();       // three rival REITs with real books (round 5)
    if (typeof Directors !== "undefined" && Directors.startTracking) Directors.startTracking();   // round 32
    Charts.init();

    var overlayIds = [__LS("gameover-overlay"), __LS("start-overlay"), __LS("annual-report-overlay"), __LS("help-overlay")];
    overlayIds.forEach(function(id) {
      var o = el(id); if (o) o.classList.add("hidden");
    });

    // what the company looked like on day one (tutorial checklist, inbox.js)
    GameState._tutBase = { debt: GameState.debtTranches.reduce(function(a, t) { return a + t.amount; }, 0), props: GameState.portfolio.map(function(p) { return p.id; }) };
    GameState._tutDone = {};
    if (typeof Save !== "undefined") Save.start();
    renderAll();
    Leaderboard.renderLeaderboard(__LS("leaderboard-container"));
    setTimeout(function() {
      // round 17: the welcome is a short inbox letter from the Chairman, not a modal
      if (typeof Inbox !== "undefined" && Inbox.message) Inbox.message(__LS("Chairman Williams"), __LS("Chairman of the board"), __LS("Welcome to ") + reitName + __LS(" REIT"),
        __LS("Welcome aboard. Year 1 is yours to learn the job: the board does not vote on you until next year. From then on we vote every year.<br><br>") +
        __LS("What I look for: buildings that earn more than they cost to finance, no nasty surprises with cash, and, from Year 2, a dividend that rises.<br><br>Williams"),
        "assets/faces/williams.jpg");
      // round 41: the goal, said plainly, by Jenkins
      if (typeof Inbox !== "undefined" && Inbox.message) Inbox.message(__LS("Jenkins"), __LS("Chief of Staff"), __LS("How you are scored"),
        (function () {
          var NY = (window.Mod && Mod.maxYears) ? Mod.maxYears() : 15;
          var s = __LS("Boss, one thing nobody tells new CEOs: <strong>your score is your own wealth</strong> at the end of Year 15. Salary, bonuses, and the shares the board grants you (with their dividends). It is in gold under the company's name, top left.<br><br>");
          return NY === 15 ? s : s.replace(/\b15\b/g, String(NY));
        })() +
        __LS("The shareholders' return sits beside it on the leaderboard. They don't always move together.<br><br>") +
        __LS("One warning: shares that have not vested yet are lost if the board fires you."), "assets/faces/jenkins.jpg");
      renderAll();
      // 2.0: Jenkins's first notes wait in the inbox behind the letter, so
      // they arrive however the letter is closed.
      maybeShowTutorial();
    }, 400);
  }

  // ----------------------------------------------------------
  // INIT
  // ----------------------------------------------------------
  function init() {
    var buttons = {
      "btn-advance-quarter": advanceQuarter,
      "btn-new-game":        newGame,
      "btn-new-game-go":     newGame,
      "btn-issue-debt":      handleIssueDebt,
      "btn-issue-equity":    handleIssueEquity,
      "btn-buyback":         handleBuyback,
      "btn-set-dividend":    handleSetDividend,
      "btn-div-10":          function() { handleDividendQuickRaise(10); },
      "btn-div-20":          function() { handleDividendQuickRaise(20); },
      "btn-div-50":          function() { handleDividendQuickRaise(50); },
      "btn-redeem-preferred": handleRedeemPreferred,
      "btn-help":            showHelp,
      "btn-help-close":      closeHelp,
    };
    Object.keys(buttons).forEach(function(id) {
      var btn = el(id);
      if (btn) btn.addEventListener("click", buttons[id]);
    });

    document.addEventListener("keydown", function(e) {
      if (e.key === "F1")     { e.preventDefault(); showHelp(); }
      if (e.key === "Escape") { closeHelp(); closeModal(); }
    });

    var mo = el(__LS("modal-overlay"));
    if (mo) mo.addEventListener("click", function(e) { if (e.target === mo) closeModal(); });
    var ho = el(__LS("help-overlay"));
    if (ho) ho.addEventListener("click", function(e) { if (e.target === ho) closeHelp(); });

    Charts.init();

    var so = el(__LS("start-overlay"));
    if (so) so.classList.remove("hidden");
    refreshContinue();
    var cb = el(__LS("btn-continue")); if (cb) cb.addEventListener("click", continueGame);
    var mb = el(__LS("btn-menu"));     if (mb) mb.addEventListener("click", openMenu);
    var rb = el(__LS("btn-run-year")); if (rb) rb.addEventListener("click", runToYearEnd);

    Leaderboard.renderLeaderboard(__LS("leaderboard-container"));
  }

  // ----------------------------------------------------------
  // 2.0: RUN TO YEAR END. Quarter by quarter, stopping the moment something
  // needs the player (feedback: "slow and fast at the same time").
  // ----------------------------------------------------------
  var _run = null;
  function unreadCount() {
    return ((GameState.inbox && GameState.inbox.items) || []).filter(function(i) { return i.kind === "message" && !i.read; }).length;
  }
  function stopRun(why) {
    _run = null;
    var b = el(__LS("btn-run-year")); if (b) b.innerHTML = __LS("&#9656;&#9656; Year end");
    if (why) showToast(__LS("Stopped: ") + why, __LS("info"));
  }
  function runToYearEnd() {
    if (_run) { stopRun(__LS("you pressed stop.")); return; }
    if (GameState._pendingDecision) { showDecisionEvent(GameState._pendingDecision); return; }
    _run = { unread: unreadCount() };
    var b = el(__LS("btn-run-year")); if (b) b.innerHTML = __LS("&#9632; Stop");
    stepRun();
  }
  function stepRun() {
    if (!_run) return;
    advanceQuarter();
    setTimeout(function() {
      if (!_run) return;
      var G = GameState, now = (G.meta.year - 1) * 4 + G.meta.quarter;
      var mo = el(__LS("modal-overlay")), modal = mo && !mo.classList.contains("hidden");
      var due = (G.debtTranches || []).some(function(t) {
        return ((t.maturityYear - 1) * 4 + t.maturityQuarter) - now <= 1 && t.amount > G.balance.cash; });
      var why = G.meta.gameOver ? __LS("the game is over.")
              : G._pendingDecision ? __LS("a decision is waiting in your inbox.")
              : modal ? __LS("something needs your answer.")
              : G.meta.quarter === 1 ? __LS("the year has ended.")
              : G.balance.cash < 0 ? __LS("you are overdrawn.")
              : due ? __LS("a loan falls due next quarter and you can't cover it.")
              : unreadCount() > _run.unread ? __LS("you have a new message.")
              : null;
      if (why) stopRun(why); else stepRun();
    }, 450);
  }

  // ----------------------------------------------------------
  // 2.0: CONTINUE, TITLE SCREEN, MENU (save.js)
  // ----------------------------------------------------------
  function refreshContinue() {
    var s = (typeof Save !== "undefined") ? Save.peek() : null;
    var b = el(__LS("btn-continue")), l = el(__LS("continue-label")), g = el(__LS("btn-new-game-go"));
    if (b) b.classList.toggle("hidden", !s);
    var cb = el(__LS("continue-box")); if (cb) cb.classList.toggle("hidden", !s);
    var eg = el(__LS("endings-gallery")); if (eg && typeof Ending !== "undefined" && Ending.galleryHTML) eg.innerHTML = Ending.galleryHTML();   // round 25
    if (typeof Scores !== "undefined") Scores.renderTitle();   // round 28: the 2.0 leaderboard
    if (l) l.textContent = s ? __LS("Saved: ") + s.label + __LS(". Your name and company above are only for a new game.") : "";
    if (g) g.textContent = s ? __LS("New game") : __LS("Start Game");
    var w = el(__LS("new-game-warning"));
    if (w) w.classList.toggle("hidden", !s);
  }
  function continueGame() {
    if (typeof Save === "undefined" || !Save.load()) { refreshContinue(); return; }
    if (window.Telemetry) Telemetry.continued();
    [__LS("gameover-overlay"), __LS("start-overlay"), __LS("annual-report-overlay"), __LS("help-overlay")].forEach(function(id) {
      var o = el(id); if (o) o.classList.add("hidden");
    });
    _currentDecision = null;
    Charts.init();
    renderAll();
    if (typeof showView === "function") showView(__LS("map"));
    // a year-end board meeting that was due or open when the tab closed
    if (GameState._pendingBoardMeeting || GameState._boardMeetingOpen) {
      GameState._pendingBoardMeeting = false;
      setTimeout(showBoardMeeting, 400);
    } else {
      showToast(__LS("Welcome back. ") + GameState.company.name + __LS(", Year ") + GameState.meta.year + " Q" + GameState.meta.quarter + ".", __LS("success"));
    }
  }
  function toTitle() {
    if (typeof Save !== "undefined") Save.save();
    refreshContinue();
    var so = el(__LS("start-overlay")); if (so) so.classList.remove("hidden");
  }
  function openMenu() {
    showModal(__LS("Menu"), __LS("Your game saves itself after every quarter and every move, in this browser."), [
      { label: __LS("Send feedback"), style: __LS("btn-primary"), onClick: function() { setTimeout(function() { if (window.Telemetry) Telemetry.openFeedback(); }, 50); } },
      { label: __LS("Back to title screen"), style: __LS("btn-secondary"), onClick: toTitle },
      { label: __LS("Start a new game"), style: __LS("btn-danger"), onClick: function() {
          setTimeout(function() {
            showModal(__LS("Start a new game?"), __LS("Your current game (") + GameState.company.name + __LS(", Year ") + GameState.meta.year +
              __LS(") will be deleted. This cannot be undone."),
              [{ label: __LS("Delete it and start over"), style: __LS("btn-danger"), onClick: function() {
                  if (typeof Save !== "undefined") { Save.clear(); Save.stop(); }
                  refreshContinue();
                  var so = el(__LS("start-overlay")); if (so) so.classList.remove("hidden");
              }}]);
          }, 50);
      }}
    ]);
  }

  // ----------------------------------------------------------
  // PUBLIC API
  // ----------------------------------------------------------
  return {
    init:                init,
    newGame:             newGame,
    renderAll:           renderAll,
    showModal:           showModal,
    explain:             explain,
    selectStaffRole:     selectStaffRole,
    maybeShowTutorial:   maybeShowTutorial,
    closeModal:          closeModal,
    showToast:           showToast,
    showGameOver:        showGameOver,
    advanceQuarter:      advanceQuarter,
    showAnnualReport:    showAnnualReport,
    closeAnnualReport:   closeAnnualReport,
    showHelp:            showHelp,
    closeHelp:           closeHelp,
    switchHelpTab:       switchHelpTab,
    confirmBuyProperty:  confirmBuyProperty,
    openPendingDecision: openPendingDecision,
    holdDecision:        holdDecision,
    openHeldDecision:    openHeldDecision,
    continueGame:        continueGame,
    openMenu:            openMenu,
    runToYearEnd:        runToYearEnd,
    confirmSellProperty: confirmSellProperty,
    confirmRetireDebt:   confirmRetireDebt,
    handleIssueDebt:     handleIssueDebt,
    handleIssueEquity:   handleIssueEquity,
    handleBuyback:       handleBuyback,
    handleRedeemPreferred: handleRedeemPreferred,
    handleSetDividend:   handleSetDividend,
    leaseUp:             leaseUp,
    offerIncentives:     offerIncentives,   // round 37
    confirmRenovate:     confirmRenovate,
    confirmReposition:   confirmReposition,
    hireStaff:           hireStaff,
    fireStaff:           fireStaff,
    makeDecision:        makeDecision,
    redeemPref:          redeemPref,
    showBoardMeeting:    showBoardMeeting,
    boardResponse:       boardResponse,
    backroomDeal:        backroomDeal,
    closeBoardMeeting:   closeBoardMeeting,
  };

}());

document.addEventListener("DOMContentLoaded", UI.init);
