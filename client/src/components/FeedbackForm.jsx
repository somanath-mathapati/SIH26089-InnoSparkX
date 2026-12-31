import { useState } from 'react';
import { Send, CheckCircle2, AlertCircle, Star } from 'lucide-react';
import { submitFeedbackWithFallback, getErrorMessage } from '../services/api';

export default function FeedbackForm({ bookings = [], onSubmitted }) {
  const [type, setType] = useState('feedback');
  const [subject, setSubject] = useState('');
  const [bookingCode, setBookingCode] = useState('');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!subject.trim()) {
      setError('Please enter a short subject.');
      return;
    }
    if (message.trim().length < 5) {
      setError('Please write at least 5 characters explaining your feedback or issue.');
      return;
    }

    const matched = bookings.find((b) => b.bookingCode === bookingCode);
    setSubmitting(true);
    try {
      const response = await submitFeedbackWithFallback({
        type,
        subject: subject.trim(),
        message: message.trim(),
        rating: type === 'complaint' ? null : rating,
        bookingId: matched?._id || null,
        bookingCode: bookingCode || '',
      });
      setResult(response);
      setSubject('');
      setMessage('');
      setBookingCode('');
      if (onSubmitted) {
        onSubmitted(response.feedback, response.mode);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not submit your feedback. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="form-stack">
      <div className="chip-group" role="radiogroup" aria-label="Submission type">
        {[
          { value: 'feedback', label: 'Service Feedback' },
          { value: 'complaint', label: 'File a Complaint' },
          { value: 'suggestion', label: 'Cooperative Suggestion' },
        ].map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={`chip${type === opt.value ? ' active' : ''}`}
            onClick={() => setType(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="form-grid-2">
        <div className="field">
          <label htmlFor="fb-subject">Subject</label>
          <input
            id="fb-subject"
            type="text"
            className="input"
            placeholder={type === 'complaint' ? 'e.g. Delayed arrival or billing query' : 'e.g. Great electrician visit'}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="fb-booking">
            Related Booking <span className="field-hint">Optional</span>
          </label>
          <select
            id="fb-booking"
            className="select"
            value={bookingCode}
            onChange={(e) => setBookingCode(e.target.value)}
          >
            <option value="">General Gig Services experience</option>
            {bookings.map((b) => (
              <option key={b._id} value={b.bookingCode}>
                {b.bookingCode} — {b.serviceName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {type !== 'complaint' && (
        <div className="field">
          <label>Overall Experience Rating</label>
          <div className="stars-row">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                className={`star-btn${rating >= num ? ' filled' : ''}`}
                onClick={() => setRating(num)}
                aria-label={`Rate ${num} out of 5`}
              >
                <Star size={20} fill={rating >= num ? 'currentColor' : 'none'} />
              </button>
            ))}
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginLeft: 6 }}>
              {rating} / 5
            </span>
          </div>
        </div>
      )}

      <div className="field">
        <label htmlFor="fb-message">Details</label>
        <textarea
          id="fb-message"
          className="textarea"
          placeholder="Tell the Gig Services cooperative team what went well or what we should fix…"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
        />
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className={`alert ${result.mode === 'server' ? 'alert-success' : 'alert-warning'}`}>
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{result.message}</span>
        </div>
      )}

      <div>
        <button type="submit" className="btn btn-primary" disabled={submitting} id="fb-submit-btn">
          <Send size={15} />
          {submitting ? 'Submitting…' : type === 'complaint' ? 'Submit Complaint' : 'Submit Feedback'}
        </button>
      </div>
    </form>
  );
}
