import { CAT } from '../../constants/categories';
import { subTagsOf } from '../../lib/cms';
import { listingRatingSummary } from '../../lib/listings';
import { mapUrlFor } from '../../lib/urls';
import { openListingProfile, openPhotoViewer } from '../../store/actions/ui';
import { useCatKey, useFeature } from '../../store/selectors';
import { useStore } from '../../store/store';
import FallbackImg from '../common/FallbackImg';

const PHOTO_FALLBACK = 'https://placehold.co/300x200/1e2630/34d399?text=PHOTO';

export default function ListingCard({ item }) {
  const catKey = useCatKey();
  const activeCity = useStore((s) => s.activeCity);
  const mapsOn = useFeature('maps');
  const key = catKey(item.category);
  const rating = listingRatingSummary(item);
  const photos = Array.isArray(item.photos) ? item.photos : [];

  return (
    <div className="apna-card bg-darkcard rounded-2xl border border-darkborder hover:border-emerald-500/60 p-5 shadow-sm transition-all flex flex-col justify-between h-full">
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">{item.category}</span>
            {item.video && item.video.key && (
              <span className="listing-video-badge text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg bg-violet-600 text-white">🎬 Video</span>
            )}
            {subTagsOf(item).slice(0, 3).map((tag) => (
              <span key={tag} className={`listing-subcat text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg border ${key === CAT.DOCTORS ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' : 'bg-violet-500/20 text-violet-300 border-violet-500/30'}`}>{tag}</span>
            ))}
            {subTagsOf(item).length > 3 && (
              <span className="listing-subcat-more text-[11px] font-extrabold px-2 py-0.5 rounded-lg border bg-violet-500/10 text-violet-300 border-violet-500/30">+{subTagsOf(item).length - 3} more</span>
            )}
            {key === CAT.SCHOOLS && item.schoolClasses && (
              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-500/30">
                {item.schoolClasses} • Playhouse: {item.playhouseAvailable || 'N/A'}
              </span>
            )}
          </div>
          <div className="flex flex-col items-end shrink-0">
            <span className="text-[11px] font-bold text-emerald-400">✔ Verified</span>
            {rating.count > 0 ? (
              <span className="text-[11px] font-extrabold text-amber-400">★ {rating.avg} ({rating.count})</span>
            ) : (
              <span className="text-[11px] font-semibold text-slate-400">☆ No reviews</span>
            )}
          </div>
        </div>
        {photos.length > 0 && (
          <div className="grid grid-cols-3 gap-1.5 mb-3">
            {photos.slice(0, 3).map((src, i) => (
              <div key={i} className="relative h-16 rounded-lg overflow-hidden border border-darkborder bg-darksurface">
                <FallbackImg src={src} fallback={PHOTO_FALLBACK} alt={`${item.name} photo ${i + 1}`} onClick={() => openPhotoViewer(photos, i)} className="w-full h-full object-cover cursor-zoom-in" />
                {i === 2 && photos.length > 3 && (
                  <span className="pointer-events-none absolute inset-0 bg-black/65 text-white text-[11px] font-extrabold flex items-center justify-center">+{photos.length - 3}</span>
                )}
              </div>
            ))}
          </div>
        )}
        <h3 className="apna-text-main font-extrabold text-white text-base leading-snug mb-1">{item.name}</h3>
        <p className="apna-text-muted text-xs font-medium text-slate-400 mb-2">📍 {item.locality}, {item.city || activeCity}</p>
        <p className="apna-text-sub text-xs text-slate-300 mb-4 leading-relaxed">{item.bio}</p>
      </div>
      <div className="pt-3 border-t border-darkborder flex items-center gap-2">
        <button onClick={() => openListingProfile(item.id)} className="flex-1 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold py-2.5 px-3 rounded-xl transition">
          Profile & Reviews
        </button>
        {item.phone && (
          <a href={`tel:${item.phone}`} className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2.5 px-3.5 rounded-xl transition shrink-0">📞 Call</a>
        )}
        {mapsOn && (
          <a href={mapUrlFor(item, activeCity)} target="_blank" rel="noopener noreferrer" title="Open in Maps" className="bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold py-2.5 px-3 rounded-xl transition shrink-0">📍 Map</a>
        )}
      </div>
    </div>
  );
}
