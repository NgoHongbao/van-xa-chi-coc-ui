import { API_BASE_URL } from './config.js?v=20260818-render-api1';

const TOKEN_KEY = 'guild-manager-auth-token';
const USER_KEY = 'guild-manager-auth-user';
let activeSession = null;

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

export async function login(username, password) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_BASE_URL.startsWith('/') ? 15000 : 60000);
  let response;
  let body;
  try {
    response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      signal: controller.signal
    });
    body = await response.json().catch(() => null);
    if (controller.signal.aborted) throw new Error('Login timed out');
  } catch {
    throw new Error(controller.signal.aborted
      ? 'Máy chủ phản hồi quá lâu. Vui lòng thử đăng nhập lại.'
      : 'Mất kết nối với máy chủ đăng nhập. Vui lòng thử lại sau ít phút.');
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 429) throw new Error('Máy chủ đang giới hạn lượt đăng nhập. Vui lòng đợi ít phút rồi thử lại.');
  if (response.status >= 500) throw new Error('Máy chủ đăng nhập tạm thời chưa sẵn sàng. Vui lòng thử lại sau.');
  if (!response.ok) throw new Error(body?.message || 'Không thể đăng nhập.');
  if (typeof body?.token !== 'string' || !body.token) {
    throw new Error('Máy chủ không trả về phiên đăng nhập hợp lệ. Vui lòng thử lại.');
  }
  return body;
}
