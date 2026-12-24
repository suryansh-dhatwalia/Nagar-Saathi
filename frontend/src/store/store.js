import { create } from 'zustand';
import { KEYS } from '../constants/storageKeys';
import { writeJSON, writeString } from '../lib/storage';
import { createInitialState } from './initialState';

/**
 * Single application store. State is plain data; behaviour lives in `./actions/*`,
 * which read the current state synchronously (like the original imperative code)
 * and commit new immutable state with `setState`.
 */
export const useStore = create(() => createInitialState());

export const getState = () => useStore.getState();
export const setState = (partial) => useStore.setState(partial);

/**
 * Per-device fields saved in this browser whenever they change. All site data is saved on
 * the server by the actions instead (see actions/sync.js).
 */
const AUTO_PERSIST = [
  ['activeCity', KEYS.activeCity, 'string'],
  ['loggedInUser', KEYS.loggedUser],
  ['currentContributorHandle', KEYS.activeContributorHandle, 'string'],
];

function persistField(state, [field, key, kind]) {
  const ok = kind === 'string' ? writeString(key, state[field]) : writeJSON(key, state[field]);
  if (!ok) console.warn('Storage warning: could not save', key);
}

/** Saves the per-device fields whenever they change. */
export function startPersistence() {
  return useStore.subscribe((state, prev) => {
    AUTO_PERSIST.forEach((entry) => {
      if (state[entry[0]] !== prev[entry[0]]) persistField(state, entry);
    });
  });
}
