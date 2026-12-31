import { useCallback, useEffect, useState } from 'react';
import {
  Star,
  TrendingUp,
  Wallet,
  Briefcase,
  CheckCircle2,
  XCircle,
  Play,
  AlertCircle,
  RefreshCw,
  MapPin,
  Clock,
  Save,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, {
  formatDateTime,
  formatINR,
  getErrorMessage,
  isValidOptionalUpi,
} from '../services/api';
import SplitBreakdownBar from '../components/SplitBreakdownBar';
import StatusBadge from '../components/StatusBadge';

export default function WorkerDashboard() {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('queue');

  const [isAvailable, setIsAvailable] = useState(Boolean(user?.isAvailable ?? true));
  const [metrics, setMetrics] = useState({
    ratingAverage: Number(user?.ratingAverage || 0),
    ratingCount: Number(user?.ratingCount || 0),
    completedJobs: 0,
    activeJobs: 0,
    openQueueCount: 0,
    completionProgressPct: 0,
    monthlyGoalJobs: 8,
    grossEarnings: 0,
    netEarnings: 0,
    welfareContribution: 0,
    coopOpsContribution: 0,
  });
  const [requestsQueue, setRequestsQueue] = useState([]);
  const [activeJobs, setActiveJobs] = useState([]);
  const [completedJobs, setCompletedJobs] = useState([]);
  const [ledgerEntries, setLedgerEntries] = useState([]);
  const [recentReviews, setRecentReviews] = useState([]);

  const [loading, setLoading] = useState(true);
  const [faultWarning, setFaultWarning] = useState('');
  const [notice, setNotice] = useState(null);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [actionBusyId, setActionBusyId] = useState('');

  // Optional UPI ID updater
  const [upiInput, setUpiInput] = useState(user?.upiId || '');
  const [upiSaving, setUpiSaving] = useState(false);

  useEffect(() => {
    document.title = 'Worker Dashboard — Gig Services';
  }, []);

  // Fault-tolerant loading: fetches consolidated dashboard and falls back to individual endpoints if needed
  const loadWorkerData = useCallback(async () => {
    setLoading(true);
    setFaultWarning('');
    const warnings = [];

    try {
      const { data } = await api.get('/worker/dashboard');
      if (data?.worker) {
        updateUser(data.worker);
        setUpiInput(data.worker.upiId || '');
      }
      if (data?.metrics) {
        setMetrics((prev) => ({ ...prev, ...data.metrics }));
        setIsAvailable(Boolean(data.metrics.isAvailable));
      }
      setRequestsQueue(Array.isArray(data?.requestsQueue) ? data.requestsQueue : []);
      setActiveJobs(Array.isArray(data?.activeJobs) ? data.activeJobs : []);
      setCompletedJobs(Array.isArray(data?.completedJobs) ? data.completedJobs : []);
      setLedgerEntries(Array.isArray(data?.ledger?.entries) ? data.ledger.entries : []);
      setRecentReviews(Array.isArray(data?.recentReviews) ? data.recentReviews : []);
      setLoading(false);
      return;
    } catch {
      warnings.push('Primary worker summary unavailable; loading fault-tolerant fallback endpoints.');
    }

    const [reqRes, earnRes] = await Promise.allSettled([
      api.get('/worker/requests'),
      api.get('/worker/earnings'),
    ]);

    if (reqRes.status === 'fulfilled') {
      const all = Array.isArray(reqRes.value?.data?.bookings) ? reqRes.value.data.bookings : [];
      const queue = all.filter((b) => b.status === 'pending');
      const active = all.filter((b) => ['accepted', 'in_progress'].includes(b.status));
      const done = all.filter((b) => b.status === 'completed');
      const total = queue.length + active.length + done.length;
      setRequestsQueue(queue);
      setActiveJobs(active);
      setCompletedJobs(done);
      setMetrics((prev) => ({
        ...prev,
        completedJobs: done.length,
        activeJobs: active.length,
        openQueueCount: queue.length,
        completionProgressPct: total > 0 ? Math.round((done.length / total) * 100) : 0,
      }));
    } else {
      warnings.push('Work requests queue could not be loaded.');
    }

    if (earnRes.status === 'fulfilled') {
      const summary = earnRes.value?.data?.summary || {};
      setLedgerEntries(Array.isArray(earnRes.value?.data?.entries) ? earnRes.value.data.entries : []);
      setMetrics((prev) => ({
        ...prev,
        grossEarnings: Number(summary.grossVolume || 0),
        netEarnings: Number(summary.workerPayout || 0),
        welfareContribution: Number(summary.welfareFund || 0),
        coopOpsContribution: Number(summary.cooperativeOps || 0),
      }));
    } else {
      warnings.push('Earnings ledger could not be loaded.');
    }

    if (warnings.length > 0) {
      setFaultWarning(warnings.join(' '));
    }
    setLoading(false);
  }, [updateUser]);

  useEffect(() => {
    loadWorkerData();
  }, [loadWorkerData]);

  const handleToggleAvailability = async () => {
    const previous = isAvailable;
    const next = !previous;
    setIsAvailable(next);
    setTogglingAvailability(true);
    setNotice(null);

    try {
      const { data } = await api.patch('/worker/availability', { isAvailable: next });
      setIsAvailable(Boolean(data?.isAvailable));
      if (data?.user) updateUser(data.user);
      setNotice({ type: 'success', text: data?.message || `Status set to ${next ? 'Online' : 'Offline'}.` });
    } catch (err) {
      setIsAvailable(previous);
      setNotice({ type: 'error', text: getErrorMessage(err, 'Could not update availability.') });
    } finally {
      setTogglingAvailability(false);
    }
  };

  const handleJobAction = async (bookingId, action) => {
    setActionBusyId(`${bookingId}:${action}`);
    setNotice(null);
    try {
      const { data } = await api.patch(`/worker/bookings/${bookingId}/status`, { action });
      setNotice({ type: 'success', text: data?.message || 'Booking status updated.' });
      await loadWorkerData();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, `Failed to ${action} request.`) });
    } finally {
      setActionBusyId('');
    }
  };

  const handleSaveUpi = async (e) => {
    e.preventDefault();
    const cleaned = upiInput.trim();
    if (cleaned && !isValidOptionalUpi(cleaned)) {
      setNotice({ type: 'error', text: 'Invalid UPI ID format. Use name@bank or leave blank.' });
      return;
    }
    setUpiSaving(true);
    setNotice(null);
    try {
      const { data } = await api.patch('/auth/profile', { upiId: cleaned });
      if (data?.user) updateUser(data.user);
      setNotice({
        type: 'success',
        text: cleaned ? `Payout UPI ID updated to ${cleaned}.` : 'Payout UPI ID cleared (optional).',
      });
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Could not save UPI ID.') });
    } finally {
      setUpiSaving(false);
    }
  };

  const goalPct = Math.min(
    100,
    Math.round((metrics.completedJobs / Math.max(1, metrics.monthlyGoalJobs || 8)) * 100)
  );

  return (
    <div className="dashboard-page">
      <div className="container">
        <div className="dashboard-header">
          <div>
            <p className="section-kicker" style={{ marginBottom: 4 }}>Gig Services · Worker Portal</p>
            <h1 className="dashboard-title">Hello, {user?.name || 'Worker Member'}</h1>
            <p className="dashboard-subtitle">
              Manage your availability, work queue, ratings, progress, and exact 90% net cooperative earnings.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className="availability-pill">
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: isAvailable ? 'var(--brand-teal)' : 'var(--ink-muted)' }}>
                {isAvailable ? 'Online · Accepting Jobs' : 'Offline'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isAvailable}
                aria-label="Toggle online or offline availability"
                className={`switch-track${isAvailable ? ' on' : ''}`}
                onClick={handleToggleAvailability}
                disabled={togglingAvailability}
                id="worker-availability-toggle"
              >
                <span className="switch-thumb" />
              </button>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadWorkerData}>
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">90% Net Earnings</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-teal-soft)', color: 'var(--brand-teal)' }}>
                <Wallet size={17} />
              </span>
            </div>
            <div className="kpi-value" style={{ color: 'var(--brand-teal)' }}>
              {formatINR(metrics.netEarnings)}
            </div>
            <div className="kpi-note">
              Of {formatINR(metrics.grossEarnings)} gross volume
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Individual Rating</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-amber-soft)', color: 'var(--brand-amber-hover)' }}>
                <Star size={17} />
              </span>
            </div>
            <div className="kpi-value">
              {metrics.ratingCount > 0 ? Number(metrics.ratingAverage).toFixed(1) : 'New'}
              {metrics.ratingCount > 0 && <span style={{ fontSize: '0.95rem', color: 'var(--ink-muted)' }}> / 5</span>}
            </div>
            <div className="kpi-note">
              Based on {metrics.ratingCount} verified review{metrics.ratingCount === 1 ? '' : 's'}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Completion Progress</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-blue-soft)', color: 'var(--brand-ops)' }}>
                <TrendingUp size={17} />
              </span>
            </div>
            <div className="kpi-value">{metrics.completionProgressPct}%</div>
            <div className="progress-track" aria-label={`Completion progress ${metrics.completionProgressPct}%`}>
              <div className="progress-fill" style={{ width: `${metrics.completionProgressPct}%` }} />
            </div>
            <div className="kpi-note">
              {metrics.completedJobs} completed · Goal {goalPct}% ({metrics.completedJobs}/{metrics.monthlyGoalJobs})
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Queue & Active Jobs</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-teal-soft)', color: 'var(--brand-teal)' }}>
                <Briefcase size={17} />
              </span>
            </div>
            <div className="kpi-value">{requestsQueue.length + activeJobs.length}</div>
            <div className="kpi-note">
              {requestsQueue.length} pending · {activeJobs.length} active
            </div>
          </div>
        </div>

        {faultWarning && (
          <div className="alert alert-warning" style={{ marginBottom: 16 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{faultWarning}</span>
          </div>
        )}

        {notice && (
          <div
            className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}
            style={{ marginBottom: 16 }}
          >
            {notice.type === 'error' ? (
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="tabs-bar" role="tablist" aria-label="Worker dashboard sections">
          <button
            type="button"
            className={`tab-btn${activeTab === 'queue' ? ' active' : ''}`}
            onClick={() => setActiveTab('queue')}
          >
            Work Requests ({requestsQueue.length})
          </button>
          <button
            type="button"
            className={`tab-btn${activeTab === 'active' ? ' active' : ''}`}
            onClick={() => setActiveTab('active')}
          >
            Active Jobs ({activeJobs.length})
          </button>
          <button
            type="button"
            className={`tab-btn${activeTab === 'earnings' ? ' active' : ''}`}
            onClick={() => setActiveTab('earnings')}
          >
            Earnings & Ledger (90%)
          </button>
          <button
            type="button"
            className={`tab-btn${activeTab === 'reviews' ? ' active' : ''}`}
            onClick={() => setActiveTab('reviews')}
          >
            Ratings & Profile
          </button>
        </div>

        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <span className="spinner" />
            <p style={{ color: 'var(--ink-muted)', marginTop: 10 }}>Loading Gig Services worker workspace…</p>
          </div>
        ) : (
          <>
            {/* Work Requests Queue */}
            {activeTab === 'queue' && (
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Incoming Work Requests Queue</h2>
                    <p className="card-subtitle">
                      Accept requests to claim them or decline to return them to the cooperative queue.
                    </p>
                  </div>
                </div>

                {requestsQueue.length === 0 ? (
                  <div className="empty-state">
                    All caught up! No pending requests in your queue right now.
                  </div>
                ) : (
                  <div className="booking-list">
                    {requestsQueue.map((job) => (
                      <article key={job._id} className="booking-item">
                        <div className="booking-item-top">
                          <div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                              <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                                {job.bookingCode}
                              </span>
                              <StatusBadge status={job.status} />
                              <span className="badge badge-neutral">{job.category}</span>
                            </div>
                            <h3 style={{ margin: '6px 0 3px', fontSize: '1.04rem' }}>{job.serviceName}</h3>
                            <div className="booking-meta-row">
                              <span className="booking-meta-item">
                                <Clock size={14} /> {formatDateTime(job.scheduledFor)}
                              </span>
                              <span className="booking-meta-item">
                                <MapPin size={14} /> {job.address}
                              </span>
                              <span>Customer: <strong>{job.customer?.name || 'Household Member'}</strong></span>
                            </div>
                            {job.notes && (
                              <p style={{ margin: '8px 0 0', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                                “{job.notes}”
                              </p>
                            )}
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div className="mono" style={{ fontSize: '1.22rem', fontWeight: 700, color: 'var(--brand-teal)' }}>
                              {formatINR(job.split?.workerPayout)}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                              Your 90% net (of {formatINR(job.amount)})
                            </div>
                          </div>
                        </div>

                        <SplitBreakdownBar amount={job.amount} split={job.split} compact />

                        <div className="booking-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={Boolean(actionBusyId)}
                            onClick={() => handleJobAction(job._id, 'accept')}
                          >
                            <CheckCircle2 size={15} />
                            {actionBusyId === `${job._id}:accept` ? 'Accepting…' : 'Accept Request'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            disabled={Boolean(actionBusyId)}
                            onClick={() => handleJobAction(job._id, 'decline')}
                          >
                            <XCircle size={15} />
                            {actionBusyId === `${job._id}:decline` ? 'Declining…' : 'Decline'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Active Jobs */}
            {activeTab === 'active' && (
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Accepted & In-Progress Jobs</h2>
                    <p className="card-subtitle">Start work on arrival and mark complete to log your 90% net payout.</p>
                  </div>
                </div>

                {activeJobs.length === 0 ? (
                  <div className="empty-state">No active jobs right now. Check the Work Requests tab to accept a job.</div>
                ) : (
                  <div className="booking-list">
                    {activeJobs.map((job) => (
                      <article key={job._id} className="booking-item">
                        <div className="booking-item-top">
                          <div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                              <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                                {job.bookingCode}
                              </span>
                              <StatusBadge status={job.status} />
                              <StatusBadge status={job.paymentStatus} />
                            </div>
                            <h3 style={{ margin: '6px 0 3px', fontSize: '1.04rem' }}>{job.serviceName}</h3>
                            <div className="booking-meta-row">
                              <span className="booking-meta-item">
                                <Clock size={14} /> {formatDateTime(job.scheduledFor)}
                              </span>
                              <span className="booking-meta-item">
                                <MapPin size={14} /> {job.address}
                              </span>
                              <span>Customer: <strong>{job.customer?.name || 'Member'}</strong></span>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div className="mono" style={{ fontSize: '1.22rem', fontWeight: 700, color: 'var(--brand-teal)' }}>
                              {formatINR(job.split?.workerPayout)}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                              90% net payout
                            </div>
                          </div>
                        </div>

                        <div className="booking-actions">
                          {job.status === 'accepted' && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={Boolean(actionBusyId)}
                              onClick={() => handleJobAction(job._id, 'start')}
                            >
                              <Play size={14} />
                              {actionBusyId === `${job._id}:start` ? 'Starting…' : 'Start Work'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={Boolean(actionBusyId)}
                            onClick={() => handleJobAction(job._id, 'complete')}
                          >
                            <CheckCircle2 size={15} />
                            {actionBusyId === `${job._id}:complete` ? 'Completing…' : 'Mark Completed'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Earnings & Ledger */}
            {activeTab === 'earnings' && (
              <div className="form-stack" style={{ gap: 20 }}>
                <section className="card">
                  <div className="card-header">
                    <div>
                      <h2 className="card-title">Cooperative Revenue Split Summary</h2>
                      <p className="card-subtitle">
                        Every completed/paid booking enforces 90% worker payout, 6% welfare fund, and 4% cooperative operations.
                      </p>
                    </div>
                  </div>
                  <SplitBreakdownBar
                    amount={metrics.grossEarnings}
                    split={{
                      workerPayout: metrics.netEarnings,
                      welfareFund: metrics.welfareContribution,
                      cooperativeOps: metrics.coopOpsContribution,
                    }}
                  />
                </section>

                <section className="card">
                  <h3 className="card-title" style={{ marginBottom: 14 }}>Settled & Completed Ledger Entries</h3>
                  {ledgerEntries.length === 0 ? (
                    <div className="empty-state">Complete a booking to see your 90% cooperative payouts here.</div>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Code</th>
                            <th>Service</th>
                            <th>Gross</th>
                            <th>Your 90% Net</th>
                            <th>Welfare (6%)</th>
                            <th>Ops (4%)</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ledgerEntries.map((entry) => (
                            <tr key={entry._id}>
                              <td className="mono">{entry.bookingCode}</td>
                              <td>{entry.serviceName}</td>
                              <td className="mono">{formatINR(entry.grossAmount)}</td>
                              <td className="mono" style={{ fontWeight: 700, color: 'var(--brand-teal)' }}>
                                {formatINR(entry.workerPayout)}
                              </td>
                              <td className="mono">{formatINR(entry.welfareFund)}</td>
                              <td className="mono">{formatINR(entry.cooperativeOps)}</td>
                              <td><StatusBadge status={entry.paymentStatus} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* Ratings & Profile */}
            {activeTab === 'reviews' && (
              <div className="dashboard-split-layout">
                <section className="card">
                  <h2 className="card-title" style={{ marginBottom: 4 }}>Customer Reviews</h2>
                  <p className="card-subtitle" style={{ marginBottom: 16 }}>
                    Recent feedback from completed jobs ({completedJobs.length} completed total).
                  </p>
                  {recentReviews.length === 0 ? (
                    <div className="empty-state">No reviews yet. Complete jobs to build your cooperative rating.</div>
                  ) : (
                    <div className="booking-list">
                      {recentReviews.map((r, idx) => (
                        <div key={`${r.bookingCode}-${idx}`} className="booking-item" style={{ padding: 14 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong style={{ fontSize: '0.92rem' }}>{r.customerName}</strong>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--brand-amber-hover)', fontWeight: 700 }}>
                              <Star size={14} fill="currentColor" /> {r.score}/5
                            </span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            {r.bookingCode} · {r.serviceName}
                          </div>
                          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                            {r.review || 'Great cooperative service!'}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <aside className="card">
                  <h2 className="card-title" style={{ marginBottom: 4 }}>Payout UPI ID</h2>
                  <p className="card-subtitle" style={{ marginBottom: 16 }}>
                    Optional — update your UPI handle anytime for instant cooperative settlements.
                  </p>
                  <form onSubmit={handleSaveUpi} className="form-stack">
                    <div className="field">
                      <label htmlFor="worker-upi-input">
                        UPI ID <span className="field-hint">Optional</span>
                      </label>
                      <input
                        id="worker-upi-input"
                        type="text"
                        className="input mono"
                        placeholder="e.g. ravi.elec@okhdfcbank"
                        value={upiInput}
                        onChange={(e) => setUpiInput(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={upiSaving}>
                      <Save size={14} /> {upiSaving ? 'Saving…' : 'Save UPI ID'}
                    </button>
                  </form>
                </aside>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
