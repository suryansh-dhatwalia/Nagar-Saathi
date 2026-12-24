/**
 * Google Identity Services (GIS) loader.
 * The SDK is loaded lazily on first use and initialised once per client id.
 */
const GIS_SRC = 'https://accounts.google.com/gsi/client';
const SCRIPT_ID = 'gis-script';

let initialisedFor = '';
let credentialHandler = () => {};

const gis = () => window.google?.accounts?.id;

function loadScript() {
  return new Promise((resolve, reject) => {
    if (gis()) {
      resolve();
      return;
    }
    let script = document.getElementById(SCRIPT_ID);
    if (!script) {
      script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => reject(new Error('GIS failed to load')), { once: true });
  });
}

/** Sets the function that receives the signed-in user's ID token. */
export function setCredentialHandler(handler) {
  credentialHandler = handler;
}

async function ensureInitialised(clientId) {
  await loadScript();
  if (initialisedFor !== clientId) {
    gis().initialize({
      client_id: clientId,
      callback: (response) => credentialHandler(response),
      cancel_on_tap_outside: true,
    });
    initialisedFor = clientId;
  }
}

/** Renders the "Continue with Google" button into `element`; optionally shows One Tap too. */
export async function renderGoogleButton(element, clientId, { prompt = false } = {}) {
  try {
    await ensureInitialised(clientId);
    if (!element.isConnected) return;
    element.innerHTML = '';
    const host = document.createElement('div');
    element.appendChild(host);
    gis().renderButton(host, {
      theme: 'filled_blue',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      width: Math.max(220, Math.min(300, element.clientWidth || 260)),
    });
    if (prompt) gis().prompt();
  } catch {
    /* Sign-in stays unavailable if Google cannot be reached. */
  }
}

/** Forces re-initialisation (e.g. after the client id changed). */
export function resetGoogleIdentity() {
  initialisedFor = '';
}

export function disableGoogleAutoSelect() {
  try {
    gis()?.disableAutoSelect();
  } catch {
    /* ignore */
  }
}
