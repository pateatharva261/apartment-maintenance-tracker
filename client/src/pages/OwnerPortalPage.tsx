import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  api,
  type OwnerDashboard,
  type Complaint,
  type ComplaintCategory,
  type ComplaintPriority,
  type PaymentMode,
  type Receipt,
} from '../api';
import { useAuth } from '../AuthContext';
import { Modal } from '../components/Modal';
import { Notices } from '../components/Notices';
import { PageHeading } from '../components/PageHeading';
import { money } from '../money';

type Dialog = 'pay' | 'contact' | 'report' | 'receipt';
const titles = {
  pay: 'Pay maintenance',
  contact: 'Edit my contact details',
  report: 'Submit complaint',
  receipt: 'Maintenance receipt',
};
const period = (month: number, year: number) =>
  new Date(year, month - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

async function photo(value: FormDataEntryValue | null): Promise<string | undefined> {
  if (!(value instanceof File) || !value.size) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(value.type) || value.size > 512000)
    throw new Error('Choose a JPEG, PNG or WebP photo up to 500 KB.');
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read photo.'));
    reader.readAsDataURL(value);
  });
}

export function OwnerPortalPage() {
  const { login } = useAuth();
  const [data, setData] = useState<OwnerDashboard>();
  const [items, setItems] = useState<Complaint[]>([]);
  const [dialog, setDialog] = useState<Dialog>();
  const [receipt, setReceipt] = useState<Receipt>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const refresh = useCallback(async () => {
    try {
      const [summary, complaints] = await Promise.all([api.dashboard(), api.myComplaints()]);
      setData(summary);
      setItems(complaints);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your residence.');
    }
  }, []);
  useEffect(() => {
    void refresh();
    const update = () => {
      if (!document.hidden) void refresh();
    };
    const timer = window.setInterval(update, 30000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, [refresh]);
  function open(next?: Dialog) {
    setError('');
    setNotice('');
    setDialog(next);
  }
  async function showReceipt(id: string) {
    setBusy(true);
    try {
      setReceipt(await api.receipt(id));
      open('receipt');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load receipt.');
    } finally {
      setBusy(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? '').trim();
    setBusy(true);
    setError('');
    try {
      if (dialog === 'pay') {
        await api.pay(data.month, data.year, field('mode') as PaymentMode);
        setNotice('Payment recorded. Your receipt is available below.');
      } else if (dialog === 'report') {
        await api.report({
          category: field('category') as ComplaintCategory,
          priority: field('priority') as ComplaintPriority,
          description: field('description'),
          image: await photo(form.get('image')),
        });
        setNotice('Complaint submitted.');
      } else if (dialog === 'contact') {
        login(
          await api.editContact({
            residentName: field('residentName'),
            phone: field('phone'),
            email: field('email'),
          }),
        );
        setNotice('Contact details updated.');
      }
      setDialog(undefined);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save.');
    } finally {
      setBusy(false);
    }
  }
  const alert = error && (
    <div role="alert" className="alert alert-error">
      {error}
    </div>
  );
  if (!data)
    return error ? (
      <>
        {alert}
        <button
          className="text-button"
          onClick={() => {
            setError('');
            void refresh();
          }}
        >
          Try again
        </button>
      </>
    ) : (
      <div className="table-state">Loading your residence…</div>
    );
  const { flat, notices, payments, paid, month, year, dues } = data;
  return (
    <>
      <PageHeading
        eyebrow="MY RESIDENCE"
        title={'Flat ' + flat.flatNumber}
        text={flat.residentName + ' · ' + flat.phone + (flat.email ? ' · ' + flat.email : '')}
        action={
          <button className="button button-quiet" onClick={() => open('contact')}>
            Edit My Contact
          </button>
        }
      />
      {!dialog && alert}
      {notice && (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      )}
      <div className="owner-grid">
        <section className="panel owner-dues">
          <div className="eyebrow">MAINTENANCE · {period(month, year).toUpperCase()}</div>
          <h2>{money(dues)} due</h2>
          <span className={'status-pill ' + (paid ? 'status-paid' : 'status-pending')}>
            {paid ? 'Paid' : 'Pending'}
          </span>
          <p>Monthly maintenance {money(flat.monthlyFee)}</p>
          {paid ? (
            <button
              className="button button-quiet"
              disabled={busy}
              onClick={() =>
                void showReceipt(payments.find((p) => p.month === month && p.year === year)!._id)
              }
            >
              Download Receipt
            </button>
          ) : (
            <button className="button button-primary" disabled={busy} onClick={() => open('pay')}>
              Pay Maintenance
            </button>
          )}
        </section>
        <section className="panel portal-panel">
          <div className="panel-heading">
            <h2>Society notices</h2>
          </div>
          <Notices items={notices} />
        </section>
      </div>
      <section className="panel table-panel portal-panel">
        <div className="panel-heading">
          <h2>Payment history</h2>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>MONTH</th>
                <th>PAID ON</th>
                <th>METHOD</th>
                <th>AMOUNT</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p._id}>
                  <td>{period(p.month, p.year)}</td>
                  <td>{new Date(p.paidAt).toLocaleDateString('en-IN')}</td>
                  <td>{p.mode}</td>
                  <td>{money(p.amount)}</td>
                  <td>
                    <button className="text-button" disabled={busy} onClick={() => void showReceipt(p._id)}>
                      Download Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!payments.length && <div className="table-state">No payments recorded yet.</div>}
        </div>
      </section>
      <section className="panel portal-panel">
        <div className="panel-heading">
          <h2>My complaints</h2>
          <button className="button button-primary" onClick={() => open('report')}>
            Submit Complaint
          </button>
        </div>
        {items.map((item) => (
          <article key={item._id} className="complaint-row">
            <div className="complaint-main">
              <strong>{item.category}</strong>{' '}
              <span className={'priority priority-' + item.priority.toLowerCase()}>{item.priority}</span>
              <p>{item.description}</p>
              {item.image && <img className="attachment" src={item.image} alt="Repair attachment" />}
              <small>{new Date(item.createdAt).toLocaleDateString('en-IN')}</small>
            </div>
            <span className={'status-pill complaint-' + item.status.toLowerCase().replace(' ', '-')}>
              {item.status}
            </span>
          </article>
        ))}
        {!items.length && <div className="table-state">No repair requests yet.</div>}
      </section>
      {dialog && (
        <Modal
          title={titles[dialog]}
          onClose={() => {
            if (!busy) open();
          }}
        >
          {dialog === 'receipt' && receipt ? (
            <ReceiptView receipt={receipt} />
          ) : (
            <form className="modal-form" onSubmit={submit}>
              {alert}
              {dialog === 'pay' && (
                <>
                  <p className="modal-copy">
                    {flat.flatNumber} · {period(month, year)} · {money(dues)}
                    <br />
                    Demo payment only. No money will be transferred.
                  </p>
                  <label>
                    METHOD
                    <select name="mode">
                      <option>UPI</option>
                      <option>Cash</option>
                      <option>Card</option>
                      <option>Bank Transfer</option>
                    </select>
                  </label>
                </>
              )}
              {dialog === 'contact' && (
                <>
                  <label>
                    RESIDENT OR TENANT
                    <input required name="residentName" defaultValue={flat.residentName} />
                  </label>
                  <label>
                    PHONE
                    <input type="tel" required name="phone" defaultValue={flat.phone} />
                  </label>
                  <label>
                    EMAIL
                    <input type="email" name="email" defaultValue={flat.email} />
                  </label>
                  <p className="modal-copy">
                    Your phone and email are used to sign in. Changing either clears previous invitations and
                    your password. Use OTP or ask for a new invite.
                  </p>
                </>
              )}
              {dialog === 'report' && (
                <>
                  <label>
                    CATEGORY
                    <select name="category">
                      {['Lift', 'Water Tank', 'Electricity', 'Plumbing', 'Cleaning', 'Other'].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    PRIORITY
                    <select name="priority" defaultValue="Medium">
                      <option>Low</option>
                      <option>Medium</option>
                      <option>High</option>
                    </select>
                  </label>
                  <label>
                    DESCRIPTION
                    <textarea rows={4} required name="description" />
                  </label>
                  <label>
                    PHOTO · OPTIONAL (UP TO 500 KB)
                    <input name="image" type="file" accept="image/jpeg,image/png,image/webp" />
                  </label>
                </>
              )}
              <button disabled={busy} className="button button-primary">
                {dialog === 'pay'
                  ? 'Record ' + money(dues)
                  : dialog === 'report'
                    ? 'Send complaint'
                    : 'Save changes'}
              </button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}

function ReceiptView({ receipt: { payment: p, residentName } }: { receipt: Receipt }) {
  return (
    <>
      <article className="receipt">
        <div className="eyebrow">HAVEN · RESIDENCE MANAGER</div>
        <h2>Maintenance receipt</h2>
        <p>Receipt #{p._id}</p>
        <p>
          {residentName} · Flat {p.flatId.flatNumber}
        </p>
        <p>
          {period(p.month, p.year)} · {p.mode}
        </p>
        <p>Recorded {new Date(p.paidAt).toLocaleString('en-IN')}</p>
        <strong>Paid {money(p.amount)}</strong>
        <p>Demo record. No funds were transferred by Haven.</p>
      </article>
      <button className="button button-primary" onClick={() => window.print()}>
        Print / Save PDF
      </button>
    </>
  );
}
