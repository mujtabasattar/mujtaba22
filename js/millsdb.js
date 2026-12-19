'use strict';
/* ===== قاعدة بيانات المطاحن (عرض فقط؛ الإضافة والحذف من لوحة التحكم) ===== */
class MillsDbView extends View {
  render() {
    const s = this.store, el = h('section', { class: 'millsdb' });
    el.append(this.header('المطاحن', { actions: `<a class="icon-btn" href="#/admin/mills" aria-label="إدارة المطاحن من لوحة التحكم">${Icons.get('lock')}</a>` }));
    const mc = s.millCounts();
    el.insertAdjacentHTML('beforeend', `
      <dl class="facts">
        <div><dt>المطاحن الحكومية</dt><dd data-count="${mc.gov}">${mc.gov}</dd></div>
        <div><dt>المطاحن الأهلية</dt><dd data-count="${mc.private}">${mc.private}</dd></div>
        <div><dt>مجموع المطاحن</dt><dd data-count="${mc.total}">${mc.total}</dd></div>
      </dl>
      <a class="tile hero-tile sm" href="#/mills"><span class="tile-ic">${Icons.get('mill')}</span><span><strong>زيارة وتقييم المطاحن</strong><small>استمارة تدقيق وتقييم مطحنة</small></span><i class="hero-shine" aria-hidden="true"></i></a>
      <div class="filters">
        <label class="search">${Icons.get('search')}<input type="search" placeholder="ابحث باسم المطحنة" aria-label="بحث"></label>
        <div class="chips" role="group" aria-label="نوع المطحنة">
          <button type="button" class="chip on" data-t="">الكل</button>
          <button type="button" class="chip" data-t="gov"><i class="dot" style="--c:#3da2ff"></i>حكومية</button>
          <button type="button" class="chip" data-t="private"><i class="dot" style="--c:#f2b84b"></i>أهلية</button>
        </div>
      </div>
      <p class="count muted" aria-live="polite"></p>
      <div class="list mlist"></div>
      <p class="ro-note">${Icons.get('lock')}<span>إضافة المطاحن وحذفها وتعديلها من لوحة التحكم فقط.</span></p>`);
    this.list = $('.mlist', el); this.cnt = $('.count', el); this.q = $('input', el); this.type = '';
    $('.chips', el).addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; this.type = c.dataset.t; $$('.chip', el).forEach(x => x.classList.toggle('on', x === c)); this.paint(true); });
    this.q.addEventListener('input', () => this.paint());
    this.listen(s, 'change', () => this.paint());
    this.paint(true);
    return el;
  }
  paint(anim) {
    const s = this.store, q = Fmt.norm(this.q.value);
    const rows = s.mills.filter(m => (!this.type || m.type === this.type) && (!q || Fmt.norm(m.name).includes(q)));
    this.cnt.textContent = `${rows.length} مطحنة`;
    this.list.innerHTML = '';
    if (!rows.length) { this.list.innerHTML = `<div class="empty"><p>لا توجد نتائج مطابقة.</p></div>`; return; }
    rows.forEach(m => this.list.append(MillsDbView.row(s, m, () => MillsDbView.card(this.app, m.id))));
    if (anim) Fx.stagger(this.list, ':scope > *', 14);
  }
  static row(s, m, onclick, extra = []) {
    const v = s.millVisit(m.name);
    const r = h('div', { class: 'mrow', role: onclick ? 'button' : null, tabindex: onclick ? '0' : null, 'data-mid': m.id });
    r.innerHTML = `<span class="bal">${m.rating != null ? Balloon.html(m.rating, { size: 36 }) : '<span class="mring"></span>'}</span>
      <div class="vmain"><h3></h3><div class="kchips sm"><span class="kchip m-${m.type}"><b>${Kind.MILL[m.type]}</b></span>${v ? `<span class="done-tag">تمت الزيارة</span>` : ''}</div>
      <p class="muted">${m.ratedAt ? 'آخر تقييم: ' + esc(Fmt.when(m.ratedAt)) : 'لم تُقيَّم بعد'}</p></div>`;
    $('h3', r).textContent = m.name;
    extra.forEach(x => r.append(x));
    if (onclick) {
      r.addEventListener('click', e => { if (!e.target.closest('.icon-btn')) onclick(); });
      r.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === r) { e.preventDefault(); onclick(); } });
    }
    return r;
  }
  /* بطاقة تفاصيل المطحنة */
  static card(app, id) {
    const s = app.store, m = s.mill(id); if (!m) return;
    const v = s.millVisit(m.name), neg = v ? MillSpec.negatives(v.form) : [];
    const node = h('div', { class: 'trip mill-card' });
    node.innerHTML = `<div class="modal-bar"><h2></h2><span class="ro-tag">${Icons.get('lock')}<span>عرض فقط</span></span><button class="icon-btn" data-a="x" aria-label="إغلاق">${Icons.get('close')}</button></div>
      <div class="kchips"><span class="kchip m-${m.type}"><b>${Kind.MILL[m.type]}</b></span></div>
      <div class="gslot"></div>
      <p class="verdict">${m.rating == null ? 'لم تُقيَّم بعد' : m.ratedAt ? 'آخر تقييم: ' + esc(Fmt.when(m.ratedAt)) : ''}</p>
      ${v ? `<dl class="tstats"><div><dt>زيارة هذه الدورة</dt><dd>${esc(Fmt.when(v.at))}</dd></div><div><dt>ملاحظات</dt><dd>${neg.length}</dd></div></dl>` : ''}
      ${neg.length ? `<div class="neg-list">${neg.map(x => `<div class="vio-row"><span>${esc(x.type)}</span></div>`).join('')}</div>` : ''}
      <div class="dlg-actions"><a class="btn primary wide" href="#/mills">${Icons.get('mill')} زيارة وتقييم المطاحن</a>
        <a class="btn ghost wide" href="#/admin/mills">${Icons.get('lock')} إدارة المطاحن (لوحة التحكم)</a></div>`;
    $('h2', node).textContent = m.name;
    const g = new Gauge(0); $('.gslot', node).append(g.el);
    const md = Modal.open(node, { variant: 'sheet' });
    $('[data-a=x]', node).addEventListener('click', () => md.close());
    $$('a.btn', node).forEach(a => a.addEventListener('click', e => { e.preventDefault(); const to = a.getAttribute('href'); md.close(); setTimeout(() => app.go(to), 160); }));
    if (m.rating != null) setTimeout(() => g.animateTo(m.rating, 1500), 380);
    else { g.el.classList.add('none'); }
  }
}
