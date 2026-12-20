'use strict';
/* ---------- التطبيق ---------- */
class App {
  static ROUTES = {
    home: HomeView, agents: AgentsView, add: AddAgentView, millsdb: MillsDbView,
    visits: VisitsPickView, run: VisitsRunView, violations: ViolationsView,
    trips: TripsView, stats: StatsView, settings: SettingsView, staff: StaffView, mills: MillsView, about: AboutView, admin: AdminView
  };
  static TABS = [
    { id: 'home', label: 'الرئيسية', icon: 'home', href: '#/home' },
    { id: 'agents', label: 'الوكلاء', icon: 'users', href: '#/agents' },
    { id: 'millsdb', label: 'المطاحن', icon: 'mill', href: '#/millsdb' },
    { id: 'visits', label: 'زيارات', icon: 'route', href: '#/visits' },
    { id: 'staff', label: 'الموظفون', icon: 'badge', href: '#/staff' },
    { id: 'violations', label: 'مخالفات', icon: 'alert', href: '#/violations' }
  ];

  constructor() {
    this.store = new Store();
    this.root = $('#view'); this.tabbar = $('#tabbar');
    this.view = null; this.installEvent = null; this.pref = {};
  }

  get authed() { return sessionStorage.getItem('maysan.auth') === '1'; }

  async start() {
    I18n.doc(); I18n.observe();
    Modal.init(); try { localStorage.removeItem('maysan.remember'); } catch (e) {}
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
    this.brand = new BrandBar(this);
    this.buildTabbar();
    this.store.addEventListener('change', () => this.badge());
    addEventListener('hashchange', () => this.route());
    addEventListener('pointerdown', e => {
      Fx.ripple(e);
      if (e.target.closest && e.target.closest('button,a,.tile,[role=button],label.p-mode')) Sound.play('tap');
    }, { passive: true });
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.installEvent = e; $('.install') && ($('.install').hidden = false); });
    addEventListener('appinstalled', () => { this.installEvent = null; $('.install') && ($('.install').hidden = true); });
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    I18n.apply(document.body);
    document.body.classList.add('booting');
    await new Splash().run();
    document.body.classList.remove('booting');
    await Sync.restore(this.store);
    this.route();
  }

  buildTabbar() {
    this.tabbar.innerHTML = '<i class="lens" aria-hidden="true"></i>' + App.TABS.map(t => `<a href="${t.href}" data-tab="${t.id}">${Icons.get(t.icon)}<span>${t.label}</span>${t.id === 'violations' ? '<b class="badge" hidden></b>' : ''}</a>`).join('');
    this.tabbar.setAttribute('aria-label', 'القائمة الرئيسية');
    if (this.glass) { this.glass.lens = $('.lens', this.tabbar); this.glass.shown = false; }
    else this.glass = new GlassBar(this);
  }
  badge() {
    const b = $('.badge', this.tabbar), n = this.store.violations.length;
    if (!b) return;
    if (n > +(b.textContent || 0) && !b.hidden) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
    b.hidden = !n; b.textContent = n;
  }

  /* تغيير اللغة: يعاد بناء الواجهة من النص العربي ثم تُترجم */
  setLang(l) {
    const swap = () => {
      I18n.set(l);
      this.brand.build(); this.buildTabbar();
      this.route(true);
      Toast.show(I18n.LANGS[l].name, 'info');
    };
    Sound.play('toggle');
    if (!reduceMotion() && document.startViewTransition) document.startViewTransition(swap);
    else swap();
  }

  go(hash) { if (location.hash === hash) this.route(); else location.hash = hash; }

  login(remember) {
    sessionStorage.setItem('maysan.auth', '1');
    Sound.play('success');
    this.go('#/home');
  }
  logout() {
    sessionStorage.removeItem('maysan.auth'); sessionStorage.removeItem('maysan.admin');
    this.go('#/login');
  }
  async install() {
    if (!this.installEvent) return;
    this.installEvent.prompt(); await this.installEvent.userChoice; this.installEvent = null;
    $('.install') && ($('.install').hidden = true);
  }

  route(instant = false) {
    if (document.body.classList.contains('booting')) return;
    Modal.closeAll();
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    let name = parts[0] || (this.authed ? 'home' : 'login');
    if (!this.authed) name = 'login';
    else if (name === 'login') name = 'home';
    let params = parts.slice(1), cls;
    if (name === 'login') cls = LoginView;
    else if (name === 'visits' && params[0]) { cls = App.ROUTES.run; }
    else cls = App.ROUTES[name] || HomeView;
    const tab = name === 'run' || name === 'mills' ? 'visits' : name === 'add' ? 'admin' : name;
    this.tabbar.hidden = name === 'login';
    document.body.dataset.route = name;
    $$('a', this.tabbar).forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
    this.badge();
    this.glass && this.glass.sync();
    this.mount(cls, params, instant);
    window.scrollTo(0, 0);
  }

  async mount(cls, params, instant) {
    const token = this.token = (this.token || 0) + 1;
    const old = this.root.firstElementChild;
    if (old && !instant && !reduceMotion()) { old.classList.add('leave'); await sleep(150); }
    if (token !== this.token) return;
    this.view && this.view.destroy();
    const v = new cls(this, params);
    this.view = v;
    this.root.innerHTML = '';
    const node = v.render();
    node.classList.add('enter');
    [...node.children].slice(0, 14).forEach((c, i) => c.style.setProperty('--i', i));
    node.append(h('footer', { class: 'ver-note' }, h('b', {}, 'إصدار تجريبي'), h('span', {}, 'تم التصميم من قبل مجتبى ستار بلعوط')));
    this.root.append(node);
    Fx.count(node);
  }
}

window.app = new App(); window.app.start();
