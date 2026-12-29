import { useState } from 'react';
import { videoSrc } from '../../lib/media';
import { categoryKey } from '../../lib/categories';
import { subCategoriesOf, subCategoryIsSingle, subTagsOf } from '../../lib/cms';
import ListingVideo from '../common/ListingVideo';
import { addDaysStr, addMonthsInclusive, todayStr } from '../../lib/dates';
import { saveAdDuration } from '../../store/actions/ads';
import { confirmDeleteCategory } from '../../store/actions/categories';
import { saveAdminEdit } from '../../store/actions/listings';
import { closeModal, switchTab } from '../../store/actions/ui';
import { useStore } from '../../store/store';

/* Dialogs the original created on the fly with inline styles (z-index 90 / 95). */

const overlayStyle = (zIndex, alignItems = 'center', scroll = false) => ({
  position: 'fixed',
  inset: 0,
  zIndex,
  background: 'rgba(0,0,0,.75)',
  display: 'flex',
  alignItems,
  justifyContent: 'center',
  padding: 16,
  ...(scroll ? { overflowY: 'auto' } : {}),
});

const FIELD_INPUT = 'apna-input w-full px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white';
const STATUS_OPTIONS = [
  ['approved', 'Approved (live)'],
  ['pending', 'Pending review'],
];

// ---------- Admin: edit any profile ----------

function listingFields(item, categories) {
  const cats = categories.map((c) => [c.name, c.emoji + ' ' + c.name]);
  if (!cats.some((c) => c[0] === item.category)) cats.unshift([item.category, item.category]);
  return [
    { label: 'Name', key: 'name' },
    { label: 'Category', key: 'category', options: cats },
    { label: 'Sub-category (for categories that use a dropdown)', key: 'subCategory' },
    { label: 'Provider / Company (if any)', key: 'providerName' },
    { label: 'Locality / Address', key: 'locality' },
    { label: 'Phone', key: 'phone', type: 'tel' },
    { label: 'Google Maps Link', key: 'mapLink', type: 'url' },
    { label: 'Description', key: 'bio', area: true },
    { label: 'Status', key: 'status', options: STATUS_OPTIONS },
  ];
}

const JOB_SEEKER_FIELDS = [
  { label: 'Name', key: 'name' },
  { label: 'Phone', key: 'phone', type: 'tel' },
  { label: 'Address', key: 'address' },
  { label: 'Qualification', key: 'qualification' },
  { label: 'Driving Licence', key: 'drivingLicence', options: [['Yes', 'Yes'], ['No', 'No']] },
  { label: 'Languages', key: 'languages' },
  { label: 'Past job info', key: 'pastJobInfo', area: true },
  { label: 'Experience (years)', key: 'experienceYears', type: 'number' },
  { label: 'Currently doing a job?', key: 'doingJobNow', options: [['false', 'No — available'], ['true', 'Yes — employed']] },
  { label: 'Status', key: 'status', options: STATUS_OPTIONS },
];

function initialValue(item, field) {
  if (field.key === 'doingJobNow') return String(!!item.doingJobNow);
  if (field.options) {
    // A <select> shows its first option when the stored value is not in the list.
    const cur = String(item[field.key] ?? '');
    return field.options.some((o) => String(o[0]) === cur) ? cur : String(field.options[0][0]);
  }
  return String(item[field.key] ?? '');
}

function AdminEditForm({ type, id, item }) {
  const categories = useStore((s) => s.categories);
  // The field list is fixed when the dialog opens, like the original's generated markup.
  const [fields] = useState(() => (type === 'listing' ? listingFields(item, categories) : JOB_SEEKER_FIELDS));
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, initialValue(item, f)])));
  const close = () => closeModal('adminEdit');
  const set = (key) => (e) => setValues((prev) => ({ ...prev, [key]: e.target.value }));
  const meta = useStore((s) => s.serverMeta);
  const videoUrl = type === 'listing' ? videoSrc(item.video, meta) : '';
  const [removeVideo, setRemoveVideo] = useState(false);
  // Item types the business sells (e.g. Readymade Garments): ticked here, like in the listing form.
  const subCategories = useStore((s) => s.subCategories);
  const editKey = type === 'listing' ? categoryKey(categories, values.category) : '';
  const subCategoryModes = useStore((s) => s.subCategoryModes);
  const itemOptions = type === 'listing' && !subCategoryIsSingle(subCategoryModes, editKey) ? subCategoriesOf(subCategories, editKey) : [];
  const [items, setItems] = useState(() => (type === 'listing' ? subTagsOf(item) : []));
  const toggleItem = (option) => (e) => setItems((prev) => (e.target.checked ? [...prev.filter((v) => v !== option), option] : prev.filter((v) => v !== option)));

  return (
    <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl w-full max-w-lg p-5 my-4 shadow-xl">
      <div className="flex items-center justify-between mb-3">
        <h3 className="apna-text-main text-base font-extrabold text-white">{type === 'listing' ? '✏️ Edit Service Profile' : '✏️ Edit Job Seeker Profile'}</h3>
        <button type="button" onClick={close} className="w-8 h-8 rounded-full bg-darkcard border border-darkborder text-slate-200 font-bold">
          ✕
        </button>
      </div>
      <div id="admin-edit-fields" className="space-y-3">
        {fields.map((f) => (
          <div key={f.key}>
            <label className="block text-xs font-bold text-slate-300 mb-1">{f.label}</label>
            {f.options ? (
              <select data-k={f.key} value={values[f.key]} onChange={set(f.key)} className={FIELD_INPUT}>
                {f.options.map((o) => (
                  <option key={o[0]} value={o[0]}>
                    {o[1]}
                  </option>
                ))}
              </select>
            ) : f.area ? (
              <textarea data-k={f.key} rows="3" value={values[f.key]} onChange={set(f.key)} className={FIELD_INPUT} />
            ) : (
              <input data-k={f.key} type={f.type || 'text'} value={values[f.key]} onChange={set(f.key)} className={FIELD_INPUT} />
            )}
          </div>
        ))}
      </div>
      {itemOptions.length > 0 && (
        <fieldset id="admin-edit-items" className="mt-3 bg-darkcard border border-darkborder rounded-xl p-3">
          <legend className="sr-only">Items sold</legend>
          <p className="text-xs font-bold text-slate-300 mb-2">Items sold (tick all that apply)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
            {itemOptions.map((option) => (
              <label key={option} className="flex items-start gap-2 text-sm font-semibold text-slate-200 cursor-pointer">
                <input type="checkbox" className="mt-0.5 w-4 h-4 accent-violet-500 shrink-0" checked={items.includes(option)} onChange={toggleItem(option)} />
                <span>{option}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {videoUrl && (
        <div id="admin-edit-video" className="mt-3 bg-darkcard border border-darkborder rounded-xl p-3 space-y-2">
          <p className="text-xs font-bold text-slate-300">🎬 Business video</p>
          {!removeVideo && <ListingVideo video={item.video} meta={meta} className="w-full max-h-48 rounded-lg bg-black" />}
          <label className="flex items-center gap-2 text-xs font-bold text-rose-300">
            <input type="checkbox" id="admin-edit-remove-video" checked={removeVideo} onChange={(e) => setRemoveVideo(e.target.checked)} />
            Remove this video (it is deleted when you save)
          </label>
        </div>
      )}
      <div className="flex gap-2 mt-4">
        <button
          type="button"
          onClick={() => saveAdminEdit(type, id, values, { removeVideo, garmentItems: itemOptions.length ? itemOptions.filter((o) => items.includes(o)) : null })}
          className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-2.5 rounded-xl text-sm"
        >
          Save Changes
        </button>
        <button type="button" onClick={close} className="px-4 bg-darkcard border border-darkborder text-slate-200 font-bold rounded-xl text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}

export function AdminEditModal() {
  const edit = useStore((s) => s.modals.adminEdit);
  const item = useStore((s) => (edit ? (edit.type === 'listing' ? s.listings : s.jobSeekers).find((x) => x.id === edit.id) : null));
  if (!edit || !item) return null;
  return (
    <div id="admin-edit-modal" style={overlayStyle(90, 'flex-start', true)}>
      <AdminEditForm key={edit.nonce} type={edit.type} id={edit.id} item={item} />
    </div>
  );
}

// ---------- Admin: delete category ----------

function CategoryDeleteDialog({ cat }) {
  const categories = useStore((s) => s.categories);
  const count = useStore((s) => s.listings.filter((l) => l.category === cat.name).length);
  const others = categories.filter((x) => x !== cat);
  const [target, setTarget] = useState(others[0] ? others[0].name : '__delete__');
  const listingsWord = count === 1 ? 'listing' : 'listings';

  return (
    <div className="apna-surface bg-darksurface border border-rose-500/50 rounded-2xl w-full max-w-md p-5 shadow-xl">
      <h3 className="apna-text-main text-base font-extrabold text-white">🗑 Delete category “{cat.emoji + ' ' + cat.name}”?</h3>
      {count ? (
        <>
          <p className="text-xs text-slate-300 mt-2">
            This category has <strong>{count}</strong> {listingsWord}. What should happen to them?
          </p>
          <select
            id="cat-del-target"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="apna-input w-full mt-2 px-3 py-2.5 bg-darkcard border border-darkborder rounded-xl text-sm text-white"
          >
            {others.map((o) => (
              <option key={o.key} value={o.name}>
                Move to: {o.emoji + ' ' + o.name}
              </option>
            ))}
            <option value="__delete__">
              ⚠️ Delete these {count} {listingsWord} too
            </option>
          </select>
        </>
      ) : (
        <p className="text-xs text-slate-300 mt-2">No listings use this category.</p>
      )}
      <div className="flex gap-2 mt-4">
        <button
          type="button"
          onClick={() => confirmDeleteCategory(cat.key, count ? target : '')}
          className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-extrabold py-2.5 rounded-xl text-sm"
        >
          Delete Category
        </button>
        <button type="button" onClick={() => closeModal('categoryDelete')} className="px-4 bg-darkcard border border-darkborder text-slate-200 font-bold rounded-xl text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}

export function CategoryDeleteModal() {
  const key = useStore((s) => s.modals.categoryDelete);
  const cat = useStore((s) => (key ? s.categories.find((x) => x.key === key) : null));
  if (!cat) return null;
  return (
    <div id="admin-cat-del-modal" style={overlayStyle(95)}>
      <CategoryDeleteDialog key={key} cat={cat} />
    </div>
  );
}

// ---------- Admin: banner duration ----------

const extendLabel = (n) => '+' + (n === 12 ? '1 Year' : n + ' Month' + (n > 1 ? 's' : ''));

function AdDurationDialog({ ad }) {
  const [start, setStart] = useState(ad.start || todayStr());
  const [end, setEnd] = useState(ad.end || '');

  const extend = (months) => {
    const today = todayStr();
    const base = end && end >= today ? addDaysStr(end, 1) : today;
    const nextEnd = addMonthsInclusive(base, months);
    setEnd(nextEnd);
    if (!start || (nextEnd && start > nextEnd)) setStart(today);
  };

  return (
    <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl w-full max-w-md p-5 shadow-xl">
      <h3 className="apna-text-main text-base font-extrabold text-white">⏱ Banner duration</h3>
      <p className="text-xs text-slate-400 mt-0.5">{ad.title}</p>
      <div className="grid grid-cols-2 gap-3 mt-3">
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">Start date</label>
          <input type="date" id="adur-start" value={start} onChange={(e) => setStart(e.target.value)} className={FIELD_INPUT} />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">End date</label>
          <input type="date" id="adur-end" value={end} onChange={(e) => setEnd(e.target.value)} className={FIELD_INPUT} />
        </div>
      </div>
      <p className="text-[11px] text-slate-400 mt-3 mb-1">Extend the end date by:</p>
      <div className="flex flex-wrap gap-2">
        {[1, 3, 6, 12].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => extend(n)}
            className="bg-darkcard border border-darkborder hover:border-emerald-500 text-slate-200 text-xs font-bold px-3 py-1.5 rounded-lg"
          >
            {extendLabel(n)}
          </button>
        ))}
      </div>
      <div className="flex gap-2 mt-4">
        <button type="button" onClick={() => saveAdDuration(ad.id, start, end)} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-2.5 rounded-xl text-sm">
          Save
        </button>
        <button type="button" onClick={() => closeModal('adDuration')} className="px-4 bg-darkcard border border-darkborder text-slate-200 font-bold rounded-xl text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}

export function AdDurationModal() {
  const open = useStore((s) => s.modals.adDuration);
  const ad = useStore((s) => (open ? s.ads.find((a) => a.id === open.id) : null));
  if (!open || !ad) return null;
  return (
    <div id="ad-duration-modal" style={overlayStyle(95)}>
      <AdDurationDialog key={open.nonce} ad={ad} />
    </div>
  );
}

// ---------- Contributor prompts ----------

const backdropClose = (name) => (event) => {
  if (event.target === event.currentTarget) closeModal(name);
};

export function ContributorRequiredModal() {
  const open = useStore((s) => s.modals.contributorRequired);
  if (!open) return null;
  const goToContributor = () => {
    closeModal('contributorRequired');
    closeModal('serviceForm');
    switchTab('contributor');
  };
  return (
    <div id="contributor-required-modal" className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4" onClick={backdropClose('contributorRequired')}>
      <div className="apna-surface bg-darksurface border border-cyan-500/50 rounded-2xl p-5 sm:p-6 w-full max-w-md shadow-2xl text-center fade-in">
        <div className="text-4xl mb-3">🤝</div>
        <h2 className="apna-text-main text-lg sm:text-xl font-extrabold text-white">Become a NagarSaathi Contributor</h2>
        <p className="apna-text-sub text-sm text-slate-300 mt-2">
          To list a service, please register as a Contributor and get your unique Contributor Name. You can then submit the listing and earn{' '}
          <strong className="text-amber-400">10 points after Admin approval</strong>.
        </p>
        <button type="button" id="contributor-required-go" onClick={goToContributor} className="w-full mt-5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold py-3 rounded-xl text-sm">
          Click Here to Become a Contributor
        </button>
        <button type="button" id="contributor-required-cancel" onClick={() => closeModal('contributorRequired')} className="mt-2 text-xs font-semibold text-slate-400 hover:text-white py-2">
          Not now
        </button>
      </div>
    </div>
  );
}

export function ThankYouModal() {
  const info = useStore((s) => s.modals.thankYou);
  if (!info) return null;
  return (
    <div id="listing-thankyou-modal" className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4" onClick={backdropClose('thankYou')}>
      <div className="apna-surface bg-darksurface border border-emerald-500/50 rounded-2xl p-5 sm:p-6 w-full max-w-md shadow-2xl text-center fade-in">
        <div className="text-5xl mb-3">🎉</div>
        <h2 className="apna-text-main text-xl sm:text-2xl font-extrabold text-white">Thank You for Contributing!</h2>
        <p className="apna-text-sub text-sm text-slate-300 mt-3">
          Thank you for submitting this information to NagarSaathi. Your listing has been received and is now awaiting Admin verification.
        </p>
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 mt-4">
          <p className="text-amber-300 text-sm font-extrabold">🏆 10 Points Reward</p>
          <p className="text-xs text-slate-300 mt-1">
            You will be rewarded <strong className="text-amber-300">10 points after Admin approval</strong>.
          </p>
        </div>
        <p className="text-xs text-slate-300 mt-3">Your submitted information will become visible to everyone only after Admin approves it.</p>
        <p className="text-[11px] text-slate-500 mt-2" id="listing-thankyou-detail">
          {info.name ? `Submitted listing: ${info.name} • Contributor: ${info.handle}` : ''}
        </p>
        <button type="button" id="listing-thankyou-close" onClick={() => closeModal('thankYou')} className="w-full mt-5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3 rounded-xl text-sm">
          Done
        </button>
      </div>
    </div>
  );
}
