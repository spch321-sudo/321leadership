/* CPAR321（2026-11-09）：課程內容中英逐句並讀
   繁／简頁並讀英文、英文頁並讀繁體中文。作用在每一課的課文（部名、課名、開場、各段標題與內文、想更深的問答）。
   作法：讀另一語言的課程資料（data.xx.json），照同樣的版型組出另一語言的課文，兩邊依段落（section＋段號）
   用 LCS 配對；每一句主要句子（.sent）後面插入對應的譯句（.cps，灰色小字自成一行），依句長比例對齊。
   朗讀用課程資料、畫線用 .sent，並讀句都不會被讀到或畫到。設定存 localStorage cpar321（所有 321 App 共用）。 */
(function () {
  if (window.CPAR321) return;
  function LG() { return document.documentElement.getAttribute('data-lang') || (function () { try { return localStorage.getItem('l321_lang') || 'zh'; } catch (e) { return 'zh'; } })(); }
  function EN() { return LG() === 'en'; }
  function altL() { return EN() ? 'zh' : 'en'; }
  function altLang() { return EN() ? 'zh-Hant' : 'en'; }
  function ui() { return EN() ? 'en' : (LG() === 'zs' ? 'sc' : 'tc'); }
  var STR = {
    tc: { btn: '中英並讀', on: '開', off: '關', loading: '英文內容載入中…', fail: '英文內容載入失敗，請檢查網路' },
    sc: { btn: '中英并读', on: '开', off: '关', loading: '英文内容载入中…', fail: '英文内容载入失败，请检查网络' },
    en: { btn: 'Chinese parallel', on: 'On', off: 'Off', loading: 'Loading the Chinese text…', fail: 'Couldn’t load the Chinese text — check your connection' }
  };
  function T2(k) { return STR[ui()][k]; }
  function isOn() { try { return localStorage.getItem('cpar321') === '1'; } catch (e) { return false; } }
  function setOn(v) { try { localStorage.setItem('cpar321', v ? '1' : ''); } catch (e) { } }
  function chId() { var m = (location.hash || '').match(/^#\/course\/([^\/?]+)/); return m ? decodeURIComponent(m[1]) : null; }

  /* ── 另一語言資料 ── */
  var DATA = {}, loading = {}, failed = {};
  function load(a, cb) {
    if (DATA[a]) return cb(true);
    if (loading[a]) return; loading[a] = 1;
    fetch('data.' + a + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { DATA[a] = d; loading[a] = 0; failed[a] = 0; cb(true); })
      .catch(function () { loading[a] = 0; failed[a] = 1; cb(false); });
  }
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function secAttr(html, k) { return String(html || '').replace(/<p(\s[^>]*)?>/g, function (m) { return m.slice(0, -1) + ' data-sec="' + k + '">'; }); }
  /* 照 renderChapter 的結構組出另一語言的課文 */
  function altHtml(id) {
    var d = DATA[altL()], ch = d && d.chapters[id]; if (!ch) return null;
    var bank = d.deeperBank || {}, anc = ch.deeper || {};
    function deeper(ids) {
      var o = ''; (ids || []).forEach(function (x) {
        var it = bank[x]; if (!it) return;
        o += '<details class="deeper" data-deeper-id="' + x + '"><summary><span class="q">' + esc(it.q) + '</span></summary><div class="a"><p data-sec="deeper:' + x + '">' + esc(it.a) + '</p><div class="refs">' + esc(it.refs) + '</div></div></details>';
      });
      return o;
    }
    var h = '<div class="chhead"><div class="pn">' + esc(ch.partTitle) + '</div><h1>' + esc(ch.numFull) + '</h1><h2>' + esc(ch.title) + '</h2></div><div class="reader">';
    h += secAttr(ch.intro, 'intro') + deeper(anc.intro);
    ch.sections.forEach(function (s) { h += '<h2>' + esc(s.heading) + '</h2>' + secAttr(s.html, String(s.no)) + deeper(anc[String(s.no)]); });
    return h + '</div>';
  }

  /* ── 段落配對 ── */
  var SEL = 'h1,h2,h3,h4,p,li,blockquote,.pn,.q,.refs';
  var SKIP = '.cps,.cparbar,.cpar-st,.chtoolbar,.hl-hint,.hl-note,button,textarea,a.btn';
  function blocks(root) {
    var all = root.querySelectorAll(SEL), out = [];
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (e.closest(SKIP)) continue;
      var cd = e.closest('.card'); if (cd && cd.querySelector('textarea')) continue;
      var p = e.parentElement, nested = false;
      while (p && p !== root) { if (p.matches && p.matches(SEL)) { nested = true; break; } p = p.parentElement; }
      if (!nested) out.push(e);
    }
    return out;
  }
  function sig(e) {
    var dt = e.closest('details[data-deeper-id]');
    return e.tagName + '.' + (e.className || '').toString().split(/\s+/).filter(Boolean).sort().join('.') + '|' + (e.getAttribute('data-sec') || '') + '|' + (dt ? dt.getAttribute('data-deeper-id') : '') + '|' + (e.closest('.chhead') ? 'h' : '');
  }
  function lcs(a, b) {
    var n = a.length, m = b.length, i, j, Lm = [];
    for (i = 0; i <= n; i++) Lm.push(new Uint16Array(m + 1));
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) Lm[i][j] = a[i] === b[j] ? Lm[i + 1][j + 1] + 1 : Math.max(Lm[i + 1][j], Lm[i][j + 1]);
    var pairs = []; i = 0; j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { pairs.push([i, j]); i++; j++; } else if (Lm[i + 1][j] >= Lm[i][j + 1]) i++; else j++; }
    return pairs;
  }
  function txtOf(e) {
    var c = e.cloneNode(true), k = c.querySelectorAll('button,textarea,script,style,svg,.hl-note,.cps');
    for (var i = 0; i < k.length; i++) k[i].parentNode.removeChild(k[i]);
    return (c.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function pairInto(root, html) {
    if (!root || !html) return 0;
    unpair(root);
    var box = document.createElement('div'); box.innerHTML = html;
    var A = blocks(root), B = blocks(box), n = 0;
    if (!A.length || !B.length) return 0;
    lcs(A.map(sig), B.map(sig)).forEach(function (p) {
      var me = A[p[0]], t1 = txtOf(me), t2 = txtOf(B[p[1]]);
      if (!t2 || t1 === t2 || !/[A-Za-z一-鿿]/.test(t2)) return;
      n += sentPair(me, t2);
    });
    return n;
  }
  function unpair(root) { var o = root.querySelectorAll('.cps'); for (var i = 0; i < o.length; i++) o[i].parentNode.removeChild(o[i]); }

  /* ── 逐句 ── */
  var ZH_END = /[。！？；!?]+(?:[」』”’）)】〕》]*)/g, EN_END = /[.!?;](?:["”’)\]]*)(?=\s|$)/g;
  function splitSents(t, zh) {
    t = t.replace(/\s+/g, ' ').trim(); if (!t) return [];
    var re = zh ? /[^。！？；!?]+(?:[。！？；!?]+[」』”’）)】〕》]*)?/g : /[^.!?;]+(?:[.!?;]+["”’)\]]*)?(?=\s|$)|[^.!?;]+$/g;
    var out = (t.match(re) || [t]).map(function (x) { return x.trim(); }).filter(Boolean), merged = [];
    out.forEach(function (x) {
      if (merged.length && (x.replace(/[\s\p{P}]/gu, '').length < (zh ? 3 : 6))) merged[merged.length - 1] += (zh ? '' : ' ') + x;
      else merged.push(x);
    });
    return merged;
  }
  function plen(t, zh) { return Math.max(1, zh ? t.replace(/[\s\p{P}]/gu, '').length : t.replace(/\s+/g, ' ').length); }
  function lastText(el) { var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n, l = null; while ((n = w.nextNode())) l = n; return l; }
  function mainBounds(block, zh) {
    var re = zh ? ZH_END : EN_END, w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, null), node, out = [], acc = '';
    while ((node = w.nextNode())) {
      var pe = node.parentElement;
      if (pe && pe.closest('.cps,button,svg,textarea,.hl-note')) continue;
      var tx = node.nodeValue, m, pos = 0, unit = pe && pe.closest('.sent');
      if (unit && !block.contains(unit)) unit = null;
      re.lastIndex = 0;
      while ((m = re.exec(tx))) {
        var end = m.index + m[0].length;
        acc += tx.slice(pos, end); pos = end;
        out.push({ node: node, off: end, unit: unit, text: acc }); acc = '';
      }
      acc += tx.slice(pos);
      if (unit && acc.replace(/\s/g, '') && node === lastText(unit)) { out.push({ node: null, off: 0, unit: unit, text: acc }); acc = ''; }
    }
    if (acc.replace(/\s/g, '')) out.push({ node: null, off: 0, unit: null, text: acc, tail: true });
    var res = [];
    out.forEach(function (b) {
      var last = res[res.length - 1];
      if (last && b.unit && last.unit === b.unit) { last.text += b.text; return; }
      if (b.tail && last && !last.unit && !last.node) { last.text += b.text; return; }
      res.push(b);
    });
    return res;
  }
  function align(ma, al, zh) {
    var M = ma.map(function (t) { return plen(t, zh); }), A2 = al.map(function (t) { return plen(t, !zh); });
    var sm = M.reduce(function (a, b) { return a + b; }, 0), sa = A2.reduce(function (a, b) { return a + b; }, 0), r = sa / sm;
    var m = M.length, n = A2.length, INF = 1e9, Cc = [], Bk = [], i, j;
    for (i = 0; i <= m; i++) { Cc.push(new Float64Array(n + 1).fill(INF)); Bk.push(new Array(n + 1)); }
    Cc[0][0] = 0;
    var moves = [[1, 1, 0], [1, 2, .6], [2, 1, .6], [1, 3, 1.4], [3, 1, 1.4], [2, 2, 1], [1, 0, 3], [0, 1, 3]];
    for (i = 0; i <= m; i++) for (j = 0; j <= n; j++) {
      if (Cc[i][j] >= INF) continue;
      moves.forEach(function (mv) {
        var a = i + mv[0], b = j + mv[1]; if (a > m || b > n) return;
        var x = 0, y = 0, k; for (k = i; k < a; k++) x += M[k]; for (k = j; k < b; k++) y += A2[k];
        var c = Cc[i][j] + mv[2] + Math.abs(y - r * x) / Math.sqrt(r * x + y + 1);
        if (c < Cc[a][b]) { Cc[a][b] = c; Bk[a][b] = [i, j]; }
      });
    }
    var groups = []; i = m; j = n;
    while (i > 0 || j > 0) { var p = Bk[i][j]; if (!p) break; groups.unshift([p[0], i, p[1], j]); i = p[0]; j = p[1]; }
    return groups;
  }
  function mkSpan(t) { var d = document.createElement('span'); d.className = 'cps'; d.setAttribute('lang', altLang()); d.textContent = t; return d; }
  function sentPair(me, altText) {
    var zh = !EN(), bounds = mainBounds(me, zh), alts = splitSents(altText, !zh);
    if (!bounds.length || !alts.length) return 0;
    var groups = bounds.length === 1 ? [[0, 1, 0, alts.length]] : align(bounds.map(function (b) { return b.text; }), alts, zh);
    var ins = [], J = zh ? ' ' : '';
    groups.forEach(function (g) {
      var t = alts.slice(g[2], g[3]).join(J); if (!t) return;
      var at = g[1] > g[0] ? g[1] - 1 : Math.max(0, g[0] - 1);
      if (ins.length && ins[ins.length - 1][0] === at) ins[ins.length - 1][1] += J + t; else ins.push([at, t]);
    });
    for (var k = ins.length - 1; k >= 0; k--) {
      var b = bounds[ins[k][0]], sp = mkSpan(ins[k][1]);
      if (b.unit) b.unit.parentNode.insertBefore(sp, b.unit.nextSibling);
      else if (b.node) { var rest = b.node.splitText(b.off); rest.parentNode.insertBefore(sp, rest); }
      else me.appendChild(sp);
    }
    return ins.length;
  }

  /* ── 介面 ── */
  function css() {
    if (document.getElementById('cparCss')) return;
    var st = document.createElement('style'); st.id = 'cparCss';
    st.textContent = '.cps{display:block;margin:2px 0 8px;padding:1px 0 1px 9px;border-left:3px solid color-mix(in srgb,var(--accent) 40%,transparent);font-size:.88em;line-height:1.65;color:var(--ink-soft);font-weight:400;font-style:normal;letter-spacing:0;text-transform:none;text-align:left;text-indent:0}'
      + 'h1 .cps,h2 .cps,h3 .cps,summary .cps{font-size:.8em}.pn .cps,.refs .cps{border:0;padding:0;margin:1px 0 4px}.deeper summary .q .cps{margin-bottom:2px}'
      + '.cparbar{display:flex;justify-content:flex-end;margin:0 0 8px}'
      + '.cparbtn{border:1px solid var(--border-strong);background:var(--surface);color:var(--ink);border-radius:999px;padding:6px 14px;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}'
      + '.cparbtn.on{border-color:var(--accent);color:var(--accent)}.cpar-st{font-size:12.5px;color:var(--ink-soft);margin:0 0 8px;text-align:right}';
    document.head.appendChild(st);
  }
  function btnText() { var on = isOn(); return '🌐 ' + T2('btn') + (EN() ? ': ' : '：') + (on ? T2('on') : T2('off')); }
  function addBar(view) {
    var bar = view.querySelector('.cparbar');
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'cparbar';
      bar.innerHTML = '<button type="button" class="cparbtn" onclick="CPAR321.toggle()"></button>';
      var tb = view.querySelector('.chtoolbar');
      if (tb && tb.parentNode === view) view.insertBefore(bar, tb.nextSibling); else view.insertBefore(bar, view.firstChild);
    }
    var b = bar.querySelector('button'); b.textContent = btnText(); b.className = 'cparbtn' + (isOn() ? ' on' : '');
  }
  function status(view, msg) {
    var s = view.querySelector('.cpar-st');
    if (!msg) { if (s) s.parentNode.removeChild(s); return; }
    if (!s) { s = document.createElement('div'); s.className = 'cpar-st'; var bar = view.querySelector('.cparbar'); bar.parentNode.insertBefore(s, bar.nextSibling); }
    s.textContent = msg;
  }
  var seq = 0;
  function apply() {
    var view = document.getElementById('view'), id = chId();
    if (!view || !id || !view.querySelector('.reader')) return;
    css(); addBar(view);
    var reader = view;
    if (!isOn()) { unpair(reader); status(view, ''); return; }
    var a = altL(), my = ++seq, lg = LG();
    if (!DATA[a]) {
      status(view, failed[a] ? T2('fail') : T2('loading'));
      load(a, function (ok) { if (my !== seq || chId() !== id || LG() !== lg) return; if (ok) { status(view, ''); pairInto(reader, altHtml(id)); } else status(view, T2('fail')); });
      return;
    }
    status(view, '');
    pairInto(reader, altHtml(id));
  }
  /* 換頁（renderChapter 重畫 #view）後自動處理；只看 #view 的直接子節點變動，自己的插入不會再觸發 */
  var pend = 0;
  function sched() { if (pend) return; pend = setTimeout(function () { pend = 0; var v = document.getElementById('view'); if (v && v.querySelector('.reader') && !v.querySelector('.cparbar')) apply(); }, 0); }
  function boot() {
    var v = document.getElementById('view'); if (!v) return;
    new MutationObserver(sched).observe(v, { childList: true });
    sched();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.CPAR321 = {
    toggle: function () { setOn(!isOn()); apply(); },
    _pair: pairInto, _alt: altHtml, _load: load
  };
})();
