import { API_BASE_URL } from '../config.js?v=20260818-render-api1';
import { getAuthToken, clearAuth } from '../auth.js?v=login-ready2';

const DEFAULT_RETRY_DELAY = 2500;
const MAX_RETRIES = 3;
const WAKE_TIMEOUT = 90000;
const WAKE_REQUEST_TIMEOUT = 30000;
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

// A plain public GET can wake Render without a CORS preflight or any credentials.
async function health(signal) {
  const response = await fetch(`${API_BASE_URL}/health`, { signal, credentials: 'omit' });
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.status = response.status;
    error.retryMs = retryAfter(response);
    throw error;
  }
  const body = await response.json();
  if (body?.status !== 'ok') throw new Error('Máy chủ chưa sẵn sàng.');
  return body;
}

export const realApi = {
  health,
  waitUntilReady: async (onProgress = () => {}) => {
    if (localApi) return;
    const startedAt = Date.now();
    let attempt = 0;
    let lastError;
    while (Date.now() - startedAt < WAKE_TIMEOUT) {
      if (globalThis.navigator?.onLine === false) {
        throw new Error('Thiết bị đang ngoại tuyến. Hãy kết nối mạng rồi thử lại.');
      }
      attempt += 1;
      const elapsed = Date.now() - startedAt;
      onProgress({ attempt, elapsed, timeout: WAKE_TIMEOUT });
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(WAKE_REQUEST_TIMEOUT, WAKE_TIMEOUT - elapsed));
      try {
        const result = await health(controller.signal);
        onProgress({ attempt, elapsed: Date.now() - startedAt, timeout: WAKE_TIMEOUT, ready: true });
        return result;
      } catch (error) {
        lastError = error;
        if (error.status && !isRetryableStatus(error.status)) break;
      } finally {
        clearTimeout(timer);
      }
      const remaining = WAKE_TIMEOUT - (Date.now() - startedAt);
      const delay = Math.max(lastError.retryMs || 0, Math.min(15000 * 2 ** (attempt - 1), 30000));
      if (delay >= remaining) break;
      onProgress({ attempt, elapsed: Date.now() - startedAt, timeout: WAKE_TIMEOUT, retrying: true });
      await wait(delay);
    }
    const failure = connectionError(lastError);
    failure.message = lastError?.status === 429
      ? 'Máy chủ đang giới hạn kết nối. Vui lòng đợi ít phút rồi thử lại.'
      : 'Chưa kết nối được với máy chủ. Vui lòng thử lại sau ít phút.';
    if (['localhost', '127.0.0.1'].includes(globalThis.location?.hostname) && location.port !== '3000') {
      failure.message = 'Không kết nối được từ cổng này. Hãy chạy START-WEB.bat và đăng nhập ở trang tự mở.';
    }
    throw failure;
  },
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
