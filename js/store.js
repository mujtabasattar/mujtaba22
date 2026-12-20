'use strict';
/* ---------- التخزين المحلي ---------- */
class Store extends EventTarget {
  static KEY = 'maysan.db.v1';

  constructor() {
    super();
    this.db = this.load();
    this.ensure();
    this.mergeDuplicates();
    this.rollWeek();
    this.save();
  }

  static STAFF = ['عبدالامير محمد شويع', 'شاكر ناصر صالح', 'ستار بلعوط عطوان', 'حسن جمعه عبدالحسين', 'كاظم رسن مهبش', 'ليث فيصل غازي', 'نجلاء محمد عبدالحسن',
    'صباح نوري جبر', 'ثائر جبار مفتن', 'هدى عويد محيسن', 'علي كاظم جاسم', 'حسين يعقوب يوسف', 'حامد ستار حليم', 'قاسم جاسب جعفر', 'فراس عبدالجبار عبعوب'];
  ensure() {
    /* لا تُحفظ أرقام الهواتف في أي مكان: تُمسح من البيانات المحفوظة والنسخ المستعادة */
    for (const x of [...(this.db.agents || []), ...(Array.isArray(this.db.staff) ? this.db.staff : [])]) delete x.phone;
    if (!Array.isArray(this.db.staff)) this.db.staff = Store.STAFF.map((name, i) => ({ id: i + 1, name }));
    if (!this.db.committees) this.db.committees = {};
    if (!this.db.millVisits) this.db.millVisits = {};
    if (!Array.isArray(this.db.mills)) this.db.mills = FormSpec.MILLS0.map((name, i) => ({ id: i + 1, name, type: /الحكومي/.test(name) ? 'gov' : 'private', rating: null, ratedAt: null }));
  }

  /* ===== المطاحن (تُدار من لوحة التحكم فقط) ===== */
  get mills() { return this.db.mills; }
  get millNames() { return this.db.mills.map(m => m.name); }
  mill(id) { return this.db.mills.find(m => m.id === id); }
  millByName(n) { return this.db.mills.find(m => m.name === n); }
  millCounts() {
    const gov = this.db.mills.filter(m => m.type === 'gov').length;
    return { gov, private: this.db.mills.length - gov, total: this.db.mills.length };
  }
  addMill(name, type = 'private') {
    name = String(name || '').trim();
    if (!name || this.millByName(name)) return null;
    const id = this.db.mills.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    const m = { id, name, type: type === 'gov' ? 'gov' : 'private', rating: null, ratedAt: null };
    this.db.mills.push(m); this.emit(); return m;
  }
  /* يرجع false إذا كان الاسم الجديد مستخدماً */
  updateMill(id, patch) {
    const m = this.mill(id); if (!m) return false;
    if (patch.name !== undefined) {
      const n = String(patch.name).trim();
      if (!n || (n !== m.name && this.millByName(n))) return false;
      if (n !== m.name && this.db.millVisits[m.name]) { this.db.millVisits[n] = this.db.millVisits[m.name]; this.db.millVisits[n].form && (this.db.millVisits[n].form.mill = n); delete this.db.millVisits[m.name]; }
      m.name = n;
    }
    if (patch.type) m.type = patch.type === 'gov' ? 'gov' : 'private';
    if (patch.rating !== undefined) { m.rating = patch.rating === null || patch.rating === '' ? null : Tier.clamp(patch.rating); }
    this.emit(); return true;
  }
  removeMill(id) {
    const m = this.mill(id); if (!m) return;
    delete this.db.millVisits[m.name];
    this.db.mills = this.db.mills.filter(x => x.id !== id); this.emit();
  }

  /* زيارات المطاحن */
  millVisit(name) { return this.db.millVisits[name] || null; }
  saveMillVisit(name, form) {
    const old = this.db.millVisits[name];
    this.db.millVisits[name] = { at: old ? old.at : Date.now(), form, committee: old ? old.committee : this.committeeSnap('mills') };
    const m = this.millByName(name), sc = MillSpec.score(form);
    if (m && sc !== null) { m.rating = sc; m.ratedAt = Date.now(); }
    this.emit();
  }
  undoMillVisit(name) { delete this.db.millVisits[name]; this.emit(); }
  clearMills() { this.db.millVisits = {}; delete this.db.committees.mills; this.emit(); }
  millRows() {
    return this.millNames.filter(n => this.db.millVisits[n]).map(n => {
      const v = this.db.millVisits[n];
      return { name: n, notes: '', at: v.at, form: v.form, committee: v.committee || null, viols: MillSpec.negatives(v.form).map(x => ({ type: x.type, at: v.at })) };
    });
  }
  /* مسح تقارير الزيارات وإرجاع الوكلاء كأنهم لم يُزاروا (center = null لكل المراكز). اللجنة تبقى */
  resetVisits(center = null) {
    const list = center ? this.agentsOf(center) : this.agents;
    let n = 0;
    list.forEach(a => { if (this.db.visits[a.id]) { this.undoVisit(a.id); n++; } });
    return n;
  }
  /* مسح تقارير المطاحن وتقييماتها الناتجة عن الزيارات */
  resetMillVisits() {
    const n = Object.keys(this.db.millVisits).length;
    this.db.millVisits = {};
    this.db.mills.forEach(m => { if (m.ratedAt) { m.rating = null; m.ratedAt = null; } });
    this.emit(); return n;
  }
  /* حذف كل الزيارات من كل مكان: الوكلاء والمطاحن واللجان ومخالفاتها، ومعها سجل الرحلات إن طُلب. يرجع عدد التقارير المحذوفة */
  clearAllVisits({ history = false } = {}) {
    const d = this.db;
    let n = Object.keys(d.visits).length + Object.keys(d.millVisits).length;
    const ids = new Set();
    Object.values(d.visits).forEach(v => (v.violIds || []).forEach(id => ids.add(id)));
    d.violations = d.violations.filter(v => !ids.has(v.id));
    d.visits = {}; d.tripStart = {}; d.committees = {}; d.millVisits = {};
    d.mills.forEach(m => { if (m.ratedAt) { m.rating = null; m.ratedAt = null; } });
    if (history) { n += d.trips.length; d.trips = []; }
    this.emit(); return n;
  }
  /* حذف زيارات مركز وقائمته ولجنته لبدء رحلة جديدة */
  clearCenter(center) {
    this.agentsOf(center).forEach(a => { if (this.db.visits[a.id]) this.undoVisit(a.id); });
    delete this.db.committees[center]; delete this.db.tripStart[center]; this.emit();
  }

  /* الموظفون */
  get staff() { return this.db.staff; }
  addStaff(name, phone = '') {
    const id = this.db.staff.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    const x = { id, name: name.trim() }; this.db.staff.push(x); this.emit(); return x;
  }
  updateStaff(id, name) { const x = this.db.staff.find(s => s.id === id); if (x) { x.name = name.trim(); this.emit(); } }
  removeStaff(id) { this.db.staff = this.db.staff.filter(s => s.id !== id); this.emit(); }

  /* اللجنة: رئيس وأعضاء لكل مركز، تبقى حتى نهاية الرحلة */
  committee(center) { return this.db.committees[center] || null; }
  setCommittee(center, headId, memberIds) {
    const nm = id => (this.db.staff.find(s => s.id === id) || {}).name || '';
    this.db.committees[center] = { head: { id: headId, name: nm(headId) }, members: memberIds.map(id => ({ id, name: nm(id) })) };
    this.emit();
  }
  committeeSnap(center) {
    const c = this.committee(center);
    return c ? { head: c.head.name, members: c.members.map(m => m.name) } : null;
  }
  /* عدد الوكلاء بحسب نوع الوكالة (للمركز، أو الكل إن لم يُحدد) */
  kindCounts(center = null) {
    const list = center == null ? this.db.agents : this.agentsOf(center);
    const has = (a, k) => (a.agencies || []).some(x => x.kind === k);
    return { food: list.filter(a => has(a, 'food')).length, flour: list.filter(a => has(a, 'flour')).length,
      both: list.filter(a => has(a, 'food') && has(a, 'flour')).length, total: list.length };
  }

  /* دمج الوكلاء المتطابقين بالاسم تماماً داخل المركز الواحد في وكيل واحد بوكالتين */
  mergeDuplicates() {
    const by = new Map(), gone = new Set();
    for (const a of this.db.agents) {
      const k = a.center + '|' + Fmt.norm(a.name);
      if (!by.has(k)) { by.set(k, a); continue; }
      const keep = by.get(k);
      for (const g of a.agencies || []) if (!keep.agencies.some(x => x.kind === g.kind && x.no === g.no)) keep.agencies.push(g);
      if (!keep.address && a.address) keep.address = a.address;
      if (!keep.loc && a.loc) keep.loc = a.loc;
      if (a.notes && a.notes !== keep.notes) keep.notes = [keep.notes, a.notes].filter(Boolean).join(' | ');
      this.db.violations.forEach(v => { if (v.agentId === a.id) v.agentId = keep.id; });
      if (this.db.visits[a.id]) { if (!this.db.visits[keep.id]) this.db.visits[keep.id] = this.db.visits[a.id]; delete this.db.visits[a.id]; }
      (this.db.trips || []).forEach(t => (t.rows || []).forEach(r => { if (r.agentId === a.id) r.agentId = keep.id; }));
      gone.add(a.id);
    }
    if (gone.size) this.db.agents = this.db.agents.filter(a => !gone.has(a.id));
    return gone.size;
  }

  /* أسبوع جديد (يبدأ الأحد): تُؤرشف الزيارات غير المنتهية في السجل وتبدأ الزيارات من جديد */
  static weekKey(ts = Date.now()) {
    const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay());
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }
  rollWeek() {
    const cur = Store.weekKey();
    if (this.db.week === cur) return false;
    const had = this.db.week;
    this.db.week = cur;
    if (had) this.db.committees = {};
    if (!had) return false;
    let n = 0;
    for (const c of this.db.centers) {
      const list = this.agentsOf(c.no).filter(a => this.db.visits[a.id]);
      if (!list.length) continue;
      const rows = list.map(a => this.visitRow(a));
      const bad = list.filter(a => this.hasViolation(a.id)).length;
      this.db.trips.push({ id: this.db.seq.trip++, center: c.no, at: Math.max(...rows.map(r => r.at)), startedAt: this.db.tripStart[c.no] || rows[0].at,
        total: list.length, violated: bad, score: Math.round((list.length - bad) / list.length * 100), rows, partial: true });
      list.forEach(a => delete this.db.visits[a.id]);
      delete this.db.tripStart[c.no]; n++;
    }
    return n > 0;
  }

  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(Store.KEY)); } catch (e) { d = null; }
    if (d && Array.isArray(d.agents)) return Store.migrate(d);
    return Store.fresh();
  }

  static fresh() {
    return {
      ver: 2, centers: SEED.centers,
      agents: SEED.agents.map(a => ({ ...a, rating: 50, notes: '', loc: null })),
      visits: {}, tripStart: {}, violations: [], trips: [], seq: { viol: 1, trip: 1 }
    };
  }

  /* ترحيل النسخ القديمة (وكالة واحدة لكل سطر) إلى البنية الجديدة (وكالات متعددة) */
  static migrate(old) {
    if (old.ver === 2) return old;
    const db = Store.fresh();
    db.tripStart = old.tripStart || {}; db.trips = old.trips || []; db.seq = old.seq || db.seq;
    const byKey = new Map(db.agents.map(a => [a.center + '|' + Fmt.key(a.name), a]));
    const map = new Map();
    let next = db.agents.reduce((m, a) => Math.max(m, a.id), 0) + 1;
    for (const o of old.agents) {
      const k = o.center + '|' + Fmt.key(o.name);
      let t = byKey.get(k);
      if (!t) {
        t = { id: next++, center: o.center, name: o.name, address: o.address || '', agencies: o.agency ? [{ no: o.agency, kind: 'food' }] : [], rating: 50, notes: '', loc: null };
        db.agents.push(t); byKey.set(k, t);
      }
      if (o.rating !== undefined && o.rating !== 50) t.rating = o.rating;
      if (o.notes) t.notes = t.notes && t.notes !== o.notes ? t.notes + ' - ' + o.notes : o.notes;
      if (o.loc) t.loc = o.loc;
      map.set(o.id, t.id);
    }
    for (const [id, v] of Object.entries(old.visits || {})) { const n = map.get(+id); if (n) db.visits[n] = v; }
    db.violations = (old.violations || []).filter(v => map.has(v.agentId)).map(v => ({ ...v, agentId: map.get(v.agentId) }));
    return db;
  }

  save() {
    try { localStorage.setItem(Store.KEY, JSON.stringify(this.db)); localStorage.setItem('maysan.savedAt', String(Date.now())); typeof Sync !== 'undefined' && Sync.touch(); }
    catch (e) { Toast.show('تعذر حفظ البيانات، مساحة التخزين ممتلئة', 'error'); }
  }

  emit() { this.save(); this.dispatchEvent(new Event('change')); }

  /* المراكز */
  get centers() { return this.db.centers; }
  centerName(no) { const c = this.db.centers.find(c => c.no === String(no)); return c ? c.name : `مركز ${no}`; }

  /* الوكلاء */
  get agents() { return this.db.agents; }
  agent(id) { return this.db.agents.find(a => a.id === id); }
  agentsOf(center) { return this.db.agents.filter(a => a.center === String(center)); }
  addAgent(d) {
    const id = this.db.agents.reduce((m, a) => Math.max(m, a.id), 0) + 1;
    const a = { id, agencies: [], center: '', name: '', address: '', notes: '', rating: 50, loc: null, ...d };
    this.db.agents.push(a);
    const merged = this.mergeDuplicates();
    this.emit();
    return merged ? (this.db.agents.find(x => x.center === a.center && Fmt.norm(x.name) === Fmt.norm(a.name)) || a) : a;
  }
  /* يرجع true إذا دُمج الوكيل مع وكيل آخر بنفس الاسم */
  updateAgent(id, patch) {
    Object.assign(this.agent(id), patch);
    const merged = this.mergeDuplicates() > 0;
    this.emit(); return merged;
  }
  deleteAgent(id) {
    this.db.agents = this.db.agents.filter(a => a.id !== id);
    this.db.violations = this.db.violations.filter(v => v.agentId !== id);
    delete this.db.visits[id];
    this.emit();
  }
  exportData() { return { app: 'maysan-agents', version: 1, exportedAt: new Date().toISOString(), data: this.db }; }
  importData(obj) {
    const d = obj && obj.app === 'maysan-agents' ? obj.data : null;
    if (!d || !Array.isArray(d.agents) || !Array.isArray(d.centers) || !Array.isArray(d.violations) || !Array.isArray(d.trips) || !d.visits || !d.seq) return false;
    this.db = Store.migrate(d); this.ensure(); this.emit(); return true;
  }

  /* المخالفات */
  get violations() { return this.db.violations; }
  violation(id) { return this.db.violations.find(v => v.id === id); }
  addViolation(agentId, type, extra = {}) {
    const v = { id: this.db.seq.viol++, agentId, type, at: Date.now(), photo: extra.photo || null, loc: extra.loc || null };
    this.db.violations.push(v); this.emit(); return v;
  }
  updateViolation(id, patch) { Object.assign(this.violation(id), patch); this.emit(); }
  removeViolation(id) {
    this.db.violations = this.db.violations.filter(v => v.id !== id);
    this.emit();
  }

  /* الزيارات */
  visit(agentId) { return this.db.visits[agentId]; }
  markVisit(agentId, violIds = [], form = null) {
    const a = this.agent(agentId);
    if (!this.db.tripStart[a.center]) this.db.tripStart[a.center] = Date.now();
    this.db.visits[agentId] = { at: Date.now(), violIds, form, committee: this.committeeSnap(a.center) };
    this.rememberBranch(a.center, form);
    this.emit();
  }
  /* مزامنة مخالفات «كلا» مع الاستمارة: تُنشأ الجديدة وتُحدَّث الباقية وتُحذف التي عُدّلت إلى «نعم» */
  syncFormViols(agentId, form, prevIds = []) {
    const prev = prevIds.map(id => this.violation(id)).filter(Boolean);
    const ids = prev.filter(v => v.q === undefined).map(v => v.id), auto = prev.filter(v => v.q !== undefined);
    const want = FormSpec.violItems(form);
    want.forEach(w => {
      const ex = auto.find(v => v.q === w.q);
      if (ex) { ex.type = w.type; ids.push(ex.id); }
      else { const v = { id: this.db.seq.viol++, agentId, type: w.type, at: Date.now(), photo: null, loc: null, q: w.q }; this.db.violations.push(v); ids.push(v.id); }
    });
    const drop = auto.filter(v => !want.some(w => w.q === v.q)).map(v => v.id);
    if (drop.length) this.db.violations = this.db.violations.filter(x => !drop.includes(x.id));
    return ids;
  }
  updateVisitForm(agentId, form) {
    const v = this.db.visits[agentId]; if (!v) return;
    v.violIds = this.syncFormViols(agentId, form, v.violIds);
    v.form = form; this.rememberBranch(this.agent(agentId).center, form); this.emit();
  }
  rememberBranch(center, form) {
    if (form && form.branch && form.branch.trim()) { this.db.branches = this.db.branches || {}; this.db.branches[center] = form.branch.trim(); }
  }
  branchOf(center) { return (this.db.branches || {})[center] || ''; }
  undoVisit(agentId) {
    const v = this.db.visits[agentId];
    if (v) v.violIds.forEach(id => { this.db.violations = this.db.violations.filter(x => x.id !== id); });
    delete this.db.visits[agentId];
    const a = this.agent(agentId);
    if (!this.agentsOf(a.center).some(x => this.db.visits[x.id])) delete this.db.tripStart[a.center];
    this.emit();
  }
  hasViolation(agentId) {
    const v = this.db.visits[agentId];
    return !!v && v.violIds.some(id => this.violation(id));
  }
  progress(center) {
    const list = this.agentsOf(center);
    return { total: list.length, done: list.filter(a => this.db.visits[a.id]).length };
  }
  finishTrip(center) {
    const list = this.agentsOf(center);
    const bad = list.filter(a => this.hasViolation(a.id)).length;
    const score = list.length ? Math.round((list.length - bad) / list.length * 100) : 0;
    const start = this.db.tripStart[center] || Date.now();
    const rows = list.map(a => this.visitRow(a));
    const trip = { id: this.db.seq.trip++, center: String(center), at: Date.now(), startedAt: start, total: list.length, violated: bad, score, rows };
    this.db.trips.push(trip);
    list.forEach(a => delete this.db.visits[a.id]);
    delete this.db.tripStart[center]; delete this.db.committees[center];
    this.emit();
    return trip;
  }
  /* سطر تقرير لوكيل: تاريخ الزيارة الحالية ومخالفاتها */
  visitRow(a) {
    const v = this.db.visits[a.id];
    return { agentId: a.id, name: a.name, notes: a.notes || '', at: v ? v.at : null, form: v ? (v.form || null) : null, committee: v ? (v.committee || null) : null,
      viols: v ? v.violIds.map(id => this.violation(id)).filter(Boolean).map(x => ({ type: x.type, at: x.at, auto: x.q !== undefined })) : [] };
  }
  visitedRows(center) { return this.agentsOf(center).filter(a => this.db.visits[a.id]).map(a => this.visitRow(a)); }
  lastVisitAt(agentId) {
    const v = this.db.visits[agentId];
    if (v) return v.at;
    for (let i = this.db.trips.length - 1; i >= 0; i--) {
      const r = (this.db.trips[i].rows || []).find(x => x.agentId === agentId && x.at);
      if (r) return r.at;
    }
    return null;
  }
  /* آخر زيارة للوكيل: الحالية أو من سجل الرحلات (مع الاستمارة) */
  lastRow(agentId) {
    const a = this.agent(agentId);
    if (a && this.db.visits[agentId]) return this.visitRow(a);
    for (let i = this.db.trips.length - 1; i >= 0; i--) {
      const r = (this.db.trips[i].rows || []).find(x => x.agentId === agentId && x.at);
      if (r) return r;
    }
    return null;
  }
  agentReport(a) {
    const lr = this.lastRow(a.id);
    return [{ name: a.name, notes: a.notes || '', at: this.lastVisitAt(a.id), form: lr ? lr.form : null,
      viols: this.db.violations.filter(x => x.agentId === a.id).sort((x, y) => y.at - x.at).map(x => ({ type: x.type, at: x.at })) }];
  }
  get lastTrip() { return this.db.trips[this.db.trips.length - 1]; }
}
