'use strict';
/* ---------- لوحة التحكم: المكان الوحيد للتعديل (الوكلاء، المطاحن، الموظفون، المخالفات، النظام) ---------- */
class AdminView extends View {
  static HASH = {"sattar": "c2f6b42fcedf8c83ca4405330ee5db5aa2a3afd0c851b31cd4f4596859a11e45", "mujtaba": "d4312148be7c9fe4e125cbb8b8f6b9e0964477d11bbca01d9b5786e04a2e6d00"};
  static TABS = [['agents', 'الوكلاء', 'users'], ['mills', 'المطاحن', 'mill'], ['staff', 'الموظفون', 'badge'], ['viols', 'المخالفات', 'alert'], ['system', 'النظام', 'gear']];
  static get ok() { return sessionStorage.getItem('maysan.admin') === '1'; }

  render() { return AdminView.ok ? this.panel() : this.gate(); }

  gate() {
    const el = h('section', { class: 'admin' });
    el.append(this.header('لوحة التحكم', { back: '#/home' }));
    el.insertAdjacentHTML('beforeend', `<div class="pick-card gate-card"><span class="gate-ic">${Icons.get('shield')}</span>
      <p class="muted">هذه اللوحة مخصصة للمشرفين. كل الإضافات والتعديلات والحذف تتم من هنا فقط. أدخل اسم المستخدم وكلمة المرور.</p>
      <form novalidate>
        <label class="field"><span>اسم المستخدم</span><input name="u" autocapitalize="none" spellcheck="false" autocomplete="off" dir="ltr"></label>
        <label class="field"><span>كلمة المرور</span><input name="p" type="password" autocomplete="off" dir="ltr"></label>
        <p class="err" role="alert" hidden>اسم المستخدم أو كلمة المرور غير صحيحة</p>
        <button class="btn primary wide" type="submit">${Icons.get('key')} دخول</button></form></div>`);
    const form = $('form', el), err = $('.err', el);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const u = form.u.value.trim().toLowerCase();
      if (AdminView.HASH[u] && (await Auth.hash(form.p.value)) === AdminView.HASH[u]) { sessionStorage.setItem('maysan.admin', '1'); Sound.play('success'); this.app.go(location.hash); }
      else { err.hidden = false; Sound.play('error'); Fx.shake($('.gate-card', el)); form.p.select(); }
    });
    return el;
  }

  panel() {
    const s = this.store, el = h('section', { class: 'admin' });
    el.append(this.header('لوحة التحكم', { back: '#/home', actions: `<button class="icon-btn" data-a="out" aria-label="خروج من اللوحة">${Icons.get('logout')}</button>` }));
    el.insertAdjacentHTML('beforeend', `<p class="admin-on">${Icons.get('shield')}<span>وضع التعديل مفعّل</span></p>
      <div class="chips admin-tabs" role="tablist">${AdminView.TABS.map(([k, l, ic]) => `<button type="button" class="chip" role="tab" data-t="${k}">${Icons.get(ic)}${l}</button>`).join('')}</div><div class="admin-body"></div>`);
    const body = $('.admin-body', el);
    let paint = () => {};
    const show = t => {
      if (!AdminView.TABS.some(x => x[0] === t)) t = 'agents';
      $$('.admin-tabs .chip', el).forEach(c => { c.classList.toggle('on', c.dataset.t === t); c.setAttribute('aria-selected', c.dataset.t === t); });
      history.replaceState(history.state, '', '#/admin/' + t);
      body.classList.remove('swap'); void body.offsetWidth; body.classList.add('swap');
      paint = ({ agents: this.agentsTab, mills: this.millsTab, staff: this.staffTab, viols: this.violsTab, system: this.systemTab })[t].call(this, body);
    };
    $('.admin-tabs', el).addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) show(c.dataset.t); });
    $('[data-a=out]', el).addEventListener('click', () => { sessionStorage.removeItem('maysan.admin'); Sound.play('lock'); Toast.show('تم الخروج من لوحة التحكم', 'lock'); this.app.go('#/home'); });
    this.listen(s, 'change', () => paint());
    show(this.params[0] || 'agents');
    return el;
  }

  delBtn(label, fn) { return h('button', { class: 'icon-btn del', 'aria-label': label, html: Icons.get('trash'), onclick: e => { e.stopPropagation(); fn(e.currentTarget.closest('.srow,.mrow')); } }); }

  /* ===== الوكلاء ===== */
  agentsTab(body) {
    const s = this.store;
    body.innerHTML = `<a class="btn primary wide" href="#/add">${Icons.get('plus')} إضافة وكيل</a>
      <label class="search">${Icons.get('search')}<input type="search" placeholder="ابحث بالاسم أو الهاتف أو رقم الوكالة" aria-label="بحث"></label>
      <p class="muted cnt"></p><div class="srows"></div><button type="button" class="btn wide more" hidden>عرض المزيد</button>`;
    const inp = $('input', body), list = $('.srows', body), more = $('.more', body), cnt = $('.cnt', body);
    let lim = 30, first = true;
    const paint = () => {
      const q = inp.value.trim(), k = Fmt.key(q);
      const all = s.db.agents.filter(a => !q || Fmt.key(a.name).includes(k) || (a.phone || '').includes(q) || (a.agencies || []).some(x => String(x.no).includes(q)));
      cnt.textContent = `${all.length} وكيل`;
      list.innerHTML = '';
      all.slice(0, lim).forEach(a => {
        const nums = (a.agencies || []).map(x => (x.kind === 'flour' ? 'ط ' : 'غ ') + x.no).join(' / ');
        const r = h('div', { class: 'srow' }, h('span', { class: 'sav', 'aria-hidden': 'true' }, a.name.trim().charAt(0)),
          h('div', { class: 'amain' }, h('strong', {}, a.name), h('small', { 'data-noi18n': '' }, [s.centerName(a.center), nums, a.phone].filter(Boolean).join(' - '))),
          h('button', { class: 'icon-btn', 'aria-label': 'تعديل', html: Icons.get('pencil'), onclick: () => AgentModal.open(this.app, a.id, { edit: true, admin: true }) }),
          this.delBtn('حذف الوكيل', async row => {
            const n = s.violations.filter(v => v.agentId === a.id).length;
            if (!(await Dialog.confirm({ title: 'حذف الوكيل؟', text: `سيُحذف "${a.name}"${n ? ` مع ${n} مخالفة مسجلة عليه` : ''}. لا يمكن التراجع.`, ok: 'حذف', danger: true }))) return;
            await Fx.out(row); s.deleteAgent(a.id); Toast.show('تم حذف الوكيل', 'del');
          }));
        list.append(r);
      });
      more.hidden = all.length <= lim;
      if (first) { first = false; Fx.stagger(list, ':scope > *', 12); }
    };
    inp.addEventListener('input', () => { lim = 30; paint(); });
    more.addEventListener('click', () => { lim += 30; paint(); });
    paint();
    return paint;
  }

  /* ===== المطاحن ===== */
  millsTab(body) {
    const s = this.store;
    body.innerHTML = `<div class="add-mill pick-card">
        <h2 class="sub">${Icons.get('plus')} إضافة مطحنة</h2>
        <label class="field"><span>اسم المطحنة</span><input name="n" placeholder="مثال: مطحنة السلام الاهلية" autocomplete="off"></label>
        <div class="field"><span>نوع المطحنة</span><div class="seg"><button type="button" class="seg-b pos on" data-ty="private">أهلية</button><button type="button" class="seg-b pos" data-ty="gov">حكومية</button></div></div>
        <button type="button" class="btn primary wide" data-a="add">${Icons.get('plus')} إضافة المطحنة</button></div>
      <dl class="facts sm"></dl><div class="srows mrows"></div>`;
    let ty = 'private';
    const n = $('[name=n]', body), list = $('.mrows', body), facts = $('.facts', body);
    $$('[data-ty]', body).forEach(b => b.addEventListener('click', () => { ty = b.dataset.ty; $$('[data-ty]', body).forEach(x => x.classList.toggle('on', x === b)); }));
    let newId = null, first = true;
    const add = () => {
      const v = n.value.trim();
      if (!v) { Fx.shake(n); return Toast.show('اكتب اسم المطحنة', 'error'); }
      const m = s.addMill(v, ty);
      if (!m) return Toast.show('توجد مطحنة بنفس الاسم', 'error');
      n.value = ''; newId = m.id; paint(); Toast.show('تمت إضافة المطحنة', 'add');
    };
    $('[data-a=add]', body).addEventListener('click', add);
    n.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    const paint = () => {
      const mc = s.millCounts();
      facts.innerHTML = `<div><dt>الحكومية</dt><dd>${mc.gov}</dd></div><div><dt>الأهلية</dt><dd>${mc.private}</dd></div><div><dt>المجموع</dt><dd>${mc.total}</dd></div>`;
      list.innerHTML = '';
      if (!s.mills.length) list.append(h('p', { class: 'muted empty' }, 'لا توجد مطاحن. أضف أول مطحنة.'));
      s.mills.forEach(m => {
        const r = MillsDbView.row(s, m, null, [
          h('button', { class: 'icon-btn', 'aria-label': 'تعديل', html: Icons.get('pencil'), onclick: () => this.editMill(m) }),
          this.delBtn('حذف المطحنة', async row => {
            if (!(await Dialog.confirm({ title: 'حذف المطحنة؟', text: `ستُحذف "${m.name}" من قاعدة البيانات مع زيارتها الحالية. الرحلات المطبوعة سابقاً لا تتأثر.`, ok: 'حذف', danger: true }))) return;
            await Fx.out(row); s.removeMill(m.id); Toast.show('تم حذف المطحنة', 'del');
          })]);
        r.classList.add('srow');
        list.append(r);
        if (m.id === newId) { Fx.pop(r); setTimeout(() => r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60); }
      });
      newId = null;
      if (first) { first = false; Fx.stagger(list, ':scope > *', 14); }
    };
    paint();
    return paint;
  }
  editMill(m) {
    const s = this.store;
    const a = h('input', { type: 'text', value: m.name, 'aria-label': 'اسم المطحنة' });
    const t = h('select', { 'aria-label': 'نوع المطحنة' }, h('option', { value: 'private' }, 'أهلية'), h('option', { value: 'gov' }, 'حكومية')); t.value = m.type;
    const r = h('input', { type: 'number', min: '0', max: '100', inputmode: 'numeric', dir: 'ltr', value: m.rating ?? '', placeholder: 'بدون تقييم', 'aria-label': 'التقييم' });
    const node = h('div', { class: 'dlg' }, h('h2', {}, 'تعديل المطحنة'),
      h('label', { class: 'field' }, h('span', {}, 'اسم المطحنة'), a),
      h('label', { class: 'field' }, h('span', {}, 'نوع المطحنة'), t),
      h('label', { class: 'field' }, h('span', {}, 'التقييم (0 - 100)'), r),
      h('div', { class: 'dlg-actions' },
        h('button', { class: 'btn primary', onclick: () => {
          if (!a.value.trim()) return Toast.show('اكتب اسم المطحنة', 'error');
          if (!s.updateMill(m.id, { name: a.value, type: t.value, rating: r.value === '' ? null : +r.value })) return Toast.show('توجد مطحنة بنفس الاسم', 'error');
          Toast.show('تم حفظ التعديلات'); md.close();
        } }, 'حفظ'),
        h('button', { class: 'btn ghost', onclick: () => md.close() }, 'إلغاء')));
    const md = Modal.open(node, { variant: 'dialog' });
  }

  /* ===== الموظفون ===== */
  staffTab(body) {
    const s = this.store;
    body.innerHTML = `<div class="sadd"><input type="text" name="n" placeholder="اسم موظف جديد" aria-label="اسم موظف جديد"><input type="tel" name="p" placeholder="رقم الهاتف" dir="ltr" aria-label="رقم الهاتف"><button type="button" class="btn primary">${Icons.get('plus')} إضافة</button></div><div class="srows"></div>`;
    const list = $('.srows', body), n = $('[name=n]', body), p = $('[name=p]', body);
    let newId = null, first = true;
    const edit = x => {
      const a = h('input', { type: 'text', value: x.name, 'aria-label': 'الاسم' }), b = h('input', { type: 'tel', value: x.phone || '', dir: 'ltr', 'aria-label': 'رقم الهاتف' });
      const node = h('div', { class: 'dlg' }, h('h2', {}, 'تعديل الموظف'), h('label', { class: 'field' }, h('span', {}, 'الاسم'), a), h('label', { class: 'field' }, h('span', {}, 'رقم الهاتف'), b),
        h('div', { class: 'dlg-actions' }, h('button', { class: 'btn primary', onclick: () => { if (!a.value.trim()) return Toast.show('اكتب الاسم', 'error'); s.updateStaff(x.id, a.value, b.value); Toast.show('تم التعديل'); m.close(); } }, 'حفظ'), h('button', { class: 'btn ghost', onclick: () => m.close() }, 'إلغاء')));
      const m = Modal.open(node, { variant: 'dialog' });
    };
    const paint = () => {
      list.innerHTML = '';
      if (!s.staff.length) list.append(h('p', { class: 'muted empty' }, 'لا يوجد موظفون.'));
      s.staff.forEach(x => {
        const r = h('div', { class: 'srow' }, h('span', { class: 'sav', 'aria-hidden': 'true' }, x.name.trim().charAt(0)),
          h('div', { class: 'amain' }, h('strong', {}, x.name), x.phone ? h('small', { dir: 'ltr' }, x.phone) : null),
          h('button', { class: 'icon-btn', 'aria-label': 'تعديل', html: Icons.get('pencil'), onclick: () => edit(x) }),
          this.delBtn('حذف', async row => {
            if (await Dialog.confirm({ title: 'حذف الموظف؟', text: `سيُحذف "${x.name}" من الخيارات. الاستمارات السابقة تحتفظ باسمه.`, ok: 'حذف', danger: true })) { await Fx.out(row); s.removeStaff(x.id); Toast.show('تم الحذف', 'del'); }
          }));
        list.append(r);
        if (x.id === newId) Fx.pop(r);
      });
      newId = null;
      if (first) { first = false; Fx.stagger(list, ':scope > *', 14); }
    };
    $('.sadd .btn', body).addEventListener('click', () => {
      if (!n.value.trim()) { Fx.shake(n); return Toast.show('اكتب اسم الموظف', 'error'); }
      newId = s.addStaff(n.value, p.value).id; n.value = p.value = ''; paint(); Toast.show('تمت إضافة الموظف', 'add');
    });
    paint();
    return paint;
  }

  /* ===== المخالفات ===== */
  violsTab(body) {
    body.innerHTML = '<p class="muted pad">اضغط على أي مخالفة لتعديلها أو إزالتها.</p><div class="list"></div>';
    const vv = Object.create(ViolationsView.prototype);
    Object.assign(vv, { app: this.app, store: this.store, admin: true, list: $('.list', body) });
    vv.paint();
    return () => vv.paint();
  }

  /* ===== النظام: الرمز، الاسترجاع، الاسم ===== */
  systemTab(body) {
    body.innerHTML = `
      <section class="set-card">
        <h2>رمز الدخول</h2>
        <p class="muted">غيّر الرمز المكوّن من 4 أرقام. يُحفظ مشفّراً على هذا الجهاز فقط.</p>
        <form class="pin-form" novalidate>
          <label class="field"><span>الرمز الحالي</span><input name="o" type="password" inputmode="numeric" maxlength="4" autocomplete="off" dir="ltr"></label>
          <label class="field"><span>الرمز الجديد</span><input name="n" type="password" inputmode="numeric" maxlength="4" autocomplete="off" dir="ltr"></label>
          <label class="field"><span>تأكيد الرمز الجديد</span><input name="c" type="password" inputmode="numeric" maxlength="4" autocomplete="off" dir="ltr"></label>
          <p class="err" role="alert" hidden></p>
          <button class="btn primary" type="submit">${Icons.get('key')} تغيير الرمز</button>
        </form>
      </section>
      <section class="set-card">
        <h2>الاسم الثلاثي للمستخدم</h2>
        <p class="muted">الاسم المسجّل على هذا الجهاز: <b class="uname" data-noi18n></b></p>
        <div class="set-actions"><button class="btn" data-a="rename">${Icons.get('pencil')} تغيير الاسم</button></div>
      </section>
      <section class="set-card">
        <h2>استرجاع البيانات</h2>
        <p class="muted">استبدال كل البيانات الحالية بنسخة احتياطية محفوظة سابقاً.</p>
        <div class="set-actions"><button class="btn" data-a="import">${Icons.get('upload')} استرجاع من نسخة</button></div>
      </section>`;
    $('.uname', body).textContent = User.name || '-';
    const pf = $('.pin-form', body), pe = $('.err', pf);
    pf.addEventListener('submit', async e => {
      e.preventDefault();
      const bad = m => { pe.textContent = m; pe.hidden = false; Sound.play('error'); };
      if (!(await Auth.checkPin(pf.o.value))) return bad('الرمز الحالي غير صحيح');
      if (!/^\d{4}$/.test(pf.n.value)) return bad('الرمز الجديد يجب أن يكون 4 أرقام');
      if (pf.n.value !== pf.c.value) return bad('تأكيد الرمز غير مطابق');
      await Auth.setPin(pf.n.value); pf.reset(); pe.hidden = true; Toast.show('تم تغيير الرمز');
    });
    $('[data-a=rename]', body).addEventListener('click', async () => {
      const v = await Dialog.prompt({ title: 'الاسم الثلاثي', value: User.name });
      if (v == null) return;
      if (!User.valid(v)) return Toast.show('اكتب اسمك الثلاثي (ثلاثة أسماء على الأقل)', 'error');
      User.set(User.clean(v)); $('.uname', body).textContent = User.name; Toast.show('تم التعديل');
    });
    $('[data-a=import]', body).addEventListener('click', () => SettingsView.prototype.restore.call({ store: this.store, app: this.app }));
    return () => {};
  }
}
