import { bookingWindow, homeCapacityConflict, isHomeAd } from '../../lib/ads';
import { fmtDay, todayStr } from '../../lib/dates';
import { makeId } from '../../lib/format';
import { emptyAdForm } from '../initialState';
import { getState, setState } from '../store';
import { describeId, logAdmin } from './activityLog';
import { adminRemove, adminSave, adminSetting } from './sync';
import { showToast } from './toast';
import { closeModal, switchAdminSubTab } from './ui';

export function saveAdPrices({ homeMonth, homeYear, profileYear }) {
  const adPricing = {
    homeMonth: Number(homeMonth) || 0,
    homeYear: Number(homeYear) || 0,
    profileYear: Number(profileYear) || 0,
  };
  setState({ adPricing });
  adminSetting('adPricing', adPricing);
  showToast('Advertisement prices updated across Home Page & Advertise Modal!', 'success');
  logAdmin(
    'Ad prices updated',
    'Home 1 month ₹' + adPricing.homeMonth + ', Home 1 year ₹' + adPricing.homeYear + ', Profile 1 year ₹' + adPricing.profileYear,
  );
}

export const updateAdForm = (patch) => setState({ adForm: { ...getState().adForm, ...patch } });

/** Posts a banner from the admin "Upload New Ad Poster" form. */
export function postAdBanner() {
  const s = getState();
  const form = s.adForm;
  const title = form.title.trim();
  const cta = form.cta.trim();
  const advertiser = form.advertiser.trim();
  const { start, end } = bookingWindow(form);
  if (!end || end < start) {
    showToast('Please choose a valid duration / end date.', 'error');
    return false;
  }
  if (form.placement !== 'profile') {
    const conflict = homeCapacityConflict(s.ads, start, end, null);
    if (conflict) {
      showToast(conflict.message, 'error');
      return false;
    }
  }
  const imageUrl = form.imageData || `https://placehold.co/900x260/1e2630/34d399?text=${encodeURIComponent(title.toUpperCase())}`;
  const ad = { id: makeId('ad'), title, cta, placement: form.placement, imageUrl, start, end, advertiser };
  setState({ ads: [ad, ...s.ads], adForm: { ...emptyAdForm(), fileInputKey: form.fileInputKey + 1 } });
  adminSave('ads', ad);
  logAdmin('Posted ad banner', title + ' (' + form.placement + ') ' + start + ' → ' + end + (advertiser ? ' • ' + advertiser : ''));
  showToast('Banner booked: ' + fmtDay(start) + ' → ' + fmtDay(end), 'success');
  return true;
}

export function saveAdDuration(id, start, end) {
  const s = getState();
  const ad = s.ads.find((a) => a.id === id);
  if (!ad) return false;
  if (!start || !end || end < start) {
    showToast('Choose a valid start and end date.', 'error');
    return false;
  }
  if (isHomeAd(ad)) {
    const conflict = homeCapacityConflict(s.ads, start, end, id);
    if (conflict) {
      showToast(conflict.message, 'error');
      return false;
    }
  }
  const old = (ad.start || '?') + ' → ' + (ad.end || 'no end');
  const updated = { ...ad, start, end };
  setState({ ads: s.ads.map((a) => (a.id === id ? updated : a)) });
  adminSave('ads', updated);
  closeModal('adDuration');
  logAdmin('Changed banner duration', ad.title + ': ' + old + ' ⇒ ' + start + ' → ' + end);
  showToast('Duration updated.', 'success');
  return true;
}

export function deleteAd(id) {
  const detail = describeId(id);
  setState({ ads: getState().ads.filter((a) => a.id !== id) });
  adminRemove('ads', id);
  showToast('Advertisement poster removed.', 'info');
  logAdmin('Removed ad', detail);
}

/** Prefills the banner form from an advertiser's enquiry and scrolls to it. */
export function createBannerFromInquiry(id) {
  const s = getState();
  const inquiry = s.inquiries.find((x) => x.id === id);
  if (!inquiry) return;
  switchAdminSubTab('ads');
  const slot = inquiry.slot || '';
  updateAdForm({
    title: inquiry.business || '',
    advertiser: (inquiry.name || '') + (inquiry.phone ? ', ' + inquiry.phone : ''),
    placement: /profile/i.test(slot) ? 'profile' : 'home',
    duration: /year/i.test(slot) ? '12' : '1',
    start: todayStr(),
  });
  requestAnimationFrame(() => {
    document.getElementById('admin-ad-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  showToast('Order details filled in. Add the offer text, upload the poster, check the duration and post.', 'info');
}
