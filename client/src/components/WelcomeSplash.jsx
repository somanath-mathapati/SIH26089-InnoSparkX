import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';
import workersHeroImg from '../assets/workers-hero.jpg';

const SPLASH_KEY = 'gig_services_splash_seen';

export default function WelcomeSplash() {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem(SPLASH_KEY);
    } catch {
      return false;
    }
  });
  const [closing, setClosing] = useState(false);

  const dismiss = (afterClose) => {
    setClosing(true);
    try {
      sessionStorage.setItem(SPLASH_KEY, '1');
    } catch {
      // noop
    }
    window.setTimeout(() => {
      setVisible(false);
      if (typeof afterClose === 'function') afterClose();
    }, 320);
  };

  useEffect(() => {
    if (!visible) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className={`splash-overlay${closing ? ' closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Gig Services"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="splash-modal">
        <button
          type="button"
          className="splash-close-btn"
          onClick={() => dismiss()}
          aria-label="Close welcome dialog"
          id="splash-close-btn"
        >
          <X size={18} />
        </button>

        <div className="splash-modal-grid">
          <div className="splash-copy">
            <div className="splash-kicker">
              <Sparkles size={14} />
              <span>GIG SERVICES COOPERATIVE NETWORK</span>
            </div>

            <h2 className="splash-modal-title">
              Namaskara — Welcome to Gig Services
            </h2>

            <p className="splash-modal-desc">
              Verified local home technicians, transparent booking tracking, and fair 90 / 6 / 4 payouts. Backed by your neighborhood cooperative.
            </p>

            <div className="splash-pill-row">
              <span className="splash-feature-pill">
                <ShieldCheck size={15} color="var(--brand-teal)" />
                Certified Local Workers
              </span>
              <span className="splash-feature-pill">
                90% Worker Payout · 6% Welfare · 4% Ops
              </span>
            </div>

            <div className="splash-btn-row">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                id="splash-enter-btn"
                onClick={() => dismiss(() => {
                  const el = document.getElementById('services');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                })}
              >
                Explore Services <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={() => dismiss(() => navigate('/register'))}
              >
                Join Us
              </button>
            </div>
          </div>

          <div className="splash-art-wrap">
            <img
              src={workersHeroImg}
              alt="Illustrated Gig Services cooperative workers smiling in front of a sunlit neighborhood home"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
