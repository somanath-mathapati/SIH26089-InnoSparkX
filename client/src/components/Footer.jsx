import { Link } from 'react-router-dom';
import BrandMark from './BrandMark';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div style={{ maxWidth: 340 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <span className="brand-mark" style={{ background: 'rgba(255,255,255,0.14)' }}>
                <BrandMark size={18} />
              </span>
              <strong style={{ fontSize: '1.1rem', color: '#fff' }}>Gig Services</strong>
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'rgba(247,250,248,0.72)' }}>
              A worker-owned cooperative service platform connecting households and communities with verified local professionals on a transparent 90 / 6 / 4 revenue split.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 40, flexWrap: 'wrap', fontSize: '0.86rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ color: '#fff' }}>Platform</strong>
              <Link to="/">Home</Link>
              <a href="/#services">Services</a>
              <a href="/#ledger-model">Ledger Model</a>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ color: '#fff' }}>Portals</strong>
              <Link to="/login">Sign In</Link>
              <Link to="/register">Register</Link>
              <Link to="/customer">Customer Portal</Link>
              <Link to="/worker">Worker Portal</Link>
              <Link to="/admin">Admin Console</Link>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Gig Services Cooperative · SIH26089-InnoSparkX</span>
          <span>90% Worker Payout · 6% Welfare Fund · 4% Cooperative Operations</span>
        </div>
      </div>
    </footer>
  );
}
