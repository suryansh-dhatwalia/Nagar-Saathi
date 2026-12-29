import { useRef, useState } from 'react';
import { uploadVideo } from '../../lib/api';
import { CAT, PROVIDER_CONFIG } from '../../constants/categories';
import { categoryKey } from '../../lib/categories';
import { subCategoriesOf, subCategoryIsSingle, subCategoryLabel } from '../../lib/cms';
import { compressImageToJpeg } from '../../lib/files';
import { submitServiceListing } from '../../store/actions/listings';
import { showToast } from '../../store/actions/toast';
import { closeModal, openPhotoViewer } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const MAX_PHOTOS = 5;
const close = () => closeModal('serviceForm');

const INPUT = 'apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500';
const SKY_SELECT = 'apna-input w-full px-3.5 py-2.5 bg-darkcard border border-sky-500/40 rounded-xl text-sm text-white focus:outline-none focus:border-sky-400';
const AMBER_INPUT = 'apna-input w-full px-3.5 py-2.5 bg-darkcard border border-amber-500/40 rounded-xl text-sm text-white';
const FUCHSIA_INPUT = 'apna-input w-full px-3.5 py-2.5 bg-darkcard border border-fuchsia-500/40 rounded-xl text-sm text-white focus:outline-none focus:border-fuchsia-400';

const SCHOOL_CLASSES = [
  'Playhouse / Nursery to KG',
  'Nursery to Class 5 (Primary)',
  'Nursery to Class 8 (Middle)',
  'Nursery to Class 10 (High School)',
  'Nursery to Class 12 (Senior Secondary)',
  'Class 11 & 12 (Junior College / HS)',
];
const CAMERA_SERVICES = [
  ['Marriage Functions', 'Can handle marriage functions'],
  ['Birthday Functions', 'Can handle birthday functions'],
  ['Still Photos', 'Still photos'],
  ['Still Photos and Video Both', 'Still photos and video both'],
];

const EMPTY_FIELDS = {
  name: '',
  category: '',
  subCat: '',
  subItems: [],
  schoolClasses: '',
  playhouse: '',
  schoolEstablished: '',
  templeOpen: '',
  templeClose: '',
  templeDayClosed: '',
  templeBreakStart: '',
  templeBreakEnd: '',
  cameraWorkType: '', // '' | 'single' | 'team'
  cameraServices: [],
  driverDayAmount: '',
  astrologerVisit: '',
  courierPickup: '',
  provider: '',
  cinemaBms: '',
  cinemaSeats: '',
  cinemaDesc: '',
  locality: '',
  phone: '',
  mapLink: '',
  bio: '',
  contributorHandle: '',
};

/**
 * Mirrors the original handleCategorySpecificFields(): clears the values of every field that
 * does not belong to `key`. The provider and sub-category dropdowns are always rebuilt (cleared).
 */
function applyCategoryRules(fields, key) {
  const next = { ...fields, provider: '', subCat: '', subItems: [] };
  if (key !== CAT.SCHOOLS) Object.assign(next, { schoolEstablished: '', schoolClasses: '', playhouse: '' });
  if (key !== CAT.TEMPLES) Object.assign(next, { templeOpen: '', templeClose: '', templeDayClosed: '', templeBreakStart: '', templeBreakEnd: '' });
  if (key === CAT.TEMPLES || key === CAT.SCHOOLS || key === CAT.CINEMA) next.bio = '';
  if (key !== CAT.CAMERAMAN) Object.assign(next, { cameraWorkType: '', cameraServices: [] });
  if (key !== CAT.CAR_DRIVERS) next.driverDayAmount = '';
  if (key !== CAT.ASTROLOGER) next.astrologerVisit = '';
  if (key !== CAT.COURIER) next.courierPickup = '';
  if (key !== CAT.CINEMA) Object.assign(next, { cinemaBms: '', cinemaSeats: '', cinemaDesc: '' });
  return next;
}

function labelsFor(key, city) {
  if (key === CAT.SCHOOLS) return { name: 'Name of School *', locality: 'School Address *' };
  if (key === CAT.TEMPLES) return { name: 'Name of Temple *', locality: 'Temple Address / Locality *' };
  if (key === CAT.PANDIT) return { name: 'Pandit / Hindu Priest Name *', locality: 'Address / Locality *' };
  return { name: 'Full Name / Business Name *', locality: `Address / Locality in ${city} *` };
}

const toggleIn = (list, value, on) => (on ? [...list, value] : list.filter((v) => v !== value));

const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_VIDEO_SECONDS = 180;

/** Reads a video file's length in seconds (0 when the browser cannot tell). */
function videoSeconds(file) {
  return new Promise((resolve) => {
    const el = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (value) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    el.preload = 'metadata';
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration : 0);
    el.onerror = () => done(0);
    el.src = url;
  });
}

/**
 * Optional business video. It uploads as soon as it is chosen (with a progress bar), so the
 * form itself still submits quickly. `video`: null | { status: 'uploading'|'done'|'error', ... }.
 */
function VideoPicker({ video, setVideo, maxMb }) {
  const abortRef = useRef(null);
  const inputRef = useRef(null);

  const clear = () => {
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = null;
    if (video && video.previewUrl) URL.revokeObjectURL(video.previewUrl);
    setVideo(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleSelect = async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!VIDEO_TYPES.includes(file.type)) {
      event.target.value = '';
      return showToast('Please choose an MP4, WebM or MOV video.', 'error');
    }
    if (file.size > maxMb * 1024 * 1024) {
      event.target.value = '';
      return showToast(`The video is ${(file.size / 1024 / 1024).toFixed(0)} MB. The limit is ${maxMb} MB: please choose a shorter video.`, 'error');
    }
    const seconds = await videoSeconds(file);
    if (seconds > MAX_VIDEO_SECONDS) {
      event.target.value = '';
      return showToast(`The video is ${Math.round(seconds / 60)} minutes long. Please keep it under ${MAX_VIDEO_SECONDS / 60} minutes.`, 'error');
    }
    if (video) clear();
    const controller = new AbortController();
    abortRef.current = controller;
    const previewUrl = URL.createObjectURL(file);
    const base = { name: file.name, sizeMb: file.size / 1024 / 1024, previewUrl };
    setVideo({ ...base, status: 'uploading', progress: 0 });
    try {
      const key = await uploadVideo(file, {
        signal: controller.signal,
        onProgress: (progress) => setVideo((v) => (v && v.previewUrl === previewUrl ? { ...v, progress } : v)),
      });
      setVideo((v) => (v && v.previewUrl === previewUrl ? { ...v, status: 'done', progress: 1, key } : v));
    } catch (error) {
      if (error.code === 'aborted') return;
      setVideo((v) => (v && v.previewUrl === previewUrl ? { ...v, status: 'error' } : v));
      showToast(error.message, 'error');
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  return (
    <div id="reg-video-box" className="bg-violet-950/30 border border-violet-500/30 rounded-xl p-3.5 space-y-2">
      <label className="block text-xs font-extrabold text-violet-300">
        🎬 Business Video <span className="font-semibold text-slate-400">(optional • up to {maxMb} MB, under {MAX_VIDEO_SECONDS / 60} minutes)</span>
      </label>
      {!video && (
        <input
          ref={inputRef}
          type="file"
          id="reg-video-input"
          accept="video/mp4,video/webm,video/quicktime"
          onChange={handleSelect}
          className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-violet-600 file:text-white cursor-pointer bg-darksurface border border-darkborder rounded-xl p-1.5"
        />
      )}
      {video && (
        <div className="space-y-2">
          <video src={video.previewUrl} controls playsInline preload="metadata" className="w-full max-h-56 rounded-lg bg-black" />
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-slate-300 break-all">{video.name} • {video.sizeMb.toFixed(1)} MB</p>
              <div className="h-2 mt-1 bg-darkcard rounded-full overflow-hidden">
                <div
                  id="reg-video-progress"
                  className={`h-full transition-all ${video.status === 'error' ? 'bg-rose-500' : video.status === 'done' ? 'bg-emerald-500' : 'bg-violet-500'}`}
                  style={{ width: `${Math.round((video.progress || 0) * 100)}%` }}
                />
              </div>
              <p id="reg-video-status" className={`text-[11px] font-bold mt-1 ${video.status === 'error' ? 'text-rose-400' : video.status === 'done' ? 'text-emerald-400' : 'text-violet-300'}`}>
                {video.status === 'done' ? '✔ Video uploaded' : video.status === 'error' ? '✖ Upload failed: remove it and try again' : `Uploading… ${Math.round((video.progress || 0) * 100)}%`}
              </p>
            </div>
            <button type="button" id="reg-video-remove" onClick={clear} className="shrink-0 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-3 py-2 rounded-lg">
              {video.status === 'uploading' ? 'Cancel' : 'Remove'}
            </button>
          </div>
        </div>
      )}
      <p className="text-[11px] text-slate-400">The admin checks the video together with your listing before it goes live.</p>
    </div>
  );
}

function PhotoPicker({ photos, setPhotos }) {
  const count = photos.length;
  const handleSelect = (event) => {
    const input = event.target;
    const files = Array.from(input.files || []);
    if (files.length === 0) return;
    const remainingSlots = MAX_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      showToast('Maximum 5 photos allowed per service listing.', 'error');
      input.value = '';
      return;
    }
    if (files.length > remainingSlots) showToast(`Only ${remainingSlots} more photo(s) added (Max 5 photos allowed).`, 'info');
    files
      .slice(0, remainingSlots)
      .filter((file) => file.type.startsWith('image/'))
      .forEach((file) => {
        // Resized before upload so 5 phone photos stay well under the server's limit.
        compressImageToJpeg(file, { maxSide: 1280, quality: 0.75 })
          .then((src) => setPhotos((prev) => (prev.length < MAX_PHOTOS ? [...prev, src] : prev)))
          .catch(() => showToast(`"${file.name}" could not be added. Please use a JPG, PNG or WebP photo.`, 'error'));
      });
    input.value = '';
  };

  return (
    <div className="bg-darkcard border border-darkborder rounded-xl p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-extrabold text-white">📸 Add Photos (2 Compulsory, Up to 5 Max) *</label>{' '}
        <span
          id="reg-photos-counter"
          className={
            count >= 2
              ? 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : 'text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30'
          }
        >
          {count} / 5 Selected (Min 2 Required)
        </span>
      </div>
      <input
        type="file"
        id="reg-photos-input"
        accept="image/*"
        multiple
        onChange={handleSelect}
        className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white cursor-pointer bg-darksurface border border-darkborder rounded-xl p-1.5"
      />
      <div id="reg-photos-preview-grid" className="grid grid-cols-5 gap-2">
        {photos.map((src, idx) => (
          <div key={idx} className="relative h-16 rounded-lg overflow-hidden border border-darkborder bg-darksurface group">
            <img src={src} alt={`Preview ${idx + 1}`} onClick={() => openPhotoViewer(photos, idx)} className="w-full h-full object-cover cursor-zoom-in" />
            <button
              type="button"
              onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
              title="Remove photo"
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white text-[10px] font-bold flex items-center justify-center hover:bg-rose-600"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** "Register Your Service, School, Temple or Business" form. */
export default function ServiceModal() {
  const openState = useStore((s) => s.modals.serviceForm);
  const categories = useStore((s) => s.categories);
  const subCategories = useStore((s) => s.subCategories);
  const subCategoryModes = useStore((s) => s.subCategoryModes);
  const currentHandle = useStore((s) => s.currentContributorHandle);
  const activeCity = useStore((s) => s.activeCity);
  const open = !!openState;

  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [photos, setPhotos] = useState([]);
  const [video, setVideo] = useState(null);
  const videoConfig = useStore((s) => (s.serverMeta && s.serverMeta.video) || null);
  const [lastNonce, setLastNonce] = useState(null);

  // The select falls back to the first category when its value no longer exists (e.g. after a rename).
  const category = categories.some((c) => c.name === fields.category) ? fields.category : categories[0]?.name || '';
  const key = categoryKey(categories, category);

  // On open: re-apply the category rules and pre-fill the active contributor handle.
  if (openState && openState.nonce !== lastNonce) {
    setLastNonce(openState.nonce);
    setFields((prev) => ({ ...applyCategoryRules(prev, key), contributorHandle: currentHandle || prev.contributorHandle }));
  }

  const set = (name) => (e) => setFields((prev) => ({ ...prev, [name]: e.target.value }));
  const changeCategory = (e) => {
    const value = e.target.value;
    setFields((prev) => applyCategoryRules({ ...prev, category: value }, categoryKey(categories, value)));
  };
  const changeTempleDayClosed = (e) => {
    const value = e.target.value;
    setFields((prev) => ({ ...prev, templeDayClosed: value, ...(value === 'Yes' ? {} : { templeBreakStart: '', templeBreakEnd: '' }) }));
  };
  const toggleSubItem = (option) => (e) => {
    const checked = e.target.checked;
    setFields((prev) => ({ ...prev, subItems: checked ? [...prev.subItems.filter((v) => v !== option), option] : prev.subItems.filter((v) => v !== option) }));
  };
  const toggleCameraWorkType = (type) => (e) => {
    const checked = e.target.checked;
    setFields((prev) => ({ ...prev, cameraWorkType: checked ? type : prev.cameraWorkType === type ? '' : prev.cameraWorkType }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (await submitServiceListing({ ...fields, category }, photos, video)) {
      setFields(EMPTY_FIELDS);
      setPhotos([]);
      if (video && video.previewUrl) URL.revokeObjectURL(video.previewUrl);
      setVideo(null);
    }
  };

  const is = (k) => key === k;
  const subOptions = subCategoriesOf(subCategories, key);
  const singleSub = subCategoryIsSingle(subCategoryModes, key);
  const isDoctor = is(CAT.DOCTORS);
  const isTemple = is(CAT.TEMPLES);
  const isCinema = is(CAT.CINEMA);
  const noBio = isTemple || is(CAT.SCHOOLS) || isCinema;
  const provider = PROVIDER_CONFIG[key];
  const labels = labelsFor(key, activeCity);

  return (
    <div id="service-modal" className={`${open ? '' : 'hidden '}fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl my-8 fade-in">
        <div className="bg-emerald-600 p-5 text-white flex items-center justify-between gap-3">
          <div>
            <span className="bg-white/20 text-white text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full">All Service & City Categories</span>
            <h3 className="text-lg sm:text-xl font-extrabold mt-1">Register Your Service, School, Temple or Business</h3>
          </div>
          <button onClick={close} className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center font-bold shrink-0">
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label id="reg-name-label" className="block text-xs font-bold text-slate-300 mb-1">{labels.name}</label>{' '}
              <input type="text" id="reg-name" required placeholder="e.g. Dr. Pranab Gogoi / Star Electronics" className={INPUT} value={fields.name} onChange={set('name')} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Select Category *</label>{' '}
              <select
                id="reg-category"
                value={category}
                onChange={changeCategory}
                required
                className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                {categories.map((cat) => (
                  <option key={cat.key} value={cat.name}>{`${cat.emoji} ${cat.name}`}</option>
                ))}
              </select>
            </div>
          </div>
          {/* Sub-categories (Admin → Sub-categories): Doctors pick one specialization from a dropdown;
              other categories, e.g. Readymade Garments, tick every item type they sell. */}
          {subOptions.length > 0 && !singleSub && (
            <fieldset id="reg-items-wrapper" className="bg-violet-950/40 border border-violet-500/40 rounded-xl p-3.5">
              <legend className="sr-only">{subCategoryLabel(subCategoryModes, key)}</legend>
              <p className="block text-xs font-extrabold mb-2 text-violet-300">{subCategoryLabel(subCategoryModes, key)} *</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
                {subOptions.map((option) => (
                  <label key={option} className="flex items-start gap-2 min-h-[32px] text-sm font-semibold text-slate-200 cursor-pointer">
                    <input type="checkbox" className="reg-item-checkbox mt-0.5 w-4 h-4 accent-violet-500 shrink-0" value={option} checked={fields.subItems.includes(option)} onChange={toggleSubItem(option)} />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
              <p id="reg-items-count" className="text-[11px] text-violet-300/80 mt-2">{fields.subItems.length ? `${fields.subItems.length} selected` : 'Tick at least one.'}</p>
            </fieldset>
          )}
          <div id="reg-subcat-wrapper" className={`${subOptions.length && singleSub ? '' : 'hidden '}${isDoctor ? 'bg-rose-950/50 border-rose-500/40' : 'bg-violet-950/40 border-violet-500/40'} border rounded-xl p-3.5`}>
            <label htmlFor="reg-subcat" className={`block text-xs font-extrabold mb-1 ${isDoctor ? 'text-rose-300' : 'text-violet-300'}`}>{subCategoryLabel(subCategoryModes, key)} *</label>{' '}
            <select
              id="reg-subcat"
              required={subOptions.length > 0 && singleSub}
              value={fields.subCat}
              onChange={set('subCat')}
              className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm font-semibold text-white focus:outline-none focus:border-emerald-400"
            >
              <option value="">{isDoctor ? '-- Select Doctor Specialization --' : '-- Select Sub-Category / Item Type --'}</option>
              {subOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>
          {/* Conditional Schools Fields: Classes Covered + Is Playhouse Available? */}
          <div id="reg-school-fields-wrapper" className={`${is(CAT.SCHOOLS) ? '' : 'hidden '}bg-sky-950/50 border border-sky-500/40 rounded-xl p-3.5 space-y-3`}>
            <p className="text-xs font-extrabold text-sky-300">🏫 School Specific Details</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Classes Covered *</label>{' '}
                <select id="reg-school-classes" required={is(CAT.SCHOOLS)} value={fields.schoolClasses} onChange={set('schoolClasses')} className={SKY_SELECT}>
                  <option value="">-- Select Classes Covered --</option>
                  {SCHOOL_CLASSES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Is Playhouse Available? *</label>{' '}
                <select id="reg-school-playhouse" required={is(CAT.SCHOOLS)} value={fields.playhouse} onChange={set('playhouse')} className={SKY_SELECT}>
                  <option value="">-- Select Option --</option>
                  <option value="Yes">Yes — Playhouse Available</option>
                  <option value="No">No — Playhouse Not Available</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1">Established On Date *</label>{' '}
                <input type="date" id="reg-school-established-date" required={is(CAT.SCHOOLS)} value={fields.schoolEstablished} onChange={set('schoolEstablished')} className={SKY_SELECT} />
              </div>
            </div>
          </div>
          <div id="reg-temple-fields-wrapper" className={`${isTemple ? '' : 'hidden '}bg-amber-950/40 border border-amber-500/40 rounded-xl p-3.5 space-y-3`}>
            <p className="text-xs font-extrabold text-amber-300">🛕 Temple Timings</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Opening Time *</label>{' '}
                <input type="time" id="reg-temple-open-time" required={isTemple} value={fields.templeOpen} onChange={set('templeOpen')} className={AMBER_INPUT} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Closing Time *</label>{' '}
                <input type="time" id="reg-temple-close-time" required={isTemple} value={fields.templeClose} onChange={set('templeClose')} className={AMBER_INPUT} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1">Is the temple closed during daytime? *</label>{' '}
                <select id="reg-temple-day-closed" required={isTemple} value={fields.templeDayClosed} onChange={changeTempleDayClosed} className={AMBER_INPUT}>
                  <option value="">-- Select Yes or No --</option>
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </div>
              <div id="reg-temple-break-times" className={`${fields.templeDayClosed === 'Yes' ? '' : 'hidden '}sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3`}>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Daytime Closing Time *</label>{' '}
                  <input type="time" id="reg-temple-break-start" required={fields.templeDayClosed === 'Yes'} value={fields.templeBreakStart} onChange={set('templeBreakStart')} className={AMBER_INPUT} />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Daytime Reopening Time *</label>{' '}
                  <input type="time" id="reg-temple-break-end" required={fields.templeDayClosed === 'Yes'} value={fields.templeBreakEnd} onChange={set('templeBreakEnd')} className={AMBER_INPUT} />
                </div>
              </div>
            </div>
          </div>
          <div id="reg-camera-fields-wrapper" className={`${is(CAT.CAMERAMAN) ? '' : 'hidden '}bg-violet-950/40 border border-violet-500/40 rounded-xl p-3.5 space-y-3`}>
            <p className="text-xs font-extrabold text-violet-300">📷 Cameraman Details</p>
            <p className="text-xs font-bold text-slate-300">Work setup — select one *</p>
            <label>
              <input type="checkbox" id="reg-camera-single" className="camera-work-type" checked={fields.cameraWorkType === 'single'} onChange={toggleCameraWorkType('single')} /> I work single
            </label>{' '}
            <label>
              <input type="checkbox" id="reg-camera-team" className="camera-work-type" checked={fields.cameraWorkType === 'team'} onChange={toggleCameraWorkType('team')} /> I have a team
            </label>
            <p className="text-xs font-bold text-slate-300 mt-2">Functions / services — select at least one *</p>
            {CAMERA_SERVICES.map(([value, label], i) => (
              <span key={value}>
                {i > 0 && ' '}
                <label>
                  <input
                    type="checkbox"
                    className="camera-service-option"
                    value={value}
                    checked={fields.cameraServices.includes(value)}
                    onChange={(e) => setFields((prev) => ({ ...prev, cameraServices: toggleIn(prev.cameraServices, value, e.target.checked) }))}
                  />{' '}
                  {label}
                </label>
              </span>
            ))}
          </div>
          <div id="reg-driver-fields-wrapper" className={`${is(CAT.CAR_DRIVERS) ? '' : 'hidden '}bg-amber-950/40 border border-amber-500/40 rounded-xl p-3.5`}>
            <label className="block text-xs font-bold text-amber-300 mb-1">Expected Amount Per Day (₹) *</label>{' '}
            <input
              type="number"
              id="reg-driver-day-amount"
              min="0"
              step="1"
              placeholder="Enter expected daily amount"
              required={is(CAT.CAR_DRIVERS)}
              value={fields.driverDayAmount}
              onChange={set('driverDayAmount')}
              className={AMBER_INPUT}
            />
          </div>
          <div id="reg-astrologer-fields-wrapper" className={`${is(CAT.ASTROLOGER) ? '' : 'hidden '}bg-indigo-950/40 border border-indigo-500/40 rounded-xl p-3.5`}>
            <label className="block text-xs font-bold text-indigo-300 mb-1">Do you visit the client location? *</label>{' '}
            <select
              id="reg-astrologer-visit"
              required={is(CAT.ASTROLOGER)}
              value={fields.astrologerVisit}
              onChange={set('astrologerVisit')}
              className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-indigo-500/40 rounded-xl text-sm text-white"
            >
              <option value="">-- Select Yes or No --</option>
              <option value="Yes">Yes</option>
              <option value="No">No</option>
            </select>
          </div>
          <div id="reg-courier-fields-wrapper" className={`${is(CAT.COURIER) ? '' : 'hidden '}bg-cyan-950/40 border border-cyan-500/40 rounded-xl p-3.5`}>
            <label className="block text-xs font-bold text-cyan-300 mb-1">Do you pick up parcels from the client's location? *</label>{' '}
            <select
              id="reg-courier-client-pickup"
              required={is(CAT.COURIER)}
              value={fields.courierPickup}
              onChange={set('courierPickup')}
              className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-cyan-500/40 rounded-xl text-sm text-white"
            >
              <option value="">-- Select Yes or No --</option>
              <option value="Yes">Yes</option>
              <option value="No">No</option>
            </select>
          </div>
          <div id="reg-provider-fields-wrapper" className={`${provider ? '' : 'hidden '}bg-sky-950/40 border border-sky-500/40 rounded-xl p-3.5`}>
            <label id="reg-provider-label" className="block text-xs font-bold text-sky-300 mb-1">{provider ? provider.label : 'Select Company *'}</label>{' '}
            <select
              id="reg-provider"
              required={!!provider}
              value={fields.provider}
              onChange={set('provider')}
              className="apna-input w-full px-3.5 py-2.5 bg-darkcard border border-sky-500/40 rounded-xl text-sm text-white"
            >
              {provider && (
                <>
                  <option value="">-- Select --</option>
                  {provider.options.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </>
              )}
            </select>
          </div>
          {/* Conditional Cinema Hall fields */}
          <div id="reg-cinema-fields-wrapper" className={`${isCinema ? '' : 'hidden '}bg-fuchsia-950/40 border border-fuchsia-500/40 rounded-xl p-3.5 space-y-3`}>
            <p className="text-xs font-extrabold text-fuchsia-300">🍿 Cinema Hall Details</p>
            <div>
              <label className="block text-xs font-bold text-fuchsia-300 mb-1">Is the ticket booked via BookMyShow? *</label>{' '}
              <select id="reg-cinema-bms" required={isCinema} value={fields.cinemaBms} onChange={set('cinemaBms')} className={FUCHSIA_INPUT}>
                <option value="">-- Select Yes or No --</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-fuchsia-300 mb-1">Types of seat available *</label>{' '}
              <input type="text" id="reg-cinema-seats" required={isCinema} placeholder="e.g. Silver, Gold, Recliner, Balcony" value={fields.cinemaSeats} onChange={set('cinemaSeats')} className={FUCHSIA_INPUT} />
            </div>
            <div>
              <label className="block text-xs font-bold text-fuchsia-300 mb-1">Description *</label>{' '}
              <textarea id="reg-cinema-desc" rows="2" required={isCinema} placeholder="Write here..." value={fields.cinemaDesc} onChange={set('cinemaDesc')} className={FUCHSIA_INPUT}></textarea>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label id="reg-locality-label" className="block text-xs font-bold text-slate-300 mb-1">{labels.locality}</label>{' '}
              <input type="text" id="reg-locality" required placeholder="e.g. Makum Road, Thana Chariali" className={INPUT} value={fields.locality} onChange={set('locality')} />
            </div>
            <div>
              <label id="reg-phone-label" className="block text-xs font-bold text-slate-300 mb-1">
                {isTemple ? 'Contact Number / WhatsApp (Optional)' : 'Contact Number / WhatsApp *'}
              </label>{' '}
              <input type="tel" id="reg-phone" required={!isTemple} placeholder="e.g. 9854012345" className={INPUT} value={fields.phone} onChange={set('phone')} />
            </div>
          </div>
          <div id="reg-map-wrapper">
            <label className="block text-xs font-bold text-slate-300 mb-1">📍 Google Maps Link (Optional)</label>{' '}
            <input type="url" id="reg-map-link" placeholder="Paste your Google Maps share link" className={INPUT} value={fields.mapLink} onChange={set('mapLink')} />
            <p className="text-[11px] text-slate-400 mt-1">Open Google Maps → find your shop/office → Share → Copy link → paste here. Customers get a one-tap “Open in Maps” button.</p>
          </div>
          <div id="reg-bio-wrapper" className={noBio ? 'hidden' : undefined}>
            <label id="reg-bio-label" className="block text-xs font-bold text-slate-300 mb-1">Services Offered & Full Description *</label>{' '}
            <textarea
              id="reg-bio"
              rows="2"
              required={!noBio}
              placeholder="Describe your clinic, shop, school, vehicles, or skills..."
              className={INPUT}
              value={fields.bio}
              onChange={set('bio')}
            ></textarea>
          </div>
          {/* Add Photos (2 Compulsory, Up to 5 Max) */}
          <PhotoPicker photos={photos} setPhotos={setPhotos} />
          {videoConfig && videoConfig.enabled && <VideoPicker video={video} setVideo={setVideo} maxMb={videoConfig.maxMb} />}
          <div className="bg-cyan-950/40 border border-cyan-500/30 rounded-xl p-3.5">
            <label className="block text-xs font-extrabold text-cyan-300 mb-1">
              🤝 Unique Contributor Name <span className="text-rose-400">*</span>
            </label>{' '}
            <input
              type="text"
              id="reg-contributor-handle"
              placeholder="Enter your registered name, e.g. @rahul_tsk01"
              value={fields.contributorHandle}
              onChange={set('contributorHandle')}
              className="apna-input w-full px-3.5 py-2 bg-darkcard border border-cyan-500/30 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-400"
            />
            <p className="text-[11px] text-slate-400 mt-1">Register as a NagarSaathi Contributor first. Earn 10 points whenever your submitted service is approved by Admin.</p>
          </div>
          <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-xl transition text-sm">
            Submit Service for Admin Verification
          </button>
        </form>
      </div>
    </div>
  );
}
