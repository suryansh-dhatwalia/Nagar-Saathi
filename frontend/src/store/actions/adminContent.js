import { FEATURE_NAMES } from '../../constants/content';
import { api } from '../../lib/api';
import { makeId } from '../../lib/format';
import { sanitizeUrl } from '../../lib/urls';
import { getState, setState } from '../store';
import { describeId, logAdmin } from './activityLog';
import { adminRemove, adminSave, adminSetting, adminSync, handleRemoteError, remote, submitOnce } from './sync';
import { showToast } from './toast';

// ---------- Emergency numbers ----------

export function saveEmergencyContact(editId, form) {
  const s = getState();
  const payload = {
    id: editId || makeId('em'),
    label: form.label.trim(),
    number: form.number.trim(),
    dept: form.dept.trim(),
    color: form.color,
  };
  const emergencyContacts = editId
    ? s.emergencyContacts.map((e) => (e.id === editId ? payload : e))
    : [...s.emergencyContacts, payload];
  setState({ emergencyContacts });
  adminSave('emergencyContacts', payload);
  showToast(`Saved "${payload.label}" (${payload.number})!`, 'success');
  logAdmin('Saved emergency contact', payload.label);
}

export function deleteEmergencyContact(id) {
  const detail = describeId(id);
  setState({ emergencyContacts: getState().emergencyContacts.filter((e) => e.id !== id) });
  adminRemove('emergencyContacts', id);
  showToast('Emergency helpline removed.', 'info');
  logAdmin('Removed emergency contact', detail);
}

// ---------- Authorised service centres ----------

export function saveServiceCentre(editId, form) {
  const s = getState();
  const payload = {
    id: editId || makeId('sc'),
    city: form.city || s.activeCity,
    name: form.name.trim(),
    brand: form.brand.trim(),
    category: form.category,
    address: form.address.trim(),
    phone: form.phone.trim(),
    hours: form.hours.trim(),
  };
  const serviceCentres = editId ? s.serviceCentres.map((c) => (c.id === editId ? payload : c)) : [payload, ...s.serviceCentres];
  setState({ serviceCentres });
  adminSave('serviceCentres', payload);
  showToast(`Saved Authorised Service Centre "${payload.name}"!`, 'success');
  logAdmin('Saved service centre', payload.name);
}

export function deleteServiceCentre(id) {
  const detail = describeId(id);
  setState({ serviceCentres: getState().serviceCentres.filter((c) => c.id !== id) });
  adminRemove('serviceCentres', id);
  showToast('Service Centre removed.', 'info');
  logAdmin('Removed service centre', detail);
}

// ---------- News ----------

/**
 * Adds or edits a news post. `form.published === false` saves a draft, which only admins see;
 * publishing later makes it public. Super Admins and News Admins can use this.
 */
export function saveNews(editId, form) {
  const s = getState();
  const old = editId ? s.newsItems.find((n) => n.id === editId) : null;
  const url = sanitizeUrl(form.url);
  if (form.title.trim().length < 3) {
    showToast('Enter the headline.', 'error');
    return false;
  }
  if (form.url.trim() && !url) {
    showToast('The news link must start with http:// or https://', 'error');
    return false;
  }
  const item = {
    ...(old || {}),
    id: old ? old.id : makeId('news'),
    city: form.city || s.activeCity,
    title: form.title.trim(),
    source: form.source.trim(),
    tag: form.tag,
    url,
    summary: form.summary.trim(),
    published: form.published !== false,
    date: old && old.date ? old.date : new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
  };
  setState({ newsItems: old ? s.newsItems.map((n) => (n.id === item.id ? item : n)) : [item, ...s.newsItems] });
  adminSave('newsItems', item);
  showToast(item.published ? (old ? 'News updated.' : 'News published!') : 'Saved as a draft (not public yet).', 'success');
  logAdmin(old ? 'Edited news' : item.published ? 'Published news' : 'Saved news draft', item.title);
  return true;
}

export function setNewsPublished(id, published) {
  const s = getState();
  const old = s.newsItems.find((n) => n.id === id);
  if (!old) return;
  const item = { ...old, published };
  setState({ newsItems: s.newsItems.map((n) => (n.id === id ? item : n)) });
  adminSave('newsItems', item);
  showToast(published ? 'News published.' : 'News moved back to drafts (hidden from the public).', 'success');
  logAdmin(published ? 'Published news' : 'Unpublished news', item.title);
}

export function deleteNews(id) {
  const detail = describeId(id);
  setState({ newsItems: getState().newsItems.filter((n) => n.id !== id) });
  adminRemove('newsItems', id);
  showToast('News item deleted.', 'info');
  logAdmin('Removed news', detail);
}

// ---------- Highlights scroll bar ----------

function setHighlights(highlights) {
  const before = getState().highlights;
  setState({ highlights });
  adminSync('highlights', before, highlights);
  // The scroll bar shows highlights in this exact order.
  remote(api.put('/admin/order/highlights', { ids: highlights.map((h) => h.id) }));
}

export function addHighlight({ text, link, until }) {
  const t = text.trim();
  const l = link.trim();
  if (t.length < 5) {
    showToast('Write the highlight text (at least 5 characters).', 'error');
    return false;
  }
  if (l && !sanitizeUrl(l)) {
    showToast('Link must start with http:// or https://', 'error');
    return false;
  }
  const item = { id: makeId('hl'), text: t, link: l ? sanitizeUrl(l) : '', until: until || '', active: true, created: new Date().toISOString() };
  setHighlights([item, ...getState().highlights]);
  logAdmin('Added highlight', t);
  showToast('Highlight added to the scroll bar.', 'success');
  return true;
}

export function toggleHighlight(id) {
  const item = getState().highlights.find((h) => h.id === id);
  if (!item) return;
  const active = item.active === false;
  setHighlights(getState().highlights.map((h) => (h.id === id ? { ...h, active } : h)));
  logAdmin(active ? 'Showed highlight' : 'Hid highlight', item.text);
}

export function deleteHighlight(id) {
  const item = getState().highlights.find((h) => h.id === id);
  setHighlights(getState().highlights.filter((h) => h.id !== id));
  logAdmin('Deleted highlight', item ? item.text : id);
}

export function moveHighlight(id, direction) {
  const list = [...getState().highlights];
  const i = list.findIndex((h) => h.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  setHighlights(list);
}

// ---------- Testimonial videos ----------

function setTestimonials(testimonials) {
  const before = getState().testimonials;
  setState({ testimonials });
  adminSync('testimonials', before, testimonials);
}

export function addTestimonial({ title, person, url }) {
  const t = title.trim();
  const p = person.trim();
  const u = sanitizeUrl(url);
  if (t.length < 3) {
    showToast('Enter a title.', 'error');
    return false;
  }
  if (!u) {
    showToast('Enter a valid video link (http/https).', 'error');
    return false;
  }
  setTestimonials([{ id: makeId('tm'), title: t, person: p, url: u, active: true }, ...getState().testimonials]);
  logAdmin('Added testimonial video', t);
  showToast('Testimonial added to the Home page.', 'success');
  return true;
}

export function toggleTestimonial(id) {
  const item = getState().testimonials.find((x) => x.id === id);
  if (!item) return;
  const active = item.active === false;
  setTestimonials(getState().testimonials.map((x) => (x.id === id ? { ...x, active } : x)));
  logAdmin(active ? 'Showed testimonial' : 'Hid testimonial', item.title);
}

export function deleteTestimonial(id) {
  const item = getState().testimonials.find((x) => x.id === id);
  setTestimonials(getState().testimonials.filter((x) => x.id !== id));
  logAdmin('Deleted testimonial', item ? item.title : id);
}

// ---------- Website reviews ----------

/** Posts (or replaces) the signed-in user's website review. The server checks their Google session. */
export const postSiteReview = (user, rating, text) => submitOnce('site-review', () => sendSiteReview(rating, text));

async function sendSiteReview(rating, text) {
  const t = text.trim();
  if (rating < 1) {
    showToast('Please select a star rating.', 'error');
    return false;
  }
  if (t.length < 5) {
    showToast('Please write a short comment (at least 5 characters).', 'error');
    return false;
  }
  let record;
  try {
    record = await api.post('/site-reviews', { id: makeId('sr'), rating, text: t });
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
  const others = getState().siteReviews.filter((r) => r.id !== record.id);
  setState({ siteReviews: [...others, record] });
  showToast(record.hidden ? 'Thank you! Your review has been updated.' : 'Thank you! Your review is live.', 'success');
  return true;
}

export function toggleSiteReview(id) {
  const review = getState().siteReviews.find((x) => x.id === id);
  if (!review) return;
  const updated = { ...review, hidden: !review.hidden };
  setState({ siteReviews: getState().siteReviews.map((x) => (x.id === id ? updated : x)) });
  adminSave('siteReviews', updated);
  logAdmin(updated.hidden ? 'Hid review' : 'Showed review', review.email);
}

export function deleteSiteReview(id) {
  const review = getState().siteReviews.find((x) => x.id === id);
  setState({ siteReviews: getState().siteReviews.filter((x) => x.id !== id) });
  adminRemove('siteReviews', id);
  logAdmin('Deleted review', review ? review.email + ': ' + review.text.slice(0, 60) : id);
}

// ---------- Suggestion box ----------

/** Sends a suggestion. The server limits each network to a few per hour. */
export const submitSuggestion = (form) => submitOnce('suggestion', () => sendSuggestion(form));

async function sendSuggestion(form) {
  if (form.website) return false; // honeypot field filled → bot
  const text = form.text.trim();
  if (text.length < 5) {
    showToast('Please write your suggestion.', 'error');
    return false;
  }
  try {
    const entry = await api.post('/suggestions', { id: makeId('sg'), type: form.type, text, name: form.name.trim(), contact: form.contact.trim() });
    if (getState().isAdminUnlocked && entry && entry.id) setState({ suggestions: [entry, ...getState().suggestions] });
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
  showToast('Thank you! Your suggestion has been sent to the admin.', 'success');
  return true;
}

export function toggleSuggestionRead(id) {
  const item = getState().suggestions.find((x) => x.id === id);
  if (!item) return;
  const updated = { ...item, read: !item.read };
  setState({ suggestions: getState().suggestions.map((x) => (x.id === id ? updated : x)) });
  adminSave('suggestions', updated);
}

export function deleteSuggestion(id) {
  setState({ suggestions: getState().suggestions.filter((x) => x.id !== id) });
  adminRemove('suggestions', id);
  logAdmin('Deleted suggestion', id);
}

// ---------- Site controls (feature switches) ----------

export function toggleFeature(name) {
  const settings = { ...getState().settings, [name]: !getState().settings[name] };
  setState({ settings });
  adminSetting('features', settings);
  logAdmin((settings[name] ? 'Enabled ' : 'Disabled ') + FEATURE_NAMES[name], '');
  showToast(FEATURE_NAMES[name] + (settings[name] ? ' enabled.' : ' disabled.'), 'success');
}

// ---------- Mistrikhoj contact ----------
// (Garment item types are now sub-categories: see actions/cms.js → saveSubCategories.)

export function saveMistriContact(phone, email) {
  const value = { phone: phone.trim(), email: email.trim() };
  setState({ mistriContact: value });
  adminSetting('mistriContact', value);
  logAdmin('Saved Mistrikhoj contact', '');
  showToast('Contact details saved.', 'success');
}
