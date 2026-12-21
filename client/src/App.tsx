import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { api, type Complaint, type ComplaintCategory, type ComplaintPriority, type ComplaintStatus, type Flat, type PaymentMode, type PaymentSummary } from './api';

type View = 'dashboard' | 'flats' | 'complaints';
const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const categories: ComplaintCategory[] = ['Lift', 'Water Tank', 'Electricity', 'Plumbing', 'Cleaning', 'Other'];
const priorities: ComplaintPriority[] = ['Low', 'Medium', 'High'];
const statuses: ComplaintStatus[] = ['Open', 'In Progress', 'Resolved'];
const modes: PaymentMode[] = ['UPI', 'Cash', 'Bank Transfer', 'Card'];

function App() {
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
  const refreshSummary = useCallback(async () => setSummary(await api.getPaymentSummary(month, year)), [month, year]);
  const refreshComplaints = useCallback(async () => setComplaints(await api.listComplaints()), []);

  const refreshCurrent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (view === 'dashboard') await Promise.all([refreshFlats(), refreshSummary()]);
      else if (view === 'flats') await refreshFlats();
      else await refreshComplaints();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load data.');
    } finally {
      setLoading(false);
    }
  }, [view, refreshFlats, refreshSummary, refreshComplaints]);

  useEffect(() => { void refreshCurrent(); }, [refreshCurrent]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <div className="layout">
      <aside className="sidebar">
        <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); setView('dashboard'); }}><span className="brand-mark">h</span><span>haven<span className="brand-period">.</span><small>RESIDENCE MANAGER</small></span></a>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          <NavItem active={view === 'dashboard'} icon="▦" label="Dashboard" onClick={() => setView('dashboard')} />
          <NavItem active={view === 'flats'} icon="⌂" label="Flats directory" onClick={() => setView('flats')} />
          <NavItem active={view === 'complaints'} icon="▤" label="Complaints" badge={complaints.filter((item) => item.status !== 'Resolved').length || undefined} onClick={() => setView('complaints')} />
        </nav>
        <div className="sidebar-foot"><span className="online-dot" /> Community portal <span className="version">v1.0</span></div>
      </aside>
      <main className="main-content">
        <header className="topbar"><div className="breadcrumbs">Haven <span>/</span> <strong>{view === 'dashboard' ? 'Overview' : view === 'flats' ? 'Flats directory' : 'Complaints'}</strong></div><div className="topbar-user"><span className="today-label">{new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date())}</span><span className="avatar">A</span><span className="user-name">Admin</span></div></header>
        <div className="page-wrap">
          {error && <div className="alert alert-error" role="alert"><span>{error}</span><button className="text-button" onClick={() => void refreshCurrent()}>Try again</button></div>}
          {notice && <div className="alert alert-success" role="status">✓ {notice}</div>}
          {view === 'dashboard' && <Dashboard flats={flats} summary={summary} month={month} year={year} setMonth={setMonth} setYear={setYear} loading={loading} onPayment={async (payload) => { try { await api.createPayment(payload); setError(''); setNotice('Payment recorded successfully.'); await refreshCurrent(); } catch (err) { setError(err instanceof Error ? err.message : 'Unable to record payment.'); } }} />}
          {view === 'flats' && <FlatsView flats={flats} loading={loading} onRefresh={refreshCurrent} onNotice={setNotice} onError={setError} />}
          {view === 'complaints' && <ComplaintsView complaints={complaints} loading={loading} onRefresh={refreshCurrent} onNotice={setNotice} onError={setError} />}
          <footer className="page-footer">Haven Residence Manager <span>•</span> Keeping your community in good shape.</footer>
        </div>
      </main>
    </div>
  );
}

function NavItem({ active, icon, label, badge, onClick }: { active: boolean; icon: string; label: string; badge?: number; onClick: () => void }) {
  return <button className={`nav-item${active ? ' active' : ''}`} onClick={onClick}><span className="nav-icon">{icon}</span>{label}{badge ? <span className="nav-badge">{badge}</span> : null}</button>;
}

function PageHeading({ eyebrow, title, text, action }: { eyebrow: string; title: string; text: string; action?: ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{text}</p></div>{action}</div>;
}

function Dashboard({ flats, summary, month, year, setMonth, setYear, loading, onPayment }: {
  flats: Flat[]; summary: PaymentSummary | null; month: number; year: number; setMonth: (value: number) => void; setYear: (value: number) => void; loading: boolean;
  onPayment: (payload: { flatId: string; month: number; year: number; amount: number; mode: PaymentMode }) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [payFlat, setPayFlat] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [saving, setSaving] = useState(false);
  const paymentsByFlat = useMemo(() => new Map((summary?.payments ?? []).map((payment) => [payment.flatId._id, payment])), [summary]);
  const rows = flats.filter((flat) => {
    const paid = paymentsByFlat.has(flat._id);
    return flat.flatNumber.toLowerCase().includes(search.toLowerCase()) && (filter === 'all' || (filter === 'paid' ? paid : !paid));
  });
  const paidPercent = summary?.totalFlats ? Math.round(summary.paidCount / summary.totalFlats * 100) : 0;
  async function submitPayment(event: FormEvent) {
    event.preventDefault();
    const flat = flats.find((item) => item._id === payFlat);
    if (!flat) return;
    setSaving(true);
    try { await onPayment({ flatId: flat._id, month, year, amount: flat.monthlyFee, mode: payMode }); setPayFlat(''); }
    finally { setSaving(false); }
  }
  return <>
    <PageHeading eyebrow="COMMUNITY AT A GLANCE" title="Good morning, Admin" text="Here’s what’s happening at your residence today." action={<div className="period-select"><span>VIEWING PERIOD</span><select aria-label="Month" value={month} onChange={(event) => setMonth(Number(event.target.value))}>{months.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}</select><select aria-label="Year" value={year} onChange={(event) => setYear(Number(event.target.value))}>{[year - 1, year, year + 1].map((item) => <option key={item}>{item}</option>)}</select></div>} />
    <section className="stat-grid" aria-label="Monthly overview">
      <StatCard label="EXPECTED DUES" value={money(summary?.expectedAmount ?? 0)} hint="Monthly maintenance" icon="₹" tone="green" />
      <StatCard label="COLLECTED" value={money(summary?.paidAmount ?? 0)} hint={`${summary?.paidCount ?? 0} of ${summary?.totalFlats ?? 0} flats paid`} icon="↗" tone="mint" />
      <StatCard label="PENDING" value={String(summary?.pendingCount ?? 0).padStart(2, '0')} hint={`${money(Math.max(0, (summary?.expectedAmount ?? 0) - (summary?.paidAmount ?? 0)))} outstanding`} icon="◷" tone="amber" />
      <StatCard label="TOTAL FLATS" value={String(flats.length).padStart(2, '0')} hint="Registered residences" icon="⌂" tone="blue" />
    </section>
    <section className="content-grid">
      <div className="panel collection-panel"><div className="panel-heading"><div><div className="eyebrow">MONTHLY COLLECTION</div><h2>Dues progress</h2></div><span className="soft-pill">{months[month - 1]} {year}</span></div>
        <div className="progress-summary"><div><strong>{paidPercent}%</strong><span>collected</span></div><div className="progress-values"><span>{money(summary?.paidAmount ?? 0)} received</span><span>{money(Math.max(0, (summary?.expectedAmount ?? 0) - (summary?.paidAmount ?? 0)))} remaining</span></div></div>
        <div className="progress-track"><div style={{ width: `${paidPercent}%` }} /></div>
        <div className="progress-caption"><span><i className="legend-dot paid-dot" /> Paid ({summary?.paidCount ?? 0})</span><span><i className="legend-dot pending-dot" /> Pending ({summary?.pendingCount ?? 0})</span></div>
        <div className="collection-note"><span className="note-icon">✦</span><span><strong>Keep the momentum going</strong><small>{summary?.pendingCount ? `${summary.pendingCount} ${summary.pendingCount === 1 ? 'home is' : 'homes are'} yet to complete this month's dues.` : 'All dues are up to date this month.'}</small></span></div>
      </div>
      <div className="panel quick-panel"><div className="panel-heading"><div><div className="eyebrow">QUICK ACTION</div><h2>Record a payment</h2></div><span className="action-icon">↗</span></div>
        {summary?.unpaidFlats.length ? <form onSubmit={(event) => void submitPayment(event)} className="quick-form"><label>SELECT FLAT<select required value={payFlat} onChange={(event) => setPayFlat(event.target.value)}><option value="">Choose a residence</option>{summary.unpaidFlats.map((flat) => <option key={flat._id} value={flat._id}>{flat.flatNumber} · {flat.residentName}</option>)}</select></label><label>PAYMENT METHOD<select value={payMode} onChange={(event) => setPayMode(event.target.value as PaymentMode)}>{modes.map((mode) => <option key={mode}>{mode}</option>)}</select></label><button className="button button-primary full-button" disabled={!payFlat || saving}>{saving ? 'Saving…' : `Record ${payFlat ? money(flats.find((flat) => flat._id === payFlat)?.monthlyFee ?? 0) : 'payment'}`} <span>→</span></button></form> : <div className="empty-callout">{loading ? 'Loading residences…' : flats.length ? 'All residences have paid for this period.' : 'Add a flat to start recording dues.'}</div>}
      </div>
    </section>
    <section className="panel table-panel"><div className="panel-heading table-heading"><div><div className="eyebrow">RESIDENCE LEDGER</div><h2>Flat payment status</h2></div><div className="table-tools"><div className="searchbox"><span>⌕</span><input placeholder="Search flat..." value={search} onChange={(event) => setSearch(event.target.value)} /></div><select aria-label="Filter payments" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">All flats</option><option value="paid">Paid</option><option value="pending">Pending</option></select></div></div>
      <div className="table-scroll"><table><thead><tr><th>FLAT</th><th>RESIDENT</th><th>MONTHLY DUES</th><th>PAYMENT METHOD</th><th>STATUS</th><th /></tr></thead><tbody>{rows.map((flat) => { const payment = paymentsByFlat.get(flat._id); return <tr key={flat._id}><td><span className="flat-code">{flat.flatNumber}</span></td><td><span className="resident-cell"><span className="mini-avatar">{flat.residentName.charAt(0).toUpperCase()}</span>{flat.residentName}</span></td><td>{money(flat.monthlyFee)}</td><td>{payment ? payment.mode : <span className="muted">—</span>}</td><td><span className={`status-pill ${payment ? 'status-paid' : 'status-pending'}`}><i />{payment ? 'Paid' : 'Pending'}</span></td><td>{!payment && <button className="row-action" onClick={() => setPayFlat(flat._id)}>Record payment <span>→</span></button>}</td></tr>; })}</tbody></table>{loading && <div className="table-state">Loading payment records…</div>}{!loading && !rows.length && <div className="table-state">No flats match this filter.</div>}</div>
    </section>
  </>;
}

function StatCard({ label, value, hint, icon, tone }: { label: string; value: string; hint: string; icon: string; tone: string }) {
  return <article className="stat-card"><div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}>{icon}</span></div><strong>{value}</strong><small>{hint}</small></article>;
}

function FlatsView({ flats, loading, onRefresh, onNotice, onError }: { flats: Flat[]; loading: boolean; onRefresh: () => Promise<void>; onNotice: (message: string) => void; onError: (message: string) => void }) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Flat | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const filtered = flats.filter((flat) => `${flat.flatNumber} ${flat.residentName} ${flat.phone}`.toLowerCase().includes(query.toLowerCase()));
  async function saveFlat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const payload = { flatNumber: String(data.get('flatNumber')).trim().toUpperCase(), residentName: String(data.get('residentName')).trim(), phone: String(data.get('phone')).trim(), monthlyFee: Number(data.get('monthlyFee')) };
    setSaving(true);
    try { if (editing) await api.updateFlat(editing._id, payload); else await api.createFlat(payload); await onRefresh(); setFormOpen(false); setEditing(null); onNotice(editing ? 'Flat details updated.' : 'Flat added to the directory.'); }
    catch (err) { onError(err instanceof Error ? err.message : 'Unable to save flat.'); }
    finally { setSaving(false); }
  }
  async function removeFlat(flat: Flat) {
    if (!window.confirm(`Delete flat ${flat.flatNumber} from the directory?`)) return;
    try { await api.deleteFlat(flat._id); await onRefresh(); onNotice(`${flat.flatNumber} was removed.`); }
    catch (err) { onError(err instanceof Error ? err.message : 'Unable to delete flat.'); }
  }
  function openEdit(flat: Flat) { setEditing(flat); setFormOpen(true); }
  return <>
    <PageHeading eyebrow="RESIDENCE MANAGEMENT" title="Flats directory" text="Manage homes, resident details, and monthly maintenance dues." action={<button className="button button-primary" onClick={() => { setEditing(null); setFormOpen(true); }}><span className="plus">+</span> Add a flat</button>} />
    <section className="directory-summary"><div><span className="directory-icon">⌂</span><span><strong>{flats.length} residences</strong><small>Registered in your community</small></span></div><span className="directory-total">Monthly dues total <strong>{money(flats.reduce((total, flat) => total + flat.monthlyFee, 0))}</strong></span></section>
    <section className="panel directory-panel"><div className="panel-heading table-heading"><div><div className="eyebrow">ALL RESIDENCES</div><h2>Resident directory <span className="count-chip">{filtered.length}</span></h2></div><div className="searchbox wide-search"><span>⌕</span><input aria-label="Search residents" placeholder="Search by flat, name or phone..." value={query} onChange={(event) => setQuery(event.target.value)} /></div></div>
      <div className="table-scroll"><table><thead><tr><th>FLAT</th><th>RESIDENT</th><th>PHONE</th><th>MONTHLY DUES</th><th> </th></tr></thead><tbody>{filtered.map((flat) => <tr key={flat._id}><td><span className="flat-code">{flat.flatNumber}</span></td><td><span className="resident-cell"><span className="mini-avatar">{flat.residentName.charAt(0).toUpperCase()}</span>{flat.residentName}</span></td><td>{flat.phone}</td><td>{money(flat.monthlyFee)}</td><td className="actions-cell"><button className="icon-button" aria-label={`Edit flat ${flat.flatNumber}`} onClick={() => openEdit(flat)}>✎</button><button className="icon-button danger-icon" aria-label={`Delete flat ${flat.flatNumber}`} onClick={() => void removeFlat(flat)}>⌫</button></td></tr>)}</tbody></table>{loading && <div className="table-state">Loading residences…</div>}{!loading && !filtered.length && <div className="empty-state"><span>⌂</span><strong>{query ? 'No matching residences' : 'Your directory is empty'}</strong><p>{query ? 'Try another search.' : 'Add your first flat to get started.'}</p>{!query && <button className="button button-primary" onClick={() => setFormOpen(true)}>Add a flat</button>}</div>}</div>
    </section>
    {formOpen && <Modal title={editing ? `Edit ${editing.flatNumber}` : 'Add a residence'} onClose={() => { setFormOpen(false); setEditing(null); }}><p className="modal-copy">{editing ? 'Update the resident and dues information below.' : 'Add a home and its primary resident to the directory.'}</p><form className="modal-form" onSubmit={(event) => void saveFlat(event)}><label>FLAT NUMBER<input name="flatNumber" required placeholder="e.g. A-204" defaultValue={editing?.flatNumber} /></label><label>RESIDENT NAME<input name="residentName" required placeholder="Full name" defaultValue={editing?.residentName} /></label><label>PHONE NUMBER<input name="phone" required type="tel" placeholder="Contact number" defaultValue={editing?.phone} /></label><label>MONTHLY MAINTENANCE (₹)<input name="monthlyFee" required type="number" min="1" placeholder="2500" defaultValue={editing?.monthlyFee} /></label><div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => { setFormOpen(false); setEditing(null); }}>Cancel</button><button disabled={saving} className="button button-primary">{saving ? 'Saving…' : editing ? 'Save changes' : 'Add residence'}</button></div></form></Modal>}
  </>;
}

function ComplaintsView({ complaints, loading, onRefresh, onNotice, onError }: { complaints: Complaint[]; loading: boolean; onRefresh: () => Promise<void>; onNotice: (message: string) => void; onError: (message: string) => void }) {
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [priorityFilter, setPriorityFilter] = useState('All priorities');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const filtered = complaints.filter((item) => (statusFilter === 'All statuses' || item.status === statusFilter) && (priorityFilter === 'All priorities' || item.priority === priorityFilter));
  async function createComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const payload = { flatNumber: String(data.get('flatNumber')).trim(), category: String(data.get('category')) as ComplaintCategory, description: String(data.get('description')).trim(), priority: String(data.get('priority')) as ComplaintPriority };
    setSaving(true);
    try { await api.createComplaint(payload); await onRefresh(); setFormOpen(false); onNotice('Complaint submitted.'); }
    catch (err) { onError(err instanceof Error ? err.message : 'Unable to submit complaint.'); }
    finally { setSaving(false); }
  }
  async function updateStatus(item: Complaint, status: ComplaintStatus) {
    try { await api.updateComplaint(item._id, { status }); await onRefresh(); onNotice(`Complaint ${status.toLowerCase()}.`); }
    catch (err) { onError(err instanceof Error ? err.message : 'Unable to update complaint.'); }
  }
  async function removeComplaint(item: Complaint) {
    if (!window.confirm(`Delete the ${item.category.toLowerCase()} complaint for ${item.flatNumber}?`)) return;
    try { await api.deleteComplaint(item._id); await onRefresh(); onNotice('Complaint deleted.'); }
    catch (err) { onError(err instanceof Error ? err.message : 'Unable to delete complaint.'); }
  }
  const openCount = complaints.filter((item) => item.status === 'Open').length;
  const progressCount = complaints.filter((item) => item.status === 'In Progress').length;
  const resolvedCount = complaints.filter((item) => item.status === 'Resolved').length;
  return <>
    <PageHeading eyebrow="COMMUNITY CARE" title="Complaints" text="Track resident requests and keep every issue moving forward." action={<button className="button button-primary" onClick={() => setFormOpen(true)}><span className="plus">+</span> New complaint</button>} />
    <section className="complaint-stats"><div><span className="complaint-stat-icon open-icon">◷</span><span><small>OPEN</small><strong>{String(openCount).padStart(2, '0')}</strong></span></div><div><span className="complaint-stat-icon progress-icon">↗</span><span><small>IN PROGRESS</small><strong>{String(progressCount).padStart(2, '0')}</strong></span></div><div><span className="complaint-stat-icon resolved-icon">✓</span><span><small>RESOLVED</small><strong>{String(resolvedCount).padStart(2, '0')}</strong></span></div><div className="complaint-stat-end"><span className="eyebrow">TOTAL REQUESTS</span><strong>{complaints.length}</strong></div></section>
    <section className="panel directory-panel"><div className="panel-heading table-heading"><div><div className="eyebrow">RESIDENT REQUESTS</div><h2>Complaint log <span className="count-chip">{filtered.length}</span></h2></div><div className="table-tools"><select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select><select aria-label="Filter by priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}><option>All priorities</option>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></div></div>
      <div className="complaint-list">{filtered.map((item) => <article className="complaint-row" key={item._id}><span className={`category-symbol category-${item.category.toLowerCase().replace(' ', '-')}`}>{item.category === 'Lift' ? '↟' : item.category === 'Water Tank' ? '≈' : item.category === 'Electricity' ? 'ϟ' : item.category === 'Plumbing' ? '⌁' : item.category === 'Cleaning' ? '✧' : '•'}</span><div className="complaint-main"><div className="complaint-title"><strong>{item.category}</strong><span className={`priority priority-${item.priority.toLowerCase()}`}>{item.priority} priority</span></div><p>{item.description}</p><div className="complaint-meta"><span>Flat <strong>{item.flatNumber}</strong></span><span>·</span><span>{new Date(item.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div></div><select aria-label={`Status for ${item.category} complaint in ${item.flatNumber}`} className={`status-select complaint-${item.status.toLowerCase().replace(' ', '-')}`} value={item.status} onChange={(event) => void updateStatus(item, event.target.value as ComplaintStatus)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select><button className="icon-button danger-icon" aria-label={`Delete complaint for ${item.flatNumber}`} onClick={() => void removeComplaint(item)}>⌫</button></article>)}
      {loading && <div className="table-state">Loading complaints…</div>}{!loading && !filtered.length && <div className="empty-state"><span>▤</span><strong>{complaints.length ? 'No complaints match these filters' : 'Nothing to fix right now'}</strong><p>{complaints.length ? 'Adjust the filters to see more requests.' : 'New resident requests will appear here.'}</p></div>}</div>
    </section>
    {formOpen && <Modal title="Log a complaint" onClose={() => setFormOpen(false)}><p className="modal-copy">Capture the details so your team can follow up.</p><form className="modal-form" onSubmit={(event) => void createComplaint(event)}><label>FLAT NUMBER<input name="flatNumber" required placeholder="e.g. A-204" /></label><label>ISSUE CATEGORY<select name="category" required>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>PRIORITY<select name="priority" defaultValue="Medium">{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select></label><label>DESCRIPTION<textarea name="description" required rows={4} placeholder="Describe the issue and any helpful details..." /></label><div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setFormOpen(false)}>Cancel</button><button disabled={saving} className="button button-primary">{saving ? 'Submitting…' : 'Submit complaint'}</button></div></form></Modal>}
  </>;
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  useEffect(() => { function closeOnEscape(event: KeyboardEvent) { if (event.key === 'Escape') onClose(); } window.addEventListener('keydown', closeOnEscape); return () => window.removeEventListener('keydown', closeOnEscape); }, [onClose]);
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><h2 id="modal-title">{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}>×</button></div>{children}</section></div>;
}

export default App;
