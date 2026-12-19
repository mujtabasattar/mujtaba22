'use strict';
/* ---------- لوحة التحكم: تعديل الوكلاء والموظفين وأرقامهم (للمشرفين فقط) ---------- */
class AdminView extends View {
  static HASH = {"sattar": "c2f6b42fcedf8c83ca4405330ee5db5aa2a3afd0c851b31cd4f4596859a11e45", "mujtaba": "d4312148be7c9fe4e125cbb8b8f6b9e0964477d11bbca01d9b5786e04a2e6d00"};
  static get ok() { return sessionStorage.getItem('maysan.admin') === '1'; }

  render() { return AdminView.ok ? this.panel() : this.gate(); }

  gate() {
    const el = h('section', { class: 'admin' });
    el.append(this.header('لوحة التحكم', { back: '#/home' }));
    el.insertAdjacentHTML('beforeend', `<div class="pick-card"><p class="muted">هذه اللوحة مخصصة للمشرفين. أدخل اسم المستخدم وكلمة المرور.</p>
      <form novalidate>
        <label class="field"><span>اسم المستخدم</span><input name="u" autocapitalize="none" spellcheck="false" autocomplete="off" dir="ltr"></label>
        <label class="field"><span>كلمة المرور</span><input name="p" type="password" autocomplete="off" dir="ltr"></label>
        <p class="err" role="alert" hidden>اسم المستخدم أو كلمة المرور غير صحيحة</p>
        <button class="btn primary wide" type="submit">دخول</button></form></div>`);
    const form = $('form', el), err = $('.err', el);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const u = form.u.value.trim().toLowerCase();
      if (AdminView.HASH[u] && (await Auth.hash(form.p.value)) === AdminView.HASH[u]) { sessionStorage.setItem('maysan.admin', '1'); this.app.go(location.hash); }
      else { err.hidden = false; form.p.select(); }
    });
    return el;
  }

  panel() {
    const s = this.store, el = h('section', { class: 'admin' });
    el.append(this.header('لوحة التحكم', { back: '#/home', actions: `<button class="icon-btn" data-a="out" aria-label="خروج من اللوحة">${Icons.get('key')}</button>` }));
    el.insertAdjacentHTML('beforeend', `<div class="chips admin-tabs"><button type="button" class="chip on" data-t="agents">الوكلاء</button><button type="button" class="chip" data-t="staff">الموظفون</button></div><div class="admin-body"></div>`);
    const body = $('.admin-body', el);
    let tab = 'agents', paint = () => {};
    const show = t => {
      tab = t; $$('.admin-tabs .chip', el).forEach(c => c.classList.toggle('on', c.dataset.t === t));
      paint = t === 'agents' ? this.agentsTab(body) : this.staffTab(body);
    };
    $('.admin-tabs', el).addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) show(c.dataset.t); });
    $('[data-a=out]', el).addEventListener('click', () => { sessionStorage.removeItem('maysan.admin'); this.app.go(location.hash); });
    this.listen(s, 'change', () => paint());
    show('agents');
    return el;
  }

  agentsTab(body) {
    const s = this.store;
    body.innerHTML = `<a class="btn ghost wide" href="#/add">${Icons.get('plus')} إضافة وكيل</a>
      <label class="search">${Icons.get('search')}<input type="search" placeholder="ابحث بالاسم أو الهاتف أو رقم الوكالة" aria-label="بحث"></label>
      <p class="muted cnt"></p><div class="srows"></div><button type="button" class="btn wide more" hidden>عرض المزيد</button>`;
    const inp = $('input', body), list = $('.srows', body), more = $('.more', body), cnt = $('.cnt', body);
    let lim = 30;
    const paint = () => {
      const q = inp.value.trim(), k = Fmt.key(q);
      const all = s.db.agents.filter(a => !q || Fmt.key(a.name).includes(k) || (a.phone || '').includes(q) || (a.agencies || []).some(x => String(x.no).includes(q)));
      cnt.textContent = `${all.length} وكيل`;
      list.innerHTML = '';
      all.slice(0, lim).forEach(a => {
        const nums = (a.agencies || []).map(x => (x.kind === 'flour' ? 'ط ' : 'غ ') + x.no).join(' / ');
        const r = h('div', { class: 'srow' }, h('span', { class: 'sav', 'aria-hidden': 'true' }, a.name.trim().charAt(0)),
          h('div', { class: 'amain' }, h('strong', {}, a.name), h('small', {}, [s.centerName(a.center), nums, a.phone].filter(Boolean).join(' - '))),
          h('button', { class: 'icon-btn', 'aria-label': 'تعديل', html: Icons.get('pencil'), onclick: () => AgentModal.open(this.app, a.id, { edit: true }) }));
        list.append(r);
      });
      more.hidden = all.length <= lim;
    };
    inp.addEventListener('input', () => { lim = 30; paint(); });
    more.addEventListener('click', () => { lim += 30; paint(); });
    paint();
    return paint;
  }

  staffTab(body) {
    const s = this.store;
    body.innerHTML = `<div class="sadd"><input type="text" name="n" placeholder="اسم موظف جديد" aria-label="اسم موظف جديد"><input type="tel" name="p" placeholder="رقم الهاتف" dir="ltr" aria-label="رقم الهاتف"><button type="button" class="btn primary">${Icons.get('plus')} إضافة</button></div><div class="srows"></div>`;
    const list = $('.srows', body), n = $('[name=n]', body), p = $('[name=p]', body);
    const edit = x => {
      const a = h('input', { type: 'text', value: x.name, 'aria-label': 'الاسم' }), b = h('input', { type: 'tel', value: x.phone || '', dir: 'ltr', 'aria-label': 'رقم الهاتف' });
      const node = h('div', { class: 'dlg' }, h('h2', {}, 'تعديل الموظف'), h('label', { class: 'field' }, h('span', {}, 'الاسم'), a), h('label', { class: 'field' }, h('span', {}, 'رقم الهاتف'), b),
        h('div', { class: 'dlg-actions' }, h('button', { class: 'btn primary', onclick: () => { if (!a.value.trim()) return Toast.show('اكتب الاسم', 'error'); s.updateStaff(x.id, a.value, b.value); Toast.show('تم التعديل'); m.close(); } }, 'حفظ'), h('button', { class: 'btn ghost', onclick: () => m.close() }, 'إلغاء')));
      const m = Modal.open(node, { variant: 'dialog' });
    };
    const paint = () => {
      list.innerHTML = '';
      if (!s.staff.length) list.append(h('p', { class: 'muted empty' }, 'لا يوجد موظفون.'));
      s.staff.forEach(x => list.append(h('div', { class: 'srow' }, h('span', { class: 'sav', 'aria-hidden': 'true' }, x.name.trim().charAt(0)),
        h('div', { class: 'amain' }, h('strong', {}, x.name), x.phone ? h('small', {}, x.phone) : null),
        h('button', { class: 'icon-btn', 'aria-label': 'تعديل', html: Icons.get('pencil'), onclick: () => edit(x) }),
        h('button', { class: 'icon-btn', 'aria-label': 'حذف', html: Icons.get('trash'), onclick: async () => {
          if (await Dialog.confirm({ title: 'حذف الموظف؟', text: `سيُحذف "${x.name}" من الخيارات. الاستمارات السابقة تحتفظ باسمه.`, ok: 'حذف', danger: true })) { s.removeStaff(x.id); Toast.show('تم الحذف'); }
        } }))));
    };
    $('.btn', body).addEventListener('click', () => { if (!n.value.trim()) return Toast.show('اكتب اسم الموظف', 'error'); s.addStaff(n.value, p.value); n.value = p.value = ''; });
    paint();
    return paint;
  }
}
