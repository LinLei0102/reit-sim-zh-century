// ============================================================
// charts.js — All charts and visualizations
// REIT Simulator Game
// ============================================================
// RULES FOR EDITING THIS FILE:
// - This file only draws charts, it never modifies GameState
// - All charts are drawn on <canvas> elements in index.html
// - Call Charts.renderAll() after each quarter to refresh
// - Each chart function is independent — safe to call individually
// - Uses vanilla Canvas API only, no external libraries needed
// ============================================================

window.Charts = (() => {

  // ----------------------------------------------------------
  // DESIGN TOKENS
  // Change colors here, they flow to all charts
  // ----------------------------------------------------------
  const COLORS = {
    green:       "#22c55e",
    yellow:      "#f59e0b",
    red:         __LS("#ef4444"),
    darkRed:     "#7f1d1d",
    blue:        "#3b82f6",
    purple:      __LS("#8b5cf6"),
    teal:        "#14b8a6",
    orange:      "#f97316",
    gray:        "#94a3b8",
    lightGray:   "#e2e8f0",
    darkGray:    "#334155",
    background:  __LS("#ffffff"),
    surface:     __LS("#ffffff"),
    text:        "#1c2b3a",
    textMuted:   "#62748a",
    gridLine:    __LS("rgba(28,43,58,0.10)"),
  };

  const SECTOR_COLORS = {
    office:      "#3b82f6",
    industrial:  "#f59e0b",
    multifamily: "#22c55e",
    retail:      __LS("#ef4444"),
  };

  const LOCATION_COLORS = {
    tier1:    __LS("#8b5cf6"),
    tier2:    "#14b8a6",
    suburban: "#f97316",
  };

  // ----------------------------------------------------------
  // UTILITY
  // ----------------------------------------------------------
  function fmt(n, decimals = 1) {
    return Number(n).toFixed(decimals);
  }

  function getCanvas(id) {
    return document.getElementById(id);
  }

  function getCtx(id) {
    const canvas = getCanvas(id);
    if (!canvas) return null;
    return canvas.getContext("2d");
  }

  // Clear and set up a canvas
  function prepareCanvas(id) {
    const canvas = getCanvas(id);
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");

    // Retina support
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width  = rect.width  * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, rect.width, rect.height);
    return { ctx, w: rect.width, h: rect.height };
  }

  // Draw grid lines and y-axis labels
  function drawGrid(ctx, x0, y0, w, h, minVal, maxVal, steps, prefix = "$", suffix = "M") {
    ctx.strokeStyle = COLORS.gridLine;
    ctx.fillStyle   = COLORS.textMuted;
    ctx.font        = __LS("11px monospace");
    ctx.textAlign   = __LS("right");
    ctx.lineWidth   = 1;

    for (let i = 0; i <= steps; i++) {
      const val = minVal + (maxVal - minVal) * (i / steps);
      const y   = y0 + h - (h * i / steps);

      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + w, y);
      ctx.stroke();

      // small ranges (per-share values) need decimals, or every label reads "$0"
      const span = Math.abs(maxVal - minVal), dp = span < 2 ? 2 : span < 20 ? 1 : 0;
      ctx.fillText(`${prefix}${fmt(val, dp)}${suffix}`, x0 - 6, y + 4);
    }
  }

  // Draw a legend
  function drawLegend(ctx, x, y, items, boxSize = 12) {
    ctx.font      = __LS("11px sans-serif");
    ctx.textAlign = __LS("left");
    let cx = x;
    items.forEach(({ color, label }) => {
      ctx.fillStyle = color;
      ctx.fillRect(cx, y - boxSize + 2, boxSize, boxSize);
      ctx.fillStyle = COLORS.textMuted;
      ctx.fillText(label, cx + boxSize + 4, y);
      cx += ctx.measureText(label).width + boxSize + 20;
    });
  }

  // ----------------------------------------------------------
  // CHART 1: DEBT MATURITY LADDER
  // X-axis: quarters into the future (0–20)
  // Y-axis: $ amount maturing
  // Color: green (>8q), yellow (4–8q), red (<4q)
  // ----------------------------------------------------------
  function renderDebtMaturity() {
    const c = prepareCanvas(__LS("chart-debt-maturity"));
    if (!c) return;
    const { ctx, w, h } = c;

    const PAD = { top: 30, right: 20, bottom: 60, left: 70 };
    const gw  = w - PAD.left - PAD.right;
    const gh  = h - PAD.top  - PAD.bottom;
    const x0  = PAD.left;
    const y0  = PAD.top;

    // Title
    ctx.fillStyle = COLORS.text;
    ctx.font      = __LS("13px sans-serif");
    ctx.textAlign = __LS("left");
    /* title now in HTML (index.html .chart-h) */

    if (GameState.debtTranches.length === 0) {
      ctx.fillStyle = COLORS.textMuted;
      ctx.font      = __LS("14px sans-serif");
      ctx.textAlign = __LS("center");
      ctx.fillText(__LS("No debt outstanding"), x0 + gw / 2, y0 + gh / 2);
      return;
    }

    // Build 20-quarter buckets
    const BUCKETS = 28;
    const buckets = Array(BUCKETS).fill(0);
    const bucketTranches = Array.from({ length: BUCKETS }, () => []);

    GameState.debtTranches.forEach(tranche => {
      const q = tranche.quartersUntilMaturity;
      if (q >= 1 && q <= BUCKETS) {
        buckets[q - 1] += tranche.amount;
        bucketTranches[q - 1].push(tranche);
      } else if (q <= 0) {
        // Overdue — bucket 0
        buckets[0] += tranche.amount;
        bucketTranches[0].push(tranche);
      }
    });

    const maxAmount = Math.max(...buckets, 10);
    const barW      = gw / BUCKETS;

    // Grid
    drawGrid(ctx, x0, y0, gw, gh, 0, maxAmount, 4, "$", "M");

    // Bars
    buckets.forEach((amount, i) => {
      if (amount === 0) return;

      const qtrsAway = i + 1;
      const barColor = qtrsAway <= 3   ? COLORS.red
                     : qtrsAway <= 7   ? COLORS.yellow
                     : COLORS.green;

      const bx = x0 + i * barW + barW * 0.1;
      const bw = barW * 0.8;
      const bh = (amount / maxAmount) * gh;
      const by = y0 + gh - bh;

      ctx.fillStyle = barColor;
      ctx.fillRect(bx, by, bw, bh);

      // Amount label on bar
      if (bh > 20) {
        ctx.fillStyle = COLORS.background;
        ctx.font      = __LS("10px monospace");
        ctx.textAlign = __LS("center");
        ctx.fillText(`$${fmt(amount, 0)}`, bx + bw / 2, by + 14);
      }
    });

    // X-axis labels
    ctx.fillStyle = COLORS.textMuted;
    ctx.font      = __LS("10px monospace");
    ctx.textAlign = __LS("center");
    for (let i = 0; i < BUCKETS; i++) {
      if ((i + 1) % 4 === 0 || i === 0) {
        const lx = x0 + i * barW + barW / 2;
        ctx.fillText(`Q${i + 1}`, lx, y0 + gh + 16);
      }
    }

    // X-axis title
    ctx.fillStyle = COLORS.textMuted;
    ctx.font      = __LS("11px sans-serif");
    ctx.textAlign = __LS("center");
    ctx.fillText(__LS("Quarters Until Maturity"), x0 + gw / 2, y0 + gh + 36);

    // Legend
    drawLegend(ctx, x0, y0 + gh + 56, [
      { color: COLORS.green,  label: __LS(">8 quarters") },
      { color: COLORS.yellow, label: __LS("4–8 quarters") },
      { color: COLORS.red,    label: __LS("<4 quarters") },
    ]);

    // Store bucket data for click detection
    Charts._maturityBuckets = buckets.map((amount, i) => ({
      amount,
      tranches: bucketTranches[i],
      x: x0 + i * barW,
      w: barW,
      y: y0,
      h: gh,
      quarter: i + 1,
    }));
  }

  // ----------------------------------------------------------
  // CHART 2: FFO TREND
  // Bar chart: FFO and dividends per share over time
  // ----------------------------------------------------------
  function renderFFOTrend() {
    const c = prepareCanvas(__LS("chart-ffo-trend"));
    if (!c) return;
    const { ctx, w, h } = c;

    const history = GameState.history.slice(-12); // last 12 quarters
    if (history.length === 0) return;

    const PAD = { top: 30, right: 20, bottom: 55, left: 65 };
    const gw  = w - PAD.left - PAD.right;
    const gh  = h - PAD.top  - PAD.bottom;
    const x0  = PAD.left;
    const y0  = PAD.top;

    const ffoValues = history.map(h => h.ffoPerShare || 0);
    const divValues = history.map(h => h.dividendPerShare || 0);
    const allValues = [...ffoValues, ...divValues];
    const maxVal    = Math.max(...allValues, 0.01) * 1.2;
    const minVal    = Math.min(...allValues, 0) * 1.2;

    ctx.fillStyle = COLORS.text;
    ctx.font      = __LS("13px sans-serif");
    ctx.textAlign = __LS("left");
    /* title now in HTML (index.html .chart-h) */

    drawGrid(ctx, x0, y0, gw, gh, minVal, maxVal, 4, "$", "");

    const barGroupW = gw / history.length;
    const barW      = barGroupW * 0.35;

    history.forEach((entry, i) => {
      const ffo = entry.ffoPerShare || 0;
      const div = entry.dividendPerShare || 0;
      const bx  = x0 + i * barGroupW + barGroupW * 0.1;

      // FFO bar
      const ffoH  = Math.abs(ffo / maxVal) * gh;
      const ffoY  = ffo >= 0 ? y0 + gh - ffoH : y0 + gh;
      ctx.fillStyle = ffo >= div ? COLORS.teal : COLORS.orange;
      ctx.fillRect(bx, ffoY, barW, ffoH);

      // Dividend bar
      const divH = (div / maxVal) * gh;
      const divY = y0 + gh - divH;
      ctx.fillStyle = COLORS.purple;
      ctx.globalAlpha = 0.7;
      ctx.fillRect(bx + barW + 2, divY, barW, divH);
      ctx.globalAlpha = 1.0;

      // X label
      if (i % 2 === 0 || history.length <= 6) {
        ctx.fillStyle = COLORS.textMuted;
        ctx.font      = __LS("9px monospace");
        ctx.textAlign = __LS("center");
        ctx.fillText(entry.label || `Q${entry.quarter}`, bx + barW, y0 + gh + 14);
      }
    });

    drawLegend(ctx, x0, y0 + gh + 46, [
      { color: COLORS.teal,   label: __LS("FFO/share (covered)") },
      { color: COLORS.orange, label: __LS("FFO/share (uncovered)") },
      { color: COLORS.purple, label: __LS("Dividend/share") },
    ]);
  }

  // ----------------------------------------------------------
  // CHART 3: DEBT TO ASSETS TREND
  // Line chart over time with danger zone shading
  // ----------------------------------------------------------
  function renderLeverageTrend() {
    const c = prepareCanvas(__LS("chart-leverage"));
    if (!c) return;
    const { ctx, w, h } = c;

    const history = GameState.history.slice(-12);
    if (history.length < 2) return;

    const PAD = { top: 30, right: 20, bottom: 45, left: 55 };
    const gw  = w - PAD.left - PAD.right;
    const gh  = h - PAD.top  - PAD.bottom;
    const x0  = PAD.left;
    const y0  = PAD.top;

    const values  = history.map(h => (h.debtToAssets || 0) * 100);
    const maxVal  = Math.max(70, ...values);
    const minVal  = 0;

    ctx.fillStyle = COLORS.text;
    ctx.font      = __LS("13px sans-serif");
    ctx.textAlign = __LS("left");
    /* title now in HTML (index.html .chart-h) */

    // Danger zone shading (>60%)
    const LIM = Math.round(((window.Financials && Financials.covenantLimit) ? Financials.covenantLimit() : 0.6) * 100);
    const dangerY = y0 + gh - ((LIM - minVal) / (maxVal - minVal)) * gh;
    ctx.fillStyle = __LS("rgba(239,68,68,0.08)");
    ctx.fillRect(x0, y0, gw, dangerY - y0);

    // Threshold line
    ctx.strokeStyle = COLORS.red;
    ctx.lineWidth   = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x0, dangerY);
    ctx.lineTo(x0 + gw, dangerY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = COLORS.red;
    ctx.font      = __LS("10px sans-serif");
    ctx.textAlign = __LS("right");
    ctx.fillText(LIM + __LS("% limit"), x0 + gw - 2, dangerY - 4);

    drawGrid(ctx, x0, y0, gw, gh, minVal, maxVal, 4, "", "%");

    // Line
    ctx.strokeStyle = COLORS.blue;
    ctx.lineWidth   = 2.5;
    ctx.beginPath();
    history.forEach((entry, i) => {
      const val = (entry.debtToAssets || 0) * 100;
      const px  = x0 + (i / (history.length - 1)) * gw;
      const py  = y0 + gh - ((val - minVal) / (maxVal - minVal)) * gh;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Dots
    history.forEach((entry, i) => {
      const val = (entry.debtToAssets || 0) * 100;
      const px  = x0 + (i / (history.length - 1)) * gw;
      const py  = y0 + gh - ((val - minVal) / (maxVal - minVal)) * gh;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = val > 60 ? COLORS.red : COLORS.blue;
      ctx.fill();
    });

    // X labels
    ctx.fillStyle = COLORS.textMuted;
    ctx.font      = __LS("9px monospace");
    ctx.textAlign = __LS("center");
    history.forEach((entry, i) => {
      if (i % 3 === 0 || i === history.length - 1) {
        const px = x0 + (i / (history.length - 1)) * gw;
        ctx.fillText(entry.label || "", px, y0 + gh + 14);
      }
    });
  }

  // ----------------------------------------------------------
  // CHART 4: PORTFOLIO COMPOSITION
  // Donut chart: split by sector and location
  // ----------------------------------------------------------
  function renderPortfolioComposition() {
    const c = prepareCanvas(__LS("chart-portfolio"));
    if (!c) return;
    const { ctx, w, h } = c;

    if (GameState.portfolio.length === 0) {
      ctx.fillStyle = COLORS.textMuted;
      ctx.font      = __LS("14px sans-serif");
      ctx.textAlign = __LS("center");
      ctx.fillText(__LS("No properties owned"), w / 2, h / 2);
      return;
    }

    ctx.fillStyle = COLORS.text;
    ctx.font      = __LS("13px sans-serif");
    ctx.textAlign = __LS("left");
    /* title now in HTML (index.html .chart-h) */

    // Tally by sector
    const sectorTotals = {};
    GameState.portfolio.forEach(p => {
      sectorTotals[p.sector] = (sectorTotals[p.sector] || 0) + p.currentValue;
    });
    const totalValue = Object.values(sectorTotals).reduce((a, b) => a + b, 0);

    // Donut
    const cx    = w / 2;
    const cy    = h / 2 + 10;
    const outer = Math.min(w, h) * 0.32;
    const inner = outer * 0.55;

    let angle = -Math.PI / 2;
    Object.entries(sectorTotals).forEach(([sector, value]) => {
      const slice = (value / totalValue) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outer, angle, angle + slice);
      ctx.closePath();
      ctx.fillStyle = SECTOR_COLORS[sector] || COLORS.gray;
      ctx.fill();

      // Label if slice is big enough
      if (slice > 0.3) {
        const midAngle = angle + slice / 2;
        const lx = cx + Math.cos(midAngle) * (outer * 0.75);
        const ly = cy + Math.sin(midAngle) * (outer * 0.75);
        ctx.fillStyle = COLORS.background;
        ctx.font      = __LS("10px sans-serif");
        ctx.textAlign = __LS("center");
        ctx.fillText(`${fmt(value / totalValue * 100, 0)}%`, lx, ly);
      }

      angle += slice;
    });

    // Inner circle (donut hole)
    ctx.beginPath();
    ctx.arc(cx, cy, inner, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.surface;
    ctx.fill();

    // Center text
    ctx.fillStyle = COLORS.text;
    ctx.font      = __LS("bold 13px monospace");
    ctx.textAlign = __LS("center");
    ctx.fillText(`$${fmt(totalValue, 0)}M`, cx, cy);
    ctx.fillStyle = COLORS.textMuted;
    ctx.font      = __LS("10px sans-serif");
    ctx.fillText(__LS("total value"), cx, cy + 14);

    // Legend
    const legendX = 12;
    let legendY   = h - 14 - Object.keys(sectorTotals).length * 18;
    ctx.font      = __LS("11px sans-serif");
    ctx.textAlign = __LS("left");
    Object.entries(sectorTotals).forEach(([sector, value]) => {
      ctx.fillStyle = SECTOR_COLORS[sector] || COLORS.gray;
      ctx.fillRect(legendX, legendY - 10, 12, 12);
      ctx.fillStyle = COLORS.textMuted;
      ctx.fillText(
        /* the sector label is derived from the data key, so it cannot be tagged:
           map it here instead of letting the capitalised key leak into the legend */
        `${__LS(sector.charAt(0).toUpperCase() + sector.slice(1))}: $${fmt(value, 0)}M`,
        legendX + 16, legendY
      );
      legendY += 18;
    });
  }

  // ----------------------------------------------------------
  // CHART 5: NOI TREND
  // Line chart of quarterly NOI and interest expense
  // ----------------------------------------------------------
  function renderNOITrend() {
    const c = prepareCanvas(__LS("chart-noi"));
    if (!c) return;
    const { ctx, w, h } = c;

    const history = GameState.history.slice(-12);
    if (history.length < 2) return;

    const PAD = { top: 30, right: 20, bottom: 45, left: 65 };
    const gw  = w - PAD.left - PAD.right;
    const gh  = h - PAD.top  - PAD.bottom;
    const x0  = PAD.left;
    const y0  = PAD.top;

    const noiVals  = history.map(h => h.noi || 0);
    const intVals  = history.map(h => h.interestExpense || 0);
    const allVals  = [...noiVals, ...intVals];
    const maxVal   = Math.max(...allVals, 1) * 1.15;

    ctx.fillStyle = COLORS.text;
    ctx.font      = __LS("13px sans-serif");
    ctx.textAlign = __LS("left");
    /* title now in HTML (index.html .chart-h) */

    drawGrid(ctx, x0, y0, gw, gh, 0, maxVal, 4);

    const drawLine = (values, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth   = 2.5;
      ctx.beginPath();
      values.forEach((val, i) => {
        const px = x0 + (i / (history.length - 1)) * gw;
        const py = y0 + gh - (val / maxVal) * gh;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      });
      ctx.stroke();

      // Dots
      values.forEach((val, i) => {
        const px = x0 + (i / (history.length - 1)) * gw;
        const py = y0 + gh - (val / maxVal) * gh;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    };

    drawLine(noiVals, COLORS.green);
    drawLine(intVals, COLORS.red);

    // X labels
    ctx.fillStyle = COLORS.textMuted;
    ctx.font      = __LS("9px monospace");
    ctx.textAlign = __LS("center");
    history.forEach((entry, i) => {
      if (i % 3 === 0 || i === history.length - 1) {
        const px = x0 + (i / (history.length - 1)) * gw;
        ctx.fillText(entry.label || "", px, y0 + gh + 14);
      }
    });

    drawLegend(ctx, x0, y0 + gh + 36, [
      { color: COLORS.green, label: __LS("NOI") },
      { color: COLORS.red,   label: __LS("Interest Expense") },
    ]);
  }

  // ----------------------------------------------------------
  // CHART 6: SHARE PRICE vs NAV PER SHARE (round 9)
  // Board pressure was a v1 number nobody could read. NAV per share is what
  // the price is measured against; the markers show what moved the register.
  // ----------------------------------------------------------
  function renderSharePrice() {
    const c = prepareCanvas(__LS("chart-share-price"));
    if (!c) return;
    const { ctx, w, h } = c;

    const history = GameState.history.slice(-16);
    if (history.length < 2) return;

    const PAD = { top: 22, right: 20, bottom: 45, left: 55 };
    const gw  = w - PAD.left - PAD.right;
    const gh  = h - PAD.top  - PAD.bottom;
    const x0  = PAD.left;
    const y0  = PAD.top;

    const prices = history.map(e => e.sharePrice || 0);
    const navs   = history.map(e => (e.sharePrice && e.marketCap) ? e.totalEquity / (e.marketCap / e.sharePrice) : null);
    const maxV   = Math.max(...prices, ...navs.filter(v => v != null), 1) * 1.15;
    const X = i => x0 + (i / (history.length - 1)) * gw, Y = v => y0 + gh - (v / maxV) * gh;

    drawGrid(ctx, x0, y0, gw, gh, 0, maxV, 4, "$", "");

    const line = (vals, color, dash) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.setLineDash(dash || []);
      ctx.beginPath(); let started = false;
      vals.forEach((v, i) => { if (v == null) return; started ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v)); started = true; });
      ctx.stroke(); ctx.setLineDash([]);
    };
    line(navs, COLORS.teal, [6, 4]);
    line(prices, COLORS.blue);

    // share register events on the price line
    const log = (GameState.company.capLog || []);
    history.forEach((e, i) => {
      log.filter(l => l.tq === e.totalQuarters).forEach((l, k) => {
        const px = X(i), py = Y(prices[i]) - 10 - k * 11;
        ctx.fillStyle = l.kind === 'buyback' ? COLORS.green : l.kind === 'issue' ? COLORS.red : COLORS.purple;
        ctx.font = __LS("11px sans-serif"); ctx.textAlign = __LS("center");
        ctx.fillText(l.kind === 'buyback' ? "\u25b2" : l.kind === 'issue' ? "\u25bc" : "\u25cf", px, py);
      });
    });

    // X labels
    ctx.fillStyle = COLORS.textMuted;
    ctx.font      = __LS("9px monospace");
    ctx.textAlign = __LS("center");
    history.forEach((entry, i) => {
      if (i % 3 === 0 || i === history.length - 1) ctx.fillText(entry.label || "", X(i), y0 + gh + 14);
    });

    drawLegend(ctx, x0, y0 + gh + 36, [
      { color: COLORS.blue,   label: __LS("Share price") },
      { color: COLORS.teal,   label: __LS("NAV per share") },
      { color: COLORS.green,  label: __LS("\u25b2 buyback") },
      { color: COLORS.red,    label: __LS("\u25bc issue") },
      { color: COLORS.purple, label: __LS("\u25cf director") },
    ]);
  }

  // ----------------------------------------------------------
  // CLICK HANDLER: Debt Maturity Chart
  // Shows tranche details when a bar is clicked
  // ----------------------------------------------------------
  function handleDebtMaturityClick(event) {
    const canvas = getCanvas(__LS("chart-debt-maturity"));
    if (!canvas || !Charts._maturityBuckets) return;

    const rect  = canvas.getBoundingClientRect();
    const mx    = event.clientX - rect.left;
    const my    = event.clientY - rect.top;

    const clicked = Charts._maturityBuckets.find(bucket => {
      return bucket.amount > 0
        && mx >= bucket.x
        && mx <= bucket.x + bucket.w
        && my >= bucket.y
        && my <= bucket.y + bucket.h;
    });

    if (clicked && clicked.tranches.length > 0) {
      const details = clicked.tranches.map(t =>
        `• ${t.label} — $${t.amount}M @ ${t.rate}%`
      ).join("\n");
      UI.showModal(
        __L`Debt Maturing in Q${clicked.quarter}`,
        __L`Total: $${fmt(clicked.amount, 0)}M\n\n${details}`
      );
    }
  }

  // ----------------------------------------------------------
  // RENDER ALL CHARTS
  // ----------------------------------------------------------
  function renderAll() {
    renderDebtMaturity();
    renderFFOTrend();
    renderLeverageTrend();
    renderPortfolioComposition();
    renderNOITrend();
    renderSharePrice();
  }

  // ----------------------------------------------------------
  // INITIALISE
  // Attach click handler to debt maturity chart
  // ----------------------------------------------------------
  function init() {
    const canvas = getCanvas(__LS("chart-debt-maturity"));
    if (canvas) {
      canvas.addEventListener("click", handleDebtMaturityClick);
      canvas.style.cursor = __LS("pointer");
    }
  }

  // Expose maturity bucket data for click detection

  // ----------------------------------------------------------
  // PUBLIC API
  // ----------------------------------------------------------
  return {
    init,
    renderAll,
    renderDebtMaturity,
    renderFFOTrend,
    renderLeverageTrend,
    renderPortfolioComposition,
    renderNOITrend,
    renderSharePrice,
  };

})();
