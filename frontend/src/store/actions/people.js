import { api } from '../../lib/api';
import { makeId, todayDisplayDate } from '../../lib/format';
import { getState, setState } from '../store';
import { describeId, logAdmin } from './activityLog';
import { adminRemove, adminSave, handleRemoteError, remote, submitOnce } from './sync';
import { showToast } from './toast';
import { isVerifiedUser } from '../selectors';
import { closeModal, openLoginModal, openWelfareModal } from './ui';

// ---------- Job seekers ----------

/** Submits the job seeker form. Resolves to true on success. */
export const submitJobSeeker = (form) => submitOnce('jobseeker', () => sendJobSeeker(form));

async function sendJobSeeker(form) {
  const languages = [...form.languages, ...(form.otherLanguage.trim() ? [form.otherLanguage.trim()] : [])].join(', ');
  if (!languages) {
    showToast('Please tick at least one language you know.', 'error');
    return false;
  }
  const s = getState();
  const seeker = {
    id: makeId('js'),
    city: s.activeCity,
    name: form.name.trim(),
    address: form.address.trim(),
    qualification: form.qualification,
    drivingLicence: form.drivingLicence || 'No',
    phone: form.phone.trim(),
    languages,
    pastJobInfo: form.pastJob.trim(),
    experienceYears: Number(form.experienceYears) || 0,
    doingJobNow: form.doingJobNow,
    contributorHandle: '',
    status: 'pending',
  };
  try {
    const saved = await api.post('/job-seekers', seeker);
    setState({ jobSeekers: [saved, ...getState().jobSeekers] });
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
  closeModal('jobSeekerForm');
  showToast(`Candidate form submitted for ${s.activeCity}! It will go live after admin verification.`, 'success');
  return true;
}

export function approveJobSeeker(id) {
  const detail = describeId(id);
  const s = getState();
  const seeker = s.jobSeekers.find((j) => j.id === id);
  if (seeker) {
    const approved = { ...seeker, status: 'approved' };
    setState({ jobSeekers: s.jobSeekers.map((j) => (j.id === id ? approved : j)) });
    adminSave('jobSeekers', approved);
    showToast(`Candidate "${seeker.name}" is now Verified & Live!`, 'success');
  }
  logAdmin('Approved job seeker', detail);
}

export function deleteJobSeeker(id) {
  const detail = describeId(id);
  setState({ jobSeekers: getState().jobSeekers.filter((j) => j.id !== id) });
  adminRemove('jobSeekers', id);
  showToast('Candidate record removed.', 'info');
  logAdmin('Removed job seeker', detail);
}

// ---------- Blood donors, blood requests & help requests ----------

const WELFARE_LABELS = {
  donate_blood: '🩸 Blood Donor',
  need_blood: '🆘 Urgent Blood Request',
  need_help: '🆘 Help Request',
};

export const submitWelfareForm = (type, form) => submitOnce('welfare', () => sendWelfareForm(type, form));

async function sendWelfareForm(type, form) {
  const s = getState();
  const record = {
    id: makeId('wf'),
    city: s.activeCity,
    type,
    typeLabel: WELFARE_LABELS[type] || 'Citizen Welfare',
    name: form.name.trim(),
    phone: form.phone.trim(),
    bloodGroup: type === 'need_help' ? '' : form.bloodGroup,
    extra: type === 'need_help' ? form.needyType : form.extra.trim(),
    // The consent box is only shown (and required) for donors and help requests.
    consent: type === 'need_blood' ? false : form.consent,
    approved: type === 'donate_blood',
    address: form.address.trim(),
    notes: form.notes.trim(),
    lastDonationDate: type === 'donate_blood' ? form.lastDonationDate || '' : '',
    date: todayDisplayDate(),
  };
  try {
    const saved = await api.post('/welfare', record);
    setState({ welfareSubmissions: [saved, ...getState().welfareSubmissions] });
  } catch (error) {
    if (error && error.code === 'login_required') {
      setState({ donorAfterLogin: true });
      closeModal('welfare');
      showToast(error.message, 'info');
      openLoginModal();
      return false;
    }
    handleRemoteError(error);
    return false;
  }
  closeModal('welfare');
  let message = `${WELFARE_LABELS[type]} form submitted! The team will see it in the Admin Panel.`;
  if (type === 'donate_blood') message = 'Thank you! You are now listed as a blood donor on the homepage.';
  if (type === 'need_help') message = 'Help request submitted. It will appear to social workers after admin verification.';
  showToast(message, 'success');
  return true;
}

export function approveWelfare(id) {
  const detail = describeId(id);
  const s = getState();
  const record = s.welfareSubmissions.find((w) => w.id === id);
  if (record) {
    const approved = { ...record, approved: true };
    setState({ welfareSubmissions: s.welfareSubmissions.map((w) => (w.id === id ? approved : w)) });
    adminSave('welfareSubmissions', approved);
    showToast('Help request approved and visible to social workers.', 'success');
  }
  logAdmin('Approved help request', detail);
}

export function deleteWelfareSubmission(id) {
  const detail = describeId(id);
  setState({ welfareSubmissions: getState().welfareSubmissions.filter((w) => w.id !== id) });
  adminRemove('welfareSubmissions', id);
  showToast('Record removed.', 'info');
  logAdmin('Removed blood/help form', detail);
}

// ---------- Community forum ----------

export const submitCommunityPost = (form) => submitOnce('community', () => sendCommunityPost(form));

async function sendCommunityPost(form) {
  const s = getState();
  if (!s.settings.community) {
    showToast('Community Forum is coming soon.', 'info');
    return false;
  }
  if (!s.loggedInUser || !s.loggedInUser.email) {
    openLoginModal();
    showToast('Please login with your Email ID before posting a problem.', 'error');
    return false;
  }
  const post = {
    id: makeId('post'),
    city: s.activeCity,
    title: form.title.trim(),
    category: form.category,
    area: form.area.trim(),
    desc: form.desc.trim(),
    authorName: s.loggedInUser.name,
    authorEmail: s.loggedInUser.email,
    upvotes: 1,
    date: todayDisplayDate(),
  };
  try {
    const saved = await api.post('/community', post);
    setState({ communityPosts: [saved, ...getState().communityPosts] });
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
  showToast('Your city problem post has been published to the Community Forum!', 'success');
  return true;
}

export function upvoteCommunityPost(postId) {
  const s = getState();
  if (!s.settings.community) {
    showToast('Community Forum is coming soon.', 'info');
    return;
  }
  setState({ communityPosts: s.communityPosts.map((p) => (p.id === postId ? { ...p, upvotes: (p.upvotes || 0) + 1 } : p)) });
  remote(api.post(`/community/${encodeURIComponent(postId)}/upvote`));
}

// ---------- Contributors ----------

/**
 * Registers a contributor, or recognises a returning phone number (checked on the server,
 * which makes the unique handle). Resolves to 'new' | 'existing' | null on failure.
 */
export const registerContributor = (form) => submitOnce('contributor', () => sendContributor(form));

async function sendContributor(form) {
  let response;
  try {
    response = await api.post('/contributors', { name: form.name.trim(), phone: form.phone.trim(), area: form.area.trim() });
  } catch (error) {
    handleRemoteError(error);
    return null;
  }
  const { result, contributor } = response;
  setState({ currentContributorHandle: contributor.handle });
  if (result === 'existing') {
    showToast(`Welcome back ${contributor.name}! Your Unique Contributor Name is ${contributor.handle}`, 'info');
    return 'existing';
  }
  setState({ contributors: [contributor, ...getState().contributors.filter((c) => c.id !== contributor.id)] });
  showToast(`Registered! Your Unique Contributor Name is ${contributor.handle}`, 'success');
  return 'new';
}

// ---------- Advertising enquiries ----------

export const submitAdInquiry = (form, slotLabel) => submitOnce('inquiry', () => sendAdInquiry(form, slotLabel));

async function sendAdInquiry(form, slotLabel) {
  const inquiry = {
    id: makeId('inq'),
    business: form.business.trim(),
    name: form.name.trim(),
    phone: form.phone.trim(),
    slot: slotLabel,
    message: form.message.trim() || 'Interested in advertising poster.',
    date: 'Just now',
  };
  try {
    await api.post('/inquiries', inquiry);
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
  closeModal('advertise');
  showToast('Advertisement inquiry sent to Admin!', 'success');
  return true;
}

// ---------- Blood donor: my own profile ----------

/** The signed-in user's own donor profile, if they registered as a donor. */
export const findMyDonorProfile = (welfare, user) =>
  (isVerifiedUser(user) && welfare.find((w) => w.type === 'donate_blood' && w.ownerEmail === user.email)) || null;

function showMyDonorProfile() {
  closeModal('login');
  setTimeout(() => {
    const el = document.getElementById('my-donor-profile');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 150);
}

/**
 * "Become a Donor": donors sign in with Google first, so that only they can later turn their
 * profile off or update their last donation date. A registered donor is taken to their profile.
 */
export function openDonorFlow() {
  const s = getState();
  if (!isVerifiedUser(s.loggedInUser)) {
    setState({ donorAfterLogin: true });
    showToast('Please sign in with Google to register as a blood donor. Only you will be able to change or turn off your profile.', 'info');
    openLoginModal();
    return;
  }
  if (findMyDonorProfile(s.welfareSubmissions, s.loggedInUser)) {
    showToast('You are already registered as a donor. You can manage your profile here.', 'info');
    showMyDonorProfile();
    return;
  }
  openWelfareModal('donate_blood');
}

/** The donor turns their profile off/on or changes their last donation date. */
export async function updateMyDonorProfile(id, changes) {
  try {
    const saved = await api.patch(`/welfare/${encodeURIComponent(id)}/donor`, changes);
    setState({ welfareSubmissions: getState().welfareSubmissions.map((w) => (w.id === id ? saved : w)) });
    if ('active' in changes) {
      showToast(saved.active ? 'Your donor profile is visible to patients again.' : 'Your donor profile is turned off. Patients will not see it until you turn it on.', 'success');
    } else {
      showToast(saved.lastDonationDate ? 'Last donation date saved.' : 'Last donation date removed.', 'success');
    }
    return true;
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
}

// ---------- Admin: manage contributors ----------

const PHONE_RE = /^[6-9]\d{9}$/;

/** Same pattern as the server's: "@rahul_das_tsk07". */
function newContributorHandle(name, contributors) {
  const base = name.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 14) || 'citizen';
  const taken = new Set(contributors.map((c) => String(c.handle).toLowerCase()));
  for (let n = contributors.length + 1; ; n += 1) {
    const handle = `@${base}_tsk${String(n).padStart(2, '0')}`;
    if (!taken.has(handle)) return handle;
  }
}

function cleanContributorForm(form) {
  const name = String(form.name || '').trim();
  const phone = String(form.phone || '').replace(/\D/g, '').slice(-10);
  const area = String(form.area || '').trim();
  const points = Math.max(0, Math.round(Number(form.points) || 0));
  if (name.length < 2) return { error: 'Enter the contributor’s name.' };
  if (!PHONE_RE.test(phone)) return { error: 'Enter a valid 10-digit mobile number.' };
  if (area.length < 2) return { error: 'Enter the area / locality.' };
  return { name, phone, area, points };
}

/** Admin adds a contributor by hand (e.g. someone who registered by phone call). */
export function adminAddContributor(form) {
  const clean = cleanContributorForm(form);
  if (clean.error) return showToast(clean.error, 'error'), false;
  const s = getState();
  if (s.contributors.some((c) => c.phone === clean.phone)) return showToast('A contributor with this mobile number already exists.', 'error'), false;
  const contributor = { id: makeId('con'), handle: newContributorHandle(clean.name, s.contributors), ...clean, approvedCount: 0, joinedDate: todayDisplayDate() };
  setState({ contributors: [contributor, ...s.contributors] });
  adminSave('contributors', contributor);
  logAdmin('Added contributor', contributor.name + ' ' + contributor.handle);
  showToast(`Contributor added: ${contributor.handle}`, 'success');
  return true;
}

/** Admin edits name, mobile, area or points. The handle never changes (listings refer to it). */
export function adminUpdateContributor(id, form) {
  const clean = cleanContributorForm(form);
  if (clean.error) return showToast(clean.error, 'error'), false;
  const s = getState();
  const old = s.contributors.find((c) => c.id === id);
  if (!old) return false;
  if (s.contributors.some((c) => c.id !== id && c.phone === clean.phone)) return showToast('Another contributor already has this mobile number.', 'error'), false;
  const updated = { ...old, ...clean };
  setState({ contributors: s.contributors.map((c) => (c.id === id ? updated : c)) });
  adminSave('contributors', updated);
  const changed = ['name', 'phone', 'area', 'points'].filter((k) => String(old[k] ?? '') !== String(updated[k]));
  logAdmin('Edited contributor', updated.handle + ' — changed: ' + (changed.join(', ') || 'nothing'));
  showToast('Contributor updated.', 'success');
  return true;
}

/** Removes a contributor. Their listings stay; they just no longer earn points. */
export function adminDeleteContributor(id) {
  const s = getState();
  const c = s.contributors.find((x) => x.id === id);
  if (!c) return;
  const count = s.listings.filter((l) => l.contributorHandle === c.handle).length;
  const msg = `Delete contributor ${c.name} (${c.handle})?` + (count ? `\n\nTheir ${count} listing(s) stay on the website.` : '');
  if (!window.confirm(msg)) return;
  setState({ contributors: s.contributors.filter((x) => x.id !== id) });
  adminRemove('contributors', id);
  logAdmin('Deleted contributor', c.name + ' ' + c.handle);
  showToast('Contributor deleted.', 'info');
}
