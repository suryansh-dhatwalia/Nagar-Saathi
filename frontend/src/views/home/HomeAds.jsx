import { HOME_BANNER_CAPACITY } from '../../constants/content';
import { activeHomeAds } from '../../lib/ads';
import { formatINR } from '../../lib/format';
import { openAdvertiseModal, openPhotoViewer } from '../../store/actions/ui';
import { useStore } from '../../store/store';
import FallbackImg from '../../components/common/FallbackImg';

const AD_FALLBACK = 'https://placehold.co/900x260/1e2630/34d399?text=ADVERTISE+IN+TINSUKIA';

function BookedAd({ ad }) {
  return (
    <div className="apna-card bg-darkcard rounded-2xl overflow-hidden border border-darkborder shadow-sm flex flex-col justify-between h-full">
      <div className="relative w-full h-32 sm:h-36 bg-slate-900 overflow-hidden">
        <FallbackImg src={ad.imageUrl} alt={ad.title} fallback={AD_FALLBACK} onClick={() => openPhotoViewer(ad.imageUrl)} className="w-full h-full object-cover cursor-zoom-in" />
        <span className="absolute top-2.5 left-2.5 bg-emerald-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded uppercase">✔ Booked</span>
        <span className="absolute top-2.5 right-2.5 bg-black/75 text-amber-400 text-[10px] font-extrabold px-2 py-0.5 rounded uppercase">Ad</span>
      </div>
      <div className="p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="apna-text-main font-bold text-white text-xs sm:text-sm break-words [overflow-wrap:anywhere]">{ad.title}</p>
          <p className="apna-text-muted text-[11px] text-slate-400 break-words [overflow-wrap:anywhere]">{ad.cta}</p>
        </div>
      </div>
    </div>
  );
}

function VacantAd({ number, allFree, price }) {
  if (allFree) {
    return (
      <div onClick={openAdvertiseModal} className="cursor-pointer rounded-2xl overflow-hidden border-2 border-dashed border-amber-500/60 hover:border-amber-400 bg-gradient-to-br from-amber-950 via-slate-900 to-slate-950 transition flex flex-col justify-center items-center text-center h-full min-h-[11rem] p-4">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400">Banner {number} • Vacant</span>
        <p className="font-extrabold text-white text-xl sm:text-2xl leading-tight mt-1">FREE SPACE</p>
        <p className="font-extrabold text-amber-300 text-sm sm:text-base tracking-wide">FOR ADVERTISEMENT HERE</p>
        <span className="mt-3 text-[11px] font-bold text-slate-950 bg-amber-500 px-3 py-1.5 rounded-lg">Book from {price} / month</span>
      </div>
    );
  }
  return (
    <div onClick={openAdvertiseModal} className="cursor-pointer rounded-2xl overflow-hidden border-2 border-dashed border-sky-500/60 hover:border-sky-400 bg-gradient-to-br from-sky-950 via-slate-900 to-slate-950 transition flex flex-col justify-center items-center text-center h-full min-h-[11rem] p-4">
      <span className="text-[10px] font-extrabold uppercase tracking-widest text-sky-300">Banner {number} • Vacant</span>
      <p className="font-extrabold text-white text-xl sm:text-2xl leading-tight mt-1">SPACE VACANT</p>
      <p className="font-bold text-sky-200 text-sm">Your advertisement can be here</p>
      <span className="mt-3 text-[11px] font-bold text-slate-950 bg-sky-400 px-3 py-1.5 rounded-lg">Book from {price} / month</span>
    </div>
  );
}

/** All 4 home banner spaces: booked ads first, then vacant placeholders. */
function useHomeBannerCards() {
  const ads = useStore((s) => s.ads);
  const homeMonth = useStore((s) => s.adPricing.homeMonth);
  useStore((s) => s.clockTick); // re-evaluate schedules every hour
  const booked = activeHomeAds(ads);
  const price = formatINR(homeMonth);
  const cards = booked.map((ad) => <BookedAd key={ad.id} ad={ad} />);
  for (let i = 0; i < HOME_BANNER_CAPACITY - booked.length; i += 1) {
    const number = booked.length + i + 1;
    cards.push(<VacantAd key={`vacant-${number}`} number={number} allFree={booked.length === 0} price={price} />);
  }
  return cards;
}

export function HomeTopAds() {
  return (
    <div id="home-top-ads" className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {useHomeBannerCards().slice(0, 2)}
    </div>
  );
}

export function HomeBottomAds() {
  return (
    <div id="home-bottom-ads" className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {useHomeBannerCards().slice(2)}
    </div>
  );
}
