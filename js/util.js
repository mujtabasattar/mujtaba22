'use strict';
/* ---------- أدوات عامة ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => c != null && el.append(c.nodeType ? c : document.createTextNode(c)));
  return el;
}

class Icons {
  static p = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 5.3a3.4 3.4 0 0 1 0 6.4M18.5 14.9c1.6.8 2.7 2.5 3 5.1"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
    alert: '<path d="M12 3.5 2.8 19.5h18.4L12 3.5Z"/><path d="M12 10v4.5M12 17.2v.1"/>',
    pencil: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17l-1 3Z"/><path d="m14.5 7.5 3 3"/>',
    phone: '<path d="M5 4h3.5l1.7 4.4-2.2 1.4a11 11 0 0 0 5.2 5.2l1.4-2.2L19 14.5V18a2 2 0 0 1-2 2A13 13 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    back: '<path d="M9 5l7 7-7 7"/>',
    check: '<path d="m4.5 12.5 5 5 10-11"/>',
    logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    eyeoff: '<path d="M3 3l18 18"/><path d="M10 6a9 9 0 0 1 2-.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6.6 7.6A16 16 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.800-.3 4-.9"/><path d="M9.9 10a2.8 2.8 0 0 0 4 4"/>',
    undo: '<path d="M9 8 4.500 12.500 9 17"/><path d="M5 12.500h9a5 5 0 0 1 0 10"/>',
    trash: '<path d="M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13"/>',
    download: '<path d="M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14"/>'
  };
  static get(n, cls = '') {
    return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Icons.p[n] || ''}</svg>`;
  }
}

class Fmt {
  static _f = {};
  /* منسّق تاريخ بحسب لغة الواجهة (الطباعة تبقى بالعربية دائماً) */
  static fmt(k, o, ar = false) {
    const loc = ar || typeof I18n === 'undefined' ? 'ar-IQ-u-nu-latn' : I18n.LANGS[I18n.lang].loc, key = k + '|' + loc;
    if (!Fmt._f[key]) { try { Fmt._f[key] = new Intl.DateTimeFormat(loc, o); } catch (e) { Fmt._f[key] = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', o); } }
    return Fmt._f[key];
  }
  static when(ts) { return Fmt.fmt('dt', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ts)); }
  static whenAr(ts) { return Fmt.fmt('dt', { dateStyle: 'medium', timeStyle: 'short' }, true).format(new Date(ts)); }
  static today() { return Fmt.fmt('day', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()); }
  static duration(ms) {
    const m = Math.max(1, Math.round(ms / 60000));
    if (m < 60) return `${m} دقيقة`;
    const hh = Math.floor(m / 60), mm = m % 60;
    return mm ? `${hh} ساعة و${mm} دقيقة` : `${hh} ساعة`;
  }
  static key(s) {
    return String(s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, '');
  }
  static norm(s) {
    return String(s || '').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  }
}

/* أنواع الوكالات */
class Kind {
  static LABEL = { food: 'غذائية', flour: 'طحين' };
  static MILL = { gov: 'حكومية', private: 'أهلية' };
  static chips(a) {
    return (a.agencies || []).map(x => `<span class="kchip k-${x.kind}"><b>${Kind.LABEL[x.kind] || ''}</b><span dir="ltr">${esc(x.no)}</span></span>`).join('');
  }
}

class Phone {
  static list(p) { return String(p || '').split(/[\s,\/،]+/).filter(x => x.replace(/\D/g, '').length >= 5); }
  static tel(n) {
    let d = String(n).replace(/\D/g, '');
    if (/^7\d{9}$/.test(d)) d = '0' + d;
    return d;
  }
}

/* مستويات التقييم */
class Tier {
  static T = [
    { key: 'red', color: '#ff3b4e', label: 'ضعيف' },
    { key: 'orange', color: '#ff9a1f', label: 'دون المتوسط' },
    { key: 'green', color: '#2ddc82', label: 'جيد' },
    { key: 'blue', color: '#3da2ff', label: 'جيد جداً' },
    { key: 'purple', color: '#b84dff', label: 'ممتاز' }
  ];
  static clamp(v) { v = Math.round(Number(v)); return isNaN(v) ? 0 : Math.max(0, Math.min(100, v)); }
  static of(v) {
    v = Tier.clamp(v);
    return Tier.T[v <= 30 ? 0 : v <= 40 ? 1 : v <= 70 ? 2 : v <= 90 ? 3 : 4];
  }
}
