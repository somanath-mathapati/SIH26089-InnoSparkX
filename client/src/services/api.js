import axios from 'axios';

export const TOKEN_KEY = 'sih_token';
export const FEEDBACK_FALLBACK_KEY = 'gig_services_feedback_queue';
export const COOP_UPI_ID = import.meta.env.VITE_COOP_UPI_ID || 'gigservices.coop@upi';
export const COOP_UPI_NAME = import.meta.env.VITE_COOP_UPI_NAME || 'Gig Services Cooperative';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT Bearer token from localStorage under `sih_token`
api.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Ignore storage access issues in restricted contexts
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired/invalid tokens gracefully without crashing the app
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register')) {
      try {
        localStorage.removeItem(TOKEN_KEY);
      } catch {
        // noop
      }
      window.dispatchEvent(new CustomEvent('gig-services:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // noop
  }
}

export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  return err?.response?.data?.message || err?.message || fallback;
}

export function getRoleHomePath(role) {
  if (role === 'admin') return '/admin';
  if (role === 'worker') return '/worker';
  if (role === 'customer') return '/customer';
  return '/login';
}

export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

export function isValidOptionalUpi(value) {
  if (value === undefined || value === null) return true;
  const trimmed = String(value).trim();
  if (!trimmed) return true;
  return UPI_ID_REGEX.test(trimmed);
}

/**
 * Exact 90 / 6 / 4 cooperative ledger split matching the backend integer-paise formula.
 */
export function calculateSplit(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return { workerPayout: 0, welfareFund: 0, cooperativeOps: 0, workerPct: 90, welfarePct: 6, opsPct: 4 };
  }
  const totalPaise = Math.round(numeric * 100);
  const welfarePaise = Math.round((totalPaise * 6) / 100);
  const opsPaise = Math.round((totalPaise * 4) / 100);
  const workerPaise = totalPaise - welfarePaise - opsPaise;
  return {
    workerPayout: Number((workerPaise / 100).toFixed(2)),
    welfareFund: Number((welfarePaise / 100).toFixed(2)),
    cooperativeOps: Number((opsPaise / 100).toFixed(2)),
    workerPct: 90,
    welfarePct: 6,
    opsPct: 4,
  };
}

export function formatINR(value) {
  const numeric = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(numeric) ? 0 : 2,
  }).format(Number.isFinite(numeric) ? numeric : 0);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function readLocalFeedbackQueue() {
  try {
    const raw = localStorage.getItem(FEEDBACK_FALLBACK_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Submit feedback/complaint to POST /api/feedback with graceful local fallback
 * so the customer never loses their submission if the API is unreachable.
 */
export async function submitFeedbackWithFallback(payload) {
  try {
    const { data } = await api.post('/feedback', payload);
    return {
      ok: true,
      mode: 'server',
      feedback: data.feedback,
      message: data.message || 'Feedback submitted to Gig Services.',
    };
  } catch (err) {
    // Only fall back to localStorage on network/5xx/404 unavailability; surface real validation errors
    const status = err?.response?.status;
    if (status && status >= 400 && status < 500 && status !== 404) {
      throw err;
    }

    const fallbackItem = {
      _id: `local-${Date.now()}`,
      ...payload,
      status: 'open',
      queuedLocally: true,
      createdAt: new Date().toISOString(),
    };
    const nextQueue = [fallbackItem, ...readLocalFeedbackQueue()].slice(0, 20);
    try {
      localStorage.setItem(FEEDBACK_FALLBACK_KEY, JSON.stringify(nextQueue));
    } catch {
      // noop
    }

    return {
      ok: true,
      mode: 'local_fallback',
      feedback: fallbackItem,
      message: 'Saved locally in offline fallback mode — we will sync your message once the server is reachable.',
    };
  }
}

export default api;
