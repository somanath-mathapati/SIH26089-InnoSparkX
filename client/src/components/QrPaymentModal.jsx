import { useState } from 'react';
import { X, Copy, Check, ShieldCheck, AlertCircle } from 'lucide-react';
import qrImage from '../assets/gig-services-qr.png';
import SplitBreakdownBar from './SplitBreakdownBar';
import { COOP_UPI_ID, COOP_UPI_NAME, formatINR, getErrorMessage } from '../services/api';

export default function QrPaymentModal({ booking, onClose, onConfirmPayment }) {
  const [reference, setReference] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!booking) return null;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(COOP_UPI_ID);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onConfirmPayment(booking._id, {
        paymentMethod: 'upi_qr',
        paymentReference: reference.trim(),
      });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not confirm payment. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Gig Services UPI QR Payment"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="card-header" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="card-title display-font" style={{ fontSize: '1.35rem' }}>
              Pay via Gig Services QR
            </h2>
            <p className="card-subtitle">
              Booking <span className="mono">{booking.bookingCode}</span> · {booking.serviceName}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close payment modal"
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
            Total Payable Amount
          </div>
          <div
            className="mono"
            style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--brand-teal)', margin: '2px 0 12px' }}
          >
            {formatINR(booking.amount)}
          </div>

          <div className="qr-frame">
            <img src={qrImage} alt="Static Gig Services Cooperative UPI QR code" />
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--brand-teal)', marginTop: 6 }}>
              {COOP_UPI_NAME}
            </div>
          </div>
        </div>

        <div className="upi-copy-row" style={{ marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
              Cooperative UPI ID
            </div>
            <div className="mono" style={{ fontWeight: 600 }}>{COOP_UPI_ID}</div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyUpi}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 8 }}>
            Instant Cooperative Ledger Split
          </div>
          <SplitBreakdownBar amount={booking.amount} split={booking.split} compact />
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 12 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field">
            <label htmlFor="upi-utr-input">
              UPI Reference / UTR <span className="field-hint">Optional for demo</span>
            </label>
            <input
              id="upi-utr-input"
              type="text"
              className="input mono"
              placeholder="e.g. 436120987654"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
            <ShieldCheck size={15} color="var(--brand-teal)" />
            <span>Bundled static cooperative QR — zero external third-party payment trackers.</span>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting} id="confirm-qr-payment-btn">
              {submitting ? 'Confirming…' : `Confirm Payment (${formatINR(booking.amount)})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
