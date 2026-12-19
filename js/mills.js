'use strict';
/* ---------- استمارة تدقيق وتقييم مطحنة ---------- */
class MillSpec {
  /* [الفقرة، [الخيارات (الأول سليم والباقي سلبي)]، اختياري] */
  static SECTIONS = [
    ['أولاً: محور (الإنتاج والنظافة والتشغيل)', [
      ['نظافة السرداب', ['نظيف', 'غير نظيف']],
      ['نظافة بريمة الحبوب', ['نظيفة', 'غير نظيفة']],
      ['تدقيق منظومة إزالة الحصى', ['تعمل', 'كلا']],
      ['تدقيق غرابيل تنقية الحبوب', ['تعمل', 'كلا']],
      ['نظافة بريمة الطحين وخلوها من الشوائب', ['نظيفة وخالية', 'غير نظيفة وغير خالية']],
      ['نظافة خزانات المياه وربطها بجهاز تنقية المياه وفحص الفلاتر', ['نظيفة ومربوطة', 'غير نظيفة وغير مربوطة']],
      ['تدقيق الميزان الطبلي', ['يعمل', 'لا يعمل']],
      ['تدقيق اوزان الاكياس', ['مطابق', 'غير مطابق']],
      ['ختم الاكياس وتاريخ الإنتاج', ['يوجد', 'لا يوجد']],
      ['فحص جهاز قاتل الحشرات', ['شغال', 'غير شغال']],
      ['الإصابة الحشرية في السفاتر وكافة طوابق المطحنة', ['لا توجد', 'توجد']],
      ['تدقيق مغناطيس الحبوب والطحين', ['يعمل', 'لا يعمل']],
      ['سحب نماذج طحين', ['تم سحبه', 'لم يتم سحبه']],
      ['سحب نموذج حبوب كسر اول', ['تم سحبه', 'لم يتم سحبه']],
      ['نظافة وكفاءة عمل المناخل (السفاتر)', ['نظيفة وجيدة', 'غير نظيفة وغير جيدة', 'نظيفة وغير جيدة', 'غير نظيفة وجيدة']]]],
    ['ثانياً: السلامة المهنية', [
      ['شهادة فحص الدفاع المدني لمادة السندوج بنل (إن وجدت)', ['مفحوصة', 'لا توجد'], 1],
      ['تدقيق إجراءات السلامة المهنية (منظومة الحريق، المطافئ)', ['متوفرة', 'غير متوفرة']],
      ['ملاحظة المشبكات على النوافذ والزجاج في كافة طوابق المطحنة', ['توجد', 'لا توجد']]]],
    ['ثالثاً: المحور الإداري والتنظيمي', [
      ['قوائم تجهيز الطحين حسب الأسبقية وبرنامج الأتمتة', ['نعم', 'كلا']],
      ['بيان أسباب توقف المطحنة (إن وجدت)', ['تعمل', 'متوقفة'], 1],
      ['تدقيق تجهيز الطحين للوكلاء وعدم التجزئة', ['لا تجزئة', 'تجزئة']],
      ['تدقيق حصة الشركة العامة لتصنيع الحبوب من مادة النخالة', ['متوفرة', 'غير متوفرة']]]]
  ];
  static QTY = [['planned', 'الكمية المقررة'], ['received', 'الكمية المستلمة'], ['produced', 'الكمية المنتجة'], ['supplied', 'الكمية المجهزة'], ['silo', 'الصومعة المجهزة للحبوب']];
  static items() { return MillSpec.SECTIONS.flatMap(s => s[1]); }
  static blank(name) {
    return { mill: name, a: MillSpec.items().map(() => ({ v: null, note: '' })), qty: { planned: '', received: '', produced: '', supplied: '', silo: '' }, other: '' };
  }
  /* تقييم المطحنة من 100: نسبة البنود السليمة من البنود المُجاب عنها */
  static score(f) {
    if (!f || !f.a) return null;
    const ans = f.a.filter(c => c.v !== null && c.v !== undefined);
    if (!ans.length) return null;
    return Math.round(ans.filter(c => c.v === 0).length / ans.length * 100);
  }
  /* الإجابات السلبية: تظهر كمخالفات في الجدول الملخص */
  static negatives(f) {
    if (!f) return [];
    const it = MillSpec.items();
    return f.a.map((c, i) => c.v > 0 ? { type: it[i][0] + ': ' + it[i][1][c.v] } : null).filter(Boolean);
  }
}

class MillForm {
  static open(app, name, { form = null, edit = false, readonly = false, onSubmit }) {
    const f = form ? JSON.parse(JSON.stringify(form)) : MillSpec.blank(name);
    const items = MillSpec.items();
    let n = 0;
    const secs = MillSpec.SECTIONS.map(([title, list]) => `<section class="vf-sec"><h3>${esc(title)}</h3>${list.map(([q, opts, opt]) => {
      const i = n++, c = f.a[i];
      return `<div class="chk ${c.v !== null ? 'answered' : ''}" data-i="${i}"><p class="q">${esc(q)}${opt ? ' <small class="muted">(اختياري)</small>' : ''}</p>
        <div class="seg">${opts.map((o, k) => `<button type="button" class="seg-b ${k ? 'neg' : 'pos'} ${c.v === k ? 'on' : ''}" data-k="${k}">${esc(o)}</button>`).join('')}</div>
        <input class="note" data-i="${i}" value="${esc(c.note)}" placeholder="ملاحظة (اختياري)"></div>`;
    }).join('')}</section>`).join('');
    const root = h('div', { class: 'vform' });
    root.innerHTML = `
      <div class="vf-bar"><h2>${edit ? 'تعديل استمارة المطحنة' : 'استمارة تدقيق وتقييم مطحنة'}</h2>
        <button type="button" class="icon-btn" data-a="close" aria-label="إغلاق">${Icons.get('close')}</button></div>
      <section class="vf-sec"><h3>اسم المطحنة</h3><label class="field"><input data-f="mill" value="${esc(f.mill)}"></label>
        <button type="button" class="btn ghost sm" data-a="allgood">الكل سليم</button></section>
      ${secs}
      <section class="vf-sec"><h3>رابعاً: بيانات الاستلام والإنتاج</h3>
        ${MillSpec.QTY.map(([k, l]) => `<label class="field"><span>${l}</span><input data-q="${k}" value="${esc(f.qty[k])}" inputmode="decimal"></label>`).join('')}</section>
      <section class="vf-sec"><h3>الملاحظات العامة</h3><textarea data-f="other" rows="3" placeholder="أي ملاحظات إضافية">${esc(f.other)}</textarea></section>
      <div class="vf-foot"><button type="button" class="btn primary wide" data-a="save">${edit ? 'حفظ التعديلات' : 'حفظ الاستمارة'}</button></div>`;
    const mark = row => { const c = f.a[+row.dataset.i]; $$('.seg-b', row).forEach(b => b.classList.toggle('on', +b.dataset.k === c.v)); row.classList.toggle('answered', c.v !== null); row.classList.remove('missing'); };
    root.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.f) f[t.dataset.f] = t.value; else if (t.dataset.q) f.qty[t.dataset.q] = t.value;
      else if (t.classList.contains('note')) f.a[+t.dataset.i].note = t.value;
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('.seg-b');
      if (b) {
        const row = b.closest('.chk'), i = +row.dataset.i, k = +b.dataset.k;
        f.a[i].v = f.a[i].v === k && items[i][2] ? null : k; mark(row); return;
      }
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'close') m.close();
      else if (a.dataset.a === 'allgood') { f.a.forEach(c => { c.v = 0; }); $$('.chk', root).forEach(mark); }
      else if (a.dataset.a === 'save') {
        if (!f.mill.trim()) return Toast.show('اكتب اسم المطحنة', 'error');
        const miss = $$('.chk', root).filter(r => f.a[+r.dataset.i].v === null && !items[+r.dataset.i][2]);
        if (miss.length) {
          miss.forEach(r => r.classList.add('missing'));
          miss[0].scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
          return Toast.show(`أجب عن ${miss.length} بند ناقص`, 'error');
        }
        onSubmit && onSubmit(JSON.parse(JSON.stringify(f))); m.close();
      }
    });
    if (readonly) FormRO.lock(root, 'عرض استمارة المطحنة');
    const m = Modal.open(root, { variant: 'sheet tall' });
  }
}

/* ===== نتيجة تقييم المطحنة ===== */
class MillResult {
  static open(app, name) {
    const s = app.store, v = s.millVisit(name), mill = s.millByName(name);
    if (!v) return;
    const sc = MillSpec.score(v.form) ?? 0, neg = MillSpec.negatives(v.form), t = Tier.of(sc);
    const node = h('div', { class: 'trip' });
    node.innerHTML = `<h2>تقييم المطحنة</h2><p class="muted"></p>
      <div class="gslot"></div>
      <p class="verdict">${neg.length ? `سُجلت ${neg.length} ملاحظة سلبية` : 'جميع البنود سليمة'}</p>
      <dl class="tstats">
        <div><dt>النوع</dt><dd>${mill ? Kind.MILL[mill.type] : ''}</dd></div>
        <div><dt>التقييم</dt><dd>${t.label}</dd></div>
        <div><dt>بنود سليمة</dt><dd>${v.form.a.filter(c => c.v === 0).length}</dd></div>
        <div><dt>ملاحظات</dt><dd>${neg.length}</dd></div>
      </dl>
      ${neg.length ? `<div class="neg-list">${neg.map(x => `<div class="vio-row"><span>${esc(x.type)}</span></div>`).join('')}</div>` : ''}
      <div class="dlg-actions"><button class="btn primary wide" data-a="done">تم</button></div>`;
    $('.muted', node).textContent = name;
    const g = new Gauge(0); $('.gslot', node).append(g.el);
    const m = Modal.open(node, { variant: 'sheet' });
    $('[data-a=done]', node).addEventListener('click', () => m.close());
    setTimeout(() => { g.animateTo(sc, 1700); setTimeout(() => Sound.play(sc >= 71 ? 'success' : 'ok'), 1500); }, 380);
  }
}

/* ---------- طباعة استمارة المطحنة ---------- */
class MillPrint {
  static page(it) {
    const f = it.form, e = esc, d = it.at ? new Date(it.at) : null;
    let day = ''; try { day = d ? d.toLocaleDateString('ar-IQ', { weekday: 'long' }) : ''; } catch (x) {}
    const dateLine = d ? `${d.getDate()} / ${d.getMonth() + 1} / ${d.getFullYear()}` : '&nbsp;&nbsp;&nbsp;&nbsp;/&nbsp;&nbsp;&nbsp;&nbsp;/ 202';
    let n = 0;
    const tbl = ([title, list]) => `<table class="grid mt"><thead><tr><th colspan="3" class="sh">${e(title)}</th></tr><tr><th>الفقرة</th><th class="st">الحالة</th><th class="nt">الملاحظات</th></tr></thead><tbody>${list.map(([q, o]) => {
      const c = f.a[n++] || {};
      return `<tr><td class="q">${e(q)}</td><td class="st ${c.v > 0 ? 'bad' : ''}">${c.v != null ? e(o[c.v]) : ''}</td><td class="nt">${e(c.note || '')}</td></tr>`;
    }).join('')}</tbody></table>`;
    const q = f.qty || {}, qv = k => e(q[k] || '.......................');
    const c = it.committee, nm = t => t ? `<small>${e(t)}</small>` : '';
    const sig = `<div>مدير المطحنة</div>` + (c ? [...c.members].reverse().map(m => `<div>عضو${nm(m)}</div>`).join('') : '<div>عضو</div><div>عضو</div>') + `<div>رئيس اللجنة${c ? nm(c.head) : ''}</div>`;
    return `<section class="page">
      <header class="hd">
        <div class="hr"><b>وزارة التجارة</b><br>دائرة الرقابة التجارية والمالية<br>شعبة رقابة الوكلاء<br>قسم رقابة الفروع / فرع رقابة ميسان</div>
        <div class="hc"><b dir="ltr">ISO9001:2015</b><br>نظام إدارة الجودة</div>
        <div class="hl"><img src="${new URL('icons/ministry-logo.png', document.baseURI).href}" alt=""></div>
      </header>
      <div class="rule"></div>
      <h1><u>استمارة تدقيق وتقييم مطحنة</u></h1>
      <table class="info"><tr><td class="w6"><b>اسم المطحنة :</b> ${e(f.mill)}</td><td class="w3"><b>اليوم :</b> ${e(day)}</td><td class="w3"><b>التاريخ :</b> <span dir="ltr">${dateLine}</span></td></tr></table>
      ${MillSpec.SECTIONS.map(tbl).join('')}
      <table class="grid mt"><thead><tr><th colspan="2" class="sh">رابعاً: بيانات الاستلام والإنتاج</th></tr></thead><tbody>
        <tr><td><b>الكمية المقررة :</b> ${qv('planned')}</td><td><b>الكمية المستلمة :</b> ${qv('received')}</td></tr>
        <tr><td><b>الكمية المنتجة :</b> ${qv('produced')}</td><td><b>الكمية المجهزة :</b> ${qv('supplied')}</td></tr>
        <tr><td colspan="2"><b>الصومعة المجهزة للحبوب :</b> ${qv('silo')}</td></tr></tbody></table>
      <div class="other"><b>الملاحظات العامة ....</b><div class="lines">${e(f.other || '')}</div></div>
      <div class="sig">${sig}</div>
    </section>`;
  }
  static css() {
    return FormPrint.css() + `.mt td,.mt th{padding:1px 6px}.mt td{height:5.2mm;font-size:8.8pt}.mt .sh{text-align:right;background:#bfbfbf}.mt .q{width:46%}.st{width:22%;text-align:center;font-weight:600}.st.bad{color:#b00020}.mt .nt{width:32%}.mills-gap{margin-top:5px}table.mt{margin-top:5px}.other{min-height:16mm}.lines{min-height:9mm}.sig{margin-top:6mm}`;
  }
  static html(items) {
    return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>استمارة تدقيق وتقييم مطحنة</title><style>${MillPrint.css()}</style></head><body>${items.map(MillPrint.page).join('')}</body></html>`;
  }
}

/* ===== زيارة المطاحن ===== */
class MillsView extends View {
  render() {
    const s = this.store, el = h('section', { class: 'visits-run' });
    el.append(this.header('زيارة وتقييم المطاحن', { back: '#/visits', actions: `<button class="icon-btn" data-act="reset" aria-label="مسح تقارير المطاحن">${Icons.get('trash')}</button><button class="icon-btn" data-act="print" aria-label="طباعة تقرير المطاحن">${Icons.get('printer')}</button>` }));
    this.print = async () => {
      const rows = s.millRows();
      if (!rows.length) return Toast.show('لا توجد زيارات لطباعتها بعد', 'error');
      const o = await Printer.ask({ forms: true, onDelete: Lock.open ? () => { s.clearMills(); this.app.go(location.hash); } : null });
      if (o) Printer.dispatch(o, { kind: 'mill', title: 'تقرير زيارة المطاحن', subtitle: 'فرع رقابة ميسان', rows, blank: MillSpec.blank('') });
    };
    $('[data-act=print]', el).addEventListener('click', this.print);
    $('[data-act=reset]', el).addEventListener('click', async () => {
      if (!Lock.need()) return;
      if (!s.millRows().length) return Toast.show('لا توجد تقارير لمسحها', 'error');
      const ok = await Dialog.confirm({ title: 'مسح تقارير المطاحن؟', text: 'ستُرجع كل المطاحن كأنها لم تُزر، وتُمسح تقييماتها الناتجة عن الزيارات. لا يمكن التراجع.', ok: 'مسح', danger: true });
      if (!ok) return;
      const n = s.resetMillVisits(); Sound.play('del'); Toast.show(`تم مسح ${n} تقرير`, 'del'); this.app.go(location.hash);
    });
    const com = s.committee('mills');
    if (!com) {
      el.append(h('div', { class: 'com-box' }, h('h2', { class: 'sub' }, 'اختيار اللجنة'),
        h('p', { class: 'muted' }, 'اختر رئيس اللجنة والأعضاء قبل بدء زيارة المطاحن.'),
        new CommitteeEditor(s, null, { ok: 'بدء الزيارات', onSave: (hd, ms) => { s.setCommittee('mills', hd, ms); this.app.go(location.hash); } }).el));
      return el;
    }
    el.insertAdjacentHTML('beforeend', `<button class="com-sum" type="button"><span class="ic-w">${Icons.get('badge')}</span><span><strong>رئيس اللجنة: ${esc(com.head.name)}</strong><small>${com.members.length ? 'الأعضاء: ' + esc(com.members.map(m => m.name).join('، ')) : 'بدون أعضاء'}</small></span><span class="ic-w">${Icons.get('pencil')}</span></button>
      <div class="progress"><div class="bar"><i></i></div><span class="ptxt"></span></div><div class="list"></div>`);
    $('.com-sum', el).addEventListener('click', () => {
      const ed = new CommitteeEditor(s, com, { ok: 'حفظ اللجنة', onSave: (hd, ms) => { s.setCommittee('mills', hd, ms); m.close(); this.app.go(location.hash); } });
      const m = Modal.open(h('div', { class: 'dlg' }, h('h2', {}, 'تعديل اللجنة'), ed.el), { variant: 'sheet' });
    });
    this.el = el; this.list = $('.list', el);
    s.millNames.forEach(n => this.list.append(this.row(n)));
    if (!s.mills.length) this.list.innerHTML = `<div class="empty"><p>لا توجد مطاحن.</p><p class="muted">أضف المطاحن من لوحة التحكم.</p></div>`;
    Fx.stagger(this.list, ':scope > *', 14);
    this.sync();
    return el;
  }
  sync() {
    const names = this.store.millNames, total = names.length, done = names.filter(n => this.store.millVisit(n)).length;
    $('.bar i', this.el).style.width = total ? `${done / total * 100}%` : '0%'; $('.ptxt', this.el).textContent = `${done} من ${total}`;
  }
  row(name) {
    const r = h('article', { class: 'vrow' });
    const ml = this.store.millByName(name);
    r.innerHTML = `<span class="bal"></span><div class="vmain"><h3></h3><div class="kchips sm"><span class="kchip m-${ml ? ml.type : 'private'}"><b>${ml ? Kind.MILL[ml.type] : ''}</b></span><span class="vtag"></span></div></div><div class="vact"></div>`;
    $('h3', r).textContent = name; this.paint(r, name); return r;
  }
  paint(r, name) {
    const s = this.store, v = s.millVisit(name), bal = $('.bal', r), act = $('.vact', r);
    r.classList.toggle('done', !!v);
    if (v) {
      const bad = MillSpec.negatives(v.form).length;
      bal.innerHTML = Balloon.html(MillSpec.score(v.form) ?? 0, { size: 38 });
      $('.vtag', r).innerHTML = `<span class="done-tag ${bad ? 'bad' : ''}">${bad ? `تمت - ${bad} ملاحظة` : 'تمت الزيارة'}</span>`;
      act.innerHTML = `<button class="icon-btn rate" aria-label="تقييم المطحنة">${Icons.get('chart')}</button><button class="icon-btn frm" aria-label="الاستمارة">${Icons.get('sheet')}</button><button class="icon-btn undo" aria-label="تراجع عن الزيارة">${Icons.get('undo')}</button>`;
      $('.frm', act).addEventListener('click', () => Lock.open
        ? MillForm.open(this.app, name, { form: v.form, edit: true, onSubmit: f => { s.saveMillVisit(name, f); this.paint(r, name); Toast.show('تم حفظ التعديلات'); } })
        : MillForm.open(this.app, name, { form: v.form, readonly: true }));
      $('.rate', act).addEventListener('click', () => MillResult.open(this.app, name));
      $('.undo', act).addEventListener('click', async () => {
        if (!Lock.need()) return;
        if (await Dialog.confirm({ title: 'التراجع عن الزيارة؟', text: 'ستعود المطحنة إلى قائمة غير المزارة.', ok: 'تراجع', danger: true })) { s.undoMillVisit(name); Sound.play('del'); this.paint(r, name); this.sync(); }
      });
    } else {
      const ml = s.millByName(name);
      $('.vtag', r).innerHTML = '';
      bal.innerHTML = ml && ml.rating != null ? Balloon.html(ml.rating, { size: 34 }) : '<span class="mring"></span>';
      act.innerHTML = `<button class="btn visit">تمت الزيارة</button>`;
      $('.visit', act).addEventListener('click', () => MillForm.open(this.app, name, { onSubmit: f => {
        s.saveMillVisit(name, f); this.paint(r, name); this.sync(); Fx.pop(r); setTimeout(() => Burst.fire($('.balloon', r)), 120);
        setTimeout(() => MillResult.open(this.app, name), 650);
      } }));
    }
  }
}

/* ===== حول التطبيق ===== */
class AboutView extends View {
  render() {
    const el = h('section', { class: 'about' });
    el.append(this.header('حول', { back: '#/home' }));
    const msg = encodeURIComponent('السلام عليكم، أريد التبليغ عن خطأ في تطبيق قاعدة بيانات الوكلاء والمطاحن - ميسان:\n');
    el.insertAdjacentHTML('beforeend', `
      <section class="set-card about-head"><img src="icons/icon-192.png" alt="" width="72" height="72"><h2>قاعدة بيانات الوكلاء والمطاحن</h2><p class="muted">دائرة الرقابة التجارية والمالية — فرع ميسان</p></section>
      <section class="set-card"><h2>حول التطبيق</h2>
        <p class="muted">تطبيق يساعد فرق الرقابة على إدارة بيانات وكلاء المواد الغذائية والطحين والمطاحن الحكومية والأهلية، وتسجيل الزيارات الميدانية بالاستمارات الوزارية للوكلاء والمطاحن، ومتابعة المخالفات وسجل الرحلات، مع الطباعة والتصدير إلى PDF وإكسل، ونسخ احتياطي للبيانات.</p></section>
      <section class="set-card"><h2>وزارة التجارة</h2>
        <p class="muted">وزارة التجارة، دائرة الرقابة التجارية والمالية، شعبة رقابة الوكلاء، قسم رقابة الفروع، فرع رقابة ميسان.</p></section>
      <section class="set-card"><h2>التبليغ عن خطأ</h2>
        <p class="muted">إذا لاحظت خطأً أو مشكلة في التطبيق، اضغط الزر وسيفتح واتساب برسالة جاهزة.</p>
        <a class="btn primary wide" href="https://wa.me/9647747266681?text=${msg}" target="_blank" rel="noopener"><span dir="ltr">07747266681</span> - تبليغ عبر واتساب</a></section>
      <p class="credit">تم التصميم من قبل مجتبى ستار بلعوط</p>`);
    return el;
  }
}
