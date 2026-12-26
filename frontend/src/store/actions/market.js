import { api } from '../../lib/api';
import { makeId, onlyDigits } from '../../lib/format';
import { isVerifiedUser } from '../selectors';
import { getState, setState } from '../store';
import { logAdmin } from './activityLog';
import { adminRemove, adminSave, handleRemoteError, submitOnce } from './sync';
import { showToast } from './toast';
import { closeModal, openLoginModal, openModal, switchTab } from './ui';

/** Used-items marketplace. Posts are tied to the seller's Google-verified email. */

export const MAX_MARKET_PHOTOS = 3;
const MAX_ITEMS_PER_SELLER = 10;

export const marketPhotosOf = (item) =>
  (item.photos || []).filter((x) => typeof x === 'string' && x.startsWith('data:image/jpeg;base64,')).slice(0, MAX_MARKET_PHOTOS);

export const isMarketOwner = (item, user) => !!item && isVerifiedUser(user) && item.email === user.email;

export const liveMarketItems = (market) =>
  market.filter((x) => x.status === 'approved').sort((a, b) => (b.approvedAt || b.created) - (a.approvedAt || a.created));

/** 10-digit Indian mobile number from free text (strips a leading 91), or ''. */
export function indianMobile(contact) {
  let digits = onlyDigits(contact);
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  return digits.length === 10 ? digits : '';
}


/** "Sell Used Items": sign in first if needed, then open the sell form. */
export function openSellFlow() {
  if (!isVerifiedUser(getState().loggedInUser)) {
    setState({ sellAfterLogin: true });
    showToast('Please sign in with your Google email to sell an item.', 'info');
    openLoginModal();
    return;
  }
  openModal('sell');
}

export const submitMarketItem = (form, photos) => submitOnce('market', () => sendMarketItem(form, photos));

async function sendMarketItem(form, photos) {
  const s = getState();
  const user = s.loggedInUser;
  if (!isVerifiedUser(user)) {
    showToast('Please sign in with your Google email first.', 'error');
    closeModal('sell');
    openLoginModal();
    return false;
  }
  const name = form.name.trim();
  const contact = form.contact.trim();
  const price = Math.round(Number(form.price));
  const details = form.details.trim();
  const error = (msg) => {
    showToast(msg, 'error');
    return false;
  };
  if (name.length < 3) return error('Enter the product name.');
  if (photos.length < 1) return error('Please add at least 1 photo (maximum 3).');
  if (onlyDigits(contact).length < 10) return error('Enter a valid contact number (at least 10 digits).');
  if (!(price > 0) || price > 10000000) return error('Enter a valid sale price.');
  if (details.length < 10) return error('Please describe the product (at least 10 characters).');
  if (s.market.filter((x) => x.email === user.email).length >= MAX_ITEMS_PER_SELLER) {
    return error('You already have 10 items posted. Delete sold items to add more.');
  }
  const record = {
    id: makeId('mk'),
    name,
    price,
    contact,
    details,
    photos: photos.slice(0, MAX_MARKET_PHOTOS),
    email: user.email,
    seller: user.name,
    city: s.activeCity,
    status: 'pending',
    created: Date.now(),
  };
  try {
    const saved = await api.post('/market', record);
    setState({ market: [saved, ...getState().market] });
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
  closeModal('sell');
  showToast('Submitted! Your item will go live after admin approval.', 'success');
  if (getState().activeTab !== 'market') switchTab('market');
  return true;
}

/** Seller deletes their own post (e.g. once it is sold). The server checks the verified owner. */
export async function deleteOwnMarketItem(id) {
  const s = getState();
  const item = s.market.find((x) => x.id === id);
  if (!item) return;
  if (!isMarketOwner(item, s.loggedInUser)) {
    showToast('Only the seller, signed in with the verified email, can delete this post.', 'error');
    return;
  }
  if (!window.confirm('Delete "' + item.name + '"?\n\nUse this when the item is sold. This cannot be undone.')) return;
  try {
    await api.del(`/market/${encodeURIComponent(id)}`);
  } catch (error) {
    handleRemoteError(error);
    return;
  }
  setState({ market: getState().market.filter((x) => x.id !== id) });
  closeModal('marketDetail');
  showToast('Item removed. Congratulations on the sale!', 'success');
}

export function openMarketDetail(id) {
  const s = getState();
  const item = s.market.find((x) => x.id === id);
  if (!item) return;
  if (item.status !== 'approved' && !isMarketOwner(item, s.loggedInUser)) return;
  setState({ modals: { ...s.modals, marketDetail: { id, photo: 0 } } });
}

export function showMarketPhoto(index) {
  const s = getState();
  if (!s.modals.marketDetail) return;
  setState({ modals: { ...s.modals, marketDetail: { ...s.modals.marketDetail, photo: index } } });
}

// ---------- Admin moderation ----------

function requireAdmin() {
  if (getState().isAdminUnlocked) return true;
  showToast('Admin login required.', 'error');
  return false;
}

export function approveMarketItem(id) {
  if (!requireAdmin()) return;
  const item = getState().market.find((x) => x.id === id);
  if (!item) return;
  const approved = { ...item, status: 'approved', approvedAt: Date.now() };
  delete approved.rejectReason;
  setState({ market: getState().market.map((x) => (x.id === id ? approved : x)) });
  adminSave('market', approved);
  logAdmin('Used item approved', item.name + ' by ' + item.email);
  showToast('Approved. The item is live now.', 'success');
}

export function rejectMarketItem(id) {
  if (!requireAdmin()) return;
  const item = getState().market.find((x) => x.id === id);
  if (!item) return;
  const why = window.prompt('Reason for rejecting (shown to the seller, optional):', '');
  if (why === null) return;
  const rejected = { ...item, status: 'rejected', rejectReason: why.trim().slice(0, 120) };
  setState({ market: getState().market.map((x) => (x.id === id ? rejected : x)) });
  adminSave('market', rejected);
  logAdmin('Used item rejected', item.name + ' by ' + item.email);
}

export function adminDeleteMarketItem(id) {
  if (!requireAdmin()) return;
  const item = getState().market.find((x) => x.id === id);
  if (!item) return;
  if (!window.confirm('Delete "' + item.name + '" permanently?')) return;
  setState({ market: getState().market.filter((x) => x.id !== id) });
  adminRemove('market', id);
  logAdmin('Used item deleted by admin', item.name + ' by ' + item.email);
}
