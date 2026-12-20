'use strict';
/* ---------- اللغات: العربية (الأصل) والإنكليزية والكردية ----------
   النصوص تُكتب بالعربية في الكود، وتُترجم تلقائياً عند عرضها بحسب اللغة المختارة.
   الطباعة والاستمارات الرسمية المطبوعة تبقى بالعربية. */
class I18n {
  static LANGS = {
    ar: { dir: 'rtl', html: 'ar', name: 'العربية', short: 'ع', loc: 'ar-IQ-u-nu-latn' },
    en: { dir: 'ltr', html: 'en', name: 'English', short: 'EN', loc: 'en-GB' },
    ku: { dir: 'rtl', html: 'ckb', name: 'کوردی', short: 'کو', loc: 'ckb-IQ-u-nu-latn' }
  };
  static lang = (() => { try { const l = localStorage.getItem('maysan.lang'); return l && I18n.LANGS[l] ? l : 'ar'; } catch (e) { return 'ar'; } })();
  static D = new Map();   /* النص العربي ← [إنكليزي، كردي] */
  static P = [];          /* [نمط، إنكليزي، كردي] للنصوص التي فيها أرقام أو أسماء */
  static AR = /[\u0600-\u06FF]/;
  static SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);
  static ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

  static add(obj) { for (const [k, v] of Object.entries(obj)) I18n.D.set(k, v); }
  static pat(list) { I18n.P.push(...list); }

  static t(s) { return I18n.tr(s); }
  static tr(s) {
    if (I18n.lang === 'ar' || !s || !I18n.AR.test(s)) return s;
    const core = s.trim(); if (!core) return s;
    const r = I18n.core(core);
    if (r == null) return s;
    const lead = s.slice(0, s.indexOf(core)), trail = s.slice(s.indexOf(core) + core.length);
    return lead + r + trail;
  }
  static punct(p) { return I18n.lang === 'en' ? p.replace(/؟/g, '?').replace(/،/g, ',') : p; }
  static core(c, depth = 0) {
    const i = I18n.lang === 'en' ? 0 : 1;
    const d = I18n.D.get(c); if (d) return d[i];
    if (depth > 3) return null;
    for (const [re, ...out] of I18n.P) {
      const m = c.match(re);
      if (m) return out[i].replace(/\$(\d)/g, (_, n) => { const x = (m[+n] || '').trim(); return I18n.core(x, depth + 1) ?? x; });
    }
    for (const sep of [' - ', ' — ', '، ', ' / ', ' · ', ': ']) {
      if (!c.includes(sep)) continue;
      const parts = c.split(sep), tr = parts.map(p => I18n.core(p.trim(), depth + 1) ?? p.trim());
      if (tr.some((x, k) => x !== parts[k].trim())) return tr.join(sep === '، ' && i === 0 ? ', ' : sep);
    }
    const m = c.match(/^(.*?)\s*([:؟?.…!]+)$/);
    if (m && m[1]) { const r = I18n.core(m[1], depth + 1); if (r != null) return r + I18n.punct(m[2]); }
    const lp = c.match(/^([-–—•·]\s*)(.+)$/);
    if (lp) { const r = I18n.core(lp[2], depth + 1); if (r != null) return lp[1] + r; }
    const q = c.match(/^\((.+)\)$/);
    if (q) { const r = I18n.core(q[1], depth + 1); if (r != null) return '(' + r + ')'; }
    return null;
  }

  /* ترجمة شجرة عناصر */
  static apply(root) {
    if (I18n.lang === 'ar' || !root) return;
    if (root.nodeType === 3) { const p = root.parentNode; if (p && !I18n.blocked(p)) I18n.text(root); return; }
    if (root.nodeType !== 1 || I18n.blocked(root)) return;
    I18n.attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.nodeType === 1 && (I18n.SKIP.has(n.tagName) || n.hasAttribute('data-noi18n')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) I18n.text(n); else I18n.attrs(n); }
  }
  static blocked(el) { return !!(el.closest && el.closest('textarea,script,style,[data-noi18n]')); }
  static text(n) { const v = n.nodeValue; if (!I18n.AR.test(v)) return; const r = I18n.tr(v); if (r !== v) n.nodeValue = r; }
  static attrs(el) {
    for (const a of I18n.ATTRS) {
      const v = el.getAttribute(a);
      if (v && I18n.AR.test(v)) { const r = I18n.tr(v); if (r !== v) el.setAttribute(a, r); }
    }
  }
  static observe() {
    if (I18n.mo) return;
    I18n.mo = new MutationObserver(ms => {
      if (I18n.lang === 'ar') return;
      for (const m of ms) {
        if (m.type === 'attributes') { if (!I18n.blocked(m.target)) I18n.attrs(m.target); }
        else m.addedNodes.forEach(n => I18n.apply(n));
      }
    });
    I18n.mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: I18n.ATTRS });
  }
  static set(l) {
    if (!I18n.LANGS[l]) return;
    I18n.lang = l;
    try { localStorage.setItem('maysan.lang', l); } catch (e) {}
    I18n.doc();
  }
  static doc() {
    const L = I18n.LANGS[I18n.lang], h = document.documentElement;
    h.lang = L.html; h.dir = L.dir; h.dataset.lang = I18n.lang;
    document.title = I18n.t('قاعدة بيانات الوكلاء والمطاحن') + ' - ' + I18n.t('محافظة ميسان');
  }
}
