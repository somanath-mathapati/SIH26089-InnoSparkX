import { useCallback, useEffect, useState } from 'react';
import {
  CalendarPlus,
  ClipboardList,
  MessageSquareWarning,
  QrCode,
  Star,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  IndianRupee,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, {
  formatDateTime,
  formatINR,
  getErrorMessage,
  readLocalFeedbackQueue,
} from '../services/api';
import SplitBreakdownBar from '../components/SplitBreakdownBar';
import StatusBadge from '../components/StatusBadge';
import QrPaymentModal from '../components/QrPaymentModal';
import FeedbackForm from '../components/FeedbackForm';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('bookings');

  const [services, setServices] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadWarning, setLoadWarning] = useState('');
  const [notice, setNotice] = useState(null);

  // Booking form state
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [address, setAddress] = useState(user?.address || '');
  const [scheduledFor, setScheduledFor] = useState(() => {
    const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    dt.setMinutes(0, 0, 0);
    return dt.toISOString().slice(0, 16);
  });
  const [notes, setNotes] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  // Payment modal & Rating state
  const [payingBooking, setPayingBooking] = useState(null);
  const [ratingTargetId, setRatingTargetId] = useState(null);
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingReview, setRatingReview] = useState('');
  const [ratingBusy, setRatingBusy] = useState(false);

  useEffect(() => {
    document.title = 'Customer Dashboard — Gig Services';
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadWarning('');
    const warnings = [];

    const results = await Promise.allSettled([
      api.get('/services'),
      api.get('/services/workers'),
      api.get('/bookings/mine'),
      api.get('/feedback/mine'),
    ]);

    if (results[0].status === 'fulfilled') {
      const list = results[0].value?.data?.services || [];
      setServices(list);
      if (list.length > 0) {
        setSelectedServiceId((prev) => prev || list[0]._id);
      }
    } else {
      warnings.push('service catalog');
    }

    if (results[1].status === 'fulfilled') {
      setWorkers(results[1].value?.data?.workers || []);
    }

    if (results[2].status === 'fulfilled') {
      setBookings(results[2].value?.data?.bookings || []);
    } else {
      warnings.push('bookings');
    }

    const localQueue = readLocalFeedbackQueue();
    if (results[3].status === 'fulfilled') {
      const serverItems = results[3].value?.data?.feedback || [];
      setFeedbackList([...localQueue, ...serverItems]);
    } else {
      setFeedbackList(localQueue);
    }

    if (warnings.length > 0) {
      setLoadWarning(`Could not refresh ${warnings.join(' and ')}. Showing available data.`);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedService = services.find((s) => s._id === selectedServiceId) || services[0] || null;
  const totalSpent = bookings
    .filter((b) => b.paymentStatus === 'paid')
    .reduce((sum, b) => sum + Number(b.amount || 0), 0);
  const unpaidCount = bookings.filter(
    (b) => b.paymentStatus !== 'paid' && !['cancelled', 'declined'].includes(b.status)
  ).length;
  const activeCount = bookings.filter((b) =>
    ['pending', 'accepted', 'in_progress'].includes(b.status)
  ).length;

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    if (!selectedService) return;
    setNotice(null);
    setBookingBusy(true);
    try {
      const { data } = await api.post('/bookings', {
        serviceId: selectedService._id,
        workerId: selectedWorkerId || undefined,
        address: address.trim() || user?.address || 'Bengaluru',
        scheduledFor,
        notes: notes.trim(),
      });
      setBookings((prev) => [data.booking, ...prev]);
      setNotes('');
      setSelectedWorkerId('');
      setNotice({ type: 'success', text: data.message || 'Booking created!' });
      setActiveTab('bookings');
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Could not create booking.') });
    } finally {
      setBookingBusy(false);
    }
  };

  const handleConfirmPayment = async (bookingId, paymentPayload) => {
    const { data } = await api.post(`/bookings/${bookingId}/pay`, paymentPayload);
    setBookings((prev) => prev.map((b) => (b._id === bookingId ? data.booking : b)));
    setNotice({
      type: 'success',
      text: data.message || 'Payment confirmed and 90/6/4 cooperative split settled.',
    });
  };

  const handleCancelBooking = async (bookingId) => {
    setNotice(null);
    try {
      const { data } = await api.patch(`/bookings/${bookingId}/cancel`);
      setBookings((prev) => prev.map((b) => (b._id === bookingId ? data.booking : b)));
      setNotice({ type: 'success', text: data.message || 'Booking cancelled.' });
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Unable to cancel booking.') });
    }
  };

  const handleSubmitRating = async (bookingId) => {
    setRatingBusy(true);
    setNotice(null);
    try {
      const { data } = await api.post(`/bookings/${bookingId}/rate`, {
        score: ratingScore,
        review: ratingReview.trim(),
      });
      setBookings((prev) => prev.map((b) => (b._id === bookingId ? data.booking : b)));
      setRatingTargetId(null);
      setRatingReview('');
      setNotice({ type: 'success', text: data.message || 'Rating saved.' });
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Unable to submit rating.') });
    } finally {
      setRatingBusy(false);
    }
  };

  return (
    <div className="dashboard-page">
      <div className="container">
        <div className="dashboard-header">
          <div>
            <p className="section-kicker" style={{ marginBottom: 4 }}>Gig Services · Customer Portal</p>
            <h1 className="dashboard-title">Welcome, {user?.name || 'Member'}</h1>
            <p className="dashboard-subtitle">
              Book trusted cooperative services, pay with our bundled UPI QR, and share feedback anytime.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadData}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setActiveTab('book')}
              id="customer-new-booking-btn"
            >
              <CalendarPlus size={15} /> Book a Service
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Total Bookings</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-teal-soft)', color: 'var(--brand-teal)' }}>
                <ClipboardList size={17} />
              </span>
            </div>
            <div className="kpi-value">{bookings.length}</div>
            <div className="kpi-note">{activeCount} active in queue</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Total Paid</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-blue-soft)', color: 'var(--brand-ops)' }}>
                <IndianRupee size={17} />
              </span>
            </div>
            <div className="kpi-value">{formatINR(totalSpent)}</div>
            <div className="kpi-note">90% sent straight to workers</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Pending Payments</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-amber-soft)', color: 'var(--brand-amber-hover)' }}>
                <QrCode size={17} />
              </span>
            </div>
            <div className="kpi-value">{unpaidCount}</div>
            <div className="kpi-note">Pay securely via static QR</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Feedback Logged</span>
              <span className="kpi-icon" style={{ background: 'var(--bg-teal-soft)', color: 'var(--brand-teal)' }}>
                <MessageSquareWarning size={17} />
              </span>
            </div>
            <div className="kpi-value">{feedbackList.length}</div>
            <div className="kpi-note">Direct to cooperative board</div>
          </div>
        </div>

        {loadWarning && (
          <div className="alert alert-warning" style={{ marginBottom: 16 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{loadWarning}</span>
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
        <div className="tabs-bar" role="tablist" aria-label="Customer portal sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookings'}
            className={`tab-btn${activeTab === 'bookings' ? ' active' : ''}`}
            onClick={() => setActiveTab('bookings')}
          >
            <ClipboardList size={15} /> My Bookings ({bookings.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'book'}
            className={`tab-btn${activeTab === 'book' ? ' active' : ''}`}
            onClick={() => setActiveTab('book')}
            id="tab-book-service"
          >
            <CalendarPlus size={15} /> Book Service
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'feedback'}
            className={`tab-btn${activeTab === 'feedback' ? ' active' : ''}`}
            onClick={() => setActiveTab('feedback')}
            id="tab-customer-feedback"
          >
            <MessageSquareWarning size={15} /> Feedback & Complaints
          </button>
        </div>

        {/* Tab: Bookings */}
        {activeTab === 'bookings' && (
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Your Service Bookings</h2>
                <p className="card-subtitle">Track status, pay via static bundled QR, and rate completed jobs.</p>
              </div>
            </div>

            {loading ? (
              <div style={{ padding: '32px 0', textAlign: 'center' }}>
                <span className="spinner" />
              </div>
            ) : bookings.length === 0 ? (
              <div className="empty-state">
                <p style={{ margin: '0 0 12px', fontWeight: 600, color: 'var(--ink-primary)' }}>
                  No bookings yet
                </p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('book')}>
                  Book your first service
                </button>
              </div>
            ) : (
              <div className="booking-list">
                {bookings.map((b) => {
                  const canPay = b.paymentStatus !== 'paid' && !['cancelled', 'declined'].includes(b.status);
                  const canCancel = b.status === 'pending' && b.paymentStatus !== 'paid';
                  const canRate = b.status === 'completed' && !b.rating?.score;

                  return (
                    <article key={b._id} className="booking-item">
                      <div className="booking-item-top">
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                              {b.bookingCode}
                            </span>
                            <StatusBadge status={b.status} />
                            <StatusBadge status={b.paymentStatus} />
                          </div>
                          <h3 style={{ margin: '6px 0 2px', fontSize: '1.05rem', fontWeight: 700 }}>
                            {b.serviceName}
                          </h3>
                          <div className="booking-meta-row">
                            <span className="booking-meta-item">
                              <Clock size={14} /> {formatDateTime(b.scheduledFor)}
                            </span>
                            <span className="booking-meta-item">
                              <MapPin size={14} /> {b.address}
                            </span>
                            <span>
                              Worker:{' '}
                              <strong>{b.worker?.name || 'Matching cooperative queue'}</strong>
                            </span>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--brand-teal)' }}>
                            {formatINR(b.amount)}
                          </div>
                          {b.paymentReference && (
                            <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                              Ref: {b.paymentReference}
                            </div>
                          )}
                        </div>
                      </div>

                      <SplitBreakdownBar amount={b.amount} split={b.split} compact />

                      {b.rating?.score && (
                        <div
                          style={{
                            background: 'var(--bg-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '8px 12px',
                            fontSize: '0.84rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--brand-amber-hover)', fontWeight: 700 }}>
                            <Star size={14} fill="currentColor" /> {b.rating.score}/5
                          </span>
                          <span style={{ color: 'var(--ink-secondary)' }}>
                            {b.rating.review || 'Rated service.'}
                          </span>
                        </div>
                      )}

                      {ratingTargetId === b._id && (
                        <div
                          style={{
                            border: '1px solid var(--border-strong)',
                            borderRadius: 'var(--radius-sm)',
                            padding: 14,
                            background: 'var(--bg-subtle)',
                          }}
                        >
                          <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>
                            Rate {b.worker?.name || 'this service'}
                          </div>
                          <div className="stars-row" style={{ marginBottom: 10 }}>
                            {[1, 2, 3, 4, 5].map((num) => (
                              <button
                                key={num}
                                type="button"
                                className={`star-btn${ratingScore >= num ? ' filled' : ''}`}
                                onClick={() => setRatingScore(num)}
                              >
                                <Star size={20} fill={ratingScore >= num ? 'currentColor' : 'none'} />
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            className="input"
                            placeholder="Share a quick review (optional)"
                            value={ratingReview}
                            onChange={(e) => setRatingReview(e.target.value)}
                            style={{ marginBottom: 10 }}
                          />
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={ratingBusy}
                              onClick={() => handleSubmitRating(b._id)}
                            >
                              {ratingBusy ? 'Saving…' : 'Submit Rating'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setRatingTargetId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {(canPay || canCancel || canRate) && (
                        <div className="booking-actions">
                          {canPay && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => setPayingBooking(b)}
                            >
                              <QrCode size={15} /> Pay via QR ({formatINR(b.amount)})
                            </button>
                          )}
                          {canRate && ratingTargetId !== b._id && (
                            <button
                              type="button"
                              className="btn btn-amber btn-sm"
                              onClick={() => {
                                setRatingTargetId(b._id);
                                setRatingScore(5);
                                setRatingReview('');
                              }}
                            >
                              <Star size={14} /> Rate Worker
                            </button>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => handleCancelBooking(b._id)}
                            >
                              <XCircle size={14} /> Cancel
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Tab: Book Service */}
        {activeTab === 'book' && (
          <div className="dashboard-split-layout">
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Schedule a Cooperative Service</h2>
                  <p className="card-subtitle">Fixed transparent pricing with instant 90/6/4 ledger preview.</p>
                </div>
              </div>

              <form onSubmit={handleCreateBooking} className="form-stack">
                <div className="field">
                  <label htmlFor="book-service">Choose Service</label>
                  <select
                    id="book-service"
                    className="select"
                    value={selectedServiceId}
                    onChange={(e) => setSelectedServiceId(e.target.value)}
                    required
                  >
                    {services.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} — {formatINR(s.basePrice)} / {s.unit || 'visit'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="book-datetime">Preferred Date & Time</label>
                    <input
                      id="book-datetime"
                      type="datetime-local"
                      className="input"
                      value={scheduledFor}
                      onChange={(e) => setScheduledFor(e.target.value)}
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="book-worker">
                      Preferred Worker <span className="field-hint">Optional</span>
                    </label>
                    <select
                      id="book-worker"
                      className="select"
                      value={selectedWorkerId}
                      onChange={(e) => setSelectedWorkerId(e.target.value)}
                    >
                      <option value="">Auto-assign to open cooperative queue</option>
                      {workers.map((w) => (
                        <option key={w._id} value={w._id}>
                          {w.name} {w.isAvailable ? '(Online)' : '(Offline)'} · ★{' '}
                          {Number(w.ratingAverage || 0).toFixed(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="book-address">Service Address</label>
                  <input
                    id="book-address"
                    type="text"
                    className="input"
                    placeholder="Flat, Street, Locality, City"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="book-notes">
                    Notes for Worker <span className="field-hint">Optional</span>
                  </label>
                  <textarea
                    id="book-notes"
                    className="textarea"
                    placeholder="Describe the issue, apartment gate details, or required tools…"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg"
                  disabled={bookingBusy || !selectedService}
                  id="submit-booking-btn"
                >
                  <CalendarPlus size={17} />
                  {bookingBusy
                    ? 'Creating Booking…'
                    : `Confirm Booking · ${formatINR(selectedService?.basePrice || 0)}`}
                </button>
              </form>
            </section>

            <aside className="card card-elevated">
              <h3 className="card-title" style={{ marginBottom: 6 }}>
                Cooperative Split Preview
              </h3>
              <p className="card-subtitle" style={{ marginBottom: 16 }}>
                {selectedService ? selectedService.name : 'Select a service to preview'}
              </p>

              <div
                className="mono"
                style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--brand-teal)', marginBottom: 14 }}
              >
                {formatINR(selectedService?.basePrice || 0)}
              </div>

              <SplitBreakdownBar amount={selectedService?.basePrice || 0} />

              {selectedService?.description && (
                <p style={{ marginTop: 16, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                  {selectedService.description}
                </p>
              )}
            </aside>
          </div>
        )}

        {/* Tab: Feedback & Complaints */}
        {activeTab === 'feedback' && (
          <div className="dashboard-split-layout">
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Feedback & Complaint Form</h2>
                  <p className="card-subtitle">
                    Submitted directly to Gig Services (`/api/feedback`) with offline-safe fallback if the server is temporarily unreachable.
                  </p>
                </div>
              </div>

              <FeedbackForm
                bookings={bookings}
                onSubmitted={(item) => setFeedbackList((prev) => [item, ...prev])}
              />
            </section>

            <aside className="card">
              <h3 className="card-title" style={{ marginBottom: 4 }}>Your Recent Submissions</h3>
              <p className="card-subtitle" style={{ marginBottom: 14 }}>
                Track open complaints and cooperative suggestions.
              </p>

              {feedbackList.length === 0 ? (
                <div className="empty-state">No feedback submitted yet.</div>
              ) : (
                <div className="booking-list">
                  {feedbackList.map((item) => (
                    <div key={item._id} className="booking-item" style={{ padding: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <StatusBadge status={item.type} />
                          <StatusBadge status={item.status || 'open'} />
                          {item.queuedLocally && (
                            <span className="badge badge-amber">Queued Locally</span>
                          )}
                        </div>
                        {item.bookingCode && (
                          <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                            {item.bookingCode}
                          </span>
                        )}
                      </div>
                      <strong style={{ fontSize: '0.92rem' }}>{item.subject}</strong>
                      <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                        {item.message}
                      </p>
                      {item.adminNote && (
                        <div className="alert alert-info" style={{ padding: '8px 10px', fontSize: '0.8rem' }}>
                          <span><strong>Admin note:</strong> {item.adminNote}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        )}
      </div>

      <QrPaymentModal
        booking={payingBooking}
        onClose={() => setPayingBooking(null)}
        onConfirmPayment={handleConfirmPayment}
      />
    </div>
  );
}
