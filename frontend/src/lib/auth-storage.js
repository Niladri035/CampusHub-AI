const AUTH_STORAGE_KEY = "campushub_auth";

export function getStoredAuth() {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(AUTH_STORAGE_KEY) ||
      window.sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function setStoredAuth(session, rememberMe = true) {
  if (typeof window === "undefined") return;
  clearStoredAuth();
  const serialized = JSON.stringify({
    token: session.token,
    user: session.user,
    expiresAt: session.expiresAt || null,
    rememberMe: Boolean(rememberMe),
  });
  const storage = rememberMe ? window.localStorage : window.sessionStorage;
  storage.setItem(AUTH_STORAGE_KEY, serialized);
}

export function clearStoredAuth() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
}
