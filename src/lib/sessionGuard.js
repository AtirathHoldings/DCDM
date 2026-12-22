const UNLOAD_TS_KEY = 'dc_unload_ts';
const TAB_ID_KEY = 'dc_tab_id';
const NAV_TS_PREFIX = 'dc_nav_ts_';
const MAX_SAME_TAB_NAV_MS = 1500;
const STALE_NAV_KEY_MS = 60 * 60 * 1000;

let listenerInstalled = false;

function generateTabId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function ensureTabId() {
  if (typeof window === 'undefined') return '';
  try {
    let id = sessionStorage.getItem(TAB_ID_KEY);
    if (!id) {
      id = generateTabId();
      sessionStorage.setItem(TAB_ID_KEY, id);
    }
    return id;
  } catch {
    return '';
  }
}

function pruneStaleNavKeys() {
  try {
    const now = Date.now();
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(NAV_TS_PREFIX)) continue;
      const ts = Number(localStorage.getItem(key));
      if (!Number.isFinite(ts) || now - ts > STALE_NAV_KEY_MS) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

export function hasStoredAdminSession() {
  if (typeof window === 'undefined') return false;
  try {
    if (sessionStorage.getItem('dc_admin_auth') === '1') return true;
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && /^sb-.*-auth-token$/.test(key)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export function clearTabSessionActive({ clearSupabaseAuth = false } = {}) {
  if (typeof window === 'undefined') return;
  try {
    const tabId = sessionStorage.getItem(TAB_ID_KEY);
    if (tabId) {
      localStorage.removeItem(`${NAV_TS_PREFIX}${tabId}`);
    }
    sessionStorage.removeItem(UNLOAD_TS_KEY);
    sessionStorage.removeItem('dc_admin_auth');
    sessionStorage.removeItem('dc_admin_user');
    sessionStorage.removeItem('dc_admin_active_page');
    if (clearSupabaseAuth) {
      const sbKeys = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const key = sessionStorage.key(i);
        if (key && /^sb-.*-auth-token/.test(key)) {
          sbKeys.push(key);
        }
      }
      for (const key of sbKeys) {
        sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export function installSessionUnloadTracker() {
  if (listenerInstalled || typeof window === 'undefined') return;
  if (typeof document !== 'undefined' && document.prerendering) return;
  listenerInstalled = true;
  ensureTabId();
  pruneStaleNavKeys();

  const markUnload = () => {
    try {
      const id = ensureTabId();
      const now = String(Date.now());
      if (id) {
        localStorage.setItem(`${NAV_TS_PREFIX}${id}`, now);
      }
      sessionStorage.setItem(UNLOAD_TS_KEY, now);
    } catch {
      // Ignore storage errors
    }
  };

  window.addEventListener('beforeunload', markUnload);
  window.addEventListener('pagehide', markUnload);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      try {
        const id = sessionStorage.getItem(TAB_ID_KEY);
        if (id) localStorage.removeItem(`${NAV_TS_PREFIX}${id}`);
        sessionStorage.removeItem(UNLOAD_TS_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  });
}

function waitForActivation() {
  if (typeof document === 'undefined' || !document.prerendering) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    document.addEventListener('prerenderingchange', () => resolve(), { once: true });
  });
}

/**
 * Evaluates whether the current tab session should stay active:
 * - Fresh tab (no stored session) -> keep: true, hadSession: false (never redirects)
 * - Reload / back_forward / Chrome memory-discard restore -> keep: true
 * - Fast same-tab navigation (e.g. adding/removing /admin in URL bar) -> keep: true
 * - Restored closed tab (Ctrl+Shift+T / browser reopen) -> keep: false, hadSession: true
 */
export function evaluateTabSession() {
  if (typeof window === 'undefined') {
    return { keep: true, hadSession: false };
  }
  if (typeof document !== 'undefined' && document.prerendering) {
    return { keep: true, hadSession: false };
  }
  installSessionUnloadTracker();

  if (window.__dcTabSessionDecision) {
    return window.__dcTabSessionDecision;
  }

  const hadSession = hasStoredAdminSession();
  if (!hadSession) {
    const decision = { keep: true, hadSession: false };
    window.__dcTabSessionDecision = decision;
    return decision;
  }

  let keep = false;
  try {
    const isDiscardedRestore = document.wasDiscarded === true;

    const tabId = sessionStorage.getItem(TAB_ID_KEY);
    const rawLocalTs = tabId ? localStorage.getItem(`${NAV_TS_PREFIX}${tabId}`) : null;
    const rawSessionTs = sessionStorage.getItem(UNLOAD_TS_KEY);
    if (tabId) localStorage.removeItem(`${NAV_TS_PREFIX}${tabId}`);
    sessionStorage.removeItem(UNLOAD_TS_KEY);

    const localTs = rawLocalTs ? Number(rawLocalTs) : 0;
    const sessionTs = rawSessionTs ? Number(rawSessionTs) : 0;
    const unloadTs = Math.max(
      Number.isFinite(localTs) ? localTs : 0,
      Number.isFinite(sessionTs) ? sessionTs : 0
    );
    const elapsed = unloadTs > 0 ? Date.now() - unloadTs : Infinity;
    const isSameTabNav = elapsed >= 0 && elapsed < MAX_SAME_TAB_NAV_MS;

    // Intentionally do NOT blindly trust navType === 'reload' or 'back_forward',
    // because Chrome reports those values on Ctrl+Shift+T / "Continue where you left off".
    // Real F5 refreshes, Back/Forward, and URL-bar edits all complete within MAX_SAME_TAB_NAV_MS.
    keep = isDiscardedRestore || isSameTabNav;
  } catch {
    keep = false;
  }

  const decision = { keep, hadSession: true };
  window.__dcTabSessionDecision = decision;
  return decision;
}

export async function resolveTabSession() {
  await waitForActivation();
  return evaluateTabSession();
}

export async function invalidateRestoredTabSession(supabaseClient) {
  if (typeof window === 'undefined' || window.__dcSessionInvalidated) return;
  window.__dcSessionInvalidated = true;
  try {
    sessionStorage.removeItem('dc_admin_auth');
    sessionStorage.removeItem('dc_admin_user');
    sessionStorage.removeItem('dc_admin_active_page');
  } catch {
    // Ignore storage errors
  }
  if (supabaseClient) {
    try {
      await Promise.race([
        supabaseClient.auth.signOut(),
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ]);
    } catch {
      // Ignore network/signOut errors; local tokens are wiped below
    }
  }
  clearTabSessionActive({ clearSupabaseAuth: true });
  if (window.location.pathname !== '/') {
    window.location.replace('/');
  }
}

export function isSessionInvalidatedForTab() {
  return typeof window !== 'undefined' && window.__dcTabSessionDecision?.keep === false;
}
