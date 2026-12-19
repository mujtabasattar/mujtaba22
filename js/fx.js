'use strict';
/* ---------- أيقونات إضافية ---------- */
Object.assign(Icons.p, {
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  mill: '<path d="M8.5 21 10 11h4l1.5 10"/><path d="M12 11V8.5"/><path d="M12 8.5 6 3.5M12 8.5l6-5M12 8.5 5 11.5M12 8.5l7 3"/><path d="M6.5 21h11"/>',
  wheat: '<path d="M12 21V8"/><path d="M12 8c-2.5 0-4-1.6-4-4 2.5 0 4 1.6 4 4Zm0 0c2.5 0 4-1.6 4-4-2.5 0-4 1.6-4 4ZM12 13c-2.5 0-4-1.6-4-4 2.5 0 4 1.6 4 4Zm0 0c2.5 0 4-1.6 4-4-2.5 0-4 1.6-4 4ZM12 18c-2.5 0-4-1.6-4-4 2.5 0 4 1.6 4 4Zm0 0c2.5 0 4-1.6 4-4-2.5 0-4 1.6-4 4Z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path d="M12 14.5v2.5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m8.8 12 2.2 2.2 4.4-4.4"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'
});

/* ---------- أصوات خفيفة (مولّدة بالمتصفح، بلا ملفات) ---------- */
class Sound {
  static on = (() => { try { return localStorage.getItem('maysan.sound') !== '0'; } catch (e) { return true; } })();
  static ctx = null; static master = null; static last = {};

  static ac() {
    if (!Sound.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      try { Sound.ctx = new C(); } catch (e) { return null; }
    }
    if (Sound.ctx.state === 'suspended') Sound.ctx.resume().catch(() => {});
    return Sound.ctx;
  }
  static set(b) { Sound.on = b; try { localStorage.setItem('maysan.sound', b ? '1' : '0'); } catch (e) {} }
  static out(c) {
    if (!Sound.master) {
      Sound.master = c.createGain(); Sound.master.gain.value = .85;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      Sound.master.connect(lp); lp.connect(c.destination);
    }
    return Sound.master;
  }
  static tone(c, { f = 600, f2 = 0, t = 0, d = .12, type = 'sine', g = .05 }) {
    const o = c.createOscillator(), v = c.createGain(), t0 = c.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(g, t0 + .012); v.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    o.connect(v); v.connect(Sound.out(c)); o.start(t0); o.stop(t0 + d + .03);
  }
  static noise(c, { t = 0, d = .26, g = .045, f = 2600, f2 = 320 }) {
    const n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), bp = c.createBiquadFilter(), v = c.createGain(), t0 = c.currentTime + t;
    s.buffer = b; bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.setValueAtTime(f, t0); bp.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    v.gain.setValueAtTime(0.0001, t0); v.gain.exponentialRampToValueAtTime(g, t0 + .03); v.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    s.connect(bp); bp.connect(v); v.connect(Sound.out(c)); s.start(t0); s.stop(t0 + d + .02);
  }
  static play(name) {
    if (!Sound.on) return;
    const now = performance.now();
    if (now - (Sound.last[name] || 0) < 60) return; Sound.last[name] = now;
    const c = Sound.ac(); if (!c) return;
    const T = (o) => Sound.tone(c, o), N = (o) => Sound.noise(c, o);
    const S = {
      tap: () => T({ f: 1500, f2: 950, d: .045, type: 'triangle', g: .018 }),
      nav: () => T({ f: 720, f2: 1080, d: .08, g: .03 }),
      pop: () => { T({ f: 420, f2: 780, d: .09, g: .032 }); },
      close: () => T({ f: 700, f2: 380, d: .08, g: .022 }),
      add: () => { T({ f: 660, d: .12, type: 'triangle', g: .045 }); T({ f: 990, t: .08, d: .16, type: 'triangle', g: .04 }); T({ f: 1320, t: .15, d: .2, g: .025 }); },
      ok: () => { T({ f: 880, d: .1, g: .035 }); T({ f: 1175, t: .07, d: .18, g: .035 }); },
      del: () => { N({ d: .3, g: .05 }); T({ f: 520, f2: 150, d: .24, g: .03 }); },
      error: () => { T({ f: 330, d: .12, type: 'triangle', g: .04 }); T({ f: 247, t: .11, d: .2, type: 'triangle', g: .04 }); },
      lock: () => { T({ f: 190, f2: 120, d: .16, g: .06 }); T({ f: 1600, d: .03, type: 'square', g: .008 }); },
      day: () => { T({ f: 600, f2: 1250, d: .18, g: .035 }); T({ f: 1500, t: .12, d: .14, g: .018 }); },
      night: () => { T({ f: 1100, f2: 520, d: .22, g: .035 }); T({ f: 330, t: .12, d: .2, g: .02 }); },
      toggle: () => T({ f: 880, f2: 1320, d: .07, g: .028 }),
      success: () => [523, 659, 784, 1046].forEach((f, i) => T({ f, t: i * .07, d: .28, g: .032 }))
    };
    try { (S[name] || S.tap)(); } catch (e) {}
  }
}

/* ---------- حركات الواجهة ---------- */
class Fx {
  static get calm() { return reduceMotion(); }
  /* عدّاد يتصاعد من الصفر */
  static count(root) {
    $$('[data-count]', root).forEach(el => {
      const to = +el.dataset.count || 0;
      if (Fx.calm || !to) { el.textContent = to; return; }
      const t0 = performance.now() + 120, ms = 900 + Math.min(700, to * 2);
      el.textContent = '0';
      const step = n => { const k = Math.max(0, Math.min(1, (n - t0) / ms)), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }
  /* ظهور متتابع للعناصر */
  static stagger(root, sel = ':scope > *', max = 18) {
    if (Fx.calm || !root) return;
    $$(sel, root).slice(0, max).forEach((el, i) => {
      el.style.setProperty('--i', i); el.classList.remove('rise'); void el.offsetWidth; el.classList.add('rise');
      el.addEventListener('animationend', () => el.classList.remove('rise'), { once: true });
    });
  }
  /* خروج عنصر بانطواء ناعم قبل حذفه */
  static out(el) {
    return new Promise(res => {
      if (Fx.calm || !el || !el.animate) return res();
      const cs = getComputedStyle(el), hgt = el.offsetHeight;
      el.style.overflow = 'hidden'; el.style.pointerEvents = 'none';
      const a = el.animate([
        { opacity: 1, transform: 'none', height: hgt + 'px', paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, filter: 'blur(0)' },
        { opacity: .4, transform: 'scale(.94) translateY(-4px)', height: hgt + 'px', offset: .45, filter: 'blur(1px)' },
        { opacity: 0, transform: 'scale(.86) translateY(-8px)', height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', borderWidth: '0px', filter: 'blur(3px)' }
      ], { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)' });
      a.onfinish = () => res(); a.oncancel = () => res();
    });
  }
  /* ظهور عنصر جديد مع وميض */
  static pop(el) {
    if (!el) return;
    el.classList.add('fx-new'); setTimeout(() => el.classList.remove('fx-new'), 1600);
    if (Fx.calm || !el.animate) return;
    el.animate([{ opacity: 0, transform: 'scale(.85) translateY(10px)' }, { opacity: 1, transform: 'scale(1.03)', offset: .6 }, { opacity: 1, transform: 'none' }],
      { duration: 560, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
  }
  static shake(el) {
    if (Fx.calm || !el || !el.animate) return;
    el.animate([{ transform: 'none' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 380 });
  }
  /* تموّج عند الضغط */
  static ripple(e) {
    const t = e.target.closest && e.target.closest('.btn,.tile,.chip,.seg-b,.icon-btn,.b-btn,.vrow .visit,.srow,.mrow');
    if (!t || t.disabled || Fx.calm) return;
    const r = t.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2;
    const sp = document.createElement('span'); sp.className = 'rpl';
    sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    t.append(sp); setTimeout(() => sp.remove(), 650);
  }
  /* تبديل الوضع بدائرة تنتشر من مكان الضغط */
  static reveal(fn, x = innerWidth / 2, y = 0) {
    const html = document.documentElement;
    if (Fx.calm || !document.startViewTransition) {
      html.classList.add('theme-anim'); fn(); setTimeout(() => html.classList.remove('theme-anim'), 650); return;
    }
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(fn);
    vt.ready.then(() => html.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 700, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  }
}

/* ---------- الوضع النهاري / الليلي ---------- */
class Theme {
  static get cur() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
  static apply(t) {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('maysan.theme', t); } catch (e) {}
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#eef6f4' : '#04151a';
  }
  static toggle(ev) {
    const next = Theme.cur === 'light' ? 'dark' : 'light';
    const b = ev && ev.currentTarget && ev.currentTarget.getBoundingClientRect ? ev.currentTarget.getBoundingClientRect() : null;
    Sound.play(next === 'light' ? 'day' : 'night');
    Fx.reveal(() => { Theme.apply(next); window.app && app.brand && app.brand.paintTheme(); }, b ? b.left + b.width / 2 : innerWidth / 2, b ? b.top + b.height / 2 : 0);
  }
}

/* ---------- قفل التعديل: كل تعديل يتم فقط من لوحة التحكم ---------- */
class Lock {
  static get open() { return sessionStorage.getItem('maysan.admin') === '1'; }
  static need() {
    if (Lock.open) return true;
    Sound.play('lock');
    Toast.show('التعديل متاح فقط من لوحة التحكم', 'lock');
    return false;
  }
}

/* ---------- الشريط العلوي: اسم الدائرة واللغة والوضع والصوت ---------- */
class BrandBar {
  constructor(app) {
    this.app = app; this.el = $('#brand');
    this.el.addEventListener('click', e => this.click(e));
    addEventListener('pointerdown', e => { if (this.menu && !this.menu.hidden && !e.target.closest('.b-lang')) this.closeMenu(); });
    this.build();
  }
  build() {
    const L = I18n.LANGS;
    this.el.innerHTML = `
      <span class="b-logo"><img src="icons/ministry-logo.png" alt="" width="40" height="40"></span>
      <div class="b-txt"><small>وزارة التجارة</small><strong>دائرة الرقابة التجارية والمالية</strong><span>فرع ميسان</span></div>
      <div class="b-ctl">
        <div class="b-lang">
          <button type="button" class="b-btn" data-b="lang" aria-label="اللغة" aria-haspopup="true" aria-expanded="false">${Icons.get('globe')}<b data-noi18n>${L[I18n.lang].short}</b></button>
          <div class="b-menu" role="menu" hidden>${Object.entries(L).map(([k, x]) => `<button type="button" role="menuitemradio" aria-checked="${k === I18n.lang}" data-l="${k}" class="${k === I18n.lang ? 'on' : ''}" data-noi18n><b>${x.short}</b>${x.name}</button>`).join('')}</div>
        </div>
        <button type="button" class="b-btn theme-btn" data-b="theme" aria-label="الوضع النهاري أو الليلي"><span class="sm">${Icons.get('sun', 's')}${Icons.get('moon', 'm')}</span></button>
        <button type="button" class="b-btn" data-b="sound" aria-label="تشغيل أو كتم الأصوات"></button>
      </div>`;
    this.menu = $('.b-menu', this.el);
    this.paintSound(); this.paintTheme();
  }
  paintSound() { const b = $('[data-b=sound]', this.el); b.innerHTML = Icons.get(Sound.on ? 'sound' : 'mute'); b.classList.toggle('off', !Sound.on); }
  paintTheme() { $('[data-b=theme]', this.el).classList.toggle('is-light', Theme.cur === 'light'); }
  closeMenu() { this.menu.hidden = true; $('[data-b=lang]', this.el).setAttribute('aria-expanded', 'false'); }
  click(e) {
    const l = e.target.closest('[data-l]');
    if (l) { this.closeMenu(); if (l.dataset.l !== I18n.lang) this.app.setLang(l.dataset.l); return; }
    const b = e.target.closest('[data-b]'); if (!b) return;
    if (b.dataset.b === 'lang') {
      const open = this.menu.hidden; this.menu.hidden = !open; b.setAttribute('aria-expanded', String(open));
      if (open) { Sound.play('pop'); Fx.stagger(this.menu); }
    } else if (b.dataset.b === 'theme') Theme.toggle({ currentTarget: b });
    else if (b.dataset.b === 'sound') { Sound.set(!Sound.on); this.paintSound(); Sound.play('toggle'); Toast.show(Sound.on ? 'تم تشغيل الأصوات' : 'تم كتم الأصوات'); }
  }
}
