import { useCallback, useEffect, useState } from 'react';
import {
  Users,
  ClipboardList,
  MessageSquareWarning,
  Wallet,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Star,
} from 'lucide-react';
import api, { formatDateTime, formatINR, getErrorMessage } from '../services/api';
import SplitBreakdownBar from '../components/SplitBreakdownBar';
import StatusBadge from '../components/StatusBadge';

function LedgerDonut({ workerPct = 90, welfarePct = 6, opsPct = 4 }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const workerLen = (circumference * workerPct) / 100;
  const welfareLen = (circumference * welfarePct) / 100;
  const opsLen = (circumference * opsPct) / 100;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
      <svg width="144" height="144" viewBox="0 0 144 144" aria-label="90 6 4 cooperative split chart">
        <circle cx="72" cy="72" r={radius} fill="none" stroke="hsl(38, 22%, 91%)" strokeWidth="18" />
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="var(--brand-teal)"
          strokeWidth="18"
          strokeDasharray={`${workerLen} ${circumference - workerLen}`}
          transform="rotate(-90 72 72)"
        />
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="var(--brand-amber)"
          strokeWidth="18"
          strokeDasharray={`${welfareLen} ${circumference - welfareLen}`}
          strokeDashoffset={-workerLen}
          transform="rotate(-90 72 72)"
        />
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="var(--brand-ops)"
          strokeWidth="18"
          strokeDasharray={`${opsLen} ${circumference - opsLen}`}
          strokeDashoffset={-(workerLen + welfareLen)}
          transform="rotate(-90 72 72)"
        />
        <text x="72" y="69" textAnchor="middle" fontFamily="var(--font-mono)" fontWeight="700" fontSize="20" fill="var(--ink-primary)">
          90/6/4
        </text>
        <text x="72" y="86" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--ink-muted)">
          SPLIT
        </text>
      </svg>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.86rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="split-dot" style={{ background: 'var(--brand-teal)' }} />
          <span><strong>90%</strong> Worker Payout Pool</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="split-dot" style={{ background: 'var(--brand-amber)' }} />
          <span><strong>6%</strong> Worker Welfare Fund</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="split-dot" style={{ background: 'var(--brand-ops)' }} />
          <span><strong>4%</strong> Cooperative Operations</span>
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('ledger');
  const [overview, setOverview] = useState({
    counts: {},
    ledger: { summary: {}, byCategory: [], entries: [] },
    users: [],
    bookings: [],
    feedback: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);

  // Filters
  const [roleFilter, setRoleFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [bookingFilter, setBookingFilter] = useState('all');
  const [feedbackFilter, setFeedbackFilter] = useState('all');

  useEffect(() => {
    document.title = 'Admin Dashboard — Gig Services';
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/overview');
      setOverview({
        counts: data?.counts || {},
        ledger: data?.ledger || { summary: {}, byCategory: [], entries: [] },
        users: Array.isArray(data?.users) ? data.users : [],
        bookings: Array.isArray(data?.bookings) ? data.bookings : [],
        feedback: Array.isArray(data?.feedback) ? data.feedback : [],
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load cooperative overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleToggleVerify = async (targetUser) => {
    setNotice(null);
    try {
      const { data } = await api.patch(`/admin/users/${targetUser._id}/verify`, {
        isVerified: !targetUser.isVerified,
      });
      setOverview((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u._id === targetUser._id ? { ...u, isVerified: data.user.isVerified } : u)),
      }));
      setNotice({ type: 'success', text: data.message });
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Could not update verification status.') });
    }
  };

  const handleFeedbackStatus = async (itemId, status) => {
    setNotice(null);
    try {
      const { data } = await api.patch(`/admin/feedback/${itemId}`, { status });
      setOverview((prev) => ({
        ...prev,
        feedback: prev.feedback.map((f) => (f._id === itemId ? data.feedback : f)),
      }));
      setNotice({ type: 'success', text: data.message });
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Could not update feedback status.') });
    }
  };

  const summary = overview.ledger.summary || {};
  const counts = overview.counts || {};

  const filteredUsers = overview.users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (userSearch.trim()) {
      const q = userSearch.toLowerCase();
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredBookings = overview.bookings.filter((b) =>
    bookingFilter === 'all' ? true : b.status === bookingFilter
  );

  const filteredFeedback = overview.feedback.filter((f) =>
    feedbackFilter === 'all' ? true : f.type === feedbackFilter
  );

  const maxCategoryVolume = Math.max(
    1,
    ...(overview.ledger.byCategory || []).map((c) => Number(c.grossVolume || 0))
  );

  return (
    <div className="dashboard-page">
      <div className="container">
        <div className="dashboard-header">
          <div>
            <p className="section-kicker" style={{ marginBottom: 4 }}>Gig Services · Admin Oversight</p>
            <h1 className="dashboard-title">Cooperative Control Console</h1>
            <p className="dashboard-subtitle">
              Oversee members, workers, service bookings, feedback & complaints, and 90/6/4 ledger totals.
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadOverview}>
            <RefreshCw size={15} /> Refresh Ledger
          </button>
        </div>

        {/* KPI Cards */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Gross Ledger Volume</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-teal-soft)', color: 'var(--brand-teal)' }}>
                <Wallet size={17} />
              </span>
            </div>
            <div className="kpi-value">{formatINR(summary.grossVolume || 0)}</div>
            <div className="kpi-note">
              {formatINR(summary.paidVolume || 0)} paid · {formatINR(summary.pendingVolume || 0)} pending
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Workers & Users</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-blue-soft)', color: 'var(--brand-ops)' }}>
                <Users size={17} />
              </span>
            </div>
            <div className="kpi-value">{counts.workers || 0} / {counts.totalUsers || 0}</div>
            <div className="kpi-note">{counts.onlineWorkers || 0} workers currently online</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Bookings Overview</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-teal-soft)', color: 'var(--brand-teal)' }}>
                <ClipboardList size={17} />
              </span>
            </div>
            <div className="kpi-value">{counts.totalBookings || 0}</div>
            <div className="kpi-note">
              {counts.completedBookings || 0} completed · {counts.pendingBookings || 0} pending
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Open Feedback</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-amber-soft)', color: 'var(--brand-amber-hover)' }}>
                <MessageSquareWarning size={17} />
              </span>
            </div>
            <div className="kpi-value">{counts.openFeedback || 0}</div>
            <div className="kpi-note">{overview.feedback.length} total submissions</div>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 16 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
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

        <div className="tabs-bar" role="tablist" aria-label="Admin dashboard tabs">
          <button
            type="button"
            className={`tab-btn${activeTab === 'ledger' ? ' active' : ''}`}
            onClick={() => setActiveTab('ledger')}
          >
            Cooperative Split Totals
          </button>
          <button
            type="button"
            className={`tab-btn${activeTab === 'users' ? ' active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            Users & Workers ({overview.users.length})
          </button>
          <button
            type="button"
            className={`tab-btn${activeTab === 'bookings' ? ' active' : ''}`}
            onClick={() => setActiveTab('bookings')}
          >
            Bookings ({overview.bookings.length})
          </button>
          <button
            type="button"
            className={`tab-btn${activeTab === 'feedback' ? ' active' : ''}`}
            onClick={() => setActiveTab('feedback')}
          >
            Feedback ({overview.feedback.length})
          </button>
        </div>

        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <span className="spinner" />
            <p style={{ color: 'var(--ink-muted)', marginTop: 10 }}>Loading Gig Services ledger…</p>
          </div>
        ) : (
          <>
            {/* Tab: Cooperative Split Totals */}
            {activeTab === 'ledger' && (
              <div className="form-stack" style={{ gap: 20 }}>
                <div className="dashboard-split-layout">
                  <section className="card">
                    <h2 className="card-title" style={{ marginBottom: 4 }}>
                      Cooperative 90 / 6 / 4 Split Totals
                    </h2>
                    <p className="card-subtitle" style={{ marginBottom: 18 }}>
                      Calculated across {summary.entryCount || 0} completed/paid ledger records.
                    </p>
                    <SplitBreakdownBar
                      amount={summary.grossVolume || 0}
                      split={{
                        workerPayout: summary.workerPayout || 0,
                        welfareFund: summary.welfareFund || 0,
                        cooperativeOps: summary.cooperativeOps || 0,
                      }}
                    />
                  </section>

                  <section className="card">
                    <h3 className="card-title" style={{ marginBottom: 12 }}>Policy Distribution</h3>
                    <LedgerDonut />
                  </section>
                </div>

                <section className="card">
                  <h3 className="card-title" style={{ marginBottom: 14 }}>Volume by Service Category</h3>
                  {(overview.ledger.byCategory || []).length === 0 ? (
                    <div className="empty-state">No ledger entries yet.</div>
                  ) : (
                    <div className="form-stack" style={{ gap: 12 }}>
                      {overview.ledger.byCategory.map((cat) => (
                        <div key={cat.category}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', marginBottom: 4 }}>
                            <strong>{cat.category} ({cat.count} job{cat.count === 1 ? '' : 's'})</strong>
                            <span className="mono" style={{ fontWeight: 700, color: 'var(--brand-teal)' }}>
                              {formatINR(cat.grossVolume)}
                            </span>
                          </div>
                          <div className="progress-track" style={{ height: 10 }}>
                            <div
                              className="progress-fill"
                              style={{ width: `${Math.max(4, (cat.grossVolume / maxCategoryVolume) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* Tab: Users & Workers */}
            {activeTab === 'users' && (
              <section className="card">
                <div className="filter-bar">
                  <input
                    type="search"
                    className="input"
                    placeholder="Search by name or email…"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                  <div className="chip-group">
                    {['all', 'worker', 'customer', 'admin'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`chip${roleFilter === r ? ' active' : ''}`}
                        onClick={() => setRoleFilter(r)}
                      >
                        {r === 'all' ? 'All Roles' : r[0].toUpperCase() + r.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>UPI ID</th>
                        <th>Rating / Jobs</th>
                        <th>90% Net Earned</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => (
                        <tr key={u._id}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{u.name}</div>
                            <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                              {u.email}
                            </div>
                          </td>
                          <td><StatusBadge status={u.role} /></td>
                          <td>
                            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                              {u.role === 'worker' && (
                                <StatusBadge status={u.isAvailable ? 'online' : 'offline'} />
                              )}
                              {u.isVerified && <span className="badge badge-teal">Verified</span>}
                            </div>
                          </td>
                          <td className="mono" style={{ fontSize: '0.8rem', color: u.upiId ? 'var(--ink-primary)' : 'var(--ink-muted)' }}>
                            {u.upiId || 'Not set'}
                          </td>
                          <td>
                            {u.role === 'worker' ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <Star size={13} color="var(--brand-amber)" fill="var(--brand-amber)" />
                                {u.ratingCount > 0 ? Number(u.ratingAverage).toFixed(1) : 'New'} ·{' '}
                                {u.stats?.completedJobs || 0} done
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="mono" style={{ fontWeight: 600, color: 'var(--brand-teal)' }}>
                            {u.role === 'worker' ? formatINR(u.stats?.netEarned || 0) : '—'}
                          </td>
                          <td>
                            {u.role === 'worker' ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleToggleVerify(u)}
                              >
                                <ShieldCheck size={14} /> {u.isVerified ? 'Unverify' : 'Verify'}
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Tab: Bookings */}
            {activeTab === 'bookings' && (
              <section className="card">
                <div className="filter-bar">
                  <div className="chip-group">
                    {['all', 'pending', 'accepted', 'in_progress', 'completed', 'cancelled'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`chip${bookingFilter === st ? ' active' : ''}`}
                        onClick={() => setBookingFilter(st)}
                      >
                        {st === 'all' ? 'All Statuses' : st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Service</th>
                        <th>Customer / Worker</th>
                        <th>Scheduled</th>
                        <th>Amount</th>
                        <th>90 / 6 / 4 Split</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => (
                        <tr key={b._id}>
                          <td className="mono">{b.bookingCode}</td>
                          <td>
                            <strong>{b.serviceName}</strong>
                            <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{b.category}</div>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.84rem' }}>{b.customer?.name || 'Customer'}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                              {b.worker?.name || 'Unassigned queue'}
                            </div>
                          </td>
                          <td style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                            {formatDateTime(b.scheduledFor)}
                          </td>
                          <td className="mono" style={{ fontWeight: 700 }}>{formatINR(b.amount)}</td>
                          <td className="mono" style={{ fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
                            {formatINR(b.split?.workerPayout)} / {formatINR(b.split?.welfareFund)} / {formatINR(b.split?.cooperativeOps)}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                              <StatusBadge status={b.status} />
                              <StatusBadge status={b.paymentStatus} />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Tab: Feedback & Complaints */}
            {activeTab === 'feedback' && (
              <section className="card">
                <div className="filter-bar">
                  <div className="chip-group">
                    {['all', 'feedback', 'complaint', 'suggestion'].map((type) => (
                      <button
                        key={type}
                        type="button"
                        className={`chip${feedbackFilter === type ? ' active' : ''}`}
                        onClick={() => setFeedbackFilter(type)}
                      >
                        {type === 'all' ? 'All Types' : type[0].toUpperCase() + type.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredFeedback.length === 0 ? (
                  <div className="empty-state">No feedback or complaint records match this filter.</div>
                ) : (
                  <div className="booking-list">
                    {filteredFeedback.map((item) => (
                      <article key={item._id} className="booking-item">
                        <div className="booking-item-top">
                          <div>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                              <StatusBadge status={item.type} />
                              <StatusBadge status={item.status} />
                              {item.bookingCode && (
                                <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                                  {item.bookingCode}
                                </span>
                              )}
                            </div>
                            <h3 style={{ margin: '6px 0 3px', fontSize: '1rem' }}>{item.subject}</h3>
                            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                              {item.message}
                            </p>
                            <div style={{ marginTop: 6, fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                              By <strong>{item.submitterName}</strong> ({item.submitterEmail || item.role}) ·{' '}
                              {formatDateTime(item.createdAt)}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {['open', 'in_review', 'resolved'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                className={`btn btn-sm ${item.status === st ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={() => handleFeedbackStatus(item._id, st)}
                              >
                                {st.replace('_', ' ')}
                              </button>
                            ))}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
