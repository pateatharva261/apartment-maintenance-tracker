import { useMemo, useState, type FormEvent } from 'react';
import type { Flat, PaymentMode, PaymentSummary } from '../api';
import { StatCard } from '../components/StatCard';
import { PageHeading } from '../components/PageHeading';
import { money } from '../money';

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const modes: PaymentMode[] = ['UPI', 'Cash', 'Bank Transfer', 'Card'];

export function DashboardPage({
  flats,
  summary,
  month,
  year,
  setMonth,
  setYear,
  loading,
  onPayment,
}: {
  flats: Flat[];
  summary: PaymentSummary | null;
  month: number;
  year: number;
  setMonth: (value: number) => void;
  setYear: (value: number) => void;
  loading: boolean;
  onPayment: (payload: {
    flatId: string;
    month: number;
    year: number;
    amount: number;
    mode: PaymentMode;
  }) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [payFlat, setPayFlat] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('UPI');
  const [saving, setSaving] = useState(false);
  const paymentsByFlat = useMemo(
    () => new Map((summary?.payments ?? []).map((payment) => [payment.flatId._id, payment])),
    [summary],
  );
  const rows = flats.filter((flat) => {
    const paid = paymentsByFlat.has(flat._id);
    return (
      flat.flatNumber.toLowerCase().includes(search.toLowerCase()) &&
      (filter === 'all' || (filter === 'paid' ? paid : !paid))
    );
  });
  const paidPercent = summary?.totalFlats ? Math.round((summary.paidCount / summary.totalFlats) * 100) : 0;
  async function submitPayment(event: FormEvent) {
    event.preventDefault();
    const flat = flats.find((item) => item._id === payFlat);
    if (!flat) return;
    setSaving(true);
    try {
      await onPayment({ flatId: flat._id, month, year, amount: flat.monthlyFee, mode: payMode });
      setPayFlat('');
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="COMMUNITY AT A GLANCE"
        title="Maintenance overview"
        text="Here’s what’s happening at your residence today."
        action={
          <div className="period-select">
            <span>VIEWING PERIOD</span>
            <select
              aria-label="Month"
              value={month}
              onChange={(event) => setMonth(Number(event.target.value))}
            >
              {months.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select aria-label="Year" value={year} onChange={(event) => setYear(Number(event.target.value))}>
              {[year - 1, year, year + 1].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        }
      />
      <section className="stat-grid" aria-label="Monthly overview">
        <StatCard
          label="EXPECTED DUES"
          value={money(summary?.expectedAmount ?? 0)}
          hint="Monthly maintenance"
          icon="₹"
          tone="green"
        />
        <StatCard
          label="COLLECTED"
          value={money(summary?.paidAmount ?? 0)}
          hint={`${summary?.paidCount ?? 0} of ${summary?.totalFlats ?? 0} flats paid`}
          icon="↗"
          tone="mint"
        />
        <StatCard
          label="PENDING"
          value={String(summary?.pendingCount ?? 0).padStart(2, '0')}
          hint={`${money(Math.max(0, (summary?.expectedAmount ?? 0) - (summary?.paidAmount ?? 0)))} outstanding`}
          icon="◷"
          tone="amber"
        />
        <StatCard
          label="TOTAL FLATS"
          value={String(flats.length).padStart(2, '0')}
          hint="Registered residences"
          icon="⌂"
          tone="blue"
        />
      </section>
      <section className="content-grid">
        <div className="panel collection-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">MONTHLY COLLECTION</div>
              <h2>Dues progress</h2>
            </div>
            <span className="soft-pill">
              {months[month - 1]} {year}
            </span>
          </div>
          <div className="progress-summary">
            <div>
              <strong>{paidPercent}%</strong>
              <span>collected</span>
            </div>
            <div className="progress-values">
              <span>{money(summary?.paidAmount ?? 0)} received</span>
              <span>
                {money(Math.max(0, (summary?.expectedAmount ?? 0) - (summary?.paidAmount ?? 0)))} remaining
              </span>
            </div>
          </div>
          <div className="progress-track">
            <div style={{ width: `${paidPercent}%` }} />
          </div>
          <div className="progress-caption">
            <span>
              <i className="legend-dot paid-dot" /> Paid ({summary?.paidCount ?? 0})
            </span>
            <span>
              <i className="legend-dot pending-dot" /> Pending ({summary?.pendingCount ?? 0})
            </span>
          </div>
          <div className="collection-note">
            <span className="note-icon">✦</span>
            <span>
              <strong>Keep the momentum going</strong>
              <small>
                {summary?.pendingCount
                  ? `${summary.pendingCount} ${summary.pendingCount === 1 ? 'home is' : 'homes are'} yet to complete this month's dues.`
                  : 'All dues are up to date this month.'}
              </small>
            </span>
          </div>
        </div>
        <div className="panel quick-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">QUICK ACTION</div>
              <h2>Record a payment</h2>
            </div>
            <span className="action-icon">↗</span>
          </div>
          {summary?.unpaidFlats.length ? (
            <form onSubmit={(event) => void submitPayment(event)} className="quick-form">
              <label>
                SELECT FLAT
                <select required value={payFlat} onChange={(event) => setPayFlat(event.target.value)}>
                  <option value="">Choose a residence</option>
                  {flats
                    .filter((flat) => !paymentsByFlat.has(flat._id))
                    .map((flat) => (
                      <option key={flat._id} value={flat._id}>
                        {flat.flatNumber} · {flat.residentName}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                PAYMENT METHOD
                <select value={payMode} onChange={(event) => setPayMode(event.target.value as PaymentMode)}>
                  {modes.map((mode) => (
                    <option key={mode}>{mode}</option>
                  ))}
                </select>
              </label>
              <button className="button button-primary full-button" disabled={!payFlat || saving}>
                {saving
                  ? 'Saving…'
                  : `Record ${payFlat ? money(flats.find((flat) => flat._id === payFlat)?.monthlyFee ?? 0) : 'payment'}`}{' '}
                <span>→</span>
              </button>
            </form>
          ) : (
            <div className="empty-callout">
              {loading
                ? 'Loading residences…'
                : flats.length
                  ? 'All residences have paid for this period.'
                  : 'Add a flat to start recording dues.'}
            </div>
          )}
        </div>
      </section>
      <section className="panel table-panel">
        <div className="panel-heading table-heading">
          <div>
            <div className="eyebrow">RESIDENCE LEDGER</div>
            <h2>Flat payment status</h2>
          </div>
          <div className="table-tools">
            <div className="searchbox">
              <span>⌕</span>
              <input
                placeholder="Search flat..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <select
              aria-label="Filter payments"
              value={filter}
              onChange={(event) => setFilter(event.target.value as typeof filter)}
            >
              <option value="all">All flats</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>FLAT</th>
                <th>RESIDENT</th>
                <th>MONTHLY DUES</th>
                <th>PAYMENT METHOD</th>
                <th>STATUS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((flat) => {
                const payment = paymentsByFlat.get(flat._id);
                return (
                  <tr key={flat._id}>
                    <td>
                      <span className="flat-code">{flat.flatNumber}</span>
                    </td>
                    <td>
                      <span className="resident-cell">
                        <span className="mini-avatar">{flat.residentName.charAt(0).toUpperCase()}</span>
                        {flat.residentName}
                      </span>
                    </td>
                    <td>{money(flat.monthlyFee)}</td>
                    <td>{payment ? payment.mode : <span className="muted">—</span>}</td>
                    <td>
                      <span className={`status-pill ${payment ? 'status-paid' : 'status-pending'}`}>
                        <i />
                        {payment ? 'Paid' : 'Pending'}
                      </span>
                    </td>
                    <td>
                      {!payment && (
                        <button className="row-action" onClick={() => setPayFlat(flat._id)}>
                          Record payment <span>→</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {loading && <div className="table-state">Loading payment records…</div>}
          {!loading && !rows.length && <div className="table-state">No flats match this filter.</div>}
        </div>
      </section>
    </>
  );
}
