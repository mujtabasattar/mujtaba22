'use strict';
/* ---------- التطبيق ---------- */
class App {
  static ROUTES = {
    home: HomeView, agents: AgentsView, add: AddAgentView,
    visits: VisitsPickView, run: VisitsRunView, violations: ViolationsView,
    trips: TripsView, stats: StatsView, settings: SettingsView, staff: StaffView, mills: MillsView, about: AboutView, admin: AdminView
  };
  static TABS = [
    { id: 'home', label: 'الرئيسية', icon: 'home', href: '#/home' },
    { id: 'agents', label: 'الوكلاء', icon: 'users', href: '#/agents' },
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
    Modal.init(); try { localStorage.removeItem('maysan.remember'); } catch (e) {}
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
    this.buildTabbar();
    this.store.addEventListener('change', () => this.badge());
    addEventListener('hashchange', () => this.route());
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.installEvent = e; $('.install') && ($('.install').hidden = false); });
    addEventListener('appinstalled', () => { this.installEvent = null; $('.install') && ($('.install').hidden = true); });
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    document.body.classList.add('booting');
    await new Splash().run();
    document.body.classList.remove('booting');
    await Sync.restore(this.store);
    this.route();
  }

  buildTabbar() {
    this.tabbar.innerHTML = '<i class="lens" aria-hidden="true"></i>' + App.TABS.map(t => `<a href="${t.href}" data-tab="${t.id}">${Icons.get(t.icon)}<span>${t.label}</span>${t.id === 'violations' ? '<b class="badge" hidden></b>' : ''}</a>`).join('');
    this.glass = new GlassBar(this);
  }
  badge() {
    const b = $('.badge', this.tabbar), n = this.store.violations.length;
    b.hidden = !n; b.textContent = n;
  }

  go(hash) { if (location.hash === hash) this.route(); else location.hash = hash; }

  login(remember) {
    sessionStorage.setItem('maysan.auth', '1');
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

  route() {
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
    const tab = name === 'run' || name === 'mills' ? 'visits' : name;
    this.tabbar.hidden = name === 'login';
    $$('a', this.tabbar).forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
    this.badge();
    this.glass && this.glass.sync();
    this.mount(cls, params);
    window.scrollTo(0, 0);
  }

  async mount(cls, params) {
    const token = this.token = (this.token || 0) + 1;
    const old = this.root.firstElementChild;
    if (old && !reduceMotion()) { old.classList.add('leave'); await sleep(140); }
    if (token !== this.token) return;
    this.view && this.view.destroy();
    const v = new cls(this, params);
    this.view = v;
    this.root.innerHTML = '';
    const node = v.render();
    node.classList.add('enter');
    this.root.append(node);
  }
}

window.app = new App(); window.app.start();
