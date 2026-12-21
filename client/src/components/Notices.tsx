import type { Notice } from '../api';

export function Notices({ items }: { items: Notice[] }) {
  return (
    <div className="feed">
      {items.map((item) => (
        <article key={item._id}>
          <span className={'priority ' + (item.priority === 'Urgent' ? 'priority-high' : 'priority-low')}>
            {item.priority}
          </span>
          <strong>{item.title}</strong>
          <p>{item.message}</p>
          <small>{new Date(item.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</small>
        </article>
      ))}
      {!items.length && <div className="table-state">No notices yet.</div>}
    </div>
  );
}
