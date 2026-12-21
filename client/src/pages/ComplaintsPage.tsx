import { useState, type FormEvent } from 'react';
import { Modal } from '../components/Modal';
import { PageHeading } from '../components/PageHeading';
import {
  api,
  type Complaint,
  type ComplaintCategory,
  type ComplaintPriority,
  type ComplaintStatus,
} from '../api';

const categories: ComplaintCategory[] = [
  'Lift',
  'Water Tank',
  'Electricity',
  'Plumbing',
  'Cleaning',
  'Other',
];
const priorities: ComplaintPriority[] = ['Low', 'Medium', 'High'];
const statuses: ComplaintStatus[] = ['Open', 'In Progress', 'Resolved'];

export function ComplaintsPage({
  complaints,
  loading,
  onRefresh,
  onNotice,
  onError,
}: {
  complaints: Complaint[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [priorityFilter, setPriorityFilter] = useState('All priorities');
  const [formError, setFormError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const filtered = complaints.filter(
    (item) =>
      (statusFilter === 'All statuses' || item.status === statusFilter) &&
      (priorityFilter === 'All priorities' || item.priority === priorityFilter),
  );
  async function createComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      flatNumber: String(data.get('flatNumber')).trim(),
      category: String(data.get('category')) as ComplaintCategory,
      description: String(data.get('description')).trim(),
      priority: String(data.get('priority')) as ComplaintPriority,
    };
    setSaving(true);
    try {
      await api.createComplaint(payload);
      await onRefresh();
      setFormOpen(false);
      onNotice('Complaint submitted.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit complaint.');
    } finally {
      setSaving(false);
    }
  }
  async function updateStatus(item: Complaint, status: ComplaintStatus) {
    try {
      await api.updateComplaint(item._id, { status });
      await onRefresh();
      onNotice(`Complaint ${status.toLowerCase()}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update complaint.');
    }
  }
  async function removeComplaint(item: Complaint) {
    if (!window.confirm(`Delete the ${item.category.toLowerCase()} complaint for ${item.flatNumber}?`))
      return;
    try {
      await api.deleteComplaint(item._id);
      await onRefresh();
      onNotice('Complaint deleted.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete complaint.');
    }
  }
  const openCount = complaints.filter((item) => item.status === 'Open').length;
  const progressCount = complaints.filter((item) => item.status === 'In Progress').length;
  const resolvedCount = complaints.filter((item) => item.status === 'Resolved').length;
  return (
    <>
      <PageHeading
        eyebrow="COMMUNITY CARE"
        title="Complaints"
        text="Track resident requests and keep every issue moving forward."
        action={
          <button
            className="button button-primary"
            onClick={() => {
              setFormError('');
              setFormOpen(true);
            }}
          >
            <span className="plus">+</span> New complaint
          </button>
        }
      />
      <section className="complaint-stats">
        <div>
          <span className="complaint-stat-icon open-icon">◷</span>
          <span>
            <small>OPEN</small>
            <strong>{String(openCount).padStart(2, '0')}</strong>
          </span>
        </div>
        <div>
          <span className="complaint-stat-icon progress-icon">↗</span>
          <span>
            <small>IN PROGRESS</small>
            <strong>{String(progressCount).padStart(2, '0')}</strong>
          </span>
        </div>
        <div>
          <span className="complaint-stat-icon resolved-icon">✓</span>
          <span>
            <small>RESOLVED</small>
            <strong>{String(resolvedCount).padStart(2, '0')}</strong>
          </span>
        </div>
        <div className="complaint-stat-end">
          <span className="eyebrow">TOTAL REQUESTS</span>
          <strong>{complaints.length}</strong>
        </div>
      </section>
      <section className="panel directory-panel">
        <div className="panel-heading table-heading">
          <div>
            <div className="eyebrow">RESIDENT REQUESTS</div>
            <h2>
              Complaint log <span className="count-chip">{filtered.length}</span>
            </h2>
          </div>
          <div className="table-tools">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option>All statuses</option>
              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
            >
              <option>All priorities</option>
              {priorities.map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="complaint-list">
          {filtered.map((item) => (
            <article className="complaint-row" key={item._id}>
              <span className={`category-symbol category-${item.category.toLowerCase().replace(' ', '-')}`}>
                {item.category === 'Lift'
                  ? '↟'
                  : item.category === 'Water Tank'
                    ? '≈'
                    : item.category === 'Electricity'
                      ? 'ϟ'
                      : item.category === 'Plumbing'
                        ? '⌁'
                        : item.category === 'Cleaning'
                          ? '✧'
                          : '•'}
              </span>
              <div className="complaint-main">
                <div className="complaint-title">
                  <strong>{item.category}</strong>
                  <span className={`priority priority-${item.priority.toLowerCase()}`}>
                    {item.priority} priority
                  </span>
                </div>
                <p>{item.description}</p>
                {item.image && <img className="attachment" src={item.image} alt="Repair attachment" />}
                <div className="complaint-meta">
                  <span>
                    Flat <strong>{item.flatNumber}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    {new Date(item.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>
              <select
                aria-label={`Status for ${item.category} complaint in ${item.flatNumber}`}
                className={`status-select complaint-${item.status.toLowerCase().replace(' ', '-')}`}
                value={item.status}
                onChange={(event) => void updateStatus(item, event.target.value as ComplaintStatus)}
              >
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
              <button
                className="icon-button danger-icon"
                aria-label={`Delete complaint for ${item.flatNumber}`}
                onClick={() => void removeComplaint(item)}
              >
                ⌫
              </button>
            </article>
          ))}
          {loading && <div className="table-state">Loading complaints…</div>}
          {!loading && !filtered.length && (
            <div className="empty-state">
              <span>▤</span>
              <strong>
                {complaints.length ? 'No complaints match these filters' : 'Nothing to fix right now'}
              </strong>
              <p>
                {complaints.length
                  ? 'Adjust the filters to see more requests.'
                  : 'New resident requests will appear here.'}
              </p>
            </div>
          )}
        </div>
      </section>
      {formOpen && (
        <Modal title="Log a complaint" onClose={() => setFormOpen(false)}>
          <p className="modal-copy">Capture the details so your team can follow up.</p>
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}
          <form className="modal-form" onSubmit={(event) => void createComplaint(event)}>
            <label>
              FLAT NUMBER
              <input name="flatNumber" required placeholder="e.g. A-204" />
            </label>
            <label>
              ISSUE CATEGORY
              <select name="category" required>
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
            <label>
              PRIORITY
              <select name="priority" defaultValue="Medium">
                {priorities.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            </label>
            <label>
              DESCRIPTION
              <textarea
                name="description"
                required
                rows={4}
                placeholder="Describe the issue and any helpful details..."
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="button button-quiet" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button disabled={saving} className="button button-primary">
                {saving ? 'Submitting…' : 'Submit complaint'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
