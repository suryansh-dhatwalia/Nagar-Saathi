import { formatINR, displayDate, maskEmail } from '../../lib/format';
import { deleteOwnMarketItem, isMarketOwner, marketPhotosOf, openMarketDetail } from '../../store/actions/market';
import { openPhotoViewer } from '../../store/actions/ui';
import { useStore } from '../../store/store';

export default function MarketCard({ item }) {
  const user = useStore((s) => s.loggedInUser);
  const owner = isMarketOwner(item, user);
  const photos = marketPhotosOf(item);
  const badge =
    item.status === 'pending' ? (
      <span className="bg-amber-500 text-slate-950 text-[10px] font-extrabold px-2 py-0.5 rounded-full">⏳ Waiting for approval</span>
    ) : item.status === 'rejected' ? (
      <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">🚫 Rejected</span>
    ) : null;

  return (
    <div className={`apna-card bg-darkcard rounded-2xl overflow-hidden flex flex-col ${owner ? 'border-2 border-amber-400 shadow-lg' : 'border border-darkborder'}`}>
      <button type="button" onClick={() => (photos[0] ? openPhotoViewer(photos, 0) : openMarketDetail(item.id))} aria-label={photos[0] ? 'Show photo full screen' : 'View item'} className={`block w-full aspect-square bg-slate-800 overflow-hidden${photos[0] ? ' cursor-zoom-in' : ''}`}>
        {photos[0] ? <img src={photos[0]} alt={item.name} loading="lazy" className="w-full h-full object-cover" /> : <span className="text-4xl">🛍️</span>}
      </button>
      <div className="p-3 flex-1 flex flex-col gap-1">
        {owner && <span className="text-[10px] font-extrabold text-amber-600 dark:text-amber-300 uppercase tracking-wide">★ Your item</span>}
        <h4 className="apna-text-main text-sm font-bold text-white">{item.name}</h4>
        <p className="text-base font-extrabold text-emerald-400">{formatINR(item.price)}</p>
        {badge && <div>{badge}</div>}
        {item.status === 'rejected' && item.rejectReason && <p className="text-[11px] text-rose-300">Reason: {item.rejectReason}</p>}
        <p className="text-[10px] text-slate-500 mt-auto">{maskEmail(item.email)} • {displayDate(item.created)}</p>
        <div className="flex gap-1.5 mt-1.5">
          <button onClick={() => openMarketDetail(item.id)} className="flex-1 bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold py-2 rounded-lg">View</button>
          {owner && (
            <button onClick={() => deleteOwnMarketItem(item.id)} className="flex-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold py-2 rounded-lg ring-2 ring-rose-300/60">🗑️ Delete</button>
          )}
        </div>
      </div>
    </div>
  );
}
