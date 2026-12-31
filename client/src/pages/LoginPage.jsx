import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getRoleHomePath } from '../services/api';
import BrandMark from '../components/BrandMark';

const DEMO_USERS = [
  { label: 'Customer Demo', email: 'customer@gigservices.coop', role: 'customer', name: 'Ananya Deshmukh' },
  { label: 'Worker Demo', email: 'worker@gigservices.coop', role: 'worker', name: 'Ravi Kulkarni' },
  { label: 'Admin Demo', email: 'admin@gigservices.coop', role: 'admin', name: 'Priya Nair' },
];

export default function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Sign In — Gig Services';
  }, []);

  useEffect(() => {
    if (isAuthenticated && user?.role) {
      navigate(getRoleHomePath(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(email, password);
      const role = data?.user?.role || 'customer';
      navigate(getRoleHomePath(role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  };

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
          <h1>Sign in to your cooperative workspace.</h1>
          <p>
            Access your role-specific dashboard automatically after sign-in: Customer bookings, Worker queue & 90% earnings, or Admin ledger oversight.
          </p>

          <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.07em', opacity: 0.72, fontWeight: 700 }}>
            Seeded Demo Accounts (Password: Password123!)
          </div>
          <div className="demo-cred-list">
            {DEMO_USERS.map((demo) => (
              <button
                key={demo.email}
                type="button"
                className="demo-cred-btn"
                onClick={() => fillDemo(demo.email)}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{demo.label}</div>
                  <div className="mono" style={{ fontSize: '0.76rem', opacity: 0.8 }}>
                    {demo.email}
                  </div>
                </div>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        </aside>

        <section className="card card-elevated" style={{ padding: 30 }}>
          <h2 className="display-font" style={{ margin: '0 0 6px', fontSize: '1.7rem' }}>
            Welcome back
          </h2>
          <p style={{ margin: '0 0 22px', color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
            Log in to <strong>Gig Services</strong> with your email and password.
          </p>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: 16 }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-stack">
            <div className="field">
              <label htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                className="input"
                placeholder="you@gigservices.coop"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                className="input"
                placeholder="Enter your password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={submitting}
              id="login-submit-btn"
              style={{ marginTop: 6 }}
            >
              <LogIn size={17} />
              {submitting ? 'Signing in…' : 'Sign In to Gig Services'}
            </button>
          </form>

          <p style={{ margin: '20px 0 0', fontSize: '0.88rem', color: 'var(--ink-secondary)', textAlign: 'center' }}>
            New to Gig Services?{' '}
            <Link to="/register" style={{ color: 'var(--brand-teal)', fontWeight: 700 }}>
              Create an account
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
