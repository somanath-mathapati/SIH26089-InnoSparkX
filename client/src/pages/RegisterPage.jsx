import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getRoleHomePath, isValidOptionalUpi } from '../services/api';
import BrandMark from '../components/BrandMark';

const SKILL_OPTIONS = [
  'Electrical',
  'Plumbing',
  'Home Cleaning',
  'Carpentry',
  'Appliance Repair',
  'Elder Care',
  'Community Support',
];

export default function RegisterPage() {
  const { register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState('customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [upiId, setUpiId] = useState('');
  const [skills, setSkills] = useState(['Electrical']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Register — Gig Services';
  }, []);

  useEffect(() => {
    if (isAuthenticated && user?.role) {
      navigate(getRoleHomePath(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const toggleSkill = (skill) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((item) => item !== skill) : [...prev, skill]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedUpi = upiId.trim();

    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    // Optional UPI validation: blank is always allowed and never blocks registration
    if (role === 'worker' && trimmedUpi && !isValidOptionalUpi(trimmedUpi)) {
      setError('If provided, UPI ID must look like name@bank (e.g. ravi@okhdfcbank), or leave it blank.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await register({
        name: name.trim(),
        email: trimmedEmail,
        phone: phone.trim(),
        address: address.trim(),
        password,
        role,
        upiId: role === 'worker' ? trimmedUpi : '',
        skills: role === 'worker' ? skills : [],
      });
      navigate(getRoleHomePath(data?.user?.role || role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not complete registration.'));
    } finally {
      setSubmitting(false);
    }
  };

  const upiInvalid = role === 'worker' && upiId.trim() !== '' && !isValidOptionalUpi(upiId);

  return (
    <div className="auth-page">
      <div className="container auth-grid">
        <aside className="auth-aside">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
            <span className="brand-mark" style={{ background: 'rgba(255,255,255,0.16)' }}>
              <BrandMark size={20} />
            </span>
            <strong style={{ fontSize: '1.1rem' }}>Gig Services</strong>
          </div>
          <h1>Join a fairer service cooperative.</h1>
          <p>
            Whether you need reliable home upkeep or want to earn 90% on every completed job, creating your Gig Services account takes less than a minute.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.88rem', opacity: 0.9 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <CheckCircle2 size={17} color="#4ed6b5" />
              <span>Passwords securely hashed with bcrypt</span>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <CheckCircle2 size={17} color="#4ed6b5" />
              <span>Email normalized automatically (trimmed & lowercase)</span>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <CheckCircle2 size={17} color="#4ed6b5" />
              <span>Worker UPI ID is optional during registration</span>
            </div>
          </div>
        </aside>

        <section className="card card-elevated" style={{ padding: 30 }}>
          <h2 className="display-font" style={{ margin: '0 0 6px', fontSize: '1.7rem' }}>
            Create your account
          </h2>
          <p style={{ margin: '0 0 20px', color: 'var(--ink-secondary)', fontSize: '0.9rem' }}>
            Register with <strong>Gig Services</strong> as a Customer or Worker Member.
          </p>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: 16 }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-stack">
            <div className="field">
              <label>Account Type</label>
              <div className="role-switch">
                <button
                  type="button"
                  className={`role-option${role === 'customer' ? ' selected' : ''}`}
                  onClick={() => setRole('customer')}
                  id="role-customer-btn"
                >
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>Customer</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    Book & pay cooperative services
                  </div>
                </button>
                <button
                  type="button"
                  className={`role-option${role === 'worker' ? ' selected' : ''}`}
                  onClick={() => setRole('worker')}
                  id="role-worker-btn"
                >
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>Worker Member</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    Accept jobs & earn 90% payout
                  </div>
                </button>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="reg-name">Full Name</label>
                <input
                  id="reg-name"
                  type="text"
                  className="input"
                  placeholder="e.g. Aarav Joshi"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="reg-phone">
                  Phone <span className="field-hint">Optional</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  className="input"
                  placeholder="+91 98200 00000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="reg-email">Email Address</label>
              <input
                id="reg-email"
                type="email"
                className="input"
                placeholder="name@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="reg-password">Password</label>
                <input
                  id="reg-password"
                  type="password"
                  className="input"
                  placeholder="Min. 6 characters"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>

              <div className="field">
                <label htmlFor="reg-address">
                  Locality / Address <span className="field-hint">Optional</span>
                </label>
                <input
                  id="reg-address"
                  type="text"
                  className="input"
                  placeholder="Area, City"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </div>

            {role === 'worker' && (
              <>
                <div className="field">
                  <label htmlFor="reg-upi">
                    UPI ID for Payouts <span className="field-hint">Optional — add now or later</span>
                  </label>
                  <input
                    id="reg-upi"
                    type="text"
                    className="input mono"
                    placeholder="e.g. aarav@okhdfcbank (leave blank to skip)"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                  />
                  {upiInvalid && (
                    <span className="field-error">
                      UPI ID should match name@bank format, or leave it empty to register without one.
                    </span>
                  )}
                </div>

                <div className="field">
                  <label>Primary Skills</label>
                  <div className="chip-group">
                    {SKILL_OPTIONS.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        className={`chip${skills.includes(skill) ? ' active' : ''}`}
                        onClick={() => toggleSkill(skill)}
                      >
                        {skill}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={submitting || upiInvalid}
              id="register-submit-btn"
              style={{ marginTop: 6 }}
            >
              <UserPlus size={17} />
              {submitting ? 'Creating account…' : `Register as ${role === 'worker' ? 'Worker' : 'Customer'}`}
            </button>
          </form>

          <p style={{ margin: '20px 0 0', fontSize: '0.88rem', color: 'var(--ink-secondary)', textAlign: 'center' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--brand-teal)', fontWeight: 700 }}>
              Sign In
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
