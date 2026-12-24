import { showToast } from '../store/actions/toast';
import { profileShareUrl } from './urls';

/** Shares a profile deep link via the Web Share API, falling back to the clipboard / a prompt. */
export function shareProfile(kind, id, name, subtitle) {
  const url = profileShareUrl(kind, id);
  const text = `${name}${subtitle ? ' — ' + subtitle : ''} on NagarSaathi`;
  if (navigator.share) {
    navigator.share({ title: name, text, url }).catch(() => {});
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(
      () => showToast('Profile link copied!', 'success'),
      () => window.prompt('Copy this link:', url),
    );
  } else {
    window.prompt('Copy this link:', url);
  }
}
