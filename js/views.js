'use strict';
/* ---------- الشاشات ---------- */
class View {
  constructor(app, params = []) { this.app = app; this.store = app.store; this.params = params; this.cleanups = []; }
  listen(target, ev, fn) { target.addEventListener(ev, fn); this.cleanups.push(() => target.removeEventListener(ev, fn)); }
  destroy() { this.cleanups.forEach(f => f()); }
  header(title, { back = null, actions = '' } = {}) {
    const el = h('header', { class: 'top' });
    el.innerHTML = `${back ? `<a class="icon-btn" href="${back}" aria-label="رجوع">${Icons.get('back')}</a>` : ''}<h1>${esc(title)}</h1><div class="top-actions">${actions}</div>`;
    return el;
  }
}

/* ===== شاشة البداية ===== */
class Splash {
  constructor(root) { this.root = root; }

  async run() {
    const el = h('div', { class: 'splash' });
    el.innerHTML = `<i class="orb o1"></i><i class="orb o2"></i><canvas></canvas><div class="splash-icon"><span class="ring"></span><span class="ring r2"></span><img src="icons/icon-512.png" alt="أيقونة التطبيق"></div>
      <div class="splash-sub"><img src="icons/ministry-logo.png" alt="" width="30" height="30"><span>دائرة الرقابة التجارية والمالية — فرع ميسان</span></div>`;
    document.body.append(el);
    let skipped = false;
    el.addEventListener('pointerdown', () => { skipped = true; });
    const ku = I18n.lang === 'ku';
    const fam = ku ? 'Tahoma, "Noto Sans Arabic", "Segoe UI", sans-serif' : '"Readex Pro", Tahoma, sans-serif';
    try { if (!ku) await document.fonts.load('700 40px "Readex Pro"', 'قاعدة'); } catch (e) {}
    const canvas = $('canvas', el), ctx = canvas.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = innerWidth, H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    const font = s => `700 ${s}px ${fam}`;
    const title = I18n.t('قاعدة بيانات الوكلاء والمطاحن'), sub = I18n.t('محافظة ميسان');
    let fs = Math.min(44, W * 0.1);
    ctx.font = font(fs);
    let lines = [title];
    if (ctx.measureText(title).width > W * 0.86) {
      const w = title.split(' '), half = Math.ceil(w.length / 2);
      lines = [w.slice(0, half).join(' '), w.slice(half).join(' ')];
    }
    lines.push(sub);
    while (Math.max(...lines.map(l => ctx.measureText(l).width)) > W * 0.86 && fs > 16) { fs -= 2; ctx.font = font(fs); }
    const y0 = H * 0.6, ys = lines.map((_, i) => y0 + i * fs * 1.45);
    const colors = lines.map((_, i) => i === lines.length - 1 ? '#F2B84B' : '#EEF8F6');
    const drawText = (c, alpha = 1) => {
      c.save(); c.globalAlpha = alpha; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = I18n.LANGS[I18n.lang].dir;
      lines.forEach((l, i) => { c.font = font(i === lines.length - 1 ? fs * .82 : fs); c.fillStyle = colors[i]; c.fillText(l, W / 2, ys[i]); });
      c.restore();
    };

    await sleep(skipped ? 0 : 1200);

    if (!reduceMotion() && !skipped) {
      const off = document.createElement('canvas'); off.width = W; off.height = H;
      const oc = off.getContext('2d', { willReadFrequently: true });
      drawText(oc);
      const img = oc.getImageData(0, 0, W, H).data;
      const step = W < 420 ? 3 : 4, pts = [];
      const lineOf = y => { let k = 0; ys.forEach((v, i) => { if (Math.abs(y - v) < Math.abs(y - ys[k])) k = i; }); return k; };
      for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
        if (img[(y * W + x) * 4 + 3] > 140) pts.push([x, y, lineOf(y)]);
      }
      const cx = W / 2, cy = H * 0.3;
      const ps = pts.map(([x, y, l]) => {
        const a = Math.random() * Math.PI * 2, r = Math.max(W, H) * (0.3 + Math.random() * 0.6);
        return { x0: cx + Math.cos(a) * r, y0: cy + Math.sin(a) * r, x, y, c: colors[l], d: Math.random() * 1000, t: 1100 + Math.random() * 900, sw: (Math.random() - .5) * 120 };
      });
      const t0 = performance.now(), total = 3000;
      await new Promise(done => {
        const frame = now => {
          const el2 = now - t0;
          ctx.clearRect(0, 0, W, H);
          const fade = Math.max(0, Math.min(1, (el2 - 2300) / 600));
          for (const p of ps) {
            const k = Math.max(0, Math.min(1, (el2 - p.d) / p.t));
            const e = 1 - Math.pow(1 - k, 4), sw = Math.sin(k * Math.PI) * p.sw;
            const x = p.x0 + (p.x - p.x0) * e + sw, y = p.y0 + (p.y - p.y0) * e;
            ctx.globalAlpha = (0.25 + 0.75 * k) * (1 - fade);
            ctx.fillStyle = p.c;
            ctx.fillRect(x, y, 2.4, 2.4);
          }
          ctx.globalAlpha = 1;
          if (fade > 0) drawText(ctx, fade);
          if (el2 < total && !skipped) requestAnimationFrame(frame); else done();
        };
        requestAnimationFrame(frame);
      });
      ctx.clearRect(0, 0, W, H); drawText(ctx);
    } else {
      drawText(ctx);
    }
    el.classList.add('done');
    await sleep(skipped ? 100 : 1000);
    el.classList.add('out');
    await sleep(500);
    el.remove();
  }
}

/* ===== المستخدم: الاسم الثلاثي يُطلب مرة واحدة فقط ===== */
class User {
  static KEY = 'maysan.user';
  static get name() { try { return localStorage.getItem(User.KEY) || ''; } catch (e) { return ''; } }
  static set(n) { try { localStorage.setItem(User.KEY, n); } catch (e) {} typeof Sync !== 'undefined' && Sync.touch(); }
  static clear() { try { localStorage.removeItem(User.KEY); } catch (e) {} }
  /* ثلاثة أسماء على الأقل، كل اسم حرفان أو أكثر */
  static valid(n) { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return w.length >= 3 && w.every(x => x.length >= 2); }
  static clean(n) { return String(n || '').trim().replace(/\s+/g, ' '); }
}

/* ===== تسجيل الدخول ===== */
class LoginView extends View {
  render() { return User.name ? this.pin() : this.nameStep(); }

  /* الخطوة الأولى (مرة واحدة): الاسم الثلاثي */
  nameStep() {
    const el = h('section', { class: 'login' });
    el.innerHTML = `
      <div class="login-card name-card">
        <img class="login-logo" src="icons/icon-192.png" alt="" width="84" height="84">
        <h1>مرحباً</h1>
        <p class="muted">قاعدة بيانات الوكلاء والمطاحن - محافظة ميسان</p>
        <form novalidate>
          <label class="field"><span>الاسم الثلاثي</span><input name="n" autocomplete="name" placeholder="مثال: علي حسين جاسم" required></label>
          <p class="muted name-hint">يُطلب الاسم مرة واحدة فقط على هذا الجهاز.</p>
          <p class="err" role="alert" hidden>اكتب اسمك الثلاثي (ثلاثة أسماء على الأقل)</p>
          <button class="btn primary wide" type="submit">متابعة</button>
        </form>
      </div>`;
    const form = $('form', el), err = $('.err', el), inp = form.n, card = $('.login-card', el);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = User.clean(inp.value);
      if (!User.valid(v)) { err.hidden = false; inp.classList.add('invalid'); Sound.play('error'); Fx.shake(card); inp.focus(); return; }
      User.set(v); Sound.play('success');
      card.classList.add('flip-out');
      setTimeout(() => this.app.go('#/login'), reduceMotion() ? 0 : 380);
    });
    inp.addEventListener('input', () => { err.hidden = true; inp.classList.remove('invalid'); });
    setTimeout(() => inp.focus({ preventScroll: true }), 500);
    return el;
  }

  pin() {
    const el = h('section', { class: 'login' });
    el.innerHTML = `
      <div class="login-card pin">
        <img class="login-logo" src="icons/icon-192.png" alt="" width="84" height="84">
        <p class="hi-line"><span>أهلاً بك</span> <b data-noi18n></b></p>
        <h1>أدخل الرمز</h1>
        <p class="muted">قاعدة بيانات الوكلاء والمطاحن - محافظة ميسان</p>
        <div class="dots" dir="ltr"><i></i><i></i><i></i><i></i></div>
        <p class="err" role="alert" hidden>الرمز غير صحيح</p>
        <div class="pad" dir="ltr">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}<span></span><button type="button" data-k="0">0</button><button type="button" data-k="del" aria-label="مسح" class="del">مسح</button></div>
      </div>`;
    $('.hi-line b', el).textContent = User.name;
    let code = '';
    const dots = $$('.dots i', el), err = $('.err', el), card = $('.login-card', el);
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < code.length));
    const press = k => {
      err.hidden = true;
      if (k === 'del') code = code.slice(0, -1);
      else if (code.length < 4) code += k;
      paint();
      if (code.length === 4) {
        const entered = code, left = Auth.lockLeft();
        if (left) { err.textContent = `محاولات كثيرة، انتظر ${Math.ceil(left / 1000)} ثانية`; err.hidden = false; code = ''; paint(); return; }
        Auth.checkPin(entered).then(ok => {
          if (ok) { Auth.ok(); card.classList.add('unlocked'); setTimeout(() => this.app.login(false), reduceMotion() ? 0 : 420); return; }
          Auth.fail(); Sound.play('error'); err.textContent = Auth.lockLeft() ? 'محاولات كثيرة، انتظر 30 ثانية' : 'الرمز غير صحيح';
          err.hidden = false; card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
          setTimeout(() => { code = ''; paint(); }, 350);
        });
      }
    };
    el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
    const key = e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    this.listen(document, 'keydown', key);
    return el;
  }
}

/* ===== الرئيسية ===== */
class HomeView extends View {
  render() {
    const s = this.store, el = h('section', { class: 'home' });
    const last = s.lastTrip;
    const kc = s.kindCounts(), mc = s.millCounts();
    const inProg = s.centers.map(c => ({ c, p: s.progress(c.no) })).filter(x => x.p.done > 0);
    const millDone = s.millNames.filter(n => s.millVisit(n)).length;
    const lb = +localStorage.getItem('maysan.lastBackup') || 0;
    const changed = s.violations.length || Object.keys(s.db.visits || {}).length || s.db.trips.length;
    const backupDue = changed && (!lb || Date.now() - lb > 7 * 864e5);
    const tile = (href, icon, label, extra = '') => `<a class="tile" href="${href}" ${extra}><span class="tile-ic">${Icons.get(icon)}</span><strong>${label}</strong></a>`;
    el.innerHTML = `
      <header class="hello">
        <span class="hello-av" aria-hidden="true"></span>
        <div><p class="hi-small">أهلاً بك</p><h1 class="hi-name" data-noi18n></h1><p class="muted">${esc(Fmt.today())}</p></div>
        <button class="icon-btn" data-act="logout" aria-label="تسجيل الخروج">${Icons.get('logout')}</button>
      </header>

      <h2 class="sec-h"><span>${Icons.get('users')}</span>الوكلاء</h2>
      <dl class="facts">
        <div><dt>الوكلاء</dt><dd data-count="${s.agents.length}">${s.agents.length}</dd></div>
        <div><dt>المراكز</dt><dd data-count="${s.centers.length}">${s.centers.length}</dd></div>
        <div><dt>المخالفات</dt><dd data-count="${s.violations.length}">${s.violations.length}</dd></div>
      </dl>
      <dl class="facts k3">
        <div><dt>وكلاء الغذائية</dt><dd data-count="${kc.food}">${kc.food}</dd></div>
        <div><dt>وكلاء الطحين</dt><dd data-count="${kc.flour}">${kc.flour}</dd></div>
        <div><dt>بوكالتين</dt><dd data-count="${kc.both}">${kc.both}</dd></div>
      </dl>

      <h2 class="sec-h"><span>${Icons.get('mill')}</span>المطاحن</h2>
      <a class="facts mills-facts" href="#/millsdb">
        <div><dt>المطاحن الحكومية</dt><dd data-count="${mc.gov}">${mc.gov}</dd></div>
        <div><dt>المطاحن الأهلية</dt><dd data-count="${mc.private}">${mc.private}</dd></div>
        <div><dt>مجموع المطاحن</dt><dd data-count="${mc.total}">${mc.total}</dd></div>
      </a>

      ${backupDue ? `<div class="backup-warn" role="alert"><span>${lb ? 'مضى أكثر من 7 أيام على آخر نسخة احتياطية.' : 'لا توجد نسخة احتياطية. بياناتك على هذا الجهاز فقط.'}</span><button type="button" class="btn primary" data-act="backup-now">${Icons.get('download')} حفظ الآن</button></div>` : ''}

      <a class="tile hero-tile" href="#/visits">
        <span class="tile-ic">${Icons.get('route')}</span>
        <span><strong>بدء زيارة ميدانية وكلاء أو مطاحن</strong><small>${inProg.length ? `لديك ${inProg.length} رحلة غير مكتملة` : millDone ? `تم تقييم ${millDone} من ${mc.total} مطحنة` : 'زيارة الوكلاء وتقييم المطاحن'}</small></span>
        <i class="hero-shine" aria-hidden="true"></i>
      </a>

      <h2 class="sec-h"><span>${Icons.get('lock')}</span>إدارة البيانات <small>لوحة التحكم فقط</small></h2>
      <div class="tiles t2 manage">
        <a class="tile mtile" href="#/admin/agents"><span class="tile-ic">${Icons.get('users')}</span><strong>إضافة أو حذف وكيل</strong><i class="lock-b">${Icons.get('lock')}</i></a>
        <a class="tile mtile" href="#/admin/mills"><span class="tile-ic">${Icons.get('mill')}</span><strong>إضافة أو حذف مطحنة</strong><i class="lock-b">${Icons.get('lock')}</i></a>
      </div>
      <a class="tile admin-tile" href="#/admin"><span class="tile-ic">${Icons.get('key')}</span><span><strong>لوحة التحكم</strong><small>كل التعديلات تتم من هنا فقط</small></span></a>

      <h2 class="sec-h"><span>${Icons.get('grid')}</span>الأقسام</h2>
      <div class="tiles">
        ${tile('#/agents', 'users', 'الوكلاء')}
        ${tile('#/millsdb', 'mill', 'المطاحن')}
        ${tile('#/violations', 'alert', 'المخالفات')}
        ${tile('#/trips', 'history', 'سجل الرحلات')}
        ${tile('#/stats', 'chart', 'إحصائيات')}
        ${tile('#/staff', 'badge', 'الموظفون')}
        ${tile('#/settings', 'gear', 'الإعدادات')}
        ${tile('#/settings', 'download', 'نسخة احتياطية', 'data-act="backup"')}
        ${tile('#/about', 'star', 'حول')}
      </div>
      ${last ? `<section class="last-trip"><h2 class="sec-h"><span>${Icons.get('history')}</span>آخر رحلة</h2><div class="lt-body"></div></section>` : ''}
      <button class="btn ghost install" hidden>${Icons.get('download')} تثبيت التطبيق على الجهاز</button>`;
    $('.hi-name', el).textContent = User.name || '';
    $('.hello-av', el).textContent = (User.name || '؟').trim().charAt(0);
    $('[data-act=logout]', el).addEventListener('click', () => this.app.logout());
    const doBackup = () => { Files.backup(this.store); Toast.show('تم حفظ النسخة الاحتياطية'); const w = $('.backup-warn', el); if (w) Fx.out(w).then(() => w.remove()); };
    $('[data-act=backup]', el).addEventListener('click', e => { e.preventDefault(); doBackup(); });
    const bn = $('[data-act=backup-now]', el); if (bn) bn.addEventListener('click', doBackup);
    if (last) {
      const t = Tier.of(last.score), b = $('.lt-body', el);
      b.innerHTML = `${Balloon.html(last.score, { size: 44 })}<div><strong></strong>
        <p class="muted">${Fmt.when(last.at)}</p><p>${last.violated ? `${last.violated} مخالفة من ${last.total} وكيل` : `لا مخالفات في ${last.total} وكيل`}</p><p class="muted">${t.label}</p></div>`;
      $('strong', b).textContent = this.store.centerName(last.center);
    }
    Fx.stagger($('.tiles:not(.manage)', el), ':scope > *', 12);
    const ib = $('.install', el);
    if (this.app.installEvent) ib.hidden = false;
    ib.addEventListener('click', () => this.app.install());
    return el;
  }
}
/* ===== نموذج الوكيل (عرض/تعديل/إضافة) ===== */
class AgentEditor {
  constructor(store, agent, { mode = 'view', onSave, onCancel, onDelete } = {}) {
    this.store = store; this.agent = agent; this.mode = mode; this.onSave = onSave; this.onCancel = onCancel; this.onDelete = onDelete;
    this.el = this.build();
  }

  build() {
    const a = this.agent, s = this.store;
    const el = this.el = h('div', { class: 'editor' });
    const phones = Phone.list(a.phone);
    el.innerHTML = `
      <div class="rating-box">
        <div class="gauge-slot"></div>
        <div class="rating-edit"><div class="inner">
          <label class="field"><span>تعديل التقييم</span>
            <input type="range" name="rating" min="0" max="100" step="1" value="${Tier.clamp(a.rating)}" class="slider"></label>
          <div class="range-legend"><i class="t-red"></i><i class="t-orange"></i><i class="t-green"></i><i class="t-blue"></i><i class="t-purple"></i></div>
        </div></div>
      </div>
      <label class="field"><span>اسم الوكيل</span><input name="name" value="${esc(a.name)}" autocomplete="off" required></label>
      <div class="field"><span>الوكالات</span><div class="ag-list"></div>
        <button type="button" class="btn ghost sm ag-add">${Icons.get('plus')} إضافة وكالة</button></div>
      <label class="field"><span>المركز</span><select name="center">${s.centers.map(c => `<option value="${c.no}" ${c.no === a.center ? 'selected' : ''}>${esc(c.name)} - ${c.no}</option>`).join('')}</select></label>
      <label class="field"><span>العنوان</span><input name="address" value="${esc(a.address)}" autocomplete="off"></label>
      <label class="field"><span>رقم الهاتف</span>
        <span class="phone-line"><input name="phone" value="${esc(a.phone)}" inputmode="tel" dir="ltr" autocomplete="off">
        <span class="calls">${phones.map(n => `<a class="call-btn" href="tel:${Phone.tel(n)}">${Icons.get('phone')} اتصال</a>`).join('')}</span></span></label>
      <div class="field"><span>موقع الوكيل</span><div class="loc-slot"></div></div>
      <label class="field"><span>ملاحظات عن الوكيل</span><textarea name="notes" rows="3" placeholder="${this.mode === 'view' ? '' : 'اكتب ملاحظاتك هنا'}">${esc(a.notes)}</textarea></label>
      <div class="editor-actions"></div>`;
    this.ags = (a.agencies || []).map(x => ({ ...x }));
    $('.ag-add', el).addEventListener('click', () => { this.ags.push({ no: '', kind: 'food' }); this.renderAgs(); const L = $$('.ag-no', el); L[L.length - 1].focus(); });
    this.attach = new Attach({ loc: a.loc || null }, { photoOn: false, locLabel: 'تسجيل موقع الوكيل الحالي' });
    $('.loc-slot', el).append(this.attach.el);
    this.gauge = new Gauge(a.rating);
    $('.gauge-slot', el).append(this.gauge.el);
    this.slider = $('[name=rating]', el);
    this.paintSlider();
    this.slider.addEventListener('input', () => { this.gauge.set(this.slider.value); this.paintSlider(); });
    this.setMode(this.mode);
    return el;
  }

  renderAgs() {
    const list = $('.ag-list', this.el), editing = this.mode !== 'view';
    list.innerHTML = '';
    if (!this.ags.length) list.innerHTML = '<p class="muted ag-empty">لا توجد وكالة مسجلة</p>';
    this.ags.forEach((x, i) => {
      const row = h('div', { class: `ag-row k-${x.kind}` });
      row.innerHTML = `<select class="ag-kind" aria-label="نوع الوكالة"><option value="food">غذائية</option><option value="flour">طحين</option></select>
        <input class="ag-no" dir="ltr" inputmode="numeric" aria-label="رقم الوكالة" placeholder="رقم الوكالة"><button type="button" class="icon-btn ag-del" aria-label="حذف الوكالة">${Icons.get('trash')}</button>`;
      const k = $('.ag-kind', row), n = $('.ag-no', row);
      k.value = x.kind; n.value = x.no; k.disabled = n.disabled = !editing;
      k.addEventListener('change', () => { x.kind = k.value; row.className = `ag-row k-${x.kind}`; });
      n.addEventListener('input', () => { x.no = n.value; });
      $('.ag-del', row).addEventListener('click', () => { this.ags.splice(i, 1); this.renderAgs(); });
      list.append(row);
    });
  }

  paintSlider() {
    const v = Tier.clamp(this.slider.value), t = Tier.of(v);
    this.slider.style.setProperty('--c', t.color);
    this.slider.style.setProperty('--p', v + '%');
  }

  setMode(mode) {
    this.mode = mode;
    const editing = mode !== 'view';
    this.el.classList.toggle('editing', editing);
    this.renderAgs();
    $$('input:not([type=range]):not(.ag-no),textarea,select:not(.ag-kind)', this.el).forEach(f => { f.disabled = !editing; });
    this.slider.disabled = !editing;
    const act = $('.editor-actions', this.el);
    act.innerHTML = '';
    if (editing) {
      act.append(
        h('button', { class: 'btn primary', type: 'button', onclick: () => this.save() }, mode === 'create' ? 'إضافة الوكيل' : 'حفظ التعديلات'),
        this.onCancel ? h('button', { class: 'btn ghost', type: 'button', onclick: () => this.cancel() }, 'إلغاء') : null,
        mode === 'edit' && this.onDelete ? h('button', { class: 'btn danger-soft', type: 'button', onclick: () => this.onDelete() }, 'حذف الوكيل') : null);
    }
    this.attach.setReadonly(!editing);
    $('.calls', this.el).hidden = editing;
  }

  cancel() {
    const a = this.agent;
    ['name', 'center', 'address', 'phone', 'notes'].forEach(k => { $(`[name=${k}]`, this.el).value = a[k] || ''; });
    this.ags = (a.agencies || []).map(x => ({ ...x })); this.renderAgs();
    this.attach.loc = a.loc || null;
    this.slider.value = Tier.clamp(a.rating); this.paintSlider(); this.gauge.set(a.rating);
    this.onCancel && this.onCancel();
  }

  read() {
    const g = n => $(`[name=${n}]`, this.el).value.trim();
    return { name: g('name'), agencies: this.ags.filter(x => x.no.trim()).map(x => ({ no: x.no.trim(), kind: x.kind })), center: g('center'), address: g('address'), phone: g('phone'), notes: g('notes'), rating: Tier.clamp(this.slider.value), loc: this.attach.loc };
  }

  save() {
    const d = this.read(), nameEl = $('[name=name]', this.el);
    if (!d.name) { nameEl.classList.add('invalid'); nameEl.focus(); Toast.show('اكتب اسم الوكيل أولاً', 'error'); return; }
    nameEl.classList.remove('invalid');
    this.onSave && this.onSave(d);
  }
}

/* نافذة تفاصيل الوكيل */
class AgentModal {
  /* admin: يُفتح من لوحة التحكم فقط، ويسمح بالتعديل والحذف */
  static open(app, id, { edit = false, admin = false } = {}) {
    const store = app.store, a = store.agent(id);
    if (!a) return;
    admin = admin && Lock.open;
    const wrap = h('div', { class: 'agent-modal' });
    const bar = h('div', { class: 'modal-bar' });
    const title = h('h2', {}, a.name);
    const pen = h('button', { class: 'icon-btn pen', 'aria-label': 'تعديل المعلومات', 'aria-pressed': 'false', html: Icons.get('pencil') });
    const prn = h('button', { class: 'icon-btn', 'aria-label': 'طباعة تقرير الوكيل', html: Icons.get('printer') });
    const close = h('button', { class: 'icon-btn', 'aria-label': 'إغلاق', html: Icons.get('close') });
    bar.append(title, prn, admin ? pen : h('span', { class: 'ro-tag', html: Icons.get('lock') + '<span>عرض فقط</span>' }), close);
    prn.addEventListener('click', async () => {
      const o = await Printer.ask({ single: true, forms: true });
      const ag = store.agent(id);
      if (o) Printer.dispatch(o, { title: 'تقرير الوكيل', subtitle: ag.name, rows: store.agentReport(ag), violDates: true, blank: FormSpec.blank(store, ag) });
    });
    const editor = new AgentEditor(store, a, {
      mode: 'view',
      onCancel: () => toggle(false),
      onDelete: async () => {
        const n = store.violations.filter(v => v.agentId === id).length;
        const ok = await Dialog.confirm({ title: 'حذف الوكيل؟', text: `سيُحذف "${a.name}"${n ? ` مع ${n} مخالفة مسجلة عليه` : ''}. لا يمكن التراجع.`, ok: 'حذف', danger: true });
        if (ok) { store.deleteAgent(id); Modal.closeAll(); Toast.show('تم حذف الوكيل', 'del'); }
      },
      onSave: d => {
        if (store.updateAgent(id, d) || !store.agent(id)) {
          Modal.closeAll(); Toast.show('دُمج مع وكيل آخر بنفس الاسم، وصار له وكالتان');
          return;
        }
        title.textContent = d.name;
        editor.agent = store.agent(id);
        toggle(false);
        editor.gauge.animateTo(d.rating, 900);
        Toast.show('تم حفظ التعديلات');
      }
    });
    const toggle = on => {
      editor.setMode(on ? 'edit' : 'view');
      pen.classList.toggle('on', on); pen.setAttribute('aria-pressed', on);
      if (on) setTimeout(() => $('[name=name]', editor.el).focus({ preventScroll: true }), 250);
    };
    pen.addEventListener('click', () => toggle(!editor.el.classList.contains('editing')));
    wrap.append(bar, editor.el);
    const m = Modal.open(wrap, { variant: 'sheet' });
    close.addEventListener('click', () => m.close());
    if (edit && admin) toggle(true);
    setTimeout(() => editor.gauge.animateTo(a.rating, 1600), 380);
  }
}

/* ===== قائمة الوكلاء ===== */
class AgentsView extends View {
  static PAGE = 30;

  render() {
    const s = this.store, el = h('section', { class: 'agents' });
    el.append(this.header('الوكلاء', { actions: `<a class="icon-btn" href="#/admin/agents" aria-label="إدارة الوكلاء من لوحة التحكم">${Icons.get('lock')}</a>` }));
    el.insertAdjacentHTML('beforeend', `
      <div class="filters">
        <label class="search">${Icons.get('search')}<input type="search" placeholder="ابحث بالاسم أو الهاتف أو رقم الوكالة" aria-label="بحث"></label>
        <div class="sel2">
          <label class="select"><select class="center-sel" aria-label="المركز"><option value="">كل المراكز</option>${s.centers.map(c => `<option value="${c.no}">${esc(c.name)} - ${c.no}</option>`).join('')}</select></label>
          <label class="select"><select class="sort-sel" aria-label="الترتيب"><option value="">الترتيب الأصلي</option><option value="hi">الأعلى تقييماً</option><option value="lo">الأقل تقييماً</option><option value="name">حسب الاسم</option></select></label>
        </div>
        <div class="chips" role="group" aria-label="فلترة بالتقييم">
          <button type="button" class="chip on" data-t="">الكل</button>
          <button type="button" class="chip" data-t="red"><i class="dot t-red"></i>0-30</button>
          <button type="button" class="chip" data-t="orange"><i class="dot t-orange"></i>31-40</button>
          <button type="button" class="chip" data-t="green"><i class="dot t-green"></i>41-70</button>
          <button type="button" class="chip" data-t="blue"><i class="dot t-blue"></i>71-90</button>
          <button type="button" class="chip" data-t="purple"><i class="dot t-purple"></i>91-100</button>
        </div>
      </div>
      <p class="count muted" aria-live="polite"></p>
      <div class="list"></div>
      <div class="sentinel"></div>`);
    this.list = $('.list', el); this.count = $('.count', el); this.q = $('input', el); this.sel = $('.center-sel', el); this.sortSel = $('.sort-sel', el); this.tier = '';
    const pref = this.app.pref; if (pref.center) this.sel.value = pref.center; if (pref.tier) this.tier = pref.tier; this.app.pref = {};
    $$('.chip', el).forEach(c => c.classList.toggle('on', c.dataset.t === this.tier));
    $('.chips', el).addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; this.tier = c.dataset.t; $$('.chip', el).forEach(x => x.classList.toggle('on', x === c)); this.apply(); });
    this.sortSel.addEventListener('change', () => this.apply());
    this.norm = new Map();
    s.agents.forEach(a => this.norm.set(a.id, AgentsView.hay(a)));
    let t;
    this.q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => this.apply(), 140); });
    this.sel.addEventListener('change', () => this.apply());
    this.io = new IntersectionObserver(es => { if (es[0].isIntersecting) this.more(); }, { rootMargin: '600px' });
    this.io.observe($('.sentinel', el));
    this.cleanups.push(() => this.io.disconnect());
    this.listen(s, 'change', () => this.refreshChanged());
    this.apply();
    return el;
  }

  static hay(a) { return Fmt.norm([a.name, a.address, a.phone, a.center, ...(a.agencies || []).map(x => x.no)].join(' ')); }

  apply() {
    const q = Fmt.norm(this.q.value).split(' ').filter(Boolean), c = this.sel.value;
    this.rows = this.store.agents.filter(a => (!c || a.center === c) && (!this.tier || Tier.of(a.rating).key === this.tier) && q.every(w => this.norm.get(a.id)?.includes(w) ?? Fmt.norm(a.name).includes(w)));
    const so = this.sortSel.value;
    if (so === 'hi') this.rows.sort((a, b) => b.rating - a.rating);
    else if (so === 'lo') this.rows.sort((a, b) => a.rating - b.rating);
    else if (so === 'name') this.rows.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    this.list.innerHTML = ''; this.shown = 0; this.open = null;
    this.count.textContent = `${this.rows.length} وكيل`;
    if (!this.rows.length) this.list.innerHTML = `<div class="empty"><p>لا توجد نتائج مطابقة.</p><p class="muted">جرّب كلمة أقصر أو اختر كل المراكز.</p></div>`;
    this.more();
  }

  more() {
    if (!this.rows || this.shown >= this.rows.length) return;
    const frag = document.createDocumentFragment();
    this.rows.slice(this.shown, this.shown + AgentsView.PAGE).forEach(a => frag.append(this.row(a)));
    const first = this.shown === 0;
    this.shown += AgentsView.PAGE;
    this.list.append(frag);
    if (first) Fx.stagger(this.list, ':scope > *', 12);
  }

  refreshChanged() {
    $$('.agent', this.list).forEach(r => {
      const a = this.store.agent(+r.dataset.id); if (!a) { r.remove(); return; }
      this.norm.set(a.id, AgentsView.hay(a));
      $('.kchips', r).innerHTML = Kind.chips(a);
      $('h3', r).textContent = a.name;
      Balloon.update($('.balloon', r), a.rating);
      $('.addr', r).textContent = a.address || 'لا يوجد عنوان';
      this.fillPhone(r, a);
    });
  }

  fillPhone(r, a) {
    const ps = Phone.list(a.phone), box = $('.phone-box', r);
    box.innerHTML = ps.length
      ? ps.map(n => `<div class="phone-item"><span class="phone-btn" dir="ltr">${esc(n)}</span><a class="call-pill" href="tel:${Phone.tel(n)}">${Icons.get('phone')} اتصال</a></div>`).join('')
      : `<span class="muted">لا يوجد رقم هاتف</span>`;
  }

  row(a) {
    const el = h('article', { class: 'agent', 'data-id': a.id });
    el.innerHTML = `
      <div class="agent-head">
        ${Balloon.html(a.rating, { size: 34 })}
        <h3></h3>
      </div>
      <div class="agent-body"><div class="inner">
        <p class="addr"></p><div class="kchips"></div><div class="phone-box"></div>
        <button type="button" class="btn sm agent-more">عرض كل التفاصيل</button>
      </div></div>`;
    $('h3', el).textContent = a.name;
    $('.addr', el).textContent = a.address || 'لا يوجد عنوان';
    $('.kchips', el).innerHTML = Kind.chips(a);
    this.fillPhone(el, a);
    /* لا توسّع ولا فتح بالضغط العشوائي: النافذة تُفتح بالزر فقط */
    $('.agent-more', el).addEventListener('click', () => AgentModal.open(this.app, a.id));
    return el;
  }
}

/* ===== إضافة وكيل ===== */
class AddAgentView extends View {
  render() {
    if (!Lock.open) { setTimeout(() => this.app.go('#/admin/agents'), 0); return h('div'); }
    const el = h('section', { class: 'add' });
    el.append(this.header('إضافة وكيل', { back: '#/admin/agents' }));
    const blank = { name: '', agencies: [{ no: '', kind: 'food' }], center: this.store.centers[0].no, address: '', phone: '', notes: '', rating: 50 };
    const ed = new AgentEditor(this.store, blank, {
      mode: 'create',
      onSave: d => {
        const a = this.store.addAgent(d);
        Toast.show('تمت إضافة الوكيل', 'add');
        this.app.go('#/admin/agents');
        setTimeout(() => AgentModal.open(this.app, a.id, { admin: true }), 350);
      }
    });
    el.append(ed.el);
    setTimeout(() => ed.gauge.animateTo(50, 1000), 250);
    return el;
  }
}

/* ===== الزيارات: اختيار المركز ===== */
class VisitsPickView extends View {
  render() {
    const s = this.store, el = h('section', { class: 'visits-pick' });
    el.append(this.header('زيارة ميدانية وكلاء أو مطاحن', { back: '#/home' }));
    const prog = s.centers.map(c => ({ c, p: s.progress(c.no) })).filter(x => x.p.done > 0);
    const mn = s.millNames, mp = mn.filter(n => s.millVisit(n)).length;
    el.insertAdjacentHTML('beforeend', `
      <div class="vtypes">
        <button type="button" class="tile vt" data-t="agents"><span class="tile-ic">${Icons.get('users')}</span><strong>وكلاء</strong><small>${prog.length ? 'رحلات غير مكتملة: ' + prog.length : 'زيارة وكلاء التموين'}</small></button>
        <button type="button" class="tile vt" data-t="mills"><span class="tile-ic">${Icons.get('mill')}</span><strong>مطاحن</strong><small>${mp ? 'تم تقييم ' + mp + ' من ' + mn.length : 'زيارة وتقييم المطاحن'}</small></button>
      </div>
      <button type="button" class="btn danger wide reset-reports">${Icons.get('trash')} مسح التقارير وإعادة الزيارات من جديد</button>
      <div class="agents-part" hidden>
      <div class="pick-card">
        <label class="field big"><span>اختر المركز</span>
          <span class="select"><select name="c"><option value="">- اختر مركز التموين -</option>
          ${s.centers.map(c => `<option value="${c.no}">${esc(c.name)} - ${c.no} (${s.agentsOf(c.no).length} وكيل)</option>`).join('')}</select></span></label>
        <button class="btn primary wide" disabled>التالي</button>
      </div>
      ${prog.length ? `<h2 class="sub">رحلات غير مكتملة</h2><div class="resume">${prog.map(x => `<a class="resume-item" href="#/visits/${x.c.no}"><span>${esc(x.c.name)}</span><small>${x.p.done} من ${x.p.total}</small></a>`).join('')}</div>` : ''}
      </div>`);
    const sel = $('select', el), btn = $('.pick-card .btn', el), part = $('.agents-part', el);
    $$('.vt', el).forEach(b => b.addEventListener('click', () => {
      if (b.dataset.t === 'mills') return this.app.go('#/mills');
      $$('.vt', el).forEach(x => x.classList.toggle('on', x === b)); part.hidden = false; Fx.stagger(part);
    }));
    sel.addEventListener('change', () => { btn.disabled = !sel.value; });
    btn.addEventListener('click', () => sel.value && this.app.go(`#/visits/${sel.value}`));
    $('.reset-reports', el).addEventListener('click', () => {
      const node = h('div', { class: 'dlg' }, h('h2', {}, 'مسح التقارير'), h('p', {}, 'تُمسح الزيارات المسجلة وتُرجع كأنها لم تتم، وتُحذف المخالفات المرتبطة بها. لا يمكن التراجع.'),
        h('div', { class: 'dlg-actions col' },
          ...[['agents', 'كل الوكلاء (كل المراكز)'], ['mills', 'كل المطاحن'], ['all', 'الكل: الوكلاء والمطاحن'], ['everything', 'حذف الكل نهائياً: كل الزيارات واللجان وسجل الرحلات']].map(([k, t]) =>
            h('button', { class: 'btn danger wide', onclick: async () => {
              m.close();
              const ok = await Dialog.confirm({ title: 'تأكيد المسح', text: t, ok: 'نعم، امسح', danger: true });
              if (!ok) return;
              let n = 0;
              if (k === 'everything') n = s.clearAllVisits({ history: true });
              else {
                if (k !== 'mills') n += s.resetVisits();
                if (k !== 'agents') n += s.resetMillVisits();
              }
              Sound.play('del'); Toast.show(n ? `تم مسح ${n} تقرير` : 'لا توجد تقارير لمسحها', 'del'); this.app.go(location.hash);
            } }, t)),
          h('button', { class: 'btn ghost wide', onclick: () => m.close() }, 'إلغاء')));
      const m = Modal.open(node, { variant: 'dialog' });
    });
    return el;
  }
}

/* ===== الزيارات: قائمة الوكلاء ===== */
class VisitsRunView extends View {
  render() {
    const s = this.store, center = this.params[0];
    if (!s.centers.some(c => c.no === center)) { setTimeout(() => this.app.go('#/visits'), 0); return h('div'); }
    this.center = center;
    const el = h('section', { class: 'visits-run' });
    el.append(this.header(s.centerName(center), { back: '#/visits', actions: `<button class="icon-btn" data-act="reset" aria-label="مسح تقارير هذا المركز">${Icons.get('trash')}</button><button class="icon-btn" data-act="print" aria-label="طباعة تقرير الزيارات">${Icons.get('printer')}</button>` }));
    this.printVisited = async () => {
      const rows = s.visitedRows(center);
      if (!rows.length) return Toast.show('لا توجد زيارات لطباعتها بعد', 'error');
      const o = await Printer.ask({ forms: true, onDelete: () => { s.clearCenter(center); this.app.go(location.hash); } });
      if (o) Printer.dispatch(o, { title: 'تقرير زيارة وكلاء التموين', subtitle: `مركز تموين ${s.centerName(center)} - ${center}`, rows });
    };
    $('[data-act=print]', el).addEventListener('click', this.printVisited);
    $('[data-act=reset]', el).addEventListener('click', async () => {
      if (!s.visitedRows(center).length) return Toast.show('لا توجد تقارير لمسحها', 'error');
      const ok = await Dialog.confirm({ title: 'مسح تقارير هذا المركز؟', text: `ستُرجع زيارات مركز ${s.centerName(center)} كأنها لم تتم، وتُحذف مخالفاتها. لا يمكن التراجع.`, ok: 'مسح', danger: true });
      if (!ok) return;
      const n = s.resetVisits(center); Sound.play('del'); Toast.show(`تم مسح ${n} تقرير`, 'del'); this.app.go(location.hash);
    });
    const kc = s.kindCounts(center);
    el.insertAdjacentHTML('beforeend', `
      <dl class="facts k3 sm"><div><dt>وكلاء الغذائية</dt><dd>${kc.food}</dd></div><div><dt>وكلاء الطحين</dt><dd>${kc.flour}</dd></div><div><dt>بوكالتين</dt><dd>${kc.both}</dd></div></dl>`);
    const com = s.committee(center);
    if (!com) {
      this.el = el;
      el.append(h('div', { class: 'com-box' }, h('h2', { class: 'sub' }, 'اختيار اللجنة'),
        h('p', { class: 'muted' }, 'اختر رئيس اللجنة والأعضاء قبل بدء زيارة الوكلاء.'),
        new CommitteeEditor(s, null, { ok: 'بدء الزيارات', onSave: (hd, ms) => { s.setCommittee(center, hd, ms); this.app.go(location.hash); } }).el));
      return el;
    }
    el.insertAdjacentHTML('beforeend', `<button class="com-sum" type="button"><span class="ic-w">${Icons.get('badge')}</span><span><strong>رئيس اللجنة: ${esc(com.head.name)}</strong><small>${com.members.length ? 'الأعضاء: ' + esc(com.members.map(m => m.name).join('، ')) : 'بدون أعضاء'}</small></span><span class="ic-w">${Icons.get('pencil')}</span></button>`);
    $('.com-sum', el).addEventListener('click', () => {
      const ed = new CommitteeEditor(s, com, { ok: 'حفظ اللجنة', onSave: (hd, ms) => { s.setCommittee(center, hd, ms); m.close(); this.app.go(location.hash); } });
      const m = Modal.open(h('div', { class: 'dlg' }, h('h2', {}, 'تعديل اللجنة'), ed.el), { variant: 'sheet' });
    });
    el.insertAdjacentHTML('beforeend', `
      <div class="progress"><div class="bar"><i></i></div><span class="ptxt"></span></div>
      <button class="btn print-all wide" hidden></button>
      <div class="list"></div>
      <div class="finish-wrap" hidden><button class="btn finish wide">تمت الزيارة</button></div>`);
    this.list = $('.list', el);
    s.agentsOf(center).forEach(a => this.list.append(this.row(a)));
    Fx.stagger(this.list, ':scope > *', 14);
    this.el = el;
    this.sync();
    return el;
  }

  row(a) {
    const r = h('article', { class: 'vrow', 'data-id': a.id });
    r.innerHTML = `<span class="bal"></span><div class="vmain"><h3></h3><div class="kchips sm">${Kind.chips(a)}</div><p class="muted"></p></div><div class="vact"></div>`;
    $('h3', r).textContent = a.name;
    $('p', r).textContent = a.address || '';
    this.paint(r, a);
    return r;
  }

  paint(r, a) {
    const v = this.store.visit(a.id), bal = $('.bal', r), act = $('.vact', r);
    r.classList.toggle('done', !!v);
    if (v) {
      bal.innerHTML = Balloon.html(100, { size: 38, visit: true });
      const bad = this.store.hasViolation(a.id);
      act.innerHTML = `<span class="done-tag ${bad ? 'bad' : ''}">${bad ? 'تمت - مخالفة' : 'تمت الزيارة'}</span><button class="icon-btn frm" aria-label="استمارة الزيارة">${Icons.get('sheet')}</button><button class="icon-btn undo" aria-label="تراجع عن الزيارة">${Icons.get('undo')}</button>`;
      $('.frm', act).addEventListener('click', () => Lock.open
        ? VisitForm.open(this.app, a, { form: v.form, edit: true, onSubmit: f => { this.store.updateVisitForm(a.id, f); Toast.show('تم حفظ التعديلات'); } })
        : VisitForm.open(this.app, a, { form: v.form, readonly: true }));
      $('.undo', act).addEventListener('click', async () => {
        if (!Lock.need()) return;
        const ok = await Dialog.confirm({ title: 'التراجع عن الزيارة؟', text: bad ? 'ستُحذف أيضاً المخالفة المسجلة في هذه الزيارة.' : 'سيعود الوكيل إلى قائمة غير المزارين.', ok: 'تراجع', danger: true });
        if (ok) { this.store.undoVisit(a.id); Sound.play('del'); this.paint(r, a); this.sync(); }
      });
    } else {
      bal.innerHTML = Balloon.html(a.rating, { size: 34 });
      act.innerHTML = `<button class="btn visit">تمت الزيارة</button>`;
      $('.visit', act).addEventListener('click', () => VisitForm.open(this.app, a, { onSubmit: f => this.submit(a, r, f) }));
    }
  }

  /* بعد حفظ الاستمارة: كل «كلا» تُدرج ضمن المخالفات مباشرة دون سؤال إضافي */
  submit(a, r, form) {
    this.finish(a, r, this.store.syncFormViols(a.id, form, []), form);
  }

  finish(a, r, violIds, form) {
    this.store.markVisit(a.id, violIds, form);
    this.paint(r, a);
    this.sync();
    Sound.play(violIds.length ? 'ok' : 'success'); Fx.pop(r);
    setTimeout(() => Burst.fire($('.balloon', r)), 120);
  }

  sync() {
    const { total, done } = this.store.progress(this.center);
    $('.bar i', this.el).style.width = total ? `${done / total * 100}%` : '0%';
    $('.ptxt', this.el).textContent = `${done} من ${total}`;
    const pa = $('.print-all', this.el);
    pa.hidden = !done; pa.innerHTML = `${Icons.get('printer')} طباعة الوكلاء المزارين (${done})`;
    if (!pa.onclick) pa.onclick = () => this.printVisited();
    const fw = $('.finish-wrap', this.el), all = total > 0 && done === total;
    if (all && fw.hidden) { fw.hidden = false; requestAnimationFrame(() => fw.classList.add('in')); }
    if (!all) { fw.classList.remove('in'); fw.hidden = true; }
    if (!this.bound) {
      this.bound = true;
      $('.finish', this.el).addEventListener('click', () => {
        const trip = this.store.finishTrip(this.center); Sound.play('success');
        this.app.go('#/home');
        setTimeout(() => TripResult.open(this.app, trip), 450);
      });
    }
  }
}

/* ===== تقييم الرحلة ===== */
class TripResult {
  static open(app, trip) {
    const s = app.store, t = Tier.of(trip.score);
    const clean = trip.total - trip.violated;
    const node = h('div', { class: 'trip' });
    node.innerHTML = `
      <h2>تقييم الرحلة</h2><p class="muted">${esc(s.centerName(trip.center))}</p>
      <div class="gslot"></div>
      <p class="verdict">${trip.violated ? `سُجلت مخالفات عند ${trip.violated} من ${trip.total} وكيل.` : 'أنهيت الرحلة دون أي مخالفة.'}</p>
      <dl class="tstats">
        <div><dt>الوكلاء</dt><dd>${trip.total}</dd></div>
        <div><dt>بلا مخالفات</dt><dd>${clean}</dd></div>
        <div><dt>مخالفون</dt><dd>${trip.violated}</dd></div>
        <div><dt>المدة</dt><dd>${esc(Fmt.duration(trip.at - trip.startedAt))}</dd></div>
      </dl>
      <div class="dlg-actions">${trip.rows ? `<button class="btn primary wide" data-a="print">${Icons.get('printer')} طباعة التقرير</button>` : ''}<button class="btn ${trip.rows ? 'ghost' : 'primary'} wide" data-a="done">تم</button></div>`;
    const g = new Gauge(0); $('.gslot', node).append(g.el);
    const m = Modal.open(node, { variant: 'sheet' });
    $('[data-a=done]', node).addEventListener('click', () => m.close());
    const pb = $('[data-a=print]', node);
    pb && pb.addEventListener('click', async () => {
      const o = await Printer.ask({ forms: true });
      if (o) Printer.dispatch(o, { title: 'تقرير زيارة وكلاء التموين', subtitle: `مركز تموين ${s.centerName(trip.center)} - ${trip.center}`, rows: trip.rows });
    });
    setTimeout(() => g.animateTo(trip.score, 1800), 380);
  }
}

/* ===== المخالفات ===== */
class ViolationsView extends View {
  render() {
    const el = h('section', { class: 'viols' });
    el.append(this.header('المخالفات'));
    this.list = h('div', { class: 'list' });
    el.append(this.list);
    this.listen(this.store, 'change', () => this.paint());
    this.paint();
    return el;
  }

  paint() {
    const s = this.store;
    const groups = new Map();
    [...s.violations].sort((a, b) => b.at - a.at).forEach(v => { if (s.agent(v.agentId)) { if (!groups.has(v.agentId)) groups.set(v.agentId, []); groups.get(v.agentId).push(v); } });
    this.list.innerHTML = '';
    if (!groups.size) {
      this.list.innerHTML = `<div class="empty"><p>لا توجد مخالفات مسجلة.</p><p class="muted">تظهر هنا المخالفات التي تسجلها أثناء الزيارات.</p></div>`;
      return;
    }
    /* بوكس واحد لكل وكيل تُجمع فيه كل مخالفاته */
    if (!this.admin) this.list.append(h('p', { class: 'ro-note', html: `${Icons.get('lock')}<span>عرض فقط. تعديل المخالفات وحذفها من لوحة التحكم.</span>` }));
    groups.forEach((vs, id) => {
      const a = s.agent(id);
      const box = h('div', { class: 'vio vio-g' });
      box.innerHTML = `<div class="vio-h"><span class="vio-mark">${Icons.get('alert')}</span><span class="vio-main"><strong></strong><small></small></span><b class="vio-cnt">${vs.length}</b></div>`;
      $('strong', box).textContent = a.name;
      $('small', box).textContent = s.centerName(a.center);
      vs.forEach(v => {
        const r = h('button', { class: 'vio-row', type: 'button' });
        r.innerHTML = `<span class="vr-t"></span><time>${esc(Fmt.when(v.at))}${v.photo ? ` ${Icons.get('camera')}` : ''}</time>`;
        $('.vr-t', r).textContent = v.type;
        r.addEventListener('click', () => this.edit(v, a));
        r.dataset.vid = v.id;
        box.append(r);
      });
      this.list.append(box);
    });
    if (!this.painted) { this.painted = true; Fx.stagger(this.list, ':scope > *', 12); }
  }

  edit(v, a) {
    const ro = !(this.admin && Lock.open);
    const ta = h('textarea', { rows: 4, 'aria-label': 'نوع المخالفة' }); ta.value = v.type; ta.disabled = ro;
    const att = new Attach({ photo: v.photo, loc: v.loc }); att.setReadonly(ro);
    const save = h('button', { class: 'btn primary' }, 'حفظ التعديل');
    const del = h('button', { class: 'btn danger-soft' }, 'إزالة المخالفة');
    const node = h('div', { class: 'dlg viol-edit' },
      h('h2', {}, a.name), h('p', { class: 'muted' }, `${this.store.centerName(a.center)} - ${Fmt.when(v.at)}`),
      h('label', { class: 'field' }, h('span', {}, 'نوع المخالفة'), ta), att.el,
      ro ? h('p', { class: 'ro-note', html: `${Icons.get('lock')}<span>عرض فقط. التعديل من لوحة التحكم.</span>` }) : null,
      h('div', { class: 'dlg-actions' }, ro ? null : save, ro ? null : del, h('button', { class: 'btn ghost', onclick: () => m.close() }, 'إغلاق')));
    save.addEventListener('click', () => {
      const t = ta.value.trim(); if (!t) { Toast.show('اكتب نوع المخالفة', 'error'); return; }
      this.store.updateViolation(v.id, { type: t, photo: att.photo, loc: att.loc }); Toast.show('تم حفظ التعديل'); m.close();
    });
    del.addEventListener('click', async () => {
      const ok = await Dialog.confirm({ title: 'إزالة المخالفة؟', text: 'ستُحذف هذه المخالفة من السجل.', ok: 'إزالة', danger: true });
      if (ok) {
        Modal.closeAll(); const row = $(`[data-vid="${v.id}"]`, this.list);
        await Fx.out(row && row.parentElement.querySelectorAll('.vio-row').length === 1 ? row.closest('.vio') : row);
        this.store.removeViolation(v.id); Toast.show('تمت إزالة المخالفة', 'del');
      }
    });
    const m = Modal.open(node, { variant: 'dialog' });
  }
}
