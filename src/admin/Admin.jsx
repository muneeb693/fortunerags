import React, { useEffect, useState } from 'react';
import { CircleHelp, ExternalLink, LayoutDashboard, ListTree, LogOut, Menu, Package, Settings as SettingsIcon, Tags, Truck, History } from 'lucide-react';
import { checked, supabase } from '../supabase.js';
import { call, loadAdmin } from './data.js';
import { Confirm, Skeleton } from './ui.jsx';
import { Dashboard, Categories, Activity, Settings } from './Overview.jsx';
import { ProductEditor, ProductList } from './Products.jsx';
import { Inventory, Pricing } from './Operations.jsx';
import './admin.css';

const links = [
  ['/admin/dashboard','Dashboard',LayoutDashboard], ['/admin/products','Products',Package],
  ['/admin/inventory','Inventory',Truck], ['/admin/pricing','Price Management',Tags],
  ['/admin/categories','Categories',ListTree], ['/admin/history','Activity History',History],
  ['/admin/settings','Settings',SettingsIcon],
];

function AuthScreen({ logo, recovery, denied, authError }) {
  const [mode, setMode] = useState('login');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState(null);
  const action = recovery ? 'recovery' : mode;
  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    const data = new FormData(event.currentTarget);
    try {
      if (action === 'recovery') {
        const password = data.get('password');
        if (password !== data.get('confirmPassword')) throw Error('The passwords do not match.');
        await checked(supabase.auth.updateUser({ password }));
        await checked(supabase.auth.signOut({ scope: 'local' }));
        window.location.replace('/admin');
      } else if (action === 'forgot') {
        await checked(supabase.auth.resetPasswordForEmail(data.get('email').trim(), { redirectTo: window.location.origin + '/admin?recovery=1' }));
        setMessage({ text: 'If this address has an account, a reset link will be sent.' });
      } else {
        await checked(supabase.auth.signInWithPassword({ email: data.get('email').trim(), password: data.get('password') }));
      }
    } catch (error) { setMessage({ text: error.message || 'Authentication failed.', error: true }); }
    finally { setPending(false); }
  }

  return <main className="admin a-auth">
    <section className="a-auth-card">
      <img src={logo} alt="" width="60" height="60" />
      <p className="a-brand-label">Fortune Rags and Wipers Exports</p>
      <h1>{action === 'recovery' ? 'Set a new password' : action === 'forgot' ? 'Reset your password' : 'Admin sign in'}</h1>
      {!supabase ? <p role="alert">The admin panel needs a configured Supabase project. See ADMIN_SETUP.md.</p> : <>
        {denied && <p role="alert" className="a-error">{authError || 'This account does not have administrator access.'}</p>}
        <form onSubmit={submit} key={action} className="a-form">
          {action !== 'recovery' && <label>Email <input type="email" name="email" autoComplete="email" required /></label>}
          {action !== 'forgot' && <label>{action === 'recovery' ? 'New password' : 'Password'} <input type="password" name="password" autoComplete={action === 'recovery' ? 'new-password' : 'current-password'} minLength={action === 'recovery' ? 12 : undefined} required /></label>}
          {action === 'recovery' && <label>Confirm password <input type="password" name="confirmPassword" minLength={12} autoComplete="new-password" required /></label>}
          <button className="a-primary" disabled={pending}>{pending ? 'Please wait…' : action === 'recovery' ? 'Update password' : action === 'forgot' ? 'Send reset link' : 'Sign in'}</button>
        </form>
        {action !== 'recovery' && <button className="a-text" onClick={() => { setMode(mode === 'login' ? 'forgot' : 'login'); setMessage(null); }}>{mode === 'login' ? 'Forgot password?' : 'Back to sign in'}</button>}
        {message && <p className={message.error ? 'a-error' : ''} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      </>}
      <a className="a-back" href="/">← Back to website</a>
    </section>
  </main>;
}

function useAdminSession() {
  const [session, setSession] = useState(undefined);
  const [access, setAccess] = useState(null);
  const [recovery, setRecovery] = useState(new URLSearchParams(window.location.search).has('recovery'));
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, active) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(active ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const token = session?.access_token;
  useEffect(() => {
    if (!token) return;
    let active = true;
    call('admin_access').then(allowed => {
      if (!active) return;
      setAccess({ token, allowed });
      if (!allowed) void supabase.auth.signOut({ scope: 'local' });
    }).catch(error => {
      if (active) setAccess({ token, allowed: false, error: error.message });
    });
    return () => { active = false; };
  }, [token]);
  return { session, access, recovery, token };
}

export default function Admin({ route, logo, assetUrl }) {
  const { session, access, recovery, token } = useAdminSession();
  useEffect(() => { document.title = 'Administration | Fortune Rags and Wipers Exports'; }, []);
  if (!supabase) return <AuthScreen logo={logo} />;
  if (session === undefined || (session && access?.token !== token)) return <main className="admin a-auth"><Skeleton /></main>;
  if (!session || !access?.allowed || recovery) return <AuthScreen logo={logo} recovery={Boolean(session && access?.allowed && recovery)} denied={Boolean(access && !access.allowed)} authError={access?.error} />;
  return <AdminShell session={session} route={route} logo={logo} assetUrl={assetUrl} />;
}

function AdminShell({ session, route: initialRoute, logo, assetUrl }) {
  const [location, setLocation] = useState({ route: initialRoute, search: window.location.search });
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const current = location.route === '/admin' ? '/admin/dashboard' : location.route;
  const edit = /^\/admin\/products\/edit\/([0-9a-f-]{36})$/i.exec(current);

  function navigate(href) {
    window.history.pushState(null, '', href);
    setLocation({ route: window.location.pathname, search: window.location.search });
    setMobile(false);
    window.scrollTo(0, 0);
  }
  function followAdminLink(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const url = new URL(link.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/admin/')) return;
    event.preventDefault();
    navigate(url.pathname + url.search);
  }
  useEffect(() => {
    function onBackOrForward() {
      setLocation({ route: window.location.pathname.replace(/\/$/, '') || '/admin', search: window.location.search });
      setMobile(false);
    }
    window.addEventListener('popstate', onBackOrForward);
    return () => window.removeEventListener('popstate', onBackOrForward);
  }, []);

  async function refresh() {
    const updated = await loadAdmin();
    setData(updated);
    setError('');
  }
  useEffect(() => {
    let active = true;
    let running = false;
    async function poll() {
      if (running || document.hidden) return;
      running = true;
      try {
        const snapshot = await loadAdmin();
        if (active) { setData(snapshot); setError(''); }
      } catch (failure) { if (active) setError(failure.message || 'Could not load admin records.'); }
      finally { running = false; }
    }
    void poll();
    const timer = setInterval(() => {
      if (window.location.pathname === '/admin/dashboard' || window.location.pathname === '/admin') void poll();
    }, 15000);
    document.addEventListener('visibilitychange', poll);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', poll); };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.error ? 12000 : 5500);
    return () => clearTimeout(timer);
  }, [notice]);

  async function mutate(action, message, { refreshData = true } = {}) {
    setBusy(true);
    try {
      const result = await action();
      setNotice({ text: message });
      if (refreshData) {
        try { await refresh(); }
        catch { setNotice({ text: message + ' Refresh the page to see the changes.', error: true }); }
      }
      return { ok: true, result };
    } catch (failure) {
      const error = failure.message || 'Could not complete the operation.';
      setNotice({ error: true, text: error });
      return { ok: false, error };
    } finally { setBusy(false); }
  }
  async function logout() {
    const result = await mutate(() => checked(supabase.auth.signOut({ scope: 'local' })), 'Signed out.', { refreshData: false });
    if (result.ok) window.location.replace('/admin');
  }

  const props = { data, assetUrl, mutate, busy, confirm: setDialog, notify: setNotice, navigate, searchParams: new URLSearchParams(location.search) };
  let view;
  if (!data) view = error ? <p className="a-error" role="alert">{error} <button onClick={() => window.location.reload()}>Retry</button></p> : <Skeleton />;
  else if (current === '/admin/dashboard') view = <Dashboard {...props} />;
  else if (current === '/admin/products') view = <ProductList {...props} />;
  else if (current === '/admin/products/new' || edit) view = <ProductEditor {...props} id={edit?.[1]} />;
  else if (current === '/admin/inventory') view = <Inventory {...props} />;
  else if (current === '/admin/pricing') view = <Pricing {...props} />;
  else if (current === '/admin/categories') view = <Categories {...props} />;
  else if (current === '/admin/history') view = <Activity />;
  else if (current === '/admin/settings') view = <Settings {...props} session={session} />;
  else view = <p>Admin page not found. <a href="/admin/dashboard">Open dashboard</a></p>;

  const title = edit ? 'Edit Product' : current === '/admin/products/new' ? 'Add Product' : links.find(([href]) => href === current)?.[1] || 'Administration';
  return <div className={'admin a-shell' + (collapsed ? ' a-collapsed' : '')} onClick={followAdminLink}>
    <aside className={'a-sidebar' + (mobile ? ' a-sidebar-open' : '')} id="admin-navigation">
      <a href="/admin/dashboard" className="a-sidebar-brand"><img src={logo} alt="" /><span>Fortune Rags<small>Administration</small></span></a>
      <nav aria-label="Administration">
        {links.map(([href,label,Icon]) => <a href={href} key={href} title={label} aria-label={label} aria-current={(href === current || (href === '/admin/products' && current.startsWith(href + '/'))) ? 'page' : undefined}><Icon size={19} /><span>{label}</span></a>)}
        <a href="/" title="View Website" aria-label="View Website"><ExternalLink size={19} /><span>View Website</span></a>
        <button onClick={logout} disabled={busy} title="Logout" aria-label="Logout"><LogOut size={19} /><span>Logout</span></button>
      </nav>
    </aside>
    {mobile && <button className="a-scrim" aria-label="Close sidebar" onClick={() => setMobile(false)} />}
    <div className="a-workspace">
      <header className="a-top">
        <button className="a-icon" aria-label="Toggle sidebar" aria-controls="admin-navigation" onClick={() => window.matchMedia('(max-width: 800px)').matches ? setMobile(!mobile) : setCollapsed(!collapsed)}><Menu size={22} /></button>
        <h1>{title}</h1>
        <details className="a-profile"><summary title="Administrator profile"><span>{session.user.email?.slice(0, 1).toUpperCase() || 'A'}</span><span>Account</span></summary>
          <div><p>{session.user.email}</p><a href="/admin/settings"><CircleHelp size={16} /> Settings</a><button onClick={logout} disabled={busy}><LogOut size={16} /> Sign out</button></div>
        </details>
      </header>
      <main className="a-content" key={current + location.search}>{data && error && <p role="alert" className="a-error">{error}</p>}{view}</main>
    </div>
    {dialog && <Confirm dialog={dialog} close={() => setDialog(null)} />}
    {notice && <div className={'a-toast' + (notice.error ? ' a-toast-error' : '')} role={notice.error ? 'alert' : 'status'}>{notice.text}<button onClick={() => setNotice(null)} aria-label="Dismiss notification">×</button></div>}
  </div>;
}
