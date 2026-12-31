import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Zap,
  Droplets,
  Sparkles,
  Hammer,
  Wind,
  HeartHandshake,
  Leaf,
  Paintbrush,
  Wrench,
  ArrowRight,
  ShieldCheck,
  QrCode,
  Users,
} from 'lucide-react';
import workersHeroImg from '../assets/workers-hero.jpg';
import workerTradesImg from '../assets/worker-trades.jpg';
import workerCareImg from '../assets/worker-care.jpg';
import SplitBreakdownBar from '../components/SplitBreakdownBar';
import api, { formatINR, getRoleHomePath } from '../services/api';
import { useAuth } from '../context/AuthContext';

const ICON_MAP = {
  zap: Zap,
  droplets: Droplets,
  sparkles: Sparkles,
  hammer: Hammer,
  wind: Wind,
  'heart-handshake': HeartHandshake,
  leaf: Leaf,
  paintbrush: Paintbrush,
};

const FALLBACK_SERVICES = [
  {
    slug: 'electrical-safety-inspection',
    name: 'Electrical Repair & Safety Check',
    category: 'Electrical',
    description: 'MCB, switchboard, ceiling fan, wiring fault diagnosis, and home earthing inspection.',
    basePrice: 550,
    unit: 'visit',
    icon: 'zap',
  },
  {
    slug: 'plumbing-leak-fixture',
    name: 'Plumbing Leak & Fixture Repair',
    category: 'Plumbing',
    description: 'Tap, concealed pipe leak checks, flush cistern servicing, and kitchen sink fittings.',
    basePrice: 500,
    unit: 'visit',
    icon: 'droplets',
  },
  {
    slug: 'deep-home-cleaning',
    name: 'Deep Home Cleaning (2 BHK)',
    category: 'Home Cleaning',
    description: 'Eco-safe kitchen, bathroom, floor scrubbing, dusting, and balcony wash by verified staff.',
    basePrice: 1400,
    unit: 'session',
    icon: 'sparkles',
  },
  {
    slug: 'elder-companion-care',
    name: 'Elder Care & Home Assistance',
    category: 'Elder Care',
    description: 'Compassionate daytime companionship, medication reminders, vitals check, and errands.',
    basePrice: 900,
    unit: 'half-day',
    icon: 'heart-handshake',
  },
];

export default function LandingPage() {
  const { user, isAuthenticated } = useAuth();
  const [services, setServices] = useState(FALLBACK_SERVICES);
  const [calcAmount, setCalcAmount] = useState(1000);

  useEffect(() => {
    document.title = 'Gig Services — Cooperative Service Platform';
    let mounted = true;
    api
      .get('/services')
      .then(({ data }) => {
        if (mounted && Array.isArray(data?.services) && data.services.length > 0) {
          setServices(data.services);
        }
      })
      .catch(() => {
        // Keep clean fallback catalog if backend is not yet reachable
      });
    return () => {
      mounted = false;
    };
  }, []);

  const primaryCtaTo = isAuthenticated ? getRoleHomePath(user?.role) : '/register';
  const primaryCtaLabel = isAuthenticated ? 'Go to My Portal' : 'Book or Join as Worker';

  return (
    <div>
      {/* Hero */}
      <section className="hero-section">
        <div className="container hero-grid">
          <div>
            <p className="hero-eyebrow">Worker-Owned Cooperative · SIH26089</p>
            <h1 className="hero-title">Trusted home services where workers keep 90%.</h1>
            <p className="hero-lead">
              <strong>Gig Services</strong> connects Indian households and housing societies with verified local electricians, plumbers, cleaners, and caregivers — backed by a transparent cooperative ledger on every job.
            </p>
            <div className="hero-cta-row">
              <Link to={primaryCtaTo} className="btn btn-primary btn-lg" id="hero-primary-cta">
                {primaryCtaLabel} <ArrowRight size={17} />
              </Link>
              <Link to="/login" className="btn btn-secondary btn-lg" id="hero-login-cta">
                Sign In to Portal
              </Link>
            </div>
            <div className="hero-trust-row">
              <div>
                <div className="hero-stat-value">90%</div>
                <div className="hero-stat-label">Direct worker payout</div>
              </div>
              <div>
                <div className="hero-stat-value">6%</div>
                <div className="hero-stat-label">Worker welfare & safety</div>
              </div>
              <div>
                <div className="hero-stat-value">4%</div>
                <div className="hero-stat-label">Cooperative operations</div>
              </div>
            </div>
          </div>

          <div className="hero-media-frame">
            <img
              src={workersHeroImg}
              alt="Illustrated Gig Services cooperative plumber, coordinator, and electrician smiling outside a neighborhood home"
            />
            <div className="hero-media-caption">
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Gig Services Verified Guild</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Fair wages, bundled UPI receipts, community accountability
                </div>
              </div>
              <span className="badge badge-teal">90 / 6 / 4 Verified</span>
            </div>
          </div>
        </div>
      </section>

      {/* Services Catalog */}
      <section id="services" className="section section-alt">
        <div className="container">
          <div className="section-heading">
            <p className="section-kicker">Household & Community Services</p>
            <h2 className="section-title">Skilled professionals for everyday upkeep</h2>
            <p className="section-desc">
              Every service displays upfront cooperative pricing with zero hidden platform surcharges.
            </p>
          </div>

          <div className="services-grid">
            {services.map((service) => {
              const Icon = ICON_MAP[service.icon] || Wrench;
              return (
                <article key={service._id || service.slug} className="service-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="service-icon-box">
                      <Icon size={20} />
                    </span>
                    <span className="badge badge-neutral">{service.category}</span>
                  </div>
                  <h3 style={{ margin: '4px 0 0', fontSize: '1.02rem', fontWeight: 700 }}>
                    {service.name}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)', flex: 1 }}>
                    {service.description}
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 10,
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <span className="mono" style={{ fontWeight: 700, color: 'var(--brand-teal)' }}>
                      {formatINR(service.basePrice)}
                      <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
                        /{service.unit || 'visit'}
                      </span>
                    </span>
                    <Link
                      to={isAuthenticated ? getRoleHomePath(user?.role) : '/register'}
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--brand-teal)' }}
                    >
                      Book <ArrowRight size={14} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="worker-spotlight-grid">
            <article className="worker-spotlight-card">
              <img
                src={workerTradesImg}
                alt="Illustrated Gig Services electrician and plumber in teal uniforms assisting inside a home"
              />
              <div className="worker-spotlight-body">
                <h3 style={{ margin: '0 0 4px', fontSize: '1.05rem', fontWeight: 700 }}>
                  Electrical, Plumbing & Repairs
                </h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                  Certified neighborhood technicians equipped with safety testers, genuine toolkits, and upfront cooperative rates.
                </p>
              </div>
            </article>

            <article className="worker-spotlight-card">
              <img
                src={workerCareImg}
                alt="Illustrated Gig Services home cleaning specialist and elder care assistant serving a smiling family"
              />
              <div className="worker-spotlight-body">
                <h3 style={{ margin: '0 0 4px', fontSize: '1.05rem', fontWeight: 700 }}>
                  Home Cleaning & Elder Care
                </h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                  Background-verified community care members delivering eco-safe upkeep and compassionate daytime assistance.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Transparent 90/6/4 Model */}
      <section id="ledger-model" className="section">
        <div className="container calculator-grid">
          <div>
            <p className="section-kicker">Transparent Cooperative Ledger</p>
            <h2 className="section-title">See where every single rupee goes</h2>
            <p className="section-desc" style={{ marginBottom: 18 }}>
              Unlike extractive marketplaces taking 25–35% commissions, <strong>Gig Services</strong> programmatically settles every completed and paid booking across three audited buckets.
            </p>
            <div className="form-stack" style={{ gap: 10 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: '0.9rem' }}>
                <ShieldCheck size={18} color="var(--brand-teal)" />
                <span><strong>90% Worker Payout</strong> — credited directly to the member’s net earnings.</span>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: '0.9rem' }}>
                <Users size={18} color="var(--brand-amber)" />
                <span><strong>6% Welfare Fund</strong> — health coverage, tool grants, and emergency support.</span>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: '0.9rem' }}>
                <QrCode size={18} color="var(--brand-ops)" />
                <span><strong>4% Cooperative Operations</strong> — verification, dispute resolution, and platform hosting.</span>
              </div>
            </div>
          </div>

          <div className="card card-elevated" style={{ padding: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
              <label htmlFor="split-calc-range" style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                Estimate a booking payout
              </label>
              <span className="mono" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--brand-teal)' }}>
                {formatINR(calcAmount)}
              </span>
            </div>
            <input
              id="split-calc-range"
              type="range"
              min="200"
              max="5000"
              step="50"
              value={calcAmount}
              onChange={(e) => setCalcAmount(Number(e.target.value))}
              className="range-input"
            />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.76rem',
                color: 'var(--ink-muted)',
                marginBottom: 18,
              }}
            >
              <span>₹200</span>
              <span>₹2,500</span>
              <span>₹5,000</span>
            </div>

            <SplitBreakdownBar amount={calcAmount} />
          </div>
        </div>
      </section>

      {/* Role Workflow */}
      <section className="section section-alt">
        <div className="container">
          <div className="section-heading">
            <p className="section-kicker">Built for Three Cooperative Roles</p>
            <h2 className="section-title">One platform, dedicated portals</h2>
          </div>

          <div className="steps-grid">
            <div className="card">
              <div className="step-num">01 / CUSTOMER</div>
              <h3 className="card-title" style={{ marginBottom: 8 }}>Book & Pay Transparently</h3>
              <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                Schedule verified services, pay through the bundled static cooperative UPI QR modal, rate your worker, and submit feedback or complaints anytime.
              </p>
              <Link to="/register" className="btn btn-secondary btn-sm">Customer Portal</Link>
            </div>

            <div className="card">
              <div className="step-num">02 / WORKER</div>
              <h3 className="card-title" style={{ marginBottom: 8 }}>Control Your Workday</h3>
              <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                Toggle online/offline availability, accept or decline queued requests, track progress %, ratings, and exact 90% net cooperative earnings.
              </p>
              <Link to="/register" className="btn btn-secondary btn-sm">Join as Worker</Link>
            </div>

            <div className="card">
              <div className="step-num">03 / ADMIN</div>
              <h3 className="card-title" style={{ marginBottom: 8 }}>Audit the Cooperative</h3>
              <p style={{ margin: '0 0 14px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                Verify members, oversee all active bookings, resolve feedback/complaints, and monitor real-time 90/6/4 welfare and ops ledger totals.
              </p>
              <Link to="/login" className="btn btn-secondary btn-sm">Admin Console</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
