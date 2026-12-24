/**
 * Thin, exception-safe wrappers around Web Storage.
 * Browsers throw when storage is full, disabled (private mode) or blocked by policy.
 */

/** Reads and parses a JSON value. Returns `fallback` when missing (null/undefined) or unparsable. */
export function readJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value == null ? fallback : value;
  } catch {
    return fallback;
  }
}

/** Like the original `JSON.parse(...) || fallback`: any falsy stored value yields the fallback. */
export function readJSONOr(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

/** Serialises and stores a value. Returns false if the browser refused to save it. */
export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readString(key, fallback = '') {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeString(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Lists every localStorage key that starts with `prefix`. */
export function keysWithPrefix(prefix) {
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) keys.push(key);
    }
  } catch {
    /* ignore */
  }
  return keys;
}
