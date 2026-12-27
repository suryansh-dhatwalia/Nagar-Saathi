import { displayDate, formatINR, maskEmail } from '../../lib/format';
import { deleteOwnMarketItem, indianMobile, isMarketOwner, marketPhotosOf, showMarketPhoto } from '../../store/actions/market';
import { closeModal, openPhotoViewer } from '../../store/actions/ui';
import { useStore } from '../../store/store';

const close = () => closeModal('marketDetail');

function DetailBody({ item, photoIndex }) {
  const user = useStore((s) => s.loggedInUser);
  const photos = marketPhotosOf(item);
  const owner = isMarketOwner(item, user);
  const mobile = indianMobile(item.contact);
  const ownerSuffix = item.status === 'pending' ? ' (waiting for approval)' : item.status === 'rejected' ? ' (rejected)' : '';

  return (
    <>
      {photos.length > 0 && <img src={photos[photoIndex] || photos[0]} alt={item.name} onClick={() => openPhotoViewer(photos, photoIndex)} className="w-full max-h-80 object-contain bg-slate-900 rounded-xl cursor-zoom-in" />}
      {photos.length > 1 && (
        <div className="flex gap-2 mt-2">
          {photos.map((p, i) => (
            <button
              key={i}
              type="button"
              onClick={() => showMarketPhoto(i)}
              className={`w-16 h-16 rounded-lg overflow-hidden border-2 ${i === photoIndex ? 'border-violet-400' : 'border-darkborder'}`}
            >
              <img src={p} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {owner && <p className="mt-3 text-[11px] font-extrabold text-amber-600 dark:text-amber-300 uppercase">★ This is your item{ownerSuffix}</p>}
      <h3 className="apna-text-main text-lg font-extrabold text-white mt-2">{item.name}</h3>
      <p className="text-xl font-extrabold text-emerald-400">{formatINR(item.price)}</p>
      <p className="apna-text-sub text-sm text-slate-300 mt-3 whitespace-pre-wrap break-words">{item.details}</p>
      <div className="apna-subbox mt-4 bg-darkcard border border-darkborder rounded-xl p-3 text-xs text-slate-300 space-y-1">
        <div>
          <strong>Contact:</strong> {item.contact}
        </div>
        <div>
          <strong>Posted by:</strong> {item.seller || ''} ({maskEmail(item.email)}) • {displayDate(item.created)}
        </div>
      </div>
      {item.status === 'approved' && mobile && (
        <div className="flex gap-2 mt-3">
          <a href={`tel:+91${mobile}`} className="flex-1 text-center bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2.5 rounded-xl">
            📞 Call
          </a>
          <a href={`https://wa.me/91${mobile}`} target="_blank" rel="noopener noreferrer" className="flex-1 text-center bg-green-600 hover:bg-green-500 text-white text-xs font-bold py-2.5 rounded-xl">
            💬 WhatsApp
          </a>
        </div>
      )}
      {owner && (
        <button onClick={() => deleteOwnMarketItem(item.id)} className="mt-3 w-full bg-rose-600 hover:bg-rose-500 text-white font-extrabold py-3 rounded-xl text-sm ring-2 ring-rose-300/60">
          🗑️ Delete this post (item sold)
        </button>
      )}
      <p className="text-[11px] text-slate-500 mt-3">Safety tip: meet in a safe public place and check the item before paying.</p>
    </>
  );
}

/** Marketplace item detail modal with photo switcher, contact links and owner delete. */
export default function MarketDetailModal() {
  const detail = useStore((s) => s.modals.marketDetail);
  const item = useStore((s) => (detail ? s.market.find((x) => x.id === detail.id) : null));
  return (
    <div id="market-detail-modal" className={`${detail ? '' : 'hidden '}fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto`}>
      <div className="apna-surface bg-darksurface border border-darkborder rounded-2xl w-full max-w-lg my-6 shadow-2xl">
        <div className="flex justify-end p-3 pb-0">
          <button onClick={close} className="text-slate-400 hover:text-white text-xl font-bold" aria-label="Close">
            ✕
          </button>
        </div>
        <div id="mk-detail-body" className="p-5 pt-1">
          {item && <DetailBody item={item} photoIndex={detail.photo} />}
        </div>
      </div>
    </div>
  );
}
