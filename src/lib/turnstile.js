const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise = null;

export function getTurnstileSiteKey() {
  try {
    return String(import.meta?.env?.VITE_TURNSTILE_SITE_KEY || '').trim();
  } catch {
    return '';
  }
}

export function isTurnstileConfigured() {
  return Boolean(getTurnstileSiteKey());
}

/**
 * Pure state helper used by form controllers and unit tests.
 */
export function createCaptchaState() {
  let token = '';
  let expired = false;
  let errored = false;
  return {
    setToken(nextToken) {
      token = String(nextToken || '').trim();
      expired = false;
      errored = false;
    },
    markExpired() {
      token = '';
      expired = true;
    },
    markError() {
      token = '';
      errored = true;
    },
    reset() {
      token = '';
      expired = false;
      errored = false;
    },
    getStatus() {
      return { token, expired, errored, ready: Boolean(token) };
    },
  };
}

function loadTurnstileScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser context'));
  if (window.turnstile && typeof window.turnstile.render === 'function') {
    return Promise.resolve(window.turnstile);
  }
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${TURNSTILE_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile), { once: true });
      existing.addEventListener('error', () => {
        scriptPromise = null;
        reject(new Error('Failed to load verification script.'));
      }, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else {
        scriptPromise = null;
        reject(new Error('Verification widget unavailable.'));
      }
    };
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Failed to load verification script.'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

/**
 * Mounts an explicit Cloudflare Turnstile widget into a container element.
 * Fails closed when VITE_TURNSTILE_SITE_KEY is absent (never generates bypass tokens).
 */
export function mountTurnstile(container, { theme = 'auto', onChange } = {}) {
  const state = createCaptchaState();
  let widgetId = null;
  let removed = false;
  const siteKey = getTurnstileSiteKey();

  const notify = () => onChange?.(state.getStatus());

  if (!container) {
    return {
      configured: Boolean(siteKey),
      getStatus: () => state.getStatus(),
      reset: () => state.reset(),
      remove: () => {},
    };
  }

  container.replaceChildren();

  if (!siteKey) {
    const notice = document.createElement('p');
    notice.className = 'ts-unconfigured';
    notice.setAttribute('role', 'status');
    notice.textContent = 'Bot verification (Turnstile) is not configured in this environment.';
    notice.style.cssText = 'font-size:12px;color:#b45309;margin:8px 0;font-weight:600;';
    container.appendChild(notice);
    return {
      configured: false,
      getStatus: () => state.getStatus(),
      reset: () => state.reset(),
      remove: () => container.replaceChildren(),
    };
  }

  const slot = document.createElement('div');
  slot.style.margin = '10px 0';
  container.appendChild(slot);

  loadTurnstileScript()
    .then((turnstile) => {
      if (removed || !slot.isConnected) return;
      widgetId = turnstile.render(slot, {
        sitekey: siteKey,
        theme,
        callback: (tok) => {
          state.setToken(tok);
          notify();
        },
        'expired-callback': () => {
          state.markExpired();
          notify();
        },
        'error-callback': () => {
          state.markError();
          notify();
        },
        'timeout-callback': () => {
          state.markExpired();
          notify();
        },
      });
    })
    .catch(() => {
      if (removed) return;
      state.markError();
      const errEl = document.createElement('p');
      errEl.style.cssText = 'font-size:12px;color:#b91c1c;margin:6px 0;font-weight:600;';
      errEl.textContent = 'Could not load bot verification. Please disable blockers or refresh.';
      container.replaceChildren(errEl);
      notify();
    });

  return {
    configured: true,
    getStatus: () => state.getStatus(),
    reset: () => {
      state.reset();
      if (widgetId != null && typeof window !== 'undefined' && window.turnstile?.reset) {
        try {
          window.turnstile.reset(widgetId);
        } catch {
          // Ignore widget reset errors
        }
      }
      notify();
    },
    remove: () => {
      removed = true;
      if (widgetId != null && typeof window !== 'undefined' && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // Ignore cleanup errors
        }
      }
      widgetId = null;
      container.replaceChildren();
    },
  };
}
