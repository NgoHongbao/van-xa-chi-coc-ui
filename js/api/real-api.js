import { API_BASE_URL } from '../config.js?v=20260818-render-api1';
import { getAuthToken, clearAuth } from '../auth.js?v=login-direct2';

const DEFAULT_RETRY_DELAY = 2500;
const MAX_RETRIES = 3;
const localApi = API_BASE_URL === '/api';

// Older mobile browsers support AbortController but not signal.throwIfAborted().
function checkAbort(signal) {
  if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    checkAbort(signal);
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', cancel);
      resolve();
    }, ms);
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    }
    signal?.addEventListener('abort', cancel, { once: true });
  });
}

function isRetryableStatus(status) {
  return [408, 429, 502, 503, 504].includes(status);
}

function connectionError(cause) {
  const error = new Error('Không thể kết nối đến server. Vui lòng thử lại.');
  error.code = 'SERVER_UNREACHABLE';
  error.cause = cause;
  return error;
}

function retryAfter(response) {
  const value = response.headers.get('Retry-After');
  if (!value) return 0;
  return /^\d+$/.test(value) ? Number(value) * 1000 : Math.max(0, Date.parse(value) - Date.now()) || 0;
}

async function request(path, options = {}, retryOptions = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const retries = retryOptions.retries ?? (method === 'GET' ? MAX_RETRIES : 0);
  const retryDelay = retryOptions.retryDelay ?? DEFAULT_RETRY_DELAY;
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    checkAbort(options.signal);
    const token = getAuthToken();
    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...options.headers
        }
      });

      if (!response.ok && isRetryableStatus(response.status)) {
        const error = connectionError(new Error(`HTTP ${response.status}`));
        error.status = response.status;
        error.retryMs = retryAfter(response);
        throw error;
      }

      const body = response.status === 204 ? null : await response.json().catch(() => null);
      checkAbort(options.signal);
      if (!response.ok) {
        const error = new Error(body?.message || `API error ${response.status}`);
        error.code = body?.code;
        error.details = body?.details;
        if (response.status === 401 && token === getAuthToken()) {
          clearAuth();
          window.dispatchEvent(new CustomEvent('auth:required', { detail: body }));
        }
        throw error;
      }
      return body;
    } catch (error) {
      checkAbort(options.signal);
      lastError = error;
      const networkFailure = error instanceof TypeError || error?.code === 'SERVER_UNREACHABLE';
      if (networkFailure && attempt < retries) {
        const delay = Math.max(retryDelay * 2 ** attempt, error.retryMs || 0);
        if (delay > 20000 || globalThis.navigator?.onLine === false) throw error;
        retryOptions.onRetry?.(attempt + 1, delay);
        await wait(delay, options.signal);
        continue;
      }
      if (error instanceof TypeError) throw connectionError(error);
      throw error;
    }
  }

  throw connectionError(lastError);
}

export const realApi = {
  async getSnapshot({ signal, onRetry } = {}) {
    const controller = signal ? null : new AbortController();
    const timer = controller && setTimeout(() => controller.abort(), localApi ? 15000 : 60000);
    try {
      return await request('/snapshot', {
        signal: signal || controller.signal, cache: 'no-store'
      }, { retryDelay: localApi ? 600 : 3000, onRetry });
    } finally {
      clearTimeout(timer);
    }
  },
  getFactions: () => request('/factions'),
  createMember: (payload) => request('/members', { method: 'POST', body: JSON.stringify(payload) }),
  updateMember: (id, payload) => request(`/members/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMember: (id) => request(`/members/${id}`, { method: 'DELETE' }),
  assignMember: (payload) => request('/parties/assign-member', { method: 'POST', body: JSON.stringify(payload) }),
  moveMember: ({ memberId, partyId, targetPosition, note, noteColor }) => request('/parties/move-member', {
    method: 'PATCH', body: JSON.stringify({ memberId, targetPartyId: partyId, targetPosition, note, noteColor })
  }),
  movePartyMember: ({ memberId, targetPartyId, targetPosition }) => request('/parties/move-member', {
    method: 'PATCH', body: JSON.stringify({ memberId, targetPartyId, targetPosition })
  }),
  swapPartyMembers: (payload) => request('/parties/swap-members', { method: 'PATCH', body: JSON.stringify(payload) }),
  updatePtNote: ({ memberId, note, noteColor }) => request(`/parties/member/${memberId}/note`, { method: 'PATCH', body: JSON.stringify({ note, noteColor }) }),
  removeFromParty: (memberId) => request(`/parties/member/${memberId}`, { method: 'DELETE' }),
  addParty: (legionId) => request('/parties', { method: 'POST', body: JSON.stringify({ legionId }) }),
  deleteParty: (_legionId, partyId) => request(`/parties/${partyId}`, { method: 'DELETE' }),
  saveGlobalNotes: (notes) => request('/global-notes', { method: 'PUT', body: JSON.stringify({ notes }) }),
  createRole: (name) => request('/roles', { method: 'POST', body: JSON.stringify({ name }) }),
  updateRole: (id, name) => request(`/roles/${id}`, { method: 'PUT', body: JSON.stringify({ name }) }),
  deleteRole: (id) => request(`/roles/${id}`, { method: 'DELETE' }),
  saveFormation: () => request('/formations/save', { method: 'POST' }),
  resetDemo: () => request('/demo/reset', { method: 'POST' })
};
