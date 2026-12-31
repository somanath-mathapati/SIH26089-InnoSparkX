const WORKER_PCT = 90;
const WELFARE_PCT = 6;
const OPS_PCT = 4;

const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

/**
 * Normalize email addresses consistently across schemas and auth flows.
 */
function normalizeEmail(email) {
  if (typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

/**
 * Validate optional UPI IDs: empty/undefined values are allowed,
 * non-empty values must match standard handle@bank syntax.
 */
function isValidUpiId(upiId) {
  if (upiId === undefined || upiId === null) return true;
  if (typeof upiId !== 'string') return false;
  const trimmed = upiId.trim();
  if (!trimmed) return true;
  return UPI_ID_REGEX.test(trimmed);
}

/**
 * Compute deterministic 90 / 6 / 4 cooperative ledger split using integer paise
 * so workerPayout + welfareFund + cooperativeOps always equals grossAmount exactly.
 */
function calculateCooperativeSplit(grossAmount) {
  const numeric = Number(grossAmount);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return {
      workerPayout: 0,
      welfareFund: 0,
      cooperativeOps: 0,
      workerPct: WORKER_PCT,
      welfarePct: WELFARE_PCT,
      opsPct: OPS_PCT,
    };
  }

  const totalPaise = Math.round(numeric * 100);
  const welfarePaise = Math.round((totalPaise * WELFARE_PCT) / 100);
  const opsPaise = Math.round((totalPaise * OPS_PCT) / 100);
  const workerPaise = totalPaise - welfarePaise - opsPaise;

  return {
    workerPayout: Number((workerPaise / 100).toFixed(2)),
    welfareFund: Number((welfarePaise / 100).toFixed(2)),
    cooperativeOps: Number((opsPaise / 100).toFixed(2)),
    workerPct: WORKER_PCT,
    welfarePct: WELFARE_PCT,
    opsPct: OPS_PCT,
  };
}

/**
 * Return true when a password string is already a bcrypt hash.
 */
function isBcryptHash(value) {
  return typeof value === 'string' && /^\$2[aby]\$\d{2}\$.{53}$/.test(value);
}

module.exports = {
  WORKER_PCT,
  WELFARE_PCT,
  OPS_PCT,
  UPI_ID_REGEX,
  normalizeEmail,
  isValidUpiId,
  calculateCooperativeSplit,
  isBcryptHash,
};
