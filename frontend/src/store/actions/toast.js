import { getState, setState } from '../store';

const TOAST_VISIBLE_MS = 4000;
const TOAST_FADE_MS = 300;
let nextToastId = 1;

/** Shows a toast for 4 s, then fades it out. `type`: 'success' | 'info' | 'error'. */
export function showToast(message, type = 'success') {
  const id = nextToastId++;
  setState({ toasts: [...getState().toasts, { id, message, type, leaving: false }] });
  setTimeout(() => {
    setState({ toasts: getState().toasts.map((t) => (t.id === id ? { ...t, leaving: true } : t)) });
    setTimeout(() => setState({ toasts: getState().toasts.filter((t) => t.id !== id) }), TOAST_FADE_MS);
  }, TOAST_VISIBLE_MS);
}
