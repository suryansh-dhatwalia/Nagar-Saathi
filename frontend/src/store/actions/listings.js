import { subCategoriesOf, subCategoryIsSingle } from '../../lib/cms';
import { CAT, PROVIDER_CONFIG } from '../../constants/categories';
import { categoryKey } from '../../lib/categories';
import { makeId } from '../../lib/format';
import { api } from '../../lib/api';
import { sanitizeUrl } from '../../lib/urls';
import { getState, setState } from '../store';
import { describeId, logAdmin } from './activityLog';
import { adminRemove, adminSave, adminSync, handleRemoteError, submitOnce } from './sync';
import { showToast } from './toast';
import { closeModal, openListingProfile, openLoginModal, openModal } from './ui';

const fail = (message) => {
  showToast(message, 'error');
  return false;
};

/**
 * Validates and submits the "Register Your Service" form to the server.
 * `form` holds the raw field values; resolves to true when the listing was queued for review.
 */
/** `video`: null, { status: 'uploading' } or { status: 'done', key } (see VideoPicker). */
export const submitServiceListing = (form, photos, video = null) => submitOnce('listing', () => sendServiceListing(form, photos, video));

async function sendServiceListing(form, photos, video) {
  const s = getState();
  const key = categoryKey(s.categories, form.category);
  const is = (k) => key === k;

  // Any category with sub-categories (Admin → Sub-categories) needs a choice: a dropdown (pick one,
  // e.g. a doctor's specialization) or checkboxes (tick all, e.g. the items a garment shop sells).
  const subOptions = subCategoriesOf(s.subCategories, key);
  const single = subCategoryIsSingle(s.subCategoryModes, key);
  const subCategory = single && subOptions.includes(form.subCat) ? form.subCat : '';
  const garmentItems = single ? [] : subOptions.filter((option) => (form.subItems || []).includes(option));
  const schoolClasses = is(CAT.SCHOOLS) ? form.schoolClasses : '';
  const playhouseAvailable = is(CAT.SCHOOLS) ? form.playhouse : '';
  const schoolEstablishedDate = is(CAT.SCHOOLS) ? form.schoolEstablished : '';
  let cameraWorkType = '';
  if (is(CAT.CAMERAMAN)) {
    if (form.cameraWorkType === 'team') cameraWorkType = 'I have a team';
    else if (form.cameraWorkType === 'single') cameraWorkType = 'I work single';
  }
  const cameraServices = is(CAT.CAMERAMAN) ? form.cameraServices : [];
  const driverDayAmount = is(CAT.CAR_DRIVERS) ? form.driverDayAmount : '';
  const astrologerClientVisit = is(CAT.ASTROLOGER) ? form.astrologerVisit : '';
  const courierClientPickup = is(CAT.COURIER) ? form.courierPickup : '';
  const templeOpenTime = is(CAT.TEMPLES) ? form.templeOpen : '';
  const templeCloseTime = is(CAT.TEMPLES) ? form.templeClose : '';
  const templeDayClosed = is(CAT.TEMPLES) ? form.templeDayClosed : '';
  const templeBreakStart = is(CAT.TEMPLES) && templeDayClosed === 'Yes' ? form.templeBreakStart : '';
  const templeBreakEnd = is(CAT.TEMPLES) && templeDayClosed === 'Yes' ? form.templeBreakEnd : '';

  if (is(CAT.CAMERAMAN) && !cameraWorkType) return fail('Please select whether you work alone or have a team.');
  if (is(CAT.CAMERAMAN) && cameraServices.length === 0) return fail('Please select at least one cameraman service.');
  if (is(CAT.CAR_DRIVERS) && (driverDayAmount === '' || Number(driverDayAmount) < 0)) return fail('Please enter your expected amount per day.');
  if (is(CAT.ASTROLOGER) && !astrologerClientVisit) return fail('Please select whether you visit the client location.');
  if (is(CAT.COURIER) && !courierClientPickup) return fail('Please select whether you pick up parcels from the client location.');

  const isCinema = is(CAT.CINEMA);
  const cinemaBookMyShow = isCinema ? form.cinemaBms : '';
  const cinemaSeatTypes = isCinema ? form.cinemaSeats.trim() : '';
  const cinemaDescription = isCinema ? form.cinemaDesc.trim() : '';
  if (isCinema && (!cinemaBookMyShow || !cinemaSeatTypes || !cinemaDescription)) {
    return fail('Please fill BookMyShow (Yes/No), Types of seat available, and Description.');
  }
  if (is(CAT.TEMPLES) && (!templeOpenTime || !templeCloseTime || !templeDayClosed)) {
    return fail('Please enter the temple opening time, closing time, and daytime closure option.');
  }
  if (is(CAT.TEMPLES) && templeDayClosed === 'Yes' && (!templeBreakStart || !templeBreakEnd)) {
    return fail('Please enter the daytime closing and reopening times.');
  }
  if (subOptions.length && single && !subCategory) return fail(is(CAT.DOCTORS) ? 'Please select a Doctor Sub-Category / Specialization.' : 'Please select a sub-category.');
  if (subOptions.length && !single && !garmentItems.length) return fail(key === 'Readymade Garments' ? 'Please tick at least one item you sell.' : 'Please tick at least one sub-category.');
  if (is(CAT.SCHOOLS) && (!schoolClasses || !playhouseAvailable || !schoolEstablishedDate)) {
    return fail('Please select Classes Covered, Playhouse availability, and the school established date.');
  }
  if (photos.length < 2) return fail('Please add at least 2 compulsory photos (up to 5 photos allowed).');
  if (photos.length > 5) return fail('You can add a maximum of 5 photos.');
  if (video && video.status === 'uploading') return fail('Please wait until the video has finished uploading.');
  if (video && video.status === 'error') return fail('The video did not upload. Remove it or choose it again.');

  const enteredHandle = (form.contributorHandle || '').trim();
  if (!enteredHandle) {
    openModal('contributorRequired');
    return false;
  }
  const contributor = s.contributors.find((c) => String(c.handle || '').trim().toLowerCase() === enteredHandle.toLowerCase());
  if (!contributor) return fail('Contributor Name not found. Please register as a Contributor first and use your unique name.');

  const providerConfig = PROVIDER_CONFIG[key];
  const providerName = providerConfig ? form.provider : '';
  if (providerConfig && !providerName) return fail('Please select an option from the dropdown list.');

  const listing = {
    id: makeId('lst'),
    city: s.activeCity,
    name: form.name.trim(),
    category: form.category,
    subCategory,
    garmentItems,
    schoolClasses,
    playhouseAvailable,
    schoolEstablishedDate,
    cameraWorkType,
    cameraServices,
    driverDayAmount,
    astrologerClientVisit,
    courierClientPickup,
    cinemaBookMyShow,
    cinemaSeatTypes,
    providerName,
    templeOpenTime,
    templeCloseTime,
    templeDayClosed,
    templeBreakStart,
    templeBreakEnd,
    locality: form.locality.trim(),
    phone: form.phone.trim(),
    bio: isCinema ? cinemaDescription : form.bio.trim(),
    mapLink: sanitizeUrl(form.mapLink),
    photos: [...photos],
    videoKey: video && video.status === 'done' ? video.key : '',
    reviews: [],
    contributorHandle: contributor.handle,
    status: 'pending',
  };
  try {
    const saved = await api.post('/listings', listing);
    setState({ listings: [saved, ...getState().listings] });
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
  closeModal('serviceForm');
  openModal('thankYou', { name: listing.name, handle: contributor.handle });
  return true;
}

/** Posts a star rating + comment on a listing (the server checks the Google-verified session). */
export const submitListingReview = (listingId, rating, comment) => submitOnce('review', () => sendListingReview(listingId, rating, comment));

async function sendListingReview(listingId, rating, comment) {
  const s = getState();
  const user = s.loggedInUser;
  if (!user || !user.email) {
    openLoginModal();
    showToast('Please login with your Email ID first.', 'error');
    return false;
  }
  if (!s.listings.some((l) => l.id === listingId)) return false;
  let review;
  try {
    review = await api.post(`/listings/${encodeURIComponent(listingId)}/reviews`, {
      id: makeId('rev'),
      rating: Number(rating) || 5,
      comment: comment.trim(),
    });
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
  const listings = getState().listings.map((l) =>
    l.id === listingId ? { ...l, reviews: [review, ...(Array.isArray(l.reviews) ? l.reviews : [])] } : l,
  );
  setState({ listings });
  openListingProfile(listingId);
  showToast('Thank you! Your rating and review have been posted.', 'success');
  return true;
}

/** Adds points to a contributor; returns the updated contributor or null. */
function awardContributorPoints(contributors, handle, points = 10) {
  if (!handle) return { contributors, awarded: null };
  const normalized = handle.trim().toLowerCase();
  const idx = contributors.findIndex((c) => c.handle.toLowerCase() === normalized || `@${c.handle.toLowerCase()}` === normalized);
  if (idx === -1) return { contributors, awarded: null };
  const awarded = {
    ...contributors[idx],
    points: (contributors[idx].points || 0) + points,
    approvedCount: (contributors[idx].approvedCount || 0) + 1,
  };
  return { contributors: contributors.map((c, i) => (i === idx ? awarded : c)), awarded };
}

export function approveListing(id) {
  const s = getState();
  const detail = describeId(id);
  const item = s.listings.find((l) => l.id === id);
  if (item) {
    const { contributors, awarded } = awardContributorPoints(s.contributors, item.contributorHandle, 10);
    const listings = s.listings.map((l) => (l.id === id ? { ...l, status: 'approved' } : l));
    setState({ listings, contributors });
    adminSync('listings', s.listings, listings);
    adminSync('contributors', s.contributors, contributors);
    showToast(
      awarded
        ? `"${item.name}" is Live! +10 Points credited to ${awarded.handle} (Total: ${awarded.points} Pts).`
        : `"${item.name}" is now Verified & Live!`,
      'success',
    );
  }
  logAdmin('Approved service', detail);
}

export function deleteListing(id) {
  const detail = describeId(id);
  setState({ listings: getState().listings.filter((l) => l.id !== id) });
  adminRemove('listings', id);
  showToast('Service listing removed.', 'info');
  logAdmin('Removed service', detail);
}

/** Admin "Edit profile" dialog save, for a service listing or a job seeker. */
export function saveAdminEdit(type, id, rawValues, { removeVideo = false, garmentItems = null } = {}) {
  const s = getState();
  const collection = type === 'listing' ? s.listings : s.jobSeekers;
  const item = collection.find((x) => x.id === id);
  if (!item) return false;
  const vals = Object.fromEntries(Object.entries(rawValues).map(([k, v]) => [k, String(v).trim()]));
  if (!vals.name) return fail('Name cannot be empty.');
  if (type === 'listing') {
    if (vals.mapLink) {
      const link = sanitizeUrl(vals.mapLink);
      if (!link) return fail('Map link must start with http:// or https://');
      vals.mapLink = link;
    }
  } else {
    vals.experienceYears = Number(vals.experienceYears) || 0;
    vals.doingJobNow = vals.doingJobNow === 'true';
  }
  const changed = Object.keys(vals).filter((k) => String(item[k] ?? '') !== String(vals[k]));
  const updated = { ...item, ...vals };
  if (type === 'listing' && Array.isArray(garmentItems)) {
    // Ticked item types replace the old one-choice sub-category (saved while garments used a dropdown).
    if (!garmentItems.length) return fail('Please tick at least one item the business sells.');
    if (garmentItems.join('|') !== (item.garmentItems || []).join('|')) changed.push('items sold');
    updated.garmentItems = garmentItems;
    updated.subCategory = '';
  }
  if (type === 'listing' && removeVideo && item.video) {
    updated.video = null;
    changed.push('video removed');
  }
  const next = collection.map((x) => (x.id === id ? updated : x));
  setState(type === 'listing' ? { listings: next } : { jobSeekers: next });
  adminSave(type === 'listing' ? 'listings' : 'jobSeekers', updated);
  closeModal('adminEdit');
  logAdmin(
    type === 'listing' ? 'Edited service profile' : 'Edited job seeker profile',
    updated.name + ' [' + id + '] — changed: ' + (changed.join(', ') || 'nothing'),
  );
  showToast('Profile updated.', 'success');
  return true;
}
