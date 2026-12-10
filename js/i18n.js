/* ============================================================================
   i18n.js — Simplified Chinese localisation layer for REIT SIM 2.0
   ----------------------------------------------------------------------------
   How it works
     Every display string in the game is tagged at build time with __L (for
     template literals) or __LS (for plain string literals). The tagger is
     tools-local (work/apply.mjs); the runtime below only looks strings up.

       __L`Year ${y}: rent ${v}`   ->  key "Year \u0000: rent \u0000"
       __LS("Cash")                ->  key "Cash"

     A key with no entry in REIT_ZH falls through to the original English, so a
     missing translation can never render "undefined" and can never change game
     logic: untagged strings and unknown keys behave exactly as before.

     Language: stored in localStorage 'reitsim2.lang' (zh default). Switching
     reloads, after asking Save to flush, so every screen is rebuilt in the new
     language and no stale English can survive in a cached DOM node.
   ========================================================================== */
(function () {
  var LKEY = 'reitsim2.lang';
  var DICT = (typeof window !== 'undefined' && window.REIT_ZH) || {};
  var lang = 'zh';
  try { var saved = localStorage.getItem(LKEY); if (saved === 'en' || saved === 'zh') lang = saved; } catch (e) {}

  var cache = Object.create(null);

  var NORM = null;

  /* Static HTML re-flows its paragraphs, so the same sentence can carry a
     different run of spaces or newlines than the JS literal it came from.
     Only the static pass uses this index; __L keeps its exact keys. */
  function normKey(s) { return s.replace(/\s+/g, ' '); }

  function buildNorm() {
    NORM = Object.create(null);
    for (var k in DICT) {
      if (!Object.prototype.hasOwnProperty.call(DICT, k)) continue;
      if (k.indexOf('\u0000') >= 0) continue;
      var nk = normKey(k);
      if (!Object.prototype.hasOwnProperty.call(NORM, nk)) NORM[nk] = DICT[k];
    }
  }

  function lookup(key) {
    if (lang !== 'zh') return null;
    var v = cache[key];
    if (v !== undefined) return v;
    v = Object.prototype.hasOwnProperty.call(DICT, key) ? DICT[key] : null;
    if (v === null && key.indexOf('<') < 0) {
      if (!NORM) buildNorm();
      var nk = normKey(key);
      if (Object.prototype.hasOwnProperty.call(NORM, nk)) v = NORM[nk];
    }
    cache[key] = v;
    return v;
  }

  function joinKey(strings) {
    var s = strings[0];
    for (var i = 1; i < strings.length; i++) s += '\u0000' + strings[i];
    return s;
  }

  /* Rebuild a string from a pattern whose \u0000 holes are filled, in order,
     by the interpolation values. A hole/value count mismatch means the
     translation is not usable for this call site: the caller falls back. */
  function build(pattern, values) {
    var parts = pattern.split('\u0000');
    if (parts.length - 1 !== values.length) return null;
    var out = parts[0];
    for (var i = 0; i < values.length; i++) out += values[i] + parts[i + 1];
    return out;
  }

  function T(strings) {
    var values = Array.prototype.slice.call(arguments, 1);
    var key = strings.length === 1 ? strings[0] : joinKey(strings);
    var hit = lookup(key);
    if (hit === null) return build(key, values);
    var out = build(hit, values);
    return out === null ? build(key, values) : out;
  }

  function TS(s) {
    if (typeof s !== 'string') return s;
    var hit = lookup(s);
    return hit === null ? s : hit;
  }

  window.__L = T;
  window.__LS = TS;

  /* Pick a string by language without going through the dictionary: for the
     handful of places that build their text by concatenation (English plurals,
     "3 qtrs", "2y 1q") where a fragment key would be ambiguous. */
  window.__UN = function (en, zh) { return lang === 'zh' ? zh : en; };

  /* ---- static HTML pass ---------------------------------------------------
     Text that lives in index.html (title screen, top bar, tab labels) never
     passes through __L, so it is translated once, here, before the game
     scripts at the bottom of the page take over. Leading and trailing
     whitespace is preserved so inline layout does not collapse. */
  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1 };

  function translateTextNode(node) {
    var raw = node.nodeValue;
    if (!raw) return;
    var lead = raw.match(/^\s*/)[0];
    var trail = raw.match(/\s*$/)[0];
    var core = raw.slice(lead.length, raw.length - trail.length);
    if (core.length < 2 || !/[A-Za-z]/.test(core)) return;
    var hit = lookup(core);
    if (hit === null) return;
    node.nodeValue = lead + hit + trail;
  }

  function translateAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute || !el.hasAttribute(a)) continue;
      var v = el.getAttribute(a);
      if (!v || v.length < 2 || !/[A-Za-z]/.test(v)) continue;
      var hit = lookup(v);
      if (hit !== null) el.setAttribute(a, hit);
    }
  }

  function pass(root) {
    if (!root) return;
    if (root.nodeType === 1) {
      if (SKIP[root.tagName]) return;
      translateAttrs(root);
    }
    if (root.nodeType === 3) { translateTextNode(root); return; }
    var walker = document.createTreeWalker(root, 133 /* element|text */, null, false);
    var n = walker.nextNode();
    while (n) {
      if (n.nodeType === 1) translateAttrs(n);
      else translateTextNode(n);
      n = walker.nextNode();
    }
  }

  /* ---- language switch --------------------------------------------------- */
  function current() { return lang; }

  function set(next) {
    if (next !== 'zh' && next !== 'en') return;
    try { localStorage.setItem(LKEY, next); } catch (e) {}
    /* flush the run first: the reload must not cost the player a quarter */
    try { if (window.Save && window.Save.save) window.Save.save(); } catch (e) {}
    lang = next;
    location.reload();
  }

  /* ---- settings modal ----------------------------------------------------
     The game had no settings panel; this is it. A gear sits in the top bar
     next to Help and opens the modal; the language choice lives inside, never
     as a floating corner button. */
  function openSettings() {
    var old = document.getElementById('i18n-settings');
    if (old) old.parentNode.removeChild(old);

    var wrap = document.createElement('div');
    wrap.id = 'i18n-settings';
    wrap.setAttribute('style', 'position:fixed;inset:0;z-index:9999;background:rgba(10,18,28,.62);display:flex;align-items:center;justify-content:center;padding:24px');

    var box = document.createElement('div');
    box.setAttribute('style', 'background:#fff;color:#16232f;max-width:460px;width:100%;border-radius:12px;padding:22px 24px;box-shadow:0 24px 60px rgba(0,0,0,.35);font:15px/1.6 -apple-system,"Segoe UI",Roboto,"Noto Sans SC",sans-serif');

    var h = document.createElement('div');
    h.setAttribute('style', 'font-size:19px;font-weight:700;margin-bottom:6px');
    h.textContent = lang === 'zh' ? '设置' : 'Settings';
    box.appendChild(h);

    var sub = document.createElement('div');
    sub.setAttribute('style', 'color:#5a6b7b;font-size:13px;margin-bottom:16px');
    sub.textContent = lang === 'zh' ? '语言 / Language —— 随时可切回英文对照原文' : 'Language / 语言 — switch back to English at any time';
    box.appendChild(sub);

    function makeBtn(label, code, note) {
      var b = document.createElement('button');
      var on = lang === code;
      b.setAttribute('style', 'display:block;width:100%;text-align:left;margin:8px 0;padding:12px 14px;border-radius:9px;cursor:pointer;font:inherit;border:2px solid ' + (on ? '#1f6feb' : '#d5dee8') + ';background:' + (on ? '#eaf2ff' : '#fff') + ';color:#16232f');
      b.innerHTML = '<b>' + label + '</b>' + (on ? ' &nbsp;✓' : '') + '<div style="color:#5a6b7b;font-size:12.5px;margin-top:2px">' + note + '</div>';
      b.onclick = function () { if (on) { close(); return; } set(code); };
      return b;
    }

    box.appendChild(makeBtn(lang === 'zh' ? '简体中文（当前）' : '简体中文 Simplified Chinese', 'zh',
      lang === 'zh' ? '默认语言，界面与剧情全部为中文' : 'Full Simplified Chinese interface and story'));
    box.appendChild(makeBtn(lang === 'zh' ? 'English 英文' : 'English（当前）', 'en',
      lang === 'zh' ? '原文对照：适合核对术语或对照攻略' : 'Original English text, for comparison'));

    var tip = document.createElement('div');
    tip.setAttribute('style', 'margin-top:14px;padding-top:12px;border-top:1px solid #e6edf4;color:#5a6b7b;font-size:12.5px');
    tip.textContent = lang === 'zh'
      ? '切换语言会先自动存档再刷新页面，本局进度不会丢失。'
      : 'Switching saves the run first, then reloads. Your progress is kept.';
    box.appendChild(tip);

    var closeBtn = document.createElement('button');
    closeBtn.textContent = lang === 'zh' ? '关闭' : 'Close';
    closeBtn.setAttribute('style', 'margin-top:16px;padding:10px 20px;border-radius:9px;border:0;background:#16232f;color:#fff;cursor:pointer;font:inherit;float:right');
    closeBtn.onclick = close;
    box.appendChild(closeBtn);

    function close() { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }

    wrap.appendChild(box);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    document.body.appendChild(wrap);
  }

  /* Three property-screen toggles carry their label as a lowercase data key
     (data-g="t" > "sector"), so the dictionary cannot reach them without
     colliding with the same words used as data values elsewhere. Translate the
     three of them by hand, and only on the elements that carry data-g. */
  var CHIP_ZH = { none: '全部', sector: '板块', tier: '档次' };

  function localiseChips() {
    if (lang !== 'zh') return;
    var nodes = document.querySelectorAll('.toggle[data-g]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-g');
      var text = (nodes[i].textContent || '').trim().toLowerCase();
      var zh = CHIP_ZH[text];
      if (zh) nodes[i].textContent = zh;
    }
  }

  function addGear() {
    var act = document.querySelector('.tb-act');
    if (!act || document.getElementById('btn-settings')) return;
    var b = document.createElement('button');
    b.id = 'btn-settings';
    b.className = 'tb-help tb-settings';
    b.title = lang === 'zh' ? '设置：语言、说明' : 'Settings: language, about';
    b.innerHTML = '&#9881;';
    b.addEventListener('click', openSettings);
    var help = document.getElementById('btn-help');
    if (help && help.parentNode === act) act.insertBefore(b, help); else act.appendChild(b);
  }

  window.__I18N = { lang: current, set: set, t: TS, pass: pass, open: openSettings, dict: DICT };

  /* Run the static pass as soon as this file executes: it sits at the top of
     the bottom script block, so the whole document above it is parsed. */
  try {
    if (document.documentElement) document.documentElement.setAttribute('lang', lang === 'zh' ? 'zh-CN' : 'en');
    if (document.title) { var dt = lookup(document.title); if (dt) document.title = dt; }
    pass(document.body || document.documentElement);
    localiseChips();
  } catch (e) {}

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addGear);
  else addGear();
})();
