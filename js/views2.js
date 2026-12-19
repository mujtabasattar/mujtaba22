'use strict';
/* ---------- سجل الرحلات، الإحصائيات، الإعدادات ---------- */
class TripsView extends View {
  render() {
    const s = this.store, el = h('section', { class: 'trips' });
    el.append(this.header('سجل الرحلات', { back: '#/home' }));
    const list = h('div', { class: 'list' });
    const trips = [...s.db.trips].sort((a, b) => b.at - a.at);
    if (!trips.length) {
      list.innerHTML = `<div class="empty"><p>لا توجد رحلات مكتملة بعد.</p><p class="muted">تظهر هنا كل رحلة تنهيها مع تقييمها.</p></div>`;
    } else {
      const avg = Math.round(trips.reduce((a, t) => a + t.score, 0) / trips.length);
      el.insertAdjacentHTML('beforeend', `<p class="count muted">${trips.length} رحلة - متوسط التقييم ${avg}</p>`);
      trips.forEach(t => {
        const b = h('button', { class: 'trip-row', type: 'button' });
        b.innerHTML = `${Balloon.html(t.score, { size: 40 })}<span class="tr-main"><strong>${esc(s.centerName(t.center))}</strong><small>${esc(Fmt.when(t.at))}</small></span><span class="tr-side">${t.violated ? `${t.violated} مخالفة` : 'بلا مخالفات'}<small>${t.total} وكيل</small></span>`;
        b.addEventListener('click', () => TripResult.open(this.app, t));
        list.append(b);
      });
    }
    el.append(list);
    return el;
  }
}

class StatsView extends View {
  render() {
    const s = this.store, el = h('section', { class: 'stats' });
    el.append(this.header('إحصائيات', { back: '#/home' }));
    const ag = s.agents, total = ag.length || 1;
    const avg = ag.length ? Math.round(ag.reduce((a, x) => a + x.rating, 0) / ag.length) : 0;
    const trips = s.db.trips, tAvg = trips.length ? Math.round(trips.reduce((a, t) => a + t.score, 0) / trips.length) : null;
    const dist = Tier.T.map(t => ({ t, n: ag.filter(a => Tier.of(a.rating).key === t.key).length }));
    const max = Math.max(1, ...dist.map(d => d.n));
    const ranges = ['0-30', '31-40', '41-70', '71-90', '91-100'];

    const byAgent = new Map();
    s.violations.forEach(v => byAgent.set(v.agentId, (byAgent.get(v.agentId) || 0) + 1));
    const top = [...byAgent.entries()].map(([id, n]) => ({ a: s.agent(id), n })).filter(x => x.a).sort((x, y) => y.n - x.n).slice(0, 5);

    const centers = s.centers.map(c => {
      const list = s.agentsOf(c.no), trip = [...trips].reverse().find(t => t.center === c.no);
      return { c, n: list.length, avg: list.length ? Math.round(list.reduce((a, x) => a + x.rating, 0) / list.length) : 0,
        viol: s.violations.filter(v => list.some(a => a.id === v.agentId)).length, trip, p: s.progress(c.no) };
    }).sort((a, b) => b.avg - a.avg);

    el.innerHTML += `
      <dl class="facts">
        <div><dt>متوسط التقييم</dt><dd>${avg}</dd></div>
        <div><dt>الرحلات</dt><dd>${trips.length}</dd></div>
        <div><dt>متوسط الرحلات</dt><dd>${tAvg ?? '-'}</dd></div>
      </dl>
      <h2 class="sub">توزيع تقييمات الوكلاء</h2>
      <div class="dist">${dist.map((d, i) => `
        <button type="button" class="dist-row" data-t="${d.t.key}" ${d.n ? '' : 'disabled'}>
          <span class="dist-lbl"><i class="dot t-${d.t.key}"></i>${d.t.label}<small>${ranges[i]}</small></span>
          <span class="dist-bar"><i class="t-${d.t.key}" style="--w:${(d.n / max * 100).toFixed(1)}%"></i></span>
          <span class="dist-n">${d.n}<small>${Math.round(d.n / total * 100)}%</small></span>
        </button>`).join('')}</div>
      <h2 class="sub">الأكثر مخالفة</h2>
      ${top.length ? `<div class="list tight">${top.map((x, i) => `<div class="top-row"><span class="rank">${i + 1}</span><span class="tr-main"><strong>${esc(x.a.name)}</strong><small>${esc(s.centerName(x.a.center))}</small></span><span class="viol-n">${x.n} مخالفة</span></div>`).join('')}</div>` : `<p class="muted pad">لا توجد مخالفات مسجلة.</p>`}
      <h2 class="sub">المراكز</h2>
      <div class="list tight">${centers.map(x => `
        <button type="button" class="center-row" data-c="${x.c.no}">
          ${Balloon.html(x.avg, { size: 30 })}
          <span class="tr-main"><strong>${esc(x.c.name)}</strong><small>${x.n} وكيل - ${x.viol} مخالفة${x.trip ? ` - آخر رحلة ${x.trip.score}` : ''}${x.p.done ? ` - قيد الزيارة ${x.p.done}/${x.p.total}` : ''}</small></span>
        </button>`).join('')}</div>`;
    el.addEventListener('click', e => {
      const d = e.target.closest('.dist-row'), c = e.target.closest('.center-row');
      if (d && !d.disabled) { this.app.pref = { tier: d.dataset.t }; this.app.go('#/agents'); }
      else if (c) { this.app.pref = { center: c.dataset.c }; this.app.go('#/agents'); }
    });
    // نمو الأعمدة
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('grown')));
    return el;
  }
}

class SettingsView extends View {
  render() {
    const s = this.store, el = h('section', { class: 'settings' });
    el.append(this.header('الإعدادات', { back: '#/home' }));
    const kb = Math.round((localStorage.getItem(Store.KEY) || '').length / 1024);
    const lb = localStorage.getItem('maysan.lastBackup');
    el.insertAdjacentHTML('beforeend', `
      <section class="set-card">
        <h2>النسخ الاحتياطي</h2>
        <p class="muted">كل بياناتك محفوظة على هذا الجهاز فقط. احتفظ بنسخة قبل مسح بيانات المتصفح أو تغيير الجهاز.</p>
        <p class="muted">${lb ? `آخر نسخة: ${esc(Fmt.when(+lb))}` : 'لم تُحفظ نسخة احتياطية بعد.'} - حجم البيانات ${kb} كيلوبايت</p>
        <div class="set-actions">
          <button class="btn primary" data-a="export">${Icons.get('download')} حفظ نسخة احتياطية</button>
          <button class="btn" data-a="import">${Icons.get('upload')} استرجاع من نسخة</button>
        </div>
      </section>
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
        <h2>تصدير إلى إكسل</h2>
        <p class="muted">ملف واحد بثلاث أوراق: الوكلاء، المخالفات، الرحلات.</p>
        <div class="set-actions"><button class="btn primary" data-a="xlsx">${Icons.get('sheet')} تصدير ملف إكسل</button></div>
      </section>`);
    $('[data-a=export]', el).addEventListener('click', () => this.backup());
    $('[data-a=import]', el).addEventListener('click', () => this.restore());
    $('[data-a=xlsx]', el).addEventListener('click', () => this.excel());
    const pf = $('.pin-form', el), pe = $('.err', pf);
    pf.addEventListener('submit', async e => {
      e.preventDefault();
      const bad = m => { pe.textContent = m; pe.hidden = false; };
      if (!(await Auth.checkPin(pf.o.value))) return bad('الرمز الحالي غير صحيح');
      if (!/^\d{4}$/.test(pf.n.value)) return bad('الرمز الجديد يجب أن يكون 4 أرقام');
      if (pf.n.value !== pf.c.value) return bad('تأكيد الرمز غير مطابق');
      await Auth.setPin(pf.n.value); pf.reset(); pe.hidden = true; Toast.show('تم تغيير الرمز');
    });
    return el;
  }

  backup() {
    Files.backup(this.store);
    Toast.show('تم حفظ النسخة الاحتياطية');
  }

  async restore() {
    const f = await Files.pick('.json,application/json');
    if (!f) return;
    let obj = null;
    try { obj = JSON.parse(await f.text()); } catch (e) {}
    if (!obj || obj.app !== 'maysan-agents') return Toast.show('الملف ليس نسخة احتياطية صالحة لهذا التطبيق', 'error');
    const n = obj.data?.agents?.length ?? 0;
    const ok = await Dialog.confirm({ title: 'استرجاع النسخة؟', text: `ستُستبدل كل بياناتك الحالية بنسخة فيها ${n} وكيل، محفوظة بتاريخ ${Fmt.when(Date.parse(obj.exportedAt) || Date.now())}.`, ok: 'استرجاع', danger: true });
    if (!ok) return;
    if (this.store.importData(obj)) { Toast.show('تم استرجاع البيانات'); this.app.go('#/home'); }
    else Toast.show('بنية الملف غير مكتملة', 'error');
  }

  excel() {
    const s = this.store;
    const agents = [['اسم الوكيل', 'وكالة الغذائية', 'وكالة الطحين', 'المركز', 'رقم المركز', 'العنوان', 'الهاتف', 'التقييم', 'ملاحظات', 'الموقع']];
    const ag = (a, k) => (a.agencies || []).filter(x => x.kind === k).map(x => x.no).join(' / ');
    s.agents.forEach(a => agents.push([a.name, ag(a, 'food'), ag(a, 'flour'), s.centerName(a.center), a.center, a.address, a.phone, a.rating, a.notes || '', a.loc ? `${a.loc.lat}, ${a.loc.lng}` : '']));
    const viol = [['الوكيل', 'المركز', 'نوع المخالفة', 'التاريخ والوقت', 'الموقع', 'صورة مرفقة']];
    [...s.violations].sort((a, b) => b.at - a.at).forEach(v => { const a = s.agent(v.agentId); if (a) viol.push([a.name, s.centerName(a.center), v.type, Fmt.when(v.at), v.loc ? `${v.loc.lat}, ${v.loc.lng}` : '', v.photo ? 'نعم' : 'لا']); });
    const trips = [['المركز', 'التاريخ والوقت', 'عدد الوكلاء', 'المخالفون', 'التقييم', 'المدة']];
    [...s.db.trips].sort((a, b) => b.at - a.at).forEach(t => trips.push([s.centerName(t.center), Fmt.when(t.at), t.total, t.violated, t.score, Fmt.duration(t.at - t.startedAt)]));
    const blob = Xlsx.build([
      { name: 'الوكلاء', rows: agents, widths: [32, 14, 14, 18, 10, 28, 24, 9, 30, 22] },
      { name: 'المخالفات', rows: viol, widths: [32, 18, 40, 24, 22, 12] },
      { name: 'الرحلات', rows: trips, widths: [18, 24, 12, 10, 9, 16] }
    ]);
    Files.download(`maysan-agents-${Files.stamp()}.xlsx`, blob);
    Toast.show('تم تصدير ملف إكسل');
  }
}

/* ===== اختيار اللجنة: رئيس + عدد أعضاء يحدده المستخدم ===== */
class CommitteeEditor {
  constructor(store, cur, { ok = 'حفظ', onSave }) {
    this.s = store; this.onSave = onSave;
    const has = id => store.staff.some(x => x.id === id);
    this.head = cur && has(cur.head.id) ? cur.head.id : '';
    this.members = cur ? cur.members.map(m => has(m.id) ? m.id : '') : ['', ''];
    this.el = h('div', { class: 'committee' });
    this.ok = ok; this.paint();
  }
  opts(sel, used) {
    return `<option value="">- اختر -</option>` + this.s.staff.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''} ${used.includes(x.id) && x.id !== sel ? 'disabled' : ''}>${esc(x.name)}</option>`).join('');
  }
  paint() {
    const max = Math.max(0, Math.min(10, this.s.staff.length - 1)), used = [this.head, ...this.members].filter(Boolean);
    this.el.innerHTML = `
      <label class="field"><span>رئيس اللجنة</span><span class="select"><select data-k="head">${this.opts(this.head, used)}</select></span></label>
      <div class="field"><span>عدد الأعضاء</span>
        <div class="stepper"><button type="button" data-st="-1" aria-label="إنقاص" ${this.members.length <= 0 ? 'disabled' : ''}>−</button><output>${this.members.length}</output><button type="button" data-st="1" aria-label="زيادة" ${this.members.length >= max ? 'disabled' : ''}>+</button></div></div>
      ${this.members.map((m, i) => `<label class="field"><span>العضو ${i + 1}</span><span class="select"><select data-k="m" data-i="${i}">${this.opts(m, used)}</select></span></label>`).join('')}
      <p class="muted com-hint">${this.s.staff.length ? '' : 'لا يوجد موظفون. أضفهم من تبويب «الموظفون».'}</p>
      <button type="button" class="btn primary wide" data-a="ok">${this.ok}</button>`;
    this.el.onchange = e => {
      const t = e.target; if (t.dataset.k === 'head') this.head = +t.value || '';
      else if (t.dataset.k === 'm') this.members[+t.dataset.i] = +t.value || '';
      this.paint();
    };
    this.el.onclick = e => {
      const st = e.target.closest('[data-st]');
      if (st) { const d = +st.dataset.st; if (d > 0) this.members.push(''); else this.members.pop(); this.paint(); return; }
      if (e.target.closest('[data-a=ok]')) this.save();
    };
  }
  save() {
    if (!this.head) return Toast.show('اختر رئيس اللجنة', 'error');
    if (this.members.some(m => !m)) return Toast.show('اختر جميع الأعضاء أو أنقص العدد', 'error');
    this.onSave(this.head, this.members.slice());
  }
}

/* ===== الموظفون ===== */
class StaffView extends View {
  render() {
    const s = this.store, el = h('section', { class: 'staff' });
    el.append(this.header('الموظفون'));
    const inp = h('input', { type: 'text', placeholder: 'اسم موظف جديد', 'aria-label': 'اسم موظف جديد' });
    const add = h('button', { class: 'btn primary', type: 'button' }, h('span', { html: Icons.get('plus') }), 'إضافة');
    const list = h('div', { class: 'srows' });
    const paint = () => {
      list.innerHTML = '';
      if (!s.staff.length) list.append(h('p', { class: 'muted empty' }, 'لا يوجد موظفون. أضف أول موظف.'));
      s.staff.forEach(x => {
        const r = h('div', { class: 'srow' }, h('span', { class: 'sav', 'aria-hidden': 'true' }, x.name.trim().charAt(0)), h('strong', {}, x.name),
          h('button', { class: 'icon-btn', 'aria-label': 'تعديل', html: Icons.get('pencil'), onclick: async () => {
            const v = await Dialog.prompt({ title: 'تعديل اسم الموظف', value: x.name });
            if (v) { s.updateStaff(x.id, v); paint(); Toast.show('تم التعديل'); }
          } }),
          h('button', { class: 'icon-btn', 'aria-label': 'حذف', html: Icons.get('trash'), onclick: async () => {
            if (await Dialog.confirm({ title: 'حذف الموظف؟', text: `سيُحذف "${x.name}" من الخيارات. الاستمارات السابقة تحتفظ باسمه.`, ok: 'حذف', danger: true })) { s.removeStaff(x.id); paint(); Toast.show('تم الحذف'); }
          } }));
        list.append(r);
      });
    };
    const doAdd = () => { const v = inp.value.trim(); if (!v) return; s.addStaff(v); inp.value = ''; paint(); };
    add.addEventListener('click', doAdd); inp.addEventListener('keydown', e => { if (e.key === 'Enter') doAdd(); });
    el.append(h('div', { class: 'sadd' }, inp, add), h('p', { class: 'muted' }, `${s.staff.length} موظف، يظهرون كخيارات لرئيس اللجنة وأعضائها.`), list);
    paint();
    return el;
  }
}
