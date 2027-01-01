import { API_BASE_URL } from './config.js?v=20260818-render-api1';

const TOKEN_KEY = 'guild-manager-auth-token';
const USER_KEY = 'guild-manager-auth-user';
const hosted = API_BASE_URL.startsWith('https://');
const offlineMessage = 'Thiết bị đang ngoại tuyến. Hãy kết nối mạng rồi thử lại.';
let activeSession = null;
let warmup;

export function getAuthToken() {
  if (activeSession) return activeSession.token;
  try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}

export function getAuthUser() {
  if (activeSession) return activeSession.user;
  try { return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
}

export function saveAuth(session) {
  clearAuth();
  activeSession = session;
  try {
    sessionStorage.setItem(USER_KEY, JSON.stringify(session.user));
    sessionStorage.setItem(TOKEN_KEY, session.token);
  } catch { /* The active tab can still use the session in memory. */ }
}

export function clearRememberedAuth() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch { /* The browser may block storage. */ }
}

export function clearAuth() {
  activeSession = null;
  clearRememberedAuth();
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch { /* The browser may block storage. */ }
}

// Start waking the hosted API while the form is open. Never gate login on this GET.
export async function warmLogin() {
  if (!hosted || warmup || getAuthToken() || globalThis.navigator?.onLine === false) return false;
  warmup = new AbortController();
  const timer = setTimeout(() => warmup.abort(), 30000);
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      signal: warmup.signal, credentials: 'omit', cache: 'no-store',
      headers: { Accept: 'application/json' }
    });
    return response.ok && (await response.json())?.status === 'ok';
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    warmup = null;
  }
}

function unavailable(message) {
  const error = new Error(message);
  if (hosted) error.code = 'SERVER_UNREACHABLE';
  return error;
}

export async function login(username, password, signal) {
  warmup?.abort();
  if (hosted && globalThis.navigator?.onLine === false) throw new Error(offlineMessage);
  if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (hosted) globalThis.addEventListener?.('offline', abort);
  const timer = setTimeout(abort, hosted ? 60000 : 15000);
  let response;
  let body;
  try {
    response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'omit',
      redirect: 'error',
      body: JSON.stringify({ username, password }),
      signal: controller.signal
    });
    body = await response.json().catch(() => null);
    if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
  } catch {
    if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
    if (hosted && globalThis.navigator?.onLine === false) throw new Error(offlineMessage);
    if (hosted && ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname) && location.port !== '3000') {
      throw new Error('Cổng này không hỗ trợ đăng nhập. Hãy mở trang bằng START-WEB.bat.');
    }
    throw unavailable(controller.signal.aborted
      ? 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.'
      : 'Mất kết nối với máy chủ. Hãy kiểm tra mạng.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
    if (hosted) globalThis.removeEventListener?.('offline', abort);
  }
  if (response.status === 429) throw new Error('Máy chủ đang giới hạn lượt đăng nhập. Vui lòng đợi ít phút rồi thử lại.');
  if (response.status >= 500 || (response.ok && response.headers.get('content-type')?.includes('text/html'))) {
    throw unavailable('Máy chủ tạm thời gặp lỗi. Vui lòng thử lại sau.');
  }
  if (!response.ok) throw new Error(body?.message || 'Không thể đăng nhập.');
  if (typeof body?.token !== 'string' || !body.token) {
    throw new Error('Máy chủ không trả về phiên đăng nhập hợp lệ. Vui lòng thử lại.');
  }
  return body;
}
