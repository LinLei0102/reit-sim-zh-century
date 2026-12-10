/* ============================================================================
   mod-chronicle.js — 「百年长局」编年史：故事页底部的那一份年表
   ----------------------------------------------------------------------------
   一百年里发生的事太多，收件箱只记得最近几条。这里把 MOD 自己记下的里程碑
   （每轮危机、每个十年、每张时代牌、每一幕）按十年分组排出来，放在"交易室"
   故事页下面。数据只有 GameState.mod.chronicle，是一串 {y,q,k,t}。

   不改 journal.js：新面板是 #view-stories 里的独立节点，Journal 内部重绘
   （点案件、撤报价）不会把它擦掉；这里只负责填内容。
   ========================================================================== */
(function () {

  const t = (en, zh) => (window.__I18N && __I18N.lang && __I18N.lang() === 'en') ? en : zh;
  const G = () => window.GameState || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const KIND = {
    crisis: () => t('crisis', '危机'),
    decade: () => t('decade', '十年'),
    era: () => t('era', '时代'),
    act: () => t('act', '第二幕'),
    start: () => t('start', '起点'),
    end: () => t('end', '终局'),
  };

  function entries() {
    const g = G();
    return (g.mod && Array.isArray(g.mod.chronicle)) ? g.mod.chronicle : [];
  }

  function bodyHTML() {
    const list = entries().slice().sort((a, b) => (a.y - b.y) || ((a.q || 0) - (b.q || 0)));
    if (!list.length) return '<p class="sml-note">' + t('Nothing written yet. The first decade will fill this in.', '还没有条目。第一个十年会把它填上。') + '</p>';
    let out = '', cur = null;
    list.forEach(e => {
      const dec = Math.max(1, Math.ceil(e.y / 10));
      if (dec !== cur) {
        if (cur !== null) out += '</div>';
        cur = dec;
        const a = (dec - 1) * 10 + 1, b = dec * 10;
        out += '<div class="mod-chr-dec"><div class="mod-chr-h">' +
               esc(t('Decade ' + dec + '  ·  Year ' + a + '–' + b, '第 ' + dec + ' 个十年 · 第 ' + a + '–' + b + ' 年')) +
               '</div>';
      }
      const k = (KIND[e.k] || (() => e.k))();
      out += '<div class="mod-chr-row" data-y="' + e.y + '" data-q="' + (e.q || 1) + '">' +
             '<b>Y' + e.y + '</b><span>' + esc(k) + '</span>' + esc(e.t) +
             '<i class="mod-chr-go">' + t('open', '回看') + '</i></div>';
    });
    if (cur !== null) out += '</div>';
    return out;
  }

  const CSS = '#mod-chronicle .mod-chr-h{font-weight:600;font-size:11.5px;letter-spacing:.05em;color:#6b7b8b;margin:12px 0 4px;text-transform:uppercase}' +
              '#mod-chronicle .mod-chr-h:first-child{margin-top:0}' +
              '#mod-chronicle .mod-chr-row{display:flex;gap:10px;align-items:baseline;font-size:12.5px;line-height:1.6;padding:3px 0;border-bottom:1px dashed rgba(0,0,0,.07)}' +
              '#mod-chronicle .mod-chr-row b{min-width:38px;color:#8a6d1f;font-variant-numeric:tabular-nums;font-weight:600}' +
              '#mod-chronicle .mod-chr-row span{min-width:46px;color:#6b7b8b;font-size:11.5px;letter-spacing:.02em}' +
              '#mod-chronicle .mod-chr-row:last-child{border-bottom:0}' +
              '#mod-chronicle .mod-chr-row{cursor:pointer}' +
              '#mod-chronicle .mod-chr-row:hover{background:rgba(31,111,235,.05)}' +
              '#mod-chronicle .mod-chr-go{margin-left:auto;font-style:normal;font-size:11px;color:#9aa7b3;opacity:0;transition:opacity .12s}' +
              '#mod-chronicle .mod-chr-row:hover .mod-chr-go{opacity:1}';

  function injectStyle() {
    if (document.getElementById('mod-chr-style')) return;
    const st = document.createElement('style');
    st.id = 'mod-chr-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function ensurePanel() {
    injectStyle();                     // 面板也可能直接写在 index.html 里，样式必须单独注入
    const view = document.getElementById('view-stories');
    if (!view) return null;
    let p = document.getElementById('mod-chronicle-panel');
    if (p) return p;
    p = document.createElement('div');
    p.id = 'mod-chronicle-panel';
    p.className = 'panel';
    p.innerHTML = '<div class="panel-header"><span class="panel-title">' +
      t('The century, year by year', '百年编年史') +
      '</span><span class="sml-note">' + t('every crisis, every decade, every act', '每轮危机、每个十年、每一幕') + '</span></div>' +
      '<div class="panel-body" id="mod-chronicle"></div>';
    const anchor = view.querySelector('.panel');
    if (anchor && anchor.parentNode === view) view.insertBefore(p, anchor.nextSibling); else view.appendChild(p);
    return p;
  }

  /* 点一行 → 回到那一季：把当季的收件箱条目摊开。收件箱被裁掉的旧季度，
     就退回"这一年的年表 + 说明"，绝不会点到空白。 */
  function quarterModal(y, q) {
    try {
      const turn = (y - 1) * 4 + (q || 1);
      const items = ((G().inbox && G().inbox.items) || []).filter(i => i && i.turn === turn);
      const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
      const head = t('Year ' + y + ' · Q' + (q || 1), '第 ' + y + ' 年 · Q' + (q || 1));
      let body = '';
      if (items.length) {
        body += '<div style="font-size:12px;color:#5a6b7b;margin-bottom:6px">' +
                t(items.length + ' item(s) kept from that quarter.', '这一季留下了 ' + items.length + ' 条记录。') + '</div>';
        items.slice(0, 14).forEach(i => {
          const k = i.kind ? String(i.kind) : '';
          const title = strip(i.title || '');
          const detail = strip(i.detail || i.body || '').slice(0, 160);
          body += '<div style="padding:5px 0;border-bottom:1px dashed rgba(0,0,0,.08)">' +
                  '<b style="font-size:13px">' + esc(title || k) + '</b>' +
                  (detail ? '<div style="font-size:12px;color:#5a6b7b;margin-top:2px">' + esc(detail) + '</div>' : '') + '</div>';
        });
      } else {
        body += '<div style="font-size:12.5px;color:#5a6b7b">' +
                t('The inbox only keeps the last few years. What is left from that year is on the ledger:', '收件箱只留最近几年。那一年留下的只有年表这几行：') +
                '</div>';
      }
      const yearRows = entries().filter(e => e.y === y);
      if (yearRows.length) {
        body += '<div style="margin-top:10px;font-size:11.5px;color:#8a6d1f;letter-spacing:.04em">' +
                t('That year on the ledger', '那一年在年表上') + '</div>';
        yearRows.forEach(e => {
          body += '<div style="font-size:12.5px;padding:2px 0">· Y' + e.y + 'Q' + (e.q || 1) + ' ' + esc(String(e.t).replace(/<[^>]+>/g, '')) + '</div>';
        });
      }
      if (window.UI && UI.showModal) UI.showModal(head, body, []);   // showModal 自己会补一个"关闭"
    } catch (e) {}
  }

  function render() {
    try {
      if (!ensurePanel()) return;
      const box = document.getElementById('mod-chronicle');
      if (box) {
        box.innerHTML = bodyHTML();
        box.onclick = function (ev) {
          const row = ev.target && ev.target.closest ? ev.target.closest('.mod-chr-row') : null;
          if (!row || !row.dataset) return;
          quarterModal(Number(row.dataset.y), Number(row.dataset.q));
        };
      }
    } catch (e) {}
  }

  function install() {
    try {
      if (window.Journal && typeof Journal.render === 'function' && !Journal.render.__modChr) {
        const orig = Journal.render;
        const wrapped = function () { const r = orig.apply(this, arguments); try { render(); } catch (e) {} return r; };
        wrapped.__modChr = true;
        Journal.render = wrapped;
      }
      // 切到故事页时刷新一次（顶栏 tab 的 click 处理器在 index.html 里）
      document.addEventListener('click', function (e) {
        const b = e.target && e.target.closest && e.target.closest('.tb-tab');
        if (b && b.dataset && b.dataset.view === 'stories') setTimeout(render, 80);
      });
      setTimeout(render, 500);
    } catch (e) {}
  }

  window.Chronicle = { install: install, render: render, bodyHTML: bodyHTML, entries: entries };
})();
