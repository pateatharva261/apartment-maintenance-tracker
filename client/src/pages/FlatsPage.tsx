import { useState, type FormEvent } from 'react';
import { Modal } from '../components/Modal';
import { PageHeading } from '../components/PageHeading';
import { money } from '../money';
import { api, type Flat, type Invitation } from '../api';

export function FlatsPage({
  flats,
  loading,
  onRefresh,
  onNotice,
  onError,
}: {
  flats: Flat[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [invitation, setInvitation] = useState<Invitation>();
  const [copied, setCopied] = useState(false);
  async function copyInvite(item: Invitation) {
    setInvitation(item);
    setCopied(false);
    try {
      await navigator.clipboard.writeText(item.inviteLink);
      setCopied(true);
    } catch {
      /* The link is selectable in the dialog when clipboard access is blocked. */
    }
  }
  async function sendInvite(id: string) {
    setSaving(true);
    try {
      await copyInvite(await api.invite(id));
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Unable to issue invite.');
    } finally {
      setSaving(false);
    }
  }
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Flat | null>(null);
  const [formError, setFormError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const filtered = flats.filter((flat) =>
    `${flat.flatNumber} ${flat.residentName} ${flat.phone}`.toLowerCase().includes(query.toLowerCase()),
  );
  async function saveFlat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      flatNumber: String(data.get('flatNumber')).trim().toUpperCase(),
      residentName: String(data.get('residentName')).trim(),
      phone: String(data.get('phone')).trim(),
      email: String(data.get('email') ?? '').trim(),
      monthlyFee: Number(data.get('monthlyFee')),
    };
    setSaving(true);
    try {
      if (editing) await api.updateFlat(editing._id, payload);
      else {
        const result = await api.createFlat(payload);
        setCopied(false);
        setInvitation(result);
      }
      await onRefresh();
      setFormOpen(false);
      setEditing(null);
      onNotice(editing ? 'Flat details updated.' : 'Flat added to the directory.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save flat.');
    } finally {
      setSaving(false);
    }
  }
  async function removeFlat(flat: Flat) {
    if (!window.confirm(`Delete flat ${flat.flatNumber} from the directory?`)) return;
    try {
      await api.deleteFlat(flat._id);
      await onRefresh();
      onNotice(`${flat.flatNumber} was removed.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete flat.');
    }
  }
  function openEdit(flat: Flat) {
    setEditing(flat);
    setFormError('');
    setFormOpen(true);
  }
  return (
    <>
      <PageHeading
        eyebrow="RESIDENCE MANAGEMENT"
        title="Flats directory"
        text="Manage homes, resident details, and monthly maintenance dues."
        action={
          <button
            className="button button-primary"
            onClick={() => {
              setEditing(null);
              setFormError('');
              setFormOpen(true);
            }}
          >
            <span className="plus">+</span> Add a flat
          </button>
        }
      />
      <section className="directory-summary">
        <div>
          <span className="directory-icon">⌂</span>
          <span>
            <strong>{flats.length} residences</strong>
            <small>Registered in your community</small>
          </span>
        </div>
        <span className="directory-total">
          Monthly dues total{' '}
          <strong>{money(flats.reduce((total, flat) => total + flat.monthlyFee, 0))}</strong>
        </span>
      </section>
      <section className="panel directory-panel">
        <div className="panel-heading table-heading">
          <div>
            <div className="eyebrow">ALL RESIDENCES</div>
            <h2>
              Resident directory <span className="count-chip">{filtered.length}</span>
            </h2>
          </div>
          <div className="searchbox wide-search">
            <span>⌕</span>
            <input
              aria-label="Search residents"
              placeholder="Search by flat, name or phone..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>FLAT</th>
                <th>RESIDENT</th>
                <th>PHONE</th>
                <th>MONTHLY DUES</th>
                <th> </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((flat) => (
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
                  <td>
                    {flat.phone}
                    <small className="notes">{flat.email}</small>
                  </td>
                  <td>{money(flat.monthlyFee)}</td>
                  <td className="actions-cell">
                    <button
                      className="text-button"
                      disabled={saving}
                      aria-label={'Copy Invite Link for ' + flat.flatNumber}
                      onClick={() => void sendInvite(flat._id)}
                    >
                      Copy Invite Link
                    </button>
                    <button
                      className="icon-button"
                      aria-label={`Edit flat ${flat.flatNumber}`}
                      onClick={() => openEdit(flat)}
                    >
                      ✎
                    </button>
                    <button
                      className="icon-button danger-icon"
                      aria-label={`Delete flat ${flat.flatNumber}`}
                      onClick={() => void removeFlat(flat)}
                    >
                      ⌫
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <div className="table-state">Loading residences…</div>}
          {!loading && !filtered.length && (
            <div className="empty-state">
              <span>⌂</span>
              <strong>{query ? 'No matching residences' : 'Your directory is empty'}</strong>
              <p>{query ? 'Try another search.' : 'Add your first flat to get started.'}</p>
              {!query && (
                <button
                  className="button button-primary"
                  onClick={() => {
                    setFormError('');
                    setFormOpen(true);
                  }}
                >
                  Add a flat
                </button>
              )}
            </div>
          )}
        </div>
      </section>
      {invitation && (
        <Modal title="Owner invitation" onClose={() => setInvitation(undefined)}>
          <p className="modal-copy">
            This link works once for 24 hours. Share it privately with the registered owner. A new invitation
            replaces the previous one.
          </p>
          <div className="modal-form">
            <label>
              INVITE LINK
              <input readOnly value={invitation.inviteLink} onFocus={(e) => e.target.select()} />
            </label>
            <button className="button button-primary" onClick={() => void copyInvite(invitation)}>
              {copied ? 'Link copied' : 'Copy Invite Link'}
            </button>
          </div>
        </Modal>
      )}
      {formOpen && (
        <Modal
          title={editing ? `Edit ${editing.flatNumber}` : 'Add a residence'}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
        >
          <p className="modal-copy">
            {editing
              ? 'Update the resident and dues information below.'
              : 'Add a home and its primary resident to the directory.'}
          </p>
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}
          <form className="modal-form" onSubmit={(event) => void saveFlat(event)}>
            <label>
              FLAT NUMBER
              <input name="flatNumber" required placeholder="e.g. A-204" defaultValue={editing?.flatNumber} />
            </label>
            <label>
              RESIDENT NAME
              <input
                name="residentName"
                required
                placeholder="Full name"
                defaultValue={editing?.residentName}
              />
            </label>
            <label>
              PHONE NUMBER
              <input
                name="phone"
                required
                type="tel"
                placeholder="Contact number"
                defaultValue={editing?.phone}
              />
            </label>
            <label>
              EMAIL (OPTIONAL)
              <input type="email" name="email" defaultValue={editing?.email} />
            </label>
            <label>
              MONTHLY MAINTENANCE (₹)
              <input
                name="monthlyFee"
                required
                type="number"
                min="1"
                placeholder="2500"
                defaultValue={editing?.monthlyFee}
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="button button-quiet"
                onClick={() => {
                  setFormOpen(false);
                  setEditing(null);
                }}
              >
                Cancel
              </button>
              <button disabled={saving} className="button button-primary">
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Add residence'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
