'use strict';
/* ---------- نسخة احتياطية تلقائية للبيانات (تعمل عند توفر خدمة الحفظ في صفحة المعاينة) ---------- */
class Sync {
  static CH = 60000;
  static ready = false; static timer = null; static last = []; static n = 0; static store = null;

  static open() {
    if (!Sync._p) Sync._p = (async () => {
      try {
        if (!window.claude || !claude.use) return null;
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
        if (!db || !user) return null;
        const id = await user.id();
        return id ? { db, base: 'data/users/' + id } : null;
      } catch (e) { return null; }
    })();
    return Sync._p;
  }
  static snapshot() {
    let cred = null; try { cred = localStorage.getItem(Auth.KEY); } catch (e) {}
    return JSON.stringify({ db: Sync.store.db, cred });
  }
  static async restore(store) {
    Sync.store = store;
    const c = await Promise.race([Sync.open(), new Promise(r => setTimeout(() => r(null), 4000))]);
    if (!c) return;
    try {
      const meta = await c.db.doc(c.base + '/meta').get();
      if (meta.exists) {
        const m = meta.data(), localAt = +localStorage.getItem('maysan.savedAt') || 0;
        if (!localStorage.getItem(Store.KEY) || m.at > localAt) {
          const parts = await Promise.all(Array.from({ length: m.n }, (_, i) => c.db.doc(c.base + '/p' + i).get()));
          if (parts.every(p => p.exists)) {
            const o = JSON.parse(parts.map(p => p.data().s).join(''));
            store.db = Store.migrate(o.db); store.ensure();
            localStorage.setItem(Store.KEY, JSON.stringify(store.db)); localStorage.setItem('maysan.savedAt', String(m.at));
            if (o.cred && !localStorage.getItem(Auth.KEY)) localStorage.setItem(Auth.KEY, o.cred);
          } else return;
        }
        Sync.n = m.n;
      }
      Sync.ready = true; Sync.touch();
    } catch (e) { /* لا نكتب فوق النسخة المحفوظة إذا تعذرت القراءة */ }
  }
  static touch() { if (!Sync.ready) return; clearTimeout(Sync.timer); Sync.timer = setTimeout(Sync.push, 1500); }
  static async push() {
    const c = await Sync.open(); if (!c || !Sync.ready) return;
    try {
      const s = Sync.snapshot(), parts = [];
      for (let i = 0; i < s.length; i += Sync.CH) parts.push(s.slice(i, i + Sync.CH));
      for (let i = 0; i < parts.length; i++) if (Sync.last[i] !== parts[i]) { await c.db.doc(c.base + '/p' + i).set({ s: parts[i] }); Sync.last[i] = parts[i]; }
      const at = +localStorage.getItem('maysan.savedAt') || Date.now();
      await c.db.doc(c.base + '/meta').set({ at, n: parts.length });
      for (let i = parts.length; i < Sync.n; i++) { try { await c.db.doc(c.base + '/p' + i).delete(); } catch (e) {} }
      Sync.n = parts.length; Sync.last.length = parts.length;
    } catch (e) {}
  }
}
