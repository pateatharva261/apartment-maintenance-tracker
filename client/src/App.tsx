import { useCallback, useEffect, useState } from 'react';
import { api, type Flat, type PaymentSummary, type Complaint } from './api';
import { DashboardPage } from './pages/DashboardPage';
import { FlatsPage } from './pages/FlatsPage';
import { ComplaintsPage } from './pages/ComplaintsPage';

import { useAuth } from './AuthContext';
import { LoginPage } from './pages/LoginPage';
import { BuildingPage } from './pages/BuildingPage';
import { OwnerPortalPage } from './pages/OwnerPortalPage';

type View = 'dashboard' | 'flats' | 'complaints' | 'notices' | 'expenses';
const titles = {
  dashboard: 'Overview',
  flats: 'Flats directory',
  complaints: 'Complaints',
  notices: 'Notices',
  expenses: 'Expenses',
};

function App() {
  const { profile, logout } = useAuth();
  const [code, setCode] = useState(() => new URLSearchParams(location.hash.slice(1)).get('invite') || '');
  useEffect(() => {
    function sync() {
      setCode(new URLSearchParams(location.hash.slice(1)).get('invite') || '');
    }
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    if (profile && !location.hash) setCode('');
  }, [profile]);
  if (!profile) return <LoginPage key={code} code={code} />;
  if (code && location.hash.startsWith('#invite='))
    return (
      <main className="login-wrap">
        <div className="panel login-card">
          <h2>Open owner invitation?</h2>
          <p>Sign out of your current account to set up the owner account.</p>
          <button className="button button-primary" onClick={logout}>
            Sign out and continue
          </button>{' '}
          <button
            className="text-button"
            onClick={() => {
              location.hash = '';
              setCode('');
            }}
          >
            Cancel
          </button>
        </div>
      </main>
    );
  return <Workspace key={profile.user._id} />;
}

function Workspace() {
  const { profile, logout } = useAuth();
  const user = profile!.user;
  const owner = user.role === 'owner';
  const badge = owner ? 'Flat Owner — ' + profile!.flat?.flatNumber : 'Manager';
  const [view, setView] = useState<View>('dashboard');
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [flats, setFlats] = useState<Flat[]>([]);
  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refreshFlats = useCallback(async () => setFlats(await api.listFlats()), []);
  const refreshSummary = useCallback(
    async () => setSummary(await api.getPaymentSummary(month, year)),
    [month, year],
  );
  const refreshComplaints = useCallback(async () => setComplaints(await api.listComplaints()), []);

  const refreshCurrent = useCallback(async () => {
    if (owner || view === 'notices' || view === 'expenses') {
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (view === 'dashboard') await Promise.all([refreshFlats(), refreshSummary()]);
      else if (view === 'flats') await refreshFlats();
      else if (view === 'complaints') await refreshComplaints();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load data.');
    } finally {
      setLoading(false);
    }
  }, [owner, view, refreshFlats, refreshSummary, refreshComplaints]);

  useEffect(() => {
    void refreshCurrent();
  }, [refreshCurrent]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <div className="layout">
      <aside className="sidebar">
        <a
          className="brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            setView('dashboard');
          }}
        >
          <span className="brand-mark">h</span>
          <span>
            haven<span className="brand-period">.</span>
            <small>RESIDENCE MANAGER</small>
          </span>
        </a>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {owner ? (
            <NavItem icon="⌂" active label="My residence" onClick={() => window.scrollTo(0, 0)} />
          ) : (
            <>
              {' '}
              <NavItem
                active={view === 'dashboard'}
                icon="▦"
                label="Dashboard"
                onClick={() => setView('dashboard')}
              />
              <NavItem
                active={view === 'flats'}
                icon="⌂"
                label="Flats directory"
                onClick={() => setView('flats')}
              />
              <NavItem
                active={view === 'complaints'}
                icon="▤"
                label="Complaints"
                badge={complaints.filter((item) => item.status !== 'Resolved').length || undefined}
                onClick={() => setView('complaints')}
              />
              <NavItem
                active={view === 'notices'}
                label="Notices"
                icon="✉"
                onClick={() => setView('notices')}
              />
              <NavItem
                active={view === 'expenses'}
                label="Expenses"
                icon="₹"
                onClick={() => setView('expenses')}
              />
            </>
          )}
        </nav>
        <div className="identity">
          <strong>{user.name}</strong>
          <small>{badge}</small>
          <button
            aria-label="Logout"
            className="text-button"
            onClick={() => {
              location.hash = '';
              logout();
            }}
          >
            ↪ <span>Logout</span>
          </button>
        </div>
        <div className="sidebar-foot">
          <span className="online-dot" /> Community portal <span className="version">v1.0</span>
        </div>
      </aside>
      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs">
            Haven <span>/</span> <strong>{owner ? 'My residence' : titles[view]}</strong>
          </div>
          <div className="topbar-user">
            <span className="today-label">
              {new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(
                new Date(),
              )}
            </span>
            <span className="avatar">{user.name[0]}</span>
            <span className="user-name">{badge}</span>
          </div>
        </header>
        <div className="page-wrap">
          {owner ? (
            <OwnerPortalPage />
          ) : (
            <>
              {' '}
              {error && (
                <div className="alert alert-error" role="alert">
                  <span>{error}</span>
                  <button className="text-button" onClick={() => void refreshCurrent()}>
                    Try again
                  </button>
                </div>
              )}
              {notice && (
                <div className="alert alert-success" role="status">
                  ✓ {notice}
                </div>
              )}
              {view === 'dashboard' && (
                <DashboardPage
                  flats={flats}
                  summary={summary}
                  month={month}
                  year={year}
                  setMonth={setMonth}
                  setYear={setYear}
                  loading={loading}
                  onPayment={async (payload) => {
                    try {
                      await api.createPayment(payload);
                      setError('');
                      setNotice('Payment recorded successfully.');
                      await refreshCurrent();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Unable to record payment.');
                    }
                  }}
                />
              )}
              {view === 'flats' && (
                <FlatsPage
                  flats={flats}
                  loading={loading}
                  onRefresh={refreshCurrent}
                  onNotice={setNotice}
                  onError={setError}
                />
              )}
              {view === 'complaints' && (
                <ComplaintsPage
                  complaints={complaints}
                  loading={loading}
                  onRefresh={refreshCurrent}
                  onNotice={setNotice}
                  onError={setError}
                />
              )}
              {(view === 'expenses' || view === 'notices') && (
                <BuildingPage key={view} expenses={view === 'expenses'} />
              )}
            </>
          )}{' '}
          <footer className="page-footer">
            Haven Residence Manager <span>•</span> Keeping your community in good shape.
          </footer>
        </div>
      </main>
    </div>
  );
}

function NavItem({
  active,
  icon,
  label,
  badge,
  onClick,
}: {
  active: boolean;
  icon: string;
  label: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button aria-label={label} className={`nav-item${active ? ' active' : ''}`} onClick={onClick}>
      <span className="nav-icon">{icon}</span>
      {label}
      {badge ? <span className="nav-badge">{badge}</span> : null}
    </button>
  );
}

export default App;
