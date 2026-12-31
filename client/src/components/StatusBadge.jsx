const STATUS_MAP = {
  pending: { className: 'badge-amber', label: 'Pending' },
  accepted: { className: 'badge-blue', label: 'Accepted' },
  in_progress: { className: 'badge-blue', label: 'In Progress' },
  completed: { className: 'badge-teal', label: 'Completed' },
  declined: { className: 'badge-danger', label: 'Declined' },
  cancelled: { className: 'badge-neutral', label: 'Cancelled' },
  paid: { className: 'badge-teal', label: 'Paid' },
  unpaid: { className: 'badge-amber', label: 'Unpaid' },
  pending_settlement: { className: 'badge-amber', label: 'Pending Settlement' },
  open: { className: 'badge-amber', label: 'Open' },
  in_review: { className: 'badge-blue', label: 'In Review' },
  resolved: { className: 'badge-teal', label: 'Resolved' },
  feedback: { className: 'badge-teal', label: 'Feedback' },
  complaint: { className: 'badge-danger', label: 'Complaint' },
  suggestion: { className: 'badge-blue', label: 'Suggestion' },
  online: { className: 'badge-teal', label: 'Online' },
  offline: { className: 'badge-neutral', label: 'Offline' },
  admin: { className: 'badge-blue', label: 'Admin' },
  worker: { className: 'badge-teal', label: 'Worker' },
  customer: { className: 'badge-neutral', label: 'Customer' },
};

export default function StatusBadge({ status }) {
  const key = String(status || '').toLowerCase();
  const config = STATUS_MAP[key] || { className: 'badge-neutral', label: status || 'Unknown' };
  return <span className={`badge ${config.className}`}>{config.label}</span>;
}
