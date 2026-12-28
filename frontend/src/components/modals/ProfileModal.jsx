import { useState } from 'react';
import { videoSrc } from '../../lib/media';
import ListingVideo from '../common/ListingVideo';
import { CAT, PROVIDER_CONFIG } from '../../constants/categories';
import { subTagsOf } from '../../lib/cms';
import { formatINR, onlyDigits, stars } from '../../lib/format';
import { shareProfile } from '../../lib/share';
import { mapUrlFor } from '../../lib/urls';
import { submitListingReview } from '../../store/actions/listings';
import { closeModal, openAdvertiseModal, openLoginModal, openPhotoViewer } from '../../store/actions/ui';
import { useCatKey, useFeature } from '../../store/selectors';
import { useStore } from '../../store/store';
import { listingRatingSummary } from '../../lib/listings';
import FallbackImg from '../common/FallbackImg';
import { GarmentTags } from '../../views/admin/ReviewPanels';

const PHOTO_FALLBACK = 'https://placehold.co/400x260/1e2630/34d399?text=PHOTO';
const AD_FALLBACK = 'https://placehold.co/800x240/1e2630/34d399?text=SPONSORED+POSTER';

const closeProfile = () => closeModal('profile');
const advertiseFromProfile = () => {
  closeProfile();
  openAdvertiseModal();
};

function ListingHeader({ item }) {
  const catKey = useCatKey();
  const activeCity = useStore((s) => s.activeCity);
  const key = catKey(item.category);
  const rating = listingRatingSummary(item);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mb-2 pr-8">
        <span className="bg-white/15 text-white text-xs font-bold px-3 py-0.5 rounded-full">{item.category}</span>
        {subTagsOf(item).map((tag) => (
          <span key={tag} className={`profile-subcat ${key === CAT.DOCTORS ? 'bg-rose-500' : 'bg-violet-600'} text-white text-xs font-extrabold px-3 py-0.5 rounded-full`}>{tag}{key === CAT.DOCTORS ? ' Specialist' : ''}</span>
        ))}
        {key === CAT.SCHOOLS && item.schoolClasses && (
          <span className="bg-sky-500 text-slate-950 text-xs font-extrabold px-3 py-0.5 rounded-full">{item.schoolClasses} • Playhouse: {item.playhouseAvailable || 'N/A'}</span>
        )}
        <span className="bg-emerald-500 text-slate-950 text-xs font-extrabold px-2.5 py-0.5 rounded-full">✔ Verified</span>
        <span className="bg-amber-500/20 text-amber-300 border border-amber-400/40 text-xs font-extrabold px-2.5 py-0.5 rounded-full">
          ★ {rating.avg} ({rating.count} Review{rating.count === 1 ? '' : 's'})
        </span>
      </div>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-xl font-extrabold">{item.name}</h2>
        <button type="button" onClick={() => shareProfile('listing', item.id, item.name, item.category)} className="shrink-0 bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-3 py-1.5 rounded-lg">🔗 Share</button>
      </div>
      <p className="text-emerald-200 text-xs mt-1">📍 {item.locality}, {item.city || activeCity}, Assam</p>
    </>
  );
}

function ListingBody({ item }) {
  const catKey = useCatKey();
  const meta = useStore((s) => s.serverMeta);
  const activeCity = useStore((s) => s.activeCity);
  const mapsOn = useFeature('maps');
  const key = catKey(item.category);
  const photos = Array.isArray(item.photos) ? item.photos : [];
  const videoUrl = videoSrc(item.video, meta);
  const provider = PROVIDER_CONFIG[key];

  return (
    <>
      {videoUrl && (
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-slate-400 block">🎬 Business Video</span>
          <ListingVideo id="profile-video" video={item.video} meta={meta} className="w-full max-h-80 rounded-xl bg-black border border-darkborder" />
        </div>
      )}
      {photos.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-slate-400 block">Uploaded Photos ({photos.length})</span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {photos.map((src, idx) => (
              <FallbackImg key={idx} src={src} fallback={PHOTO_FALLBACK} alt={`${item.name} photo ${idx + 1}`} onClick={() => openPhotoViewer(photos, idx)} className="cursor-zoom-in w-full h-28 object-cover rounded-xl border border-darkborder bg-darkcard" />
            ))}
          </div>
        </div>
      )}
      <div className="bg-darkcard p-4 rounded-xl border border-darkborder text-xs">
        <span className="text-slate-400 block font-semibold">Direct Contact</span>
        <span className="apna-text-main text-white font-bold text-sm mt-0.5 block">{item.phone ? `+91 ${item.phone}` : 'Not provided'}</span>
      </div>
      {key === CAT.SCHOOLS && item.schoolEstablishedDate && (
        <div className="bg-sky-950/40 p-3.5 rounded-xl border border-sky-500/30 text-xs">
          <span className="text-sky-300 block font-semibold">Established On</span>
          <span className="text-white font-bold mt-0.5 block">{new Date(item.schoolEstablishedDate + 'T00:00:00').toLocaleDateString('en-IN')}</span>
        </div>
      )}
      {key === CAT.SCHOOLS && (
        <div className="grid grid-cols-2 gap-3 bg-sky-950/40 p-3.5 rounded-xl border border-sky-500/30 text-xs">
          <div>
            <span className="text-sky-300 block font-semibold">Classes Covered</span>
            <span className="text-white font-bold mt-0.5 block">{item.schoolClasses || 'Not specified'}</span>
          </div>
          <div>
            <span className="text-sky-300 block font-semibold">Playhouse Available</span>
            <span className="text-white font-bold mt-0.5 block">{item.playhouseAvailable || 'Not specified'}</span>
          </div>
        </div>
      )}
      {key === CAT.TEMPLES && (
        <div className="bg-amber-950/40 p-3.5 rounded-xl border border-amber-500/30 text-xs space-y-1">
          <p><strong>Temple Timings:</strong> {item.templeOpenTime || '—'} to {item.templeCloseTime || '—'}</p>
          <p><strong>Closed during daytime:</strong> {item.templeDayClosed || 'Not specified'}</p>
          {item.templeDayClosed === 'Yes' && <p><strong>Daytime closure:</strong> {item.templeBreakStart || '—'} to {item.templeBreakEnd || '—'}</p>}
        </div>
      )}
      {key === CAT.CAMERAMAN && (
        <div className="bg-violet-950/40 p-3.5 rounded-xl border border-violet-500/30 text-xs">
          <p><strong>Work setup:</strong> {item.cameraWorkType || 'Not specified'}</p>
          <p><strong>Functions / services:</strong> {(item.cameraServices || []).join(', ') || 'Not specified'}</p>
        </div>
      )}
      {key === CAT.CAR_DRIVERS && item.driverDayAmount !== '' && item.driverDayAmount != null && (
        <div className="bg-amber-950/40 p-3.5 rounded-xl border border-amber-500/30 text-xs"><strong>Expected amount per day:</strong> ₹{item.driverDayAmount}</div>
      )}
      {key === CAT.ASTROLOGER && (
        <div className="bg-indigo-950/40 p-3.5 rounded-xl border border-indigo-500/30 text-xs"><strong>Visits client location:</strong> {item.astrologerClientVisit || 'Not specified'}</div>
      )}
      {key === CAT.CINEMA && (
        <div className="bg-fuchsia-950/40 p-3.5 rounded-xl border border-fuchsia-500/30 text-xs space-y-1">
          <div><strong>Ticket booked via BookMyShow:</strong> {item.cinemaBookMyShow || 'Not specified'}</div>
          <div><strong>Types of seat available:</strong> {item.cinemaSeatTypes || 'Not specified'}</div>
        </div>
      )}
      {key === CAT.COURIER && (
        <div className="bg-cyan-950/40 p-3.5 rounded-xl border border-cyan-500/30 text-xs"><strong>Parcel pickup from client location:</strong> {item.courierClientPickup || 'Not specified'}</div>
      )}
      {item.providerName && provider && (
        <div className="bg-sky-950/40 p-3.5 rounded-xl border border-sky-500/30 text-xs"><strong>{provider.short}:</strong> {item.providerName}</div>
      )}
      <GarmentTags item={item} />
      {item.bio && <p className="apna-text-sub text-xs sm:text-sm text-slate-300 leading-relaxed">{item.bio}</p>}
      {mapsOn && (
        <a href={mapUrlFor(item, activeCity)} target="_blank" rel="noopener noreferrer" className="block bg-sky-600 hover:bg-sky-500 text-white font-bold py-2.5 px-4 rounded-xl text-center text-xs sm:text-sm transition">
          📍 {item.mapLink ? 'Open Location in Google Maps' : 'Find on Google Maps'}
        </a>
      )}
      <div className="flex flex-wrap gap-3 pt-1">
        {item.phone && (
          <>
            <a href={`tel:${item.phone}`} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-4 rounded-xl text-center text-xs sm:text-sm transition">📞 Call Now ({item.phone})</a>
            <a href={`https://wa.me/91${onlyDigits(item.phone)}?text=${encodeURIComponent('Hello ' + item.name + ', I found your profile on NagarSaathi.')}`} target="_blank" rel="noopener" className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-2.5 px-4 rounded-xl text-center text-xs sm:text-sm transition">💬 WhatsApp</a>
          </>
        )}
      </div>
    </>
  );
}

function ReviewForm({ item, user }) {
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const handleSubmit = (event) => {
    event.preventDefault();
    submitListingReview(item.id, rating, comment);
  };
  return (
    <form onSubmit={handleSubmit} className="bg-darkcard border border-darkborder rounded-xl p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-emerald-400">Rate & Review as {user.email}</span>
        <select id="review-star-select" required value={rating} onChange={(e) => setRating(e.target.value)} className="bg-darksurface border border-darkborder text-amber-400 font-extrabold text-xs px-2.5 py-1.5 rounded-lg focus:outline-none">
          <option value="5">★★★★★ (5 - Excellent)</option>
          <option value="4">★★★★☆ (4 - Very Good)</option>
          <option value="3">★★★☆☆ (3 - Good)</option>
          <option value="2">★★☆☆☆ (2 - Fair)</option>
          <option value="1">★☆☆☆☆ (1 - Poor)</option>
        </select>
      </div>
      <textarea id="review-comment-input" rows="2" required value={comment} onChange={(e) => setComment(e.target.value)} placeholder={`Share your experience with ${item.name}...`} className="apna-input w-full px-3 py-2 bg-darksurface border border-darkborder rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"></textarea>
      <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-2 rounded-lg transition">
        Submit Rating & Review
      </button>
    </form>
  );
}

function ReviewsSection({ item, nonce }) {
  const user = useStore((s) => s.loggedInUser);
  const reviews = Array.isArray(item.reviews) ? item.reviews : [];
  const canReview = !!(user && user.email && user.verified === true && user.via === 'google');
  return (
    <>
      <div className="flex items-center justify-between">
        <h3 className="apna-text-main text-sm font-extrabold text-white">⭐ Ratings & Citizen Reviews ({reviews.length})</h3>
      </div>
      {canReview ? (
        <ReviewForm key={nonce} item={item} user={user} />
      ) : (
        <div className="bg-darkcard border border-amber-500/40 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-slate-300">🔐 <strong>Email ID login required</strong> to rate and leave a review.</p>
          <button type="button" onClick={openLoginModal} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-3.5 py-1.5 rounded-lg shrink-0">
            Login with Email
          </button>
        </div>
      )}
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {reviews.length === 0 ? (
          <p className="text-xs text-slate-400">No reviews yet. Be the first to rate this profile!</p>
        ) : (
          reviews.map((r, i) => (
            <div key={r.id || i} className="bg-darkcard border border-darkborder rounded-xl p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{r.userName} <span className="text-[10px] text-slate-400">({r.userEmail})</span></span>
                <span className="text-xs font-extrabold text-amber-400">{stars(r.rating)}</span>
              </div>
              <p className="text-xs text-slate-300 mt-1">{r.comment}</p>
              <span className="text-[10px] text-slate-500 mt-1 block">{r.date || 'Just now'}</span>
            </div>
          ))
        )}
      </div>
    </>
  );
}

function JobSeekerHeader({ js }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mb-2 pr-8">
        <span className="bg-amber-500 text-slate-950 text-xs font-extrabold px-3 py-0.5 rounded-full">Job Seeker</span>
        <span className="bg-emerald-500 text-slate-950 text-xs font-extrabold px-2.5 py-0.5 rounded-full">{js.doingJobNow ? 'Currently Doing a Job Now' : 'Currently Idle / Available Immediately'}</span>
      </div>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-xl font-extrabold">{js.name}</h2>
        <button type="button" onClick={() => shareProfile('jobseeker', js.id, js.name, 'Job Seeker')} className="shrink-0 bg-black/15 hover:bg-black/25 text-slate-950 text-xs font-bold px-3 py-1.5 rounded-lg">🔗 Share</button>
      </div>
      <p className="text-emerald-200 text-xs mt-1">📍 {js.address}</p>
    </>
  );
}

function JobSeekerBody({ js }) {
  const facts = [
    ['Qualification', js.qualification],
    ['Experience', `${js.experienceYears} Year(s)`],
    ['Driving Licence', js.drivingLicence],
    ['Phone', js.phone],
  ];
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-darkcard p-4 rounded-xl border border-darkborder text-xs">
        {facts.map(([label, value]) => (
          <div key={label}>
            <span className="text-slate-400 block font-semibold">{label}</span>
            <span className="apna-text-main text-white font-bold mt-0.5 block">{value}</span>
          </div>
        ))}
      </div>
      <div className="apna-text-sub space-y-2 text-xs sm:text-sm text-slate-300">
        <p><strong className="text-white">Languages Known:</strong> {js.languages}</p>
        <p><strong className="text-white">Past Job Info:</strong> {js.pastJobInfo}</p>
      </div>
      <div className="flex flex-wrap gap-3 pt-1">
        <a href={`tel:${js.phone}`} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-4 rounded-xl text-center text-xs sm:text-sm transition">
          📞 Call Candidate ({js.phone})
        </a>
        <a href={`https://wa.me/91${onlyDigits(js.phone)}?text=${encodeURIComponent('Hello ' + js.name + ', I saw your job seeker profile on NagarSaathi.')}`} target="_blank" rel="noopener" className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-2.5 px-4 rounded-xl text-center text-xs sm:text-sm transition">
          💬 WhatsApp
        </a>
      </div>
    </>
  );
}

function ProfileAdSlot({ adId }) {
  const ad = useStore((s) => (adId ? s.ads.find((a) => a.id === adId) : null));
  const profileYear = useStore((s) => s.adPricing.profileYear);
  if (ad) {
    return (
      <div className="rounded-xl overflow-hidden border border-darkborder bg-darkcard">
        <FallbackImg src={ad.imageUrl} alt={ad.title} fallback={AD_FALLBACK} onClick={() => openPhotoViewer(ad.imageUrl)} className="w-full h-32 object-cover cursor-zoom-in" />
        <div className="p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="apna-text-main font-bold text-white text-xs break-words [overflow-wrap:anywhere]">{ad.title}</p>
            <p className="apna-text-muted text-[11px] text-slate-400 break-words [overflow-wrap:anywhere]">{ad.cta}</p>
          </div>
          <span className="text-[10px] font-extrabold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded shrink-0">AD</span>
        </div>
      </div>
    );
  }
  return (
    <div onClick={advertiseFromProfile} className="cursor-pointer rounded-xl border border-dashed border-darkborder bg-darkcard p-4 text-center hover:border-amber-400 transition">
      <p className="text-xs font-bold text-amber-400">Advertise on Profile Pages — {formatINR(profileYear)} / Year</p>
      <p className="text-[11px] text-slate-400 mt-0.5">Click here to book this profile banner slot.</p>
    </div>
  );
}

/** Profile modal for a service listing or a job seeker, with reviews (listings) and a profile ad slot. */
export default function ProfileModal() {
  const profile = useStore((s) => s.modals.profile);
  const listing = useStore((s) => (profile?.kind === 'listing' ? s.listings.find((l) => l.id === profile.id) : null));
  const jobSeeker = useStore((s) => (profile?.kind === 'jobseeker' ? s.jobSeekers.find((j) => j.id === profile.id) : null));
  const open = !!(profile && (listing || jobSeeker));

  return (
    <div id="profile-modal" className={`${open ? '' : 'hidden '}fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto`}>
      {open && (
        <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl my-8 fade-in">
          <div className="relative bg-gradient-to-r from-slate-900 to-emerald-950 p-6 text-white border-b border-darkborder">
            <button onClick={closeProfile} className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition">
              ✕
            </button>
            <div id="profile-modal-header">{listing ? <ListingHeader item={listing} /> : <JobSeekerHeader js={jobSeeker} />}</div>
          </div>
          <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
            <div id="profile-modal-body" className="space-y-4">{listing ? <ListingBody item={listing} /> : <JobSeekerBody js={jobSeeker} />}</div>
            {/* Ratings & Reviews Section Inside Service Profile Modal */}
            <div id="profile-reviews-section" className="pt-4 border-t border-darkborder space-y-4">
              {listing && <ReviewsSection item={listing} nonce={profile.nonce} />}
            </div>
            {/* Advertisement Poster Slot Inside Every Profile Page */}
            <div className="pt-4 border-t border-darkborder">
              <div className="flex items-center justify-between mb-2">
                <span className="apna-text-muted text-[10px] font-bold uppercase tracking-wider text-slate-400">📢 Advertisement Poster</span>{' '}
                <button onClick={advertiseFromProfile} className="text-[11px] font-semibold text-amber-400 hover:underline">Advertise Here</button>
              </div>
              <div id="profile-modal-ad-slot">
                <ProfileAdSlot adId={profile.adId} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
