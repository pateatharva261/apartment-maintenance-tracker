import { useEffect, useState, type FormEvent } from 'react';
import { api, type Notice, type Expense } from '../api';
import { PageHeading } from '../components/PageHeading';
import { Modal } from '../components/Modal';
import { Notices } from '../components/Notices';
import { money } from '../money';

export function BuildingPage({ expenses }: { expenses: boolean }) {
  const [costs, setCosts] = useState<Expense[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Expense>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const title = expenses ? 'Expenses' : 'Notices';
  const action = expenses ? 'Add expense' : 'Publish notice';
  function show(item?: Expense) {
    setSelected(item);
    setError('');
    setOpen(true);
  }
  useEffect(() => {
    if (expenses)
      void api
        .expenses()
        .then(setCosts)
        .catch((e) => setError(e.message));
    else
      void api
        .notices()
        .then(setNotices)
        .catch((e) => setError(e.message));
  }, [expenses]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? '').trim();
    const title = field('title');
    setSaving(true);
    setError('');
    try {
      if (expenses) {
        const item = await api.saveExpense(
          {
            title,
            category: field('category'),
            date: field('date'),
            amount: Number(field('amount')),
            notes: field('notes'),
          },
          selected?._id,
        );
        setCosts((prev) =>
          [item, ...prev.filter((x) => x._id !== item._id)].sort((a, b) => b.date.localeCompare(a.date)),
        );
      } else {
        const item = await api.postNotice({
          title,
          message: field('message'),
          priority: field('priority') as Notice['priority'],
        });
        setNotices((prev) => [item, ...prev]);
      }
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save.');
    } finally {
      setSaving(false);
    }
  }
  async function remove(item: Expense) {
    if (!confirm('Delete expense ' + item.title + '?')) return;
    try {
      await api.removeExpense(item._id);
      setCosts((prev) => prev.filter((x) => x._id !== item._id));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to delete expense.');
    }
  }
  const alert = error && (
    <div className="alert alert-error" role="alert">
      {error}
    </div>
  );
  return (
    <>
      <PageHeading
        eyebrow="BUILDING MANAGEMENT"
        title={title}
        text={
          expenses ? 'Track spending across your residence.' : 'Share building updates with all residents.'
        }
        action={
          <button className="button button-primary" onClick={() => show()}>
            + {action}
          </button>
        }
      />
      {!open && alert}
      <section className="panel table-panel">
        <div className="panel-heading">
          <h2>{expenses ? 'Building expenses' : 'Society notices'}</h2>
          {expenses && <strong>Total {money(costs.reduce((n, c) => n + c.amount, 0))}</strong>}
        </div>
        {expenses ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>DATE</th>
                  <th>EXPENSE</th>
                  <th>CATEGORY</th>
                  <th>AMOUNT</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {costs.map((item) => (
                  <tr key={item._id}>
                    <td>{new Date(item.date).toLocaleDateString('en-IN')}</td>
                    <td>
                      {item.title}
                      <small className="notes">{item.notes}</small>
                    </td>
                    <td>{item.category}</td>
                    <td>{money(item.amount)}</td>
                    <td>
                      <button className="text-button" onClick={() => show(item)}>
                        Edit
                      </button>{' '}
                      <button className="text-button" onClick={() => void remove(item)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!costs.length && <div className="table-state">No expenses yet.</div>}
          </div>
        ) : (
          <Notices items={notices} />
        )}
      </section>
      {open && (
        <Modal
          title={selected ? 'Edit expense' : action}
          onClose={() => {
            setOpen(false);
            setError('');
          }}
        >
          <form className="modal-form" onSubmit={save}>
            {alert}
            <label>
              TITLE
              <input required name="title" maxLength={120} defaultValue={selected?.title} />
            </label>
            {expenses ? (
              <>
                <label>
                  CATEGORY
                  <input required name="category" defaultValue={selected?.category} />
                </label>
                <label>
                  AMOUNT (₹)
                  <input required type="number" name="amount" min="1" defaultValue={selected?.amount} />
                </label>
                <label>
                  DATE
                  <input
                    required
                    type="date"
                    name="date"
                    defaultValue={(selected?.date || new Date().toISOString()).slice(0, 10)}
                  />
                </label>
                <label>
                  NOTES
                  <textarea name="notes" defaultValue={selected?.notes} />
                </label>
              </>
            ) : (
              <>
                <label>
                  MESSAGE
                  <textarea required name="message" rows={5} />
                </label>
                <label>
                  PRIORITY
                  <select name="priority">
                    <option>Normal</option>
                    <option>Urgent</option>
                  </select>
                </label>
              </>
            )}
            <button disabled={saving} className="button button-primary">
              {selected ? 'Save changes' : action}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
