import { useState } from 'react';
import { HOME_BANNER_CAPACITY } from '../../constants/content';
import { adStatus, bookingWindow, homeAvailability, homeCapacityConflict } from '../../lib/ads';
import { daysBetween, fmtDay, todayStr } from '../../lib/dates';
import { readFileAsDataURL } from '../../lib/files';
import { deleteAd, postAdBanner, saveAdPrices, updateAdForm } from '../../store/actions/ads';
import { openModal, openPhotoViewer } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const INPUT = 'apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500';
const PRICE_INPUT = 'apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-amber-500';
const DATE_INPUT = 'apna-input w-full px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500';

/** Rate card editor. Remounted (via key) whenever the saved prices change, like the original re-sync. */
function RateCardForm({ pricing }) {
  const [values, setValues] = useState({ homeMonth: pricing.homeMonth, homeYear: pricing.homeYear, profileYear: pricing.profileYear });
  const field = (name) => ({ value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) });
  const handleSubmit = (event) => {
    event.preventDefault();
    saveAdPrices(values);
  };
  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Home Page Banner — 1 Month (₹) *</label>{' '}
        <input type="number" id="admin-price-home-month" required min="0" className={PRICE_INPUT} {...field('homeMonth')} />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Home Page Banner — 1 Year (₹) *</label>{' '}
        <input type="number" id="admin-price-home-year" required min="0" className={PRICE_INPUT} {...field('homeYear')} />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">In Profile Banner — Per Year (₹) *</label>{' '}
        <input type="number" id="admin-price-profile-year" required min="0" className={PRICE_INPUT} {...field('profileYear')} />
      </div>
      <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-2.5 rounded-xl text-xs transition">
        Update Ad Prices
      </button>
    </form>
  );
}

function DurationPreview({ form, ads }) {
  const { start, end } = bookingWindow(form);
  if (!end || end < start) {
    return <p id="ad-duration-preview" className="text-xs rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-rose-300">Choose a valid end date.</p>;
  }
  const conflict = form.placement !== 'profile' ? homeCapacityConflict(ads, start, end, null) : null;
  const tail = conflict ? '⛔ ' + conflict.message : form.placement === 'profile' ? '' : '✅ A home banner space is free for these dates.';
  return (
    <p id="ad-duration-preview" className={'text-xs rounded-xl border p-2.5 ' + (conflict ? 'border-rose-500/40 bg-rose-500/10 text-rose-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300')}>
      {'Runs ' + fmtDay(start) + ' → ' + fmtDay(end) + ' (' + (daysBetween(start, end) + 1) + ' days). ' + tail}
    </p>
  );
}

function AdUploadForm() {
  const form = useStore((s) => s.adForm);
  const ads = useStore((s) => s.ads);
  const field = (name) => ({ value: form[name], onChange: (e) => updateAdForm({ [name]: e.target.value }) });

  const handleFile = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    updateAdForm({ imageData: await readFileAsDataURL(file) });
  };
  const handleSubmit = (event) => {
    event.preventDefault();
    postAdBanner();
  };

  return (
    <form id="admin-ad-form" onSubmit={handleSubmit} className="space-y-3.5">
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Advertiser / Poster Headline *</label>{' '}
        <input type="text" id="ad-title" required placeholder="e.g. Brahmaputra Electronics Mega Sale" className={INPUT} {...field('title')} />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Offer / Contact Details *</label>{' '}
        <input type="text" id="ad-cta" required placeholder="e.g. Flat 20% Off • Call 98540-XXXXX" className={INPUT} {...field('cta')} />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Display Placement *</label>{' '}
        <select id="ad-placement" className="apna-input w-full px-3.5 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-slate-200 focus:outline-none focus:border-emerald-500" {...field('placement')}>
          <option value="both">Home Page + Every Profile Page</option>
          <option value="home">Home Page Spotlight Only</option>
          <option value="profile">Profile Pages Only</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">Start Date *</label>{' '}
          <input type="date" id="ad-start" required className={DATE_INPUT} {...field('start')} />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">Duration (as per order) *</label>{' '}
          <select id="ad-duration" className="apna-input w-full px-3 py-2 bg-darkcard border border-darkborder rounded-xl text-sm text-slate-200 focus:outline-none focus:border-emerald-500" {...field('duration')}>
            <option value="1">1 Month</option><option value="3">3 Months</option><option value="6">6 Months</option><option value="12">1 Year</option><option value="custom">Custom end date…</option>
          </select>
        </div>
      </div>
      <div id="ad-end-custom-wrap" className={form.duration === 'custom' ? '' : 'hidden'}>
        <label className="block text-xs font-bold text-slate-300 mb-1">End Date *</label>{' '}
        <input type="date" id="ad-end-custom" className={DATE_INPUT} {...field('customEnd')} />
      </div>
      <DurationPreview form={form} ads={ads} />
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Advertiser name / phone (admin record only)</label>{' '}
        <input type="text" id="ad-advertiser" maxLength="100" placeholder="e.g. Ravi Traders, 98540-XXXXX" className={INPUT} {...field('advertiser')} />
      </div>
      <div>
        <label className="block text-xs font-bold text-slate-300 mb-1">Browse Poster Image File *</label>{' '}
        <input key={form.fileInputKey} type="file" id="ad-file-input" accept="image/*" onChange={handleFile} className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white cursor-pointer bg-darkcard border border-darkborder rounded-xl p-1.5" />
      </div>
      <div id="ad-upload-preview-box" className={form.imageData ? '' : 'hidden'}>
        <img id="ad-upload-preview-img" src={form.imageData || undefined} alt="Preview" onClick={() => openPhotoViewer(form.imageData)} className="w-full h-32 object-cover rounded-xl border border-darkborder cursor-zoom-in" />
      </div>
      <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-xl text-sm transition">
        Post Advertisement Live
      </button>
    </form>
  );
}

const STATUS_STYLE = {
  live: 'bg-emerald-500/20 text-emerald-300',
  scheduled: 'bg-sky-500/20 text-sky-300',
  expired: 'bg-rose-500/20 text-rose-300',
  open: 'bg-amber-500/20 text-amber-300',
};

function AdDuration({ ad }) {
  const status = adStatus(ad);
  const today = todayStr();
  const text = {
    live: 'LIVE • ends ' + (ad.end ? fmtDay(ad.end) + ' (' + (daysBetween(today, ad.end) + 1) + ' days left)' : ''),
    scheduled: 'SCHEDULED • starts ' + (ad.start ? fmtDay(ad.start) : ''),
    expired: 'EXPIRED on ' + (ad.end ? fmtDay(ad.end) : ''),
    open: 'NO END DATE — set duration',
  }[status];
  return (
    <>
      <span className={`inline-block mt-2 text-[10px] font-extrabold px-2 py-0.5 rounded ${STATUS_STYLE[status]}`}>{text}</span>
      {ad.start && ad.end && <p className="text-[11px] text-slate-500 mt-1">{fmtDay(ad.start)} → {fmtDay(ad.end)}</p>}
      {ad.advertiser && <p className="text-[11px] text-slate-400 mt-0.5">Advertiser: {ad.advertiser}</p>}
    </>
  );
}

export function AdsPanel({ hidden }) {
  const ads = useStore((s) => s.ads);
  const pricing = useStore((s) => s.adPricing);
  useStore((s) => s.clockTick);
  const { booked, vacant, nextFree } = homeAvailability(ads);

  return (
    <div id="admin-panel-ads" className={`${hidden ? 'hidden ' : ''}grid grid-cols-1 lg:grid-cols-3 gap-6`}>
      <div className="space-y-6 h-fit">
        {/* Admin Ad Price Rate Editor */}
        <div id="admin-ad-rate-card" className="apna-surface bg-darksurface rounded-2xl border border-amber-500/40 p-5">
          <h3 className="apna-text-main text-base font-extrabold text-white mb-1">💰 Edit Advertisement Rate Card</h3>
          <p className="apna-text-muted text-xs text-slate-400 mb-3">Update Home Page & Profile Page ad prices shown to advertisers.</p>
          <RateCardForm key={`${pricing.homeMonth}|${pricing.homeYear}|${pricing.profileYear}`} pricing={pricing} />
        </div>
        {/* Upload New Ad Poster */}
        <div className="apna-surface bg-darksurface rounded-2xl border border-darkborder p-5">
          <h3 className="apna-text-main text-base font-extrabold text-white mb-1">Upload New Ad Poster</h3>
          <p className="apna-text-muted text-xs text-slate-400 mb-4">Browse an image from your device to display on the Home Page & every Profile Page.</p>
          <div id="admin-ad-capacity" className="mb-3">
            <div className="rounded-xl border border-darkborder bg-darkcard p-3 text-xs text-slate-300">
              <strong className="text-white">Home banner capacity: {booked} of {HOME_BANNER_CAPACITY} booked</strong> • {vacant} vacant{nextFree ? ' • next free: ' + fmtDay(nextFree) : ''}
            </div>
          </div>
          <AdUploadForm />
        </div>
      </div>
      <div className="lg:col-span-2 space-y-4">
        <h3 className="apna-text-main text-base font-extrabold text-white">Active Advertisement Posters</h3>
        <div id="admin-ads-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {ads.length === 0 ? (
            <div className="col-span-full bg-darkcard rounded-2xl border border-darkborder p-8 text-center text-sm text-slate-400">No active advertisement posters uploaded yet.</div>
          ) : (
            ads.map((ad) => (
              <div key={ad.id} className="apna-card bg-darkcard rounded-2xl border border-darkborder overflow-hidden flex flex-col justify-between">
                <div>
                  <img src={ad.imageUrl} alt={ad.title} onClick={() => openPhotoViewer(ad.imageUrl)} className="w-full h-32 object-cover cursor-zoom-in" />
                  <div className="p-4">
                    <span className="text-[10px] font-extrabold uppercase bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded">{ad.placement}</span>
                    <h4 className="apna-text-main font-bold text-white text-sm mt-1">{ad.title}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">{ad.cta}</p>
                    <AdDuration ad={ad} />
                  </div>
                </div>
                <div className="px-4 pb-4">
                  <div className="flex gap-2">
                    <button onClick={() => openModal('adDuration', { id: ad.id })} className="flex-1 bg-sky-500/20 hover:bg-sky-600 text-sky-300 hover:text-white text-xs font-bold py-2 rounded-xl transition">⏱ Duration</button>
                    <button onClick={() => deleteAd(ad.id)} className="flex-1 bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-bold py-2 rounded-xl transition">Delete</button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
