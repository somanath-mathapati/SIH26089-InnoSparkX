import { calculateSplit, formatINR } from '../services/api';

export default function SplitBreakdownBar({ amount = 0, split = null, compact = false }) {
  const s = split && Number.isFinite(Number(split.workerPayout)) ? split : calculateSplit(amount);

  return (
    <div className="split-widget">
      <div
        className="split-bar"
        role="img"
        aria-label={`Cooperative split: 90% worker ${formatINR(s.workerPayout)}, 6% welfare ${formatINR(s.welfareFund)}, 4% ops ${formatINR(s.cooperativeOps)}`}
      >
        <div className="split-seg-worker" style={{ width: '90%' }} title="90% Worker Payout" />
        <div className="split-seg-welfare" style={{ width: '6%' }} title="6% Welfare Fund" />
        <div className="split-seg-ops" style={{ width: '4%' }} title="4% Cooperative Operations" />
      </div>

      {compact ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
          <span className="mono">
            <strong style={{ color: 'var(--brand-teal)' }}>90%</strong> Worker: {formatINR(s.workerPayout)}
          </span>
          <span className="mono">
            <strong style={{ color: 'var(--brand-amber-hover)' }}>6%</strong> Welfare: {formatINR(s.welfareFund)}
          </span>
          <span className="mono">
            <strong style={{ color: 'var(--brand-ops)' }}>4%</strong> Ops: {formatINR(s.cooperativeOps)}
          </span>
        </div>
      ) : (
        <div className="split-legend">
          <div className="split-legend-item">
            <div className="split-legend-label">
              <span className="split-dot" style={{ background: 'var(--brand-teal)' }} />
              Worker Payout (90%)
            </div>
            <div className="split-legend-value">{formatINR(s.workerPayout)}</div>
          </div>
          <div className="split-legend-item">
            <div className="split-legend-label">
              <span className="split-dot" style={{ background: 'var(--brand-amber)' }} />
              Welfare Fund (6%)
            </div>
            <div className="split-legend-value">{formatINR(s.welfareFund)}</div>
          </div>
          <div className="split-legend-item">
            <div className="split-legend-label">
              <span className="split-dot" style={{ background: 'var(--brand-ops)' }} />
              Coop Ops (4%)
            </div>
            <div className="split-legend-value">{formatINR(s.cooperativeOps)}</div>
          </div>
        </div>
      )}
    </div>
  );
}
